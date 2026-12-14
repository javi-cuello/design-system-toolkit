import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { reportLines, reportRefusal, agentContext, resumeRefusal, stopRefusal, economyHookGap, REPORT_LINES } from './economy.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TOOLKIT = path.resolve(HERE, '../..');
const run = (mode, payload, env = {}) => spawnSync('node', [path.join(HERE, 'hooks.mjs'), mode], { input: JSON.stringify(payload), encoding: 'utf8', env: { ...process.env, TOOLKIT_STATE_SYNC: 'off', TOOLKIT_GATES: '', TOOLKIT_EVAL_COPY: '', ...env } });
const lines = (n) => Array.from({ length: n }, (_, i) => `line ${i + 1}`).join('\n');

// a session folder with one agent whose last request carried `tokens`
function session(tokens) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'economy-'));
  fs.mkdirSync(path.join(d, 's1', 'subagents'), { recursive: true });
  const usage = { input_tokens: 2, cache_read_input_tokens: tokens - 1002, cache_creation_input_tokens: 1000 };
  fs.writeFileSync(path.join(d, 's1', 'subagents', 'agent-a1b2.jsonl'), [JSON.stringify({ type: 'assistant', message: { usage: { input_tokens: 5 } } }), JSON.stringify({ type: 'assistant', message: { usage } }), JSON.stringify({ type: 'user', message: { content: 'x' } })].join('\n') + '\n');
  return path.join(d, 's1.jsonl');
}

test('a report of 15 lines passes; 16 is refused, blank lines not counted, a long line counted by its rows', () => {
  assert.equal(reportRefusal(lines(REPORT_LINES)), '');
  assert.equal(reportRefusal(lines(10) + '\n\n\n\n\n\n\n' + lines(5)), '');
  assert.match(reportRefusal(lines(16)), /fills 16 lines; an agent's report is at most 15/);
  assert.equal(reportLines('x'.repeat(401)), 3);
  assert.match(reportRefusal(lines(13) + '\n' + 'y'.repeat(600)), /fills 16 lines/);
});

test('a hand-back over the cap is denied through the hook, so the agent hands back again', () => {
  const out = JSON.parse(run('edit', { session_id: 't', cwd: TOOLKIT, tool_name: 'SubagentHandback', tool_input: { message: lines(20) } }).stdout).hookSpecificOutput;
  assert.equal(out.permissionDecision, 'deny');
  assert.match(out.permissionDecisionReason, /at most 15/);
  assert.equal(run('edit', { session_id: 't', cwd: TOOLKIT, tool_name: 'SubagentHandback', tool_input: { message: lines(5) } }).stdout, '');
  assert.equal(run('edit', { session_id: 't', cwd: os.tmpdir(), tool_name: 'SubagentHandback', tool_input: { message: lines(20) } }).stdout, '', 'outside the ecosystem: nothing');
  assert.equal(run('edit', { session_id: 't', cwd: TOOLKIT, tool_name: 'SubagentHandback', tool_input: { message: lines(20) } }, { TOOLKIT_GATES: 'off' }).stdout, '', 'gates off: nothing');
});

test('an agent ending on text over the cap is kept running once, whatever its transcript names', () => {
  assert.match(stopRefusal({ last: lines(20), active: false }), /end again with only that/);
  assert.equal(stopRefusal({ last: lines(20), active: true }), '', 'a stop after a block passes');
  assert.equal(stopRefusal({ last: '', active: false }), '', 'a hand-back leaves no text to judge');
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'economy-stop-'));
  const tools = path.join(d, 'agent.jsonl');
  fs.writeFileSync(tools, '{"type":"api-request-shape","tools":[{"name":"SubagentHandback"}]}\n');
  const out = JSON.parse(run('subagent-stop', { session_id: 't', cwd: TOOLKIT, last_assistant_message: lines(20), agent_transcript_path: tools, stop_hook_active: false }).stdout);
  assert.equal(out.decision, 'block');
});

test("an agent's context is its last request's input, cache read and cache written", () => {
  const t = session(250000);
  assert.equal(agentContext(t, 's1', 'a1b2'), 250000);
  assert.equal(agentContext(t, 's1', 'nobody'), null);
  assert.equal(agentContext(t, 's1', '../x'), null, 'a name is never a path');
});

test('a mechanical follow-up to a long-context agent is refused; substantive work, or a short context, passes', () => {
  const long = session(250000), short = session(40000);
  const ask = (transcript, message, to = 'a1b2') => resumeRefusal({ transcript, sessionId: 's1', to, message });
  assert.match(ask(long, 'Rebase onto main and re-queue the land.'), /carries 250k tokens[\s\S]*fresh agent/);
  assert.match(ask(long, 'Run the suites again.'), /mechanical/);
  assert.match(ask(long, 'Read the land log and tell me why.'), /mechanical/);
  assert.equal(ask(long, 'The reviewer found a race in the lock: fix it.'), '');
  assert.equal(ask(long, 'The rebase dropped the lock fix; restore it.'), '', 'a rebase mentioned, not asked for');
  assert.equal(ask(long, 'Re-run the analysis with the new fixture.'), '');
  assert.match(ask(long, 'Re-run the tests.'), /mechanical/);
  assert.equal(ask(short, 'Rebase onto main.'), '');
  assert.equal(ask(long, 'Rebase onto main.', 'round-trip'), '', 'a peer session, not an agent: nothing read');
  const out = JSON.parse(run('edit', { session_id: 's1', transcript_path: long, cwd: TOOLKIT, tool_name: 'SendMessage', tool_input: { to: 'a1b2', message: 'rebase and re-queue' } }).stdout).hookSpecificOutput;
  assert.equal(out.permissionDecision, 'deny');
});

test('the start says when the token rules are not wired', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'economy-gap-'));
  const put = (name, matcher, stop = true) => { const f = path.join(d, name); fs.writeFileSync(f, JSON.stringify({ hooks: { PreToolUse: [{ matcher, hooks: [{ command: 'node hooks.mjs edit' }] }], ...(stop ? { SubagentStop: [{ hooks: [{ command: 'node hooks.mjs subagent-stop' }] }] } : {}) } })); return f; };
  assert.match(economyHookGap([put('a.json', 'Edit|Bash')]), /add SubagentHandback\|SendMessage/);
  assert.match(economyHookGap([put('b.json', 'Edit|SubagentHandback|SendMessage', false)]), /register hooks\.mjs subagent-stop/);
  assert.equal(economyHookGap([put('c.json', 'Edit|SubagentHandback|SendMessage')]), '');
  assert.equal(economyHookGap([path.join(d, 'none.json')]), '', 'no edit hook installed: nothing to say');
});
