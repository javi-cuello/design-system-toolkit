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
import { person } from './stop-items.mjs';
import { planDone, progressRows, PROGRESS_HEAD, PROGRESS_SHAPE } from './stages.mjs';

// chosen 2026-12-24 with the person's third ask: a table at least each hour of work, and when a row moved this many points
export const SHOW_EVERY = 3600 * 1000;
export const MOVED = 10;

/* The last progress table in a text, its rows { item, pct }, or null: a box or markdown table under PROGRESS_HEAD, in any
   letter case. */
export function tableIn(text) {
  let rows = null, inside = false;
  for (const l of String(text || '').split('\n').map((x) => x.trim())) {
    if (inside && /^(├|\|[\s:|-]+$)/.test(l)) continue;
    const c = /^[│|]/.test(l) ? l.replace(/^[│|]|[│|]$/g, '').split(/[│|]/).map((x) => x.replace(/\*\*/g, '').trim()) : null;
    if (c && c.join('|').toLowerCase() === PROGRESS_HEAD.join('|').toLowerCase()) { rows = []; inside = true; continue; }
    if (!c) inside = false;
    const pct = inside && (c[1] || '').match(/(\d+)\s*%/);
    if (pct) rows.push({ item: c[0], pct: Number(pct[1]) });
  }
  return rows?.length ? rows : null;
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

/* Why the table is due, one clause each; none when it is not. A shown name may be cut (…) to the table's
   width, or wrapped: its first line is the start of the row's. */
const sameItem = (row, shown) => { const [a, b] = [row, shown.replace(/\s*(…|\.\.\.)$/, '')].map((x) => x.toLowerCase().replace(/[`*]/g, '').trim()); return a === b || (b.length >= 8 && a.startsWith(b)); };
export function dueWhy(rows, shown) {
  if (shown.worked >= SHOW_EVERY) return ['no progress table shown in the last hour of work'];
  if (!shown.rows) return [];
  const left = [...shown.rows], why = [];
  for (const r of rows) {
    const same = left.findIndex((s) => s.item === r.item), i = same < 0 ? left.findIndex((s) => sameItem(r.item, s.item)) : same;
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
  const odd = unread.length ? `Not read under "## Progress" in ${plan}, so not in the table (write each as "${PROGRESS_SHAPE}"): ${unread.join(' / ')}` : '';
  if (!why.length) return odd ? { unread: odd } : {};
  const lead = `The person is owed the progress table (toolkit-standard §D 28): ${why.join('; ')}.`;
  const bad = odd && `\n${odd}`;
  if (!rows.length) return { due: `${lead} The plan has no rows to draw: under a "## Progress" heading in the head of ${plan}, write one line a work item, "${PROGRESS_SHAPE}", then show the person the table \`bin/status --progress --plan ${plan}\` draws, in a code block, in your next text.${bad}` };
  const { progressTable } = await import('../shared/status.mjs');
  return { due: `${lead} Update any row under "## Progress" in ${plan} that moved (\`bin/status --progress --plan ${plan}\` draws it again), then show this table to the person, in its code block, in your next text:\n\`\`\`\n${progressTable(rows)}\n\`\`\`${bad}` };
}
