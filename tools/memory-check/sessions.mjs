#!/usr/bin/env node
/*
 * tools/memory-check/sessions.mjs — a project's Claude Code sessions, for /checkout (--own) and /checkout --prune: each one's name (the
 * last `custom-title` line /rename or `claude -n` wrote into its transcript), age and whether it is live.
 * A project keeps one named main session (the toolkit a few); an unnamed one is a side session, and once
 * it is older than limits.json's sessionDays and not live, --prune deletes its transcript and its folder.
 * An older copy of a name (a /clear keeps the name) is a side session at any age: the newest of each name
 * is the main one, so each main session needs a name of its own. The newest named session, a live one, one named by --keep and the memory folder are
 * never touched. A transcript with no conversation (Claude Code's exit records, written after a prune or a /clear took
 * it) and an unnamed headless run's (`claude -p`) are stale at any age unless open, with --own too.
 *
 *   node tools/memory-check/sessions.mjs [--folder <project dir>] [--root <dir>] [--keep <session id>] [--own] [--prune]
 *
 * --own narrows it to the --keep session's own older copies, for a plain /checkout: a /clear files the session
 * under a new id with the same name, so each checkout-then-clear leaves one behind.
 *
 * --folder defaults to the current directory: the folder the session was launched in (a worktree with no
 * sessions of its own reads its main checkout's). Claude Code files sessions under that path with every character but a letter or digit made "-". A session open
 * now (~/.claude/sessions) counts as live however idle. Claude Code's own cleanupPeriodDays sweep deletes every
 * session past its age, named or not; this one deletes only side sessions and cost-only stubs, sooner.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { LIMITS, ROOT, folderName } from './check.mjs';
import { transcriptLines } from '../claude-hooks/stop-items.mjs';

const DAY = 864e5;

/* The title a transcript last carries, or null: /rename appends, so the last one wins. Read in blocks, as a
   transcript can pass the longest string Node holds. */
function title(file) {
  let name = null;
  for (const line of transcriptLines(fs, file)) {
    const m = /^\{"type":"custom-title","customTitle":"((?:[^"\\]|\\.)*)"/.exec(line);
    if (m) name = JSON.parse(`"${m[1]}"`);
  }
  return name;
}

/* The sessions Claude Code has open now, whatever their transcript's age: ~/.claude/sessions/<pid>.json
   for each running process. */
export function running(dir = path.join(os.homedir(), '.claude', 'sessions')) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => /^\d+\.json$/.test(f)).flatMap((f) => {
    try {
      const s = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
      try { process.kill(s.pid, 0); } catch (e) { if (e.code !== 'EPERM') throw e; } // EPERM: alive, another user's
      return [s.sessionId];
    } catch { return []; }
  });
}

/* Where a project's sessions are filed: Claude Code files a session by the folder it was launched in, so that
   folder's own; a worktree's root with none falls back to its main checkout's, where a session that later
   moved into the worktree is filed. A subfolder never falls back. */
export function sessionDir(dir, root = ROOT) {
  const own = path.join(root, folderName(fs.realpathSync(dir)));
  if (fs.existsSync(own) && fs.readdirSync(own).some((f) => f.endsWith('.jsonl'))) return own;
  try {
    const top = execFileSync('git', ['-C', dir, 'rev-parse', '--path-format=absolute', '--show-toplevel', '--git-common-dir'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim().split('\n');
    // a worktree's common dir is <main>/.git; a submodule's or a plain repo's tells us nothing new
    if (fs.realpathSync(dir) === fs.realpathSync(top[0]) && path.basename(top[1]) === '.git' && path.dirname(top[1]) !== top[0]) return path.join(root, folderName(fs.realpathSync(path.dirname(top[1]))));
  } catch { /* not a repo */ }
  return own;
}

/* Whether a transcript holds no conversation: no user or assistant line, read only when small. Claude Code writes its
   cost record and data-flow records into a session's file at the process's exit, after a prune or a /clear took the
   transcript (2026-12-17: eight such in the toolkit's folder, round-trip's and toolkit-kb's former ids among them,
   each listed as an unnamed session because a data-flow line hid it from a cost-only test). */
export function costOnly(file) {
  try {
    if (fs.statSync(file).size > 65536) return false;
    const lines = fs.readFileSync(file, 'utf8').split('\n').filter((l) => l.trim());
    return lines.length > 0 && !lines.some((l) => /^\{"(?:parentUuid|type":"(?:user|assistant)")/.test(l));
  } catch { return false; }
}

/* Whether a transcript is a headless run's (`claude -p`, entrypoint sdk-cli): a script's or a session's subprocess,
   never resumed by a person, so a side session at any age once past the live window. */
export function headless(file) {
  try {
    const fd = fs.openSync(file, 'r'), buf = Buffer.alloc(65536), n = fs.readSync(fd, buf, 0, buf.length, 0); fs.closeSync(fd);
    return /"entrypoint":"sdk-(?:cli|ts|py)"/.test(buf.toString('utf8', 0, n));
  } catch { return false; }
}

export function sessions(dir, { now = Date.now(), keep = [], open = running(), own = false } = {}) {
  if (!fs.existsSync(dir)) return [];
  const list = fs.readdirSync(dir).filter((f) => f.endsWith('.jsonl')).map((f) => {
    const file = path.join(dir, f), id = f.replace(/\.jsonl$/, '');
    const mtime = fs.statSync(file).mtimeMs;
    const s = { id, file, mtime, name: title(file), days: Math.floor((now - mtime) / DAY), live: now - mtime < LIMITS.liveMinutes * 6e4 || open.includes(id), kept: keep.includes(id) };
    // (a transcript holding only Claude Code's cost record has no conversation: its process wrote it at exit, after
    // a prune had taken the transcript (2026-12-16: four such on two machines, listed as unnamed sessions to resume).
    // It goes at any age unless open)
    // (past the live window too: a session just begun is not yet in ~/.claude/sessions)
    s.empty = now - mtime > LIMITS.liveMinutes * 6e4 && !s.name && (costOnly(file) || headless(file)); // a name is kept, even on no conversation
    s.stale = !s.kept && !open.includes(id) && (s.empty || (!s.name && !s.live && now - mtime > LIMITS.sessionDays * DAY));
    return s;
  }).sort((a, b) => b.mtime - a.mtime); // newest first, by the moment, not the day
  // newest first: a later session under a name already seen is an older copy of it
  const seen = new Set();
  for (const s of list) {
    if (!s.name) continue;
    if (seen.has(s.name) && !s.live && !s.kept) { s.stale = true; s.copy = true; }
    seen.add(s.name);
  }
  // own: only the kept session's older copies, the transcripts its /clear left under its name
  if (own) {
    const me = list.find((s) => s.kept);
    // a recent write is no shield here: the copy was last written at the /clear itself; only an open one stays
    for (const s of list) { s.copy = !!me?.name && !s.kept && s.name === me.name && s.mtime < me.mtime && !open.includes(s.id); s.stale = s.copy || (s.empty && !s.kept && !open.includes(s.id)); }
  }
  return list;
}

export function prune(list) {
  const gone = [];
  for (const s of list.filter((x) => x.stale)) {
    fs.rmSync(s.file, { force: true });
    fs.rmSync(s.file.replace(/\.jsonl$/, ''), { recursive: true, force: true });
    gone.push(s.id);
  }
  return gone;
}

const isMain = () => { try { return !!process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url); } catch { return false; } };
if (isMain()) {
  const argv = process.argv.slice(2);
  const arg = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
  const project = fs.realpathSync(arg('--folder') || process.cwd());
  const dir = sessionDir(project, arg('--root') || ROOT);
  const list = sessions(dir, { keep: arg('--keep') ? [arg('--keep')] : [], own: argv.includes('--own') });
  console.log(`sessions in ${dir}`);
  if (!list.length) { console.log(`sessions: none for ${project}`); process.exit(0); }
  const me = list.find((s) => s.kept);
  if (argv.includes('--own') && !me) console.log(`sessions: --own: no session ${arg('--keep')} in ${dir}`);
  else if (argv.includes('--own') && !me.name) console.log('sessions: --own: this session has no name, so nothing is its copy');
  for (const s of list) console.log(`${s.id.slice(0, 8)}  ${(s.name || '(unnamed)').padEnd(20)} ${String(s.days).padStart(3)}d${s.live ? '  live' : ''}${s.kept ? '  this session' : ''}${s.stale ? (s.copy ? '  stale (older copy)' : s.empty ? '  stale (cost record only)' : '  stale') : ''}`);
  const named = list.filter((s) => s.name && !s.stale).length;
  const copies = list.filter((s) => s.stale && s.copy).length, side = list.filter((s) => s.stale && !s.copy).length;
  if (argv.includes('--prune')) { prune(list); console.log(`sessions: ${side} stale side session(s) and ${copies} older copies deleted; ${named} named kept`); }
  else console.log(`sessions: ${list.length}, ${named} named kept, ${side} stale, ${copies} older copies${side + copies ? ' (--prune deletes them)' : ''}${named ? '' : '; none named: /rename the main one'}`);
}
