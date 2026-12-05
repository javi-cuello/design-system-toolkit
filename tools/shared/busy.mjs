#!/usr/bin/env node
/*
 * CPU load for a test or a race repro that must run "under load": the one way to make it, so it never outlives the run.
 *
 *   node tools/shared/busy.mjs [<children>] [<seconds>]   default: one per core, 60 s; at most 600 s
 *   import { busy } from './busy.mjs'; const stop = busy(4, { seconds: 30 }); …; stop();
 *
 * Each child spins until its own deadline or until its parent is gone (its parent pid changes), whichever comes first,
 * so a parent killed with SIGKILL still leaves nothing running; the parent also kills them on its exit, and the command
 * on SIGINT, SIGTERM and SIGHUP too (a library caller keeps its own signal handling: the deadline and the parent check
 * still end them). At most four children per core. 2026-12-05: an agent's hand-rolled `node -e for(;;);` loops outlived
 * it, 32 of them, load ~150, and a land's step was killed at its 30-minute ceiling.
 */
import os from 'node:os';
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const MAX_SECONDS = 600; // chosen 2026-12-05: ten minutes outlasts any repro under load the tests need
export const maxChildren = () => 4 * os.cpus().length;

/* The child's source: spins, asking every ~1M turns whether its parent is still `parent` and its deadline not passed. */
export const spinner = (parent, ms) => `const p=${parent},end=Date.now()+${ms};for(let i=1;;i++){if((i&0xfffff)===0&&(process.ppid!==p||Date.now()>end))process.exit(0)}`;

/* `n` busy children for at most `seconds` (capped at MAX_SECONDS); returns stop(), which kills them now. */
export function busy(n = os.cpus().length, { seconds = 60 } = {}) {
  const ms = Math.min(Math.max(+seconds || 0, 0), MAX_SECONDS) * 1000;
  const count = Math.min(Math.max(0, Math.floor(+n || 0)), maxChildren());
  const kids = Array.from({ length: count }, () => {
    const k = spawn(process.execPath, ['-e', spinner(process.pid, ms)], { stdio: 'ignore' });
    k.on('error', () => {}); // a child the system refuses (EAGAIN) is one fewer, never a crash of the caller
    return k;
  });
  const stop = () => {
    process.removeListener('exit', stop);
    for (const k of kids) if (k.pid && k.exitCode === null && k.signalCode === null) { try { k.kill('SIGKILL'); } catch { /* gone */ } }
  };
  process.on('exit', stop);
  stop.children = kids;
  return stop;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) {
  const n = process.argv[2] ? +process.argv[2] : os.cpus().length, s = process.argv[3] ? +process.argv[3] : 60;
  if (!Number.isFinite(n) || n < 0 || !Number.isFinite(s) || s < 0) { console.error('usage: busy.mjs [<children>] [<seconds>]'); process.exit(2); }
  const stop = busy(n, { seconds: s });
  const end = () => { stop(); process.exit(0); };
  for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, end);
  console.log(`busy: ${stop.children.length} children for ${Math.min(s, MAX_SECONDS)} s (pid ${process.pid})`);
  setTimeout(end, Math.min(s, MAX_SECONDS) * 1000);
}
