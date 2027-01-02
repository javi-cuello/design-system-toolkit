import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
// the hooks' shared-state sync (state.mjs) never runs from a test: it would reach this machine's repo
process.env.TOOLKIT_STATE_SYNC = 'off';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TOOLKIT = path.resolve(HERE, '../..');
process.env.TOOLKIT_STATE_DIR = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-deadline-state-'))); // never the real plans
process.on('exit', () => fs.rmSync(process.env.TOOLKIT_STATE_DIR, { recursive: true, force: true }));

/* The agent deadline (deadline.mjs, toolkit-standard §D 28): a subagent past its plan's `agent:` minutes starts no new work. */
const deadlineCase = (minutesAgo, { plan, agent = true, tool = 'Bash', input = { command: 'npm test' }, gates = '', rows, id = 'a1', waits, unreadable, session } = {}) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'test-deadline-'));
  const session_id = session || `test-${process.pid}-${Date.now()}-deadline-${Math.random().toString(36).slice(2)}`;
  const agent_transcript_path = path.join(dir, 'agent-a1.jsonl');
  const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
  fs.writeFileSync(agent_transcript_path, (rows ? rows(ago) : [{ type: 'user', timestamp: ago(minutesAgo) }]).map((r) => JSON.stringify(r) + '\n').join(''));
  if (unreadable) { fs.rmSync(agent_transcript_path); fs.mkdirSync(agent_transcript_path); }
  if (plan) fs.writeFileSync(path.join(process.env.TOOLKIT_STATE_DIR, `toolkit-plan-${session_id}.md`), plan);
  // the lock's record of waits (tools/shared/lock.mjs lockWaits), in a lock folder of the case's own
  const lockDir = path.join(dir, 'lock'); fs.mkdirSync(lockDir);
  if (waits) for (const w of waits(ago, session_id)) w.live ? fs.writeFileSync(path.join(lockDir, `want-${w.pid}.json`), JSON.stringify(w))
    : fs.appendFileSync(path.join(lockDir, 'toolkit-waits.jsonl'), JSON.stringify(w) + '\n');
  const pl = { session_id, cwd: TOOLKIT, transcript_path: path.join(dir, 'main.jsonl'), tool_name: tool, tool_input: input, ...(agent && { agent_id: id, agent_transcript_path }) };
  const r = spawnSync('node', [path.join(HERE, 'hooks.mjs'), 'edit'], { input: JSON.stringify(pl), encoding: 'utf8', env: { ...process.env, TZ: 'UTC', TOOLKIT_GATES: gates, TOOLKIT_RULES: 'off', TOOLKIT_LOCK_DIR: lockDir } });
  fs.rmSync(dir, { recursive: true, force: true });
  let out = {}; try { out = JSON.parse(r.stdout || '{}'); } catch { /* not JSON */ }
  return { out, deny: out.hookSpecificOutput?.permissionDecision === 'deny' ? out.hookSpecificOutput.permissionDecisionReason : '' };
};

test('deadline: a subagent past its 15 default minutes is refused new work, in one line naming the deadline', () => {
  const { deny, out } = deadlineCase(16);
  assert.match(deny, /^deadline passed at \d\d:\d\d: commit what is green and hand back$/);
  assert.equal(out.continue, undefined);
});

test('deadline: a subagent whose own transcript cannot be read is told its time is not judged, never left untimed unsaid (6ca5fe7a)', () => {
  for (const [tool, input] of [['Bash', { command: 'npm test' }], ['Read', { file_path: '/x' }]]) {
    const { deny, out } = deadlineCase(16, { tool, input, unreadable: true });
    assert.equal(deny, '');
    assert.match(out.hookSpecificOutput.additionalContext, /deadline could not be read, so its time is not judged: EISDIR/);
  }
});

test('deadline: time that is not judged is said once an agent, on its messages and its hand-back too (4d206ad0)', () => {
  const session = `test-${process.pid}-${Date.now()}-untimed`, said = (o) => /time is not judged/.test(o.out.hookSpecificOutput?.additionalContext || '');
  const call = (id, tool) => said(deadlineCase(16, { session, id, tool, input: { message: 'x' }, unreadable: true }));
  assert.deepEqual([call('u1', 'SendMessage'), call('u1', 'Read'), call('u1', 'SubagentHandback'), call('u2', 'SubagentHandback')], [true, false, false, true]);
});

test('deadline: who briefs an agent is told its minutes once, and again when the plan changes them (6489d48e)', () => {
  const session = `test-${process.pid}-${Date.now()}-brief`, brief = { tool: 'Agent', agent: false, session, input: { description: 'count the files', prompt: 'Count them.', model: 'opus', subagent_type: 'Explore' } };
  const told = (over) => { const { out, deny } = deadlineCase(0, { ...brief, ...over }); assert.equal(deny, ''); return /refused new work (\d+) minutes after/.exec(out.hookSpecificOutput?.additionalContext || '')?.[1]; };
  assert.equal(told(), '15', 'an Agent call is told the minutes the agent gets');
  assert.equal(told(), undefined, 'and not at the next one');
  assert.equal(told({ plan: '# Plan\n\n## Budget\nagent: 40\n' }), '40', 'the plan changes them, so they are told again');
  assert.equal(told({ plan: '# Plan\n\n## Budget\nagent: 15\n' }), '15', 'and told when they are changed back');
  assert.equal(told({ tool: 'Bash', input: { command: 'ls' }, session: `${session}-other` }), undefined, 'a call that sends no agent is told nothing');
});

test('deadline: an agent is told its time at its first call, once, and again when a new message restarts it (a17691cc)', () => {
  const session = `test-${process.pid}-${Date.now()}-told`, at = Date.now(), clock = (m) => new Date(at + m * 60_000).toISOString().slice(11, 16);
  const from = (...starts) => () => starts.map((m) => ({ type: 'user', timestamp: new Date(at - m * 60_000).toISOString(), message: { content: 'a brief' } }));
  const call = (over) => { const { out, deny } = deadlineCase(0, { session, id: 't1', rows: from(4), ...over }); assert.equal(deny, ''); return /Your time ends at (\d\d:\d\d), (\d+) minutes/.exec(out.hookSpecificOutput?.additionalContext || '')?.slice(1).join(' ') ?? ''; };
  const read = { tool: 'Read', input: { file_path: '/x' } };
  assert.equal(call(read), `${clock(11)} 15`, 'its first call, a read');
  assert.equal(call(), '', 'its second says nothing');
  assert.equal(call({ rows: from(4, 1) }), `${clock(14)} 15`, 'a new message: the new time');
  assert.equal(call({ rows: from(4, 1), ...read }), '');
  assert.equal(call({ id: 't2', plan: '# P\n- agent: 30\n' }), `${clock(26)} 30`, "another agent, a shell call, the plan's minutes");
  assert.equal(call({ id: 't2', plan: '# P\n- agent: 20\n' }), `${clock(16)} 20`, 'the minutes changed under it: the new time');
  assert.equal(call({ id: 't2' }), '', 'once');
  assert.equal(call({ id: 't2', plan: '# P\n- agent: 30\n' }), `${clock(26)} 30`, 'and changed back');
  assert.equal(call({ id: 't2', plan: '# P\n- agent: 20\n' }), `${clock(16)} 20`);
  assert.equal(call({ id: 't3', tool: 'SendMessage', input: { message: 'x' } }), `${clock(16)} 20`, 'a message it sends carries it too');
  assert.equal(call({ id: 't5', tool: 'SubagentHandback', input: { message: 'done' } }), '', 'not where it hands back');
  assert.equal(call({ id: 't6', rows: from(21), plan: '# P\n- agent: 20\n', ...read }), '', 'nor once it has passed, in the grace');
  assert.equal(call({ id: 't7', agent: false }), '', 'nor to the main session');
});

test('deadline: Read, git commit, status, diff, log and the hand-back still go through past it', () => {
  for (const [tool, input] of [['Read', { file_path: '/x' }], ['Bash', { command: 'git commit -F msg.txt -- a.mjs' }], ['Bash', { command: 'cd /x && git status --short' }], ['Bash', { command: 'git diff HEAD~1' }], ['Bash', { command: 'git log --oneline -3' }], ['SubagentHandback', { message: 'done' }]])
    assert.doesNotMatch(deadlineCase(16, { tool, input }).deny, /deadline passed/, `${tool} ${JSON.stringify(input)}`);
  for (const command of ['git push', 'git status; npm test', 'git log > out.txt', 'git commit -m "$(rm -rf x)"'])
    assert.match(deadlineCase(16, { input: { command } }).deny, /deadline passed/, command);
  assert.match(deadlineCase(16, { tool: 'Edit', input: { file_path: '/x' } }).deny, /deadline passed/);
});

test("deadline: the plan's agent: line sets the minutes; before the deadline a long or background call is allowed", () => {
  assert.equal(deadlineCase(16, { plan: '# P\n## Aim\n- agent: 30\n' }).deny, '');
  assert.match(deadlineCase(31, { plan: '# P\n## Aim\n- agent: 30\n' }).deny, /deadline passed/);
  assert.equal(deadlineCase(14, { input: { command: 'npm test', timeout: 600000, run_in_background: true } }).deny, '');
});

test('deadline: five minutes past it the subagent is stopped, continue:false with a deny; the hand-back is still let through', () => {
  const { out, deny } = deadlineCase(21, { tool: 'Read', input: { file_path: '/x' } });
  assert.equal(out.continue, false);
  assert.match(out.stopReason, /deadline passed at \d\d:\d\d: .*grace spent, stopped/);
  assert.match(deny, /deadline passed/);
  assert.doesNotMatch(deadlineCase(21, { tool: 'SubagentHandback', input: { message: 'done' } }).deny, /deadline/);
});

test('deadline: a denied agent records one agent/deadline event by its id, however many calls are denied; an allowed call none', () => {
  const file = path.join(process.env.TOOLKIT_STATE_DIR, 'toolkit-events.jsonl');
  const mine = (id) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '').split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((e) => e.agent === id);
  deadlineCase(14, { id: 'ev-ok' });
  assert.deepEqual(mine('ev-ok'), [], 'before the deadline');
  deadlineCase(16, { id: 'ev-late' }); deadlineCase(17, { id: 'ev-late', tool: 'Edit', input: { file_path: '/x' } });
  const evs = mine('ev-late');
  assert.equal(evs.length, 1, 'once per agent');
  assert.equal(evs[0].kind, 'agent'); assert.equal(evs[0].outcome, 'deadline');
  assert.match(evs[0].why, /^deadline passed at/);
  assert.match(evs[0].session, /-deadline-/, 'the payload\'s session');
});

test('deadline: a main-session call (no agent_id) is never judged', () => {
  const { out } = deadlineCase(60, { agent: false });
  assert.equal(out.continue, undefined);
  assert.equal(deadlineCase(60).out.continue, false, 'the same call from a subagent is stopped');
  assert.doesNotMatch(JSON.stringify(out), /deadline passed/);
});

test('deadline: an agent resumed with SendMessage is timed from its latest prompt, not its first entry', () => {
  const resumed = (ago) => [
    { type: 'user', timestamp: ago(60), message: { content: 'the brief' } },
    { type: 'assistant', timestamp: ago(50), message: { content: [{ type: 'tool_use', id: 't1', name: 'Bash' }] } },
    { type: 'user', timestamp: ago(50), message: { content: [{ type: 'tool_result', tool_use_id: 't1' }] } },
    { type: 'user', timestamp: ago(2), message: { content: 'the follow-up sent with SendMessage' } },
    { type: 'user', timestamp: ago(1), message: { content: [{ type: 'tool_result', tool_use_id: 't2' }] } }];
  assert.equal(deadlineCase(0, { rows: resumed }).deny, '', 'two minutes after the resume');
  // a compaction summary, a meta row and an interrupt marker are the same run, never a resume
  const continued = (ago) => [{ type: 'user', timestamp: ago(20), message: { content: 'the brief' } },
    { type: 'user', timestamp: ago(3), isCompactSummary: true, isVisibleInTranscriptOnly: true, message: { content: 'This session is being continued' } },
    { type: 'user', timestamp: ago(3), isMeta: true, message: { content: '<system-reminder>' } },
    { type: 'user', timestamp: ago(2), rowSource: 'harness', message: { content: [{ type: 'text', text: '[Request interrupted by user for tool use]' }] } }];
  assert.match(deadlineCase(0, { rows: continued }).deny, /deadline passed/);
});

test('deadline: a new round sent with SendMessage to an agent still running restarts its clock at that message', () => {
  // the row's shape as a real agent transcript recorded it (2026-12-19): a meta user row from the coordinator
  const round = (ago) => [{ type: 'user', timestamp: ago(18), message: { role: 'user', content: 'the brief' } },
    { type: 'assistant', timestamp: ago(17), message: { content: [{ type: 'tool_use', id: 't1', name: 'Bash' }] } },
    { parentUuid: 'p1', isSidechain: true, agentId: 'a1', type: 'user', message: { role: 'user', content: 'The coordinator sent a message while you were working:\nround 2' },
      isMeta: true, uuid: 'u2', timestamp: ago(2), origin: { kind: 'coordinator' }, userType: 'external', entrypoint: 'cli' }];
  assert.equal(deadlineCase(0, { rows: round }).deny, '', 'two minutes into round 2');
  // delivered between two of its calls, it is an attachment row, no user row (agent transcripts of 2026-12-21, report a17691cc)
  const queued = (origin) => (ago) => [round(ago)[0], { parentUuid: 'p1', isSidechain: true, agentId: 'a1', type: 'attachment', uuid: 'u3', timestamp: ago(2),
    attachment: { type: 'queued_command', prompt: 'report by 22:20', origin, isMeta: true }, userType: 'external', entrypoint: 'cli' }];
  assert.equal(deadlineCase(0, { rows: queued({ kind: 'coordinator' }) }).deny, '', 'two minutes after a message delivered mid-run');
  assert.match(deadlineCase(0, { rows: queued({ kind: 'task-notification' }) }).deny, /deadline passed/, 'a background job\'s notice restarts nothing');
});

test("deadline: time the agent's own calls spent waiting for the measuring lock does not count; the wall clock bounds the rest", async () => {
  const { callPrint } = await import('../shared/lock.mjs');
  const evalCmd = "node tools/eval.mjs --self 'Button'", ran = (ago) => [{ type: 'user', timestamp: ago(18), message: { content: 'the brief' } },
    { type: 'assistant', timestamp: ago(17), message: { content: [{ type: 'tool_use', id: 't1', name: 'Bash', input: { command: evalCmd } }] } },
    { type: 'user', timestamp: ago(1), message: { content: [{ type: 'tool_result', tool_use_id: 't1' }] } }];
  const wait = (from, to, over = {}) => (ago, session) => [{ session, call: callPrint(evalCmd), pid: 4242, at: Date.parse(ago(from)), end: Date.parse(ago(to)), ...over }];
  assert.equal(deadlineCase(0, { rows: ran, waits: wait(17, 5) }).deny, '', '18 minutes in, 12 of them waiting: 6 counted');
  assert.match(deadlineCase(0, { rows: ran, waits: wait(17, 16) }).deny, /deadline passed/, 'a one-minute wait moves it one minute');
  assert.match(deadlineCase(0, { rows: ran, waits: (ago, s) => wait(17, 5, { session: `${s}-other` })(ago, s) }).deny, /deadline passed/, "another session's wait");
  assert.match(deadlineCase(0, { rows: ran, waits: (ago, s) => wait(17, 5, { call: callPrint('npm test') })(ago, s) }).deny, /deadline passed/, "another call's wait");
  // a wait still running counts to now: a live want note with the call (the test's own pid: alive)
  assert.equal(deadlineCase(0, { rows: ran, waits: (ago, s) => [{ live: true, first: false, pid: process.pid, what: 'eval', session: s, call: callPrint(evalCmd), at: Date.parse(ago(10)) }] }).deny, '', 'a running wait');
  // a sibling agent or the main session shares the session id: its wait on the same command, outside this agent's own
  // call (tool_use to tool_result), counts nothing; a call still running (no result yet) spans to now
  const short = (ago) => [ran(ago)[0], ran(ago)[1], { type: 'user', timestamp: ago(16), message: { content: [{ type: 'tool_result', tool_use_id: 't1' }] } }];
  assert.match(deadlineCase(0, { rows: short, waits: wait(15, 3) }).deny, /deadline passed/, "a sibling's wait on the same command, after this agent's call ended");
  assert.equal(deadlineCase(0, { rows: (ago) => ran(ago).slice(0, 2), waits: wait(17, 5) }).deny, '', 'a call still running spans to now');
  // a background call: the agent works on while it queues, so its wait is no time lost
  const bg = (ago) => [ran(ago)[0], { type: 'assistant', timestamp: ago(17), message: { content: [{ type: 'tool_use', id: 't1', name: 'Bash', input: { command: evalCmd, run_in_background: true } }] } }, ran(ago)[2]];
  assert.match(deadlineCase(0, { rows: bg, waits: wait(17, 5) }).deny, /deadline passed/, 'a background call\'s wait');
});

test('deadline: git add, and a commit whose message holds a heredoc or a quoted >, still go through past it', () => {
  for (const command of ['git add tools/a.mjs', 'git add a.mjs && git commit -m "a > b" -- a.mjs', "git commit -m \"$(cat <<'EOF'\nfix: a > b; rm x\n\nRules: none\nEOF\n)\" -- a.mjs", "cd w && git commit -q -F - -- a.mjs <<'EOF'\nfix: a > b; rm x\nEOF"])
    assert.doesNotMatch(deadlineCase(16, { input: { command } }).deny, /deadline passed/, command);
  for (const command of ['git commit -m "`rm x`"', 'cat <<EOF > f\nx\nEOF', 'git add a && npm test', 'git commit -F msg <<EOF\nx\nEOF', 'git commit -F - <<EOF\nx\nEOF\nrm y'])
    assert.match(deadlineCase(16, { input: { command } }).deny, /deadline passed/, command);
});

test("deadline: the agent: line is read only from the plan's head, as minutes alone, never from # Log", () => {
  assert.match(deadlineCase(16, { plan: '# P\n## Aim\nx\n# Log\n- agent: 30\n' }).deny, /deadline passed/, 'a log line');
  assert.equal(deadlineCase(3, { plan: '# P\n## Aim\nx\n# Log\nagent: 2 reviewers\n' }).deny, '', 'not 2 minutes');
  assert.match(deadlineCase(3, { plan: '# P\n## Budget\nagent: 2 min\n# Log\n' }).deny, /deadline passed/);
  assert.equal(deadlineCase(3, { plan: '# P\n## Aim\nagent: 2 reviewers wanted\n' }).deny, '', 'words after it: not minutes');
});

test('deadline: TOOLKIT_GATES=off turns it off with the gates, one switch and no second', (t) => {
  assert.equal(deadlineCase(16, { gates: 'off' }).deny, '');
  process.env.TOOLKIT_DEADLINE = 'off'; t.after(() => { delete process.env.TOOLKIT_DEADLINE; });
  assert.match(deadlineCase(16).deny, /deadline passed/, 'a switch of its own turns nothing off');
});
