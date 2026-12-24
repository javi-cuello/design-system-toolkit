#!/usr/bin/env node
// figma-feedback: which threads are open, on comments shaped as Figma's API returns them.
// Run: node --test skills/figma-prototype/tests/test-feedback.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { openThreads, kinds, send, reach } from '../scripts/figma-feedback.mjs';

const c = (id, message, at, more = {}) => ({ id, message, created_at: at, user: { handle: 'Javi' }, resolved_at: null, client_meta: { node_id: '74:62150', node_offset: { x: 1, y: 1 } }, ...more });

test('a person\'s comment on a layer is open, with the layer it is pinned to', () => {
  const t = openThreads([c('1', 'The dialog title should say New employee', '2026-11-11T10:00:00Z')]);
  assert.equal(t.length, 1);
  assert.equal(t[0].node, '74:62150');
  assert.deepEqual(t[0].offset, { x: 1, y: 1 });
  assert.equal(t[0].text, 'The dialog title should say New employee');
});

test('a thread whose last message is Claude\'s is handled; a person replying after it opens it again', () => {
  const root = c('1', 'Use a drawer here', '2026-11-11T10:00:00Z');
  const done = c('2', 'From Claude:\nRouted: a ruling in the project\'s decisions.md', '2026-11-11T11:00:00Z', { parent_id: '1', client_meta: null });
  assert.equal(openThreads([root, done]).length, 0);
  const again = c('3', 'Only for read-only records', '2026-11-11T12:00:00Z', { parent_id: '1', client_meta: null });
  const t = openThreads([again, root, done]);
  assert.equal(t.length, 1);
  assert.deepEqual(t[0].thread.map((m) => m.text.slice(0, 5)), ['From ', 'Only ']);
});

test('Claude\'s own question waits for the designer; their answer opens it; a resolved thread never is', () => {
  const ask = c('1', 'From the agent:\nSort in a toolbar menu\n- …', '2026-11-11T10:00:00Z');
  assert.equal(openThreads([ask]).length, 0);
  const answer = c('2', 'Keep the toolbar sort, headers are too small', '2026-11-11T11:00:00Z', { parent_id: '1', client_meta: null });
  assert.equal(openThreads([ask, answer]).length, 1);
  assert.equal(openThreads([{ ...ask, resolved_at: '2026-11-11T12:00:00Z' }, answer]).length, 0);
});

test('a comment pinned to the canvas has no layer', () => {
  const t = openThreads([c('1', 'General: too dense', '2026-11-11T10:00:00Z', { client_meta: { x: 10, y: 20 } })])[0];
  assert.equal(t.node, null);
  assert.equal(t.offset, null);
});

test('the agent\'s own account marks its messages without a prefix; another person\'s reply still opens the thread', () => {
  const root = c('1', 'remove button', '2026-11-11T10:00:00Z');
  const done = c('2', 'Routed: removed from the three screens', '2026-11-11T11:00:00Z', { parent_id: '1', client_meta: null, user: { id: 'agent-1', handle: 'AI agent' } });
  assert.equal(openThreads([root, done], 'agent-1').length, 0);
  assert.equal(openThreads([root, done]).length, 1);
  const again = c('3', 'Keep it on the dialog', '2026-11-11T12:00:00Z', { parent_id: '1', client_meta: null });
  assert.equal(openThreads([root, done, again], 'agent-1').length, 1);
});

test('kinds counts the log by area and by level, largest first, and lists every note by area', () => {
  const l = (text, area, routed, note) => ({ text, area, routed, note });
  const k = kinds([l('remove button', 'visual', 'frame', 'a header action nobody asked for'), l('New employee', 'content', 'frame', 'a title in the library\'s words, not the product\'s'), l('drop the badge', 'visual', 'ruling')]);
  assert.equal(k.total, 3);
  assert.deepEqual(k.area[0], ['visual', 2]);
  assert.deepEqual(k.routed[0], ['frame', 2]);
  assert.deepEqual(k.notes.visual, ['a header action nobody asked for', 'drop the badge']);
  assert.deepEqual(kinds([]).notes, {});
});

test('a call Figma rate-limits is sent again once after a Retry-After of a minute or less, said first; longer is said at once', async () => {
  const sent = [], naps = [], said = [];
  const f = async (url, init) => { sent.push([url, init.method, init.headers['X-Figma-Token']]); return sent.length === 1 ? { status: 429, headers: { get: (k) => (k === 'retry-after' ? '2' : null) } } : { status: 200, ok: true }; };
  const r = await send('files/K/comments', 'tok', { method: 'POST', body: '{}' }, { fetch: f, sleep: async (ms) => { naps.push(ms); }, say: (s) => said.push(s) });
  assert.equal(r.status, 200);
  // (the wait spread by up to 3 s past its Retry-After: figma-rest's limited, so runs refused together do not ask again together)
  assert.ok(naps.length === 1 && naps[0] >= 2500 && naps[0] < 5500, String(naps));
  assert.ok(said.length === 1 && /^figma-feedback: Figma rate-limited files\/K\/comments; waiting [3-6] s$/.test(said[0]), 'the wait said before it is taken: ' + said);
  assert.deepEqual(sent, [['https://api.figma.com/v1/files/K/comments', 'POST', 'tok'], ['https://api.figma.com/v1/files/K/comments', 'POST', 'tok']]);
  const quiet = { sleep: async () => {}, say: () => {} };
  await assert.rejects(send('files/K/comments', 'tok', {}, { fetch: async () => ({ status: 429, headers: { get: (k) => (k === 'retry-after' ? '61' : null) } }), ...quiet }), /429 reading files\/K\/comments: rate limited; Figma asks for 2 min/);
  let n = 0;
  await assert.rejects(send('me', 'tok', {}, { fetch: async () => { n++; return { status: 429, headers: { get: (k) => (k === 'retry-after' ? '1' : null) } }; }, ...quiet }), /still after 1 wait$/);
  assert.equal(n, 2, 'one retry');
});

test('soft: a refusal is null, read as a missing scope; a 429 is thrown, never read as one', async () => {
  const quiet = { sleep: async () => {}, say: () => {} };
  assert.equal(await reach('me', 'tok', {}, true, { fetch: async () => ({ status: 403, ok: false }), ...quiet }), null);
  assert.equal(await reach('me', 'tok', {}, true, { fetch: async () => { throw new Error('down'); }, ...quiet }), null);
  await assert.rejects(reach('me', 'tok', {}, true, { fetch: async () => ({ status: 429, headers: { get: () => null } }), ...quiet }), /429 reading me: rate limited/);
  assert.equal((await reach('me', 'tok', {}, false, { fetch: async () => ({ status: 403, ok: false }), ...quiet })).status, 403, 'not soft: the refusal returned for the caller to say');
});

test('a comment into a file a project registers is refused unless the person asked for it, before any key is read or call made', () => {
  const FEEDBACK = fileURLToPath(new URL('../scripts/figma-feedback.mjs', import.meta.url)), home = fs.mkdtempSync(path.join(os.tmpdir(), 'feedback-'));
  try {
    const at = path.join(home, 'Projects', 'good', 'figma-design-system');
    fs.mkdirSync(at, { recursive: true });
    fs.writeFileSync(path.join(at, 'design-system-context.md'), '# good\n\n```json snapshot-routing\n{ "files": { "library": [{ "key": "GOODLIBRARY", "roles": ["tokens", "components"] }], "screens": [{ "key": "GOODSCREENS" }] } }\n```\n');
    // (no key in this home, so a run that gets past the refusal stops at the missing token and posts nothing)
    const said = (r) => `${r.status} ${r.stderr}`;
    const run = (...args) => said(spawnSync(process.execPath, [FEEDBACK, ...args], { encoding: 'utf8', env: { PATH: process.env.PATH, HOME: home, TOOLKIT_PROJECTS_ROOT: path.join(home, 'Projects') } }));
    for (const key of ['GOODLIBRARY', 'GOODSCREENS']) for (const post of [['--on', '1:2'], ['--reply', '12']]) assert.match(run(key, ...post, 'a question'), new RegExp(`^2 figma-feedback: refused: ${key} is a file a project registers`));
    assert.match(run('GOODLIBRARY', '--on', '1:2', 'a question', '--asked', ' '), /refused: /, 'an empty word is no answer');
    for (const args of [['GOODSCREENS', '--on', '1:2', 'a question', '--asked', 'the person, on this run'], ['SCRATCHFILE', '--reply', '12', 'done'], ['GOODSCREENS']]) assert.match(run(...args), /^2 figma-feedback: no Figma token/, args.join(' '));
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
});

test('a key no header can carry is none: said, never sent, and its text shown nowhere', () => {
  const FEEDBACK = fileURLToPath(new URL('../scripts/figma-feedback.mjs', import.meta.url)), home = fs.mkdtempSync(path.join(os.tmpdir(), 'feedback-key-'));
  try {
    fs.mkdirSync(path.join(home, '.config/keys'), { recursive: true });
    fs.writeFileSync(path.join(home, '.config/keys/figma-claude'), 'figd_first\nsecond\n');
    const r = spawnSync(process.execPath, [FEEDBACK, 'SCRATCHFILE'], { encoding: 'utf8', env: { PATH: process.env.PATH, HOME: home, TOOLKIT_PROJECTS_ROOT: path.join(home, 'Projects') } });
    assert.match(r.stderr, /the figma-claude key holds a line break[^]*no Figma token/);
    assert.equal(r.status, 2);
    assert.ok(!/figd_first|second/.test(r.stderr + r.stdout), 'the key is not repeated');
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
});
