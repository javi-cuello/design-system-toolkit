#!/usr/bin/env node
// tools/claude-hooks/opened.mjs: what of a file a session's transcript has shown, the one notion of "opened" the edit
// hook's read gate and the Rules: check share.
import assert from 'node:assert/strict';
import { constants } from 'node:buffer';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { calls, opened } from './opened.mjs';

const TK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'opened-'));
let n = 0, id = 0;
const ok = (name, cond) => { n++; assert.ok(cond, name); console.log('ok', name); };
const S = 'standards/toolkit-standard.md';
const lines = fs.readFileSync(path.join(TK, S), 'utf8').split('\n');
const d13 = lines.findIndex((l) => l.startsWith('### 13 · ')) + 1, d14 = lines.findIndex((l) => l.startsWith('### 14 · ')) + 1;
const SECTION = [d13, d14 - 1];
const use = (name, input) => JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', id: `u${++id}`, name, input }] } });
const readShown = (from, count) => { const i = `u${++id}`; return [JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', id: i, name: 'Read', input: { file_path: path.join(TK, S) } }] } }),
  JSON.stringify({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: i, content: '…' }] }, toolUseResult: { type: 'text', file: { filePath: path.join(TK, S), startLine: from, numLines: count } } })].join('\n'); };
const t = (...rows) => { const f = path.join(dir, `t${++id}.jsonl`); fs.writeFileSync(f, rows.join('\n') + '\n'); return calls(f, [S]); };
const sees = (row, section = SECTION) => opened(t(row), S, TK, section);
const bash = (command) => use('Bash', { command });

ok('a Read counts by the lines its result row records, or those it asked for where none is recorded',
  sees(readShown(d13 + 2, 5)) && !sees(readShown(1, 20))
  && sees(use('Read', { file_path: path.join(TK, S), offset: d13 - 3, limit: 6 })) && !sees(use('Read', { file_path: path.join(TK, S), offset: 1, limit: 6 })));
ok('sed -n by range or by pattern, cat and cat -n, head and tail count where they reach the section',
  sees(bash(`sed -n '${d13},${d13 + 4}p' ${S}`)) && !sees(bash(`sed -n '1,9p' ${S}`))
  && sees(bash(`sed -n '/^### 13 · /,/^### 14 · /p' ${S}`)) && !sees(bash(`sed -n '/^### 1 · /,/^### 2 · /p' ${S}`))
  && sees(bash(`cat ${S}`)) && sees(bash(`cat -n ${S} | less`))
  && sees(bash(`head -n ${d13 + 1} ${S}`)) && !sees(bash(`head -20 ${S}`))
  && sees(bash(`tail -n ${lines.length - d13 + 1} ${S}`)) && !sees(bash(`tail -5 ${S}`)));
ok('grep counts only with -A, -B or -C, by each match and its context',
  sees(bash(`grep -n -A 30 '^### 13 · ' ${S}`)) && sees(bash(`grep -C2 "Every change, in the toolkit or in any project" ${S}`))
  && !sees(bash(`grep -n '^### 13 · ' ${S}`)) && !sees(bash(`grep -A 3 '^### 1 · ' ${S}`)));
ok('with no section, any line shown counts; a write, an agent\'s prompt, another file or the standard\'s history does not',
  sees(bash(`head -3 ${S}`), null)
  && !sees(use('Write', { file_path: '/x.md', content: S }), null) && !sees(use('Agent', { prompt: `read ${S}` }), null)
  && !sees(use('Read', { file_path: path.join(TK, 'standards/code-standard.md') }), null)
  && !sees(use('Read', { file_path: path.join(TK, 'standards/changelog/toolkit-standard.md') }), null));
ok('a folder target counts any page under it', opened(calls(path.join(dir, 'x.jsonl'), []), 'knowledge/ui/design/', TK, null) === false
  && (() => { const f = path.join(dir, 'k.jsonl'); fs.writeFileSync(f, use('Read', { file_path: path.join(TK, 'knowledge/ui/design/visual.md') }) + '\n'); return opened(calls(f, ['knowledge/ui/design/']), 'knowledge/ui/design/', TK, null); })());
// (report 6ca5fe7a) a file of holes, a line end every 8 MB: past what one string holds, and next to nothing on disk
{
  const long = path.join(dir, 'long.jsonl'), fd = fs.openSync(long, 'w'), step = 1 << 23, count = Math.ceil(constants.MAX_STRING_LENGTH / step) + 1;
  for (let i = 1; i <= count; i++) fs.writeSync(fd, '\n', i * step - 1);
  fs.writeSync(fd, readShown(d13 + 2, 5) + '\n', count * step); fs.closeSync(fd);
  ok('a transcript longer than one string can hold is still read, to its last line', fs.statSync(long).size > constants.MAX_STRING_LENGTH && opened(calls(long, [S]), S, TK, SECTION));
}
ok('no transcript has shown nothing; one that cannot be read throws, and is never taken for one that opened nothing',
  calls(path.join(dir, 'none.jsonl'), [S]).uses.length === 0 && calls(undefined, [S]).uses.length === 0
  && (() => { try { calls(dir, [S]); return false; } catch (e) { return /EISDIR/.test(e.message); } })());
fs.rmSync(dir, { recursive: true, force: true });
console.log(`${n}/${n} passed`);
