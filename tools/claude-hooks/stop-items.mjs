/*
 * tools/claude-hooks/stop-items.mjs — which of the closing pass's open items a
 * session has not been shown yet.
 *
 * The Stop hook used to remember the whole list as one hash, so any change to
 * it — another session in the same checkout touching one more file — blocked
 * again with every item it had already answered. Two sessions in one toolkit
 * checkout on 6 Oct turned that into a block on nearly every reply, each
 * repeating the other session's files, and the maintainer's answers were lost
 * among them. Each item is remembered on its own now: a file, a commit count,
 * a line. An item blocks once; only an item not seen before blocks again.
 */

import path from 'node:path';
import { expandHome } from '../shared/real-path.mjs';

/* One key per thing a session can answer: each uncommitted or user-facing
   file on its own, every other line whole. */
export function itemKeys(items) {
  const keys = [];
  for (const line of String(items).split('\n').map((l) => l.trim()).filter(Boolean)) {
    const m = line.match(/^([^:]+):\s+\d+\s+(uncommitted|user-facing file\(s\) changed[^:]*?):?\s*(?:.*?—\s*)?(.*)$/);
    const files = m && m[2] === 'uncommitted' ? line.replace(/^[^:]+:\s+\d+\s+uncommitted:\s*/, '')
      : m ? line.replace(/^.*?—\s*/, '') : null;
    if (files !== null) {
      const kind = m[2] === 'uncommitted' ? 'uncommitted' : 'user-facing';
      for (const f of files.replace(/\s*…$/, '').split(/,\s*/).filter(Boolean)) keys.push({ key: `${m[1]}|${kind}|${f}`, line });
    } else keys.push({ key: line, line });
  }
  return keys;
}

/* What the session has not been shown: the new files alone under their
   repo and kind, and any other line whole. */
export function unseen(items, seenKeys, own = null, repoDirs = {}) {
  const seen = new Set(seenKeys);
  const fresh = itemKeys(items).filter((k) => !seen.has(k.key) && isOwn(k.key, own, repoDirs));
  const lines = [];
  const files = new Map();
  for (const { key, line } of fresh) {
    const [repo, kind, file] = key.split('|');
    if (file === undefined) { lines.push(line); continue; }
    const head = `${repo}: ${kind === 'uncommitted' ? 'uncommitted' : 'user-facing, look at the pages they draw before they ship'}`;
    if (!files.has(head)) files.set(head, []);
    files.get(head).push(file);
  }
  for (const [head, list] of files) lines.push(`${head}: ${list.join(', ')}`);
  return { lines, keys: fresh.map((k) => k.key) };
}

/* A transcript read a block at a time, from byte `from`: each block's whole lines, the byte after the last of them
   (`end`, where a later read takes up) and what is left of a line still being written (`rest`). The one reader of a
   transcript whole: a long session's passed what one string can hold (555 MB, over Node's 512 MB), and reading it as
   one crashed the Stop hook on every reply (20 Oct), and made a check say "never opened" of what it had not read
   (6ca5fe7a). A file that cannot be read throws: the caller says so, and never takes it for one with nothing in it. */
export function* transcriptBlocks(fs, file, from = 0) {
  const fd = fs.openSync(file, 'r');
  const buf = Buffer.alloc(1 << 23);
  let rest = Buffer.alloc(0), pos = from;
  try {
    for (let n; (n = fs.readSync(fd, buf, 0, buf.length, pos)) > 0;) {
      pos += n;
      const chunk = Buffer.concat([rest, buf.subarray(0, n)]), lines = [];
      let start = 0;
      for (let i = chunk.indexOf(10); i >= 0; i = chunk.indexOf(10, start)) { lines.push(chunk.toString('utf8', start, i)); start = i + 1; }
      rest = chunk.subarray(start);
      yield { lines, end: pos - rest.length, rest };
    }
  } finally { fs.closeSync(fd); }
}
/* Whether there is a transcript to read. Only a file that is not there is none: one that cannot be looked at throws, as
   one that cannot be read does. */
export function hasTranscript(fs, file) {
  if (!file) return false;
  try { fs.statSync(file); return true; } catch (e) { if (e.code === 'ENOENT' || e.code === 'ENOTDIR') return false; throw e; }
}
/* its lines, a last one with no line end included */
export function* transcriptLines(fs, file) {
  let rest = null;
  for (const b of transcriptBlocks(fs, file)) { yield* b.lines; rest = b.rest; }
  if (rest?.length) yield rest.toString('utf8');
}

/* The files this session wrote, from its transcript: every Edit and Write
   target, and what each shell command names (standards-read.mjs's
   targets()). An uncommitted file outside this set is another session's,
   which this one can only name, so it no longer blocks: the reminder came
   back on nearly every reply while another session worked in the same
   checkout (13 Oct). Over-inclusive on purpose: a path a command only read
   still counts, and a missing transcript keeps every file. */
export async function ownFiles(transcript) {
  const { default: fs } = await import('node:fs');
  if (!transcript || !fs.existsSync(transcript)) return null;
  const own = new Set();
  for (const line of transcriptLines(fs, transcript)) {
    if (!line.includes('"tool_use"')) continue;
    let rec;
    try { rec = JSON.parse(line); } catch { continue; }
    for (const c of rec.message?.content || []) {
      if (c.type !== 'tool_use') continue;
      /* A file the session committed is no longer its open work: a later
         change to it is another session's until this one writes it again. */
      const committed = c.name === 'Bash' && /\bgit\s+(?:-C\s+\S+\s+)?commit\b/.test(c.input?.command || '');
      // (targets() names no file of a commit, its message being no write: until 2026-12-10 this read it, so nothing
      // committed ever left the set; the paths a commit names after `--`, the house's form, are what it committed)
      for (const f of committed ? commitPaths(c.input.command, rec.cwd || process.cwd()) : written(c, rec.cwd || process.cwd())) committed ? own.delete(f) : own.add(f);
    }
  }
  return own;
}

/* The files a shell command commits, absolute: the paths after `--` of each `git [-C dir] commit … -- <paths>`, against
   -C's folder, a leading `cd`'s, or the call's own. A commit naming none (`-a`, the index) says nothing here. */
export function commitPaths(command, cwd) {
  // a heredoc's or a quoted message's text is no path, a ` -- ` inside it included (a quoted path is lost: said nothing)
  const cmd = String(command || '').replace(/<<-?\s*['"]?(\w+)['"]?[\s\S]*?\n\1\b/g, '').replace(/'[^']*'|"(?:[^"\\]|\\.)*"/g, "''");
  const cd = (cmd.match(/^\s*cd\s+([^\s;&|]+)\s*&&/) || [])[1];
  const base = cd ? path.resolve(cwd, expandHome(cd)) : cwd;
  const out = [];
  for (const m of cmd.matchAll(/\bgit\s+(?:-C\s+(\S+)\s+)?commit\b[^;&|]*?\s--\s+([^;&|]+)/g)) {
    const dir = m[1] ? path.resolve(base, expandHome(m[1])) : base;
    for (const p of m[2].trim().split(/\s+/)) if (p && p !== "''") out.push(path.resolve(dir, expandHome(p)));
  }
  return out;
}

/* Whether the turn since the person's last message wrote anything. A turn
   that only answered a question blocks on nothing: the closing ritual turned
   one-line answers into walls of text (13 Oct). */
export async function turnWrote(transcript) {
  return (await lastTurn(transcript)).wrote;
}

/* A transcript's lines from its end back, a block at a time: the turn is read back to the person's message, never the
   whole session (a 137 MB transcript, 2026-12-14). */
export function* linesBackward(fs, file) {
  const fd = fs.openSync(file, 'r');
  const size = 1 << 22;
  try {
    let pos = fs.fstatSync(fd).size, rest = Buffer.alloc(0);
    while (pos > 0) {
      const n = Math.min(size, pos);
      pos -= n;
      const buf = Buffer.alloc(n);
      fs.readSync(fd, buf, 0, n, pos);
      const chunk = Buffer.concat([buf, rest]);
      let end = chunk.length;
      for (let i = chunk.lastIndexOf(10, end - 1); i >= 0; i = chunk.lastIndexOf(10, end - 1)) { yield chunk.toString('utf8', i + 1, end); end = i; if (i === 0) break; }
      rest = chunk.subarray(0, end);
    }
    if (rest.length) yield rest.toString('utf8');
  } finally { fs.closeSync(fd); }
}

/* The turn since the person's last message, read back from the end: { wrote, stepped, turn }, `stepped` whether it made
   any tool call, `turn` that message's uuid (a
   key that stays one turn's across the stops a block makes). A hook's own text (a Stop block's feedback, isMeta) and a
   tool's result are not the person: a block does not start a turn afresh. No transcript: wrote, as before. */
export async function lastTurn(transcript) {
  const { default: fs } = await import('node:fs');
  if (!transcript || !fs.existsSync(transcript)) return { wrote: true, stepped: true, turn: '' };
  let wrote = false, stepped = false;
  for (const line of linesBackward(fs, transcript)) {
    // (only a line that may be the person's or a write is parsed: the rest of a long turn, a tool's output above all,
    // is skipped unread; a person's text that names `"type":"tool_result"` is escaped in the line, so never this)
    if (line.includes('"type":"tool_result"')) continue;
    const userLine = line.includes('"user"');
    if (!userLine && (wrote || !line.includes('"tool_use"'))) continue;
    let rec;
    try { rec = JSON.parse(line); } catch { continue; }
    const content = rec.message?.content;
    if (rec.type === 'user' && person(rec)) return { wrote, stepped, turn: rec.uuid || rec.promptId || '' };
    if (wrote || rec.type !== 'assistant' || !Array.isArray(content)) continue;
    if (content.some((c) => c.type === 'tool_use')) stepped = true;
    for (const c of content) if (c.type === 'tool_use' && (written(c, rec.cwd || process.cwd()).length || /\bgit\s+(commit|push)\b|writeFileSync|open\([^)]*['"][wa]['"]/.test(c.input?.command || ''))) wrote = true;
  }
  // (no person's message in the whole file: the file is one turn)
  return { wrote, stepped, turn: 'start' };
}

/* Whether a user record is the person speaking: text or an image they sent, never a hook's text (isMeta), a compact's
   summary, or what the harness hands in on their side (a background task's notification, a local command's output). */
const MACHINE = /^\s*<(task-notification|local-command-stdout|local-command-stderr|bash-stdout|bash-stderr)>/;
function person(rec) {
  if (rec.isMeta || rec.isCompactSummary) return false;
  const content = rec.message?.content;
  const text = typeof content === 'string' ? content : Array.isArray(content) ? content.filter((c) => c.type === 'text').map((c) => c.text || '').join('\n') : '';
  if (Array.isArray(content) && !content.some((c) => c.type === 'text' || c.type === 'image')) return false;
  return !MACHINE.test(text);
}

/* What one tool call wrote: an Edit or Write target, or in a shell command a
   redirection's target or `sed -i`'s file. A path a command only names (a
   grep pattern, a cat) is not a write, which the wider targets() counts. */
export function written(c, cwd) {
  const input = c.input || {};
  // a Read names a file too; only the editing tools write one
  if (c.name !== 'Bash') return ['Edit', 'Write', 'MultiEdit', 'NotebookEdit'].includes(c.name) ? [input.file_path || input.notebook_path].filter(Boolean) : [];
  const cmd = String(input.command || '').replace(/<<-?\s*['"]?(\w+)['"]?[\s\S]*?\n\1\b/g, '');
  const base = (cmd.match(/^\s*cd\s+([^\s;&|]+)\s*&&/) || [])[1] || cwd;
  const out = [...cmd.matchAll(/(?:^|[^<0-9&])>>?\s*([^\s;&|()]+)/g)].map((m) => m[1]);
  for (const m of cmd.matchAll(/\bsed\s+-i\b[^;&|]*?\s([^\s;&|]+)\s*(?:[;&|]|$)/g)) out.push(m[1]);
  return out.filter((f) => !/^\/dev\//.test(f)).map((f) => path.resolve(base, expandHome(f)));
}

/* ── background jobs: the one reader of their life in a transcript (gates.mjs and loose-ends.mjs call these) ────────── */

/* Whether a call asks to run in the background as it is made: a shell call with run_in_background. */
export const asksBackground = (c) => c.type === 'tool_use' && c.name === 'Bash' && !!c.input?.run_in_background;

/* The id a call's result says it runs on in the background ('' for an agent launched with no id given), or null: a shell command started there, moved there by its
   timeout, a message or the person (each worded differently, after any output so far), or an agent launched async (an
   agent run in the foreground names its agentId too, with its report: only one launched async runs on). */
const SHELL_BG = /^\s*Command running in background with ID: ([\w-]+)|moved to the background \(ID: ([\w-]+)\)|manually backgrounded by user with ID: ([\w-]+)/im;
export function backgroundId(name, text) {
  const t = String(text || '');
  if (name === 'Bash') { const m = t.match(SHELL_BG); return m ? m[1] || m[2] || m[3] : null; }
  if (name === 'Agent' || name === 'Task') return /^\s*Async agent launched/.test(t) ? (t.match(/agentId: ([\w-]+)/) || [])[1] || '' : null;
  return null;
}

/* Whether a raw transcript line may say a shell job went to the background (backgroundId reads it): a cheap test
   before parsing, so a long session's every shell result is not parsed whole. */
export const mayLaunch = (line) => line.includes('in background with ID') || line.includes('to the background (ID') || line.includes('backgrounded by user with ID');

/* Whether a raw transcript line may say an agent was launched in the background (backgroundId reads it). */
export const mayAgentLaunch = (line) => line.includes('Async agent launched');

/* Whether a raw transcript line may say a background job ended (backgroundEnds reads it): a cheap test before parsing. */
export const mayEnd = (line) => line.includes('<task-notification>') || line.includes('Subagent hand-back');

/* The background jobs a text says have ended: [{ task, use }], from each task notification whose status is not
   `running` (its task id and its call's tool-use id) and each subagent's hand-back (its agent id). The text may be a
   record's raw JSON line, its newlines escaped. */
export function backgroundEnds(text) {
  const t = String(text || ''), out = [];
  for (const m of t.matchAll(/<task-notification>([\s\S]*?)(?:<\/task-notification>|$)/g)) {
    const b = m[1], status = (b.match(/<status>(\w+)<\/status>/) || [])[1];
    if (status === 'running') continue;
    out.push({ task: (b.match(/<task-id>([\w-]+)<\/task-id>/) || [])[1] || null, use: (b.match(/<tool-use-id>([^<]+)<\/tool-use-id>/) || [])[1] || null });
  }
  for (const m of t.matchAll(/agent-message from=\\?"([\w-]+)\\?">(?:\\n|\s)*\[Subagent hand-back\]/g)) out.push({ task: m[1], use: null });
  return out;
}

/* What each task notification in a text says of how its job ended: [{ status, task, summary, body }], `task` its task id (an agent's, its agent id), `body` the whole
   notification (its result included), for loose-ends.mjs failureCheck. */
export function backgroundOutcomes(text) {
  return [...String(text || '').matchAll(/<task-notification>([\s\S]*?)(?:<\/task-notification>|$)/g)].map(([, b]) => ({ status: (b.match(/<status>(\w+)<\/status>/) || [])[1] || '', task: (b.match(/<task-id>([^<]+)<\/task-id>/) || [])[1] || '', summary: (b.match(/<summary>([\s\S]*?)<\/summary>/) || [])[1] || '', body: b }));
}

/* Whether an item is this session's: a file item only when the session wrote
   the file (matched by its repo-relative path), every other line always. */
export function isOwn(key, own, repoDirs = {}) {
  const [, kind, file] = key.split('|');
  if (!own) return true;
  /* A repo the session never wrote in is another session's, every line of it
     (13 Oct: a read-only question was blocked by another project's parity rulings). */
  const dir = repoDirs[key.match(/^([^|:]+)/)[1]];
  if (dir && ![...own].some((f) => f === dir || f.startsWith(dir + '/'))) return false;
  if (kind !== 'uncommitted') return true;
  return [...own].some((f) => f === file || f.endsWith('/' + file));
}

/* The files this session wrote that are still uncommitted, by repo: { repo: [relative path…] }. Only its own paths, as
   git reports them now: a file it wrote and then saw committed (by itself or anyone) and that is changed again since is
   another session's, since ownFiles cannot tell every commit's files (`git -C x commit`, `git add a && git commit`). */
export async function ownUncommitted(transcript, repos) {
  const { default: fs } = await import('node:fs');
  const { execFileSync } = await import('node:child_process');
  const out = {};
  if (!transcript || !fs.existsSync(transcript)) return out;
  const last = new Map(); // file → when this session last wrote it
  for (const line of transcriptLines(fs, transcript)) {
    if (!line.includes('"tool_use"')) continue;
    let rec; try { rec = JSON.parse(line); } catch { continue; }
    for (const c of rec.message?.content || []) if (c.type === 'tool_use') for (const f of written(c, rec.cwd || process.cwd())) last.set(f, Date.parse(rec.timestamp) || 0);
  }
  // and what its scripts wrote (python, cp, a generator), which the gates find on disk and the transcript never shows
  try {
    const { scriptWritten } = await import('./gates.mjs');
    for (const [f, t] of Object.entries(scriptWritten(path.basename(transcript).replace(/\.jsonl$/, '')))) last.set(f, Math.max(last.get(f) || 0, t));
  } catch { /* no gates state: the transcript's writes alone */ }
  // macOS folders are case-insensitive: ~/projects/toolkit is ~/Projects/toolkit
  const fold = process.platform === 'darwin' ? (x) => x.toLowerCase() : (x) => x;
  // a session's own worktree (.claude/worktrees/<work>) is a repo of its own; a background subagent's (agent-<id>) is
  // the subagent's, merged by the session
  const trees = new Set();
  for (const f of last.keys()) for (const repo of repos) {
    const m = fold(f).startsWith(fold(repo + path.sep)) && f.slice(repo.length + 1).match(/^\.claude\/worktrees\/([^/]+)\//);
    if (m && !m[1].startsWith('agent-')) trees.add(path.join(repo, '.claude', 'worktrees', m[1]));
  }
  for (const repo of [...repos, ...trees]) {
    const mine = [...last.keys()].filter((f) => fold(f).startsWith(fold(repo + path.sep)) && !/\/\.claude\/worktrees\//.test(f.slice(repo.length))).map((f) => [f, repo + f.slice(repo.length)]);
    if (!mine.length) continue;
    const g = (args) => execFileSync('git', ['-C', repo, '--literal-pathspecs', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    let st = '';
    try { st = g(['status', '--porcelain', '-z', '-unormal', '--', ...mine.map(([, f]) => path.relative(repo, f))]); } catch { continue; }
    const loose = [];
    const parts = st.split('\0');
    for (let i = 0; i < parts.length; i++) {
      const e = parts[i];
      if (e.length < 4) continue;
      if (/[RC]/.test(e.slice(0, 2))) i++; // a rename's source path follows
      const rel = e.slice(3);
      const wrote = mine.find(([, f]) => fold(path.relative(repo, f)) === fold(rel))?.[0];
      let committed = 0;
      try { committed = Date.parse(g(['log', '-1', '--format=%cI', '--', rel]).trim()) || 0; } catch { /* never committed */ }
      if (wrote && !(committed > last.get(wrote))) loose.push(rel);
    }
    if (loose.length) out[repo] = loose;
  }
  // a file another session wrote after this one's last write is that session's now (this one reverted or stashed it)
  const all = Object.entries(out).flatMap(([r, fs_]) => fs_.map((f) => path.join(r, f)));
  if (all.length) {
    const self = path.basename(transcript).replace(/\.jsonl$/, '');
    const { lastWrites } = await import('./owners.mjs');
    const later = await lastWrites(all, { except: self });
    const mineAt = (abs) => [...last].find(([f]) => fold(f) === fold(abs))?.[1] || 0;
    for (const [r, fs_] of Object.entries(out)) { out[r] = fs_.filter((f) => !(later[path.join(r, f)] > mineAt(path.join(r, f)))); if (!out[r].length) delete out[r]; }
  }
  return out;
}
