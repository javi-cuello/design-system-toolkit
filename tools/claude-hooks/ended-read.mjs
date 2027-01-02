// tools/claude-hooks/ended-read.mjs: a background command's result is read before other work goes on (report 7520bb92).
//
// A notice says "completed" of any command that ended by itself, its wait run out as well as its work done: on
// 2 January 2027 a waiter on the merge queue ended that way, its output unread, and the change was told as merged and its
// branch deleted while it stood in the queue. So once such a notice has reached the session, a tool call that does not
// name that command's output is refused, until one has. Called by hooks.mjs (edit) on the main session's calls alone. Naming the output is what
// is asked: what a command then did with the file is not read.
//
// A notice counts where the session hears it: a user record, or an attachment handed in mid-turn. A queue record is one
// not heard so far. An agent's notice carries its report, so there is nothing more to read; one of a task the session
// stopped, or of a monitor's event, owes nothing.
import { backgroundOutcomes } from './stop-items.mjs';

const textOf = (c) => (typeof c === 'string' ? c : Array.isArray(c) ? c.map((x) => (typeof x.text === 'string' ? x.text : typeof x.content === 'string' ? x.content : '')).join('\n') : '');
const names = (input, task) => JSON.stringify(input || {}).includes(task);
// A failed call that ran all the same: its command's exit code, or an output file that is gone, which nobody can read.
// Any other failure is a refusal, by a hook, by the person or by auto mode, each in its own words, and read nothing.
const RAN = /^(?:Exit code \d+|File does not exist)/;
// (what the harness writes at the end of a command's output file: one read with it was read to its end)
const TO_ITS_END = /\[exited with code -?\d+\]/;

/* The background commands whose end the session heard and whose output no call has named since: [{ task, file, summary }].
   `text`: the transcript's last lines, JSON one a line. */
export function unreadEnds(text) {
  const due = new Map(), asked = new Map(), whole = new Set();
  for (const line of String(text || '').split('\n')) {
    if (!line.includes('<task-notification>') && !line.includes('"tool_use')) continue;
    let rec; try { rec = JSON.parse(line); } catch { continue; } // (a tail's first line is cut)
    const content = rec.message?.content;
    if (rec.type === 'assistant' && Array.isArray(content)) for (const c of content) if (c.type === 'tool_use') asked.set(c.id, c.input);
    const results = rec.type === 'user' && Array.isArray(content) ? content.filter((c) => c.type === 'tool_result') : [];
    for (const r of results) {
      const input = asked.get(r.tool_use_id), said = textOf(r.content);
      asked.delete(r.tool_use_id);
      if (!input || (r.is_error && !RAN.test(said))) continue;
      for (const task of due.keys()) if (names(input, task)) due.delete(task);
      // (one end line tells of one file: a call that names two is not told which of them had ended)
      const files = new Set([...JSON.stringify(input).matchAll(/\b[\w-]+(?=\.output\b)/g)].map(([task]) => task));
      if (TO_ITS_END.test(said) && files.size === 1) whole.add([...files][0]);
    }
    const heard = results.length ? '' : rec.type === 'user' ? textOf(content) : rec.type === 'attachment' ? String(rec.attachment?.prompt || '') : '';
    for (const { status, task, summary, body } of backgroundOutcomes(heard)) {
      const file = (body.match(/<output-file>([^<]+)<\/output-file>/) || [])[1];
      if (file && task && /^(?:completed|failed)$/.test(status) && summary.startsWith('Background') && !whole.has(task)) due.set(task, { task, file, summary });
    }
  }
  return [...due.values()];
}

/* Why this call is refused, or '': the ended commands it leaves unread. A call that names any of them goes through. */
export function endedUnread(text, input) {
  const due = unreadEnds(text);
  if (!due.length || due.some((d) => names(input, d.task))) return '';
  return `${due.length === 1 ? 'A background command ended and its output is' : `${due.length} background commands ended and their output is`} unread, and "completed" says only that it ended. Read first, then make this call again: ${due.map((d) => d.file).join(' , ')}`;
}
