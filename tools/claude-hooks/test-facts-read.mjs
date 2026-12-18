#!/usr/bin/env node
// tools/claude-hooks/facts-read.mjs: a commit's Figma-facts: and Browser-facts: trailers name facts this session read,
// or added; a none still asks that the store was opened (toolkit-standard §D 14).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { factsUnread } from './facts-read.mjs';

const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'facts-read-')));
const repo = path.join(dir, 'tk');
const STORE = 'tools/component-contract/figma-facts.json', BSTORE = 'tools/component-contract/browser-facts.json';
const fact = (id) => ({ id, fact: `${id} holds`, status: 'checked', source: 'a probe', on: '2026-12-18' });
const write = (rel, ids) => { fs.mkdirSync(path.dirname(path.join(repo, rel)), { recursive: true }); fs.writeFileSync(path.join(repo, rel), JSON.stringify({ about: 'x', facts: ids.map(fact) }, null, 2) + '\n'); };
const git = (...a) => execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8' }).trim();
fs.mkdirSync(repo);
git('init', '-q'); git('config', 'user.email', 't@example.com'); git('config', 'user.name', 't');
write(STORE, ['alpha', 'beta', 'gamma', 'delta']); write(BSTORE, ['subpixel-widths']);
git('add', '.'); git('commit', '-q', '-m', 'stores');
const lineOf = (rel, id) => fs.readFileSync(path.join(repo, rel), 'utf8').split('\n').findIndex((l) => l.includes(`"id": "${id}"`)) + 1;

let n = 0, id = 0;
const ok = (name, cond, why = '') => { n++; assert.ok(cond, `${name}${why ? `\n${why}` : ''}`); console.log('ok', name); };
const call = (name, input, shown) => {
  const i = `t${++id}`;
  const use = JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', id: i, name, input }] } });
  if (name !== 'Read' || !shown) return use;
  return `${use}\n${JSON.stringify({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: i, content: '…' }] }, toolUseResult: { type: 'text', file: { filePath: input.file_path, startLine: shown[0], numLines: shown[1] - shown[0] + 1 } } })}`;
};
const transcript = (...rows) => { const f = path.join(dir, `t${++id}.jsonl`); fs.writeFileSync(f, rows.join('\n')); return f; };
const GIT = ['git', 'commit'].join(' ');
const commit = (trailers) => `${GIT} -q -F - <<'EOF2'\nA change\n\n${trailers}\nEOF2`;
const check = (trailers, t) => factsUnread(commit(trailers), t, repo, repo);
const at = (rel, idName) => { const l = lineOf(rel, idName); return [l - 1, l + 5]; };

ok('a fact whose entry the session read (a Read reaching it, or a grep with context) passes',
  check('Figma-facts: alpha, beta', transcript(call('Read', { file_path: path.join(repo, STORE) }, at(STORE, 'alpha')),
    call('Bash', { command: `grep -n -A4 '"id": "beta"' ${STORE}` }))).length === 0);
{ const r = check('Figma-facts: alpha, gamma', transcript(call('Read', { file_path: path.join(repo, STORE) }, at(STORE, 'alpha'))));
  ok('a fact named but never shown is refused, by its id and its lines', r.length === 1 && /gamma/.test(r[0]) && /never opened/.test(r[0]), r.join('\n')); }
ok('a plain grep, or a Read of another part of the store, does not show an entry',
  check('Figma-facts: delta', transcript(call('Bash', { command: `grep -n delta ${STORE}` }), call('Read', { file_path: path.join(repo, STORE) }, at(STORE, 'alpha')))).length === 1);
ok('a grep of the id lines alone, before-context included, or a read of an entry up to its id, does not show its fact (coordinator, 2026-12-18)',
  check('Figma-facts: delta', transcript(call('Bash', { command: `grep -n -B1 '"id"' ${STORE}` }))).length === 1
  && check('Figma-facts: delta', transcript(call('Read', { file_path: path.join(repo, STORE) }, [lineOf(STORE, 'delta') - 1, lineOf(STORE, 'delta')]))).length === 1
  && check('Figma-facts: delta', transcript(call('Bash', { command: `grep -n -A1 '"id": "delta"' ${STORE}` }))).length === 0);
{ const r = check('Figma-facts: omega', transcript(call('Read', { file_path: path.join(repo, STORE) }, [1, 999])));
  ok('a fact the store does not hold is refused', r.length === 1 && /omega/.test(r[0]) && /no fact/.test(r[0]), r.join('\n')); }
{ const r = check('Figma-facts: none — a rename', transcript());
  ok('a bare none, with no why, is refused', /names no fact/.test(check('Figma-facts: none', transcript(call('Read', { file_path: path.join(repo, STORE) }, [1, 10])))[0] || ''));
  ok('a none with the store never opened is refused: look first', r.length === 1 && /never opened/.test(r[0]), r.join('\n'));
  ok('…a none with any part of the store opened passes', check('Figma-facts: none — a rename', transcript(call('Read', { file_path: path.join(repo, STORE) }, [1, 10]))).length === 0); }
// a fact this commit adds (in the store on disk, not in HEAD's) is fed, not read
write(STORE, ['alpha', 'beta', 'gamma', 'delta', 'epsilon']);
ok('a fact the commit adds to the store passes without a read of its entry, the store opened',
  check('Figma-facts: epsilon', transcript(call('Read', { file_path: path.join(repo, STORE) }, at(STORE, 'alpha')))).length === 0);
git('checkout', '-q', '--', STORE);
{ // an entry the commit inserts above a fact moves it: the read, of the lines it had, still counts
  const shown = at(STORE, 'gamma');
  write(STORE, ['alpha', 'new-one', 'beta', 'gamma', 'delta']);
  ok('a fact read before the commit inserted entries above it still counts (review, 2026-12-18)',
    check('Figma-facts: gamma', transcript(call('Read', { file_path: path.join(repo, STORE) }, shown))).length === 0);
  git('checkout', '-q', '--', STORE); }
{ // an amend: a fact the amended commit added is in HEAD already, yet still this commit's own
  write(STORE, ['alpha', 'beta', 'gamma', 'delta', 'zeta']); git('commit', '-q', '-am', 'zeta');
  const amend = `${GIT} --amend -q -F - <<'EOF2'\nA change\n\nFigma-facts: zeta\nEOF2`;
  const t = transcript(call('Read', { file_path: path.join(repo, STORE) }, [1, 3]));
  ok('an amend counts a fact its commit added as fed, not read (review, 2026-12-18)',
    factsUnread(amend, t, repo, repo).length === 0 && check('Figma-facts: zeta', t).length === 1); }
ok('the browser half holds the same way, against its own store',
  check('Browser-facts: subpixel-widths', transcript()).length === 1
  && check('Browser-facts: subpixel-widths', transcript(call('Read', { file_path: path.join(repo, BSTORE) }, [1, 20]))).length === 0);
ok('a commit with no facts trailer, or a command that is no commit, asks nothing here (the land scan asks for the trailer)',
  check('Toolkit: none — x', transcript()).length === 0 && factsUnread('git status', transcript(), repo, repo) === null);
fs.rmSync(dir, { recursive: true, force: true });
console.log(`${n}/${n} passed`);
