/*
 * tools/claude-hooks/clear-prune.mjs — one session per name across /clear.
 *
 * /clear starts a new session file that keeps the old one's name, so a project's
 * one main session (the maintainer's rule) showed up six times in the picker
 * (2026-11-28). The new transcript's `derived-from` record names the session it
 * was cleared from; when that session carries the same name, its folder
 * (subagents, tool results) and then its transcript go to the Trash, so the
 * picker lists one session per name. The project's memory/ folder is never
 * touched: only a uuid's own file and folder move. A session with no name, or
 * another name, is left alone. It runs in every project the hooks are installed
 * for, as the duplicates do.
 *
 * Once a session: a marker in the state folder ends it, so a later prompt never
 * rereads a large transcript, and a session restored from the Trash by hand
 * stays restored. pruneStubs takes any name's stub a /clear left unprompted.
 * A parent still open in another terminal that writes again leaves an untitled
 * stub behind: not handled. TOOLKIT_TRASH moves the Trash (tests).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { stateDir } from './state-dir.mjs';
import { running } from '../memory-check/sessions.mjs';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

// the start and the end of a file, enough for its first records and its latest title
function ends(file, size = 256 * 1024) {
  const fd = fs.openSync(file, 'r');
  try {
    const { size: n } = fs.fstatSync(fd);
    const read = (at, len) => { const b = Buffer.alloc(len); fs.readSync(fd, b, 0, len, at); return b.toString('utf8'); };
    return n <= 2 * size ? read(0, n) : read(0, size) + '\n' + read(n - size, size);
  } finally { fs.closeSync(fd); }
}

// the last record of a type in a JSONL text
function last(text, type) {
  let found = null;
  for (const line of text.split('\n')) {
    if (!line.includes(`"type":"${type}"`)) continue;
    try { const r = JSON.parse(line); if (r.type === type) found = r; } catch { /* a torn line */ }
  }
  return found;
}

/* Moves the session this one was cleared from to the Trash; returns where it went, or null. */
export function pruneParent(transcript) {
  if (!transcript) return null;
  const self = path.basename(transcript, '.jsonl');
  const marker = path.join(stateDir(), `toolkit-clear-${self}`);
  if (fs.existsSync(marker)) return null;
  let head;
  try { head = ends(transcript); } catch { return null; }
  const from = last(head, 'derived-from');
  // no record yet: tried again at the next prompt, unless the session is under way, which means it never comes
  if (!from) { if (head.includes('"type":"user"')) fs.writeFileSync(marker, ''); return null; }
  fs.writeFileSync(marker, '');
  const parent = from.sessions?.find((s) => s.via === 'clear')?.id;
  const title = last(head, 'custom-title')?.customTitle;
  if (!parent || !title || !UUID.test(parent) || parent === self) return null;
  const dir = path.dirname(transcript);
  const file = path.join(dir, `${parent}.jsonl`);
  let text;
  try { text = ends(file); } catch { return null; }
  if (last(text, 'custom-title')?.customTitle !== title) return null;
  return trash(dir, parent, title);
}

// a session's folder (subagents, tool results), then its transcript, into the Trash under its name
function trash(dir, id, title) {
  const label = title.replace(/[^\w .-]/g, '').replace(/^\.+/, '').slice(0, 60);
  let to = path.join(process.env.TOOLKIT_TRASH || path.join(os.homedir(), '.Trash'), `${label} ${id}`.trim());
  if (fs.existsSync(to)) to += ` ${Date.now()}`; // an earlier copy in the Trash is never overwritten
  fs.mkdirSync(to, { recursive: true });
  // the folder first: a failed move leaves the transcript, and the session in the picker, whole
  const folder = path.join(dir, id);
  if (fs.existsSync(folder)) fs.renameSync(folder, path.join(to, id));
  fs.renameSync(path.join(dir, `${id}.jsonl`), path.join(to, `${id}.jsonl`));
  return to;
}

const NAMING = new Set(['custom-title', 'agent-name']);

/* A /clear followed by /resume or by quitting, before any prompt, leaves the new session as a stub: its
   name and nothing else, listed in the picker beside the real one (2026-11-30). At any session's start or
   prompt, a stub of any name goes to the Trash when a transcript with more than names carries the same
   name: it holds nothing to lose, and the name stays. Checking only the calling session's own name left a
   stub until that name's next prompt, after a checkout then /clear, for hours (2026-12-04). A stub open now
   (~/.claude/sessions) or under a minute old is left: another terminal is still on it. Returns where each went. */
export function pruneStubs(transcript) {
  if (!transcript) return [];
  const self = path.basename(transcript, '.jsonl');
  const dir = path.dirname(transcript);
  const stubs = new Map(); // id -> name
  const named = new Set(); // names a real transcript carries
  for (const name of fs.readdirSync(dir)) {
    const id = name.slice(0, -'.jsonl'.length);
    if (!name.endsWith('.jsonl') || !UUID.test(id)) continue;
    const file = path.join(dir, name);
    try {
      const st = fs.statSync(file);
      if (st.size > 4096) { const t = last(ends(file), 'custom-title')?.customTitle; if (t) named.add(t); continue; }
      const records = fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
      const t = records.filter((r) => r.type === 'custom-title').at(-1)?.customTitle;
      if (!t) continue;
      if (!records.every((r) => NAMING.has(r.type))) { named.add(t); continue; }
      if (id !== self && Date.now() - st.mtimeMs >= 60_000) stubs.set(id, t);
    } catch { /* a torn or unreadable file: left alone */ }
  }
  const live = new Set(running());
  const moved = [];
  for (const [id, t] of stubs) {
    if (!named.has(t) || live.has(id)) continue;
    try { moved.push(trash(dir, id, t)); } catch { /* left for the next start */ }
  }
  return moved;
}
