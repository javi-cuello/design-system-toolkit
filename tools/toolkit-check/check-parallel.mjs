#!/usr/bin/env node
/*
 * bin/check's scheduler: runs its steps a few at a time, and prints them as a serial run would.
 *
 *   node tools/toolkit-check/check-parallel.mjs [--workers N] [--limit tag=n]… [--durations <file>] --state <dir> -- <runner…>
 *
 * stdin: one step per line, `<shares>\t<field>\t…`; each runs as `<runner…> <field>…`, with TOOLKIT_CHECK_STATE set to
 * a path of its own: the step writes its failed names to `<path>.failed`, its skipped ones to `<path>.skipped` and those
 * warned as a project's own red (bin/check-lib.sh project_bad) to `<path>.warned`.
 * <shares> is what the step uses that another step could disturb (bin/check's step list says which): comma-separated
 * tags, `-` for none, and `alone` or nothing for a step nobody declared, which then runs with nothing beside it and
 * nothing listed after it starts before it ends.
 * Two steps holding a tag never overlap; `--limit chrome=2` lets that many hold it at once. A step holding a tag is
 * started first when it fits, while a worker stays for the list's own order: that lane is the run's floor
 * (2026-11-24: the 42 Chrome steps took 358-444 s of an 823 s serial run).
 *
 * Of the steps that may start, the longest by its last run starts first (--durations: a JSON file of each step's last
 * milliseconds, keyed by its fields, rewritten at the end; a step never timed counts as longest, so it is learnt at
 * once; under `recent`, each step's last few green runs with the machine's load, for step-times.mjs): a long step started last holds the whole run past the floor (2026-12-04: holds of 11–24 min against a 381 s
 * floor, the first fitting step started, not the longest). Without the file, the list's order, as before.
 * Each step's stdout and stderr are kept apart, as a serial run keeps them, and printed whole, in list order, once it
 * and every step before it ended, so the output reads as a serial run's. At the end <dir>/failed, <dir>/skipped and
 * <dir>/warned hold every step's names in list order; a step that exited non-zero and named nothing is named there, never lost.
 * A step that runs past a ceiling is killed, its whole process group (a headless Chrome child included), and named a
 * failure with the ceiling and the elapsed time and the last lines it held (<state>.held, check-lib.sh held); it is noted for bin/land's one re-run like any red step
 * (TOOLKIT_CHECK_RERUN_FILE). The ceiling is 30 min, the same for every step: the durations kept only order the start
 * (2026-12-05: a step hung 5 h 20 min at 0% CPU and held the measuring lock). TOOLKIT_CHECK_STEP_CEILING_MS overrides it.
 * Every live step's group pid is a file in <dir>/pids, so bin/check's EXIT trap kills what a crashed or signalled
 * scheduler left; still open: a SIGKILL of bin/check itself, which no trap sees. A group is killed only while its step
 * is alive or when it overran, never after a normal exit (the pid may be recycled); a grandchild that left the group
 * and holds the pipes is cut loose when the step is killed, so the scheduler never waits on it.
 * The clock is process.hrtime, which libuv reads from mach_absolute_time on macOS: it does not advance while the
 * laptop sleeps (libuv's source, not measured here), so sleep cannot trip the ceiling; were it to, the one re-run absorbs it.
 * Exit 2 on a usage error, else 0: the verdict is in <dir>/failed (bin/check's gather, in check-lib.sh, reads it).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export function parseArgs(argv) {
  const o = { workers: 2, limits: {}, state: null, runner: [], durations: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--') { o.runner = argv.slice(i + 1); break; }
    if (a === '--workers') o.workers = Number(argv[++i]);
    else if (a === '--limit') { const [t, n] = String(argv[++i]).split('='); o.limits[t] = Number(n); }
    else if (a === '--state') o.state = argv[++i];
    else if (a === '--durations') o.durations = argv[++i];
    else return { error: `unknown option ${a}` };
  }
  if (!Number.isInteger(o.workers) || o.workers < 1) return { error: 'workers must be a whole number, at least 1' };
  if (Object.values(o.limits).some((n) => !Number.isInteger(n) || n < 1)) return { error: 'a limit is tag=n, n at least 1' };
  if (!o.state || !o.runner.length) return { error: 'usage: check-parallel.mjs [--workers N] [--limit tag=n] [--durations <file>] --state <dir> -- <runner…>' };
  return o;
}

const tagsOf = (s) => (s === '-' ? [] : !s || s === 'alone' ? ['alone'] : s.split(',').filter(Boolean));

import { DEFAULT_CEILING_MS } from './ceiling.mjs';
export { DEFAULT_CEILING_MS };
/* A step's key in the durations file: its fields, a land's judged copies (trial.cjs: a new folder under its judged
   folder each run, `<hash>` or `frozen-<pid>-…/copies`) written as <run>, so a step keeps one time across runs; a key
   still naming one (written before) is dropped. 2026-12-15: s_reading_gate held 46 keys, one per land, and the scheduler
   never knew its length. */
const judgedDir = () => process.env.TOOLKIT_JUDGED_DIR || path.join((() => { try { return fs.realpathSync(os.tmpdir()); } catch { return os.tmpdir(); } })(), 'toolkit-judged');
const runOf = () => { const d = judgedDir().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); return new RegExp(`${d}/(?:frozen-[^/\t]+/copies|[^/\t]+)`, 'g'); };
export const keyOf = (s) => s.fields.map((f) => f.replace(runOf(), '<run>')).join('\t');
export const runBound = (key) => key.includes(`${judgedDir()}/`);
/* The index in `pending` of the step to start among those `ok` accepts: the longest by `last` (key → ms; unknown counts
   as longest), the list's order breaking ties; -1 where none. With no durations, the first, as the list orders them. */
export function pick(pending, ok, last) {
  let best = -1, bestMs = -1;
  for (let j = 0; j < pending.length; j++) {
    if (!ok(pending[j], j)) continue;
    if (!last) return j;
    const v = Object.hasOwn(last, keyOf(pending[j])) ? last[keyOf(pending[j])] : undefined;
    const ms = Number.isFinite(v) ? v : Infinity; // a value that is no number counts as unknown, never stalls the run
    if (ms > bestMs) { best = j; bestMs = ms; }
  }
  return best;
}
export const RECENT = 5; // chosen (2026-12-23): how many green runs of a step are kept, a few lands' worth, so that its times under several loads are seen
/* The title a step cut before its verdict had printed, '' where none: check-lib.sh step leaves that line of its standard
   output open until the verdict. */
export const openTitle = (out) => /(?:^|\n)(\S[^\n]*?) +$/.exec(out)?.[1] || '';
const alive = new Set(); // process groups of the steps running now, killed with the scheduler
const killGroup = (pid) => { try { process.kill(-pid, 'SIGKILL'); } catch { /* gone already */ } };
const fmt = (ms) => (ms < 120000 ? `${Math.round(ms / 100) / 10} s` : `${Math.round(ms / 6000) / 10} min`);
// (asked for as a schedule starts, never on import: land.mjs reads openTitle here and stops its own way)
let heeds = false;
const heed = () => { if (!heeds) for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => { for (const p of alive) killGroup(p); process.exit(128); }); heeds = true; };

export function schedule({ steps, workers, limits, state, runner, last = null, ceilingMs = Number(process.env.TOOLKIT_CHECK_STEP_CEILING_MS) || DEFAULT_CEILING_MS, write = (s) => process.stdout.write(s), writeErr = (s) => process.stderr.write(s) }) {
  heed();
  const pids = path.join(state, 'pids'); fs.mkdirSync(pids, { recursive: true });
  const held = {}; // tag -> how many running steps hold it
  const running = new Set();
  const pending = steps.map((s, i) => ({ ...s, i, tags: tagsOf(s.shares) }));
  const done = new Array(steps.length);
  let printed = 0;
  const fits = (s) => {
    if (s.tags.includes('alone')) return running.size === 0;
    if ([...running].some((r) => r.tags.includes('alone'))) return false;
    return s.tags.every((t) => (held[t] || 0) < (limits[t] || 1));
  };
  const counted = (s) => s.tags.some((t) => t !== 'alone');
  return new Promise((resolve) => {
    const flush = () => { while (printed < steps.length && done[printed]) { const d = done[printed++]; write(d.out); if (d.err) writeErr(d.err); } };
    const pump = () => {
      while (running.size < workers && pending.length) {
        // the first that fits, a step holding a resource before one holding none; nothing listed after an alone step
        // starts before it ends (a healing step writes what the later ones read), and it starts once the floor clears
        const bar = pending.findIndex((s) => s.tags.includes('alone'));
        const open = bar < 0 ? pending.length : bar === 0 ? 1 : bar;
        // …but one worker, the lane, always takes the list's own order, durations or not: with chrome=2 and two workers,
        // the Chrome steps took both, and nothing else (the first step's output with it) moved until all 34 had run
        // (2026-11-24); the others start the longest first (review, 2026-12-05: picking the longest in every worker held
        // the first step's output back)
        const lane = ![...running].some((r) => r.lane);
        const busy = [...running].filter(counted).length;
        let k = lane ? pending.findIndex((s, j) => j < open && fits(s)) : busy < workers - 1 ? pick(pending, (s, j) => j < open && counted(s) && fits(s), last) : -1;
        if (k < 0 && !lane) k = pick(pending, (s, j) => j < open && fits(s), last);
        if (k < 0) break;
        const s = pending.splice(k, 1)[0]; s.lane = lane;
        running.add(s); for (const t of s.tags) held[t] = (held[t] || 0) + 1;
        const st = path.join(state, String(s.i).padStart(4, '0'));
        let out = '', err = '';
        const c = spawn(runner[0], [...runner.slice(1), ...s.fields], { stdio: ['ignore', 'pipe', 'pipe'], detached: true, env: { ...process.env, TOOLKIT_CHECK_STATE: st, TOOLKIT_STEP_STARTED: String(Date.now() / 1000), TOOLKIT_CHECK_STEP_CEILING_MS: String(ceilingMs) } });
        c.stdout.setEncoding('utf8'); c.stderr.setEncoding('utf8');
        c.stdout.on('data', (d) => (out += d)); c.stderr.on('data', (d) => (err += d));
        const t0 = process.hrtime.bigint();
        let killed = null;
        if (c.pid) { alive.add(c.pid); fs.writeFileSync(path.join(pids, String(c.pid)), ''); }
        const timer = setTimeout(() => { killed = Number((process.hrtime.bigint() - t0) / 1000000n); killGroup(c.pid); }, ceilingMs);
        const end = (code) => {
          if (done[s.i]) return;
          clearTimeout(timer); alive.delete(c.pid); fs.rmSync(path.join(pids, String(c.pid)), { force: true });
          running.delete(s); for (const t of s.tags) held[t]--;
          const read = (f) => { try { return fs.readFileSync(st + f, 'utf8'); } catch { return ''; } };
          let failed = read('.failed');
          const title = openTitle(out), cut = `step ${s.i + 1} (${s.fields.join(' ')})${title ? ` "${title}"` : ''}`;
          if (killed !== null) {
            // (what it had said so far, held as it ran by check-lib.sh held: a kill never leaves its reason unprinted)
            const said = read('.held').trimEnd().split('\n').filter(Boolean).slice(-40);
            failed = `${cut} killed: past its ${fmt(ceilingMs)} ceiling, ran ${fmt(killed)}\n` + (said.length ? `  its last ${said.length} line(s) before the kill:\n${said.map((l) => `    ${l}`).join('\n')}\n` : '') + failed;
            const rf = process.env.TOOLKIT_CHECK_RERUN_FILE; // the step died before it could note itself
            if (rf) try { fs.appendFileSync(rf, s.fields.join('\t') + '\n'); } catch { /* the re-run is a courtesy */ }
          } else if (code !== 0 && !failed) failed = `${cut} ended with exit ${code} and no result\n`;
          done[s.i] = { out, err, failed, skipped: read('.skipped'), warned: read('.warned'), detail: read('.detail'), ms: killed !== null ? null : Number((process.hrtime.bigint() - t0) / 1000000n), load: Math.round(os.loadavg()[0] / os.cpus().length * 100) / 100 };
          flush();
          if (printed === steps.length) resolve(done); else pump();
        };
        c.on('error', () => end(127));
        c.on('exit', (code, signal) => { if (killed !== null) { killGroup(c.pid); c.stdout.destroy(); c.stderr.destroy(); end(code ?? (signal ? 128 : 1)); } });
        c.on('close', (code, signal) => end(code ?? (signal ? 128 : 1)));
      }
    };
    if (!steps.length) resolve([]); else pump();
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) {
  const o = parseArgs(process.argv.slice(2));
  if (o.error) { console.error(`check-parallel: ${o.error}`); process.exit(2); }
  const steps = fs.readFileSync(0, 'utf8').split('\n').filter((l) => l.trim()).map((l) => { const [shares, ...fields] = l.split('\t'); return { shares, fields }; });
  let last = null;
  if (o.durations) { try { last = JSON.parse(fs.readFileSync(o.durations, 'utf8')); } catch { last = {}; } if (!last || typeof last !== 'object' || Array.isArray(last)) last = {}; }
  const done = await schedule({ ...o, steps, last });
  // each step's time this run, over its last: a killed, red or skipped step keeps its last (its time says nothing of its
  // length), and the file is read again before the write, so a run in another worktree that ended meanwhile keeps its times
  if (o.durations) {
    let now = {}; try { now = JSON.parse(fs.readFileSync(o.durations, 'utf8')); } catch { /* none yet */ }
    const next = Object.fromEntries(Object.entries(now && typeof now === 'object' && !Array.isArray(now) ? now : {}).filter(([k]) => !runBound(k)));
    next.recent = { ...next.recent };
    done.forEach((d, i) => {
      if (!Number.isFinite(d.ms) || d.failed || d.skipped) return;
      const key = keyOf(steps[i]);
      next[key] = d.ms;
      next.recent[key] = [...(next.recent[key] || []), { ms: d.ms, load: d.load }].slice(-RECENT);
    });
    try { const tmp = `${o.durations}.${process.pid}.tmp`; fs.writeFileSync(tmp, JSON.stringify(next)); fs.renameSync(tmp, o.durations); } catch { /* the order is a courtesy */ }
  }
  fs.writeFileSync(path.join(o.state, 'failed'), done.map((d) => d.failed).join(''));
  fs.writeFileSync(path.join(o.state, 'skipped'), done.map((d) => d.skipped).join(''));
  fs.writeFileSync(path.join(o.state, 'warned'), done.map((d) => d.warned).join(''));
  fs.writeFileSync(path.join(o.state, 'detail'), done.map((d) => d.detail).join(''));
}
