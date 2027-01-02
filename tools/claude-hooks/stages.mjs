/*
 * tools/claude-hooks/stages.mjs — a staged plan's order, read from the plan itself: its one "Current stage:" line, its
 * stage table (a markdown table whose first header cell is "Stage", one row per stage, in order), and each stage's exit
 * as logged by `bin/status --exit <stage>` (tools/shared/status.mjs). The plan gate (gates.mjs planGaps) holds a piece to
 * the current stage and a stage passed to a logged exit 0; bin/status prints the tables from the same reading. A plan
 * with no "Current stage:" line is not staged and is never held by any of it.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { stateDir, plansDir } from './state-dir.mjs';
import { events, fold, readMain, storeUnread } from './reports.mjs';
import { ruled, rulingLines } from './rulings.mjs';

const ID = 'S\\d+[a-z]?';
// "Current stage: S0", as a line or a heading (never across lines: bin/status reads the stage's fronts from that line on)
export const CURRENT = `^[ \\t#>*_-]*Current stage[*_]*[ \\t]*:[ \\t]*[*_]*(${ID})\\b`;
export const currentStages = (text) => [...shown(text).matchAll(new RegExp(CURRENT, 'gim'))].map((m) => m[1]);
/* The text's lines → [{ n, raw, text, hid }]: `text` without what a comment or a fence holds, `hid` the one that holds it all. */
export function shownLines(text, first = 1) {
  let fence = '', note = false;
  const lines = String(text || '').split(/\r?\n/);
  // (a comment opened inside a sentence runs on while its paragraph does)
  const closes = (i) => { for (let j = i + 1; j < lines.length && lines[j].trim(); j++) if (lines[j].includes('-->')) return true; return false; };
  return lines.map((raw, i) => {
    const line = { n: first + i, raw, text: '', hid: '' }, mark = note ? null : raw.match(/^(\s*(?:(?:[-*+]|\d+[.)]) +)*)(`{3,}|~{3,})(.*)$/);
    // (one may open on a list's own line, marked or numbered, and none closes there)
    if (fence) { if (mark && !mark[1].trim() && mark[2].startsWith(fence) && !mark[3].trim()) fence = ''; return { ...line, hid: 'a code fence' }; }
    if (mark && !(mark[2][0] === '`' && mark[3].includes('`'))) { fence = mark[2]; return { ...line, hid: 'a code fence' }; }
    for (let rest = raw; rest;) {
      const at = note ? rest.indexOf('-->') : rest.replace(/(`+)[^`]*\1/g, (m) => ' '.repeat(m.length)).indexOf('<!--');
      // (an opener inside a sentence that its paragraph never closes is prose about one)
      if (at < 0 || (!note && (line.text + rest.slice(0, at)).trim() && !rest.includes('-->', at) && !closes(i))) { if (!note) line.text += rest; break; }
      if (!note) line.text += rest.slice(0, at);
      rest = rest.slice(at + (note ? 3 : 4)); note = !note;
    }
    return { ...line, hid: raw.trim() && !line.text.trim() ? 'an HTML comment' : '' };
  });
}
/* The plan's text as its reader sees it: a line an HTML comment or a code fence holds is blank, the line numbers kept. */
export const shown = (text) => shownLines(text).map((l) => l.text).join('\n');
/* A line as a section gives it: what a comment holds gone, a fence's own lines kept (a command, an output), which are never a heading. */
const told = (l) => (l.hid === 'a code fence' ? l.raw : l.text);
/* Whether the plan holds "Deviation (<date>): <what><why>", the one form that lets a gate through: a line of its own or a list's, shown,
   never struck out, quoted or set as code.
   `date`: that day alone, any where none is given. */
export const deviates = (text, what = '', date = '\\d{4}-\\d{2}-\\d{2}') => new RegExp(`^[ \\t]{0,3}(?:[-*+] +)?[*_]{0,3}Deviation \\(${date}\\):[*_]{0,3}[ \\t]*${what}\\S`, 'm').test(shown(text));
const cellsOf = (line) => line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
/* Who a plan says it is of: its "Owner:" line's text whole, and the session it names, the line's first name; '' for none. */
export const ownerLine = (text) => ((shown(text).match(/^[ \t*_]*owner[ \t*_]*:[ \t*_`]*(\S.*)$/im) || [])[1] || '').replace(/[*_`\s]+$/, '');
export const ownerOf = (text) => (/^[\w-]+/.exec(ownerLine(text)) || [])[0] || '';
/* Every table shown whose first header cell is "Stage", in the plan's order, each its rows: { id, cells: { <header>: <text> } }, the id
   plain or marked (**S1**, `S1`). The first that names a stage is the stage table; a later one is a Backlog. A row of theirs whose first
   cell is no stage, and one of a stage the table has already, go to `unread`, never dropped unsaid (stageOrder): a stage missed there is
   held to nothing. A table that names none (a log's times by stage) is neither, unless the plan has no other. */
const idOf = (cell) => (String(cell || '').trim().match(new RegExp(`^[*_\`]*(${ID})(?!\\w)`)) || [])[1];
function tablesOf(text) {
  const lines = shown(text).split('\n'), tables = [], others = [], unread = [];
  for (let i = 0; i < lines.length; i++) {
    if (!lines[i].trim().startsWith('|') || !/^stage$/i.test(cellsOf(lines[i])[0] || '')) continue;
    const head = cellsOf(lines[i]), rows = [], odd = [];
    let j = i + 1;
    for (; j < lines.length && lines[j].trim().startsWith('|'); j++) {
      const c = cellsOf(lines[j]), id = idOf(c[0]);
      if (id ? rows.some((r) => r.id === id) : !c.every((x) => /^:?-*:?$/.test(x))) odd.push({ line: lines[j].trim(), twice: id });
      else if (id) rows.push({ id, cells: Object.fromEntries(head.map((h, k) => [h, c[k] || ''])) });
    }
    if (rows.length) { tables.push(rows); unread.push(...odd); } else others.push(...odd);
    i = j - 1;
  }
  if (!tables.length) unread.push(...others);
  return { tables, unread };
}
export const stageTables = (text) => tablesOf(text).tables;
/* The stage table's rows, in the plan's order. */
export const stageRows = (text) => stageTables(text)[0] || [];
/* The one reader of a column: the cell under the first header that starts with `name` (any case, markup ignored), or
   null where the table has no such column. */
export const cellOf = (row, name) => { const k = Object.keys(row?.cells || {}).find((h) => h.replace(/[*_`]/g, '').trim().toLowerCase().startsWith(name.toLowerCase())); return k === undefined ? null : row.cells[k]; };
/* A staged plan's head: its non-blank lines up to the first top-level "# " heading after the title (the first one),
   outside fences; a blank line costs nothing to read, so it is not counted (round-trip's trial, 2026-12-05). */
export const HEAD_LINES = 80;
/* Where the head lies: the title's line index (-1 when the plan has none) and the index of the heading that ends it
   (the line count when none does). */
export function headRange(text) {
  const lines = shown(text).split('\n');
  let title = -1;
  for (let i = 0; i < lines.length; i++) {
    if (!/^# \S/.test(lines[i])) continue;
    if (title >= 0) return { title, end: i };
    title = i;
  }
  return { title, end: lines.length };
}
export function headLines(text) {
  const { title, end } = headRange(text);
  // (the progress rows are not counted: a plan with many work items is no longer a head to read)
  return title < 0 ? 0 : String(text || '').split('\n').slice(title + 1, end).filter((l) => l.trim()).length - progressRows(text).rows.length;
}
/* The plan's text with every line outside `keep(i)` blanked, so a reader's line numbers stay the file's. */
const only = (text, keep) => shownLines(text).map((l, i) => (keep(i) ? told(l) : '')).join('\n');
/* The head's text, the file's line numbers kept: what a gate reads of the plan, its history below left out. */
export const headText = (text) => { const { end } = headRange(text); return only(text, (i) => i < end); };
// the heading named exactly (its name, then a space, bracket or punctuation, never "Rulings-free"), outside fences, to
// the next heading of its level or above outside fences (review of 3a990798)
export const section = (text, h) => {
  const named = new RegExp(`^(#+)\\s*${h}(?![\\w-])`, 'i'), out = [];
  let level = 0;
  for (const l of shownLines(text)) {
    const head = l.text.match(/^(#+)\s/);
    if (level) { if (head && head[1].length <= level) break; out.push(told(l)); continue; }
    const m = l.text.match(named);
    if (m) level = m[1].length;
  }
  return out.length ? out.join('\n') + '\n' : '';
};
/* A plan's work items and how far each is, for the progress table the person is shown (progress.mjs): the list items of
   the head's "## Progress" section, that name alone, `- <work item> | <0–100>% | <waits on, or empty>`. An item of another shape, a line with a "|", or a row at 100% that still
   waits on something goes to `unread`, never dropped. */
export const PROGRESS_HEAD = ['Work item', 'Progress', 'Waits on'];
export const PROGRESS_SHAPE = '"- <work item> | <0–100>% | <waits on, or empty>", with a stage table each item "<stage id>, <n> of <m>: <name>"';
const SETTLED = /^(done[.;]?(?:\s+(?:\d{4}-\d{2}-\d{2}(?:[ T]\d{2}:\d{2})?|\d{1,2}:\d{2}))?|(nothing|none)\.?|[—–-])$/i; // what a finished row may say under "Waits on": "done", alone or with its date or time, "nothing", "none" or a dash; any other word may be a wait
export function progressRows(text) {
  const rows = [], unread = [];
  for (const l of shown(section(headText(text), 'Progress[ \\t]*$')).split('\n').filter((x) => /^\s*([-*+]|\d+[.)])\s|\|/.test(x))) {
    const m = l.match(/^\s*(?:[-*+]|\d+[.)])\s+(.*?\S)\s*\|\s*(\d{1,3})\s*%\s*(?:\|(.*))?$/);
    const pct = Number(m?.[2]), waits = (m?.[3] || '').trim();
    // (a full bar that still waits is not full: what it waits on is work of its own, report 2ae7f3b8)
    if (pct === 100 && waits && !SETTLED.test(waits)) unread.push(`${l.trim()} (at 100% and still waiting: count what it waits on, an exit check too, as a row of its own)`);
    else if (m && pct <= 100) rows.push({ item: m[1], pct, waits }); else unread.push(l.trim());
  }
  return { rows, unread };
}
/* A stage's own lines, the file's line numbers kept: its row in the stage table and every section whose heading starts
   with it ("## Current stage: S2", "## S1 (closed …)") and every table row it heads, a section to the next heading of its level or above, outside fences. */
export function stageText(text, id) {
  const lines = shown(text).split('\n');
  const named = new RegExp(`^(?:Current stage:\\s*)?${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?!\\w)`, 'i');
  const keep = new Set();
  let level = 0;
  for (let i = 0; i < lines.length; i++) {
    const h = lines[i].match(/^(#+)\s+(.*)$/);
    if (h) level = named.test(h[2]) ? h[1].length : level && h[1].length > level ? level : 0;
    if (level) keep.add(i);
    else if (/^\s*\|/.test(lines[i]) && idOf(lines[i].split('|')[1]) === id) keep.add(i);
  }
  return only(text, (i) => keep.has(i));
}
/* A stage's exit command: the first `backticked` text in its row's Exit cell, or null. */
export const exitCommand = (row) => ((cellOf(row, 'Exit') || '').match(/`([^`]+)`/) || [])[1] || null;

/* The exits bin/status ran, one JSON line each: { stage, code, at, command }. */
export const exitsFile = () => path.join(stateDir(), 'toolkit-stage-exits.jsonl');
export function loggedExits(file = exitsFile()) {
  let text;
  // (no file is no exit; one that is there and cannot be read is said, never read as none)
  try { text = fs.readFileSync(file, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return []; throw new Error(`the stage exits log was not read: ${e.code || e.message}`); }
  const all = text.split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
  // a line with a kind (logCheckout, stageList) is no exit, so no reader is given one: a checkout's marks the exits it answers for
  const outs = all.filter((e) => e.kind === 'checkout');
  return all.filter((e) => !e.kind).map((e) => (e.checkout === 'owed' && outs.some((c) => c.stage === e.stage && String(c.at) >= String(e.at) && samePlan(c, e.plan, e.title)) ? { ...e, checkout: 'done' } : e));
}
/* The log's lines no reader could take, as a count: each may be an exit (bin/status --checkout refuses over one). */
export const tornExits = (file = exitsFile()) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '').split('\n').filter((l) => { try { return l && !JSON.parse(l); } catch { return true; } }).length;
/* An exit owes its phase checkout (§D 28; bin/status --checkout), said on its own line: one logged before that shipped
   says nothing, and owes none. */
export const logExit = (entry, file = exitsFile()) => fs.appendFileSync(file, JSON.stringify({ ...entry, checkout: 'owed' }) + '\n');
export const logCheckout = (entry, file = exitsFile()) => fs.appendFileSync(file, JSON.stringify({ ...entry, kind: 'checkout' }) + '\n');
/* What holds a stage open is a finite list, closed as it opens (toolkit-standard §D 28; the person, 2026-12-25), in lines the plan shows:
     Reports of S3 (closed 2026-12-24): <id>, <id>                    the list, or "none"; one line a stage
     Reports of S3: <id> shows <criterion id>                          one found since, which shows a criterion of its record failing
                                                                       (a stage with no record: its Exit command in the criterion's place)
     Reports of S3: <id> off, ruled by <who> (<yyyy-mm-dd>): <why>     one taken off, in three words or more; the ruling itself stands
                                                                       written elsewhere (stageList)
   They stand in the plan's head: a line quoted in its log is history.
   → { closed: that line's ids, null with none; ids: what holds the stage; shows, off; ruled: each `off` as { id, date, why }; bad: the lines that do not read }. */
const bare = (l) => l.replace(/[*`]/g, '');
export const REPORTS_SHAPE = (stage) => `"Reports of ${stage} (closed <yyyy-mm-dd>): <id>, <id>", or "none" for its ids`;
export const OFF_SHAPE = (stage, id = '<id>') => `"Reports of ${stage}: ${id} off, ruled by <who> (<yyyy-mm-dd>): <why>"`;
export function reportsOf(text, stage) {
  const out = { closed: null, shows: [], off: [], ruled: [], bad: [] }, words = (t) => (t.match(/\p{L}{2,}/gu) || []).length;
  for (const l of headText(text).split('\n')) {
    const t = bare(l).replace(/^(?:\[x\]|[^\p{L}])*/iu, '').trim(); // (whatever mark stands before its first word, it is still the plan's own line: read, or said not to read)
    const m = t.match(new RegExp(`^Reports of ${stage}(?![\\p{L}\\p{N}])([^:]*)(?::\\s*(.*))?$`, 'iu'));
    if (!m || (m[2] === undefined && !/\b[0-9a-f]{8}\b/.test(m[1]))) continue; // (with no colon, one that names a report)
    m[2] ??= '';
    const list = /^ \(closed \d{4}-\d{2}-\d{2}\)$/.test(m[1]) && m[2].match(/^(?:none|[0-9a-f]{8}(?:, *[0-9a-f]{8})*)$/);
    const shows = !m[1] && m[2].match(/^([0-9a-f]{8}) shows (\S.*)$/), off = !m[1] && m[2].match(/^([0-9a-f]{8}) off, ruled by [^():]*\p{L}[^():]* \((\d{4}-\d{2}-\d{2})\): (.+)$/u);
    if (list && !out.closed) out.closed = list[0] === 'none' ? [] : list[0].split(/, */);
    else if (shows) out.shows.push({ id: shows[1], criterion: shows[2] });
    else if (off && words(off[3]) > 2) { out.off.push(off[1]); out.ruled.push({ id: off[1], date: off[2], why: off[3] }); }
    else out.bad.push(`"${t}" ${list ? 'is a second closed list: one stands' : `is not written ${REPORTS_SHAPE(stage)}, "Reports of ${stage}: <id> shows <criterion id>", or ${OFF_SHAPE(stage)}`}`);
  }
  return { ...out, ids: [...new Set([...(out.closed || []), ...out.shows.map((s) => s.id)])].filter((id) => !out.off.includes(id)) };
}
/* A stage's record of criteria (phases.json), null where it has none: the record is of the plan the mission names (coverage.json), and another plan
   may have a stage of the same name. (The folder is joined from parts: a path bin/get can read is followed, and these are data only.) */
// (TOOLKIT_STATUS_WAIVERS_ROOT moves the tree it, the review and the waivers are read in, for the tests only)
export const recordTree = () => process.env.TOOLKIT_STATUS_WAIVERS_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export function recordOf(text, stage, tree = recordTree()) {
  const kept = (f) => { const at = path.join(tree, ...['tools', 'component-contract'], f); return fs.existsSync(at) ? JSON.parse(fs.readFileSync(at, 'utf8')) : null; };
  const p = kept('phases.json')?.[stage], of = p && kept('coverage.json')?.mission?.plan;
  return of && String(planTitle(text)).startsWith(of) ? p : null;
}
/* The criteria that keep a phase from closing whatever they would read: no command reads them. */
export const unreadCriteria = (p) => (p?.criteria || []).filter((c) => !c.read).map((c) => `${c.id}: no command reads it (${c.step || 'no step builds one'})`);
/* A stage's list with what is wrong with it, `gaps`: a line that does not read, an id no report has, one that shows no criterion
   of the stage's record (its Exit command, where it has none), one added to the closed line since, or one gone from the plan that is
   not closed. The last two are seen because each id is kept in the exits log the first time any reader (the plan gate, bin/status)
   finds the list whole: the plan's own text can be edited, and says nothing of what it said before. A log not read whole may hide
   one. One ruled off by a ruling written nowhere else is a gap too: a line of the plan, a decisions.md, a CLAUDE.md or a standard holds its
   day, a real one, and its why, as a waiver's ruling does (rulings.mjs). A plan moved and given another title is known by neither: a list kept for a file now gone, whose stage never
   passed, is this one's where it has its Aim, or names a report of its list, so its ids are asked for too; another project's is not. */
const aimOf = (text) => section(headText(text), 'Aim').replace(/\s+/g, ' ').trim();
const listState = (id) => { const s = reportState(id); return s === 'missing' && storeUnread() ? 'unread' : s; };
const STATES = { open: 'is still open', routed: 'waits for a ruling', unread: 'could not be read as closed', missing: 'is in no store here' };
export function stageList(text, stage, plan, { tree = recordTree(), state = listState, file = exitsFile(), rulings = rulingLines } = {}) {
  const l = reportsOf(text, stage), gaps = [...l.bad], torn = tornExits(file), title = planTitle(text), key = path.resolve(String(plan || ''));
  if (!l.closed && (l.shows.length || l.off.length)) gaps.push(`${stage}'s list was never closed: ${REPORTS_SHAPE(stage)}`);
  // (the line that takes it off is no ruling, in this plan or a copy of it)
  const written = l.ruled.length ? [...rulings(), ...shownLines(text).map((x) => x.text)].map(bare).filter((x) => !/\bReports of S\d/i.test(x)) : [];
  for (const r of l.ruled) if (!ruled(r.date, r.why, () => written)) gaps.push(`${r.id} is off ${stage}'s list by a ruling not found: no line of this plan, a decisions.md, a CLAUDE.md or a standard holds ${r.date}, a day that has been, and "${r.why}"`);
  if (torn) gaps.push(`${torn} line(s) of the stage exits log could not be read, and each may hold what ${stage}'s list was: mend or remove them in ${file}`);
  const log = (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '').split('\n').flatMap((x) => { try { return [JSON.parse(x)]; } catch { return []; } });
  // (a list whose stage passed under a title the plan no longer has was a former plan's, at a path one session's plans share)
  const over = (e) => log.some((x) => !x.kind && x.stage === stage && x.code === 0 && x.title === e.title && x.at > e.at);
  const lists = log.filter((e) => e.kind === 'reports' && e.stage === stage && (e.title === title || !over(e))), kept = lists.filter((e) => samePlan(e, plan, title));
  const named = [...new Set([...(l.closed || []), ...l.shows.map((s) => s.id)])], aim = aimOf(text);
  const strays = kept.length ? [] : lists.filter((e) => e.title !== title && !fs.existsSync(String(e.plan)) && ((aim && e.aim === aim) || e.ids.some((id) => named.includes(id) || l.off.includes(id))));
  const had = new Map([...strays, ...kept].flatMap((e) => e.ids.map((id) => [id, e])));
  const criteria = (recordOf(text, stage, tree)?.criteria || []).map((c) => c.id), cmd = exitCommand(stageRows(text).find((r) => r.id === stage)), shown = criteria.length || !cmd ? criteria : [bare(cmd)];
  for (const id of named) if (state(id) === 'missing') gaps.push(`${stage}'s list names ${id}, which is no report (bin/report list)`);
  for (const s of l.shows) if (!shown.includes(s.criterion)) gaps.push(`${stage}'s list says ${s.id} shows ${s.criterion}, which is no criterion of its record (phases.json${criteria.length ? `: ${criteria.join(', ')}` : ` holds none for it: name its Exit command, ${cmd || 'which its row lacks'}`})`);
  if (kept.length && l.closed) for (const id of l.closed) if (!had.has(id) && !l.shows.some((s) => s.id === id)) gaps.push(`${id} was added to ${stage}'s list after it closed: "Reports of ${stage}: ${id} shows <criterion id>", or leave it off, to be fixed after the stage`);
  for (const [id, e] of had) { const is = named.includes(id) || l.off.includes(id) ? null : state(id); if (is) gaps.push(`${id} was on ${stage}'s list${strays.length ? ` in ${e.plan}, a plan now gone,` : ''} and ${STATES[is] || is}: put it back, or ${OFF_SHAPE(stage, id)}`); }
  if (l.closed && !gaps.length && (named.some((id) => !had.has(id)) || !kept.some((e) => e.plan === key && e.title === title))) try { fs.appendFileSync(file, `${JSON.stringify({ kind: 'reports', stage, ids: [...new Set([...had.keys(), ...named])], at: new Date().toISOString(), plan: key, title, aim })}\n`); } catch { /* read-only: kept next time */ }
  return { ...l, gaps };
}
/* Is this line of a shared log the plan's: at its path, or under its title where the path it names holds no such plan now (it
   moved)? Two plans of one title, each at its own path, are two. */
const planAt = (plan) => { try { const t = fs.readFileSync(plan, 'utf8'); return { title: planTitle(t), aim: aimOf(t) }; } catch { return { title: null, aim: '' }; } }; // (what names a plan, wherever its file is; nothing where it is gone)
const titleAt = (plan) => planAt(plan).title;
export const samePlan = (e, plan, title) => path.resolve(String(e.plan || '')) === path.resolve(String(plan || '')) || (!!title && e.title === title && titleAt(e.plan) !== title);
/* A stage passed: a logged 0 of its own exit command, logged for this plan (the log is shared by every plan): at its
   path, or under its title (its first `# ` line), which a plan keeps when the session-start hook has it moved to the next
   session's path (samePlan). */
// (the head's own title line, fence-aware: a fenced "# " in an untitled plan is no title, S28's review)
export const planTitle = (text) => { const { title } = headRange(text); return title < 0 ? null : String(text).split('\n')[title].replace(/^# +/, '').trim() || null; };
const passes = (row, exits, plan, title) => exits.filter((e) => e.stage === row.id && e.code === 0 && e.command === exitCommand(row) && samePlan(e, plan, title));
const passed = (...a) => passes(...a).length > 0;
// passed, and its phase checkout not on record; an exit from before checkouts settles it
const owesCheckout = (...a) => passed(...a) && passes(...a).every((e) => e.checkout === 'owed');
// a stage's exit waived in its own form, "Deviation (YYYY-MM-DD): exit Sx: <why>"
const waived = (text, id) => deviates(text, `exit ${id}\\s*:\\s*`);

/* The order of a plan's stages (§D 28): by what each unblocks, then by its impact for its size, never by what is in
   flight. Four columns carry it: Needs (stage ids, `report <id>`, `session <name>`, `person: <what>`, each with an
   optional note in parentheses; the only place one stage names another, a Backlog stage included), Unblocks (outside
   the plan only: `session <name>`, `report <id>`), Impact (speed 3, aim 3, stage 2, upkeep 1; a speed stage counts every stage still to run as needing it) and Size (appetite in days: 1, 3,
   5 or 10). A stage is done on a logged exit 0 or a waived exit; a Backlog stage never is, and needs no exit command. A
   stage not done is blocked while a stage it needs is not done, a report it needs is open or awaiting a ruling, or it
   waits on a person or another session; a blocked stage is skipped, never ranked lower. The rest rank by the stages
   still to run that need them, directly or further down (through done ones too), plus their outside Unblocks entries,
   then Impact ÷ Size, then row order. A table without any of the four columns is an older plan: warned (orderWarning),
   never refused; a table with any of them is held to all four. */
export const ORDER_COLUMNS = ['Needs', 'Unblocks', 'Impact', 'Size'];
const SIZE = ORDER_COLUMNS.at(-1);
export const IMPACT = { speed: 3, aim: 3, stage: 2, upkeep: 1 };
export const SIZES = [1, 3, 5, 10];
// a cell's entries: split at commas and semicolons outside parentheses, a "person:" entry running to the next semicolon
function entries(cell) {
  const out = [], s = String(cell || '').replace(/[`*_]/g, '');
  const re = /\s*(person\s*:[^;]*|(?:[^,;(]|\([^)]*\))+)[,;]?/giy;
  for (let m; (m = re.exec(s)) && m[0];) { const e = m[1].trim(); if (e && !/^(?:[-–—]|none|n\/a)$/i.test(e)) out.push(e); }
  return out;
}
export function needOf(e) {
  let m;
  if ((m = e.match(/^person\s*:\s*(\S.*)$/i))) return { kind: 'person', id: m[1].trim() };
  const bare = e.replace(/\s*\([^)]*\)\s*/g, ' ').trim(); // a note in parentheses: "S1 (after land)"
  if ((m = bare.match(new RegExp(`^(${ID})$`)))) return { kind: 'stage', id: m[1] };
  if ((m = bare.match(/^report\s+([0-9a-f]{8})$/i))) return { kind: 'report', id: m[1].toLowerCase() };
  if ((m = bare.match(/^session\s+(\S+)$/i))) return { kind: 'session', id: m[1] };
  return { kind: 'bad', id: e };
}
const OUTSIDE = (u) => u.kind === 'session' || u.kind === 'report';
/* bin/report's store folded with the toolkit's main (reports.mjs), once a process: { all, unread }. */
let reportsRead = null;
const readReports = () => { if (!reportsRead) { const main = readMain(); reportsRead = { all: fold(events(), main.commits), unread: main.unread || '' }; } return reportsRead; };
/* A report a stage needs: 'open' or 'routed' (awaiting a ruling) while it blocks; 'missing' where the store has no such
   id (a gap, never a silent block); 'unread' where it looks open but main could not be read, so a settled one cannot be
   told from it (warned, never blocking); null once settled or closed. A duplicate follows the report it duplicates. */
/* Whether this machine holds any report at all: a fresh clone and CI hold none, so a report can be judged nowhere there. */
export const reportsHeld = (read = readReports) => (read().all.size || 0) > 0;
export function reportState(id, read = readReports) {
  const { all, unread } = read();
  let at = id, r = null;
  for (let i = 0; i < 20; i++) {
    for (let k = 0; k < 20 && all.aliases?.has(at); k++) at = all.aliases.get(at);
    r = all.get(at);
    if (r?.status === 'closed' && r.dupOf && r.dupOf !== at) { at = r.dupOf; continue; }
    break;
  }
  if (!r) return 'missing';
  if (r.status === 'open' || r.status === 'routed') return unread ? 'unread' : r.status;
  return null;
}
/* → { shaped, stages: [{ id, row, backlog, done, needs, unblocks, outside, impact, size, blockedBy, dependents, score,
   ratio, rank }], top, gaps, warnings }: `gaps` what a shaped table gets wrong (a missing column, an unknown id, a
   cycle, a value off its scale, a report not in the store), `warnings` what it cannot judge (main unread; the current
   stage blocked with nothing unblocked); `top` the first-ranked unblocked stage, or null. `blocks(id)` is reportState's
   shape. `owes`: exited, its phase checkout not on record, which blocks what needs it. */
export function stageOrder(text, plan, exits = loggedExits(), blocks = reportState) {
  const { tables: [rows = [], ...later], unread } = tablesOf(text), warnings = [];
  const gaps = unread.map(({ line, twice }) => (twice ? `one row for ${twice}: "${line.slice(0, 80)}" is a second, and only the first is read (§D 28)` : `the stage table's row "${line.slice(0, 80)}" to start with its stage's id, S<n>: a row that does not is no stage (§D 28)`));
  const have = ORDER_COLUMNS.filter((c) => rows.length && cellOf(rows[0], c) !== null);
  const shaped = have.length > 0, whole = have.length === ORDER_COLUMNS.length;
  if (shaped && !whole) gaps.push(`the stage table's ${ORDER_COLUMNS.filter((c) => !have.includes(c)).join(', ')} column(s): a table that orders its stages carries all four, ${ORDER_COLUMNS.join(', ')} (§D 28)`);
  const read = (row, backlog) => {
    const needs = shaped ? entries(cellOf(row, 'Needs')).map(needOf) : [];
    const unblocks = shaped ? entries(cellOf(row, 'Unblocks')).map(needOf) : [];
    const kind = String(cellOf(row, 'Impact') || '').replace(/[`*_]/g, '').trim().toLowerCase().split(/\W/)[0], impact = IMPACT[kind];
    const size = Number(String(cellOf(row, SIZE) || '').replace(/[`*_]/g, '').trim().match(/^\d+/)?.[0]);
    return { id: row.id, row, backlog, exited: !backlog && passed(row, exits, plan, planTitle(text)), done: !backlog && (passed(row, exits, plan, planTitle(text)) || waived(text, row.id)), owes: !backlog && !waived(text, row.id) && owesCheckout(row, exits, plan, planTitle(text)), needs, unblocks, outside: unblocks.filter(OUTSIDE), kind, impact, size: SIZES.includes(size) ? size : undefined };
  };
  const stages = rows.map((r) => read(r, false));
  const backlog = later.flat().filter((r) => !stages.some((s) => s.id === r.id)).map((r) => read(r, true));
  const all = [...stages, ...backlog], by = new Map(all.map((s) => [s.id, s]));
  if (whole) for (const s of all) {
    for (const n of s.needs) {
      if (n.kind === 'bad') gaps.push(`${s.id}'s Needs entry "${n.id}": a stage id, "report <id>", "session <name>" or "person: <what>" (§D 28)`);
      else if (n.kind === 'stage' && !by.has(n.id)) gaps.push(`${s.id} needs ${n.id}, which is no stage of the table or the Backlog: a Needs entry names a stage the plan has (§D 28)`);
    }
    if (s.backlog) continue;
    for (const u of s.unblocks) {
      if (u.kind === 'stage') gaps.push(`${s.id}'s Unblocks names ${u.id}: one stage names another only in Needs, so put ${s.id} in ${u.id}'s Needs (§D 28)`);
      else if (!OUTSIDE(u)) gaps.push(`${s.id}'s Unblocks entry "${u.id}": outside the plan only, "session <name>" or "report <id>" (§D 28)`);
    }
    if (!s.done && s.impact === undefined) gaps.push(`${s.id}'s Impact: speed, aim, stage or upkeep (§D 28)`);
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
  for (const s of all) visit(s.id, []);
  for (const c of cycles) gaps.push(`a cycle of needs, ${c}: no stage on it can start; cut one edge (§D 28)`);
  const said = new Set();
  for (const s of all) {
    s.blockedBy = s.done ? [] : s.needs.flatMap((n) => {
      if (n.kind === 'stage') return !by.has(n.id) ? [] : !by.get(n.id).done ? [n.id] : by.get(n.id).owes ? [`${n.id}'s checkout`] : [];
      if (n.kind === 'report') {
        const why = blocks(n.id);
        if (why === 'missing') { if (!said.has(n.id)) gaps.push(`${s.id} needs report ${n.id}, which bin/report's store does not have: name a report it holds (bin/report list) (§D 28)`); said.add(n.id); return []; }
        if (why === 'unread') { if (!said.has(n.id)) warnings.push(`report ${n.id} not judged: main unread`); said.add(n.id); return []; }
        return why ? [`report ${n.id}${why === 'open' ? '' : ` (${why})`}`] : [];
      }
      if (n.kind === 'session') return [`session ${n.id}`];
      if (n.kind === 'person') return [`person: ${n.id}`];
      return [];
    });
  }
  for (const s of all) {
    // the stages still to run that need this one, directly or further down, the walk passing through done ones
    const seen = new Set(), queue = [s.id];
    while (queue.length) { const at = queue.shift(); for (const t of all) if (!seen.has(t.id) && t.id !== s.id && t.needs.some((n) => n.kind === 'stage' && n.id === at)) { seen.add(t.id); queue.push(t.id); } }
    s.dependents = [...seen].filter((id) => !by.get(id).done);
    // a speed stage (Impact speed) makes every stage after it faster, so every one still to run counts as needing it
    // (the person, 2026-12-15: "things that can improve speed shouldn't be left to the end")
    if (s.kind === 'speed') s.dependents = all.filter((t) => t.id !== s.id && !t.done && !s.needs.some((n) => n.kind === 'stage' && n.id === t.id)).map((t) => t.id);
    s.score = s.dependents.length + s.outside.length;
    s.ratio = s.impact && s.size ? s.impact / s.size : 0;
  }
  const ranked = stages.filter((s) => !s.done && !s.blockedBy.length).sort((a, b) => b.score - a.score || b.ratio - a.ratio || rows.indexOf(a.row) - rows.indexOf(b.row));
  ranked.forEach((s, i) => { s.rank = i + 1; });
  const cur = by.get(currentStages(text)[0]);
  if (shaped && cur && !cur.done && cur.blockedBy.length && !ranked.length) warnings.push(`${cur.id} is blocked by ${cur.blockedBy.join(', ')}, and no stage is unblocked`);
  return { shaped, stages, top: shaped ? ranked[0]?.id || null : null, gaps, warnings };
}
/* An older plan's table, without the order's columns: said, never refused, until the table is edited to carry them. */
export function orderWarning(text) {
  if (!currentStages(text).length || !stageRows(text).length || stageOrder(text, null, [], () => null).shaped) return '';
  return `no ${ORDER_COLUMNS.join(', ')} columns: order not checked (§D 28)`;
}

/* A stage row in the head (above # Log or # Archive) named with another prefix (P1, M2), or numbered below the row
   before it across the stage table and the Backlog: one gap each (§D 28). */
export function numberingGaps(text) {
  const head = String(text || '').split(/^# (?:Log|Archive)\b/m)[0], gaps = [];
  let last = null, inStages = false;
  for (const line of head.split('\n')) {
    if (!line.trim().startsWith('|')) { inStages = false; continue; }
    const first = (cellsOf(line)[0] || '').replace(/[`*_]/g, '').trim();
    if (/^stage$/i.test(first)) { inStages = true; continue; }
    if (!inStages) continue;
    const other = first.match(/^([A-RT-Z])(\d+)[a-z]?\b/);
    if (other) { gaps.push(`stage "${first.split(/\s/)[0]}": every stage is S<n>, one prefix for the whole plan (§D 28)`); continue; }
    const m = first.match(new RegExp(`^(${ID})\\b`));
    if (!m) continue;
    const n = Number(m[1].match(/\d+/)[0]);
    if (last && n < last.n) gaps.push(`${m[1]} comes after ${last.id}: number the stages in the order they run, the Backlog after the table (§D 28)`);
    last = { id: m[1], n };
  }
  return gaps;
}
/* Re-validation (§D 28): a stage that becomes current is checked against what has moved since it was laid out before
   its first full-size edit. When it became current is what this machine saw, never what the plan says: each change of a
   plan's current stage is one line of toolkit-stage-current.jsonl, { plan, stage, since: YYYY-MM-DD, first }, written by
   whichever reader (the plan gate, bin/status) sees it first; a plan's first line is `first`. The key is the plan's
   path, since a plan carries no id of its own and its title and Aim are what a re-validation may edit; a path changes
   when a session takes a plan up (mv), so a first sight is no proof the stage is fresh: past REVALIDATE_FROM it owes
   the lines unless its stage is the table's first row (a plan just laid out). On the rule's start day a first sight
   owes none: those plans were current before this machine watched them. The plan's title is kept beside it, so one that
   moved in the middle of its stage has `began`, the day the stage became current at the path it left: what a stage owes
   as it opens (openingGaps) is not asked twice. */
export const REVALIDATE_FROM = '2026-12-15';
export const currentFile = () => path.join(stateDir(), 'toolkit-stage-current.jsonl');
const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/* The record of `plan`'s current `stage`, written when it, the title or the Aim changed: { stage, since, first, title, aim, began, was }. `today` for the tests. */
export function noteCurrent(plan, stage, today = day(), file = currentFile()) {
  const key = path.resolve(String(plan || ''));
  let last = null, left = null; const { title, aim } = planAt(key);
  try { for (const l of fs.readFileSync(file, 'utf8').split('\n')) { try { const r = JSON.parse(l); if (r.plan === key) last = r; else if (title && r.title === title && r.stage === stage) left = r; } catch { /* a torn line */ } } } catch { /* none yet */ }
  const held = last && last.stage === stage;
  if (held && (!title || (last.title === title && (!aim || last.aim === aim)))) return last;
  // (`was`: the titles this plan had, so one moved and then given another is still followed to where it was: placesOf. Given another as its next stage
  // opens, it is the same plan by its Aim; with another Aim the file was taken for another plan)
  const its = last && (held || (!!aim && last.aim === aim));
  const was = [...new Set([...(its && last.title && last.title !== title ? [...(last.was || []), last.title] : (last?.title === title ? last : left)?.was || [])])];
  const rec = { ...(held ? last : { plan: key, stage, since: today, first: !last, ...(left && titleAt(left.plan) !== title ? { began: left.began || left.since } : {}) }), ...(title ? { title } : {}), ...(aim ? { aim } : {}), ...(was.length ? { was } : {}) };
  try { fs.appendFileSync(file, JSON.stringify(rec) + '\n'); } catch { /* read-only: seen again next time */ }
  return rec;
}
/* Every path a plan is on record at, by the stage exits log and the current stages' (it moves with the session that takes it up). */
export function placesOf(plan, title, files = [exitsFile(), currentFile()]) {
  const all = files.flatMap((f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '').split('\n')).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
  const key = path.resolve(String(plan)), titles = [title, ...(all.filter((e) => e?.plan && path.resolve(String(e.plan)) === key && e.title === title).at(-1)?.was || [])];
  return [...new Set([key, ...all.filter((e) => e?.plan && titles.some((t) => samePlan(e, plan, t))).map((e) => path.resolve(String(e.plan)))])];
}
/* The current stage's own section: from its "Current stage:" line to the next heading. */
export function currentSection(text) {
  const seen = shown(text), at = seen.search(new RegExp(CURRENT, 'im'));
  if (at < 0) return '';
  const body = seen.slice(at).split('\n').slice(1), end = body.findIndex((l) => /^#/.test(l));
  return (end < 0 ? body : body.slice(0, end)).join('\n');
}
/* The two lines a stage's re-validation writes, each dated, each a labelled clause per question; what each clause says
   is read at review (closing.mjs), and a clause that settles anything cites its source (§D 10). */
export const REVALIDATED = ['aim', 'needs', 'exit', 'before', 'size', 'moved'];
export const TOKENS = ['models', 'parallel', 'trimmed', 'clears', 'budget'];
export const dated = (sec, word) => [...sec.matchAll(new RegExp(`^\\W*${word}\\s*\\((\\d{4}-\\d{2}-\\d{2})\\)\\s*:(.*)$`, 'gim'))].map((m) => ({ date: m[1], body: m[2] }));
const lacks = (body, terms) => terms.filter((t) => !new RegExp(`(?<![\\w-])${t}\\s*:`, 'i').test(body.replace(/[*_`]/g, '')));
/* What the current stage's re-validation lacks: [] when it holds, or the stage owes none (current before
   REVALIDATE_FROM; or first seen on that day, or at the table's first row). */
export function revalidationGaps(text, rec) {
  if (!rec || rec.since < REVALIDATE_FROM) return [];
  if (rec.first && (rec.since === REVALIDATE_FROM || stageRows(text)[0]?.id === rec.stage)) return [];
  const sec = currentSection(text), gaps = [], id = rec.stage;
  const best = (word, terms) => dated(sec, word).filter((l) => l.date >= rec.since).map((l) => ({ ...l, miss: lacks(l.body, terms) })).sort((a, b) => a.miss.length - b.miss.length)[0];
  const r = best('Revalidated', REVALIDATED);
  if (!r) gaps.push(`a "Revalidated (YYYY-MM-DD): …" line under "Current stage: ${id}", dated ${rec.since} or later (${id} became current then): before ${id}'s first full-size edit, check what moved since it was laid out, a clause each, ${REVALIDATED.map((t) => `"${t}:"`).join(', ')}, ending "holds" or "adjusted: <what>" (§D 28)`);
  else {
    if (r.miss.length) gaps.push(`${id}'s Revalidated line to answer ${r.miss.map((t) => `"${t}:"`).join(', ')} (§D 28)`);
    if (!/(?<![\w-])(?:holds\b|adjusted\s*:)/i.test(r.body)) gaps.push(`${id}'s Revalidated line to end in "holds" or "adjusted: <what>" (§D 28)`);
  }
  const t = best('Tokens', TOKENS);
  if (!t) gaps.push(`a "Tokens (YYYY-MM-DD): …" line under "Current stage: ${id}", dated ${rec.since} or later: ${id}'s token plan, a clause each, ${TOKENS.map((x) => `"${x}:"`).join(', ')} (§D 28 Tokens)`);
  else if (t.miss.length) gaps.push(`${id}'s Tokens line to answer ${t.miss.map((x) => `"${x}:"`).join(', ')} (§D 28 Tokens)`);
  return gaps;
}
/* What a stage lacks to open finite (§D 28): its closed list, and for each criterion of its record a command that reads it or a
   step that builds one (its exit wants the command). One that became current before REPORTS_FROM is asked for neither here; a list it holds is judged whenever it was written. */
export const REPORTS_FROM = '2026-12-25';
export function openingGaps(text, rec, plan, on = {}) {
  if (!rec) return [];
  const id = rec.stage, l = stageList(text, id, plan, on), gaps = l.gaps.map((g) => `${g} (§D 28)`);
  if ((rec.began || rec.since) < REPORTS_FROM) return gaps;
  if (!l.closed && !gaps.length) gaps.push(`the reports that hold ${id} open, a line of the plan's head closed as it opens: ${REPORTS_SHAPE(id)}; any other is fixed after the stage (§D 28)`);
  const owed = (recordOf(text, id, on.tree)?.criteria || []).filter((c) => !String(c.step || '').trim());
  return [...gaps, ...unreadCriteria({ criteria: owed }).map((c) => `a command for each criterion ${id} opens with, or the step that builds it (phases.json): ${c} (§D 28)`)];
}
/* What a staged plan lacks before full-size work: one "Current stage:" line; a "Stage: Sx" line under the Goal naming
   it, or a dated "Deviation (YYYY-MM-DD): <why>" there for a piece of another stage; and a logged exit 0 for every stage
   the plan has passed (each row before the current one) or calls done (its Today cell), unless a line waives that
   exit in its own form, "Deviation (YYYY-MM-DD): exit Sx: <why>" (a piece's Deviation never does). A table that orders
   its stages (stageOrder) is held to its columns and its current stage to the top-ranked unblocked one, unless a line
   says "Deviation (YYYY-MM-DD): order Sx: <why>"; there a stage is passed by its Today cell, not by its row. `goal` is the Goal
   section's text (gates.mjs section), `plan` the plan's file, which each logged exit names. */
export function phaseGaps(text, goal, plan, exits = loggedExits(), blocks = reportState, seen = noteCurrent) {
  const cur = currentStages(text);
  // (one hidden by a fence or a comment that never closes, which a line put after the text is still in, is no plan without a stage)
  if (!cur.length) return new RegExp(CURRENT, 'im').test(text) && shownLines(`${text}\n\nend`).at(-1).hid ? ['its "Current stage:" line to be shown: a code fence or an HTML comment above it is never closed'] : [];
  if (cur.length > 1) return [`one "Current stage:" line (the plan has ${cur.length}: ${cur.join(', ')})`];
  const now = cur[0], gaps = [];
  const piece = (String(goal || '').match(new RegExp(`^[ \\t>*_-]*Stage[*_]*\\s*:\\s*[*_]*(${ID})\\b`, 'im')) || [])[1];
  const deviation = deviates(goal);
  if (!piece) gaps.push(`a "Stage: ${now}" line under Goal: the stage this piece serves (the plan's current stage is ${now})`);
  else if (piece !== now && !deviation) gaps.push(`this piece is ${piece}, the current stage is ${now}: work the current stage, or add "Deviation (<date>): <why>" under Goal`);
  const rows = stageRows(text), at = rows.findIndex((r) => r.id === now);
  // (one a fence or a comment holds, and no other, is no plan without stages)
  const unseen = !rows.length && shownLines(text).find((l) => l.hid && l.raw.trim().startsWith('|') && /^stage$/i.test(cellsOf(l.raw)[0] || ''));
  if (unseen) gaps.push(`its stage table to be shown: ${unseen.hid} holds it (line ${unseen.n})`);
  if (rows.length && at < 0) gaps.push(`a row for ${now} in the stage table`);
  // top-down: every stage says what it is for and how that is measured, so each piece can say which goal it moves (§D 28)
  const cols = ['goal', 'measure'].filter((c) => rows.length && cellOf(rows[0], c) === null);
  if (cols.length) gaps.push(`${cols.map((c) => `a ${c[0].toUpperCase() + c.slice(1)} column`).join(' and ')} in the stage table: each stage's goal in plain words and how it is measured (§D 28)`);
  // a table that orders its stages (§D 28): row order no longer says which stages have passed; the current stage is the
  // top-ranked unblocked one, or the plan says why not
  const order = rows.length ? stageOrder(text, plan, exits, blocks) : { shaped: false, stages: [], gaps: [], warnings: [] };
  gaps.push(...order.gaps);
  const orderWaived = deviates(text, `order ${now}\\s*:\\s*`);
  const doneCell = (r) => /^\W*done\b/i.test(cellOf(r, 'Today') || '');
  const owed = rows.filter((r, i) => ((!order.shaped && i < at) || doneCell(r)) && !passed(r, exits, plan, planTitle(text)) && !waived(text, r.id)).map((r) => r.id);
  // a top stage the plan calls done is owed its exit, not the current stage: the exit's gap below says so
  if (order.top && order.top !== now && at >= 0 && !orderWaived && !owed.includes(order.top)) {
    const t = order.stages.find((s) => s.id === order.top), c = order.stages.find((s) => s.id === now);
    const why = c.done ? `${now} has exited` : c.blockedBy.length ? `${now} is blocked by ${c.blockedBy.join(', ')}` : `${now} unblocks ${c.score}, impact ÷ size ${+c.ratio.toFixed(2)}`;
    gaps.push(`the current stage to be the top-ranked unblocked one, ${order.top} (unblocks ${t.score}, impact ÷ size ${+t.ratio.toFixed(2)}; ${why}): make ${order.top} current, or add "Deviation (<date>): order ${now}: <why>" (§D 28)`);
  }
  if (owed.length) gaps.push(`a logged exit 0 for ${owed.join(', ')} (bin/status --exit <stage>), or a waiver, "Deviation (<date>): exit <stage>: <why>": a stage is done only when its exit command passed`);
  // the next stage opens on what the ones it needs left behind being settled, not on their exits alone (§D 28)
  const needed = order.shaped ? order.stages.find((s) => s.id === now)?.needs.map((x) => x.id) || [] : rows.slice(0, Math.max(at, 0)).map((r) => r.id);
  const unsettled = order.stages.filter((s) => s.owes && s.id !== now && needed.includes(s.id)).map((s) => s.id);
  if (unsettled.length) gaps.push(`the phase checkout of ${unsettled.join(', ')} on record, which ${now} needs: run bin/status --checkout ${unsettled.join(',')} --plan ${plan} and settle what it lists (§D 28)`);
  // a stage ahead is one whose exit is already a command; until then it is a Backlog row, not a stage (§D 28, Stage-Gate)
  const ahead = at < 0 ? [] : order.shaped ? order.stages.filter((s) => !s.done && s.id !== now).map((s) => s.row) : rows.slice(at + 1);
  const unexited = ahead.filter((r) => !exitCommand(r)).map((r) => r.id);
  if (unexited.length) gaps.push(`an exit command (\`backticked\` in its Exit cell) for ${unexited.join(', ')}, or move each to a Backlog list: a stage ahead without one is backlog, not a stage (§D 28)`);
  // one numbering, read in the order the stages run (§D 28, the person 2026-12-15: "you have a mix of ps and s thats
  // unclear", "numbers 1 and then 0? … make it readable"): every stage row in the head's tables is S<n>, and n never
  // goes down from one row to the next, the stage table and the Backlog read as one list
  gaps.push(...numberingGaps(text));
  // the head, what every gate and reader reads, stays short: history goes below a top-level heading (# Archive, # Log)
  // a stage that became current is re-validated before its first full-size edit (§D 28)
  const rec = seen(plan, now);
  gaps.push(...revalidationGaps(text, rec), ...openingGaps(text, rec, plan));
  gaps.push(...sizeGaps(text, rec));
  const head = headLines(text);
  if (head > HEAD_LINES) gaps.push(`a head of at most ${HEAD_LINES} lines (it has ${head}): move history, closed pieces and parked detail below a top-level "# Log" heading (§D 28)`);
  return gaps;
}

/* The progress ledger (§D 28): each full-size piece a staged plan closes says what it moved of its stage's Exit or the
   Aim's success line, on a "progress:" line under Goal ("progress: none — <why>" when nothing), and is logged by the
   stage it serves (its Goal's "Stage:", else the current one) to toolkit-progress.jsonl, local to this machine. STALL
   pieces in a row of the current stage that moved nothing are a stall (Magentic-One's stall count > 2,
   arxiv.org/html/2411.04468v1): the closing gate (gates.mjs stopGate) refuses the piece until the stage is re-validated
   on a new Revalidated line that answers every clause, which starts the count again. A plan is matched by its path or
   its title, since a session taking it up moves it to its own path. */
export const progressFile = () => path.join(stateDir(), 'toolkit-progress.jsonl');
export const STALL = 3; // Magentic-One replans when its stall count passes two (arxiv.org/html/2411.04468v1); Agent Framework's max_stall_count 3
export const lastProgress = (goal) => { const all = [...String(goal || '').matchAll(/^\W*progress\W*:[ \t*_`"]*(\S[^\n]*)$/gim)]; return all.length ? all[all.length - 1][1].trim() : null; };
const NONE = /^(?:none|nothing|n\/?a|no\b)/i;
export const moved = (p) => !NONE.test(String(p || '').replace(/[*_`"]/g, '').trim());
const reasoned = (p) => /^\w+(?:\/\w+)?\s*(?:—|–|-|:|,|\()\s*\S/.test(String(p || '').replace(/[*_`"]/g, '').trim());
// what starts the count again: the number of whole Revalidated lines under the current stage (an edit of one is not a replan)
const replans = (text) => dated(currentSection(text), 'Revalidated').filter((l) => !lacks(l.body, REVALIDATED).length && /(?<![\w-])(?:holds\b|adjusted\s*:)/i.test(l.body)).length;
const pieceStage = (text, goal) => (String(goal || '').match(new RegExp(`^[ \\t>*_-]*Stage[*_]*\\s*:\\s*[*_]*(${ID})\\b`, 'im')) || [])[1] || currentStages(text)[0];
const ledger = (text, plan, file) => {
  const key = path.resolve(String(plan || '')), title = planTitle(text), out = [];
  try { for (const l of fs.readFileSync(file, 'utf8').split('\n')) { try { const r = JSON.parse(l); if (r.plan === key || (!!title && r.title === title)) out.push(r); } catch { /* a torn line */ } } } catch { /* none yet */ }
  return out;
};
/* What the closing piece owes the ledger: [] when it is accounted, else one gap. */
export function progressGaps(text, goal, plan, file = progressFile()) {
  const stage = currentStages(text)[0];
  if (!stage) return [];
  const p = lastProgress(goal), what = `a "progress:" line under Goal for this piece: what of ${stage}'s Exit, or of the Aim's success line, it moved and the check that showed it, or "progress: none — <why>" (§D 28, the progress ledger)`;
  if (!p) return [what];
  if (!moved(p) && !reasoned(p)) return [`the progress line to say why nothing moved: "progress: none — <why>" (§D 28)`];
  const past = ledger(text, plan, file);
  if (past.length && past[past.length - 1].progress === p) return [`${what}, replacing the line the last piece logged`];
  if (moved(p) || pieceStage(text, goal) !== stage) return [];
  const mark = replans(text), mine = past.filter((r) => r.stage === stage);
  let run = 0;
  for (let i = mine.length - 1; i >= 0 && !mine[i].moved && mine[i].replans === mark; i--) run++;
  return run + 1 >= STALL ? [`a replan: ${run + 1} pieces in a row moved nothing toward ${stage}'s Exit or the Aim's success (the stall count, §D 28): before this piece closes, re-validate ${stage} on a new "Revalidated (YYYY-MM-DD): …" line under its Current stage (every clause, ending "holds" or "adjusted: <what>": what the next piece is now), which starts the count again`] : [];
}
/* The closed piece, appended to the ledger. */
export function logProgress(text, goal, plan, file = progressFile()) {
  const p = lastProgress(goal);
  if (!currentStages(text)[0] || !p) return;
  const lesson = [...String(goal || '').matchAll(LESSON)].pop()?.[1].trim();
  try { fs.appendFileSync(file, JSON.stringify({ plan: path.resolve(String(plan)), title: planTitle(text), stage: pieceStage(text, goal), progress: p, moved: moved(p), replans: replans(text), ...(lesson ? { lesson } : {}) }) + '\n'); } catch { /* read-only: this piece goes unlogged, and the stall count misses it */ }
}

/* A piece's lesson (§D 28, Bounded work): a piece that closes (its Goal gains an outcome line its start record did not
   see) with evidence of a mistake that would repeat writes it to its home, under Goal: "lesson: report <id> — <the
   mistake, one line>", <id> a report this session opened, reopened or joined (--same) since the piece started, or "lesson: none — <why it cannot
   repeat>". The evidence, all since the piece's start record: a tree with 2 or more review rounds, the appetite passed,
   a gate refusal logged against this plan and piece (refusals.mjs), the push gate's left out: it is where the batch's
   review is asked for by design (gates.mjs stopGate: a turn's end never demands one), so every piece that pushes meets it, or a "course:" line that says it corrected. A clean
   piece owes nothing; a plan with no appetite keeps no start record, so it owes nothing either (no clock to measure
   from). [] when it owes nothing, else one gap that names the evidence. */
const LESSON = /^\W*lesson\W*:[ \t*_`"]*(\S[^\n]*)$/gim;
// a "course:" line that says it corrected: a positive "corrected", no nothing, never, none, no or not before it in its clause
const corrected = (goal) => [...String(goal || '').matchAll(/^\W*course\W*:([^\n]*)$/gim)].some(([, l]) =>
  [...l.matchAll(/\bcorrected\b/gi)].some((m) => !/\b(?:nothing|never|none|no|not)\b/i.test(l.slice(0, m.index).split(/[,;.:—–()]/).pop())
    && !/^\W*(?:nothing|none|no)\b/i.test(l.slice(m.index + m[0].length))));
const budgetOf = (text) => (String(text || '').match(/^#+\s*Budget(?![\w-])[^\n]*\n([\s\S]*?)(?=^#+\s|(?![\s\S]))/im) || [])[1] || '';
// a round stored before opens was kept counts as one, opened at its last (it never shows two it cannot date)
const opensOf = (r) => (Array.isArray(r?.opens) ? r.opens : r?.last ? [r.last] : []);
export function lessonGaps(st, text, goal, piece, { now = Date.now(), refusals = path.join(stateDir(), 'toolkit-refusals.jsonl'), reports, session = process.env.CLAUDE_CODE_SESSION_ID || '' } = {}) {
  const out = outcomeLines(goal);
  if (!piece || !Number.isFinite(piece.at) || !out || out === piece.outcomes) return [];
  const since = (t) => (typeof t === 'number' ? t : Date.parse(t)) >= piece.at, evidence = [];
  // (a round counts by when it opened (gates.mjs countRound): an earlier piece's rounds on the same tree that day are not this one's)
  const rounds = Object.values(st?.rounds || {}).map((r) => opensOf(r).filter(since).length).filter((n) => n >= 2);
  if (rounds.length) evidence.push(`${Math.max(...rounds)} review rounds`);
  const ms = appetiteMs(budgetOf(text));
  if (ms !== null && now - piece.at > ms) evidence.push(`appetite ${Math.round((now - piece.at) / 60000)}/${Math.round(ms / 60000)} min`);
  let refused = 0;
  try { for (const l of fs.readFileSync(refusals, 'utf8').split('\n')) { try { const r = JSON.parse(l); if (r.kind === 'refusal' && r.gate !== 'push-review' && r.plan === piece.plan && r.piece === piece.at) refused++; } catch { /* a torn line */ } } } catch { /* none yet */ }
  if (refused) evidence.push(`${refused} gate refusal${refused > 1 ? 's' : ''}`);
  if (corrected(goal)) evidence.push('the course corrected');
  if (!evidence.length) return [];
  const all = [...String(goal || '').matchAll(LESSON)], said = all.length ? all[all.length - 1][1].replace(/[*_`"]/g, '').trim() : '';
  const ask = `a "lesson:" line under Goal (${evidence.join('; ')}): "lesson: report <id> — <the mistake that would repeat, one line>", <id> a report opened with bin/report open since this piece started (with --meanwhile \"<what sessions do until the fix lands>\", so this session and the next act on it now), or "lesson: none — <why it cannot repeat>" (§D 28, Bounded work)`;
  if (/^none\s*(?:—|–|-|:)\s*\S/i.test(said)) return [];
  const m = said.match(/^report\s+([\w-]+)\s*(?:—|–|-|:)\s*\S/i);
  if (!m) return [ask];
  // (this session's own open, reopen or --same join (reports.mjs, by): another session's report is not this piece's lesson)
  if (!session || !events(...(reports ? [reports] : [])).some((e) => ['open', 'reopen', 'join'].includes(e.kind) && e.id === m[1] && e.by === session && Number(e.at) >= piece.at)) return [`${ask}: report ${m[1]} was not opened since this piece started`];
  return [];
}

/* A stage past its Size (§D 28): a stage row's Size cell is its appetite in days, counted from the day this machine saw
   it become current (toolkit-stage-current.jsonl). Once more days than that have passed, no new full-size piece starts
   in it until a whole Revalidated line dated on or after the day its Size ran out says it holds or what it adjusted, as
   the stall count asks: an overrun stage is re-shaped, never extended by default. `today` for the tests. */
export function sizeGaps(text, rec, today = new Date()) {
  const row = rec && stageRows(text).find((r) => r.id === rec.stage), size = parseFloat(cellOf(row, SIZE));
  if (!row || !Number.isFinite(size) || !rec.since) return [];
  const out = new Date(`${rec.since}T12:00:00`);
  out.setDate(out.getDate() + Math.ceil(size));
  const due = day(out);
  if (day(today) <= due) return [];
  const ok = dated(currentSection(text), 'Revalidated').some((l) => l.date >= due && !lacks(l.body, REVALIDATED).length && /(?<![\w-])(?:holds\b|adjusted\s*:)/i.test(l.body));
  return ok ? [] : [`a replan: ${rec.stage} is past its Size of ${size} day(s) (current since ${rec.since}): before a new full-size piece, re-validate it on a new "Revalidated (YYYY-MM-DD): …" line under its Current stage, dated ${due} or later (every clause, ending "holds" or "adjusted: <what>") (§D 28)`];
}

/* Piece appetite (§D 28): the Budget's "appetite:" line names a duration ("3 hours", "45 min", "1 day"), timed from the
   piece's start record in toolkit-piece-start.jsonl, never the per-session first edit, so a piece taken up by a second
   session keeps its clock. A plan with an appetite writes a start record on its first gate call with none open, carrying a
   hash of its Goal (the close's own lines, outcome, course, progress and lesson, left out) and the outcome lines the Goal already
   held (`outcomes`), with those seen last (`saw`); a changed Goal is a new piece with a new clock. Every piece close (gates.mjs close) writes its end. A plan is
   matched by its path only: plans share titles ("# Plan"). */
export const startFile = () => path.join(stateDir(), 'toolkit-piece-start.jsonl');
// a minute, an hour and a day in ms: the units an appetite line is written in
const UNIT = { m: 60 * 1000, h: 3600 * 1000, d: 24 * 3600 * 1000 };
/* The appetite's duration in ms, or null where the line names none (only rounds or usage). */
export function appetiteMs(budget) {
  const line = (String(budget || '').match(/^\W*appetite\W*(?:\([^)\n]*\)\W*)?:(.*)$/im) || [])[1];
  const m = line && line.match(/(\d+(?:\.\d+)?)\s*(min(?:ute)?s?|m|h(?:ours?|rs?)?|days?|d)(?![a-z])/i);
  return m ? Number(m[1]) * UNIT[m[2][0].toLowerCase()] : null;
}
const startsOf = (plan, file) => {
  const key = path.resolve(String(plan || '')), out = [];
  try { for (const l of fs.readFileSync(file, 'utf8').split('\n')) { try { const r = JSON.parse(l); if (r.plan === key) out.push(r); } catch { /* a torn line */ } } } catch { /* none yet */ }
  return out;
};
const CLOSE_LINE = /^\W*(?:outcome|course|progress|lesson)\W*:/i;
// the Goal's outcome lines, joined: an outcome counts for a piece only if these differ from what its start record saw
export const outcomeLines = (goal) => String(goal || '').split('\n').filter((l) => /^\W*outcome\W*:/i.test(l)).map((l) => l.trim()).join('\n');
export const goalHash = (goal) => createHash('sha1').update(String(goal || '').split('\n').filter((l) => !CLOSE_LINE.test(l)).map((l) => l.trim()).filter(Boolean).join('\n')).digest('hex');
/* The open piece of `plan`: its start record ({ at, outcomes, saw }), written now when none is open or its Goal changed;
   null for a plan with no appetite, which keeps no clock. */
export function pieceStart(text, plan, goal, budget, now = Date.now(), file = startFile()) {
  if (appetiteMs(budget) === null) return null;
  const last = startsOf(plan, file).pop(), hash = goalHash(goal), lines = outcomeLines(goal);
  const open = last && !last.end, saw = last?.saw ?? (open ? last.outcomes ?? '' : lines);
  const same = open && Number.isFinite(last.at) && last.goal === hash;
  if (same && saw === lines) return last;
  // a Goal changed mid-piece keeps the piece's promise and what it began from (moves.mjs); of its outcome lines, only
  // those seen under the old Goal were written before the new piece: one written in the edit that changed it is its own
  const kept = open ? { before: last.before, root: last.root, promised: last.promised, none: last.none, seen: last.seen } : {};
  const rec = same ? { ...last, saw: lines } : { plan: path.resolve(String(plan)), title: planTitle(text), goal: hash, outcomes: lines.split('\n').filter((l) => saw.split('\n').includes(l)).join('\n'), saw: lines, at: now, ...kept };
  try { fs.appendFileSync(file, JSON.stringify(rec) + '\n'); } catch { /* read-only: the clock starts again next call */ }
  return rec;
}
/* The piece open under `plan`, whatever its text says now: null when none is. */
export function pieceOf(plan, file = startFile()) {
  const last = startsOf(plan, file).pop();
  return last && !last.end ? last : null;
}
/* The same, null too when its Goal changed: a new piece to the clock. */
export function openPiece(plan, goal, file = startFile()) {
  const last = pieceOf(plan, file);
  return last && last.goal === goalHash(goal) ? last : null;
}
/* Adds to the open piece's start record (its promise, and the numbers it began from). */
export function keepOnPiece(plan, more, file = startFile()) {
  const last = pieceOf(plan, file);
  if (last) try { fs.appendFileSync(file, JSON.stringify({ ...last, ...more }) + '\n'); } catch { /* read-only: counted again next call */ }
}
/* The piece closed: the next one starts its own clock, and every outcome the plan holds now is this one's. */
export function pieceEnd(text, plan, now = Date.now(), file = startFile()) {
  const last = startsOf(plan, file).pop();
  if (!last || last.end) return; // no clock open: nothing to end
  try { fs.appendFileSync(file, JSON.stringify({ plan: path.resolve(String(plan)), title: planTitle(text), at: now, end: true, saw: outcomeLines(text) }) + '\n'); } catch { /* read-only */ }
}

// a line shown that says only that ("Status: done"), never a sentence about when it will be
export const planDone = (text) => /^[ \t>*_#-]*status[ \t*_]*:[ \t*_]*done[ \t*_.]*$/im.test(shown(text));
// a plan untouched for two weeks is no longer work in flight: it is not handed on
const OPEN_FOR = 14 * 24 * 3600 * 1000;
export const inFlight = (at, now = Date.now()) => now - at < OPEN_FOR;
/* The stages still to run, each with the open plans that have it, the shared plans folder's and each session's: what a
   report may be held for (reports.mjs). A stage leaves by its logged exit, its waiver or its dropped row, and with its plan: done, gone, or a
   session's untouched for two weeks. A plan the other machine alone has is no plan here, so a hold for its stage is asked
   again. A folder or a plan that is there and cannot be read is said, never read as none. `shared`: the shared folder's
   plans alone. */
export function stagesToRun({ now = Date.now(), exits = loggedExits(), shared = false } = {}) {
  const read = (what, get, none) => { try { return get(); } catch (e) { if (e.code === 'ENOENT') return none; throw new Error(`${what} was not read: ${e.code || e.message}`); } };
  const inside = (dir, mine) => read(`the folder of plans ${path.basename(dir)}`, () => fs.readdirSync(dir), []).filter(mine).map((f) => path.join(dir, f));
  const own = shared ? [] : inside(stateDir(), (f) => /^toolkit-plan-.+(?<!\.done)\.md$/.test(f)).filter((p) => inFlight(read(`the plan ${path.basename(p)}`, () => fs.statSync(p).mtimeMs, 0), now));
  const toRun = new Map();
  for (const plan of [...inside(plansDir(), (f) => f.endsWith('.md')), ...own]) {
    const text = read(`the plan ${path.basename(plan)}`, () => fs.readFileSync(plan, 'utf8'), '');
    // (what blocks a stage does not matter here, and asking it would read the reports again)
    if (!planDone(text)) for (const s of stageOrder(headText(text), plan, exits, () => null).stages) if (!s.done) toRun.set(s.id, [...(toRun.get(s.id) || []), path.basename(plan)]);
  }
  return toRun;
}
