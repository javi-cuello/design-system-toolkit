/*
 * tools/claude-hooks/deadline.mjs — the agent deadline (toolkit-standard §D 28): every subagent has a wall-clock
 * budget, read from its session's plan (`agent: <minutes>`), so no agent roams free forever (the person, 2026-12-19:
 * "15min per agent so push them", "so agents cannot roam free forever").
 *
 * Past the deadline a subagent's PreToolUse starts no new work: a Read, a git commit, status, diff or log, and its
 * hand-back go through; every other call is refused with one line. A call begun before the deadline runs on, however
 * long its timeout or background run: only new calls are judged. GRACE_MIN after the deadline, every call but the
 * hand-back also stops the subagent: `continue: false` with a deny beside it, since `continue: false` alone stops only
 * the subagent's turn and a deny is what refuses the call (https://code.claude.com/docs/en/hooks, "Common JSON
 * fields" and "PreToolUse decision control"; the review of 2026-12-19). A main-session call (no agent_id) is never
 * judged. The hand-back is never refused, even past the grace: refusing it would lose the agent's report.
 */
import fs from 'node:fs';

// the person's ruling of 2026-12-19: "15min per agent so push them"; a plan's `agent:` line overrides it
export const DEFAULT_MIN = 15;
// minutes past the deadline before the subagent is stopped outright: the brief of 2026-12-19 (C, the agent deadline)
export const GRACE_MIN = 5;
const MIN_MS = 60_000; // one minute in milliseconds (60 s × 1000 ms)
const HEAD_BYTES = 65_536; // the transcript's head read for its first entry: 64 KiB, room for a long brief's line

/* The plan's per-agent minutes: the first `agent: <n>` line, a list marker or bold allowed; absent, DEFAULT_MIN. */
export function agentMinutes(planText) {
  const m = String(planText || '').match(/^[ \t]*(?:[-*+]|\d+\.)?[ \t]*\**agent\**[ \t]*:\**[ \t]*(\d+(?:\.\d+)?)/im);
  return m && Number(m[1]) > 0 ? Number(m[1]) : DEFAULT_MIN;
}

/* An agent's start: its transcript's first entry time, else the file's birth time; no file, no start (null). */
export function agentStart(file) {
  if (!file) return null;
  let st; try { st = fs.statSync(file); } catch { return null; }
  try {
    const fd = fs.openSync(file, 'r'), buf = Buffer.alloc(HEAD_BYTES);
    const n = fs.readSync(fd, buf, 0, buf.length, 0); fs.closeSync(fd);
    for (const line of buf.toString('utf8', 0, n).split('\n')) {
      if (!line.trim()) continue;
      let row; try { row = JSON.parse(line); } catch { continue; }
      const t = Date.parse(row?.timestamp);
      if (Number.isFinite(t)) return t;
    }
  } catch { /* the birth time */ }
  return st.birthtimeMs > 0 ? st.birthtimeMs : st.mtimeMs;
}

/* A shell command that starts nothing new: only `git commit|status|diff|log` segments, `cd` between them, no
   redirection and no command substitution outside single quotes. */
export function windDownCommand(command) {
  let s = String(command || '');
  s = s.replace(/'[^']*'/g, "''"); // single quotes run nothing
  if (/\$\(|`|<<|(^|[^\-=])>/.test(s)) return false;
  s = s.replace(/"(?:[^"\\]|\\.)*"/g, '""');
  const parts = s.split(/&&|\|\||;|\||\n/).map((p) => p.trim()).filter(Boolean);
  return parts.length > 0 && parts.every((p) => /^cd(\s|$)/.test(p) || /^git(\s+-C\s+\S+)?\s+(commit|status|diff|log)(\s|$)/.test(p));
}

const hhmm = (ms) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

/* The verdict on one subagent call: null (go on), or the hook's JSON output. */
export function deadlineVerdict({ tool, input = {}, start, minutes = DEFAULT_MIN, now = Date.now() }) {
  if (start == null) return null;
  const deadline = start + minutes * MIN_MS;
  if (now <= deadline || tool === 'SubagentHandback') return null;
  const reason = `deadline passed at ${hhmm(deadline)}: commit what is green and hand back`;
  const deny = { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason } };
  if (now > deadline + GRACE_MIN * MIN_MS) return { continue: false, stopReason: `${reason}; ${GRACE_MIN} minutes' grace spent, stopped`, ...deny };
  if (tool === 'Read' || (tool === 'Bash' && windDownCommand(input.command))) return null;
  return deny;
}
