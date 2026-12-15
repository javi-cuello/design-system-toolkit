#!/usr/bin/env node
// tools/claude-hooks/token-measure.mjs over fixture transcripts: the numbers toolkit-standard §D 28 "Tokens" is judged by.
// Run: node tools/claude-hooks/test-token-measure.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { collect, summarise, parseRange } from './token-measure.mjs';

const TOOL = path.join(path.dirname(fileURLToPath(import.meta.url)), 'token-measure.mjs');
const SECRET = 'transcript-text-never-printed';
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'token-measure-')));
const usage = (i, cc, cr, o) => ({ input_tokens: i, cache_creation_input_tokens: cc, cache_read_input_tokens: cr, output_tokens: o });
// one API reply is written as one row per content block, each carrying the same usage: counted once by message id
const reply = (id, at, u, extra = {}) => [
  JSON.stringify({ type: 'assistant', timestamp: at, ...extra, message: { id, role: 'assistant', content: [{ type: 'thinking', thinking: SECRET }], usage: u } }),
  JSON.stringify({ type: 'assistant', timestamp: at, ...extra, message: { id, role: 'assistant', content: [{ type: 'text', text: SECRET }], usage: u } }),
];
const prompt = (at, text, extra = {}) => JSON.stringify({ type: 'user', timestamp: at, ...extra, message: { role: 'user', content: text } });
const write = (file, lines) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, lines.flat().join('\n') + '\nnot json {\n'); };

try {
  const root = path.join(tmp, 'projects');
  const A = path.join(root, '-repo-a'), B = path.join(root, '-repo-b');
  const S1 = 'aaaaaaaa-1111-4111-8111-111111111111', S2 = 'bbbbbbbb-2222-4222-8222-222222222222', S3 = 'cccccccc-3333-4333-8333-333333333333';
  // before: S1 on 12-09, two main turns, one fresh subagent and one resumed by SendMessage
  write(path.join(A, `${S1}.jsonl`), [
    prompt('2026-12-09T12:00:00Z', SECRET),
    reply('m1', '2026-12-09T12:00:01Z', usage(10, 1000, 0, 100)),
    reply('m2', '2026-12-09T12:00:02Z', usage(10, 0, 1000, 100)),
  ]);
  write(path.join(A, S1, 'subagents', 'agent-x.jsonl'), [
    prompt('2026-12-09T12:01:00Z', SECRET, { isSidechain: true, rowSource: 'recorded' }),
    prompt('2026-12-09T12:01:00Z', '<system-reminder>x', { isSidechain: true, isMeta: true, rowSource: 'harness' }),
    JSON.stringify({ type: 'user', timestamp: '2026-12-09T12:01:00Z', message: { role: 'user', content: [{ type: 'tool_result', content: '' }, { type: 'text', text: '<fork-boilerplate>' }] } }),
    reply('x1', '2026-12-09T12:01:01Z', usage(0, 0, 900, 100), { isSidechain: true }),
  ]);
  write(path.join(A, S1, 'subagents', 'agent-y.jsonl'), [
    prompt('2026-12-09T12:02:00Z', SECRET, { isSidechain: true, rowSource: 'recorded' }),
    reply('y1', '2026-12-09T12:02:01Z', usage(0, 0, 1000, 0), { isSidechain: true }),
    prompt('2026-12-09T12:03:00Z', 'The coordinator sent a message while you were working:\nmore', { isSidechain: true, isMeta: true }),
    reply('y2', '2026-12-09T12:03:01Z', usage(0, 0, 2000, 0), { isSidechain: true }),
  ]);
  // after: S2 on 12-15, one main turn; outside both ranges: S3 on 12-01 in another project
  write(path.join(A, `${S2}.jsonl`), [reply('m3', '2026-12-15T12:00:00Z', usage(0, 0, 500, 50))]);
  write(path.join(B, `${S3}.jsonl`), [reply('m4', '2026-12-01T12:00:00Z', usage(5, 5, 5, 5))]);

  assert.deepEqual(parseRange('2026-12-08..2026-12-14'), { from: '2026-12-08', to: '2026-12-14' }, 'a closed range');
  assert.deepEqual(parseRange('2026-12-15'), { from: '2026-12-15', to: null }, 'one date runs open-ended');
  assert.throws(() => parseRange('12/15'), /date/, 'a malformed date is refused');

  const days = await collect({ root });
  const before = summarise(days, parseRange('2026-12-08..2026-12-14'));
  assert.equal(before.sessions, 1, 'S1 alone');
  assert.equal(before.subagents, 2);
  assert.equal(before.resumed, 1, 'y took a SendMessage; the fork boilerplate and the harness reminder are no user turns');
  assert.equal(before.mainTurns, 2, 'two replies, each written twice, are two turns');
  assert.equal(before.mainPerTurn, (1110 + 1110) / 2);
  assert.deepEqual([before.subMedian, before.subP90], [1000, 3000], 'x 1000 tokens, y 3000');
  assert.equal(before.output, 300);
  assert.equal(before.cacheRead, 1000 + 900 + 3000);
  assert.equal(before.inputAll, 10 + 1000 + 10 + 1000 + 900 + 3000);

  const after = summarise(days, parseRange('2026-12-15..2026-12-15'));
  assert.deepEqual([after.sessions, after.subagents, after.mainTurns, after.output], [1, 0, 1, 50]);
  assert.equal(summarise(await collect({ root, project: '-repo-b' }), parseRange('2026-12-01')).sessions, 1, '--project narrows to one folder');
  assert.equal(summarise(await collect({ root, project: '-repo-b' }), parseRange('2026-12-08')).sessions, 0);

  const out = execFileSync('node', [TOOL, '--before', '2026-12-08..2026-12-14', '--after', '2026-12-15..2026-12-15'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_TRANSCRIPTS: root } });
  assert.ok(!out.includes(SECRET), 'no transcript content is printed');
  assert.match(out, /sessions/);
  assert.match(out, /2026-12-09/, 'a row per day');
  assert.match(out, /main tokens \/ turn .*-50%/, 'main tokens a turn 1110 → 550 is -50%');
  for (const line of out.trimEnd().split('\n')) assert.ok(line.length <= 80, `under 80 columns: ${line}`);
  assert.throws(() => execFileSync('node', [TOOL, '--before', '2026-12-08'], { stdio: 'pipe', env: { ...process.env, TOOLKIT_TRANSCRIPTS: root } }), 'both ranges are required');
  console.log('test-token-measure: ok');
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
