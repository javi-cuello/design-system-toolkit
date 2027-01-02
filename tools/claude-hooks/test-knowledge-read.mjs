#!/usr/bin/env node
// tools/claude-hooks/knowledge-read.mjs: a Knowledge: trailer names only pages the session read whole.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { trailerPages, unread } from './knowledge-read.mjs';

const TK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-read-'));
let n = 0;
const ok = (name, cond) => { n++; assert.ok(cond, name); console.log('ok', name); };
let id = 0;
const lineCount = (p) => { const t = fs.readFileSync(path.join(TK, p), 'utf8'); return t.split('\n').length - (t.endsWith('\n') ? 1 : 0); };
/* a tool call, and for a Bash call its result (`shown` its text), for a Read its result row as the transcript records it: the lines it showed in toolUseResult.file */
const call = (name, input, shown) => {
  const i = `t${++id}`;
  const use = JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', id: i, name, input }] } });
  if (name === 'Bash') return `${use}\n${JSON.stringify({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: i, content: shown ?? 'the page' }] } })}`;
  if (name !== 'Read') return use;
  const total = lineCount(path.relative(TK, input.file_path));
  const startLine = input.offset > 1 ? input.offset : 1;
  const numLines = shown ?? Math.min(input.limit || Infinity, total - startLine + 1);
  return `${use}\n${JSON.stringify({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: i, content: '…' }] },
    toolUseResult: { type: 'text', file: { filePath: input.file_path, startLine, numLines, totalLines: total } } })}`;
};
const transcript = (...rows) => { const f = path.join(dir, `t${n}.jsonl`); fs.writeFileSync(f, rows.join('\n')); return f; };
const FORMS = 'knowledge/ui/patterns/forms.md', TABLES = 'knowledge/ui/patterns/tables.md';
const commit = `git commit -q -F - <<'EOF2'\nA change\n\nToolkit: none — app code\nKnowledge: ${FORMS}, ${TABLES}\nEOF2`;

ok('a commit\'s trailer names its pages; none — why, no trailer and a non-commit name none',
  trailerPages(commit).join() === [FORMS, TABLES].join()
  && trailerPages('git commit -m "x\n\nKnowledge: none — a token renamed"').length === 0
  && trailerPages('git commit -m "x"').length === 0
  && trailerPages(`echo "Knowledge: ${FORMS}"`).length === 0);
ok('a page read whole by Read, or by cat, counts',
  unread(commit, transcript(call('Read', { file_path: path.join(TK, FORMS) }), call('Bash', { command: `cd /repo; cat ${TABLES}` })), TK).length === 0);
const message = path.join(dir, 'message.txt'); fs.writeFileSync(message, `A change\n\nKnowledge: ${FORMS}\n`);
ok('a message given by a file is read as one given inline, from the folder the commit runs in (fff8d0b0)',
  unread(`git commit -q -F ${message}`, transcript(call('Bash', { command: 'ls' })), TK).join() === FORMS
  && unread(`git -C ${dir} commit -F message.txt`, transcript(call('Bash', { command: 'ls' })), TK).join() === FORMS
  && unread('git commit -F message.txt', transcript(call('Bash', { command: 'ls' })), TK, dir).join() === FORMS);
ok('a message the command writes to its file first is read from the command, whatever the file held before',
  unread(`cat > ${message} <<'E'\nA change\n\nKnowledge: ${TABLES}\nE\ngit commit -F ${message}`, transcript(call('Read', { file_path: path.join(TK, TABLES) })), TK).length === 0
  && unread(`cat > ${message} <<'E'\nA change\n\nKnowledge: ${TABLES}\nE\ngit commit -F ${message}`, transcript(call('Bash', { command: 'ls' })), TK).join() === TABLES);
ok('a commit whose output is sent to a file, or whose message file is added to, has its message read all the same',
  ['>/dev/null 2>&1', '> out.txt', '2>&1 | tail -1'].every((to) => unread(`git commit -F ${message} ${to}`, transcript(call('Bash', { command: 'ls' })), TK).join() === FORMS)
  && [`echo more >> ${message}`, `echo more >>${message}`, `echo more | tee -a ${message}`, `echo x > ${message}.old`, `echo x > ${path.dirname(message)}/other-${path.basename(message)}`, `echo x > ${path.dirname(message)}/sub/${path.basename(message)}`]
    .every((w) => unread(`${w}; git commit -F ${message}`, transcript(call('Bash', { command: 'ls' })), TK).join() === FORMS));
ok('a message file the command writes through a variable is no message of what it held before',
  unread(`M=${message}; cat > "$M" <<'E'\nx\nE\ngit commit -F "$M"`, transcript(call('Bash', { command: 'ls' })), TK).join() !== FORMS);
ok('a cat the shell tool cut, to a preview or in its middle, or one refused, is not a whole read',
  ['<persisted-output>\nOutput too large (30.1KB). Full output saved to: /x', 'first\n... [3789 characters truncated] ...\nlast'].every((cut) => unread(commit, transcript(call('Bash', { command: `cat ${FORMS}` }, cut), call('Bash', { command: `cat ${TABLES}` })), TK).join() === FORMS)
  && unread(commit, transcript(call('Bash', { command: `cat ${FORMS}` }).replace('"content":"the page"', '"content":"PreToolUse:Bash hook error: no","is_error":true'), call('Bash', { command: `cat ${TABLES}` })), TK).join() === FORMS);
ok('a section by line range, a Read with a short limit, or a grep does not',
  unread(commit, transcript(call('Bash', { command: `sed -n 5,47p ${FORMS}` }), call('Read', { file_path: path.join(TK, TABLES), offset: 340, limit: 30 })), TK).join() === [FORMS, TABLES].join()
  && unread(commit, transcript(call('Read', { file_path: path.join(TK, FORMS), limit: 10 }), call('Bash', { command: `grep -n "^#" ${TABLES}` })), TK).length === 2);
ok('a page only named in a write, or in an agent\'s prompt, is unread',
  unread(commit, transcript(call('Write', { file_path: '/x.md', content: FORMS }), call('Agent', { prompt: `read ${TABLES}` })), TK).length === 2);
ok('a Read cut at the size cap counts to where it stopped: the rest by offset completes it, a gap does not',
  unread(commit, transcript(call('Read', { file_path: path.join(TK, FORMS) }, 200), call('Read', { file_path: path.join(TK, FORMS), offset: 201 }),
    call('Read', { file_path: path.join(TK, TABLES) })), TK).length === 0
  && unread(commit, transcript(call('Read', { file_path: path.join(TK, FORMS) }, 200), call('Read', { file_path: path.join(TK, FORMS), offset: 300 }),
    call('Read', { file_path: path.join(TK, TABLES) })), TK).join() === FORMS
  && unread(commit, transcript(call('Read', { file_path: path.join(TK, FORMS) }, 200), call('Read', { file_path: path.join(TK, TABLES) })), TK).join() === FORMS);
ok('the last page of a long read, to the exact last line, completes it; a Read with no recorded result counts for nothing',
  unread(commit, transcript(call('Read', { file_path: path.join(TK, FORMS), limit: 100 }), call('Read', { file_path: path.join(TK, FORMS), offset: 101, limit: lineCount(FORMS) - 100 }),
    call('Read', { file_path: path.join(TK, TABLES) })), TK).length === 0
  && unread(commit, transcript(call('Read', { file_path: path.join(TK, FORMS) }).split('\n')[0], call('Read', { file_path: path.join(TK, TABLES) })), TK).join() === FORMS);
ok('a cat piped into head or grep is not a whole read',
  unread(commit, transcript(call('Bash', { command: `cat ${FORMS} | head -40` }), call('Read', { file_path: path.join(TK, TABLES) })), TK).join() === FORMS);
ok('no transcript leaves every page unread; one that cannot be read throws, so the hook says it did not judge (6ca5fe7a)',
  unread(commit, path.join(dir, 'missing.jsonl'), TK).length === 2
  && (() => { try { unread(commit, dir, TK); return false; } catch (e) { return /EISDIR/.test(e.message); } })());
ok('a none naming the page it judged not to apply asks no read of that page (review, 2026-12-13)',
  trailerPages('git commit -m "x\n\nKnowledge: none — knowledge/ui/design/content.md does not apply, a label renamed"').length === 0
  && trailerPages(`git commit -m "x\n\nKnowledge: ${FORMS}"`).join() === FORMS);
fs.rmSync(dir, { recursive: true, force: true });
console.log(`${n}/${n} passed`);
