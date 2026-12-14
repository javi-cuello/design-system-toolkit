/*
 * tools/claude-hooks/economy.mjs — an agent's tokens go to the work, never to carried context (toolkit-standard §D 28,
 * "Tokens"). Two refusals, both run by hooks.mjs:
 *
 *   a report over REPORT_LINES lines: PreToolUse on SubagentHandback is denied, and Claude Code tells the agent to
 *     hand back again (up to three times); an agent that ends on plain text is kept running once by SubagentStop.
 *   a mechanical follow-up sent to a long-context agent: PreToolUse on SendMessage is denied when the agent's last
 *     request carried LONG_CONTEXT tokens or more (read from its own transcript's usage) and the message asks for
 *     MECHANICAL work. Whether work is mechanical is read from its words, so a message that does not name it passes.
 *
 * Written 2026-12-14, on the person's ruling to economise tokens toolkit-wide without losing speed or quality.
 */
import fs from 'node:fs';
import path from 'node:path';

// the person's ruling of 2026-12-14 (an agent's report at most 15 lines), toolkit-standard §D 28 Tokens
export const REPORT_LINES = 15;
// a line longer than a terminal row counts as the rows it fills, so one long line is not a way round the cap
export const ROW = 200;
export const LONG_CONTEXT = 100000;
// verbs with their object, so a message that only mentions a rebase ("the rebase dropped the fix") is not refused
export const MECHANICAL = /\b(?:rebase (?:onto|on|it|the|your|this)|re-?queue|(?:re-?)?run (?:the |its |your |all )?(?:suites?|tests?|land)|land log|bin\/land|retry the land)\b/i;

/* The rows a report fills: each non-blank line, a long one counted by the rows it wraps to. */
export function reportLines(text) {
  return String(text || '').split('\n').filter((l) => l.trim()).reduce((n, l) => n + Math.ceil(l.length / ROW), 0);
}

export function reportRefusal(text) {
  const n = reportLines(text);
  return n > REPORT_LINES ? `This report fills ${n} lines; an agent's report is at most ${REPORT_LINES} (toolkit-standard §D 28, Tokens). Cut it to the findings, what changed and what is left, one line each, then hand it back again.` : '';
}

/* The tokens the agent's last request carried, from its own transcript beside the session's; null when there is none. */
export function agentContext(transcript, sessionId, agent) {
  if (!transcript || !sessionId || !/^[\w-]+$/.test(String(agent || ''))) return null;
  const file = path.join(path.dirname(transcript), sessionId, 'subagents', `agent-${agent}.jsonl`);
  let text;
  try {
    const fd = fs.openSync(file, 'r');
    const size = fs.fstatSync(fd).size, len = Math.min(size, 4 << 20), buf = Buffer.alloc(len);
    fs.readSync(fd, buf, 0, len, size - len); fs.closeSync(fd);
    text = buf.toString('utf8');
  } catch { return null; }
  const lines = text.split('\n');
  for (let i = lines.length - 1; i >= 0; i--) {
    if (!lines[i].includes('"usage"')) continue;
    let row; try { row = JSON.parse(lines[i]); } catch { continue; }
    const u = row?.message?.usage;
    if (u) return (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0);
  }
  return null;
}

export function resumeRefusal({ transcript, sessionId, to, message }) {
  if (!MECHANICAL.test(String(message || ''))) return '';
  const tokens = agentContext(transcript, sessionId, to);
  if (tokens === null || tokens < LONG_CONTEXT) return '';
  return `Agent ${to} carries ${Math.round(tokens / 1000)}k tokens of context, and this message asks for mechanical work (a rebase, a re-queue, the suites, a land log), which resuming it pays for again on every turn (toolkit-standard §D 28, Tokens). Do it yourself, or start a fresh agent with a short brief.`;
}

/* SubagentStop: an agent that ends on text over the cap is kept running once to shorten it. Its last text is judged
   whatever came before: every transcript names SubagentHandback among its tools, and a hand-back may have been denied. */
export function stopRefusal({ last, active }) {
  return active ? '' : reportRefusal(last).replace('then hand it back again', 'then end again with only that');
}

/* For the start hook: says when no settings file wires the two refusals, so they are not taken as running. */
export function economyHookGap(files) {
  let pre = false, stop = false, any = false;
  for (const f of files) {
    let j; try { j = JSON.parse(fs.readFileSync(f, 'utf8')); } catch { continue; }
    for (const e of j?.hooks?.PreToolUse || []) {
      if (!(e.hooks || []).some((h) => /hooks\.mjs"?\s+edit\b/.test(h.command || ''))) continue;
      any = true;
      try { if (!e.matcher || e.matcher === '*' || ['SubagentHandback', 'SendMessage'].every((t) => new RegExp(`^(?:${e.matcher})$`).test(t))) pre = true; } catch { /* a bad matcher matches nothing */ }
    }
    for (const e of j?.hooks?.SubagentStop || []) if ((e.hooks || []).some((h) => /hooks\.mjs"?\s+subagent-stop\b/.test(h.command || ''))) stop = true;
  }
  if (!any || (pre && stop)) return '';
  return `The token rules (toolkit-standard §D 28, Tokens) are not all wired: ${[!pre && 'add SubagentHandback|SendMessage to the edit hook\'s PreToolUse matcher', !stop && 'register hooks.mjs subagent-stop under SubagentStop'].filter(Boolean).join(', and ')}, as tools/claude-hooks/README.md (Install) shows.`;
}
