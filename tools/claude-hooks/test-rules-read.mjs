#!/usr/bin/env node
// tools/claude-hooks/rules-read.mjs: a toolkit commit's Rules: trailer names rules that resolve, each one whose section
// the session opened, judged on the message git would write, in the checkout the commit runs in.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rulesUnread } from './rules-read.mjs';
import { predates } from '../shared/gate-base.mjs';

const TK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rules-read-'));
let n = 0, id = 0;
const ok = (name, cond) => { n++; assert.ok(cond, name); console.log('ok', name); };
const TS = path.join(TK, 'standards/toolkit-standard.md');
const d0 = fs.readFileSync(TS, 'utf8').split('\n').findIndex((l) => l.startsWith('### 0 · ')) + 1;
const call = (name, input) => JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', id: `c${++id}`, name, input }] } });
const transcript = (...rows) => { const f = path.join(dir, `t${++id}.jsonl`); fs.writeFileSync(f, rows.join('\n') + '\n'); return f; };
const ruled = (r) => `git commit -m "x\n\nRules: ${r}"`;
const readD0 = () => transcript(call('Read', { file_path: TS, offset: d0, limit: 5 }));

ok('a Rules: trailer\'s rule counts once its section was opened: a Read reaching into it, a sed -n over it, a cat; a Read elsewhere in the file, or of another standard, does not',
  rulesUnread(ruled('toolkit-standard §D 0'), transcript(call('Bash', { command: `sed -n '${d0 + 3},${d0 + 9}p' standards/toolkit-standard.md` })), TK, TK).length === 0
  && rulesUnread(ruled('toolkit-standard §D 0'), transcript(call('Bash', { command: 'cat standards/toolkit-standard.md' })), TK, TK).length === 0
  && rulesUnread(ruled('toolkit-standard §D 0'), transcript(call('Read', { file_path: TS, offset: d0 - 2, limit: 5 })), TK, TK).length === 0
  && rulesUnread(ruled('toolkit-standard §D 0'), transcript(call('Read', { file_path: TS, offset: 1, limit: 20 })), TK, TK).length === 1
  && rulesUnread(ruled('toolkit-standard §D 0'), transcript(call('Read', { file_path: path.join(TK, 'standards/skill-standard.md') })), TK, TK).length === 1
  && rulesUnread(ruled('none — the rule on parts does not apply: skill-standard §A clause E'), transcript(call('Read', { file_path: path.join(TK, 'standards/skill-standard.md') })), TK, TK).length === 0);
ok('a commit outside the toolkit, a non-commit and one whose message is typed in an editor are not judged',
  rulesUnread(ruled('x'), transcript(), TK, '/tmp') === null && rulesUnread('git status', transcript(), TK, TK) === null && rulesUnread('git commit', transcript(), TK, TK) === null);

// review, 2026-12-13
const home = os.homedir();
const tilde = TK.startsWith(home + path.sep) ? '~' + TK.slice(home.length) : TK;
ok('the repo a commit runs in is read as the shell would: git -C ~/…, cd ~/… &&, (cd /abs && …), from any folder',
  rulesUnread(`git -C ${tilde} commit -m "x"`, readD0(), TK, '/tmp')?.join() === 'it has no Rules: trailer'
  && rulesUnread(`cd ${tilde} && git commit -m "x"`, readD0(), TK, '/tmp')?.join() === 'it has no Rules: trailer'
  && rulesUnread(`(cd ${TK} && git commit -m "x")`, readD0(), TK, '/tmp')?.join() === 'it has no Rules: trailer'
  && rulesUnread(`cd /tmp && git commit -m "x"`, readD0(), TK, TK) === null);
ok('separate -m flags are one message, joined as git joins them: a Rules: line followed by more body is no trailer',
  rulesUnread('git commit -m "x" -m "Rules: toolkit-standard §D 0"', readD0(), TK, TK).length === 0
  && rulesUnread('git commit -m "x" -m "Rules: toolkit-standard §D 0" -m "more body after it"', readD0(), TK, TK).join() === 'it has no Rules: trailer');
// a checkout whose copy of the standard has moved the rule: its lines are the ones the read must reach
const wt = path.join(TK, '.claude', 'worktrees', `rules-read-test-${process.pid}`);
try {
  fs.mkdirSync(path.join(wt, 'standards'), { recursive: true });
  fs.writeFileSync(path.join(wt, 'standards/toolkit-standard.md'), '\n'.repeat(500) + fs.readFileSync(TS, 'utf8'));
  ok('a rule\'s section is found in the commit\'s own checkout, not the hook\'s',
    rulesUnread(ruled('toolkit-standard §D 0'), readD0(), TK, wt).length === 1
    && rulesUnread(ruled('toolkit-standard §D 0'), transcript(call('Read', { file_path: path.join(wt, 'standards/toolkit-standard.md'), offset: d0 + 500, limit: 5 })), TK, wt).length === 0);
} finally { fs.rmSync(wt, { recursive: true, force: true }); }
ok('a branch begun before the gate landed is told warn-only, as gate-base.mjs reads it; a commit with nothing wrong is not',
  Boolean(rulesUnread(ruled('x'), readD0(), TK, TK).warnOnly) === predates(TK, 'tools/claude-hooks/rules-read.mjs')
  && !rulesUnread(ruled('toolkit-standard §D 0'), readD0(), TK, TK).length);
fs.rmSync(dir, { recursive: true, force: true });
console.log(`${n}/${n} passed`);
