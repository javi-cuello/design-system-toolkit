/*
 * The docs services running on this machine, read from the process list: each
 * one's audit folder (--data), port and start time; a project's service found
 * by its audit folder; and the one client that calls a service and runs code
 * in Figma through it. The stale-service check, to-figma and bin/audit use it.
 */
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import http from 'node:http';
import fs from 'node:fs';
import { resolve, sep, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { samePath, realPath } from '../shared/real-path.mjs';
import { FRONT } from './dashboards.mjs';

// this checkout's root, which a service is asked to be running (call)
const ROOT = fileURLToPath(new URL('../..', import.meta.url)).replace(/[\\/]$/, '');
const SERVER = fileURLToPath(new URL('./server.mjs', import.meta.url));

/* A process's working folder, for a path it was given relative to it: /proc on Linux, lsof elsewhere; null when
   neither can say. */
export function cwdOf(pid) {
  try { return fs.readlinkSync(`/proc/${pid}/cwd`); } catch { /* no /proc (macOS): lsof below */ }
  try { const m = execFileSync('lsof', ['-a', '-b', '-w', '-p', String(pid), '-d', 'cwd', '-Fn'], { encoding: 'utf8', timeout: 3000, stdio: ['ignore', 'pipe', 'ignore'] }).match(/^n(.+)$/m); return m ? m[1] : null; } catch { return null; }
}

/* The system's temp folders, whatever TMPDIR this process was given: macOS keeps one per user, which getconf names. */
let sysTemps = null;
const systemTemps = () => sysTemps ??= ['/tmp', '/var/tmp', ...(() => {
  if (process.platform !== 'darwin') return [];
  try { return [execFileSync('getconf', ['DARWIN_USER_TEMP_DIR'], { encoding: 'utf8', timeout: 3000 }).trim()].filter(Boolean); } catch { return []; }
})()];

/* The services in a `ps -eo pid=,lstart=,args=` listing. A service is a process whose program runs a toolkit's
   tools/figma-audit/server.mjs with --data, known by that --data, whichever checkout it runs (`server`, its script,
   says which as far as the listing can; call() asks the service itself). Its script is the first argument past the
   program that is server.mjs, so a flag and its value (`node --watch server.mjs`, `node -r dotenv/config server.mjs`)
   are passed over, and a relative one (`node tools/figma-audit/server.mjs`, as the README starts it) is read against
   that process's own folder; where that cannot be read, a path typed as ending in tools/figma-audit/server.mjs is
   still one, but a relative --data is not read against this process's folder: unread, it is no service. A shell, an
   editor, or a `node -e`/`-p` whose code merely mentions server.mjs and --data is not one, and read as one it failed
   the dashboards check with a service serving "at" (2026-11-01). One whose --data is under the temp folder,
   where no project's records live, is a test's and says so (`test`): the dashboards check leaves it out, since
   another session's test server turned it red for as long as it ran, while a test still finds its own by its
   folder (serviceFor). That session's TMPDIR may not be this one's, so the system's own temp folders count too. One started with --transient is a run's (eval.mjs --projects … --draw starts one for its
   duration and stops it after): the dashboards check leaves it out too, so a land while it runs is not red over it.
   Pure but for `cwdOf`, which its test replaces. */
const LINE = /^\s*(\d+)\s+(\w{3} \w{3} [ \d]\d \d\d:\d\d:\d\d \d{4})\s+(.*)$/;
const SUFFIX = /(^|[\\/])tools[\\/]figma-audit[\\/]server\.mjs$/;
export function parse(ps, { tmp = os.tmpdir(), cwd = cwdOf } = {}) {
  const out = [];
  const temps = [...new Set([tmp, ...systemTemps()].flatMap((t) => [resolve(t), realPath(t)]))];
  const under = (p) => temps.some((t) => p === t || p.startsWith(t + sep));
  for (const line of ps.split('\n')) {
    if (!/server\.mjs/.test(line) || !/--data/.test(line)) continue;
    const m = line.match(LINE);
    if (!m) continue;
    const [, pid, lstart, args] = m;
    const started = new Date(lstart);
    const parts = args.trim().split(/\s+/);
    // a shell running a command line (`zsh -c … eval 'node …/server.mjs --data …'`, an agent's tool call) is not the service it starts
    const shell = (x) => /(^|\/)-?(sh|bash|zsh|dash|fish|ksh)$/.test(x || '');
    const sh = shell(parts[0]) ? 0 : /(^|\/)env$/.test(parts[0]) ? parts.findIndex((x, i) => i > 0 && shell(x)) : -1;
    if (sh >= 0 && parts.slice(sh + 1).some((x) => /^-[a-z]*c[a-z]*$/.test(x))) continue; // `-c`, `-lc`, `-ec`; `-zsh`, `env bash`
    let dir = null;
    const from = (p) => (isAbsolute(p) ? p : (dir ??= cwd(pid) || '') ? resolve(dir, p) : null);
    const at = parts.findIndex((x, i) => i > 0 && !x.startsWith('-') && /server\.mjs$/.test(x));
    if (at < 0) continue;
    // code given on the line (`node -e`, `--print`) runs instead of a script: what follows it is that code's arguments
    if (parts.slice(1, at).some((x) => /^(-[a-z]*[ep][a-z]*|--(eval|print)(=.*)?)$/.test(x))) continue;
    const script = from(parts[at]);
    if (!SUFFIX.test(script || parts[at])) continue;
    for (let i = at + 1; i < parts.length; i++) {
      if (parts[i] !== '--data' || !parts[i + 1]) continue;
      const data = from(parts[i + 1]);
      if (!data) continue;
      out.push({ pid: Number(pid), data, server: script, test: under(data) || under(realPath(data)), ...(parts.includes('--transient') && { transient: true }), ...(parts.includes('--idle-exit') && { onDemand: true }), port: parts[parts.indexOf('--port', i)] ? parts[parts.indexOf('--port', i) + 1] : null, started });
    }
  }
  return out;
}

export function running() {
  let ps = '';
  // lstart is the process's start time, "Tue Sep 22 18:52:57 2026"; the pid, for a relative path's folder.
  // a listing that failed is an error, never "none running": that read as a clean check
  // in the C locale: lstart in another language ("dom.  1 nov.") matched no line, and every service was hidden
  try { ps = execFileSync('ps', ['-eo', 'pid=,lstart=,args='], { encoding: 'utf8', env: { ...process.env, LC_ALL: 'C' } }); } catch (e) { throw new Error(`cannot list running processes (ps): ${e.message}`); }
  return parse(ps);
}

/* A project's running service: the one whose audit folder is this one on disk. Compared through samePath, never as
   typed: a shell that entered through ~/projects reports a path no stored ~/Projects one string-matches, and bin/audit
   compared them as typed and found no service while one ran.
   Two on one folder (the main checkout's and a worktree's): this checkout's first, then one whose script could not be
   read, then another's, which call() refuses naming both; taking the first listed refused a worktree its own. */
export function pick(services, auditDir, server = SERVER) {
  // (never a run's service, --transient: the bridge only, refusing every route but the drawing's)
  const on = services.filter((x) => x.data && x.port && !x.transient && samePath(x.data, auditDir));
  return on.find((x) => x.server && samePath(x.server, server)) || on.find((x) => !x.server) || on[0] || null;
}
export const serviceFor = (auditDir) => pick(running(), auditDir);
/* Whether a listed service runs this checkout: its script is this checkout's server.mjs; one whose script the listing
   cannot name is asked, as call() would ask it (vouch), and is not ours when it refuses. */
export const ours = async (svc) => (svc.server ? samePath(svc.server, SERVER) : vouch(svc).then(() => true, () => false));

/* What starts the dashboards service, or restarts it, on this machine: the login item is launchd's, on macOS alone;
   elsewhere it is run by hand (docs/setup.md). */
const RUN = 'node tools/service/supervisor.mjs';
export const serviceCommands = (platform = process.platform) => (platform === 'darwin'
  ? { start: 'launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.toolkit.plist', restart: 'launchctl kickstart -k gui/$(id -u)/com.toolkit' }
  : { start: RUN, restart: `stop ${RUN}, then start it again` });

/* A project's service, started if it is stopped: the dashboards are started on demand (dashboards.mjs, server.mjs
   --all), so a tool that needs one asks the front door for it by the project's label, and then finds it as ever. One
   found running is asked /alive first, which moves its idle clock on; one that stopped meanwhile is started again. One
   it started is waited for until the Desktop Bridge in `fileKey` (or in any file, with none named) has dialled it, up to
   `within`: the plugin finds a new service by its /health discovery, every 3 to 10 s, and a first call made before
   that was refused (wrong_file_not_open). Only the projects under the default root have a front door: under another
   (TOOLKIT_PROJECTS_ROOT, a trial copy) it starts nothing, since the same label there is the real project.
   `borrow`, for a caller that only runs code in the file (figmaExec), never the project's records: with none serving
   the folder, a running service `fileKey` is already connected to (connectedService) is returned, marked `borrowed`,
   and none is started: the Desktop Bridge dials the services running when it starts, so one started beside a connected
   one went unanswered until the plugin was reopened (2026-12-12). */
export async function ensureServiceFor(auditDir, { fileKey = null, within = 20000, every = 500, list = running, front = FRONT, root = ROOT, env = process.env, platform = process.platform,
  projects = () => createRequire(import.meta.url)('../snapshot/projects.cjs'), borrow = false, connected = (keys) => connectedService(keys, { list }), say = (m) => console.error(m) } = {}) {
  const found = pick(list(), auditDir);
  if (found) { try { await request(found, '/alive', undefined, { timeout: 3000 }); return found; } catch { /* stopping: started again below */ } }
  if (borrow && fileKey) {
    const near = await connected([fileKey]);
    if (near) { say(`no dashboard serves ${auditDir}: the service on port ${near.port}, which ${fileKey} is connected to, used rather than one started now, which the open plugin would not dial`); return { ...near, borrowed: true }; }
  }
  const hand = `node tools/figma-audit/server.mjs --data ${auditDir} --port <the project's own port, from its project block>`;
  if (env.TOOLKIT_PROJECTS_ROOT) throw new Error(`no dashboard serves ${auditDir}, and under TOOLKIT_PROJECTS_ROOT the dashboards service starts none (it serves the default root's projects): start one by hand, ${hand}`);
  const contract = projects();
  // (by the folder its layout gives, or its main home's own: under TOOLKIT_WORKTREE the layout is the worktree's, and the
  // dashboard the front door starts serves the main home, which a probe from that worktree asks for, probe.mjs serviceOf)
  const home = contract.homes().find((h) => { if (h.home && samePath(resolve(h.home, 'audit'), auditDir)) return true; const w = contract.layout(null, h.name); return w && !w.error && w.audit && samePath(w.audit, auditDir); });
  if (!home) throw new Error(`no project keeps its records in ${auditDir}`);
  const ask = (route, method) => new Promise((ok, fail) => {
    const req = http.request({ host: '127.0.0.1', port: front, path: route, method, timeout: 60000 }, (res) => {
      let t = ''; res.setEncoding('utf8'); res.on('data', (c) => { t += c; }); res.on('end', () => { try { ok(JSON.parse(t)); } catch { fail(new Error(`the dashboards front door answered ${res.statusCode}`)); } });
    });
    req.on('timeout', () => req.destroy(new Error('no answer in 60 s')));
    req.on('error', (e) => fail(e.code === 'ECONNREFUSED' ? new Error(`no dashboard serves ${home.name}, and the dashboards service is not running to start one: ${serviceCommands(platform).start}`) : e));
    req.end();
  });
  // asked first which checkout's dashboards it starts: one this checkout would refuse (vouch) is not started for nothing
  const at = await ask('/checkout', 'GET');
  if (at.root && !samePath(at.root, root)) throw new Error(`no dashboard serves ${home.name}, and the dashboards service runs the toolkit at ${at.root}, not this checkout (${root}): run this from there, or start one from here, ${hand}`);
  const j = await ask(`/start/${encodeURIComponent(home.name)}`, 'POST');
  if (j.error) throw new Error(`${home.name}'s dashboard did not start: ${j.error}`);
  const s = pick(list(), auditDir);
  if (!s) throw new Error(`${home.name}'s dashboard started on port ${j.port}, and no process serving ${auditDir} is listed`);
  for (const end = Date.now() + within; Date.now() < end; await new Promise((r) => setTimeout(r, every))) {
    let files = [];
    try { files = ((await statusOf(s, { timeout: 3000 })).files || []).map((f) => f.fileKey); } catch { /* not answering yet */ }
    if (fileKey ? files.includes(fileKey) : files.length) break;
  }
  return s;
}

/* The service a drawing runs its code through: the one on the port TOOLKIT_BRIDGE_PORT names, where a run set it, else
   the project's own (serviceFor). The bridge plugin in each open file dials every service in its range, and /exec
   routes a call by its file, so one service started for a run (eval.mjs --projects … --draw) serves every library in
   it; only the drawing's /exec goes through it, never a project's records. On that port, this checkout's first. */
export function drawServiceFor(auditDir, { env = process.env, list = running } = {}) {
  const p = env.TOOLKIT_BRIDGE_PORT;
  if (!p) return pick(list(), auditDir);
  const on = list().filter((x) => x.data && String(x.port) === String(p));
  return on.find((x) => x.server && samePath(x.server, SERVER)) || on[0] || null;
}

/* A running service of this checkout every one of these files is connected to, or null: the Desktop Bridge plugin dials
   the services running when it starts and never one started after it (2026-11-30: three files connected to every
   running service, none to the one a run started), and /exec routes a call by its file, so a service serving another
   folder reaches them. One that does not answer /status in 3 s is passed over. A run's own (--transient) is borrowed
   last, as it ends with its run: passed over, a probe started a dashboard beside it that the open plugin would not dial.
   A dashboard started on demand is borrowed after every always-on one: it stops once idle (ten minutes,
   dashboards.mjs IDLE_MS, the clock moved on by every call a run makes), but passed over it had a run start a service
   the open plugin never dialled, and the plugin reopened again and again (2026-12-12). One borrowed so is kept alive
   while this process lives (keepAlive), since a run's draws can sit further apart than its idle wait, with the run's
   port still pinned to it (TOOLKIT_BRIDGE_PORT). */
export async function connectedService(fileKeys, { list = running, status = (s) => statusOf(s, { timeout: 3000 }), alive = 60000 } = {}) {
  // (never a test's own service either: it ends with its test)
  // asked all at once, so a hung one costs its 3 s once; the first in list order holding every file: always-on, then on
  // demand, then a run's own
  const mine = list().filter((x) => x.port && x.data && !x.test && x.server && samePath(x.server, SERVER));
  const held = await Promise.all(mine.map(async (s) => { try { return ((await status(s)).files || []).map((f) => f.fileKey); } catch { return []; } }));
  const holding = mine.filter((s, i) => fileKeys.every((k) => held[i].includes(k)));
  const got = holding.find((s) => !s.onDemand && !s.transient) || holding.find((s) => s.onDemand) || holding[0] || null;
  if (got && got.onDemand) keepAlive(got, { every: alive });
  return got;
}
/* A dashboard started on demand, borrowed by a run, asked /alive every `every` ms (each ask moves its idle clock on)
   until letGo or this process ends (the timer never keeps the process alive): a run's draws, each its own process,
   can sit further apart than its ten idle minutes. */
const keepers = new Map();
export function keepAlive(svc, { every = 60000 } = {}) {
  const k = String(svc.port);
  if (keepers.has(k)) return;
  const t = setInterval(() => { request(svc, '/alive', undefined, { timeout: 3000 }).catch(() => { /* asked again next time */ }); }, every);
  t.unref();
  keepers.set(k, t);
}
export function letGo(svc) { const k = String(svc && svc.port); clearInterval(keepers.get(k)); keepers.delete(k); }

/* A route of a service called with JSON (GET without a body): its answer, or the `error` it carries thrown, with the
   `hint` beside it on the same line (a file to reopen), since a caller prints the message and nothing else. */
// node:http, not fetch: fetch gives up on an answer after five minutes (undici's headersTimeout), and a drawing or an
// update in place is allowed nine; the bridge times the code out itself
export async function call(svc, route, body) {
  await vouch(svc);
  return request(svc, route, body);
}

/* A service is asked, once per port and folder, which checkout it runs and which folder it serves (/checkout), before
   anything else is asked of it: found by its --data, it may run another checkout's code (a draw from the main checkout
   reaching a worktree's service, or the other way round), which would answer with that code. A mismatch is refused,
   naming both; one that cannot say is older than the route, and is refused too. */
const vouched = new Map();
function vouch(svc, root = ROOT) {
  const k = `${svc.port}\0${svc.data || ''}`;
  if (!vouched.has(k)) vouched.set(k, (async () => {
    let j;
    const route = '/checkout'; // (its own line: the standards scan reads a slash-led string and a later slash as a regex)
    try { j = await request(svc, route); } catch (e) { throw new Error(`the service on port ${svc.port}${svc.data ? ` for ${svc.data}` : ''} cannot say which checkout it runs (${e.message}): it is older than its /checkout route; restart it`); }
    if (!j || !j.root || !samePath(j.root, root)) throw new Error(`the service on port ${svc.port}${svc.data ? ` for ${svc.data}` : ''} runs the toolkit at ${j && j.root}, and this is the toolkit at ${root}: run this from that checkout, or start a service from this one`);
    if (svc.data && !(j.data && samePath(j.data, svc.data))) throw new Error(`the service on port ${svc.port} serves ${j.data}, not ${svc.data}`);
  })().catch((e) => { vouched.delete(k); throw e; }));
  return vouched.get(k);
}

/* A service's /status, asked without vouching for its checkout: whether a plugin is connected is a fact about the port,
   whichever checkout serves it (check-services asks it from a land's own worktree). Read-only. */
export const statusOf = (svc, { timeout = 0 } = {}) => request(svc, '/status', undefined, { timeout });

// timeout (ms, 0 for none): a service that takes the connection and never answers is given up on
async function request(svc, route, body, { timeout = 0 } = {}) {
  const data = body && JSON.stringify(body);
  const text = await new Promise((ok, fail) => {
    const req = http.request({ host: '127.0.0.1', port: svc.port, path: route, method: body ? 'POST' : 'GET', headers: { Origin: `http://127.0.0.1:${svc.port}`, 'Content-Type': 'application/json', ...(data && { 'Content-Length': Buffer.byteLength(data) }) } }, (res) => {
      let t = ''; res.setEncoding('utf8'); res.on('data', (c) => { t += c; }); res.on('end', () => ok(t)); res.on('error', fail);
    });
    req.on('error', fail);
    if (timeout) req.setTimeout(timeout, () => req.destroy(new Error(`no answer from port ${svc.port} in ${timeout / 1000} s`)));
    req.end(data);
  });
  const j = JSON.parse(text);
  if (j && j.error) throw new Error([j.error, j.hint].filter(Boolean).join(': '));
  return j;
}

/* Code run in a file open in Figma, through the service's Desktop Bridge: what the code returns, or the plugin's error
   thrown. The one client: to-figma and bin/audit each kept their own, which unwrapped the answer two ways.
   A file whose bridge is away, or a service not answering (restarting onto changed files), is waited for, `within` ms,
   asked every `every` ms and said once, before the call fails: Figma ends a plugin's runtime often, and the bridge dials
   back within ~10 s (its retry a second after the close, then its /health discovery every 10 s); every call failed at
   once and a draw lost three components and stopped. Only refusals made before the code was sent are retried
   (wrong_file_not_open, a refused connection), never a call cut off mid-run, whose writes may have landed. A service not
   answering is waited for with no file named too, and calls waiting on one file at once say so once between them. A file
   that did not come back is not waited for again in this process until a call to it succeeds.
   One call at a time per file, across processes: a call holds its file's lock (shared/lock.mjs holdKey, kind 'bridge',
   by the file key, whichever service carries it: every service reaches the same plugin) for as long as it runs, and lets
   it go however it ends; a second caller waits, saying once whom for. Two processes sending large calls through one
   plugin at once dropped it (2026-12-12). A call allowed PING_MS or less is never held up: the drawing's no-op every 2 s
   that keeps a long execution advancing (to-figma drawRun's HEARD) and a claim's beat run beside the call they serve.
   A call allowed more than LONG_MS is refused unless its caller says why it must run long (`long`), and one that ran
   past LONG_MS is said once, naming the caller (`who`, by default this process's command line). */
/* Two minutes: Figma runs plugin code on its main thread, so a call that runs for minutes freezes the app until Figma
   drops the plugin, and it has to be reopened (2026-12-12: one call cloning and resetting 125 screens). The snapshot's
   parts already stop themselves at this (snapshot/mcp.mjs BUDGET), and a long job is split into calls under it
   (figmaBatches). */
export const LONG_MS = 120000;
// a call this short is a ping or a beat, run beside a held call rather than queued behind the call it keeps alive
export const PING_MS = 10000;
export const REJOIN_MS = 30000;
const away = new Set();
// the files being waited for now, by port and file, with how many calls wait on each: said once between them
const waiting = new Map();
// this process's calls per file, in turn (the kernel lock is the process's, so its own calls queue here first)
const turns = new Map();
const caller = () => [process.argv[1] ? process.argv[1].split(/[\\/]/).pop() : 'node', ...process.argv.slice(2)].join(' ');
async function inTurn(fileKey, what, { lockDir, say }, run) {
  const key = fileKey || 'any-file', dir = lockDir ? { dir: lockDir } : {};
  const before = turns.get(key) || Promise.resolve();
  let done;
  const mine = new Promise((ok) => { done = ok; }), tail = before.then(() => mine);
  turns.set(key, tail);
  await before;
  let L = null;
  try {
    L = await import('../shared/lock.mjs');
    await L.holdKey('bridge', key, what, { say, every: 0, ...dir });
    return await run();
  } finally {
    if (L) L.releaseKey('bridge', key, dir);
    done();
    if (turns.get(key) === tail) turns.delete(key);
  }
}
export async function figmaExec(svc, fileKey, code, timeout = 30000, { within = REJOIN_MS, every = 1000, say = (m) => console.error(m), sleep = (ms) => new Promise((ok) => setTimeout(ok, ms)), now = Date.now, long = null, who = caller(), lockDir = null, does, asked, leaves } = {}) {
  if (timeout > LONG_MS && !long) throw new Error(`${who}: a Figma call allowed ${Math.round(timeout / 1000)} s is over the ${LONG_MS / 1000} s budget (services.mjs LONG_MS), and refused before it was sent: Figma runs it on its main thread and drops the plugin when it freezes for minutes. Split it into calls under the budget (services.mjs figmaBatches), or pass { long: '<why>' } where one call must run long`);
  const run = async () => {
    const t0 = now();
    try { return await exec1(svc, fileKey, code, timeout, { within, every, say, sleep, now, does, asked, leaves }); } finally {
      const ms = now() - t0;
      if (ms > LONG_MS) say(`${who}: a Figma call to ${fileKey || 'the open file'} ran ${Math.round(ms / 1000)} s, over the ${LONG_MS / 1000} s budget${long ? ` (allowed long: ${long})` : ''}`);
    }
  };
  return timeout <= PING_MS ? run() : inTurn(fileKey, who, { lockDir, say }, run);
}
async function exec1(svc, fileKey, code, timeout, { within, every, say, sleep, now, does, asked, leaves }) {
  const k = `${svc.port}\0${fileKey || ''}`;
  let j, joined = false;
  try {
    for (const end = now() + (away.has(k) ? 0 : within); ;) {
      try { j = await call(svc, '/exec', { code, fileKey, timeout, does, asked, leaves }); away.delete(k); break; } catch (e) {
        // (a service not answering is waited for whether or not a file is named; a file not open only when one is)
        const before = /ECONNREFUSED/.test(e.message) || e.code === 'ECONNREFUSED' || (fileKey && /^wrong_file_not_open/.test(e.message));
        if (!before || now() >= end) { if (before) away.add(k); throw e; }
        if (!joined) {
          joined = true;
          if (!waiting.has(k)) say(fileKey ? `the Desktop Bridge in ${fileKey} is not connected to port ${svc.port}: waiting up to ${Math.round(within / 1000)} s for it to come back` : `the service on port ${svc.port} is not answering: waiting up to ${Math.round(within / 1000)} s for it to come back`);
          waiting.set(k, (waiting.get(k) || 0) + 1);
        }
        await sleep(Math.min(every, end - now()));
      }
    }
  } finally { if (joined) { const left = waiting.get(k) - 1; if (left > 0) waiting.set(k, left); else waiting.delete(k); } }
  if (j.ok === false) throw new Error(j.error || 'the bridge refused the code');
  const r = j.result;
  if (r && r.success === false) throw new Error(r.error);
  return r && typeof r === 'object' && 'result' in r ? r.result : r;
}

/* A long job as one short call per batch: `items` cut `size` to a call, each batch's code made by `code(batch)` and
   allowed `per` ms (under LONG_MS), what each returned kept in the `state` file as it lands, so a run stopped part way
   (Figma dropped the plugin, a call failed) takes up at the first batch not done when run again with the same items.
   A failure stops the run there and is never tried again in a loop: the error says where it stopped and to resume with
   the same command (a call cut off mid-run may have landed its writes: the batch is run again on resume, so its code
   must be safe to run twice). The state file is removed once every batch is done; one written for another list of items,
   another file or other code is set aside, said, and the job starts at its first batch; one that cannot be read is
   refused, said, with nothing run. `does`, `asked` and `leaves` go with each batch's call (figmaExec). → every batch's result, in order. */
export async function figmaBatches(svc, fileKey, { items, size, code, state, per = 60000, fresh = null, say = (m) => console.error(m), exec = figmaExec, ...opts }) {
  if (!Array.isArray(items) || !(size > 0) || typeof code !== 'function' || !state) throw new Error('figmaBatches: items, size, code(batch) and a state file are required');
  if (per > LONG_MS) throw new Error(`figmaBatches: a batch allowed ${Math.round(per / 1000)} s is over the ${LONG_MS / 1000} s budget: make the batches smaller`);
  const { createHash } = await import('node:crypto');
  // (the code too, as its first batch reads: a run resumed with changed code would join two codes' results)
  const id = createHash('sha256').update(JSON.stringify([fileKey, size, items, String(code), code(items.slice(0, size))])).digest('hex').slice(0, 16);
  const n = Math.ceil(items.length / size);
  let st = null, text = null;
  try { text = fs.readFileSync(state, 'utf8'); } catch (e) { if (e.code !== 'ENOENT' && e.code !== 'ENOTDIR') throw new Error(`figmaBatches: ${state} cannot be read (${e.message}): nothing was run`); }
  // (one that cannot be read is said and refused, never taken as none: what it kept may be the only record of batches done)
  if (text !== null) { try { st = JSON.parse(text); if (!st || !Array.isArray(st.results)) throw new Error('no results list'); } catch (e) { throw new Error(`figmaBatches: ${state} is not a state file this wrote (${e.message}): nothing was run; read it, then remove it to start at the first batch`); } }
  if (st && st.id !== id) { say(`${state} was written for another list of items or another file: starting at the first batch`); st = null; }
  st = st || { id, fileKey, n, results: [] };
  // (`fresh`, a call before the first batch, whatever another run left in `state`: a write's saved version)
  if (fresh && n && !st.results.length) await fresh();
  if (st.results.length) say(`taking up at batch ${st.results.length + 1} of ${n} (${state})`);
  const save = () => { fs.mkdirSync(resolve(state, '..'), { recursive: true }); fs.writeFileSync(state, JSON.stringify(st)); };
  for (let i = st.results.length; i < n; i++) {
    const batch = items.slice(i * size, (i + 1) * size);
    let r;
    try { r = await exec(svc, fileKey, code(batch), per, opts); } catch (e) {
      // (a save that fails too is said beside the call's error, never in its place)
      let unsaved = '';
      try { save(); } catch (w) { unsaved = ` (and the state file could not be written: ${w.message}, so a resume starts at batch ${st.results.length + 1})`; }
      const gone = /wrong_file_not_open|plugin_not_connected|ECONNREFUSED|plugin_timeout|timed out|socket hang up|ECONNRESET/i.test(e.message);
      throw Object.assign(new Error(`batch ${i + 1} of ${n} failed${gone ? ' (the Desktop Bridge dropped or did not answer: reopen it in the file)' : ''}: ${e.message.split('\n')[0]}. ${i} of ${n} done, kept in ${state}: resume with the same command${unsaved}`), { batch: i + 1, of: n, cause: e });
    }
    st.results.push(r === undefined ? null : r);
    save();
  }
  try { fs.rmSync(state, { force: true }); } catch { /* left: the next run of these items finds every batch done */ }
  return st.results;
}
