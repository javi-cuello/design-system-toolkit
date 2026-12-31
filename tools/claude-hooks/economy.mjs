/*
 * tools/claude-hooks/economy.mjs — an agent's tokens go to the work, never to carried context (toolkit-standard §D 28,
 * "Tokens"). Two refusals, both run by hooks.mjs:
 *
 *   a report over REPORT_LINES lines: PreToolUse on SubagentHandback is denied, and Claude Code tells the agent to
 *     hand back again (up to three times); an agent that ends on plain text is kept running once by SubagentStop.
 *   a mechanical follow-up sent to a long-context agent: PreToolUse on SendMessage is denied when the agent's last
 *     request carried LONG_CONTEXT tokens or more (read from its own transcript's usage) and the message asks for
 *     MECHANICAL work. Whether work is mechanical is read from its words, so a message that does not name it passes.
 *   a mechanical brief sent to an agent on the session's model: PreToolUse on Agent is denied until it names a
 *     cheaper one (agentModel).
 * And five pieces of advice, said to the session, never refused: a searching agent on the session's model (Agent), a
 * long log read whole (Bash), the READ_RUN-th call of one read tool in a turn (Read, Grep, Glob), a long session context
 * at the next prompt (UserPromptSubmit), and MCP servers the project's last sessions never called (SessionStart).
 * And compaction at COMPACT_WINDOW, which Claude Code runs by itself once settings carry it (economyHookGap says when
 * they do not): PreCompact tells the summary what to keep (compactInstructions), and the start after it says to carry
 * on (compactResume), so a full context goes on with no command typed.
 *
 * Written 2026-12-14, on the person's ruling to economise tokens toolkit-wide without losing speed or quality.
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { progressRows } from './stages.mjs';
import { readReview, principleList, TEST_FILE } from './moves.mjs';

// the person's ruling of 2026-12-14 (an agent's report at most 15 lines), toolkit-standard §D 28 Tokens
export const REPORT_LINES = 15;
// a line longer than a terminal row counts as the rows it fills, so one long line is not a way round the cap
export const ROW = 200;
export const LONG_CONTEXT = 100000;
// the auto-compact window: the person's ruling of 2026-12-24, "Raise to 350" (200k since 2026-12-17: a start filled up to
// 128k of it, and compactions came minutes apart; settings' autoCompactWindow, a token count, code.claude.com/docs/en/settings)
export const COMPACT_WINDOW = 350000;
// chosen 2026-12-24: the save is asked 40k below the window, room for the turn that writes it and for any margin Claude Code
// keeps below autoCompactWindow, which its docs do not state
export const SAVE_AT = COMPACT_WINDOW - 40000;
// chosen: a whole plan past 150 lines keeps history below # Log that git log already holds (round-trip's grew past 290)
export const PLAN_LINES = 150;
// verbs with their object, so a message that only mentions a rebase ("the rebase dropped the fix") is not refused
export const MECHANICAL = /\b(?:rebase (?:onto|on|it|the|your|this)|re-?queue|(?:re-?)?run (?:the |its |your |all )?(?:suites?|tests?|land)|land log|bin\/land|retry the land)\b/i;

/* The rows a report fills: each non-blank line, a long one counted by the rows it wraps to. A review's one "Shortcuts:" line,
   the JSON the push gate reads (moves.mjs), is not prose and not counted: it names a line in every file read, so a cap on it
   cut the files a review could say it read. Its list of places read alone is free: what it says it found or settled is prose and
   counted, as is all of a line that is no JSON, and a second one. Nor is a principle's line that the push gate reads as met
   (readReview) and that names its place, the first of each letter, one row long: that gate asks for all ten, and with them no room was left for a finding
   (report 57b2184c). One that says "not met" is a finding, and counted. */
const PLACE = /^[\w@./[\]()+-]+:\d+$/;
const forGate = (l) => { try { const o = JSON.parse(l.match(/^Shortcuts: (\{.*\})$/)[1]); return { ...o, read: (Array.isArray(o.read) ? o.read : [o.read]).filter((x) => !PLACE.test(x)) }; } catch { return null; } };
const metLine = (l, list) => {
  if (l.length > ROW || !/\bmet\b/.test(l)) return '';
  const { letters, errors } = readReview(l, { list }), [[id, [said]] = ['', ['']]] = Object.entries(letters);
  return !errors.length && /^met\b/.test(said) && said.split(/[\s,;()`"']+/).some((w) => PLACE.test(w.replace(/\.$/, '')) || TEST_FILE.test(w)) ? id : '';
};
export function reportLines(text) {
  const answered = new Set(), list = principleList(), form = (l) => { const id = metLine(l, list); return !!id && !answered.has(id) && !!answered.add(id); };
  const all = String(text || '').split('\n').filter((l) => l.trim() && !form(l)), gate = all.findIndex((l) => forGate(l.trim())), bare = JSON.stringify({ read: [], found: [], closed: [] });
  const rest = gate < 0 ? '' : JSON.stringify(forGate(all[gate].trim()));
  return all.filter((_, i) => i !== gate).reduce((n, l) => n + Math.ceil(l.length / ROW), rest && rest !== bare ? Math.ceil(rest.length / ROW) : 0);
}

export function reportRefusal(text) {
  const n = reportLines(text);
  return n > REPORT_LINES ? `This report fills ${n} lines; an agent's report is at most ${REPORT_LINES} (toolkit-standard §D 28, Tokens). Cut it to the findings, what changed and what is left, one line each, then hand it back again.` : '';
}

// the last 4 MiB of a transcript: what its last request and its current turn need, at any transcript's size
// (progress.mjs asks for more, until it has an hour of work); null when it could not be read
export const TAIL = 4 << 20;
export function tail(file, bytes = TAIL) {
  try {
    const fd = fs.openSync(file, 'r');
    const size = fs.fstatSync(fd).size, len = Math.min(size, bytes), buf = Buffer.alloc(len);
    fs.readSync(fd, buf, 0, len, size - len); fs.closeSync(fd);
    return buf.toString('utf8');
  } catch { return null; }
}

function agentFile(transcript, sessionId, agent) {
  if (!transcript || !sessionId || !/^[\w-]+$/.test(String(agent || ''))) return null;
  return path.join(path.dirname(transcript), sessionId, 'subagents', `agent-${agent}.jsonl`);
}

/* The tokens the agent's last request carried, from its own transcript beside the session's; null when there is none. */
export function agentContext(transcript, sessionId, agent) {
  const file = agentFile(transcript, sessionId, agent);
  return file ? lastContext(file) : null;
}

/* The tokens a transcript's last request carried: its input, cache read and cache written; null when there is none. */
export function lastContext(file) {
  const text = tail(file);
  if (text === null) return null;
  const lines = text.split('\n');
  for (let i = lines.length - 1; i >= 0; i--) {
    // a compaction since the last request: its usage is the context before it, so none is known yet
    if (lines[i].includes('"compact_boundary"') || lines[i].includes('"isCompactSummary":true')) return null;
    if (!lines[i].includes('"usage"')) continue;
    let row; try { row = JSON.parse(lines[i]); } catch { continue; }
    const u = row?.message?.usage;
    // a synthetic message (an interrupted turn, an error) reports no input: the request before it is the context
    const n = u ? (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0) : 0;
    if (n) return n;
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

/* Agent: a model chosen per agent. An agent runs on the session's model unless its call names one, Explore included
   (code.claude.com/docs/en/sub-agents), so searching costs what judgement costs. A brief that is plainly mechanical
   (MECHANICAL, with no build or judgement word) is refused until it names a cheaper model; one whose description
   searches is told. Judgement (a review, an audit, a design) stays on the default. A fork takes the session's model, a
   custom agent its definition's, and CLAUDE_CODE_SUBAGENT_MODEL every agent's: none of those is judged; nor is an agent
   of a session already on a cheaper model. A refusal costs a retry, so it is kept to briefs that are short (at most
   MECHANICAL_BRIEF characters) and name no other work: a longer brief carries work beside the mechanical step. */
export const CHEAP = /haiku|sonnet/i;
// chosen: a brief past 400 characters carries work beside the mechanical step (this session's mechanical asks ran under it)
export const MECHANICAL_BRIEF = 400;
const BUILT_IN = new Set(['', 'general-purpose', 'Explore', 'Plan', 'claude']);
export const JUDGEMENT = /\b(?:review\w*|audit\w*|judge?ment|judge|design\w*|decid\w*|ruling|architect\w*|plan)\b/i;
const SUBSTANTIVE = /\b(?:fix\w*|build\w*|implement\w*|\w*writ\w*|refactor\w*|debug\w*|investigat\w*|diagnos\w*|why|updat\w*|add\w*|chang\w*|edit\w*|port\w*|migrat\w*|remov\w*|renam\w*|creat\w*|verif\w*|check\w*|analy[sz]\w*|compar\w*|explain\w*|resolv\w*|merg\w*)\b/i;
export const SEARCHING = /\b(?:search\w*|find|locate|explor\w*|grep|list|look ?up|sweep|scan|fetch\w*|inventor\w*|research\w*)\b/i;

/* The model a transcript's last reply came from; '' when there is none. */
export function sessionModel(file) {
  const text = file && tail(file);
  if (!text) return '';
  const lines = text.split('\n');
  for (let i = lines.length - 1; i >= 0; i--) {
    if (!lines[i].includes('"model"')) continue;
    let row; try { row = JSON.parse(lines[i]); } catch { continue; }
    const m = row?.type === 'assistant' && row.message?.model;
    if (m && m !== '<synthetic>') return String(m);
  }
  return '';
}

export function agentModel(input = {}, env = process.env, session = '') {
  const type = String(input.subagent_type || '');
  if (type === 'fork' || !BUILT_IN.has(type) || env.CLAUDE_CODE_SUBAGENT_MODEL || CHEAP.test(String(input.model || '')) || CHEAP.test(session)) return {};
  const desc = String(input.description || ''), brief = `${desc}\n${input.prompt || ''}`;
  // every call names its model: the default was left by omission, unread advice did not change it (2026-12-15)
  if (!String(input.model || '').trim()) return { deny: `Name this agent's model (toolkit-standard §D 28, Tokens): model: "haiku" or "sonnet" for research, search and mechanical work; model: "opus" for building, review and judgement. An omitted model runs on the session's, the most expensive.` };
  if (JUDGEMENT.test(desc)) return {};
  if (brief.length <= MECHANICAL_BRIEF && MECHANICAL.test(brief) && !SUBSTANTIVE.test(brief) && !JUDGEMENT.test(brief)) return { deny: `This brief is mechanical work (a rebase, a re-queue, the suites, a land log), which a cheaper model does as well for a fraction of the tokens (toolkit-standard §D 28, Tokens). Call the Agent tool again with model: "haiku" or "sonnet", or do it yourself.` };
  if (SEARCHING.test(desc)) return { note: `This agent searches or explores, and runs on the session's model unless its call names one (Explore included): name a cheaper model (model: "haiku" or "sonnet") for search and mechanical work; keep the default for review and judgement (toolkit-standard §D 28, Tokens).` };
  return {};
}

/* Bash: a command known to print a long log (the check, a land, a test suite) read whole into context. Advice, said
   once a session: trimmed by tail, the closing lines still name every failure. A run in the background, or one already
   piped or redirected, is not judged. */
// in a command's place (the line's start, or after ; & | or a parenthesis), so `cat bin/check` is not the check
export const LONG_OUTPUT = /(?:^|[;&|(])\s*(?:(?:\.\/)?bin\/(?:check|land)\b|node\s+(?:--test\b|\S*test-[\w.-]+\.(?:mjs|cjs|js)\b)|npm\s+(?:run\s+)?test\b|pytest\b|bash\s+\S*tests\/check\.sh\b)/;
const TRIMMED = /\|\s*(?:tail|head|grep|wc|sed|awk|jq)\b|(?:^|[\s;])(?:1?>>?|&>>?)\s*[^\s&]/;

export function bashAdvice({ command, background } = {}) {
  const c = String(command || '');
  if (background || !LONG_OUTPUT.test(c) || TRIMMED.test(c)) return {};
  return { note: `This command prints a long log into context (toolkit-standard §D 28, Tokens). Read it trimmed: \`2>&1 | tail -n 40\` keeps the closing lines, which name every failure (bin/check's summary, a suite's pass and fail counts); then read a failure's own detail with grep. When a commit depends on the result, keep its exit code: \`set -o pipefail\`, or redirect to a file and echo $?.` };
}

/* Read of a text file past READ_LINES lines with no limit or offset: advised once a session to grep or read a range
   (§D 28 Tokens: "a big file is read by range"). READ_LINES sits at the 95th percentile of such reads in this machine's
   transcripts (2026-12-16: 91 whole-file reads, p50 48, p90 142, p95 295 lines; the 4 past 300 carried 24% of their
   lines). A long `sed -n` range is not judged: 0 of 109 ranges passed 80 lines. The note reaches context beside the
   result, so it shapes the next read. */
export const READ_LINES = 300;
const NOT_TEXT = /\.(?:png|jpe?g|gif|webp|bmp|ico|pdf|ipynb)$/i;

export function readAdvice({ file_path: file, limit, offset, pages } = {}) {
  if (!file || limit || offset || pages || NOT_TEXT.test(file)) return '';
  let n = 0;
  // a regular file under 2 MB only (a pipe or a device would hang the hook), and no NUL (a binary is not lines)
  try {
    const st = fs.statSync(file);
    if (!st.isFile() || st.size > 2 << 20) return '';
    const b = fs.readFileSync(file);
    if (b.includes(0)) return '';
    for (let i = 0; i < b.length; i++) if (b[i] === 10) n++;
  } catch { return ''; }
  return n > READ_LINES ? `This Read took ${n} lines whole (toolkit-standard §D 28, Tokens: a big file is read by range). Past ${READ_LINES} lines, grep for the part the work needs, then Read it with offset and limit.` : '';
}

/* Read, Grep, Glob: a turn that makes READ_RUN calls of one read tool is told, at the READ_RUN-th, that one script
   would do them in one call. Anthropic's programmatic tool calling pays from three dependent calls
   (anthropic.com/engineering/advanced-tool-use), but reading three files is ordinary here: READ_RUN sits past the
   90th percentile of read calls per turn in this machine's transcripts (2026-12-15: Read p90 6 in sessions, 8 in
   agents; p95 8 and 11). A session's turn starts at its last prompt; an agent's whole run is its turn. */
export const READ_RUN = 10;
export const READ_TOOLS = ['Read', 'Grep', 'Glob'];

export function readRun({ transcript, sessionId, agent, tool, id }) {
  const file = agent ? agentFile(transcript, sessionId, agent) : transcript;
  const text = file && tail(file);
  if (!text) return '';
  let n = 0, mine = 0;
  for (const line of text.split('\n')) {
    if (!line.includes('"type":"user"') && !line.includes('"tool_use"')) continue;
    let row; try { row = JSON.parse(line); } catch { continue; }
    const content = row?.message?.content;
    // a prompt starts the turn; a tool result, a meta row or a sidechain row does not
    if (!agent && row.type === 'user' && !row.isMeta && !row.isSidechain && (typeof content === 'string' || (Array.isArray(content) && !content.some((c) => c.type === 'tool_result')))) { n = 0; mine = 0; continue; }
    if (row.type !== 'assistant' || !Array.isArray(content)) continue;
    for (const c of content) if (c.type === 'tool_use' && c.name === tool) { n++; if (id && c.id === id) mine = n; }
  }
  const count = mine || n + 1;
  return count === READ_RUN ? `This turn has made ${READ_RUN} ${tool} calls. More of the same goes faster and cheaper as one script that reads, filters and prints only what the work needs, in one Bash call (toolkit-standard §D 28, Tokens).` : '';
}

/* PreCompact: its stdout is instructions for the compaction summary (code.claude.com/docs/en/hooks, PreCompact: "uses
   its stdout as instructions for the compaction summary", under 10,000 characters). The summary is all the session keeps,
   so it names what a cleared session had to find again on 2026-12-17: a branch landed but unrecorded, a land still
   running that was started twice. */
// (98104b9d: two sessions' summaries ran to 24,000 tokens each, and with the plan read whole after them each started
// at 120k of a window that compacts at 167k: ten minutes' work between two)
export const SUMMARY_CHARS = 24000, HEAD_CHARS = 16000;
export function compactInstructions({ plan }) {
  return `This session carries on after the summary as if nothing happened, so keep in it, exactly: the task in flight and the very next step; this session's plan (${plan}) and the stage it is on; every worktree and branch it made, with what is committed and whether it is landed, landing (its task id) or waiting on what; every background task and agent still running, its id, what it does and where its result lands; each file edited and not yet committed; the Open: items with their blockers; the person's rulings and requests of this session, in their words; and what is already done, so it is not done twice. Keep the whole summary under ${SUMMARY_CHARS} characters, every section counted: each start pays for it again. What the plan, a standard, CLAUDE.md or memory holds is named by its place, never repeated: of the person's messages, quote only those the plan does not hold yet; of landed work, its commit alone; of a file, its path and what is left to do in it.`;
}

/* Before a compaction, the session saves what the summary would lose: the summary is lossy, and rulings given across a
   night never reached a plan (round-trip, 2026-12-18, a ruling asked again after the reset). PreCompact gives the
   session no turn (its stdout instructs the summariser), so the ask comes at SAVE_AT tokens, once per compaction
   cycle: the caller writes `mark` once the ask is printed, and the start after a compaction removes it. The main session only.
   The head is counted by `head` and held to `headBudget` (stages.mjs headLines and HEAD_LINES, passed by the caller); the whole by PLAN_LINES.
   Neither counts the progress rows (stages.mjs progressRows). */
export function saveAsk({ transcript, plan, mark, head: count = null, headBudget = 0, headOf = null }) {
  if (!transcript || !mark || fs.existsSync(mark)) return '';
  const tokens = lastContext(transcript);
  if (tokens === null || tokens < SAVE_AT) return '';
  let size = ' It is not written yet.';
  if (plan && fs.existsSync(plan)) {
    const text = fs.readFileSync(plan, 'utf8'), n = text.split('\n').filter((l) => l.trim()).length - progressRows(text).rows.length, head = count ? count(text) : null, chars = headOf ? headOf(text).length : 0;
    const over = [head !== null && head > headBudget && `a head over its ${headBudget}`, n > PLAN_LINES && `a whole over its ${PLAN_LINES}`, chars > HEAD_CHARS && `a head of ${chars} characters, over its ${HEAD_CHARS} (a long line is as costly as many: cut it to what still binds, its story below "# Log")`].filter(Boolean);
    size = ` It has ${head !== null ? `${head} head lines and ` : ''}${n} non-blank lines in all${over.length ? `: ${over.join(', ')}` : ` (at most ${headBudget} and ${PLAN_LINES})`}.`;
  }
  return `This session's context is at ${Math.round(tokens / 1000)}k of the ${COMPACT_WINDOW / 1000}k compaction window, and the summary a compaction writes is lossy (toolkit-standard §D 28, Tokens). Now, before more work: write into this session's plan (${plan}) every ruling the person gave and every lesson learnt since it last changed, rulings in their words under "## Rulings" and lessons under "## Lessons". Then prune it: closed pieces and dated progress notes move below its "# Log" heading, or go where git log already holds them; rulings in force and open items with their blockers stay; older rulings and lessons move below "# Log" when the head runs over.${size} Then carry on with the work.`;
}

/* SessionStart with source "compact": the session goes on with the step in flight, as the summary names it. */
export function compactResume({ plan }) {
  const read = plan && fs.existsSync(plan) ? `this session's plan (${plan}), its head down to "# Log" alone, Rulings and Lessons first, then ` : '';
  return `This session was compacted just now (toolkit-standard §D 28, Tokens): carry on with the step in flight the summary names, at once, without asking, unless the person's last message asks for something else. Before the next edit, re-read ${read}git status in each worktree the summary names; a background task it names reports here when it finishes, so never start it again.`;
}

/* The Claude Code process this hook runs under: the nearest ancestor with a record in Claude Code's session registry
   (~/.claude/sessions/<pid>.json, which keeps its pid across a /clear); 0 where none is found. */
export function claudePid(registry = process.env.TOOLKIT_SESSIONS_DIR || path.join(os.homedir(), '.claude', 'sessions'), start = process.ppid) {
  let pid = start;
  for (let i = 0; i < 8 && pid > 1; i++) {
    if (fs.existsSync(path.join(registry, `${pid}.json`))) return pid;
    pid = Number((spawnSync('ps', ['-o', 'ppid=', '-p', String(pid)], { encoding: 'utf8' }).stdout || '').trim()) || 0;
  }
  return 0;
}
/* The session this process ran before this one, '' at its first: recorded at every start, so a start from /clear knows
   the plan and tasks it inherits are its own, not another live session's (2026-12-16: a /clear's next session was told
   to ask before taking up its own plan, and that its agents reported elsewhere, while their notices came to it). */
export function predecessor({ dir, sessionId, pid }) {
  if (!pid || !sessionId) return '';
  const f = path.join(dir, `toolkit-proc-${pid}.json`);
  let prev = ''; try { prev = JSON.parse(fs.readFileSync(f, 'utf8')).session || ''; } catch { /* its first start */ }
  try { fs.writeFileSync(f, JSON.stringify({ session: sessionId, at: Date.now() }) + '\n'); } catch { /* said as unknown next time */ }
  return prev === sessionId ? '' : prev;
}

/* SessionStart: the MCP servers this project's last MCP_SESSIONS sessions were offered and never called, the sessions'
   own agents included. Each loads its tool names and instructions into every session (code.claude.com/docs/en/costs:
   "Disable unused servers"). Offered is read from the latest earlier session; called, from tool_use rows. Fewer
   earlier sessions than MCP_SESSIONS say nothing: too few to call a server idle. The line offers to switch them off for
   the project: `mcp-off` writes what /mcp's disable writes, the project's disabledMcpServers in Claude's config
   (code.claude.com/docs/en/mcp, "Disable a server without removing it"), by the display names `claude mcp list` gives
   (`names`, tool prefix to name). Measured 2026-12-16 on the Claude Docs connector: disabledMcpServers took its tool
   names and its instructions out of a new session; a permissions.deny rule took the names only. A server the list does
   not name (built in, or a plugin's own tools) is said, not switched off. */
export const MCP_SESSIONS = 10;

export function idleMcp(transcript, names = new Map(), root = '<project root>') {
  if (!transcript) return '';
  const dir = path.dirname(transcript), self = path.basename(transcript);
  let sessions;
  try {
    sessions = fs.readdirSync(dir).filter((f) => f.endsWith('.jsonl') && f !== self)
      .map((f) => ({ f: path.join(dir, f), t: fs.statSync(path.join(dir, f)).mtimeMs })).sort((a, b) => b.t - a.t).slice(0, MCP_SESSIONS).map((s) => s.f);
  } catch { return ''; }
  if (sessions.length < MCP_SESSIONS) return '';
  const server = (name) => { const s = name.slice(5); const i = s.indexOf('__'); return i > 0 ? s.slice(0, i) : ''; };
  // grep reads hundreds of megabytes faster than parsing them, in chunks of files under the argument limit; a file it
  // could not read (exit 2) leaves the calls unknown, and an unknown is never called idle
  const grep = (args, files) => {
    const out = [];
    for (let i = 0; i < files.length; i += 500) {
      const r = spawnSync('grep', [...args, ...files.slice(i, i + 500)], { encoding: 'utf8', maxBuffer: 256 << 20 });
      if (r.status !== 0 && r.status !== 1) return null;
      out.push(...(r.stdout || '').split('\n').filter(Boolean));
    }
    return out;
  };
  // offered: the tool lists the harness recorded (deferred_tools_delta rows), never a name quoted in text. A removed
  // name is not read: a tool leaves the deferred list when it is loaded whole, its server still configured.
  const rows = grep(['-shF', '"deferred_tools_delta"'], [sessions[0]]);
  if (!rows) return '';
  const offered = new Set();
  for (const l of rows) {
    let a; try { a = JSON.parse(l)?.attachment; } catch { continue; }
    if (a?.type === 'deferred_tools_delta') for (const n of a.addedNames || []) if (String(n).startsWith('mcp__') && server(String(n))) offered.add(server(String(n)));
  }
  if (!offered.size) return '';
  const agents = sessions.flatMap((f) => { const d = path.join(f.slice(0, -6), 'subagents'); try { return fs.readdirSync(d).filter((x) => x.endsWith('.jsonl')).map((x) => path.join(d, x)); } catch { return []; } });
  const calls = grep(['-sohE', '"type":"tool_use","id":"[^"]*","name":"mcp__[^"]*'], [...sessions, ...agents]);
  if (!calls) return '';
  const called = new Set(calls.map((m) => server(m.slice(m.lastIndexOf('"mcp__') + 1))));
  const idle = [...offered].filter((s) => !called.has(s)).sort();
  if (!idle.length) return '';
  const known = idle.filter((s) => names.has(s)).map((s) => names.get(s)), other = idle.filter((s) => !names.has(s));
  const off = known.length ? ` Ask the user once, in one yes/no line naming them, whether to switch off ${known.join(', ')} for this project; on yes run \`node ${fileURLToPath(import.meta.url)} mcp-off '${root}' ${known.map((n) => `'${n}'`).join(' ')}\`, which takes them out of the next session's context.` : '';
  const plugin = other.length ? ` ${other.join(', ')}: not in \`claude mcp list\` (built into Claude, or a plugin's own tools, which only turning the plugin off removes): name it to the user and change nothing.` : '';
  return `MCP servers this project's last ${MCP_SESSIONS} sessions were offered and never called: ${idle.join(', ')}. Each puts its tool names and instructions in every session's context (toolkit-standard §D 28, Tokens).${off}${plugin}`;
}

/* `claude mcp list`'s display names by the tool prefix each makes (every character but letters, digits, _ and -
   written as _: "claude.ai Claude Docs" is mcp__claude_ai_Claude_Docs__*). Read in the background refresh, never at
   the start: the list connects to each server (2 s here, 2026-12-16). */
export function mcpNames(listOutput) {
  const names = new Map();
  for (const l of String(listOutput || '').split('\n')) {
    const m = /^(\S.*?): \S/.exec(l);
    if (m && !/^Checking /.test(l)) names.set(m[1].replace(/[^A-Za-z0-9_-]/g, '_'), m[1]);
  }
  return names;
}

/* mcp-off: adds `servers` to `project`'s disabledMcpServers in Claude's config ($CLAUDE_CONFIG_DIR/.claude.json, else
   ~/.claude.json), nothing else changed, written whole to a temporary file and renamed, then read back. */
export function mcpOff(project, servers, file = path.join(process.env.CLAUDE_CONFIG_DIR || os.homedir(), '.claude.json')) {
  const real = fs.realpathSync(file), mode = fs.statSync(real).mode & 0o777, tmp = `${real}.toolkit-tmp`;
  // Claude writes this file too: the merge is redone when it changed between the read and the rename
  for (let tries = 0; tries < 5; tries++) {
    const before = fs.readFileSync(real, 'utf8'), j = JSON.parse(before);
    j.projects ??= {};
    const p = (j.projects[project] ??= {});
    p.disabledMcpServers = [...new Set([...(p.disabledMcpServers || []), ...servers])];
    fs.writeFileSync(tmp, JSON.stringify(j, null, 2), { mode });
    if (fs.readFileSync(real, 'utf8') !== before) { fs.rmSync(tmp, { force: true }); continue; }
    fs.renameSync(tmp, real);
    break;
  }
  return JSON.parse(fs.readFileSync(real, 'utf8')).projects?.[project]?.disabledMcpServers || [];
}

/* The start reads idleMcp's line from `cache` and never waits for it: grep over a project's agent transcripts took
   2.5 s on 480 MB (the toolkit, 2026-12-15), so `refresh` recomputes it in the background when the line is a day old
   or missing, for the next start. */
export const MCP_CACHE_MS = 24 * 3600 * 1000;

export function idleMcpLine(cache, refresh) {
  let text = '', fresh = false;
  try { fresh = Date.now() - fs.statSync(cache).mtimeMs < MCP_CACHE_MS; text = fs.readFileSync(cache, 'utf8').trim(); } catch { /* none yet */ }
  if (!fresh) refresh();
  return text;
}

// node economy.mjs idle-mcp <transcript> <cache> [<project root>]: the background refresh; an empty line is written too,
// so it is fresh. node economy.mjs mcp-off <project root> <name>...: on the user's yes.
const run = (() => { try { return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url)); } catch { return false; /* no script path: imported */ } })();
if (run && process.argv[2] === 'idle-mcp') {
  // Claude keys a project by its main checkout: a key under a worktree's path is ignored (probed 2026-12-16)
  let root = process.argv[5];
  if (root) try { root = fs.realpathSync(path.dirname(spawnSync('git', ['-C', root, 'rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8' }).stdout.trim())); } catch { /* not a repo: its own folder */ }
  // no list (no root, no claude on PATH, a timeout): every idle server is named without its switch. A stdio server the
  // list started can outlive a timeout; the list answered in 2 s here.
  const names = root ? mcpNames(spawnSync('claude', ['mcp', 'list'], { cwd: root, encoding: 'utf8', timeout: 60000 }).stdout) : new Map();
  try { fs.mkdirSync(path.dirname(process.argv[4]), { recursive: true }); fs.writeFileSync(process.argv[4], idleMcp(process.argv[3], names, root || undefined) + '\n'); } catch { /* the next start tries again */ }
}
if (run && process.argv[2] === 'mcp-off') {
  const [project, ...servers] = process.argv.slice(3);
  if (!project || !servers.length) { console.error('usage: economy.mjs mcp-off <project root> <server name>...'); process.exit(2); }
  console.log(`${project}: disabledMcpServers ${JSON.stringify(mcpOff(path.resolve(project), servers))}; the next session there starts without them (/mcp turns one back on).`);
}

/* For the start hook: says when no settings file wires the token rules, so they are not taken as running. */
export const WIRED = ['Agent', 'Read', 'Grep', 'Glob', 'SubagentHandback', 'SendMessage'];

export function economyHookGap(files, env = process.env) {
  let missing = null, stop = false, any = false, pre = false, top, envWindow = env.CLAUDE_CODE_AUTO_COMPACT_WINDOW;
  const models = {};
  for (const f of files) {
    let j; try { j = JSON.parse(fs.readFileSync(f, 'utf8')); } catch { continue; }
    for (const e of j?.hooks?.PreToolUse || []) {
      if (!(e.hooks || []).some((h) => /hooks\.mjs"?\s+edit\b/.test(h.command || ''))) continue;
      any = true;
      let lack = WIRED;
      try { lack = !e.matcher || e.matcher === '*' ? [] : WIRED.filter((t) => !new RegExp(`^(?:${e.matcher})$`).test(t)); } catch { /* a bad matcher matches nothing */ }
      if (!missing || lack.length < missing.length) missing = lack;
    }
    for (const e of j?.hooks?.SubagentStop || []) if ((e.hooks || []).some((h) => /hooks\.mjs"?\s+subagent-stop\b/.test(h.command || ''))) stop = true;
    for (const e of j?.hooks?.PreCompact || []) if ((e.hooks || []).some((h) => /hooks\.mjs"?\s+precompact\b/.test(h.command || ''))) pre = true;
    // files come user, project, local: a later one that holds a key overrides an earlier one
    if (j && 'autoCompactWindow' in j) top = j.autoCompactWindow;
    // a model's own window (what /autocompact saves) beats the top-level key for that model
    for (const [m, v] of Object.entries(j?.modelSettings || {})) if (v && 'autoCompactWindow' in v) models[m] = v.autoCompactWindow;
    if (!env.CLAUDE_CODE_AUTO_COMPACT_WINDOW && j?.env?.CLAUDE_CODE_AUTO_COMPACT_WINDOW) envWindow = j.env.CLAUDE_CODE_AUTO_COMPACT_WINDOW;
  }
  // the variable beats the command, the flag and both keys (code.claude.com/docs/en/model-config)
  const windowSet = envWindow ? Number(envWindow) === COMPACT_WINDOW : top === COMPACT_WINDOW;
  const windowOff = envWindow ? [] : Object.entries(models).filter(([, v]) => v !== COMPACT_WINDOW).map(([m]) => m);
  if (!any) return '';
  const lack = [missing.length && `add ${missing.join('|')} to the edit hook's PreToolUse matcher`, !stop && 'register hooks.mjs subagent-stop under SubagentStop',
    !pre && 'register hooks.mjs precompact under PreCompact', !windowSet && (envWindow ? `set CLAUDE_CODE_AUTO_COMPACT_WINDOW to ${COMPACT_WINDOW} (it is ${envWindow}, and beats the settings)` : `set "autoCompactWindow": ${COMPACT_WINDOW}`),
    windowOff.length && `set modelSettings' autoCompactWindow to ${COMPACT_WINDOW} (or remove it) for ${windowOff.join(', ')}`].filter(Boolean);
  if (!lack.length) return '';
  return `The token rules (toolkit-standard §D 28, Tokens) are not all wired: ${lack.join(', and ')}, as tools/claude-hooks/README.md (Install) shows.`;
}
