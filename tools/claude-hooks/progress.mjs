/*
 * tools/claude-hooks/progress.mjs — the progress table a long session owes the person (toolkit-standard §D 28), put in
 * front of the session by hooks.mjs: beside a tool call, and as a turn's one refusal while it is still due.
 *
 * Written 2026-12-24: the person asked three times why a long run had stopped showing its progress ("they do only under
 * request and should happen by itself"). The table was a line in their rules, held only by the session's memory.
 *
 * The rows are the plan's (progressOf), the drawing bin/status's (progressTables). What the person was last
 * shown is read from the session's own replies in its transcript, never from a mark, so a table handed over and not
 * shown is still due.
 */
import fs from 'node:fs';
import path from 'node:path';
import { hasTranscript, plansDir } from './state-dir.mjs';
import { tail, TAIL } from './economy.mjs';
import { person } from './stop-items.mjs';
import { planDone, progressRows, currentStages, stageRows, cellOf, shown as shownText, headText, PROGRESS_HEAD, PROGRESS_SHAPE } from './stages.mjs';

// chosen 2026-12-24 with the person's third ask: a table at least each hour of work, and when a row moved this many points
const SHOW_EVERY = 3600 * 1000;
const MOVED = 10;

/* The columns of both tables the person is shown: the phases, and the milestones of the phase in work. */
export const TABLE_HEAD = ['Phase', 'Done', ...PROGRESS_HEAD.slice(1)], MILESTONE_HEAD = ['Milestone', ...TABLE_HEAD.slice(1)];
/* A cell's text as it is drawn: a "│" would read as a border, and a tab or another control character breaks the frame. */
export const drawnText = (s) => String(s).replace(/│/g, '|').replace(/[\p{Cc}\u2028\u2029]/gu, ' ');
const PHASE = /^[A-Z]{1,3}\d+[a-z]?$/, COUNT = /^(\d+)(?: of |\/)(\d+)$/, NONE = /^([—–-]?|no|not started)\.?$/i, FULL = /^(done\.?$|\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])(?!\d))/i;
/* A progress line's item as it is shown: "W1, 0 of 13: The route" is { id: W1, item: "W1 The route", done: "0/13" }.
   An item with no count has none. */
function named(said) {
  const item = said.replace(/^([*_`]+)((?:(?!\1).)+)\1$/, '$2').replace(/^([*_`]+)(\w+)\1/, '$2'); // (an id, or the whole item, in bold or code)
  const m = item.match(/^(.*?),\s*(\d+)(?: of |\/)(\d+)(?:\s+[\w-]+)?\s*(?::\s*(.*))?$/), front = m ? m[1] : item.split(/[\s:,]/)[0], rest = m?.[4] || '';
  const id = PHASE.test(front) ? front : '';
  return { id, item: !m ? item : !rest ? front : `${front}${id ? '' : ':'} ${rest}`, done: m ? `${m[2]}/${m[3]}` : '' };
}
/* A milestone's name: its text to the end of the first clause. The plan writes the whole of the work in that cell. */
const nameOf = (text) => text.split(/[.:;](?=\s|$)/)[0].trim();
/* The rows of each milestone table in a text, the one owner of what heads one and how a milestone is numbered: a table whose first
   row is "No. | Milestone" (met further down another table, it starts none: report 0886ce67). Each row is { l, c, head, no, id }:
   its line, its cells, the table's head in lower case, its number unmarked, and that number's match of MILESTONE_ID, or null. */
const MILESTONE_ID = /^([A-Z]{1,3})\d+[a-z]?(\.\w+)*$/;
function milestoneRows(text) {
  const out = [];
  let head = null;
  for (const l of shownText(text).split('\n').map((x) => x.trim())) {
    if (!l.startsWith('|')) { head = null; continue; }
    const c = l.replace(/^\||(?<!\\)\|$/g, '').split(/(?<!\\)\|/).map((x) => x.trim().replace(/\\\|/g, '|'));
    if (!head) { head = /^no\.?$/i.test(c[0]) && /^milestone$/i.test(c[1] || '') ? c.map((x) => x.toLowerCase()) : []; continue; }
    const no = c[0].replace(/[*`]/g, '');
    if (head.length) out.push({ l, c, head, no, id: MILESTONE_ID.exec(no) });
  }
  return out;
}
/* The milestones of the phase `id`: the rows whose number starts with it, of each table headed "No. | Milestone".
   Its Done cell is a count, an ISO date, evidence after it or none, or "done" (100%), or "no", "not started" or nothing (0%).
   Any other text there has no bar, and is named as unread. A table with no Done column says neither.
   A row numbered under another (W1.2.1, W1.2a) is its sub-item, shown while that one is in work. */
function milestonesOf(text, id) {
  const all = [], unread = [];
  for (const { l, c, head, no, id: isId } of milestoneRows(text)) {
    // (a task among the milestones is named; another phase's milestone is that phase's to show)
    if (!isId && !/^[\s:-]*$/.test(no)) { unread.push(`${l.slice(0, 80)} (no milestone's id)`); continue; }
    if (!no.startsWith(`${id}.`)) continue;
    // (a "|" inside a cell moves the ones after it: its Done would be read from another column)
    if (c.length > head.length || !c[1]) { unread.push(l.slice(0, 80)); continue; }
    const at = (name) => (head.includes(name) ? c[head.indexOf(name)] || '' : null), done = at('done'), said = done?.replace(/[*`]/g, '').trim(), n = said?.match(COUNT);
    const pct = n ? (Number(n[2]) ? Math.min(100, (100 * n[1]) / n[2]) : null) : NONE.test(said) ? 0 : FULL.test(said) ? 100 : null;
    if (done !== null && pct === null) unread.push(`${no}'s Done, "${said.slice(0, 60)}" (write a count, "<yyyy-mm-dd>: <evidence>", "done" or "not started")`);
    all.push({ no, item: `${no} ${nameOf(c[1])}`, done: n ? `${n[1]}/${n[2]}` : done === null || pct === null ? '' : pct ? '1/1' : '0/1', pct, waits: at('waits on') || '' });
  }
  const parent = (r) => all.find((p) => p !== r && r.no.startsWith(p.no) && /^(\.\d+|[a-z])$/.test(r.no.slice(p.no.length)));
  const under = (r) => {
    const its = all.filter((x) => parent(x) === r).map(under), n = its.filter(([x]) => x.pct === 100).length;
    // (counted from its sub-items while its own Done is empty)
    const self = its.length && r.done === '0/1' ? { ...r, done: `${n}/${its.length}`, pct: (100 * n) / its.length } : r;
    // (its sub-items stand under it only while it is in work: begun, by its own count or one of theirs, and not finished)
    const begun = self.pct !== 0 || its.some(([x]) => x.pct > 0); // (a table with no Done column says neither: shown as before)
    return [self, ...(self.pct === 100 || !begun ? [] : its.flat().map((x) => ({ ...x, item: `└ ${x.item.replace(/^└ /, '')}` })))];
  };
  const rows = all.filter((r) => !parent(r)).flatMap(under);
  // (what a finished one waited on, it waits on no more)
  return { rows: rows.map((r) => ({ item: r.item, done: r.done, pct: r.pct, waits: r.pct === 100 ? '' : r.waits })), unread };
}
/* The document a plan's "Source:" line names, by its path under plans/ ("wow/plan.md"), else ''. The line may be bold or a list item.
   It is read in the plan's head alone: a line of its log is history. */
export const sourceOf = (text) => (/^[ \t>*_+-]*Source[*_]*:[^\n]*?\bplans\/((?:[\w-][\w.-]*\/)*(?:[\w-][\w.-]*)?)/m.exec(shownText(headText(text))) || [])[1]?.replace(/\.+$/, '') || '';
/* The rows a staged plan may show: each a stage of its table, by id or by a phase id in its Stage cell ("S26 W0 Ready"), with a count, in the
   table's order. Any other goes to `unread` with why: a list of tasks told the person nothing of the plan (report 5a6fcba7).
   A plan with no stage table shows its own work items, as they are. */
function staged(rows, stages, unread) {
  const at = new Map(stages.flatMap((r, i) => String(cellOf(r, 'stage') || '').split(/[\s*`]+/).filter((w) => PHASE.test(w)).map((id) => [id, i])).reverse());
  stages.forEach((r, i) => at.set(r.id, i)); // (a row's own id over one a cell only names, and of two cells the first)
  if (!at.size) return rows;
  let last = -1;
  return rows.filter((r) => {
    const i = at.get(r.id), why = i === undefined ? 'no stage of the plan\'s stage table: "<stage id>, <n> of <m>: <name>"' : !r.done ? 'no count: "<stage id>, <n> of <m>: <name>"' : i === last ? 'a second row of one stage' : i < last ? 'out of the stage table\'s order' : '';
    if (why) unread.push(`${r.item} (${why})`); else last = i;
    return !why;
  });
}
/* What a plan says of its progress → { rows, milestones, unread, missed }: its "## Progress" lines, and the milestones of the phase in work.
   `unread` holds the lines that did not read, `missed` the milestones that did not.
   The phase in work is the one its "Current stage:" line names, by id or in its row ("S26 W0 Ready"), else the first not finished.
   Milestones stand in the plan, or in the document its Source line names (plans/<plan>/<file>.md). */
export function progressOf(text) {
  const { rows, unread } = progressRows(text), stages = stageRows(text), listed = staged(rows.map((r) => ({ ...r, ...named(r.item) })), stages, unread);
  const source = sourceOf(text), at = source.endsWith('.md') ? path.join(plansDir(), source) : null;
  let doc = null, failed = '';
  if (at) try { doc = fs.readFileSync(at, 'utf8'); } catch (e) { failed = e.code || e.message; }
  // (the phases drawn: the master's, its Source, where it heads any; a phase a stage row names in its Stage cell, "S34 R0 The whole", is that row's)
  const heads = doc !== null && phasesIn(doc).length ? doc : at && doc === null ? null : text;
  const aliases = (r) => [r.id, ...String(cellOf(stages.find((x) => x.id === r.id), 'stage') || '').split(/[\s*`]+/).filter((w) => PHASE.test(w))];
  const lost = [], phases = heads === null ? listed : whole(listed, heads, aliases, lost);
  const said = currentStages(text).flatMap((s) => [s, ...String(cellOf(stages.find((r) => r.id === s), 'stage') || '').split(/[\s*`]+/)]);
  // (the one in work: the one named, else the first not finished in the whole plan's order, listed or added: report 019cc5f6)
  const phase = phases.find((r) => r.id && said.includes(r.id)) || phases.find((r) => r.id && !(r.pct >= 100));
  // (the milestones of the phase in work: the plan's own over its Source's)
  const from = phase && milestonesOf(text, phase.id).rows.length ? text : at ? doc : text;
  const got = !phase ? { rows: [], unread: [] } : from === null ? { rows: [], unread: [] } : milestonesOf(from, phase.id);
  if (at && doc === null) got.unread.push(phase ? `the milestones of ${phase.id}, in plans/${source}: ${failed}` : `the phases in plans/${source}: ${failed}`);
  return { rows: phases, milestones: got.rows, unread, missed: [...new Set([...lost, ...got.unread])] };
}
/* The phases a document heads, "### W2 Phases that end", in its order, each id once: a heading whose id stands alone and takes the
   letters its milestones are numbered under (W1.1 makes W a phase's letters, so "## Q4 review" is no phase). */
function phasesIn(doc) {
  const text = shownText(doc), letters = new Set(), seen = new Set();
  // (the letters are read from milestones alone, as milestonesOf reads them: a version table's V1.2 makes no phase, report 0886ce67)
  for (const { id } of milestoneRows(doc)) if (id?.[2]) letters.add(id[1]);
  // (written "### R0 Setup", "### R0: Setup", "## P0. Setup" or "### **R1** Next")
  return [...text.matchAll(/^#{2,4}[ \t]+[*_`]*([A-Z]{1,3})(\d+[a-z]?)[*_`]*[.:]?(?:[ \t]+(.*))?$/gm)].filter(([, l, n]) => letters.has(l) && !seen.has(l + n) && seen.add(l + n)).map(([, l, n, name = '']) => ({ id: l + n, name: name.trim() }));
}
/* The phases of the whole plan: each its document heads, in that order, one the plan's own lines do not list drawn counted
   from its milestones (the person, 2026-12-31: "show whole masterplan progress"). */
function whole(phases, doc, aliases, unread) {
  const heads = phasesIn(doc);
  if (!heads.length) return phases;
  const added = heads.filter((h) => !phases.some((r) => aliases(r).includes(h.id))).map((h) => {
    const got = milestonesOf(doc, h.id), top = got.rows.filter((r) => !r.item.startsWith('└ ')), n = top.filter((r) => r.pct === 100).length;
    unread.push(...got.unread); // (a Done it cannot read is named, as the phase in work's are)
    // (no milestones, or none whose Done says anything, say no progress, so neither does their phase)
    const told = top.some((r) => r.pct !== null);
    return { id: h.id, item: `${h.id} ${h.name}`.trim(), done: told ? `${n}/${top.length}` : '', pct: told ? (100 * n) / top.length : null, waits: '' };
  });
  const all = [...phases, ...added], at = (r) => Math.min(...aliases(r).map((id) => heads.findIndex((h) => h.id === id)).filter((i) => i >= 0), Infinity);
  // (a row it does not head keeps to the headed row it followed, or to the top)
  const after = new Map([[null, []]]);
  let last = null;
  for (const r of all) if (at(r) < Infinity) { last = r; after.set(r, []); } else after.get(last).push(r);
  return [...after.get(null), ...all.filter((r) => at(r) < Infinity).sort((a, b) => at(a) - at(b)).flatMap((r) => [r, ...after.get(r)])];
}

/* The progress tables in a text as one list, its rows { item, pct }, or null. They are box or markdown tables, in any letter case,
   under TABLE_HEAD or MILESTONE_HEAD, or under PROGRESS_HEAD as they were drawn before. Of a row shown twice the last counts.
   A box row's further lines are the rest of its name; a markdown row is one line. A row with no bar is its own, its pct null.
   A line is split at the border it starts with: a "|" in a box's cell is text. */
export function tableIn(text) {
  const rows = [], heads = [PROGRESS_HEAD, TABLE_HEAD, MILESTONE_HEAD].map((h) => h.join('|').toLowerCase());
  let inside = 0, last = null; // (`inside`: the column its percent stands in)
  for (const l of String(text || '').split('\n').map((x) => x.trim())) {
    if (inside && /^(├|\|[\s:|-]+$)/.test(l)) { last = null; continue; }
    const c = l[0] === '│' ? l.replace(/^│|│$/g, '').split('│') : l[0] === '|' ? l.replace(/^\||(?<!\\)\|$/g, '').split(/(?<!\\)\|/).map((x) => x.replace(/\\\|/g, '|')) : null;
    if (c) c.forEach((x, i) => { c[i] = x.replace(/\*\*/g, '').trim(); });
    const head = c ? heads.indexOf(c.join('|').toLowerCase()) : -1;
    if (head >= 0 || !c) { inside = head < 0 ? 0 : head === 0 ? 1 : 2; last = null; continue; }
    if (!inside) continue;
    const pct = (c[inside] || '').match(/(\d+)\s*%/);
    // (markdown rows have no line between them, so a bar-less one joined the row above: "W0 Ready W1 Next", report 019cc5f6)
    if (last && !pct && l[0] === '│') { if (c[0]) last.item += ` ${c[0]}`; continue; }
    if (pct || c[0]) rows.push(last = { item: c[0], pct: pct ? Number(pct[1]) : null });
    if (l[0] === '|') last = null;
  }
  return rows.length ? rows.filter((r, i) => !rows.slice(i + 1).some((x) => x.item === r.item)) : null;
}

/* What the session last showed: { rows, worked }, the table's rows (null when none was shown in the last SHOW_EVERY of
   work) and the work since. Read back from the transcript's end, further only until either is known, so its cost
   follows an hour's records and never the file's size (680 MB on 2026-12-24). Records are taken by their time: one is
   written late at times, after newer ones. Throws when it cannot be read. */
export function lastShown(file, now) {
  if (!hasTranscript(fs, file)) return { rows: null, worked: 0 };
  for (let bytes = TAIL; ; bytes *= 2) {
    const size = fs.statSync(file).size, text = tail(file, bytes);
    if (text === null) throw new Error(`${file} could not be read`);
    let shown = null;
    const seen = [];
    for (const l of text.split('\n')) {
      let r; try { r = JSON.parse(l); } catch { continue; /* the tail's cut first line, or one half written */ }
      const at = Date.parse(r?.timestamp);
      // (what is said and done alone: a prompt's own bookkeeping records come before it, and would end its silence)
      if (!at || at > now || !['user', 'assistant'].includes(r.type)) continue;
      const peer = r.origin?.kind === 'peer' && !r.origin.handback; // another session's message, never an own agent's report
      seen.push({ at, called: r.type === 'user' && !r.isSidechain && (peer || person(r)) });
      const said = r.type === 'assistant' && !r.isSidechain && Array.isArray(r.message?.content) ? r.message.content.filter((c) => c.type === 'text').map((c) => c.text).join('\n') : '';
      const rows = said && tableIn(said);
      if (rows && (!shown || at >= shown.at)) shown = { rows, at };
    }
    seen.sort((a, b) => a.at - b.at);
    // (a silence the person or another session ended had no work in it, a night's included; any other was a wait for its own)
    const worked = seen.reduce((sum, r, i) => (i && !r.called && seen[i - 1].at >= (shown?.at ?? 0) ? sum + r.at - seen[i - 1].at : sum), 0);
    if (shown || worked >= SHOW_EVERY || size <= bytes) return { rows: shown?.rows || null, worked };
  }
}

/* Why the table is due, one clause each; none when it is not. A shown name may be cut (…) by a session, or be the start of the row's.
   Spaces are left out: a word broken over two lines is read with one in it. */
const sameItem = (row, shown) => { const [a, b] = [row, shown.replace(/\s*(…|\.\.\.)$/, '')].map((x) => drawnText(x).toLowerCase().replace(/[`*\s]/g, '')); return a === b || (b.length >= 8 && a.startsWith(b)); };
function dueWhy(rows, shown) {
  if (shown.worked >= SHOW_EVERY) return ['no progress table shown in the last hour of work'];
  if (!shown.rows) return [];
  const left = [...shown.rows], why = [];
  for (const r of rows) {
    if (r.pct === null) continue; // (a row with no bar is never read back from a table, so it is no news)
    const same = left.findIndex((s) => s.item === r.item), i = same < 0 ? left.findIndex((s) => sameItem(r.item, s.item)) : same;
    if (i < 0) { why.push(`"${r.item}" is new since the last table`); continue; }
    const [was] = left.splice(i, 1);
    if (was.pct === null) { why.push(`"${r.item}" has a bar since the last table`); continue; }
    if (Math.abs(r.pct - was.pct) >= MOVED || (r.pct === 100 && was.pct < 100)) why.push(`"${r.item}" went from ${was.pct}% to ${r.pct}%`);
  }
  return why;
}

/* The ask itself: { due } the text to hand over, { unread } what could not be judged, or {} when nothing is owed: a done
   plan, or the table shown. `last` is the turn's final reply, not yet in the transcript. */
export async function ask({ plan, transcript, now, last = '' }) {
  const text = fs.readFileSync(plan, 'utf8');
  if (planDone(text)) return {};
  const { rows, milestones, unread, missed } = progressOf(text), here = tableIn(last);
  let shown;
  try { shown = here ? { rows: here, worked: 0 } : lastShown(transcript, now); } catch (e) { return { unread: `Whether the person was shown the progress table is not judged: this session's transcript was not read (${String(e?.message ?? e).split('\n')[0]}).` }; }
  const why = dueWhy(rows, shown);
  const odd = [unread.length && `Not read under "## Progress" in ${plan}, so not in the table (write each as ${PROGRESS_SHAPE}): ${unread.join(' / ')}`, missed.length && `Milestones not read, so not in the table: ${missed.join(' / ')}`].filter(Boolean).join('\n');
  if (!why.length) return odd ? { unread: odd } : {};
  const lead = `The person is owed the progress table (toolkit-standard §D 28): ${why.join('; ')}.`;
  const bad = odd && `\n${odd}`;
  if (!rows.length) return { due: `${lead} The plan has no rows to draw: under a "## Progress" heading in the head of ${plan}, write one line a work item, ${PROGRESS_SHAPE}, then show the person the table \`bin/status --progress --plan ${plan}\` draws, in a code block, in your next text.${bad}` };
  const { progressTables } = await import('../shared/status.mjs');
  return { due: `${lead} Update any row under "## Progress" in ${plan} that moved (\`bin/status --progress --plan ${plan}\` draws it again), then show this table to the person, in its code block, in your next text:\n\`\`\`\n${progressTables(rows, milestones)}\n\`\`\`${bad}` };
}
