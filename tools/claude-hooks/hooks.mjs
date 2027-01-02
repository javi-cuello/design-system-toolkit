#!/usr/bin/env node
/*
 * tools/claude-hooks/hooks.mjs — the loop's two session moments as Claude Code
 * hooks (toolkit-standard §D 13), so neither end of a session depends on
 * remembering it:
 *
 *   node tools/claude-hooks/hooks.mjs start   SessionStart: what the session inherits
 *   node tools/claude-hooks/hooks.mjs stop    Stop: what it leaves open, kept for the next prompt
 *   node tools/claude-hooks/hooks.mjs prompt  UserPromptSubmit: hands over what stop kept
 *   node tools/claude-hooks/hooks.mjs brief   UserPromptSubmit too, its own entry: an open plan's method lines and Rulings (gates.mjs planBrief), and each open report's meanwhile (reports.mjs)
 *   node tools/claude-hooks/hooks.mjs subagent-stop  SubagentStop: a report over the cap is sent back once (economy.mjs)
 *   (start and prompt also move the session a /clear left to the Trash, and a same-named stub: clear-prune.mjs)
 *   node tools/claude-hooks/hooks.mjs edit    PreToolUse: an area's rules, once, beside its first change,
 *                                             and the knowledge pages an interface file is built from;
 *                                             the plan gate (gates.mjs) before full-size work, and the
 *                                             root cause and class before a tree's third review round, approach after it; on
 *                                             SubagentHandback, SendMessage, Agent, Bash, Read, Grep and
 *                                             Glob, the token rules (economy.mjs); at start and prompt, their
 *                                             advice on idle MCP servers and a long session
 *
 * All act only inside the toolkit or a registered project repo. `start` hands
 * the open items (bin/closing --brief, about 3 s, a fetch of each origin every ten minutes included) to the session as context, with
 * the loop's first step. `stop` keeps each new open item (stop-items.mjs:
 * once each, an uncommitted file only when this session wrote it) and
 * `prompt` gives them to the session with the next message. Those speak to
 * the session alone (the maintainer, 15 Oct: "you can check what you want but
 * I don't need to see it"): a Stop block and an edit refusal had printed on
 * the screen on nearly every turn. The gates (gates.mjs) are the one
 * exception, decreed 28 Oct: they refuse, only for full-size work, because
 * informing let the plan and the review be skipped.
 *
 * Written 2026-10-03. The closing pass was prose for a month, then a script
 * nobody was made to run; "be proactive" was a principle with no moment at
 * all, and the maintainer had to ask for the feedback loop to be enforced —
 * the kind of finding the session should have raised itself.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { stateDir, hasTranscript } from './state-dir.mjs';
import { answer } from '../shared/output.mjs';
import { treeOf } from '../shared/owned-run.mjs';

const TOOLKIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
// the toolkit as a message names it: where this checkout is, never a folder assumed (~ for the home folder)
const SHOWN = TOOLKIT.startsWith(os.homedir() + path.sep) ? '~' + TOOLKIT.slice(os.homedir().length) : TOOLKIT;
const mode = process.argv[2];
/* A call is judged in a process of its own while this one keeps the time and alone prints. Claude Code stops a hook at the limit its
   settings give (README.md) and runs the call unjudged, with nothing said: on 28 and 29 December 2026 that was 3,816 of 45,643 calls
   (report f7bc6962). Before that limit the judge is killed and the call refused, to be made again: a thread could not be, while it waits
   on a git that hangs. A turn's end is kept the same way: its checks cut short are said, with the one they were at, and hold the turn
   once (report f6fcb0e4), only where the gates hold one. TOOLKIT_HOOK_SECONDS only shortens the time, for the test. */
const LIMITS = { edit: 12, stop: 27 }, IN_TIME = Math.min(LIMITS[mode] || 0, Number(process.env.TOOLKIT_HOOK_SECONDS) || Infinity);
if (IN_TIME && process.argv[3] !== '--judge') await new Promise(() => {
  // (a stop's message is read here too: one that follows a block is never held again)
  const asked = mode === 'stop' ? fs.readFileSync(0) : null, again = () => { try { return !!JSON.parse(asked).stop_hook_active; } catch { return true; } };
  const judge = spawn(process.execPath, [fileURLToPath(import.meta.url), mode, '--judge'], { stdio: [asked ? 'pipe' : 'inherit', 'pipe', 'inherit', 'pipe'] }), out = [];
  let step = 'starting'; judge.stdio[3].on('data', (d) => { step = String(d).trim().split('\n').pop(); });
  if (asked) { judge.stdin.on('error', () => { /* it ended first, which "close" tells */ }); judge.stdin.end(asked); }
  let over = false;
  const end = (text, code) => { if (over) return; over = true; clearTimeout(late); process.stdout.write(text, () => process.exit(code)); };
  // what the judge was running ends with it, asked first, so a git lets its lock go; what it detached (the shared state's sync) runs on
  const stop = () => { const [me, ...under] = treeOf(judge.pid); judge.kill('SIGKILL'); for (const p of under) if (p.group === me.group) try { process.kill(p.pid, 'SIGTERM'); } catch { /* it ended */ } };
  const off = process.env.TOOLKIT_GATES === 'off' || !!process.env.TOOLKIT_EVAL_COPY, here = () => { try { return inEcosystem(JSON.parse(asked).cwd || process.cwd()); } catch { return false; } };
  const unread = (why) => { const said = `The checks at this turn's end ${why}, at: ${step}. What it and those after it would have said is unread: run bin/closing and read it.`; return !here() ? {} : off || again() ? { systemMessage: said } : { decision: 'block', reason: said }; };
  const refuse = (why) => end(`${JSON.stringify(asked ? unread(why) : { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: `Not judged: the toolkit's gates ${why}, at: ${step}, so this call was not run. That is most often a machine under load: make the same call again. Refused so twice, wait a minute, or split a long command; refused still, tell the person.` } })}\n`, 0);
  const late = setTimeout(() => { stop(); refuse(`had no answer in ${IN_TIME} s`); }, Math.max(0, IN_TIME * 1000 - performance.now()));
  judge.stdout.on('data', (d) => out.push(d));
  judge.on('error', (e) => refuse(`could not start (${e.code || e.message})`));
  judge.on('close', (code, signal) => (signal ? refuse(`were stopped (${signal})`) : end(Buffer.concat(out), code)));
});
// no git status a hook starts takes index.lock to refresh the index (git-status, "Background refresh"): one killed while it holds the lock leaves it, and every commit after fails.
// git diff does not read this: beside a file touched and not changed it takes the lock all the same
process.env.GIT_OPTIONAL_LOCKS = '0';
// what a turn's end is at, told to the process that keeps its time
const at = (step) => { if (process.argv[3] === '--judge') try { fs.writeSync(3, `${step}\n`); } catch { /* nobody keeps the time */ } };
const STARTED = Date.now();
let payload = {};
try { payload = JSON.parse(fs.readFileSync(0, 'utf8') || '{}'); } catch { process.exit(0); }
// the once-a-compaction-cycle mark of the ask to save rulings before a compaction (economy.mjs saveAsk)
const saveMark = () => payload.session_id ? path.join(os.tmpdir(), `toolkit-compact-save-${payload.session_id}`) : '';
// the ask itself, for the main session only; its mark is written by the caller once the ask is printed
async function saveAsk() {
  if (payload.agent_id || !saveMark() || process.env.TOOLKIT_GATES === 'off' || process.env.TOOLKIT_EVAL_COPY || !inEcosystem(payload.cwd || process.cwd())) return '';
  try {
    const [{ planPath }, e, st] = await Promise.all([import('./state-dir.mjs'), import('./economy.mjs'), import('./stages.mjs')]);
    return e.saveAsk({ transcript: payload.transcript_path, plan: planPath(payload.session_id), mark: saveMark(), head: st.headLines, headBudget: st.HEAD_LINES, headOf: st.headText });
  } catch { return ''; /* advice only */ }
}
const saveSaid = () => { try { fs.writeFileSync(saveMark(), 'asked\n'); } catch { /* asked again next call */ } };
// the progress table the person is owed (progress.mjs, toolkit-standard §D 28), for the main session only: beside a tool
// call, or as a refusal at a turn's end. Two marks, written once it is printed: the last time it was asked, so beside a
// call it comes once in HAND_EVERY, and that a stop of this turn asked it, so the next stop passes. A prompt opens the next
// turn and removes the second
const HAND_EVERY = 600 * 1000; // chosen 2026-12-24: a table handed over and not yet shown is handed over again after ten minutes
const progressMark = (what = 'call') => path.join(os.tmpdir(), `toolkit-progress-${what === 'stop' ? 'stop-' : ''}${payload.session_id || 'none'}`);
if (mode === 'prompt') fs.rmSync(progressMark('stop'), { force: true });
async function progressAsk(stop = false) {
  if (payload.agent_id || !payload.session_id || process.env.TOOLKIT_GATES === 'off' || process.env.TOOLKIT_EVAL_COPY || !inEcosystem(payload.cwd || process.cwd())) return {};
  if (stop) { if (payload.stop_hook_active && fs.existsSync(progressMark('stop'))) return {}; }
  else try { if (STARTED - fs.statSync(progressMark()).mtimeMs < HAND_EVERY) return {}; } catch { /* never asked */ }
  try {
    const plan = (await import('./state-dir.mjs')).planPath(payload.session_id);
    if (!fs.existsSync(plan)) return {};
    return await (await import('./progress.mjs')).ask({ plan, transcript: payload.transcript_path, now: STARTED, last: payload.last_assistant_message });
  } catch (e) { return { unread: `The progress check (${SHOWN}/tools/claude-hooks/progress.mjs) failed and did not judge whether the person was shown the table: ${String(e?.message ?? e).split('\n')[0]}.` }; }
}
const progressSaid = (what) => { try { for (const m of new Set(['call', what])) fs.writeFileSync(progressMark(m), 'asked\n'); return true; } catch { return false; } };
// the start after a compaction opens a new cycle, before anything slow can cut it off
if (mode === 'start' && payload.source === 'compact' && saveMark()) fs.rmSync(saveMark(), { force: true });
// the plan's brief last handed over whole (hooks.mjs brief): a start, a compaction's included, begins a context without it
const briefMark = () => path.join(os.tmpdir(), `toolkit-plan-brief-${payload.session_id || 'none'}`);
if (mode === 'start' && payload.session_id) fs.rmSync(briefMark(), { force: true });
// so are the rulings said at a front's worktree (edit, below)
if (mode === 'start' && payload.session_id) try {
  const f = path.join(os.tmpdir(), `toolkit-rules-${payload.session_id}`);
  if (fs.existsSync(f)) fs.writeFileSync(f, fs.readFileSync(f, 'utf8').split('\n').filter((k) => !k.startsWith('front:')).join('\n'));
} catch { /* not said again until one changes */ }
// both marks are one file a session; a start sweeps those of sessions untouched for a fortnight (review of a31c1596)
if (mode === 'start') {
  try {
    for (const n of fs.readdirSync(os.tmpdir())) {
      if (!/^toolkit-(plan-brief|compact-save|progress)-/.test(n)) continue;
      const f = path.join(os.tmpdir(), n);
      if (Date.now() - fs.statSync(f).mtimeMs > 14 * 864e5) fs.rmSync(f, { force: true });
    }
  } catch { /* swept at the next start */ }
}

/* The state two machines share (state.mjs, bin/state): synced at a start, and at a stop that changed it, in the background so no session waits on the network; a sync that could not finish is said at the next start.
   A start syncs fully; a stop only where something changed or is unpushed. Where no shared repo is set up, nothing runs. TOOLKIT_STATE_SYNC=off: the tests'. */
if ((mode === 'start' || mode === 'stop') && process.env.TOOLKIT_STATE_SYNC !== 'off') {
  try {
    const st = await import('./state.mjs');
    if (fs.existsSync(path.join(st.repoDir(), '.git'))) {
      const { spawn } = await import('node:child_process');
      spawn(process.execPath, [path.join(path.dirname(fileURLToPath(import.meta.url)), 'state.mjs'), 'sync', ...(mode === 'stop' ? ['--if-changed'] : [])], { detached: true, stdio: 'ignore' }).unref();
      const problem = mode === 'start' && st.lastProblem();
      if (problem) console.log(`The shared state (bin/state) at its last sync: ${problem}`);
    }
  } catch { /* the sync is the next stop's */ }
}

export function inEcosystem(cwd) {
  const repos = [TOOLKIT];
  try {
    const contract = createRequire(import.meta.url)('../snapshot/projects.cjs');
    for (const r of contract.repos()) repos.push(r.dir);
  } catch { /* the registry unreadable: the toolkit alone */ }
  const c = path.resolve(cwd || '.');
  return repos.some((r) => c === r || c.startsWith(r + path.sep));
}

/* Every repo the gates measure: the toolkit and each registered project. */
function ecosystemDirs() {
  const dirs = [TOOLKIT];
  try { for (const r of createRequire(import.meta.url)('../snapshot/projects.cjs').repos()) dirs.push(r.dir); } catch { /* the toolkit alone */ }
  return dirs;
}

/* edit (PreToolUse on Edit, Write, MultiEdit and Bash): the plan gate first,
   then the first change a session makes in an area goes through with that
   area's rule list (standards-read.mjs) beside it, once.
   Judged by the target, not the working folder: an edit names its file from
   anywhere. TOOLKIT_EVAL_COPY names an eval's copy as a project, so
   tools/skill-evals can measure the hook (the gates are off there);
   TOOLKIT_RULES=off turns the rule list off. */

/* The transcript a caller's own reads are in: a subagent's call carries agent_id, and its tool calls are kept in
   <session>/subagents/agent-<id>.jsonl, never in the session's transcript, which the payload names; where that file
   is not there, the session's. */
function transcriptOf(who) {
  const main = payload.transcript_path;
  if (who === 'main' || !main) return main;
  if (hasTranscript(fs, payload.agent_transcript_path)) return payload.agent_transcript_path;
  const sub = path.join(main.replace(/\.jsonl$/, ''), 'subagents', `agent-${who}.jsonl`);
  return hasTranscript(fs, sub) ? sub : main;
}
/* Each read refusal, one JSON line in the state folder (toolkit-read-refusals.jsonl), so how often the gate fires is
   counted, never guessed: `wc -l` of it, or a tally by kind. */
function refusedRecord(needs, who) {
  const at = new Date().toISOString();
  try { fs.appendFileSync(path.join(stateDir(), 'toolkit-read-refusals.jsonl'), needs.map((n) => JSON.stringify({ at, session: payload.session_id || '', agent: who, kind: n.kind, need: n.key, tool: payload.tool_name })).join('\n') + '\n'); } catch { /* the refusal stands unrecorded */ }
}

/* What this agent was told already, one key a line, in the order said: { file, lines, keys }. */
function agentSeen() {
  // (an agent without an id is told apart by its transcript, so two never share one seen-set)
  const who = payload.agent_id ? String(payload.agent_id).replace(/[^\w-]/g, '') : createHash('sha1').update(String(payload.agent_transcript_path || payload.transcript_path || 'none')).digest('hex').slice(0, 12);
  const file = path.join(os.tmpdir(), `toolkit-research-${payload.session_id || 'none'}-${who}`);
  const lines = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').filter(Boolean) : [];
  return { file, lines, keys: new Set(lines) };
}
/* The token rules (economy.mjs, toolkit-standard §D 28): a report over the cap, and a mechanical follow-up sent to
   a long-context agent, are refused where the gates act; neither call is an edit, so nothing below judges it. A report
   that settles a gap with no source cited is refused too (loose-ends.mjs reportCheck, §D 10), each line once per agent,
   kept in a file of the temp folder, as the Stop hook keeps its loose ends. */
async function researchOnce(text) {
  const { reportCheck } = await import('./loose-ends.mjs'), { file, keys } = agentSeen();
  const found = reportCheck(text, keys);
  if (!found) return '';
  fs.appendFileSync(file, found.keys.join('\n') + '\n');
  return found.reason;
}
/* The agent deadline (deadline.mjs, toolkit-standard §D 28): a subagent's call past its plan's `agent:` minutes
   starts no new work, and past the grace stops the subagent; judged first, before any other rule reads the call.
   Main-session calls carry no agent_id and are never judged. TOOLKIT_GATES=off turns it off with the gates. */
let timeNote = '', timeKey = '';
// (said once an agent, its time once for each start and each change of the plan's minutes, and kept where it is printed)
const timeSaid = () => { if (timeNote) try { fs.appendFileSync(agentSeen().file, `${timeKey}\n`); } catch { /* said again next call */ } };
if (mode === 'edit' && payload.agent_id && process.env.TOOLKIT_GATES !== 'off' && !process.env.TOOLKIT_EVAL_COPY && inEcosystem(payload.cwd || process.cwd())) {
  at("the agent's deadline");
  let verdict = null;
  try {
    const [d, { planPath }] = await Promise.all([import('./deadline.mjs'), import('./state-dir.mjs')]);
    let plan = ''; try { plan = fs.readFileSync(planPath(payload.session_id), 'utf8'); } catch { /* no plan: the default */ }
    const own = transcriptOf(String(payload.agent_id));
    const call = { tool: payload.tool_name, input: payload.tool_input || {}, start: own && own !== payload.transcript_path ? d.agentStart(own) : null, minutes: d.agentMinutes(plan), now: Date.now() };
    verdict = d.deadlineVerdict(call);
    // (past the wall clock only: the agent's own waits for the measuring lock push the deadline out, report f53e5239)
    if (verdict) verdict = d.deadlineVerdict({ ...call, waited: d.agentWaited(own, { session: payload.session_id || '', start: call.start, now: call.now }) });
    timeNote = d.deadlineNote(call); timeKey = `time ${call.start} ${call.minutes}`;
  } catch (e) { verdict = null; timeKey = 'time unread'; timeNote = `This agent's deadline could not be read, so its time is not judged: ${String(e?.message ?? e)}.`; }
  // (held to what it heard last, not ever: minutes changed and changed back are two changes)
  if (timeNote && agentSeen().lines.findLast((l) => l.startsWith('time ')) === timeKey) timeNote = '';
  if (verdict) {
    // (the denied agent records it once, by its id, so its later hand-back reads as unfinished: events.mjs, failureCheck)
    try {
      const { logFailure, deadlineAgents } = await import('./events.mjs'), agent = String(payload.agent_id);
      if (!deadlineAgents().has(agent)) logFailure('agent', 'deadline', verdict.hookSpecificOutput?.permissionDecisionReason || verdict.stopReason, { agent, session: payload.session_id || '' });
    } catch { /* unrecorded */ }
    await answer(verdict); process.exit(0);
  }
}
/* A background command that ended is read before any other call (ended-read.mjs, report 7520bb92): the main session's calls
   alone, an agent's notices being in its own transcript. First of the session's own rules: a read is a call too, and so is
   a message that tells another session how the command went. */
if (mode === 'edit' && !payload.agent_id && process.env.TOOLKIT_GATES !== 'off' && !process.env.TOOLKIT_EVAL_COPY && hasTranscript(fs, payload.transcript_path) && inEcosystem(payload.cwd || process.cwd())) {
  at('the ended commands');
  let owed = '';
  try {
    const [{ endedUnread }, { tail }] = await Promise.all([import('./ended-read.mjs'), import('./economy.mjs')]);
    // (the last 4 MiB: no judged call went through after a notice left unread)
    const last = tail(payload.transcript_path);
    if (last === null) throw new Error('the transcript could not be read');
    owed = endedUnread(last, payload.tool_input);
  } catch (e) { timeNote = [timeNote, `Whether an ended background command is unread could not be told, so this call is not judged for it: ${String(e?.message ?? e)}.`].filter(Boolean).join('\n'); }
  if (owed) { await answer({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: owed } }); process.exit(0); }
}

if ((mode === 'edit' && ['SubagentHandback', 'SendMessage'].includes(payload.tool_name)) || mode === 'subagent-stop') {
  at('the hand-back check');
  const off = process.env.TOOLKIT_GATES === 'off' || !!process.env.TOOLKIT_EVAL_COPY || !inEcosystem(payload.cwd || process.cwd());
  let reason = '';
  try {
    const e = await import('./economy.mjs');
    const i = payload.tool_input || {};
    if (off) reason = '';
    else if (mode === 'subagent-stop') reason = e.stopRefusal({ last: payload.last_assistant_message, active: !!payload.stop_hook_active }) || (payload.stop_hook_active ? '' : (await researchOnce(payload.last_assistant_message)).replace('hand it back again', 'end again'));
    else if (payload.tool_name === 'SubagentHandback') reason = e.reportRefusal(i.message) || await researchOnce(i.message);
    else reason = e.resumeRefusal({ transcript: payload.transcript_path, sessionId: payload.session_id, to: i.to, message: i.message });
  } catch { reason = ''; /* a check that fails never blocks a hand-back */ }
  if (reason) await answer(mode === 'subagent-stop' ? { decision: 'block', reason } : { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason } });
  else if (timeNote) { await answer({ hookSpecificOutput: { hookEventName: 'PreToolUse', additionalContext: timeNote } }); timeSaid(); }
  process.exit(0);
}

/* A read tool (Read, Grep, Glob): only the token advice on a long run of one tool in a turn (economy.mjs readRun);
   a read is no edit, so it exits here, before the gates, and fast. */
if (mode === 'edit' && ['Read', 'Grep', 'Glob'].includes(payload.tool_name)) {
  at('the read checks');
  if (process.env.TOOLKIT_GATES === 'off' || process.env.TOOLKIT_EVAL_COPY || !inEcosystem(payload.cwd || process.cwd())) process.exit(0);
  let note = timeNote;
  try {
    const e = await import('./economy.mjs');
    const run = e.readRun({ transcript: payload.transcript_path, sessionId: payload.session_id, agent: payload.agent_id, tool: payload.tool_name, id: payload.tool_use_id });
    note = [timeNote, run].filter(Boolean).join('\n\n');
    // a whole long file read: said once a session, its mark beside the Bash advice's
    const said = path.join(os.tmpdir(), `toolkit-economy-read-${payload.session_id || 'none'}`);
    const whole = payload.tool_name === 'Read' && !fs.existsSync(said) && e.readAdvice(payload.tool_input || {});
    if (whole) { note = [note, whole].filter(Boolean).join('\n\n'); try { fs.writeFileSync(said, 'read\n'); } catch { /* said again next call */ } }
  } catch { /* advice only */ }
  const save = await saveAsk();
  if (save) { note = [note, save].filter(Boolean).join('\n\n'); saveSaid(); }
  const { due, unread } = await progressAsk(), progress = due || unread;
  if (progress) { note = [note, progress].filter(Boolean).join('\n\n'); progressSaid('call'); }
  if (note) await answer({ hookSpecificOutput: { hookEventName: 'PreToolUse', additionalContext: note } });
  timeSaid();
  process.exit(0);
}

if (mode === 'edit') {
  // The plan gate (gates.mjs) first: a refused call needs no rule list.
  // A gate that throws would exit 1, which Claude Code lets through with a one-line notice the session never
  // reads: it is said to the session instead, once a session, beside the rule list. Not denied: a deny would
  // also refuse the edit that fixes the gate.
  let refused, broken = '', note = timeNote;
  const gatesOff = process.env.TOOLKIT_GATES === 'off' || !!process.env.TOOLKIT_EVAL_COPY;
  at('the plan gate');
  try {
    const { planGate, wentOn } = await import('./gates.mjs');
    // a subagent's call carries agent_id: its worktree edits are counted at the merge, as at Stop
    refused = planGate(payload.session_id, payload.transcript_path, ecosystemDirs(), { id: payload.tool_use_id, name: payload.tool_name, input: payload.tool_input || {} }, payload.cwd || process.cwd(), Boolean(payload.agent_id));
    note = [timeNote, wentOn.line].filter(Boolean).join('\n');
  } catch (e) {
    // said where the gates act, as at Stop
    if (!gatesOff && inEcosystem(payload.cwd || process.cwd())) broken = `The plan gate (${SHOWN}/tools/claude-hooks/gates.mjs) failed and did not judge this call: ${String(e?.message ?? e)}. Fix it before more full-size work: until then nothing here is gated.`;
  }
  at('the scratch folder check');
  // the scratch folder is every agent's of the session: emptying it is refused every time (gates.mjs scratchWipe)
  if (!refused && !gatesOff && payload.tool_name === 'Bash') try {
    const wiped = (await import('./gates.mjs')).scratchWipe(payload.tool_input?.command, payload.cwd || process.cwd());
    if (wiped) refused = `This deletes everything in ${wiped}, the scratch folder other agents of this session keep files in. Delete your own files or folders there by name, then retry.`;
  } catch (e) { note = [note, `The scratch folder check (${SHOWN}/tools/claude-hooks/gates.mjs scratchWipe) failed and did not judge this call: ${String(e?.message ?? e)}.`].filter(Boolean).join('\n'); }
  at('the amend check');
  // an amend of a commit this session did not make is refused every time (rules-read.mjs amendsAnother)
  if (!refused && !gatesOff && payload.tool_name === 'Bash') try {
    refused = (await import('./rules-read.mjs')).amendsAnother(payload.tool_input?.command, payload.cwd || process.cwd()) || refused;
  } catch (e) { note = [note, `The amend check (${SHOWN}/tools/claude-hooks/rules-read.mjs amendsAnother) failed and did not judge this call: ${String(e?.message ?? e)}.`].filter(Boolean).join('\n'); }
  at('the Knowledge: trailer check');
  // a commit's Knowledge: trailer names pages read whole, in any repo, registered or not (knowledge-read.mjs);
  // refused every time until they are, since a trailer is the only proof the push check has
  if (!refused && !gatesOff && payload.tool_name === 'Bash') {
    try {
      const { unread } = await import('./knowledge-read.mjs');
      const own = transcriptOf(payload.agent_id || 'main');
      const missing = unread(payload.tool_input?.command, own, TOOLKIT, payload.cwd || process.cwd());
      if (missing.length) refused = `This commit's Knowledge: trailer names pages this session has not read whole (toolkit-standard §D 21). Read each whole with the Read tool, walk it against the work, then retry: a page longer than one Read holds is read on by offset, in parts small enough to be shown, until the parts reach its last line; or name only the pages you did read:\n${missing.map((p) => `  ${SHOWN}/${p}`).join('\n')}`;
    } catch (e) { note = [note, `The Knowledge: read check (${SHOWN}/tools/claude-hooks/knowledge-read.mjs) failed and did not judge this commit: ${String(e?.message ?? e)}.`].filter(Boolean).join('\n'); }
    // a toolkit commit names the rules it applied, each one whose section this session opened (§D 0); its own module,
    // so a failure loading rules.mjs never takes the Knowledge: check with it
    if (!refused) try {
      const { rulesUnread } = await import('./rules-read.mjs');
      const bad = rulesUnread(payload.tool_input?.command, transcriptOf(payload.agent_id || 'main'), TOOLKIT, payload.cwd || process.cwd());
      const fix = bad && bad.length && `This toolkit commit's Rules: trailer is not one the check can accept (toolkit-standard §D 0): ${bad.join('; ')}. Name each rule this change applied, as a citation (Rules: toolkit-standard §D 13, skill-standard §A clause E), each one whose section this session opened (a Read of its lines, sed -n by range or pattern, cat, head, tail, or grep -A/-B/-C reaching it: opened.mjs), or "Rules: none — <why>" naming the rule judged not to apply; put it in the trailer block, then retry.`;
      // a branch begun before the gate landed is warned, never refused (gate-base.mjs)
      if (bad && bad.length && bad.warnOnly) note = [note, `This branch began before the Rules: gate landed (its base on origin/main has no tools/claude-hooks/rules-read.mjs), so this commit goes through with a warning. ${fix.replace(/, then retry\.$/, '.')} From now on every toolkit commit carries that line; commits after this branch lands are refused without it.`].filter(Boolean).join('\n');
      else if (bad && bad.length) refused = fix;
    } catch (e) { note = [note, `The Rules: check (${SHOWN}/tools/claude-hooks/rules-read.mjs) failed and did not judge this commit: ${String(e?.message ?? e)}.`].filter(Boolean).join('\n'); }
    // its Figma-facts: and Browser-facts: trailers name facts this session read or added, a none the store opened (§D 14)
    if (!refused) try {
      const { factsUnread } = await import('./facts-read.mjs');
      const bad = factsUnread(payload.tool_input?.command, transcriptOf(payload.agent_id || 'main'), TOOLKIT, payload.cwd || process.cwd());
      const fix = bad && bad.length && `This toolkit commit's facts trailers name facts this session has not read (toolkit-standard §D 14): ${bad.join('; ')}. Open each fact's entry in its store (a Read reaching its lines, or grep -A on its id), name only the facts the work relied on or added, or "none — <why>" once the store was opened; then retry.`;
      if (bad && bad.length && bad.warnOnly) note = [note, `This branch began before the facts check landed, so this commit goes through with a warning. ${fix.replace(/; then retry\.$/, '.')}`].filter(Boolean).join('\n');
      else if (bad && bad.length) refused = fix;
    } catch (e) { note = [note, `The facts check (${SHOWN}/tools/claude-hooks/facts-read.mjs) failed and did not judge this commit: ${String(e?.message ?? e)}.`].filter(Boolean).join('\n'); }
  }
  at('the token rules');
  // the token rules on an Agent call (a model per agent) and a Bash command (a long log read whole): economy.mjs.
  // A mechanical brief on the session's model is refused; the rest is advice, a Bash one once a session.
  // (the Bash advice's once-a-session mark, beside the session's other marks, is written by say, when it is printed)
  let economy = '', economyMark = '', front = '';
  const frontKeys = [];
  if (!refused && !gatesOff && ['Agent', 'Task', 'Bash'].includes(payload.tool_name) && inEcosystem(payload.cwd || process.cwd())) {
    try {
      const e = await import('./economy.mjs');
      if (payload.tool_name === 'Bash') {
        const said = path.join(os.tmpdir(), `toolkit-economy-${payload.session_id || 'none'}`);
        const advice = e.bashAdvice({ command: payload.tool_input?.command, background: payload.tool_input?.run_in_background });
        if (advice.note && !fs.existsSync(said)) { economy = advice.note; economyMark = said; }
      } else {
        const m = e.agentModel(payload.tool_input || {}, process.env, e.sessionModel(payload.transcript_path));
        if (m.deny) refused = m.deny; else economy = m.note || '';
      }
    } catch { economy = ''; /* advice only: a check that fails never blocks */ }
  }
  at('the review launch check');
  // a review launched as a type the push gate does not count is refused at launch (gates.mjs reviewLaunch)
  if (!refused && !gatesOff && ['Agent', 'Task'].includes(payload.tool_name) && inEcosystem(payload.cwd || process.cwd())) {
    try {
      const { reviewLaunch } = await import('./gates.mjs'), why = reviewLaunch(payload.tool_input || {});
      const mark = path.join(os.tmpdir(), `toolkit-review-launch-${payload.session_id || 'none'}-${createHash('sha1').update(String(payload.tool_input?.description)).digest('hex').slice(0, 12)}`);
      if (why && !fs.existsSync(mark)) { fs.writeFileSync(mark, ''); refused = why; }
    } catch { /* a check that fails never blocks */ }
  }
  at('the compaction save');
  // the main session nearing a compaction saves its rulings and prunes its plan first, once a cycle (marked in say)
  const save = !refused ? await saveAsk() : '';
  at('the progress table');
  // the progress table due to the person, handed over beside the call (progress.mjs; marked in say)
  const { due, unread } = refused ? {} : await progressAsk(), progress = due || unread;
  if (refused) {
    await answer({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: refused } });
    process.exit(0);
  }
  const seenFile = path.join(os.tmpdir(), `toolkit-rules-${payload.session_id || 'none'}`);
  let seen = new Set();
  try { if (fs.existsSync(seenFile)) seen = new Set(fs.readFileSync(seenFile, 'utf8').split('\n').filter(Boolean)); } catch { /* unreadable: nothing seen */ }
  if (broken && seen.has('gate-broken')) broken = '';
  // (who briefs an agent is told the minutes it gets, once, and again when the plan changes them or a compaction forgot them)
  if (!gatesOff && ['Agent', 'Task'].includes(payload.tool_name) && inEcosystem(payload.cwd || process.cwd())) {
    try {
      const [d, { planPath }] = await Promise.all([import('./deadline.mjs'), import('./state-dir.mjs')]), plan = planPath(payload.session_id);
      const minutes = d.agentMinutes(fs.existsSync(plan) ? fs.readFileSync(plan, 'utf8') : ''), key = `front:minutes:${minutes}`;
      // (held to what was told last, not ever: minutes changed and changed back are two changes)
      if (!seen.has(key)) { for (const k of seen) if (k.startsWith('front:minutes:')) seen.delete(k); frontKeys.push(key); front = d.briefNote(minutes); }
    } catch { /* advice only: a check that fails never blocks */ }
  }
  const say = async (text) => {
    if (broken) { seen.add('gate-broken'); try { fs.writeFileSync(seenFile, [...seen].join('\n')); } catch { /* said again next call */ } }
    if (front) { for (const k of frontKeys) seen.add(k); try { fs.writeFileSync(seenFile, [...seen].join('\n')); } catch { /* said again next call */ } }
    const all = [broken, note, economy, save, progress, front, text].filter(Boolean).join('\n\n');
    if (save) saveSaid();
    if (progress) progressSaid('call');
    timeSaid();
    if (economyMark) try { fs.writeFileSync(economyMark, 'bash\n'); } catch { /* said again next call */ }
    if (all) await answer({ hookSpecificOutput: { hookEventName: 'PreToolUse', additionalContext: all } });
    process.exit(0);
  };
  at("the measuring lock's holder");
  // a push whose bin/check will wait for the measuring lock says who holds it (tools/shared/lock.mjs)
  if (payload.tool_name === 'Bash') {
    try {
      const { isPush } = await import('./gates.mjs');
      const { holder, describe } = await import('../shared/lock.mjs');
      const h = isPush(payload.tool_input?.command) && holder({ first: true });
      if (h) note = [note, `This push's bin/check waits for the measuring lock, now held by ${describe(h)}.`].filter(Boolean).join('\n');
    } catch { /* said nothing: the check itself says whom it waits for */ }
  }
  if (process.env.TOOLKIT_RULES === 'off') await say('');
  const { areas, areaKey, areaTitle, targets, ruleIndex, knowledge, unworktree } = await import('./standards-read.mjs');
  const { calls, opened: shown } = await import('./opened.mjs');
  let repos = process.env.TOOLKIT_EVAL_COPY ? [path.resolve(process.env.TOOLKIT_EVAL_COPY)] : [];
  try {
    const contract = createRequire(import.meta.url)('../snapshot/projects.cjs');
    repos = repos.concat(contract.repos().map((r) => r.dir));
  } catch { /* the toolkit alone */ }
  const found = new Map(), pages = new Set();
  at('the files a shell call writes');
  // a shell call changes the files it writes by name (gates.mjs shellWrites, the strict reading): a probe (node -e, a
  // heredoc fed to python), a scratch file in /tmp or a git restore writes no file of an area, so a read-only reviewer
  // is never held for a read (review, 2026-12-13)
  let changed;
  if (payload.tool_name === 'Bash') { const { shellWrites } = await import('./gates.mjs'); changed = shellWrites(payload.tool_input?.command, payload.cwd || process.cwd()); }
  else changed = targets(payload.tool_name, payload.tool_input || {}, payload.cwd || process.cwd());
  at("the front's rulings");
  // the plan's rulings on the front whose worktree this edits or runs in (gates.mjs frontRulings), so a merge or a
  // script there is told too; a refusal below leaves them unsaid and unmarked, for the retry
  try {
    const { frontRulings, planPath } = await import('./gates.mjs');
    const plan = planPath(payload.session_id), text = fs.existsSync(plan) ? fs.readFileSync(plan, 'utf8') : '';
    const cwd = payload.cwd || process.cwd(), cds = payload.tool_name === 'Bash' ? [...String(payload.tool_input?.command || '').matchAll(/\bcd\s+["']?([^\s"';&|]+)/g)].map((m) => m[1]) : [];
    const places = [cwd, ...cds, ...changed].map((f) => path.resolve(cwd, String(f)));
    for (const name of new Set(places.map((f) => (f.match(/\/\.claude\/worktrees\/([^/]+)/) || [])[1]).filter(Boolean))) {
      const said = frontRulings(text, name, plan);
      const key = said && `front:${payload.agent_id || 'main'}:${name}:${createHash('sha1').update(said).digest('hex').slice(0, 12)}`;
      if (key && !seen.has(key)) { frontKeys.push(key); front = [front, said].filter(Boolean).join('\n\n'); }
    }
  } catch { /* advice only: a check that fails never blocks */ }
  for (const f of changed) {
    for (const a of areas(f, TOOLKIT, repos)) found.set(areaKey(a), a);
    for (const p of knowledge(f, TOOLKIT, repos)) pages.add(p);
  }
  if (!found.size) await say('');
  const fresh = [...found].filter(([k]) => !seen.has(k));
  // a page is named once a session, so a later dialog still names dialogs.md
  const read = [...pages].filter((p) => !seen.has(`knowledge:${p}`));
  at('the reads an area needs');
  // What the first change in an area needs opened first, each refused once (so a page that cannot be read never
  // blocks the work), per agent: a subagent's refusal does not spend the main session's, nor one subagent's another's,
  // and a subagent's reads are looked for in its own transcript (transcriptOf).
  //  - a component's own page: the one an agent most needs and, named among a dozen, the one it skipped (3 of 41 eval
  //    runs opened any named page, 2026-11-16);
  //  - a section of the standard each area answers to, its rule list handed over with the refusal (toolkit-standard
  //    §D 0, 2026-12-13): the list beside the change was read past;
  //  - for a toolkit interface file, a design fundamentals page (knowledge/ui/design/, §D 21).
  const who = payload.agent_id || 'main';
  const home = unworktree(TOOLKIT);
  const toolkitUiTouched = changed
    .some((f) => unworktree(f).startsWith(home + path.sep) && areas(f, TOOLKIT, repos).some((a) => a.standard === 'design-standard.md'));
  at('the facts store');
  // a toolkit file resting on how Figma or the browser works: its facts store, opened before the first change (§D 14)
  const { facing, KINDS } = await import('../shared/facts.mjs');
  const factsStores = [...new Set(changed.filter((f) => unworktree(f).startsWith(home + path.sep)).flatMap((f) => {
    let text = `${payload.tool_input?.content ?? ''}\n${payload.tool_input?.new_string ?? ''}`;
    try { text += fs.readFileSync(f, 'utf8'); } catch { /* a new file: its content alone */ }
    return facing(path.relative(home, unworktree(f)), text).map((k) => KINDS[k].store);
  }))];
  const needs = [
    ...[...pages].filter((p) => p.startsWith('knowledge/ui/components/')).map((p) => ({ kind: 'component', key: p, look: p, show: `${SHOWN}/${p}` })),
    ...[...new Set([...found.values()].map((a) => a.standard))].map((s) => ({ kind: 'standard', key: s, look: `standards/${s}`, show: `${SHOWN}/standards/${s}` })),
    ...(toolkitUiTouched ? [{ kind: 'design', key: 'knowledge/ui/design/', look: 'knowledge/ui/design/', show: `${SHOWN}/knowledge/ui/design/ (visual.md, ux.md, interaction.md, content.md, accessibility.md: one at least)` }] : []),
    ...factsStores.map((store) => ({ kind: 'facts', key: store, look: store, show: `${SHOWN}/${store}` })),
  ].filter((n) => !seen.has(`kb-refused:${who}:${n.key}`) && !seen.has(`kb-opened:${who}:${n.key}`));
  at('the transcript read');
  // the transcript read once for every need (opened.mjs, the one notion of opened the Rules: check shares)
  let seenCalls = null;
  try { if (needs.length) seenCalls = calls(transcriptOf(who), needs.map((n) => n.look)); }
  catch (e) { needs.length = 0; note = [note, `This session's transcript could not be read, so whether this change's standards and pages were opened is not judged: ${String(e?.message ?? e)}.`].filter(Boolean).join('\n'); }
  const opened = needs.filter((n) => shown(seenCalls, n.look, TOOLKIT));
  for (const n of opened) seen.add(`kb-opened:${who}:${n.key}`);
  const unopened = needs.filter((n) => !opened.includes(n));
  if (opened.length) fs.writeFileSync(seenFile, [...seen].join('\n'));
  if (unopened.length) {
    for (const n of unopened) seen.add(`kb-refused:${who}:${n.key}`);
    const comp = unopened.filter((n) => n.kind === 'component'), std = unopened.filter((n) => n.kind === 'standard'), des = unopened.filter((n) => n.kind === 'design');
    const fac = unopened.filter((n) => n.kind === 'facts');
    // the areas whose list this refusal shows are handed over; any other keeps its list for the retry (review, 2026-12-13)
    const listed = [...found].filter(([, a]) => std.some((n) => n.key === a.standard));
    for (const [k] of listed) seen.add(k);
    fs.writeFileSync(seenFile, [...seen].join('\n'));
    refusedRecord(unopened, who);
    const lines = [
      comp.length ? `Read this component's knowledge page first, then retry: it holds how the component is designed, built in Figma, aligned with code and coded (toolkit-standard §D 21).\n${comp.map((n) => `  ${n.show}`).join('\n')}` : '',
      std.length ? `Open the section of the standard that governs this change before its first edit in this area, then retry (toolkit-standard §D 0): every change of any size starts from its rules, and the change's commit names the ones it applied in a Rules: trailer.\n${listed.map(([, a]) => `${SHOWN}/${areaTitle(a)}:\n${ruleIndex(TOOLKIT, a).map((t) => `  ${t}`).join('\n')}`).join('\n\n') || std.map((n) => `  ${n.show}`).join('\n')}` : '',
      des.length ? `Open a design fundamentals page before the first edit of a toolkit interface file, then retry (toolkit-standard §D 21): ${des[0].show}.` : '',
      fac.length ? `This file rests on how Figma or the browser works: look in its facts store for what the change relies on before its first edit, then retry (toolkit-standard §D 14). A mechanic found there is cited (figma-fact:<id>, browser-fact:<id>), never probed again; one probed now goes into the store in the same commit; the commit names them in a Figma-facts: or Browser-facts: trailer, or "none — <why>".\n${fac.map((n) => `  ${n.show}`).join('\n')}` : '',
    ].filter(Boolean);
    await answer({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: lines.join('\n\n') } });
    process.exit(0);
  }
  if (!fresh.length && !read.length) await say('');
  for (const [k] of fresh) seen.add(k);
  for (const p of read) seen.add(`knowledge:${p}`);
  fs.writeFileSync(seenFile, [...seen].join('\n'));
  const lists = fresh.map(([, a]) => `${areaTitle(a)}:\n${ruleIndex(TOOLKIT, a).map((t) => `  ${t}`).join('\n')}`).join('\n\n');
  const kb = read.length ? `Interface work (toolkit-standard §D 21): read these knowledge pages before the first line, and name the ones you followed in the commit's "Knowledge:" trailer (checked at push):\n${read.map((p) => `  ${SHOWN}/${p}`).join('\n')}` : '';
  const rules = fresh.length ? `First change in this area this session. These are the rules that govern it (${SHOWN}; open a rule's section when it bears on the change, and revisit the change if one does).\n\n${lists}` : '';
  await say([rules, kb].filter(Boolean).join('\n\n'));
}

/* start and prompt: every other copy of this session's name, and any name's stub, goes to the Trash, so one
   session carries each name (clear-prune.mjs). At prompt too: a /rename names the session after start runs. A copy
   deferred (written in the last minute, as a /clear's parent always is) is tried again a minute later, unprompted. */
if (mode === 'start' || mode === 'prompt') {
  try {
    const prune = await import('./clear-prune.mjs');
    if (prune.pruneSiblings(payload.transcript_path, { cleared: mode === 'start' && payload.source === 'clear' }).deferred) prune.retryLater(payload.transcript_path);
  } catch { /* tried again next prompt */ }
  try { (await import('./clear-prune.mjs')).pruneStubs(payload.transcript_path); } catch { /* tried again next prompt */ }
}

// the closing pass's items in a prompt: their own hook string, as the plan's brief has its own (brief), each under
// Claude Code's 10,000 characters a string with the frame around them (review of 353e9821)
const OPEN_ITEMS_CHARS = 9000;
const held = (n) => `… ${n} older item(s) not shown, held for the next prompt; bin/closing lists them all.`;
const openItems = (shown) => `The closing pass (toolkit-standard §D 13) found open items after the last turn:\n${shown.join('\n')}\n\nClose each that is this session's alongside the user's request, without reporting it; an item another session owns is not worked on. Tell the user only what needs their decision, in a line.`;
const pendingFile = () => path.join(stateDir(), `toolkit-pending-${payload.session_id || 'none'}`);

/* prompt (UserPromptSubmit): what the last turn's stop kept, handed to the
   session with the user's next message, then dropped. */
if (mode === 'prompt') {
  const f = pendingFile();
  // each item once, at its newest place
  const read = fs.existsSync(f) ? [...new Set(fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).reverse())].reverse() : [];
  fs.rmSync(f, { force: true });
  // the items within OPEN_ITEMS_CHARS: whole lines, the newest (appended last) kept, the older counted and queued again
  // for the next prompt, since the stop that found them marked them handed (review of a31c1596); a line longer than
  // the whole room is cut short, so it never holds the queue (review of 5c9da364)
  const lines = read.map((l) => l.length < OPEN_ITEMS_CHARS ? l : `${l.slice(0, OPEN_ITEMS_CHARS - 2)}…`);
  let room = OPEN_ITEMS_CHARS, cut = lines.length;
  while (cut > 0 && room - lines[cut - 1].length - 1 >= 0) room -= lines[--cut].length + 1;
  if (cut) try { fs.writeFileSync(f, lines.slice(0, cut).join('\n') + '\n'); } catch { /* bin/closing still lists them */ }
  if (lines.length) await answer({ hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: openItems(lines.slice(cut).concat(cut ? [held(cut)] : [])) } });
  process.exit(0);
}

/* brief (UserPromptSubmit, its own entry beside prompt, so each has a hook string's whole room): the plan's agreed
   method and the person's rulings beside every ask, a scheduled sweep's included; a machine notice (a task's result,
   an agent's message) is a result, not an ask, and the next ask carries them (gates.mjs planBrief). Whole the first
   time in a context and after each change, else one line pointing back at it, so a day of sweeps does not carry the
   same 2.5k tokens a prompt (review of be32986e); a start empties the mark (briefMark). Each open report's meanwhile
   line (reports.mjs meanwhileBrief) goes beside it, plan or none, and leaves once the report settles or closes. */
if (mode === 'brief') {
  if (!payload.agent_id && payload.session_id && process.env.TOOLKIT_GATES !== 'off' && !process.env.TOOLKIT_EVAL_COPY && inEcosystem(payload.cwd || process.cwd())) {
    try {
      const g = await import('./gates.mjs');
      const plan = g.planPath(payload.session_id);
      const ask = !g.machinePrompt(payload.prompt);
      // what every session does until an open report's fix lands (reports.mjs --meanwhile), beside the plan's Rulings (held or not, so no plan is asked)
      let meanwhile = null;
      if (ask) try { const R = await import('./reports.mjs'); meanwhile = R.meanwhileBrief(R.fold(R.events(), R.readMain().commits, { toRun: new Set() })); } catch { /* the store unread: the plan's brief alone */ }
      const planned = ask && fs.existsSync(plan) ? g.planBrief(fs.readFileSync(plan, 'utf8'), plan) : null;
      const whole = [planned, meanwhile].filter(Boolean).join('\n') || null;
      if (whole) {
        const hash = createHash('sha1').update(whole).digest('hex');
        // (an unchanged repeat points back at the plan's brief; with no plan, the meanwhile alone is sent again, never a pointer to a plan that is not there)
        const brief = fs.existsSync(briefMark()) && fs.readFileSync(briefMark(), 'utf8').trim() === hash ? (planned ? g.planBriefAgain(plan) : meanwhile) : whole;
        await answer({ hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: brief } });
        try { fs.writeFileSync(briefMark(), hash + '\n'); } catch { /* handed over whole again next prompt */ }
      }
    } catch { /* advice only: the plan is still read at the start and a compaction */ }
  }
  process.exit(0);
}

/* The review and feedback gates (gates.mjs) judge the session's edits, not its
   folder, so they run before the folder test. */
if (mode === 'stop') {
  at('the system\'s checker and the memory files');
  // the system's checker over the code this session wrote and left uncommitted, before the gates, so a gated
  // turn is checked too, and on a stop that follows a block, so a fix is read; each finding blocks once (its key
  // kept per session, which is what ends the loop), and a check that fails never blocks
  if (process.env.TOOLKIT_VALIDATE !== 'off') {
    let found = null;
    const seenFile = path.join(os.tmpdir(), `toolkit-validate-${payload.session_id || 'none'}`);
    try {
      const { ownFiles } = await import('./stop-items.mjs');
      const { validateTurn } = await import('./validate-turn.mjs');
      const seen = new Set(fs.existsSync(seenFile) ? fs.readFileSync(seenFile, 'utf8').split('\n').filter(Boolean) : []);
      const own = await ownFiles(payload.transcript_path);
      // then the memory files it wrote, held to toolkit-standard §D 25 the same way: once a finding
      found = validateTurn(own, { seen }) || (await import('../memory-check/check.mjs')).checkWritten([...(own || [])], { seen });
      // the kept keys are what end the loop: a block whose keys could not be kept is not made
      if (found) fs.appendFileSync(seenFile, found.keys.join('\n') + '\n');
    } catch { found = null; /* the push gate still reads the same files */ }
    if (found) { await answer({ decision: 'block', reason: found.reason }); process.exit(0); }
  }
  // a gate that throws is said once (a stop after a block passes), never swallowed as a pass
  let reason;
  at('the review gate');
  try {
    const { stopGate } = await import('./gates.mjs');
    reason = stopGate(payload.session_id, payload.transcript_path, ecosystemDirs(), payload.last_assistant_message, payload.cwd || process.cwd(), !!payload.stop_hook_active);
  } catch (e) {
    // said once a turn, only where the gates act, and never where they are switched off
    const off = process.env.TOOLKIT_GATES === 'off' || !!process.env.TOOLKIT_EVAL_COPY;
    reason = payload.stop_hook_active || off || !inEcosystem(payload.cwd || process.cwd()) ? null : `The review gate (${SHOWN}/tools/claude-hooks/gates.mjs) failed and did not judge this turn: ${String(e?.message ?? e)}. Fix it, then run the review it would have asked for.`;
  }
  if (reason) { await answer({ decision: 'block', reason }); process.exit(0); }
  // the session's own edits, left uncommitted, are lost to the next session (the user's standing rule: commit each
  // green step at once, unfinished work too, saying what is left). Once a turn; never another session's paths.
  if (!payload.stop_hook_active && process.env.TOOLKIT_GATES !== 'off' && !process.env.TOOLKIT_EVAL_COPY) {
    let loose = {};
    at('your own uncommitted edits');
    try {
      const { ownUncommitted } = await import('./stop-items.mjs');
      loose = await ownUncommitted(payload.transcript_path, ecosystemDirs());
    } catch { loose = {}; /* unreadable: the closing pass still lists uncommitted work */ }
    const where = Object.entries(loose);
    if (where.length) {
      await answer({ decision: 'block', reason: `Your own edits are uncommitted: a session can end at any turn, and work only in its tree is lost to the next one. Commit them now, only these paths (git -C <repo> commit -- <paths>), unfinished work too with a message saying what is left; in a worktree that is its own branch, shipped with bin/ship once green:\n${where.map(([r, fs_]) => `  ${r}: ${fs_.join(' ')}`).join('\n')}` });
      process.exit(0);
    }
  }
}

/* The turn's last message (loose-ends.mjs stopCheck, LE3): a deferral outside Open:, an Open: item with no blocker, and
   an empty Open: line; a plan's open findings with no report (unownedFindings); and the session's state against it (sessionState): a worktree, branch or stash it
   made and still holds, unnamed in Open: in this reply or an earlier one; its commits not shipped with no ship running; a temp file it left; "Open:
   nothing" while its background task runs; a check told as passed that nothing ran (ran-or-said.mjs); a failure the turn shows (failureCheck), or a front of this session past its
   appetite or a lock wait of its too long (slowness, each crossing once), with no "lesson:" line in the reply or the plan; an Open: item waiting on its own agent, lock or land on a turn that took no step. Run last, after the closing pass has handed its items over, and on a stop after a
   block too, so a fix is read; each finding once, by its key kept per session, which is what ends the loop. A turn that
   wrote nothing is held to its passes and its session alone, one with no transcript to nothing; a check that throws is said once a turn.
   TOOLKIT_LOOSE=off, or TOOLKIT_GATES=off with the gates, turns it off. */
async function looseEnds(said = '') {
  if (process.env.TOOLKIT_LOOSE === 'off' || process.env.TOOLKIT_GATES === 'off' || process.env.TOOLKIT_EVAL_COPY || !inEcosystem(payload.cwd || process.cwd())) return;
  let found = null, note = said;
  at('this turn\'s last message');
  const seenFile = path.join(os.tmpdir(), `toolkit-loose-${payload.session_id || 'none'}`);
  try {
    if (!hasTranscript(fs, payload.transcript_path)) return;
    const { lastTurn } = await import('./stop-items.mjs');
    const { stopCheck, sessionState, failureCheck, unownedFindings } = await import('./loose-ends.mjs');
    const seen = new Set(fs.existsSync(seenFile) ? fs.readFileSync(seenFile, 'utf8').split('\n').filter(Boolean) : []);
    const turn = await lastTurn(payload.transcript_path);
    // (the lines a turn added are read only for a turn that wrote: a question answered costs no git call)
    const state = await sessionState(payload.transcript_path, { repos: ecosystemDirs(), added: turn.wrote, cwd: payload.cwd || process.cwd() });
    note = [said, state.note].filter(Boolean).join('\n');
    // (a failure the turn shows asks for its lesson that turn; review rounds from the push gate's own state)
    let rounds = {}; try { rounds = (await import('./gates.mjs')).reviewRounds(payload.session_id); } catch { /* no gate state: no round counted */ }
    const failed = await failureCheck(payload.transcript_path, { turn: turn.turn, rounds, session: payload.session_id || process.env.CLAUDE_CODE_SESSION_ID || '', repos: ecosystemDirs() });
    const plans = turn.wrote ? unownedFindings({ own: (await import('./state-dir.mjs')).planPath(payload.session_id), name: (await import('../shared/lock.mjs')).nameOf(payload.session_id) }) : { found: [], unread: [] };
    note = [note, ...plans.unread].filter(Boolean).join('\n'); // (a plan that cannot be read is said, and hides no other)
    let unran = []; try { unran = (await import('./ran-or-said.mjs')).neverRan(payload.last_assistant_message || '', payload.transcript_path); }
    catch (e) { note = [note, `The passes this message tells were not held to their runs (${SHOWN}/tools/claude-hooks/ran-or-said.mjs failed): ${String(e?.message ?? e).split('\n')[0]}.`].filter(Boolean).join('\n'); } // (said, and hides no other)
    found = stopCheck(payload.last_assistant_message || '', { ...turn, seen, state, failed, findings: plans.found, unran });
    // the kept keys are what end the loop: a block whose keys could not be kept is not made; a slowness crossing is kept
    // asked or met (a lesson already in the reply), so it is said once, never again on a later turn
    const keep = [...new Set([...(found ? found.keys : []), ...failed.slow.flatMap((s) => s.keys || [s.key]).filter((k) => !seen.has(k))])];
    if (keep.length) fs.appendFileSync(seenFile, keep.join('\n') + '\n');
  } catch (e) {
    found = payload.stop_hook_active ? null : { reason: `The loose-ends stop check (${SHOWN}/tools/claude-hooks/loose-ends.mjs) failed and did not read this turn's last message: ${String(e?.message ?? e).split('\n')[0]}. Fix it, then end again.` };
  }
  // (a probe that did not run is said, never blocked on: the person hears what went unread)
  if (found) await answer({ decision: 'block', reason: [found.reason, note].filter(Boolean).join('\n') });
  else if (note) await answer({ systemMessage: note });
  return !!found;
}

/* precompact (PreCompact): its stdout is instructions for the compaction summary (economy.mjs compactInstructions),
   before anything slow: the compaction waits on it. Where the toolkit acts, as the start after it. */
if (mode === 'precompact') {
  if (process.env.TOOLKIT_GATES === 'off' || process.env.TOOLKIT_EVAL_COPY || !inEcosystem(payload.cwd || process.cwd())) process.exit(0);
  try { const { planPath } = await import('./state-dir.mjs'); console.log((await import('./economy.mjs')).compactInstructions({ plan: planPath(payload.session_id) })); } catch { /* compacted with Claude Code's own summary */ }
  process.exit(0);
}

if (!inEcosystem(payload.cwd || process.cwd())) process.exit(0);
// a stop that follows a block keeps nothing the closing pass finds (below), so it is not run inside the hook's 30 s
// a turn that ends near a compaction saves first, if no tool call asked it (saveAsk): a stop after another gate's
// block asks here, so that block never skips it; a plain stop asks below, once its items are handed over
const saveStop = async () => { const save = await saveAsk(); if (save) { saveSaid(); await answer({ decision: 'block', reason: save }); process.exit(0); } };
// so does a turn that ends with the progress table due: refused once (progress.mjs ask), its mark kept first, so a mark
// that cannot be written never refuses twice; the table is then said with the turn's last message, as what could not be read is
const progressStop = async () => { const { due, unread } = await progressAsk(true); if (due && progressSaid('stop')) { await answer({ decision: 'block', reason: due }); process.exit(0); } return due || unread || ''; };
if (mode === 'stop' && payload.stop_hook_active) await saveStop();
if (mode === 'stop' && payload.stop_hook_active) { await looseEnds(await progressStop()); process.exit(0); }
// a start records its process's session before anything slow (economy.mjs predecessor): a start cut at its timeout
// leaves no older record for the next /clear to read as its own; an eval copy's or gates-off start records nothing
let prev = '';
if (mode === 'start' && process.env.TOOLKIT_GATES !== 'off' && !process.env.TOOLKIT_EVAL_COPY) {
  try { const e = await import('./economy.mjs'); const p = e.predecessor({ dir: stateDir(), sessionId: payload.session_id, pid: e.claudePid() }); if (payload.source === 'clear') prev = p; } catch { /* plans listed as any other session's */ }
}
if (mode === 'stop') at('the closing pass');
// (TOOLKIT_CLOSING=off: the tests', which ask a start's or stop's own lines and spawned the real closing pass, up to 20 s, each run)
const r = process.env.TOOLKIT_CLOSING === 'off' ? { status: 0, stdout: '' } : spawnSync('node', [path.join(TOOLKIT, 'tools/toolkit-check/closing.mjs'), '--brief'], { encoding: 'utf8', timeout: Math.max(1000, Math.min(20000, ((LIMITS[mode] || 30) - 2) * 1000 - (Date.now() - STARTED))) });
// a closing pass that failed or ran out of time has said nothing, which is not "nothing open"
const items = r.status === 0 ? (r.stdout || '').trim() : `the closing pass did not finish (${r.error ? r.error.message : `exit ${r.status}`}): run bin/closing and read it`;
const open = items && !/^nothing the script can see is open$/.test(items);

if (mode === 'start') {
  try { const { stale } = await import('./standards-read.mjs'); for (const f of stale()) fs.rmSync(f, { force: true }); } catch { /* swept at the next start */ }
  // a plan another session left open is work in flight: taken up, revised or marked done, never left to lapse
  // (a gate that will not load costs this note, never the start: the session still hears the rest)
  let plans = [], planPath = () => '', hookGap = '';
  try {
    const g = await import('./gates.mjs');
    g.sweepState(); planPath = g.planPath;
    plans = g.openPlans(payload.session_id);
    // the review-round gate refuses only where the edit hook sees Agent calls
    const cwd = payload.cwd || process.cwd();
    const root = (spawnSync('git', ['-C', cwd, 'rev-parse', '--show-toplevel'], { encoding: 'utf8' }).stdout || '').trim() || cwd;
    const settings = [path.join(os.homedir(), '.claude', 'settings.json'), path.join(root, '.claude', 'settings.json'), path.join(root, '.claude', 'settings.local.json')];
    hookGap = [g.reviewHookGap(settings), payload.source === 'compact' ? '' : g.briefHookGap(settings)].filter(Boolean).join('\n');
    // the token rules' wiring, apart: a failure here never costs the plans list
    try { hookGap = [hookGap, (await import('./economy.mjs')).economyHookGap(settings)].filter(Boolean).join('\n'); } catch { /* said at the next start */ }
    // MCP servers the project's last sessions never called (economy.mjs idleMcp), with the gaps: one line or none
    if (process.env.TOOLKIT_GATES !== 'off' && !process.env.TOOLKIT_EVAL_COPY && payload.transcript_path) {
      try {
        const cache = path.join(stateDir(), `mcp-idle-${path.basename(path.dirname(payload.transcript_path))}`);
        const refresh = () => spawn(process.execPath, [path.join(path.dirname(fileURLToPath(import.meta.url)), 'economy.mjs'), 'idle-mcp', payload.transcript_path, cache, root], { detached: true, stdio: 'ignore' }).unref();
        hookGap = [hookGap, (await import('./economy.mjs')).idleMcpLine(cache, refresh)].filter(Boolean).join('\n');
      } catch { /* said at the next start */ }
    }
  } catch (e) { plans = []; console.log(`The gates did not load (${e.message}): plans left open are not listed.`); }
  // a start from /clear: `prev`, the session this process ran before (recorded above), whose plan is this one's own
  plans = plans.map((p) => `  - "${p.title}", last changed ${p.at.toISOString().slice(0, 16).replace('T', ' ')}: ${p.path}${prev && p.path === planPath(prev) ? ' (this session\'s own, from before its /clear in this process: take it up)' : p.live ? ' (its session acted within the hour and may still hold it: ask before moving it)' : ''}`);
  // reports from projects (reports.mjs, §D 8): in the toolkit, the open ones, this session's first; in a project, what waits on it, and the readings a land moved there on purpose
  let reports = [];
  try {
    const { startLines } = await import('./reports.mjs');
    const { sessionName } = await import('../shared/lock.mjs');
    reports = startLines(payload.cwd || process.cwd(), TOOLKIT, { session: payload.session_id, nameOf: sessionName });
  } catch (e) { reports = [`The reports did not load (${e.message}): bin/report list shows them.`]; }
  const planNote = plans.length ? `\nPlans still open (no "Status: done"): read each; take one up by moving it to this session's plan (mv <it> ${planPath(payload.session_id)}) and carrying on, revise it, or mark it "Status: done". One untouched for two weeks is not listed.\n${plans.join('\n')}` : '';
  // a start after a compaction (economy.mjs compactResume): the session carries on from the summary
  let resume = '';
  if (payload.source === 'compact') { try { resume = (await import('./economy.mjs')).compactResume({ plan: planPath(payload.session_id) }); } catch { /* the summary still names the step */ } }
  console.log(`${resume ? `${resume}\n` : ''}The toolkit's loop (toolkit-standard §D 13) is not optional. Before the work: read the standard that governs it and run the repo's check. Every project commit carries a "Toolkit:" trailer naming where its lesson went ("report <id>" for a gap filed with bin/report, which the toolkit fixes), or "none — <why>"; one that touches interface files also a "Knowledge:" trailer naming the knowledge pages it followed, or "none — <why>".${open ? `\nInherited, open now:\n${items}` : '\nNothing the closing pass can see is open.'}${planNote}${reports.length ? `\n${reports.join('\n')}` : ''}${hookGap ? `\n${hookGap}` : ''}`);
  process.exit(0);
}

/* Item by item, not the list as one hash: see stop-items.mjs. Handed over first, then the last message is read. */
async function handOver() {
  if (!open) return;
  const { unseen, ownFiles, turnWrote } = await import('./stop-items.mjs');
  if (!(await turnWrote(payload.transcript_path))) return;
  const seenFile = path.join(os.tmpdir(), `toolkit-stop-${payload.session_id || 'none'}`);
  const seenKeys = fs.existsSync(seenFile) ? fs.readFileSync(seenFile, 'utf8').split('\n').filter(Boolean) : [];
  const repoDirs = { toolkit: TOOLKIT };
  try {
    const contract = createRequire(import.meta.url)('../snapshot/projects.cjs');
    for (const r of contract.repos()) repoDirs[r.name] = r.dir;
  } catch { /* the toolkit alone */ }
  const fresh = unseen(items, seenKeys, await ownFiles(payload.transcript_path), repoDirs);
  if (!fresh.lines.length) return;
  fs.writeFileSync(seenFile, [...seenKeys, ...fresh.keys].join('\n'));
  try { fs.appendFileSync(pendingFile(), fresh.lines.join('\n') + '\n'); } catch (e) { console.error(`open items not handed over: ${e.message}`); }
}
if (mode === 'stop') {
  await handOver().catch((e) => console.error(`open items not handed over: ${e.message}`));
  await saveStop();
  await looseEnds(await progressStop());
  process.exit(0);
}
