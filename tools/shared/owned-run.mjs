// A script that ends with the process that asked for it, and what runs under it then too: on its exit, SIGTERM, SIGINT or
// SIGHUP (nothing hears a SIGKILL). A process the script detached before ending by itself is no longer under it.
// (its own file, since importing land.mjs brings a land's every module.)
import fs from 'node:fs';
import { execFileSync, spawn } from 'node:child_process';

/* `pid` and every process under it, each { pid, group }, one ps read. */
export function treeOf(pid) {
  let rows;
  try { rows = execFileSync('ps', ['-axo', 'pid=,ppid=,pgid='], { encoding: 'utf8' }).trim().split('\n').map((l) => l.trim().split(/\s+/).map(Number)); } catch { return []; }
  const kids = new Map(), pgid = new Map();
  for (const [p, pp, g] of rows) { pgid.set(p, g); if (!kids.has(pp)) kids.set(pp, []); kids.get(pp).push(p); }
  const out = [];
  for (const todo = [pid]; todo.length;) { const p = todo.pop(); if (pgid.has(p)) out.push({ pid: p, group: pgid.get(p) }); todo.push(...(kids.get(p) || [])); }
  return out;
}
/* The process groups of that tree. */
const groupsUnder = (pid) => [...new Set(treeOf(pid).map((p) => p.group))];
const STOP_MS = 3000; // how long a stopped tree may take to end before SIGKILL: chosen 2026-12-21

const SAID = 1 << 20; // the characters of its output kept, its end: chosen (2026-12-25), so a long reading's error line is still there
const SIGNALS = ['SIGTERM', 'SIGINT', 'SIGHUP'];

/* What must not outlive this process: `end` is called, synchronously, as it exits past its finally or a signal ends it,
   the last begun first; → what lets it go once it has ended by itself. A signal ends a process with no 'exit', so this
   ends by it; where the process hears that signal itself, its own way out comes first, whole, and these end at its exit.
   A handler that so leaves the signal to another says it by its `yields` (lock.mjs hold, trial.cjs greenScratch): two that
   each saw only that another was there would leave the process to neither. */
const living = new Set(), endAll = () => {
  // (one that throws is said, and the ones begun before it are ended all the same)
  for (const end of [...living].reverse()) try { end(); } catch (e) { console.error(`not ended whole with this process: ${e.message}`); }
  living.clear();
};
const onSignal = Object.assign((sig) => { if (!process.listeners(sig).every((f) => f.yields)) return; endAll(); unhear(); process.kill(process.pid, sig); }, { yields: true });
const unhear = () => { process.off('exit', endAll); for (const s of SIGNALS) process.off(s, onSignal); };
/* `end` runs when this process ends or is stopped → what lets it go. Called before the child it ends is started, `end` finding none yet: a
   signal between the two ends this process and leaves the child (report 7b3f1ea1). */
export function endsWithMe(end) {
  if (!living.size) { process.on('exit', endAll); for (const s of SIGNALS) process.on(s, onSignal); }
  living.add(end);
  return () => { if (living.delete(end) && !living.size) unhear(); };
}
/* A command in a process group of its own, awaited, killed past `timeout` or with this process, all it started with it:
   { status, stdout, stderr, over }, `over` where it ran past it. */
export const runBeside = (file, args, { env = process.env, timeout }) => new Promise((resolve) => {
  let c, stdout = '', stderr = '', over = false;
  const kill = () => { if (c?.pid) for (const g of new Set([c.pid, ...groupsUnder(c.pid)])) try { process.kill(-g, 'SIGKILL'); } catch { /* the group is gone */ } };
  const ended = endsWithMe(kill);
  c = spawn(file, args, { env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
  const timer = setTimeout(() => { over = true; kill(); c.stdout.destroy(); c.stderr.destroy(); }, timeout);
  const end = (r) => { clearTimeout(timer); ended(); resolve({ stdout, stderr, over, ...r }); };
  c.stdout.setEncoding('utf8'); c.stderr.setEncoding('utf8');
  c.stdout.on('data', (d) => { stdout += d; }); c.stderr.on('data', (d) => { stderr += d; });
  c.on('error', (e) => end({ status: null, stderr: e.message }));
  c.on('close', (status) => end({ status }));
});

/* A script this process starts and owns to its end, its temp folder `tmp` with it: { done, out, stop }, `done` its exit code (null where
   none ran), `out()` what it said, `stop()` ends it and all it started; a process that is stopped ends it too. */
export function owned(args, tmp, { cwd, env }) {
  // (every group in its process tree, each reading in one of its own: walked down from its pid, and kept, since a group
  // orphaned by its parent's end is no longer under it)
  const groups = new Set();
  const walk = () => { for (const g of groupsUnder(c.pid)) groups.add(g); };
  const signal = (sig) => { for (const g of groups) try { process.kill(-g, sig); } catch { /* gone */ } };
  const alive = () => [...groups].some((g) => { try { process.kill(-g, 0); return true; } catch { return false; } });
  // (heard before the script starts: a signal between the two would end this process and leave it)
  const unheard = endsWithMe(() => { walk(); signal('SIGKILL'); fs.rmSync(tmp, { recursive: true, force: true }); });
  // (its own process group, so a stop ends the lock's holder and the readings under it alike)
  const c = spawn(process.execPath, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'], detached: true, env }); if (c.pid) groups.add(c.pid);
  let said = ''; for (const o of [c.stdout, c.stderr]) o.setEncoding('utf8').on('data', (d) => { said = (said + d).slice(-SAID); });
  const done = new Promise((resolve) => { c.on('error', () => resolve(null)); c.on('close', (code) => resolve(code)); });
  // (SIGTERM to every group in its tree: lock.mjs, the gate under it and each reading; all gone, or SIGKILL after STOP_MS;
  // then its folder removed)
  let stopped = null;
  const stop = () => (stopped ||= (async () => {
    walk(); signal('SIGTERM');
    for (const t0 = Date.now(); alive() && Date.now() - t0 < STOP_MS;) await new Promise((r) => setTimeout(r, 50));
    if (alive()) { walk(); signal('SIGKILL'); }
    for (const t0 = Date.now(); alive() && Date.now() - t0 < STOP_MS;) await new Promise((r) => setTimeout(r, 50));
    unheard(); fs.rmSync(tmp, { recursive: true, force: true });
  })());
  return { done, out: () => said, stop };
}
