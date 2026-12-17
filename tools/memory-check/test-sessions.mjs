#!/usr/bin/env node
// tools/memory-check/sessions.mjs over a throwaway project folder: --prune deletes an unnamed, non-live
// session past its age and an older copy of a name, with its folder, and never the newest of a name, a
// live or kept one, or the memory; --own narrows that to the kept session's older copies of its own name.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { sessions, prune, sessionDir, running } from './sessions.mjs';
import { folderName } from './check.mjs';

const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'sessions-')));
const now = Date.now(), DAY = 864e5;
const make = (id, ageDays, name) => {
  const f = path.join(dir, `${id}.jsonl`);
  fs.writeFileSync(f, `{"type":"user","message":{"content":"hi"}}\n${name ? `{"type":"custom-title","customTitle":"old","sessionId":"${id}"}\n{"type":"custom-title","customTitle":"${name}","sessionId":"${id}"}\n` : ''}`);
  fs.mkdirSync(path.join(dir, id, 'subagents'), { recursive: true });
  const t = (now - ageDays * DAY) / 1000;
  fs.utimesSync(f, t, t);
};
try {
  make('old-side', 10); make('old-main', 40, 'main'); make('new-side', 2); make('live-side', 0); make('kept-side', 9); make('open-side', 12);
  make('kb-now', 1.1, 'kb'); make('kb-copy', 1.5, 'kb'); make('kb-open', 5, 'kb'); make('kb-kept', 2, 'kb');
  fs.mkdirSync(path.join(dir, 'memory')); fs.writeFileSync(path.join(dir, 'memory', 'MEMORY.md'), '');
  const list = sessions(dir, { now, keep: ['kept-side', 'kb-kept'], open: ['open-side', 'kb-open'] });
  assert.equal(list.find((s) => s.id === 'old-main').name, 'main', 'the last title is the name');
  assert.deepEqual(list.filter((s) => s.stale).map((s) => s.id).sort(), ['kb-copy', 'old-side']);
  console.log('ok an unnamed, non-live, unkept session past a week is stale, and an older copy of a name at any age; one Claude Code has open is live however idle');
  assert.deepEqual(prune(list).sort(), ['kb-copy', 'old-side']);
  assert.ok(!fs.existsSync(path.join(dir, 'old-side.jsonl')) && !fs.existsSync(path.join(dir, 'old-side')), 'its transcript and folder go');
  for (const id of ['old-main', 'new-side', 'live-side', 'kept-side', 'open-side', 'kb-now', 'kb-open', 'kb-kept']) assert.ok(fs.existsSync(path.join(dir, `${id}.jsonl`)), id);
  assert.ok(fs.existsSync(path.join(dir, 'memory', 'MEMORY.md')), 'memory is never touched');
  console.log('ok --prune deletes the stale ones with their folders, and nothing else');
  // --own: only the kept session's older copies of its name, never another name's
  make('mine-newer', 0.3, 'mine'); make('mine-now', 0.5, 'mine'); make('mine-copy', 0.8, 'mine'); make('mine-justnow', 0.507, 'mine'); make('mine-open', 0.6, 'mine'); make('other-copy', 3, 'kb');
  const own = sessions(dir, { now, keep: ['mine-now'], open: ['mine-open'], own: true });
  assert.deepEqual(own.filter((s) => s.stale).map((s) => s.id), ['mine-justnow', 'mine-copy'], 'one written minutes before goes; never a newer, an open one or another name');
  assert.deepEqual(own.filter((s) => s.copy).map((s) => s.id), ['mine-justnow', 'mine-copy'], 'only what --own marks counts as a copy');
  assert.deepEqual(sessions(dir, { now, keep: ['new-side'], open: [], own: true }).filter((s) => s.stale), [], 'an unnamed session has no copies');
  assert.deepEqual(prune(own), ['mine-justnow', 'mine-copy']);
  assert.ok(fs.existsSync(path.join(dir, 'mine-newer.jsonl')) && fs.existsSync(path.join(dir, 'other-copy.jsonl')));
  console.log('ok --own marks and prunes only the kept session\'s older copies of its own name');
  // a cost record alone (Claude Code's at a process's exit, after a prune took the transcript) is stale at any age, with
  // --own too, unless open or kept
  const stub = (id) => { fs.writeFileSync(path.join(dir, `${id}.jsonl`), `{"type":"cost-state","sessionId":"${id}","totalCostUSD":1}\n`); };
  stub('cost-new'); stub('cost-open'); stub('cost-now');
  for (const id of ['cost-new', 'cost-open']) fs.utimesSync(path.join(dir, `${id}.jsonl`), (now - DAY) / 1000, (now - DAY) / 1000);
  const costs = sessions(dir, { now, keep: ['mine-now'], open: ['cost-open'] });
  assert.ok(costs.find((s) => s.id === 'cost-new').stale && !costs.find((s) => s.id === 'cost-open').stale, 'a cost-only stub past the live window is stale, an open one kept');
  assert.ok(sessions(dir, { now, keep: ['mine-now'], open: [], own: true }).find((s) => s.id === 'cost-new').stale, '…and with --own');
  assert.ok(!costs.find((s) => s.id === 'new-side').stale, 'a fresh transcript with a conversation is not');
  assert.ok(!costs.find((s) => s.id === 'cost-now').stale, 'a stub written inside the live window is kept: a session just begun');
  fs.rmSync(path.join(dir, 'cost-new.jsonl')); fs.rmSync(path.join(dir, 'cost-open.jsonl')); fs.rmSync(path.join(dir, 'cost-now.jsonl'));
  console.log('ok a transcript holding only a cost record is stale at any age unless open, with --own too');
  // Claude Code's exit records also carry data-flow lines (2026-12-17: eight such stubs, listed as unnamed sessions); a
  // headless run (`claude -p`) is never resumed; a conversation, or a name, keeps either one to the usual rule
  const write = (id, lines) => { fs.writeFileSync(path.join(dir, `${id}.jsonl`), lines.map((l) => JSON.stringify(l)).join('\n') + '\n'); fs.utimesSync(path.join(dir, `${id}.jsonl`), (now - DAY) / 1000, (now - DAY) / 1000); };
  write('flow-stub', [{ type: 'data-flow-records', v: 1, records: [] }, { type: 'cost-state', totalCostUSD: 1 }]);
  write('headless', [{ type: 'queue-operation' }, { parentUuid: null, type: 'user', entrypoint: 'sdk-cli', message: { content: 'Reply with the one word ok' } }]);
  write('talked', [{ type: 'data-flow-records' }, { parentUuid: null, type: 'user', entrypoint: 'cli', message: { content: 'hi' } }]);
  write('named-headless', [{ type: 'custom-title', customTitle: 'evals' }, { parentUuid: null, type: 'user', entrypoint: 'sdk-cli', message: { content: 'x' } }]);
  write('named-empty', [{ type: 'custom-title', customTitle: 'later' }, { type: 'mode', mode: 'normal' }]);
  const more = sessions(dir, { now, keep: ['mine-now'], open: [] });
  const st = (id) => more.find((s) => s.id === id).stale;
  assert.ok(st('flow-stub'), 'exit records alone, data-flow lines with the cost record, are stale at any age');
  assert.ok(st('headless'), 'an unnamed headless run is stale at any age');
  assert.ok(!st('talked'), 'a conversation a day old, a person\'s, is not');
  assert.ok(!st('named-headless'), 'a named headless run is not');
  assert.ok(!st('named-empty'), 'a session renamed and left before any message keeps its name');
  for (const id of ['flow-stub', 'headless', 'talked', 'named-headless', 'named-empty']) fs.rmSync(path.join(dir, `${id}.jsonl`));
  console.log('ok exit records with data-flow lines and an unnamed headless run are stale at any age');
  // where the sessions are: the launch folder's own; a worktree with none reads its main checkout's
  const repo = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'repo-'))), root = path.join(dir, 'root');
  const git = (...a) => execFileSync('git', ['-C', repo, ...a], { stdio: 'ignore' });
  git('init', '-q', '-b', 'main'); git('-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '--allow-empty', '-m', 'base');
  const wt = path.join(repo, 'wt'); git('worktree', 'add', '-q', wt);
  fs.mkdirSync(path.join(root, folderName(repo)), { recursive: true }); fs.writeFileSync(path.join(root, folderName(repo), 's.jsonl'), '');
  assert.equal(sessionDir(wt, root), path.join(root, folderName(repo)), 'a worktree with none of its own reads the main checkout\'s');
  fs.mkdirSync(path.join(root, folderName(fs.realpathSync(wt))), { recursive: true }); fs.writeFileSync(path.join(root, folderName(fs.realpathSync(wt)), 'w.jsonl'), '');
  assert.equal(sessionDir(wt, root), path.join(root, folderName(fs.realpathSync(wt))), 'a worktree with its own reads its own');
  fs.mkdirSync(path.join(wt, 'deep'));
  fs.rmSync(path.join(root, folderName(fs.realpathSync(wt))), { recursive: true });
  assert.equal(sessionDir(path.join(wt, 'deep'), root), path.join(root, folderName(path.join(fs.realpathSync(wt), 'deep'))), 'a worktree\'s subfolder is never read as the main checkout');
  fs.mkdirSync(path.join(repo, 'sub'));
  assert.equal(sessionDir(path.join(repo, 'sub'), root), path.join(root, folderName(path.join(repo, 'sub'))), 'a subfolder is never read as the repo');
  fs.rmSync(repo, { recursive: true, force: true });
  // a session registry naming a process that is not running is not open
  const reg = path.join(dir, 'reg'); fs.mkdirSync(reg);
  fs.writeFileSync(path.join(reg, '1.json'), JSON.stringify({ pid: process.pid, sessionId: 'me' }));
  fs.writeFileSync(path.join(reg, '2.json'), JSON.stringify({ pid: 2 ** 22 + 7, sessionId: 'gone' }));
  assert.deepEqual(running(reg), ['me']);
  console.log('ok sessions are read where Claude Code files them, and only running ones count as open');
} finally { fs.rmSync(dir, { recursive: true, force: true }); }
console.log('4/4 passed');
