import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
// the hooks' shared-state sync (state.mjs) never runs from a test: it would reach this machine's repo
process.env.TOOLKIT_STATE_SYNC = 'off';
const HERE = path.dirname(fileURLToPath(import.meta.url)), TOOLKIT = path.resolve(HERE, '../..');
const DIR = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-ended-read-')));
process.env.TOOLKIT_STATE_DIR = DIR; // never the real plans
process.on('exit', () => fs.rmSync(DIR, { recursive: true, force: true }));

/* The records as the harness writes them. */
const out = (task) => `/private/tmp/tasks/${task}.output`;
const body = (task, { status = 'completed', summary = `Background command "Watch it" ${status} (exit code 0)`, file = true, more = '' } = {}) =>
  `<task-notification>\n<task-id>${task}</task-id>\n<tool-use-id>toolu_${task}</tool-use-id>\n${file ? `<output-file>${out(task)}</output-file>\n` : ''}<status>${status}</status>\n<summary>${summary}</summary>\n${more}</task-notification>`;
const user = (text) => ({ type: 'user', message: { role: 'user', content: text } });
const midTurn = (text) => ({ type: 'attachment', attachment: { type: 'queued_command', prompt: text } });
const call = (id, input) => ({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'tool_use', id, name: 'Bash', input }] } });
const result = (id, content, is_error = false) => ({ type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, content, is_error }] } });
let n = 0;
/* What the edit hook says of a call after these records: its refusal, or ''. Asked where the hook decides; the rest is asked of
   the rule itself, a hook's run costing a fifth of a second. */
const hooked = (rows, { tool = 'Bash', input = { command: 'git branch -D x' }, agent = false, gates = '' } = {}) => {
  const transcript = path.join(DIR, `t${n++}.jsonl`);
  if (rows) fs.writeFileSync(transcript, rows.map((r) => JSON.stringify(r) + '\n').join('')); else fs.mkdirSync(transcript); // (a folder: there, and unreadable)
  const payload = { session_id: `test-${process.pid}-${n}-ended`, cwd: TOOLKIT, transcript_path: transcript, tool_name: tool, tool_input: input, ...(agent && { agent_id: 'a1' }) };
  const r = spawnSync('node', [path.join(HERE, 'hooks.mjs'), 'edit'], { input: JSON.stringify(payload), encoding: 'utf8', env: { ...process.env, TOOLKIT_GATES: gates, TOOLKIT_RULES: 'off', TOOLKIT_EVAL_COPY: '' } });
  const said = JSON.parse(r.stdout || '{}').hookSpecificOutput || {};
  return said.permissionDecision === 'deny' ? said.permissionDecisionReason : rows ? '' : `said: ${said.additionalContext || ''}`;
};
const asked = async (rows, { input = { command: 'git branch -D x' } } = {}) => (await import('./ended-read.mjs')).endedUnread(rows.map((r) => JSON.stringify(r)).join('\n'), input);
const read = (task) => ({ command: `tail -3 ${out(task)}` });

test('a call after a background command ended is refused until one names its output', () => {
  const why = hooked([user(body('b1'))]);
  assert.match(why, /^A background command ended and its output is unread, and "completed" says only that it ended\. Read first, then make this call again: \/private\/tmp\/tasks\/b1\.output$/);
  assert.equal(hooked([user(body('b1'))], { tool: 'Read', input: { file_path: '/x/other.txt' } }) !== '', true); // a read of something else too
  assert.equal(hooked([user(body('b1'))], { tool: 'Read', input: { file_path: out('b1') } }), '');
  assert.equal(hooked([user(body('b1')), call('t1', read('b1')), result('t1', 'no end from the door in three hours')]), '');
});
test('one handed in mid-turn owes the same, and a failed one; one only queued does not', async () => {
  assert.notEqual(await asked([midTurn(body('b2'))]), '');
  assert.notEqual(await asked([user(body('b2', { status: 'failed' }))]), '');
  assert.equal(await asked([{ type: 'queue-operation', operation: 'enqueue', content: body('b2') }]), '');
});
test('a message to another session is a call too, and a transcript that cannot be read is said, never refused on', () => {
  assert.notEqual(hooked([user(body('b9'))], { tool: 'SendMessage', input: { to: 'x', message: 'it merged' } }), '');
  assert.match(hooked(null), /^said: [^]*Whether an ended background command is unread could not be told/);
});
test('of two, a call that reads either goes through, and the next owes the other', async () => {
  const two = [user(`${body('b3')}\n${body('b4')}`)];
  assert.match(await asked(two), /^2 background commands ended and their output is unread.*b3\.output , .*b4\.output$/);
  assert.equal(await asked(two, { input: read('b3') }), '');
  assert.match(await asked([...two, call('t1', read('b3')), result('t1', 'done')]), /b4\.output$/);
});
test('a read that was refused read nothing; one that ran and failed counts; one asked beside this call, its output unseen, does not', async () => {
  const failed = (said) => asked([user(body('b5')), call('t1', read('b5')), result('t1', said, true)]);
  for (const said of ['PreToolUse:Bash hook error: not judged', 'The user doesn\'t want to take this action right now.', 'Permission for this action was denied by the Claude Code auto mode classifier.', 'The server-side auto mode classifier gave no verdict for Bash']) assert.notEqual(await failed(said), '', said);
  assert.equal(await failed('Exit code 1\ntail: no such file'), '');
  assert.equal(await failed('File does not exist.'), '');
  assert.notEqual(await asked([user(body('b5')), call('t1', read('b5'))]), '');
});
test('output read to its end before the notice came is not owed again; read before its end, it is', async () => {
  const before = (said) => [call('t1', read('b6')), result('t1', said), user(body('b6'))];
  assert.equal(await asked(before('green\n\n[exited with code 0]')), '');
  assert.notEqual(await asked(before('still waiting')), '');
  // one end line of two files read together is the end of one of them
  assert.notEqual(await asked([call('t1', { command: `tail ${out('b6')} ${out('b8')}` }), result('t1', '[exited with code 0]\nstill waiting'), user(body('b8'))]), '');
});
test('an agent\'s report, a stopped task, a monitor\'s event and a subagent\'s call owe nothing, nor does any with the gates off', async () => {
  assert.equal(await asked([user(body('a1', { summary: 'Agent "Look" finished', more: '<result>the report</result>\n' }))]), '');
  assert.equal(await asked([user(body('b7', { status: 'stopped' }))]), '');
  assert.equal(await asked([user(body('b7', { file: false }))]), ''); // no output kept: nothing to read
  assert.equal(await asked([user(body('m1', { summary: 'Monitor event: "x"', file: false }))]), '');
  assert.equal(hooked([user(body('b7'))], { agent: true }), '');
  assert.equal(hooked([user(body('b7'))], { gates: 'off' }), '');
});
