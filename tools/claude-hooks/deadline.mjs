/*
 * tools/claude-hooks/deadline.mjs — the agent deadline (toolkit-standard §D 28): every subagent has a wall-clock
 * budget, read from its session's plan (`agent: <minutes>`), so no agent roams free forever (the person, 2026-12-19:
 * "15min per agent so push them", "so agents cannot roam free forever").
 *
 * Past the deadline a subagent's PreToolUse starts no new work: a Read, a git add, commit, status, diff or log, and its
 * hand-back go through; every other call is refused with one line. A call begun before the deadline runs on, however
 * long its timeout or background run: only new calls are judged. GRACE_MIN after the deadline, every call but the
 * hand-back also stops the subagent: `continue: false` with a deny beside it, since `continue: false` alone stops only
 * the subagent's turn and a deny is what refuses the call (https://code.claude.com/docs/en/hooks, "Common JSON
 * fields" and "PreToolUse decision control"; the review of 2026-12-19). A main-session call (no agent_id) is never
 * judged. The hand-back is never refused, even past the grace: refusing it would lose the agent's report.
 *
 * It is told the time beforehand (deadlineNote), at its first call and again when a new message restarts its clock or the plan's minutes change: 51
 * agents were cut off in a week with no word of it, some with work uncommitted (report a17691cc).
 *
 * Time the agent's own calls spent waiting for the measuring lock does not count (report f53e5239): the deadline moves
 * out by it (waitedMs), read from the lock's record of each wait (tools/shared/lock.mjs lockWaits), matched to the
 * agent by session, by the print of one of its own Bash commands (callPrint) and by falling inside that call's span
 * in its transcript; a background call counts nothing. Only waits count: an agent that is
 * not waiting is bounded by the wall clock as before.
 */
import { HEREDOC } from './heredoc.mjs';
import fs from 'node:fs';
import { callPrint, lockWaits } from '../shared/lock.mjs';
import { transcriptLines } from './stop-items.mjs';
import { hasTranscript } from './state-dir.mjs';

// the person's ruling of 2026-12-19: "15min per agent so push them"; a plan's `agent:` line overrides it
export const DEFAULT_MIN = 15;
// minutes past the deadline before the subagent is stopped outright: the brief of 2026-12-19 (C, the agent deadline)
export const GRACE_MIN = 5;
const MIN_MS = 60_000; // one minute in milliseconds (60 s × 1000 ms)

/* The plan's per-agent minutes: a line `agent: <n>` (a list marker allowed before it, `min` or `minutes` allowed after it, nothing else) in the plan's
   head, above `# Log`, so a log line such as "agent: 2 reviewers" is never read as minutes; absent, DEFAULT_MIN. */
export function agentMinutes(planText) {
  const head = String(planText || '').split(/^#[ \t]+Log\b/im)[0];
  const m = head.match(/^[ \t]*(?:[-*+][ \t]+)?agent:\s*(\d+(?:\.\d+)?)\s*(?:min|minutes)?\s*$/im);
  return m && Number(m[1]) > 0 ? Number(m[1]) : DEFAULT_MIN;
}

/* An agent's start: the time of its latest prompt, so an agent resumed with SendMessage is timed from the resume
   (the review of 2026-12-19), or by a new round sent while it still runs: SendMessage to a running agent records a
   user row with isMeta and origin.kind 'coordinator', which counts as a prompt (report 015ff460; the agent transcript
   of 2026-12-19), or, delivered between two of its calls, an attachment row of type queued_command with the same origin
   (report a17691cc; the agent transcripts of 2026-12-21).
   Otherwise a prompt is a user row the harness recorded as one: not a tool result, not a meta or
   transcript-only row, not a compaction summary (isCompactSummary: the same run, continued), and not a harness row
   such as "[Request interrupted…]" (rowSource "harness"); read from the agent transcripts of 2026-12-18/19. No prompt
   row: the first entry's time, else the file's birth time; no file, no start (null). */
export function agentStart(file) {
  if (!hasTranscript(fs, file)) return null;
  let first = null, latest = null;
  for (const line of transcriptLines(fs, file)) {
    if (!line.trim() || (first != null && !line.includes('"user"') && !line.includes('"queued_command"'))) continue;
    let row; try { row = JSON.parse(line); } catch { continue; }
    const t = Date.parse(row?.timestamp);
    if (!Number.isFinite(t)) continue;
    if (first == null) first = t;
    if (isPrompt(row)) latest = t;
  }
  if (latest != null) return latest;
  if (first != null) return first;
  const st = fs.statSync(file);
  return st.birthtimeMs > 0 ? st.birthtimeMs : st.mtimeMs;
}
const isPrompt = (row) => (row.type === 'user' && (row.origin?.kind === 'coordinator' || isOwnPrompt(row)))
  || (row.type === 'attachment' && row.attachment?.type === 'queued_command' && row.attachment.origin?.kind === 'coordinator');
const isOwnPrompt = (row) => !row.isMeta && !row.isCompactSummary && !row.isVisibleInTranscriptOnly && row.rowSource !== 'harness'
  && !(Array.isArray(row.message?.content) && row.message.content.some((c) => c?.type === 'tool_result'));

/* A shell command that starts nothing new: only `git add|commit|status|diff|log` segments, `cd` between them, no
   redirection and no command substitution. Heredoc bodies and quoted text are taken out first, so a message such as
   `-m "a > b"`, `-m "$(cat <<'EOF' … EOF)"` or `-F - <<'EOF'` is read as the commit it is (the review of 2026-12-19); a `$(` or a
   backquote left outside single quotes, or inside double quotes but not around a heredoc, still runs something. */
export function windDownCommand(command) {
  let s = String(command || '');
  // a heredoc: its body to the closing word runs nothing, what follows the opener on its line does; `$(cat <<EOF … EOF)` is only that text
  s = s.replace(HEREDOC, '<<H$2');
  s = s.replace(/\$\(\s*cat\s+<<H\s*\)/g, "''");
  // `git commit -F - <<EOF … EOF`: the heredoc is the message read from stdin, as the `$(cat <<EOF)` form above (report c8ca9ee7)
  s = s.replace(/(^|&&|;|\n)(\s*git(?:\s+-C\s+\S+)?\s+commit\b[^\n;&|<]*?\s(?:-F\s*-|--file(?:=|\s+)-)(?=\s|$)[^\n;&|<]*?)\s*<<H/g, '$1$2');
  s = s.replace(/'[^']*'/g, "''"); // single quotes run nothing
  if (/"(?:[^"\\]|\\.)*(?:\$\(|`)(?:[^"\\]|\\.)*"/.test(s)) return false; // substitution inside double quotes runs
  s = s.replace(/"(?:[^"\\]|\\.)*"/g, '""');
  if (/\$\(|`|<<|<|(^|[^\-=])>/.test(s)) return false;
  const parts = s.split(/&&|\|\||;|\||\n/).map((p) => p.trim()).filter(Boolean);
  return parts.length > 0 && parts.every((p) => /^cd(\s|$)/.test(p) || /^git(\s+-C\s+\S+)?\s+(add|commit|status|diff|log)(\s|$)/.test(p));
}

/* The agent's own Bash calls, read from its transcript: each call's print (callPrint) and its span, from the tool_use
   row's time to its tool_result row's (null while it still runs). A background call (run_in_background) is left out:
   the agent works on while it queues, so its wait is no time lost. */
export function agentCalls(file) {
  const calls = new Map(); // tool_use id → { print, from, to }
  if (!hasTranscript(fs, file)) return [];
  for (const line of transcriptLines(fs, file)) {
    if (!line.includes('"tool_use"') && !line.includes('"tool_result"')) continue;
    let row; try { row = JSON.parse(line); } catch { continue; }
    const t = Date.parse(row?.timestamp);
    for (const c of Array.isArray(row?.message?.content) ? row.message.content : []) {
      if (c?.type === 'tool_use' && c.name === 'Bash' && c.input?.command && !c.input.run_in_background && Number.isFinite(t))
        calls.set(c.id, { print: callPrint(c.input.command), from: t, to: null });
      else if (c?.type === 'tool_result' && calls.has(c.tool_use_id)) calls.get(c.tool_use_id).to = Number.isFinite(t) ? t : null;
    }
  }
  return [...calls.values()];
}

/* Milliseconds since `start` the agent's own calls spent waiting for the measuring lock: the waits of its session whose
   call print is one of its own calls', each cut to that call's span (agentCalls: a sibling agent or the main session,
   sharing the session id, running the same command at another time counts nothing) and to [start, now] (a wait or a
   call still running counts to now), overlapping waits counted once. */
export function waitedMs({ calls = [], waits = [], session, start, now = Date.now() }) {
  const spans = [];
  for (const w of waits) if (w.session === session)
    for (const c of calls) if (c.print === w.call)
      spans.push([Math.max(w.at, c.from, start), Math.min(w.end ?? now, c.to ?? now, now)]);
  const cut = spans.filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0]);
  let total = 0, until = -Infinity;
  for (const [a, b] of cut) { if (b > until) { total += b - Math.max(a, until); until = b; } }
  return total;
}
/* The agent's lock wait, read from disk: its transcript's calls and the lock's waits. */
export const agentWaited = (file, { session, start, now = Date.now() }) => waitedMs({ calls: agentCalls(file), waits: lockWaits(), session, start, now });

const hhmm = (ms) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

/* What who briefs an agent is told of its time, beside the call that sends it. */
export const briefNote = (minutes) => `An agent is refused new work ${minutes} minutes after its latest message (the plan's "agent:" line, ${DEFAULT_MIN} where it has none): size its brief to that, or cut it into parts.`;

/* What an agent is told of its time, each time its start or its minutes move: '' when there is nothing to plan for (no start read, the time
   already past, or the call hands back). */
export function deadlineNote({ tool, start, minutes = DEFAULT_MIN, now = Date.now() }) {
  const deadline = start + minutes * MIN_MS;
  if (start == null || now > deadline || tool === 'SubagentHandback') return '';
  return `Your time ends at ${hhmm(deadline)}, ${minutes} minutes from your latest message (waits for the measuring lock aside); after it new work is refused. Leave no change of yours uncommitted by then, and hand back what will not fit as the next step.`;
}

/* The verdict on one subagent call: null (go on), or the hook's JSON output. */
/* waited: the agent's lock wait (agentWaited), which pushes the deadline out. */
export function deadlineVerdict({ tool, input = {}, start, minutes = DEFAULT_MIN, now = Date.now(), waited = 0 }) {
  if (start == null) return null;
  const deadline = start + minutes * MIN_MS + waited;
  if (now <= deadline || tool === 'SubagentHandback') return null;
  const reason = `deadline passed at ${hhmm(deadline)}: commit what is green and hand back`;
  const deny = { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason } };
  if (now > deadline + GRACE_MIN * MIN_MS) return { continue: false, stopReason: `${reason}; ${GRACE_MIN} minutes' grace spent, stopped`, ...deny };
  if (tool === 'Read' || (tool === 'Bash' && windDownCommand(input.command))) return null;
  return deny;
}
