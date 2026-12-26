#!/usr/bin/env node
/*
 * The measuring lock, a few slots wide (slots()): a long run (bin/check, eval.mjs --self/--second/--draw, from-code) holds it, niced, so two
 * never share the machine. bin/check took 10+ minutes beside a parallel measure, and 8 beside a second bin/check
 * (2026-11-20). A waiter says who holds it, and keeps waiting; a long holder gives its slot to a waiter between pieces
 * of work (yieldIfWanted), so none keeps one for hours.
 *
 *   node tools/shared/lock.mjs --run <what> -- <command…>   wait for the lock, run the command niced, release
 *   node tools/shared/lock.mjs --who                        who holds it, or "free"
 *
 * A kernel file lock (flock, through python3, which bin/check already needs), held by a small child process for as
 * long as the holder lives: the system releases it when the holder exits or dies, so there is no stale lock and no
 * takeover to race (a folder lock with a pid check had three, found by review on 2026-11-20). holder.json beside it
 * only says who holds it; whether anyone does is asked of the lock itself. A child of a holder (TOOLKIT_LOCK_HELD in
 * its environment) never waits: bin/check's suites run from-code. The lock lives in the toolkit's common .git, one
 * path for a sandboxed session, a terminal and a linked worktree; TOOLKIT_LOCK_DIR moves it (the tests). Where it
 * cannot be taken (no python3, a folder it cannot write) the run goes ahead unlocked and says so. Apart from the slots, a
 * lock per key (holdKey): a draw holds its Figma file's, so two draws into one file run in turn and others side by side.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const TOOLKIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
// the common .git, so a run in a linked worktree (.claude/worktrees/agent-*) shares the main checkout's lock
const common = () => { try { return path.resolve(TOOLKIT, execFileSync('git', ['-C', TOOLKIT, 'rev-parse', '--git-common-dir'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()); } catch { return os.tmpdir(); } };
export const lockDir = () => process.env.TOOLKIT_LOCK_DIR || common();
/* A few slots, not one: a long run takes any free slot, so parallel sessions and agents measure side by side without
   overloading the machine, and none has reason to move the lock aside (agents given their own TOOLKIT_LOCK_DIR ran
   five measures at once and doubled the load, 2026-11-21). One slot per four cores (a measure runs about four jobs);
   TOOLKIT_LOCK_SLOTS sets it (the tests: 1). A full bin/check now runs two steps at once, up to two of them Chromes
   (bin/check's LIMITS): measured 2026-11-24, it used 1.1 cores on average (551 CPU-s in 500 s) against 0.5 serial
   (498 in 936 s), still under a slot's four, so the slot count stays. Slot 0 keeps the old file names. */
/* bin/check and bin/land take slot 0 alone (`first`): land rebases and pushes in one shared worktree, and a queued
   check takes the answer of the same tree's run before it, so both need their kind one at a time; measures take any slot. */
export const slots = () => Math.max(1, +process.env.TOOLKIT_LOCK_SLOTS || Math.floor(os.cpus().length / 4));
/* At most `n` of the calls run at once, the rest queued in order. */
export function limiter(n) {
  let running = 0;
  const waiting = [];
  const next = () => { if (running >= n || !waiting.length) return; running++; const { f, ok, no } = waiting.shift(); f().then(ok, no).finally(() => { running--; next(); }); };
  return (f) => new Promise((ok, no) => { waiting.push({ f, ok, no }); next(); });
}
const lockFile = (i = 0) => path.join(lockDir(), `toolkit-measure${i ? `.${i}` : ''}.flock`);
const infoFile = (i = 0) => path.join(lockDir(), `toolkit-measure${i ? `.${i}` : ''}.holder.json`);
/* The short slot, apart from the measuring slots: a short read (eval.mjs --self/--second of one component, no panel,
   eval.mjs shortRead) or a quick check (check-cache.mjs) takes it first (hold short), so it never queues behind a check, a land or a panel read (2026-12-18:
   a one-component eval waited 20+ min behind a land's bin/check and panel reads). Held, the short read takes instead any
   measuring slot but slot 0 the measure rules would give it (below: an older measure waiter first, the probe grace),
   whichever of them frees first; never slot 0, since it yields to no one and a check or land arriving after it would
   wait out the whole read (review, 2026-12-19): one short read ran 16 min, and the next waited 12+ min
   for the short slot while measuring slots 0, 1 and 2 were all free (2026-12-19). An older measure waiter keeps it from
   the measuring slots, never from the short slot. Holding, it yields to no one; waiting, its note is a file apart
   (short-want-<pid>.json), which no holder or measure reads as a want and only longWaits and lockWaits do. holder.json says the slot taken (`slot`: a number, or 'short') and `short`. */
const shortFile = (f = 'flock') => path.join(lockDir(), `toolkit-measure.short.${f === 'flock' ? 'flock' : 'holder.json'}`);
const shortHolder = () => { if (spawnSync('python3', ['-c', TRY, shortFile()], { stdio: 'ignore' }).status !== 1) return null;
  try { return JSON.parse(fs.readFileSync(shortFile('info'), 'utf8')); } catch { return { pid: 0, what: 'a short read', at: Date.now() }; } };

// try: exit 0 when free (taken and let go at once), 1 when held, 2 when it cannot be opened
const TRY = 'import fcntl,sys\ntry: f=open(sys.argv[1],"a")\nexcept Exception: sys.exit(2)\ntry: fcntl.flock(f,fcntl.LOCK_EX|fcntl.LOCK_NB)\nexcept OSError: sys.exit(1)\n';
// hold: "busy" when it must wait, "held" once it holds, then keep it until stdin closes (the holder gone)
// the note (argv[2] into argv[3]) is written under the lock, before "held", so a waiter never reads the last holder's
// argv: the note, then lock file and note file per slot; the first slot free is taken, else every slot is tried again each second
// a measure (D set) never takes slot 0 (info file Z) while a check or land (a live want note with first) waits for it
// nor on its first five passes, 0.2 s apart: a probe (holder, --who) holds a slot for a moment, so slot 0 is open to a
// measure from about 1.8 s (CI, 2026-12-16: a measure took slot 0 beside a probe of slot
// 1; 2026-12-18, a land under load: one retry 0.2 s later still met the probe, and the measure took slot 0)
// a measure takes no slot while an older measure waits (a live want note, not first, with an earlier `at`): slots go to
// waiters oldest first, and a holder that yields queues behind them (2026-12-18: a slot given up went to whichever waiter
// asked first, and a 2-component read waited 75 min behind later ones); the short slot (info file *.short.holder.json)
// is kept from no one by an older waiter
// with D set, the note written gains `slot`, the slot taken: 'short', or its number from the lock file's name
export const HOLD = 'import fcntl,sys,time,glob,json,os\nn=sys.argv[1]; D=sys.argv[2]; Z=sys.argv[3]; p=sys.argv[4:]; fs=[]\nfor i in range(0,len(p),2):\n  try: fs.append((open(p[i],"a"),p[i+1]))\n  except Exception: pass\nif not fs:\n  print("nolock",flush=True); sys.exit(0)\nme=json.loads(n)\ndef older():\n  for g in glob.glob(os.path.join(D,"want-*.json")):\n    try:\n      w=json.load(open(g))\n      if w.get("first") or w["pid"]==me["pid"] or time.time()-os.path.getmtime(g)>180 or (w["at"],w["pid"])>(me["at"],me["pid"]): continue\n      os.kill(int(w["pid"]),0); return True\n    except PermissionError: return True\n    except Exception: pass\n  return False\ndef landing():\n  for g in glob.glob(os.path.join(D,"want-*.json")):\n    try:\n      w=json.load(open(g))\n      if not w.get("first") or time.time()-os.path.getmtime(g)>180: continue\n      os.kill(int(w["pid"]),0); return True\n    except PermissionError: return True\n    except Exception: pass\n  return False\nsaid=False; tries=0; PROBE=5\nwhile True:\n  wait=D and older()\n  for f,w in fs:\n    if wait and not w.endswith(".short.holder.json"): continue\n    if D and w==Z and (landing() or (tries<PROBE and len(fs)>1)): continue\n    try: fcntl.flock(f,fcntl.LOCK_EX|fcntl.LOCK_NB)\n    except OSError: continue\n    b=os.path.basename(p[p.index(w)-1]).split(".")\n    try: open(w,"w").write(json.dumps(dict(me,slot="short" if "short" in b else (int(b[1]) if len(b)==3 else 0))) if D else n)\n    except Exception: pass\n    print("held "+p[p.index(w)-1],flush=True); sys.stdin.read(); sys.exit(0)\n  tries+=1\n  if not said: print("busy",flush=True); said=True\n  if tries<PROBE and D and len(fs)>1: time.sleep(0.2); continue\n  time.sleep(1)\n';

/* The live session's name, from Claude Code's registry (~/.claude/sessions/<pid>.json), else its id. */
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
export function sessionName(id, dir = path.join(os.homedir(), '.claude', 'sessions')) {
  if (!id) return '';
  try {
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
      const s = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
      if (s.sessionId === id && alive(s.pid)) return `${s.name || 'unnamed'} (session ${id.slice(0, 8)})`;
    }
  } catch { /* no registry: the id alone */ }
  return `session ${id.slice(0, 8)} (not running)`;
}

// the running session's name alone, '' when unnamed or not running (reports' due reads it to match a route)
export function nameOf(id, dir) {
  const s = sessionName(id, dir);
  return / \(session [0-9a-f]{8}\)$/.test(s) && !/^unnamed \(/.test(s) ? s.replace(/ \(session [0-9a-f]{8}\)$/, '') : '';
}

/* Who a new run would wait for: the earliest holder { pid, what, session, at } when every slot is held, or null when one
   is free (asked of the locks, not of the notes). */
// a measure tries slot 0 last, so it leaves checks and lands their slot while another is free
const order = (first) => (first ? [0] : [...Array.from({ length: slots() - 1 }, (_, i) => i + 1), 0]);
export function holder({ first = false } = {}) {
  const held = [];
  for (let i = 0; i < (first ? 1 : slots()); i++) {
    const s = spawnSync('python3', ['-c', TRY, lockFile(i)], { stdio: 'ignore' }).status;
    if (s === 2) continue; // a slot that cannot be opened is skipped, as hold() skips it
    if (s !== 1) return null;
    try { held.push(JSON.parse(fs.readFileSync(infoFile(i), 'utf8'))); } catch { held.push({ pid: 0, what: 'a run', at: Date.now() }); }
  }
  return held.sort((a, b) => a.at - b.at)[0] || null;
}
/* The waits for the measuring lock longer than `min` minutes, one line each, oldest first: who waits (its want note),
   since when, and for whom, read of the lock now (holder), for bin/status and the closing pass. */
export function longWaits(min = 10, now = Date.now()) {
  const ws = waiters().sort((a, b) => a.at - b.at), late = (w) => now - w.at > min * 60000, long = ws.filter(late);
  // (a short waiter is named too, for the short slot's holder: report 6952a768, a quick check's long wait was said nowhere)
  const shorts = waiters({ short: true }).filter(late), sh = shorts.length ? shortHolder() : null;
  const held = { true: long.some((w) => w.first) && holder({ first: true }), false: long.some((w) => !w.first) && holder() };
  // no holder: a slot is kept for a waiting check or land (slot 0), or for an older measure, or is changing hands now
  const kept = (w) => { const k = (!w.first && ws.find((x) => x.first)) || (!w.first && ws.find((x) => !x.first && x.at < w.at));
    return k ? `a slot kept for ${describe(k)}` : 'a slot changing hands now'; };
  const whom = (w) => (w.short ? (sh ? `${describe(sh)} in the short slot` : 'a slot changing hands now') : held[!!w.first] ? describe(held[!!w.first]) : kept(w));
  return [...long, ...shorts].sort((a, b) => a.at - b.at).map((w) => `measuring lock: ${describe(w)} has waited ${Math.round((now - w.at) / 60000)} min, for ${whom(w)}`);
}
export const describe = (h) => `${h.what} (pid ${h.pid}${h.session ? `, ${sessionName(h.session)}` : ''}, since ${new Date(h.at).toTimeString().slice(0, 5)}${h.short ? ', a short read' : ''})`;

let child = null, slotHeld = null, shortHeld = false, lostAt = 0, worked_ = false;
/* Whether the helper of the hold in force died while held (the kernel freed the flock: someone else may hold it now). */
export const lockLost = () => lostAt > 0;
/* Who waits (a want-<pid>.json in the lock dir while a hold is busy), so a long holder can give its slot up between
   pieces of work (yieldIfWanted) instead of keeping it for hours: an agent's re-read waited 2-4 h behind 3-4 h evals
   (2026-11-21). A note whose process is gone is no one. */
const wantFile = (pid = process.pid, short = false) => path.join(lockDir(), `${short ? 'short-' : ''}want-${pid}.json`);
const unwant = () => { for (const short of [false, true]) try { fs.rmSync(wantFile(process.pid, short), { force: true }); } catch { /* gone */ } };
process.once('exit', unwant); // once for the process, not per hold
/* The Claude Code shell call a waiter runs under, so the agent deadline (claude-hooks/deadline.mjs) can take an
   agent's own waits off its minutes (report f53e5239: a front agent spent its 15 minutes waiting here, then was
   refused). Claude Code runs a Bash call as `zsh -c '… && eval '<command>' [< /dev/null] && pwd -P >| <tmp>-cwd'`
   under its own process (CLAUDE_PID; read with ps, 2026-12-20); ps writes a newline or tab as \ooo and a backslash
   as \\. callPrint keeps only a command's ASCII letters and digits, so the call as ps shows it and as the agent's
   transcript records it give one print; two calls differing only in punctuation share one. '' outside Claude Code,
   or when no ancestor is such a shell. */
export const callPrint = (command) => createHash('sha1').update(String(command).replace(/[^A-Za-z0-9]/g, '')).digest('hex').slice(0, 16);
let ownCall_;
export function ownCall() {
  if (ownCall_ !== undefined) return ownCall_;
  ownCall_ = '';
  if (!process.env.CLAUDE_PID) return ownCall_;
  try {
    let pid = process.ppid;
    for (let i = 0; i < 8 && pid > 1; i++) {
      const m = execFileSync('ps', ['-ww', '-o', 'ppid=,command=', '-p', String(pid)], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).match(/^\s*(\d+) ([\s\S]*)$/);
      if (!m) break;
      const e = m[2].match(/ && eval '([\s\S]*)' (?:< \/dev\/null )?&& pwd -P >\| \S+\s*$/);
      if (e) { ownCall_ = callPrint(e[1].replace(/\\\\|\\[0-7]{3}/g, ' ')); break; }
      pid = +m[1];
    }
  } catch { /* no ps: no call, the wait counts against no one */ }
  return ownCall_;
}
/* Each wait that ended, one line in toolkit-waits-<UTC day of its end>.jsonl beside the lock: { session, call, pid, at,
   end }, written by the waiter when its wait ends (taken, stopped, given up, or killed by SIGTERM or SIGINT: a Bash
   timeout or TaskStop), for a call ownCall found. Every writer only appends, in one write, so waiters ending at once all
   keep theirs; a day's file is removed whole once the day before yesterday is past, every line in it then ended over a
   day ago. 2026-12-20: the prune read the one file and renamed a rewrite over it, losing a line appended in between
   (CI, 8 writers: 319 of 320). The undated toolkit-waits.jsonl of before is read, and removed once a day untouched.
   lockWaits gives them with the live waits (a want note carrying `call`, `end` null). */
const DAY_MS = 86_400_000; // a day in milliseconds (24 × 3600 × 1000)
const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
const waitFiles = () => { try { return fs.readdirSync(lockDir()).filter((f) => /^toolkit-waits(-\d{4}-\d\d-\d\d)?\.jsonl$/.test(f)); } catch { return []; } };
export function recordWait(w) {
  try {
    fs.appendFileSync(path.join(lockDir(), `toolkit-waits-${dayOf(w.end)}.jsonl`), JSON.stringify(w) + '\n');
    const keep = dayOf(w.end - DAY_MS);
    for (const f of waitFiles()) {
      const g = path.join(lockDir(), f), day = f.match(/\d{4}-\d\d-\d\d/)?.[0];
      try { if (day ? day < keep : fs.statSync(g).mtimeMs < w.end - DAY_MS) fs.rmSync(g, { force: true }); } catch { /* gone */ }
    }
  } catch { /* unrecorded: the wait counts against the agent's minutes */ }
}
export function lockWaits() {
  const done = waitFiles().flatMap((f) => { try { return fs.readFileSync(path.join(lockDir(), f), 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; } });
  return [...done, ...[...waiters(), ...waiters({ short: true })].filter((w) => w.call).map((w) => ({ session: w.session, call: w.call, pid: w.pid, at: w.at, end: null }))];
}
/* Who waits for a measuring slot, or with `short` for the short one, each by its live note. */
export function waiters({ short = false } = {}) {
  let names = [];
  try { names = fs.readdirSync(lockDir()).filter((f) => (short ? /^short-want-\d+\.json$/ : /^want-\d+\.json$/).test(f)); } catch { return []; }
  return names.map((f) => { try { const g = path.join(lockDir(), f); return { ...JSON.parse(fs.readFileSync(g, 'utf8')), mtime: fs.statSync(g).mtimeMs }; } catch { return null; } })
    // a waiter killed before it could clear its note is removed here, so a reused pid never reads as a waiter later
    // (a note its waiter has not touched for three minutes is no one either: a waiter touches it each minute)
    .filter((w) => { if (w && (!alive(w.pid) || Date.now() - w.mtime > 180000)) { try { fs.rmSync(wantFile(w.pid, short), { force: true }); } catch { /* gone */ } return false; } return w && w.pid !== process.pid; });
}
/* A piece of work done under the slot held now (eval.mjs: a component read): until one is, the slot is not given up.
   2026-12-18: a holder that took a slot back yielded again at once while anyone waited, and every waiter was such a
   holder, so the slots went round and no component was read: a 2-component read took 75 min at 4% CPU. */
export const worked = () => { worked_ = true; };
/* Whether a live waiter could take the slot this process holds (a first-only waiter, bin/check or bin/land, only slot 0),
   once a piece of work has been done under it (worked); a short read's slot, short or measuring, no one's. */
export function wanted() {
  if (process.env.TOOLKIT_LOCK_HELD !== String(process.pid) || !slotHeld || !worked_ || shortHeld) return null;
  return waiters().find((w) => !w.first || slotHeld === lockFile(0)) || null;
}
/* Between pieces of work, with none running: when someone could take this slot, let it go, give the waiter time to
   take it (a waiter tries each second), and wait for a slot again. Resolves true when it yielded. */
export async function yieldIfWanted(what, { say = (l) => console.error(l), pause = 2500, first = false } = {}) {
  const w = wanted();
  if (!w) return false;
  say(`measuring lock: giving the slot to ${describe(w)}`);
  release();
  await new Promise((r) => setTimeout(r, pause));
  await hold(what, { say, first });
  return true;
}
/* Wait for the lock (saying who holds it, then each minute), lower this process's priority, and hold it until release()
   or this process ends. Resolves false when it could not be taken at all: the run goes ahead unlocked, said. */
/* stop: asked every 2 s while waiting; once true, the wait ends unheld and hold resolves null (bin/land: another holder
   landed this branch, so waiting on for the lock would only make holders yield to no one: 2026-11-22, an hour). */
/* short: the short slot (shortFile), else a measuring slot but slot 0 as a measure takes one; its note apart (waiters). */
/* spare: a measure that never takes slot 0 (the land's warm, report 48ec009a: started before its land queues, it would
   otherwise take slot 0 and keep its own land waiting behind it); with one slot there is none to spare, and it is not run */
export function hold(what, { say = (l) => console.error(l), first = false, stop = null, short = false, spare = false } = {}) {
  if (process.env.TOOLKIT_LOCK_HELD) return Promise.resolve(true);
  try { fs.mkdirSync(lockDir(), { recursive: true }); } catch { /* the open says it */ }
  return new Promise((resolve) => {
    let timer = null, poll = null, buf = '', done = false, waited = false;
    const record = () => { if (waited && ownCall()) recordWait({ session: process.env.CLAUDE_CODE_SESSION_ID || '', call: ownCall(), pid: process.pid, at: start, end: Date.now() }); };
    // a waiter killed while it waits (a Bash call's timeout, TaskStop: SIGTERM; ^C: SIGINT; its terminal closed: SIGHUP) records its wait, then ends
    // as the signal would have ended it (128 + its number), unless another handler of the process owns that signal
    const killed = (sig) => { record(); waited = false; if (process.listeners(sig).every((f) => f.yields)) process.exit(128 + os.constants.signals[sig]); };
    const onTerm = () => killed('SIGTERM'), onInt = () => killed('SIGINT'), onHup = () => killed('SIGHUP'); onTerm.yields = onInt.yields = onHup.yields = true; // (owned-run.mjs, endsWithMe)
    const finish = (ok, why) => { if (done) return; done = true; clearInterval(timer); clearInterval(poll); unwant();
      process.off('SIGTERM', onTerm); process.off('SIGINT', onInt); process.off('SIGHUP', onHup); record();
      if (ok === null) { try { child.kill(); } catch { /* gone */ } child = null; resolve(null); return; } if (!ok) { say(`measuring lock: ${why}; running without it`); child = null; } resolve(ok); };
    const start = Date.now(), note = JSON.stringify({ pid: process.pid, what, session: process.env.CLAUDE_CODE_SESSION_ID || '', at: start, ...(short ? { short: true } : {}) });
    const files = [first ? '' : lockDir(), infoFile(0), ...(short ? [shortFile(), shortFile('info')] : []), ...order(first).filter((i) => !(short || spare) || i).map((i) => [lockFile(i), infoFile(i)]).flat()];
    child = spawn('python3', ['-c', HOLD, note, ...files], { stdio: ['pipe', 'pipe', 'ignore'] });
    child.on('error', (e) => finish(false, `python3 could not run (${e.code || e.message})`));
    child.on('close', () => finish(false, 'the lock holder stopped before taking it')); // after its output is read
    child.stdout.on('data', (d) => {
      if (done) return; // stopped (stop): a 'held' read after it is the killed helper's, not a hold
      buf += d;
      for (let i; (i = buf.indexOf('\n')) >= 0;) {
        const l = buf.slice(0, i); buf = buf.slice(i + 1);
        if (l === 'busy') {
          if (!waited) { process.on('SIGTERM', onTerm); process.on('SIGINT', onInt); process.on('SIGHUP', onHup); } waited = true;
          // (the note says who waits and since when, `at`: bin/status and the closing pass name a long wait from it, its
          // holder read live, longWaits)
          const want = () => { try { fs.writeFileSync(wantFile(process.pid, short), note.replace(/^\{/, `{"first":${first},"call":"${ownCall()}",`)); } catch { /* unsaid: no one yields to it */ } };
          want();
          const tell = () => {
            // (a note gone, removed as stale after a sleep, is written again)
            try { const s = new Date(); fs.utimesSync(wantFile(process.pid, short), s, s); } catch { want(); }
            // (a short read waits only while the short slot is held: for its holder, and a measuring slot's or the reason one is kept)
            const sh = short && shortHolder(), h = short ? sh && holder() : holder({ first }), ws = !h && (!short || sh) && waiters(), l = ws && !first && ws.find((w) => w.first);
            const o = ws && !first && ws.filter((w) => !w.first && w.at < start).sort((a, b) => a.at - b.at)[0];
            if (h) say(`measuring lock: waiting for ${sh ? `${describe(sh)} in the short slot, or ` : ''}${describe(h)}`); else if (l) say(`measuring lock: slot 0 is kept for ${describe(l)}`);
            else if (o) say(`measuring lock: a slot is free, and goes first to ${describe(o)}, waiting longer`);
            else if (sh) say(`measuring lock: waiting for ${describe(sh)} in the short slot; the one measuring slot free is a check's or a land's`);
          };
          tell(); timer = setInterval(tell, 60000);
          if (stop) poll = setInterval(() => { let s = false; try { s = stop(); } catch { /* asked again in 2 s */ } if (s) finish(null); }, 2000);
        } else if (l === 'nolock') finish(false, `cannot open ${lockFile()}`);
        else if (l.startsWith('held')) {
          slotHeld = l.slice(5) || null; shortHeld = short; worked_ = false;
          process.env.TOOLKIT_LOCK_HELD = String(process.pid);
          try { os.setPriority(10); } catch { /* not allowed: run at the priority given */ }
          // the child must not keep this process alive: when this process ends, its pipe closes and the lock goes
          child.removeAllListeners('close'); child.unref(); child.stdin.unref?.(); child.stdout.destroy();
          lostAt = 0; const mine = child; mine.on('close', () => { if (child === mine) lostAt = Date.now(); }); // release() clears child first
          finish(true);
        }
      }
    });
  });
}
/* A lock on one thing by its key, apart from the slots: a draw into a Figma file holds the file's (kind 'draw', the file
   key), so two draws into one file run in turn while draws into different files run side by side. The same kernel
   lock and helper as the slots, one file per key (toolkit-<kind>-<key>.flock in the lock dir, its note beside it), held
   until this process ends: the system lets it go however the process ends. A waiter says who holds it, then each
   minute (`every`; 0 says it once). Resolves true once held, false where it cannot be taken (said: the run goes ahead
   without it). `dir` puts the key's file in another folder (a test's own). releaseKey lets one go before the process
   ends: the Figma bridge's per-call lock (figma-audit/services.mjs figmaExec) holds a file's key for one call only. */
const keyHolds = new Map();
export const keyFile = (kind, key, dir = lockDir()) => path.join(dir, `toolkit-${kind}-${String(key).replace(/[^\w.-]/g, '_')}.flock`);
export function holdKey(kind, key, what, { say = (l) => console.error(l), every = 60000, dir = lockDir() } = {}) {
  const file = keyFile(kind, key, dir), info = file.replace(/\.flock$/, '.holder.json');
  if (keyHolds.has(file)) return Promise.resolve(true);
  try { fs.mkdirSync(dir, { recursive: true }); } catch { /* the open says it */ }
  return new Promise((resolve) => {
    let timer = null, buf = '', done = false;
    const finish = (ok, why) => { if (done) return; done = true; clearInterval(timer); if (!ok) say(`${kind} lock on ${key}: ${why}; running without it`); resolve(ok); };
    const note = JSON.stringify({ pid: process.pid, what, session: process.env.CLAUDE_CODE_SESSION_ID || '', at: Date.now() });
    // (no slot 0 kept for anyone: the helper's landing check is off, D and Z empty)
    const c = spawn('python3', ['-c', HOLD, note, '', '', file, info], { stdio: ['pipe', 'pipe', 'ignore'] });
    c.on('error', (e) => finish(false, `python3 could not run (${e.code || e.message})`));
    c.on('close', () => finish(false, 'the lock holder stopped before taking it'));
    c.stdout.on('data', (d) => {
      buf += d;
      for (let i; (i = buf.indexOf('\n')) >= 0;) {
        const l = buf.slice(0, i); buf = buf.slice(i + 1);
        if (l === 'busy') {
          const tell = () => { let h = null; try { h = JSON.parse(fs.readFileSync(info, 'utf8')); } catch { /* not written yet */ } say(`${kind} lock on ${key}: waiting for ${h ? describe(h) : 'a run'}`); };
          tell(); if (every) timer = setInterval(tell, every);
        } else if (l === 'nolock') finish(false, `cannot open ${file}`);
        else if (l.startsWith('held')) {
          // kept until releaseKey or this process ends: its pipe closes then, and the helper lets go
          c.removeAllListeners('close'); c.unref(); c.stdin.unref?.(); c.stdout.destroy();
          keyHolds.set(file, c);
          finish(true);
        }
      }
    });
  });
}
export function releaseKey(kind, key, { dir = lockDir() } = {}) {
  const file = keyFile(kind, key, dir), c = keyHolds.get(file);
  if (!c) return;
  keyHolds.delete(file);
  // (the helper ends on its signal, and the system lets the flock go with it)
  try { c.kill(); } catch { /* already gone */ }
}
export function release() {
  if (child) { try { child.kill(); } catch { /* already gone */ } child = null; }
  slotHeld = null; shortHeld = false;
  delete process.env.TOOLKIT_LOCK_HELD;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) {
  const argv = process.argv.slice(2);
  if (argv[0] === '--who') {
    const held = Array.from({ length: slots() }, (_, i) => i).filter((i) => spawnSync('python3', ['-c', TRY, lockFile(i)], { stdio: 'ignore' }).status === 1);
    const note = (i) => { try { const h = JSON.parse(fs.readFileSync(infoFile(i), 'utf8')); return describe(h); } catch { return 'a run'; } };
    const sh = shortHolder(), shortSaid = sh ? `; the short slot by ${describe(sh)}` : '';
    console.log(held.length ? `${held.length} of ${slots()} slots held: ${held.map((i) => `slot ${i} by ${note(i)}`).join('; ')}${shortSaid}` : `free${shortSaid}`); process.exit(0);
  }
  const dash = argv.indexOf('--');
  if (argv[0] !== '--run' || dash < 2 || dash === argv.length - 1) { console.error('usage: lock.mjs --run <what> -- <command…> | --who'); process.exit(2); }
  // waits without bound: a waiter that gave up would turn a busy machine into a red check
  await hold(argv[1], { spare: process.env.TOOLKIT_LOCK_SPARE === '1' });
  // the child inherits the priority hold() lowered, and TOOLKIT_LOCK_HELD
  const r = spawnSync(argv[dash + 1], argv.slice(dash + 2), { stdio: 'inherit', env: process.env });
  release();
  process.exit(r.status ?? 1);
}
