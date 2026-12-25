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

/* A script this process starts and owns to its end, its temp folder `tmp` with it: { done, out, stop }, `done` its exit code (null where
   none ran), `out()` what it said, `stop()` ends it and all it started; a process that is stopped ends it too. */
export function owned(args, tmp, { cwd, env }) {
  // (every group in its process tree, each reading in one of its own: walked down from its pid, and kept, since a group
  // orphaned by its parent's end is no longer under it)
  const groups = new Set();
  const walk = () => { for (const g of groupsUnder(c.pid)) groups.add(g); };
  const signal = (sig) => { for (const g of groups) try { process.kill(-g, sig); } catch { /* gone */ } };
  const alive = () => [...groups].some((g) => { try { process.kill(-g, 0); return true; } catch { return false; } });
  // (a process that exits past its finally (hold's signal handler, process.exit): the script's tree killed and its folder
  // removed, synchronously)
  const onExit = () => { walk(); signal('SIGKILL'); fs.rmSync(tmp, { recursive: true, force: true }); };
  // (a signal ends a process with no 'exit': the same is done for each, then the signal is given back, so this ends
  // by it, or by whoever else hears it: hold's, another owned child's)
  const onSignal = (sig) => { onExit(); unhear(); process.kill(process.pid, sig); };
  const unhear = () => { process.off('exit', onExit); for (const s of SIGNALS) process.off(s, onSignal); };
  // (heard before the script starts: a signal between the two would end this process and leave it)
  process.on('exit', onExit); for (const s of SIGNALS) process.on(s, onSignal);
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
    unhear(); fs.rmSync(tmp, { recursive: true, force: true });
  })());
  return { done, out: () => said, stop };
}
