/*
 * tools/claude-hooks/clear-prune.mjs — one session per name.
 *
 * /clear starts a new session file that keeps the old one's name, and a session
 * started with a name an older one holds does too, so a project's one main
 * session (the maintainer's rule) showed up six times in the picker (2026-11-28),
 * and twice after a checkout then /clear (2026-12-04). pruneSiblings moves every
 * other copy of the running session's name, its folder (subagents, tool results)
 * and then its transcript, to the Trash; pruneStubs moves any name's stub (the
 * name and nothing else) once a real transcript carries that name. The project's
 * memory/ folder is never touched: only a uuid's own file and folder move. A
 * session with no name, another name, one open now or one written in the last
 * minute is left alone. It runs in every project the hooks are installed for, as
 * the duplicates do. Nothing is deleted: the Trash gives it back.
 *
 * At a start from /clear, its parent goes at once (pruneSiblings' cleared). A pass that defers a copy tries again by itself a minute later (retryLater):
 * waiting for the next prompt left a /clear's parent in the picker for the hour
 * the session sat idle (2026-12-04).
 *
 * A parent still open in another terminal that writes again leaves an untitled
 * stub behind: not handled. TOOLKIT_TRASH and TOOLKIT_SESSIONS_DIR move the Trash and
 * the list of open sessions, TOOLKIT_PRUNE_DELAY the retry's wait in ms (tests).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { stateDir } from './state-dir.mjs';
import { running } from '../memory-check/sessions.mjs';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

// the name a transcript carries now: the last title in its final 256 KB, where Claude Code re-writes it as the
// session goes on; null when that window holds none, as a /rename further back may have changed it
function titleNow(file, size = 256 * 1024) {
  const fd = fs.openSync(file, 'r');
  try {
    const n = Math.min(size, fs.fstatSync(fd).size);
    const b = Buffer.alloc(n);
    fs.readSync(fd, b, 0, n, fs.fstatSync(fd).size - n);
    return last(b.toString('utf8'), 'custom-title')?.customTitle ?? null;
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

/* Moves every other copy of this session's name to the Trash; returns where each went. A /clear files the
   session under a new id with the same name, and a session started with the name (claude -n, /rename)
   while an older one holds it does too, so the picker listed each name twice (2026-12-04). The newest
   name-holder is not always the one in use: the user may resume an older one. So the session running now
   keeps the name, and every other transcript of it goes: none open now (~/.claude/sessions), none written
   in the last minute (another terminal may be opening it). Once a name: a marker holding it ends the work
   after a pass that deferred nothing, so a copy restored from the Trash by hand stays restored, and a later
   /rename runs it again. A transcript whose last 256 KB holds no title is left: its name is not known.
   cleared (a start from /clear): the copy of the name written last is the /clear's own parent (left if open now),
   which no other terminal is opening, so the minute's guard does not hold it: deferred, it stayed in a picker
   opened 9 s after the /clear until the retry (2026-12-10). */
export function pruneSiblings(transcript, { cleared = false } = {}) {
  if (!transcript) return [];
  const self = path.basename(transcript, '.jsonl');
  const marker = path.join(stateDir(), `toolkit-clear-${self}`);
  let title;
  try { title = titleNow(transcript); } catch { return []; }
  if (!title) return []; // unnamed yet: a /rename may come, tried again at the next prompt
  try { if (fs.readFileSync(marker, 'utf8') === title) return []; } catch { /* no pass yet under this name */ }
  const dir = path.dirname(transcript);
  const live = new Set(running(process.env.TOOLKIT_SESSIONS_DIR));
  const moved = [];
  let deferred = false;
  const copies = [];
  for (const name of fs.readdirSync(dir)) {
    const id = name.slice(0, -'.jsonl'.length);
    if (!name.endsWith('.jsonl') || !UUID.test(id) || id === self) continue;
    const file = path.join(dir, name);
    try { if (titleNow(file) === title) copies.push({ id, at: fs.statSync(file).mtimeMs }); } catch { deferred = true; }
  }
  const parent = cleared ? [...copies].sort((a, b) => b.at - a.at)[0]?.id : null; // open now, it still stays
  for (const { id, at } of copies) {
    try {
      if (live.has(id) || (id !== parent && Date.now() - at < 60_000)) { deferred = true; continue; }
      moved.push(trash(dir, id, title));
    } catch { deferred = true; }
  }
  if (!deferred) fs.writeFileSync(marker, title);
  moved.deferred = deferred;
  return moved;
}

/* A deferred pass, run again once its one-minute guard has passed, in a detached process so the hook returns
   at once: a /clear's parent is always written in the minute before the new session starts, so the start pass
   defers it, and the next prompt may be hours away. Tried once; a copy still deferred waits for a prompt. */
export function retryLater(transcript) {
  const wait = process.env.TOOLKIT_PRUNE_DELAY || '65000';
  spawn(process.execPath, [fileURLToPath(import.meta.url), 'later', wait, transcript], { detached: true, stdio: 'ignore' }).unref();
}

const run = (() => { try { return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } })();
if (run && process.argv[2] === 'later') {
  setTimeout(() => {
    try { pruneSiblings(process.argv[4]); } catch { /* the next prompt tries again */ }
    try { pruneStubs(process.argv[4]); } catch { /* the next prompt tries again */ }
  }, Number(process.argv[3]));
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

// what a conversation holds: a transcript with none of these is a stub, whatever else Claude Code writes at a start
// (2026-12-05: `claude --resume <name>` wrote mode and session-owner records beside the name, and its stub stayed in
// the picker beside the real session, read as more than names)
const CONTENT = new Set(['user', 'assistant', 'summary']);

/* A /clear followed by /resume or by quitting, before any prompt, and `claude --resume <name>` itself (it
   names its new session before the picker opens), leave the new session as a stub: its name and no message, listed in the picker beside the real one (2026-11-30). At any session's start or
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
      if (st.size > 4096) { const t = titleNow(file); if (t) named.add(t); continue; }
      const records = fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
      const t = records.filter((r) => r.type === 'custom-title').at(-1)?.customTitle;
      if (!t) continue;
      if (records.some((r) => CONTENT.has(r.type))) { named.add(t); continue; }
      if (id !== self && Date.now() - st.mtimeMs >= 60_000) stubs.set(id, t);
    } catch { /* a torn or unreadable file: left alone */ }
  }
  const live = new Set(running(process.env.TOOLKIT_SESSIONS_DIR));
  const moved = [];
  for (const [id, t] of stubs) {
    if (!named.has(t) || live.has(id)) continue;
    try { moved.push(trash(dir, id, t)); } catch { /* left for the next start */ }
  }
  return moved;
}
