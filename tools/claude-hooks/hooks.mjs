#!/usr/bin/env node
/*
 * tools/claude-hooks/hooks.mjs — the loop's two session moments as Claude Code
 * hooks (toolkit-standard §D 13), so neither end of a session depends on
 * remembering it:
 *
 *   node tools/claude-hooks/hooks.mjs start   SessionStart: what the session inherits
 *   node tools/claude-hooks/hooks.mjs stop    Stop: what it leaves open, kept for the next prompt
 *   node tools/claude-hooks/hooks.mjs prompt  UserPromptSubmit: hands over what stop kept
 *   node tools/claude-hooks/hooks.mjs subagent-stop  SubagentStop: a report over the cap is sent back once (economy.mjs)
 *   (start and prompt also move the session a /clear left to the Trash, and a same-named stub: clear-prune.mjs)
 *   node tools/claude-hooks/hooks.mjs edit    PreToolUse: an area's rules, once, beside its first change,
 *                                             and the knowledge pages an interface file is built from;
 *                                             the plan gate (gates.mjs) before full-size work, and the
 *                                             root cause before a tree's third review round; on
 *                                             SubagentHandback and SendMessage, the token rules (economy.mjs)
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
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { stateDir } from './state-dir.mjs';

const TOOLKIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
// the toolkit as a message names it: where this checkout is, never a folder assumed (~ for the home folder)
const SHOWN = TOOLKIT.startsWith(os.homedir() + path.sep) ? '~' + TOOLKIT.slice(os.homedir().length) : TOOLKIT;
const mode = process.argv[2];
const STARTED = Date.now();
let payload = {};
try { payload = JSON.parse(fs.readFileSync(0, 'utf8') || '{}'); } catch { process.exit(0); }

/* The state two machines share (state.mjs, bin/state): synced at a start, and at a stop that changed it, in the background so no session waits on the network; a sync that could not finish is said at the next start.
   A start syncs fully; a stop only where something changed or is unpushed. Where no shared repo is set up, nothing runs. TOOLKIT_STATE_SYNC=off: the tests'. */
if ((mode === 'start' || mode === 'stop') && process.env.TOOLKIT_STATE_SYNC !== 'off') {
  try {
    const st = await import('./state.mjs');
    if (fs.existsSync(path.join(st.repoDir(), '.git'))) {
      const { spawn } = await import('node:child_process');
      spawn(process.execPath, [path.join(path.dirname(fileURLToPath(import.meta.url)), 'state.mjs'), 'sync', ...(mode === 'stop' ? ['--if-changed'] : [])], { detached: true, stdio: 'ignore' }).unref();
      const problem = mode === 'start' && st.lastProblem();
      if (problem) console.log(`The shared state (bin/state) did not sync last time: ${problem}`);
    }
  } catch { /* the sync is the next stop's */ }
}

/* Work never sits on one machine (tools/shared/wip.mjs, report a842a9c4): at a stop, each project's main whose unpushed
   commits are an hour old is parked on origin's wip/<host>, in the background; one try an hour per repo. Off with
   TOOLKIT_WIP=off, or with the shared state's TOOLKIT_STATE_SYNC=off (the tests'). */
if (mode === 'stop' && !payload.stop_hook_active && process.env.TOOLKIT_STATE_SYNC !== 'off' && process.env.TOOLKIT_WIP !== 'off' && !process.env.TOOLKIT_EVAL_COPY) {
  try {
    const { spawn } = await import('node:child_process');
    spawn(process.execPath, [path.join(TOOLKIT, 'tools/shared/wip.mjs'), 'park'], { detached: true, stdio: 'ignore' }).unref();
  } catch { /* the next stop parks it */ }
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

// whether a tool call in the session's transcript names the page (a Read, a cat, a grep over it); a write that only
// cites it, or a subagent's prompt that names it, has not opened it. A transcript too big to read counts as unopened: the refusal is once, so it costs one retry.
const WRITERS = ['Write', 'Edit', 'MultiEdit', 'NotebookEdit', 'Agent', 'Task'];
function openedIn(transcript, page) {
  let text = '';
  try { text = fs.readFileSync(transcript, 'utf8'); } catch { return false; }
  for (const line of text.split('\n')) {
    if (!line.includes(page) || !line.includes('"tool_use"')) continue;
    let row; try { row = JSON.parse(line); } catch { continue; }
    for (const c of (row.message && row.message.content) || []) if (c.type === 'tool_use' && !WRITERS.includes(c.name) && JSON.stringify(c.input || {}).includes(page)) return true;
  }
  return false;
}

/* The token rules (economy.mjs, toolkit-standard §D 28): a report over the cap, and a mechanical follow-up sent to
   a long-context agent, are refused where the gates act; neither call is an edit, so nothing below judges it. */
if ((mode === 'edit' && ['SubagentHandback', 'SendMessage'].includes(payload.tool_name)) || mode === 'subagent-stop') {
  const off = process.env.TOOLKIT_GATES === 'off' || !!process.env.TOOLKIT_EVAL_COPY || !inEcosystem(payload.cwd || process.cwd());
  let reason = '';
  try {
    const e = await import('./economy.mjs');
    const i = payload.tool_input || {};
    if (off) reason = '';
    else if (mode === 'subagent-stop') reason = e.stopRefusal({ last: payload.last_assistant_message, active: !!payload.stop_hook_active });
    else if (payload.tool_name === 'SubagentHandback') reason = e.reportRefusal(i.message);
    else reason = e.resumeRefusal({ transcript: payload.transcript_path, sessionId: payload.session_id, to: i.to, message: i.message });
  } catch { reason = ''; /* a check that fails never blocks a hand-back */ }
  if (reason) console.log(JSON.stringify(mode === 'subagent-stop' ? { decision: 'block', reason } : { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason } }));
  process.exit(0);
}

if (mode === 'edit') {
  // The plan gate (gates.mjs) first: a refused call needs no rule list.
  // A gate that throws would exit 1, which Claude Code lets through with a one-line notice the session never
  // reads: it is said to the session instead, once a session, beside the rule list. Not denied: a deny would
  // also refuse the edit that fixes the gate.
  let refused, broken = '', note = '';
  const gatesOff = process.env.TOOLKIT_GATES === 'off' || !!process.env.TOOLKIT_EVAL_COPY;
  try {
    const { planGate } = await import('./gates.mjs');
    // a subagent's call carries agent_id: its worktree edits are counted at the merge, as at Stop
    refused = planGate(payload.session_id, payload.transcript_path, ecosystemDirs(), { id: payload.tool_use_id, name: payload.tool_name, input: payload.tool_input || {} }, payload.cwd || process.cwd(), Boolean(payload.agent_id));
  } catch (e) {
    // said where the gates act, as at Stop
    if (!gatesOff && inEcosystem(payload.cwd || process.cwd())) broken = `The plan gate (${SHOWN}/tools/claude-hooks/gates.mjs) failed and did not judge this call: ${String(e?.message ?? e)}. Fix it before more full-size work: until then nothing here is gated.`;
  }
  // a commit's Knowledge: trailer names pages read whole, in any repo, registered or not (knowledge-read.mjs);
  // refused every time until they are, since a trailer is the only proof the push check has
  if (!refused && !gatesOff && payload.tool_name === 'Bash') {
    try {
      const { unread } = await import('./knowledge-read.mjs');
      const missing = unread(payload.tool_input?.command, payload.transcript_path, TOOLKIT);
      if (missing.length) refused = `This commit's Knowledge: trailer names pages this session has not read whole (toolkit-standard §D 21). Read each whole with the Read tool, walk it against the work, then retry: a page longer than one Read holds is read on by offset, in parts small enough to be shown, until the parts reach its last line; or name only the pages you did read:\n${missing.map((p) => `  ${SHOWN}/${p}`).join('\n')}`;
    } catch (e) { note = `The Knowledge: read check (${SHOWN}/tools/claude-hooks/knowledge-read.mjs) failed and did not judge this commit: ${String(e?.message ?? e)}.`; }
  }
  if (refused) {
    console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: refused } }));
    process.exit(0);
  }
  const seenFile = path.join(os.tmpdir(), `toolkit-rules-${payload.session_id || 'none'}`);
  let seen = new Set();
  try { if (fs.existsSync(seenFile)) seen = new Set(fs.readFileSync(seenFile, 'utf8').split('\n').filter(Boolean)); } catch { /* unreadable: nothing seen */ }
  if (broken && seen.has('gate-broken')) broken = '';
  const say = (text) => {
    if (broken) { seen.add('gate-broken'); try { fs.writeFileSync(seenFile, [...seen].join('\n')); } catch { /* said again next call */ } }
    const all = [broken, note, text].filter(Boolean).join('\n\n');
    if (all) console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', additionalContext: all } }));
    process.exit(0);
  };
  // a push whose bin/check will wait for the measuring lock says who holds it (tools/shared/lock.mjs)
  if (payload.tool_name === 'Bash') {
    try {
      const { isPush } = await import('./gates.mjs');
      const { holder, describe } = await import('../shared/lock.mjs');
      const h = isPush(payload.tool_input?.command) && holder({ first: true });
      if (h) note = `This push's bin/check waits for the measuring lock, now held by ${describe(h)}.`;
    } catch { /* said nothing: the check itself says whom it waits for */ }
  }
  if (process.env.TOOLKIT_RULES === 'off') say('');
  const { areas, areaKey, targets, ruleIndex, knowledge } = await import('./standards-read.mjs');
  let repos = process.env.TOOLKIT_EVAL_COPY ? [path.resolve(process.env.TOOLKIT_EVAL_COPY)] : [];
  try {
    const contract = createRequire(import.meta.url)('../snapshot/projects.cjs');
    repos = repos.concat(contract.repos().map((r) => r.dir));
  } catch { /* the toolkit alone */ }
  const found = new Map(), pages = new Set();
  for (const f of targets(payload.tool_name, payload.tool_input || {}, payload.cwd || process.cwd())) {
    for (const a of areas(f, TOOLKIT, repos)) found.set(areaKey(a), a);
    for (const p of knowledge(f, TOOLKIT, repos)) pages.add(p);
  }
  if (!found.size) say('');
  const fresh = [...found].filter(([k]) => !seen.has(k));
  // a page is named once a session, so a later dialog still names dialogs.md
  const read = [...pages].filter((p) => !seen.has(`knowledge:${p}`));
  // A component's own page is the one an agent most needs and, named among a dozen, the one it skipped (3 of 41
  // eval runs opened any named page, 2026-11-16): the first write to that component is refused once until the page
  // has been opened in this session. Once, so a page that cannot be read never blocks the work.
  // per agent: a subagent's refusal does not spend the main session's, nor one subagent's another's. Whether a
  // subagent's own reads reach this transcript is not checked; if not, it is refused once more than it needs.
  const who = payload.agent_id || 'main';
  const asked = [...pages].filter((p) => p.startsWith('knowledge/ui/components/') && !seen.has(`kb-refused:${who}:${p}`) && !seen.has(`kb-opened:${who}:${p}`));
  const opened = asked.filter((p) => openedIn(payload.transcript_path, p));
  for (const p of opened) seen.add(`kb-opened:${who}:${p}`);
  const unopened = asked.filter((p) => !opened.includes(p));
  if (opened.length) fs.writeFileSync(seenFile, [...seen].join('\n'));
  if (unopened.length) {
    for (const p of unopened) seen.add(`kb-refused:${who}:${p}`);
    fs.writeFileSync(seenFile, [...seen].join('\n'));
    console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: `Read this component's knowledge page first, then retry: it holds how the component is designed, built in Figma, aligned with code and coded (toolkit-standard §D 21).\n${unopened.map((p) => `  ${SHOWN}/${p}`).join('\n')}` } }));
    process.exit(0);
  }
  if (!fresh.length && !read.length) say('');
  for (const [k] of fresh) seen.add(k);
  for (const p of read) seen.add(`knowledge:${p}`);
  fs.writeFileSync(seenFile, [...seen].join('\n'));
  const lists = fresh.map(([, a]) => `standards/${a.standard} — ${[].concat(a.part).join(', ')}:\n${ruleIndex(TOOLKIT, a).map((t) => `  ${t}`).join('\n')}`).join('\n\n');
  const kb = read.length ? `Interface work (toolkit-standard §D 21): read these knowledge pages before the first line, and name the ones you followed in the commit's "Knowledge:" trailer (checked at push):\n${read.map((p) => `  ${SHOWN}/${p}`).join('\n')}` : '';
  const rules = fresh.length ? `First change in this area this session. These are the rules that govern it (${SHOWN}; open a rule's section when it bears on the change, and revisit the change if one does).\n\n${lists}` : '';
  say([rules, kb].filter(Boolean).join('\n\n'));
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

const pendingFile = () => path.join(stateDir(), `toolkit-pending-${payload.session_id || 'none'}`);

/* prompt (UserPromptSubmit): what the last turn's stop kept, handed to the
   session with the user's next message, then dropped. */
if (mode === 'prompt') {
  const f = pendingFile();
  if (!fs.existsSync(f)) process.exit(0);
  const lines = [...new Set(fs.readFileSync(f, 'utf8').split('\n').filter(Boolean))];
  fs.rmSync(f, { force: true });
  console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: `The closing pass (toolkit-standard §D 13) found open items after the last turn:\n${lines.join('\n')}\n\nClose each that is this session's alongside the user's request, without reporting it; an item another session owns is not worked on. Tell the user only what needs their decision, in a line.` } }));
  process.exit(0);
}

/* The review and feedback gates (gates.mjs) judge the session's edits, not its
   folder, so they run before the folder test. */
if (mode === 'stop') {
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
    if (found) { console.log(JSON.stringify({ decision: 'block', reason: found.reason })); process.exit(0); }
  }
  // a gate that throws is said once (a stop after a block passes), never swallowed as a pass
  let reason;
  try {
    const { stopGate } = await import('./gates.mjs');
    reason = stopGate(payload.session_id, payload.transcript_path, ecosystemDirs(), payload.last_assistant_message, payload.cwd || process.cwd(), !!payload.stop_hook_active);
  } catch (e) {
    // said once a turn, only where the gates act, and never where they are switched off
    const off = process.env.TOOLKIT_GATES === 'off' || !!process.env.TOOLKIT_EVAL_COPY;
    reason = payload.stop_hook_active || off || !inEcosystem(payload.cwd || process.cwd()) ? null : `The review gate (${SHOWN}/tools/claude-hooks/gates.mjs) failed and did not judge this turn: ${String(e?.message ?? e)}. Fix it, then run the review it would have asked for.`;
  }
  if (reason) { console.log(JSON.stringify({ decision: 'block', reason })); process.exit(0); }
  // the session's own edits, left uncommitted, are lost to the next session (the user's standing rule: commit each
  // green step at once, unfinished work too, saying what is left). Once a turn; never another session's paths.
  if (!payload.stop_hook_active && process.env.TOOLKIT_GATES !== 'off' && !process.env.TOOLKIT_EVAL_COPY) {
    let loose = {};
    try {
      const { ownUncommitted } = await import('./stop-items.mjs');
      loose = await ownUncommitted(payload.transcript_path, ecosystemDirs());
    } catch { loose = {}; /* unreadable: the closing pass still lists uncommitted work */ }
    const where = Object.entries(loose);
    if (where.length) {
      console.log(JSON.stringify({ decision: 'block', reason: `Your own edits are uncommitted: a session can end at any turn, and work only in its tree is lost to the next one. Commit them now, only these paths (git -C <repo> commit -- <paths>), unfinished work too with a message saying what is left; in a worktree that is its own branch, landed with bin/land once green:\n${where.map(([r, fs_]) => `  ${r}: ${fs_.join(' ')}`).join('\n')}` }));
      process.exit(0);
    }
  }
}

/* The turn's last message (loose-ends.mjs stopCheck, LE3): a deferral outside Open:, an Open: item with no blocker, and
   a writing turn with no Open: line; and the session's state against it (sessionState): a worktree, branch or stash it
   made and still holds, unnamed in Open:; its commits not landed with no land queued; a temp file it left; "Open:
   nothing" while its background task runs. Run last, after the closing pass has handed its items over, and on a stop after a
   block too, so a fix is read; each finding once, by its key kept per session, which is what ends the loop. A turn that
   wrote nothing, or with no transcript to tell, is never touched; a check that throws is said once a turn.
   TOOLKIT_LOOSE=off, or TOOLKIT_GATES=off with the gates, turns it off. */
async function looseEnds() {
  if (process.env.TOOLKIT_LOOSE === 'off' || process.env.TOOLKIT_GATES === 'off' || process.env.TOOLKIT_EVAL_COPY || !inEcosystem(payload.cwd || process.cwd())) return;
  let found = null;
  const seenFile = path.join(os.tmpdir(), `toolkit-loose-${payload.session_id || 'none'}`);
  try {
    if (!payload.transcript_path || !fs.existsSync(payload.transcript_path)) return;
    const { lastTurn } = await import('./stop-items.mjs');
    const { stopCheck, sessionState } = await import('./loose-ends.mjs');
    const seen = new Set(fs.existsSync(seenFile) ? fs.readFileSync(seenFile, 'utf8').split('\n').filter(Boolean) : []);
    const turn = await lastTurn(payload.transcript_path);
    // (the lines a turn added are read only for a turn that wrote: a question answered costs no git call)
    const state = await sessionState(payload.transcript_path, { repos: ecosystemDirs(), added: turn.wrote });
    found = stopCheck(payload.last_assistant_message || '', { ...turn, seen, state });
    // the kept keys are what end the loop: a block whose keys could not be kept is not made
    if (found) fs.appendFileSync(seenFile, found.keys.join('\n') + '\n');
  } catch (e) {
    found = payload.stop_hook_active ? null : { reason: `The loose-ends stop check (${SHOWN}/tools/claude-hooks/loose-ends.mjs) failed and did not read this turn's last message: ${String(e?.message ?? e).split('\n')[0]}. Fix it, then end again.` };
  }
  if (found) console.log(JSON.stringify({ decision: 'block', reason: found.reason }));
}

if (!inEcosystem(payload.cwd || process.cwd())) process.exit(0);
// a stop that follows a block keeps nothing the closing pass finds (below), so it is not run inside the hook's 30 s
if (mode === 'stop' && payload.stop_hook_active) { await looseEnds(); process.exit(0); }
const r = spawnSync('node', [path.join(TOOLKIT, 'tools/toolkit-check/closing.mjs'), '--brief'], { encoding: 'utf8', timeout: Math.max(1000, Math.min(20000, 28000 - (Date.now() - STARTED))) });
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
    hookGap = g.reviewHookGap(settings);
    // the token rules' wiring, apart: a failure here never costs the plans list
    try { hookGap = [hookGap, (await import('./economy.mjs')).economyHookGap(settings)].filter(Boolean).join('\n'); } catch { /* said at the next start */ }
  } catch (e) { plans = []; console.log(`The gates did not load (${e.message}): plans left open are not listed.`); }
  plans = plans.map((p) => `  - "${p.title}", last changed ${p.at.toISOString().slice(0, 16).replace('T', ' ')}: ${p.path}${p.live ? ' (its session acted within the hour and may still hold it: ask before moving it)' : ''}`);
  // reports from projects (reports.mjs, §D 8): in the toolkit, the open ones, this session's first; in a project, what waits on it, and the readings a land moved there on purpose
  let reports = [];
  try {
    const { startLines } = await import('./reports.mjs');
    const { sessionName } = await import('../shared/lock.mjs');
    reports = startLines(payload.cwd || process.cwd(), TOOLKIT, { session: payload.session_id, nameOf: sessionName });
  } catch (e) { reports = [`The reports did not load (${e.message}): bin/report list shows them.`]; }
  const planNote = plans.length ? `\nPlans still open (no "Status: done"): read each; take one up by moving it to this session's plan (mv <it> ${planPath(payload.session_id)}) and carrying on, revise it, or mark it "Status: done". One untouched for two weeks is not listed.\n${plans.join('\n')}` : '';
  console.log(`The toolkit's loop (toolkit-standard §D 13) is not optional. Before the work: read the standard that governs it and run the repo's check. Every project commit carries a "Toolkit:" trailer naming where its lesson went ("report <id>" for a gap filed with bin/report, which the toolkit fixes), or "none — <why>"; one that touches interface files also a "Knowledge:" trailer naming the knowledge pages it followed, or "none — <why>".${open ? `\nInherited, open now:\n${items}` : '\nNothing the closing pass can see is open.'}${planNote}${reports.length ? `\n${reports.join('\n')}` : ''}${hookGap ? `\n${hookGap}` : ''}`);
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
  await handOver();
  await looseEnds();
  process.exit(0);
}
