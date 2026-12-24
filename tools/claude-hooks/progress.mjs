/*
 * tools/claude-hooks/progress.mjs — the progress table a long session owes the person (toolkit-standard §D 28), put in
 * front of the session by hooks.mjs: beside a tool call, and as a turn's one refusal while it is still due.
 *
 * Written 2026-12-24: the person asked three times why a long run had stopped showing its progress ("they do only under
 * request and should happen by itself"). The table was a line in their rules, held only by the session's memory.
 *
 * The rows are the plan's (stages.mjs progressRows), the drawing bin/status's (progressTable). What the person was last
 * shown is read from the session's own replies in its transcript, never from a mark, so a table handed over and not
 * shown is still due.
 */
import fs from 'node:fs';
import { hasTranscript } from './state-dir.mjs';
import { tail, TAIL } from './economy.mjs';
import { planDone, progressRows, PROGRESS_HEAD, PROGRESS_SHAPE } from './stages.mjs';

// chosen 2026-12-24 with the person's third ask: a table at least each hour of work, and when a row moved this many points
export const SHOW_EVERY = 3600 * 1000;
export const MOVED = 10;
// a silence between two records counts as work for ten minutes at most, the longest a foreground command may run
// (Claude Code's Bash tool, its timeout's maximum): a night's pause is no hour of work
export const IDLE = 600 * 1000;

/* The last progress table in a text, its rows { item, pct }, or null: a box table under PROGRESS_HEAD. */
export function tableIn(text) {
  let rows = null, inside = false;
  for (const l of String(text || '').split('\n').map((x) => x.trim())) {
    if (inside && l.startsWith('├')) continue;
    const c = l.startsWith('│') ? l.replace(/^│|│$/g, '').split('│').map((x) => x.trim()) : null;
    if (c && c.join('|') === PROGRESS_HEAD.join('|')) { rows = []; inside = true; continue; }
    if (!c) inside = false;
    const pct = inside && (c[1] || '').match(/(\d+)\s*%/);
    if (pct) rows.push({ item: c[0], pct: Number(pct[1]) });
  }
  return rows?.length ? rows : null;
}

/* What the session last showed: { rows, worked }, the table's rows (null when none was shown in the last SHOW_EVERY of
   work) and the work since. Read back from the transcript's end, further only until either is known, so its cost
   follows an hour's records and never the file's size (680 MB on 2026-12-24). Throws when it cannot be read. */
export function lastShown(file, now) {
  if (!hasTranscript(fs, file)) return { rows: null, worked: 0 };
  for (let bytes = TAIL; ; bytes *= 2) {
    const size = fs.statSync(file).size, text = tail(file, bytes);
    if (text === null) throw new Error(`${file} could not be read`);
    let worked = 0, later = now;
    for (const l of text.split('\n').reverse()) {
      let r; try { r = JSON.parse(l); } catch { continue; /* the tail's cut first line, or one half written */ }
      const at = Date.parse(r?.timestamp);
      if (!at) continue;
      if (at < later) { worked += Math.min(later - at, IDLE); later = at; }
      const said = r.type === 'assistant' && !r.isSidechain && Array.isArray(r.message?.content) ? r.message.content.filter((c) => c.type === 'text').map((c) => c.text).join('\n') : '';
      const rows = said && tableIn(said);
      if (rows) return { rows, worked };
      if (worked >= SHOW_EVERY) return { rows: null, worked };
    }
    if (size <= bytes) return { rows: null, worked };
  }
}

/* Why the table is due, one clause each; none when it is not. A shown name may be cut (…) to the table's width. */
export function dueWhy(rows, shown) {
  if (shown.worked >= SHOW_EVERY) return ['no progress table shown in the last hour of work'];
  if (!shown.rows) return [];
  const left = [...shown.rows], why = [];
  for (const r of rows) {
    const i = left.findIndex((s) => s.item === r.item || (s.item.endsWith('…') && r.item.startsWith(s.item.slice(0, -1).trimEnd())));
    if (i < 0) { why.push(`"${r.item}" is new since the last table`); continue; }
    const [was] = left.splice(i, 1);
    if (Math.abs(r.pct - was.pct) >= MOVED || (r.pct === 100 && was.pct < 100)) why.push(`"${r.item}" went from ${was.pct}% to ${r.pct}%`);
  }
  return why;
}

/* The ask itself: { due } the text to hand over, { unread } what could not be judged, or {} when nothing is owed: a done
   plan, or the table shown. `last` is the turn's final reply, not yet in the transcript. */
export async function ask({ plan, transcript, now, last = '' }) {
  const text = fs.readFileSync(plan, 'utf8');
  if (planDone(text)) return {};
  const { rows, unread } = progressRows(text), here = tableIn(last);
  let shown;
  try { shown = here ? { rows: here, worked: 0 } : lastShown(transcript, now); } catch (e) { return { unread: `Whether the person was shown the progress table is not judged: this session's transcript was not read (${String(e?.message ?? e).split('\n')[0]}).` }; }
  const why = dueWhy(rows, shown);
  if (!why.length) return {};
  const lead = `The person is owed the progress table (toolkit-standard §D 28): ${why.join('; ')}.`;
  const bad = unread.length ? `\nNot read under "## Progress", so not in the table (write each as "${PROGRESS_SHAPE}"): ${unread.join(' / ')}` : '';
  if (!rows.length) return { due: `${lead} The plan has no rows to draw: under a "## Progress" heading in the head of ${plan}, write one line a work item, "${PROGRESS_SHAPE}", then show the person the table \`bin/status --progress --plan ${plan}\` draws, in a code block, in your next text.${bad}` };
  const { progressTable } = await import('../shared/status.mjs');
  return { due: `${lead} Update any row under "## Progress" in ${plan} that moved (\`bin/status --progress --plan ${plan}\` draws it again), then show this table to the person, in its code block, in your next text:\n\`\`\`\n${progressTable(rows)}\n\`\`\`${bad}` };
}
