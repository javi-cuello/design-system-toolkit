/*
 * tools/parity/session.mjs — a project's pages, up and ready to be put on
 * screen, part of the design-to-code parity engine (README.md here; the
 * method is skills/design-code-parity).
 *
 *   session(project, { page, app, browser, say }) → { PAGE, ROUTES, acquire, release, discard, screen, close }
 *   screen(target, tier) → a tab showing that screen as its frame draws it
 *
 * What the parity run, the proposed map (propose.mjs) and a project's own
 * tools (a pixel diff) all need, so they get it one way: the story tool built (once per
 * change of what the project names as its inputs, `host.build`) and served
 * by this process; the running product started where it is not up
 * (`app.start`), signed in where it wants a session (`app.session`); one
 * browser, its windows pooled. Everything started here stops when the
 * process exits. A screen is opened at the window its frame was drawn in and
 * driven into the state the mapping says (`page`: fill, click, scroll, focus).
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { spawn, spawnSync, execSync } from 'node:child_process';
import * as hosts from './hosts.mjs';
import { launch, pool, forceState, findChrome } from '../shared/cdp.mjs';
import { variantValues } from '../shared/names.js';
import { serve } from '../shared/serve.mjs';
import { layerAt } from './layers.mjs';
import { heldOn } from './states.mjs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const CHROME = findChrome();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* The story build's cache key: a content hash of every file under the inputs
   the project names (`host.build.inputs`), by path and bytes — never a
   timestamp, so a touched file reuses the build and a changed byte rebuilds
   it; the build command is hashed too, so a changed command rebuilds. The one
   cache the engine keeps; test-session.mjs holds it to that. */
/* The lockfiles a build installs from: the repo's root's, and the build
   folder's own where it is a package of its own; each installed where it is. */
export function lockfiles(repo, cwd) {
  const lock = [repo, cwd].flatMap((d) => ['package-lock.json', 'pnpm-lock.yaml', 'yarn.lock', 'bun.lockb'].map((f) => path.join(d, f))).filter((f, i, a) => a.indexOf(f) === i && fs.existsSync(f));
  return { lock, dirs: [...new Set(lock.map((f) => path.dirname(f)))] };
}

/* The path a folder has on disk, through symlinks and case (the native call:
   the JS one keeps the case it was given), so a skip matches however the repo
   and the folder were spelled; a folder not made yet resolves by its parent. */
const realOf = (p) => { try { return fs.realpathSync.native(p); } catch { try { return path.join(fs.realpathSync.native(path.dirname(p)), path.basename(p)); } catch { return path.resolve(p); } } };

export function inputsHash(repo, inputs, command = '', skip = []) {
  const h = crypto.createHash('sha256').update(command).update('\0');
  skip = skip.map(realOf);
  const walk = (p) => {
    if (!fs.existsSync(p)) return;
    if (fs.statSync(p).isDirectory()) {
      if (skip.length && skip.includes(realOf(p))) return;
      for (const e of fs.readdirSync(p).sort()) if (e !== 'node_modules' && e !== '.git' && !e.startsWith('.DS_')) walk(path.join(p, e));
      return;
    }
    h.update(path.relative(repo, p)).update(fs.readFileSync(p));
  };
  for (const i of inputs) walk(path.join(repo, i));
  return h.digest('hex').slice(0, 16);
}

/* The story build, where the project says, reused while none of its inputs
   changed: the parity run and the docs service's watcher (watch.mjs
   watchStories) both call this. The stamp lives in `out`, so the two share
   one build only when they name the same folder: the run builds into the
   project home's `storybook/`, the watcher into `paths.storybook.dir`; where
   a repo sets that elsewhere, each keeps its own build.
   Built beside `out` and swapped in, so a site serving `out` never sees it
   half-written; a failed build leaves the last good one. */
// the build's bound, and so the wait for another's (with a margin) and a lock's age past which it is stale: a storybook
// build takes minutes, so one past half an hour is hung, and its waiters would otherwise wait forever
const BUILD_MS = 30 * 60000;
export function buildStories(repo, build, out, say = () => {}, label = path.basename(repo), { timeout = BUILD_MS } = {}) {
  // run where the project says (`build.dir`, a workspace's own package), else at the repo's root
  const cwd = build.dir ? path.join(repo, build.dir) : repo;
  /* Their packages, installed first where the project says how (`build.install`) and its
     lockfile moved since: a pull that changed it otherwise builds against yesterday's
     packages. The stamp is the run's own, outside their repo and the project's files. */
  if (build.install) {
    const { lock, dirs } = lockfiles(repo, cwd);
    const now = crypto.createHash('sha256').update(lock.map((f) => fs.readFileSync(f)).join('')).digest('hex').slice(0, 16);
    const lockStamp = scratch(label, repo, 'install-hash');
    if (!fs.existsSync(lockStamp) || fs.readFileSync(lockStamp, 'utf8') !== now) {
      say('their lockfile changed: installing…');
      try { for (const dir of dirs.length ? dirs : [repo]) execSync(build.install, { cwd: dir, stdio: 'pipe', maxBuffer: 256e6 }); }
      catch (e) { throw new Error(`installing their packages failed — nothing was measured:\n${String(e.stderr || e.stdout || e.message).split('\n').slice(-20).join('\n')}`); }
      fs.writeFileSync(lockStamp, now);
    }
  }
  // what the build reads: the project's `build.inputs`, else the folder it builds in, else the whole repo
  // the build's own folders are never its input, or every build would change the hash of the next
  // A build folder inside a git checkout stages its next, old and lock in that repo's git folder: the same disk, so the
  // swap is a rename, and never a file git lists (2026-12-04: a run's next folder beside the ignored build folder was
  // untracked, and a push gate counted its 148,000 lines). Elsewhere they sit beside the build folder.
  // (named in the stage by the build folder's own path: two worktrees of one repo share a git folder, never a lock)
  const base = path.basename(out), stage = stageOf(out);
  const key = stage === path.dirname(out) ? base : `${base}-${crypto.createHash('sha256').update(path.resolve(out)).digest('hex').slice(0, 8)}`;
  const next = path.join(stage, `${key}.next-${process.pid}`), old = path.join(stage, `${key}.old-${process.pid}`), lock = path.join(stage, `${key}.lock`);
  // (and any run's next or old folder, in the stage or beside the build, a run that died leaving one)
  const leftIn = (dir, name) => { try { return fs.readdirSync(dir).filter((f) => f.startsWith(`${name}.`) && /^\.(next|old|gone|new)-\d+$/.test(f.slice(name.length))).map((f) => path.join(dir, f)); } catch { return []; } };
  const own = [out, next, old, lock, ...new Set([...leftIn(stage, key), ...leftIn(stage, `${key}.lock`), ...leftIn(path.dirname(out), base)])];
  // (a lock left beside the build by a run before the stage moved, its holder dead: removed, so git never lists it)
  const oldLock = `${out}.lock`;
  if (oldLock !== lock && fs.existsSync(oldLock)) {
    let pid = 0;
    try { pid = +fs.readFileSync(path.join(oldLock, 'pid'), 'utf8') || 0; } catch (e) { if (e.code !== 'ENOENT') throw e; /* no pid file: an older run's lock, its holder gone */ }
    if (!pid || !alive(pid)) fs.rmSync(oldLock, { recursive: true, force: true });
  }
  const hash = inputsHash(repo, build.inputs || [build.dir || '.'], build.run, own);
  const stamp = path.join(out, '.parity-hash');
  // one build of a folder at a time, the others waiting for it and then reusing it: eval.mjs's --jobs workers, each a
  // session of its own, all built into one folder from none, and each's failure or half-written build was another's
  // (2026-12-04). The stamp is read under the lock, so a build is trusted only once it finished and was swapped in
  const free = holdBuild(lock, say, { wait: timeout + 5 * 60000, stale: timeout + 5 * 60000 });
  try {
    // (a dead run's next and old folders, removed under the lock: never a live run's)
    for (const f of own.slice(4)) { const pid = +f.match(/-(\d+)$/)[1]; if (!alive(pid)) fs.rmSync(f, { recursive: true, force: true }); }
    if (fs.existsSync(stamp) && fs.readFileSync(stamp, 'utf8') === hash) { say('build reused — none of its inputs changed'); return false; }
    say('building…');
    // (this process's own next and old folders: a build left by a run that died is never another's)
    fs.rmSync(next, { recursive: true, force: true });
    const t = Date.now();
    try { execSync(build.run.replace('{out}', next), { cwd, stdio: 'pipe', maxBuffer: 256e6, timeout, killSignal: 'SIGKILL' }); }
    catch (e) { fs.rmSync(next, { recursive: true, force: true }); if (e.code === 'ETIMEDOUT' || (e.signal === 'SIGKILL' && Date.now() - t >= timeout)) throw new Error(`the build outran its ${timeout / 1000} s and was stopped — nothing was measured: ${build.run}`); throw new Error(`the build failed — nothing was measured:\n${String(e.stdout || '').split('\n').slice(-30).join('\n')}\n${String(e.stderr || '').split('\n').slice(-30).join('\n')}`); }
    fs.writeFileSync(path.join(next, '.parity-hash'), hash);
    // the old one set aside, the new one in, then the old removed: nothing serves an empty folder
    fs.rmSync(old, { recursive: true, force: true });
    // (a rename across disks, a build folder mounted elsewhere, falls back to a copy)
    const move = (a, b) => { try { fs.renameSync(a, b); } catch (e) { if (e.code !== 'EXDEV') throw e; fs.cpSync(a, b, { recursive: true }); fs.rmSync(a, { recursive: true, force: true }); } };
    if (fs.existsSync(out)) move(out, old);
    move(next, out);
    fs.rmSync(old, { recursive: true, force: true });
    say(`built in ${Math.round((Date.now() - t) / 1000)}s`);
    return true;
  } finally { free(); }
}

/* Where a build folder's next, old and lock go: the git folder of the checkout holding it, else beside it. */
export function stageOf(out) {
  const g = spawnSync('git', ['-C', path.dirname(out), 'rev-parse', '--git-common-dir'], { encoding: 'utf8' });
  if (g.status !== 0 || !g.stdout.trim()) return path.dirname(out);
  const dir = path.join(path.resolve(path.dirname(out), g.stdout.trim()), 'parity-build');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

/* Whether a process lives (one of another user's, refused a signal, does). */
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };

/* A lock folder removed only if `ok(pid, age)` of what is in it: renamed away whole first (never emptied in place: a
   waiter's rename onto an emptied folder succeeds, and the deleter's last rmdir then failed on the new holder's lock),
   then read there, so no one else's live lock is read and dropped between the check and the removal; one that is not
   `ok` goes back, or, its name taken meanwhile, the taker's stays and this copy is removed. */
export function dropLock(lock, ok) {
  const gone = `${lock}.gone-${process.pid}`;
  fs.rmSync(gone, { recursive: true, force: true });
  try { fs.renameSync(lock, gone); } catch (e) { if (e.code === 'ENOENT') return false; throw e; }
  let pid = 0, age = 0;
  age = Date.now() - fs.statSync(gone).mtimeMs;
  try { pid = +fs.readFileSync(path.join(gone, 'pid'), 'utf8') || 0; } catch (e) { if (e.code !== 'ENOENT') throw e; /* a lock with no pid file (an older format, or made by hand): pid 0, judged by its age alone */ }
  const yes = ok(pid, age);
  if (!yes) { try { fs.renameSync(gone, lock); return false; } catch (e) { if (!['EEXIST', 'ENOTEMPTY', 'EPERM'].includes(e.code)) throw e; } }
  fs.rmSync(gone, { recursive: true, force: true });
  return yes;
}

/* A build folder's lock, held by this process until the function it returns is called: a folder made whole beside
   it (made under a private name with the holder's pid in it, then renamed into place, which only one process wins and
   which never shows a lock without its pid), let go only while it still holds this one's. One whose holder has died,
   or older than `stale`, is removed only under a second folder, `<lock>.takeover` (mkdir, one taker at a time), and
   only after its pid is read again there: a live holder's lock is never moved, so two takers never both hold it. A
   takeover folder left by a taker that died is cleared after a minute. A wait is said once, and one past `wait` fails
   naming the holder. Synchronous, as the build is. */
export function holdBuild(lock, say = () => {}, { wait = BUILD_MS + 5 * 60000, stale = wait } = {}) {
  const me = String(process.pid), t0 = Date.now(), take = `${lock}.takeover`;
  const pidIn = (dir) => { try { return +fs.readFileSync(path.join(dir, 'pid'), 'utf8') || 0; } catch { return 0; } };
  const ageOf = (dir) => { try { return Date.now() - fs.statSync(dir).mtimeMs; } catch { return -1; } };
  for (let said = false; ;) {
    const mine = `${lock}.new-${process.pid}`;
    fs.rmSync(mine, { recursive: true, force: true });
    fs.mkdirSync(mine); fs.writeFileSync(path.join(mine, 'pid'), me);
    try { fs.renameSync(mine, lock); return () => { dropLock(lock, (pid) => String(pid) === me); }; }
    catch (e) { fs.rmSync(mine, { recursive: true, force: true }); if (!['EEXIST', 'ENOTEMPTY', 'EPERM'].includes(e.code)) throw e; }
    const age = ageOf(lock); if (age < 0) continue;
    const pid = pidIn(lock);
    if ((pid && !alive(pid)) || age > stale) {
      let held = false;
      try { fs.mkdirSync(take); held = true; } catch (e) { if (e.code !== 'EEXIST') throw e; if (ageOf(take) > 60000) fs.rmSync(take, { recursive: true, force: true }); }
      if (held) {
        try {
          // (read again under the takeover: still the dead holder's, or still past the bound, before it goes)
          held = dropLock(lock, (now, nowAge) => (now === pid && pid && !alive(pid)) || nowAge > stale);
        } finally { fs.rmSync(take, { recursive: true, force: true }); }
        // (taken over: try again at once; not taken, the holder is live or younger: wait below, never a busy loop)
        if (held) continue;
      }
    }
    if (Date.now() - t0 > wait) throw new Error(`waited ${Math.round((Date.now() - t0) / 1000)} s for ${pid ? `pid ${pid}` : 'a run that named no pid'} building into ${lock.replace(/\.lock$/, '')}: stop it, or remove ${lock} if nothing is building`);
    if (!said) { say(`another run is building into ${lock.replace(/\.lock$/, '')}${pid ? ` (pid ${pid})` : ''}: waiting for it`); said = true; }
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, Math.min(200, wait));
  }
}

/* A screen's window: its whole frame's width, and the height the mapping's
   page state names or the frame's own (a full-page comp is the page at its
   end), at most 16000. A mapping that needs the window (`viewport`) for a
   component takes the variant's box the same way. */
function screenWindow(t, tree) {
  const box = t.kind === 'screen' ? t.frame.tree : tree;
  return [Math.round(box.w), Math.min(Math.round((t.mapping.page && t.mapping.page.height) || box.h), 16000)];
}

/* What the project says of the window a variant is drawn in (`parity.breakpoints`: the axis, and each value's `atLeast` or
   `atMost`), by the variant's name; undefined where it states none for that value. */
export const windowRule = (name, breakpoints) => ((breakpoints && breakpoints.windows) || {})[variantValues(name)[(breakpoints || {}).axis]];

/* The window a variant is drawn in: a Breakpoint variant's own frame width, bounded by what the project says that
   breakpoint's window is; else the project's `window`, null where it names none. `height` is a component's window height
   where the project names no window. The parity run and the code reader (from-code-sources.mjs) both ask it here. */
export function windowFor(t, tree, parity, height) {
  if (t.kind === 'screen' || t.mapping.viewport) return screenWindow(t, tree);
  const rule = windowRule(tree.name, parity.breakpoints);
  if (!rule) return parity.window || null;
  const own = Math.round(tree.w);
  const w = rule.atLeast !== undefined ? Math.max(own, rule.atLeast) : rule.atMost !== undefined ? Math.min(own, rule.atMost) : own;
  return [w, parity.window ? parity.window[1] : height];
}

/* Where a page is scrolled to: px, 'end', or a layer of the frame — the page
   scrolled to where the frame draws that layer (a Main drawn at y -331 in a
   window-sized frame is the page scrolled by 331), so the offset is the
   frame's and nobody types it. */
export function scrollFor(t, s) {
  if (typeof s !== 'string' || s === 'end') return s;
  const node = layerAt(t.frame ? t.frame.tree : t.spec.variants[0], s);
  if (!node) throw new Error(`page.scroll names "${s}", which the frame does not draw`);
  return Math.round(-node.y);
}

/* What a target's page measures, which a live page (an app's route) must hold still while a clock elsewhere on it
   may not (hosts.mjs settle): the mapping's root, then the selectors of the job's measured documents (`docs`, run.mjs),
   or with none given every layer the mapping and its variants name; deduped. A screen mapped with no layers is its root. */
export function measuredOf(t, docs = null) {
  const m = t.mapping || {};
  const named = docs ? docs.filter((d) => d.status === 'measure').map((d) => d.selector)
    : [...Object.values(m.layers || {}), ...[...(t.variants instanceof Map ? t.variants.values() : [])].flatMap((r) => Object.values(r.layers || {}))];
  return [...new Set([m.root, ...named].filter((x) => typeof x === 'string' && x))];
}

/* Jobs that can share one page, in the order given, each group where its first job stood: a target's jobs asking the
   page the same (`ask(job)`, what its host opens with) differ only in the state they hold, so the page is opened once
   and each is held and measured in turn (run.mjs). A mapping that drives its page (`page`) changes it, so each of its
   jobs is a page of its own. */
export function sharedPages(jobs, ask) {
  const out = [], at = new Map();
  for (const j of jobs) {
    if (j.t.mapping.page) { out.push([j]); continue; }
    const k = JSON.stringify([j.t.name, ask(j)]);
    if (!at.has(k)) out.push(at.set(k, []).get(k));
    at.get(k).push(j);
  }
  return out;
}

/* One page's accessibility reads split over up to `tabs` tabs, each a run of at least `least` reads, in order, the runs
   as even as can be; a read asked twice (`key`) is read once, the first, as one tab reading them in turn skipped the
   second. Each read is scoped to its own section and lets focus go after its Tab walk (ax.mjs tabOrder), so a copy of
   the page opened the same way answers it as the first tab would: one project's 274 reads on one page took 25.1 s of
   its 40 components' 35.1 s run while every other page was done by 5.5 s (2026-12-14, report 7125609f). */
export function readShares(jobs, key, { tabs, least }) {
  const seen = new Set(), list = jobs.filter((j) => !seen.has(key(j)) && seen.add(key(j)));
  const n = Math.max(1, Math.min(tabs, Math.floor(list.length / least)));
  if (!list.length) return [];
  const out = [];
  for (let i = 0, at = 0; i < n; i++) { const size = Math.floor(list.length / n) + (i < list.length % n ? 1 : 0); out.push(list.slice(at, at + size)); at += size; }
  return out;
}

/* A page driven into the state its mapping names, focus included; `live` where its host is (an app's route), holding
   what `docs` measures still (measuredOf). */
export async function drivePage(tab, t, { pseudo, plain = false, on, live = false, docs = null } = {}) {
  const m = t.mapping;
  // scrolled to a layer: the page scrolls that layer's element, or the box that holds it;
  // a mapping may name the box itself (`scroller`), which is how a page whose content
  // scrolls in a panel is scrolled to its 'end' or by a number
  const scroller = (m.page && m.page.scroller) || (typeof (m.page && m.page.scroll) === 'string' && m.page.scroll !== 'end' ? (m.layers || {})[m.page.scroll] : null);
  if (m.page) await hosts.drive(tab, { ...m.page, scroll: scrollFor(t, m.page.scroll), scroller }, { live, targets: measuredOf(t, docs) });
  const held = [];
  if (pseudo) {
    if (!on) throw new Error(`the :${pseudo} state needs the element that takes it — the mapping declares no \`state\` selector`);
    held.push(heldOn(on, { pseudo, plain }));
  }
  if (m.page && m.page.focus) held.push({ selector: m.page.focus, pseudo: 'focus-visible' });
  if (held.length) await forceState(tab, held);
}

/* Which folders the servers listening on a local port run from: [] where that
   cannot be read (no lsof, another user's process, nothing listening). A port
   can be held twice, once on IPv4 and once on IPv6, so every listener is read,
   on the base's own address when it is one. On-disk case (realpath.native), as
   lsof gives it on a disk that ignores case. */
export function servedFrom(port, host = null) {
  const sh = (c) => execSync(c, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  const ip = host && /^[\d.]+$|^\[.*\]$/.test(host) ? `@${host}` : '';
  let pids = [];
  try { pids = [...new Set(sh(`lsof -nP -ti tcp${ip}:${Number(port)} -sTCP:LISTEN`).trim().split('\n').filter(Boolean))]; } catch { return []; }
  return pids.flatMap((pid) => {
    try {
      const n = sh(`lsof -a -p ${Number(pid)} -d cwd -Fn`).split('\n').find((l) => l.startsWith('n'));
      return n ? [fs.realpathSync.native(n.slice(1))] : [];
    } catch { return []; }
  });
}

/* The refusal when the app on the port is another folder's: null when it is this
   checkout's, a folder inside it, a folder holding it (a monorepo's root serving
   the package, a proxy such as Docker's running from /), or not known; of
   several listeners, one of these is enough. What is
   left is a folder beside it: another checkout. */
export function foreignApp(from, repo) {
  const all = [].concat(from || []);
  const own = fs.realpathSync.native(repo);
  const under = (a, b) => a === b || a.startsWith(b.endsWith(path.sep) ? b : b + path.sep);
  return all.length && !all.some((f) => under(f, own) || under(own, f)) ? all[0] : null;
}

/* A temp folder of the run's own, keyed by the repo's path as well as its
   label: an eval copy carries its original's label, and shared one build
   folder with it, so each overwrote the other's cached build (2026-10-03). */
export function scratch(label, repo, what) {
  return path.join(os.tmpdir(), `parity-${label}-${crypto.createHash('sha1').update(repo).digest('hex').slice(0, 8)}-${what}`);
}

export function envOf(project) {
  let locale = 'en-GB';
  try {
    const { auditContext, homeOf } = createRequire(import.meta.url)('../snapshot/projects.cjs');
    const doc = project.config.project ? path.join(homeOf(project.config.project), 'design-system-context.md') : '';
    if (fs.existsSync(doc)) locale = auditContext(doc).language || locale;
  } catch { /* the default the toolkit writes when nobody has said otherwise */ }
  return { timezone: 'UTC', locale };
}

export async function session(project, { page = true, app = true, browser = true, say = console.log } = {}) {
  const P = project.parity;
  const REPO = project.repo;
  const label = project.config.project || path.basename(REPO);
  const cleanup = [];
  const close = () => { for (const c of cleanup.splice(0)) try { c(); } catch { /* best effort */ } };
  process.once('SIGINT', () => process.exit(130));
  process.on('exit', close);

  /* The story tool, built once per change: ten full runs in one day once
     rebuilt the same build ten times. A failed build says why; one that
     printed nothing read as a run that measured nothing. */
  async function storyBase() {
    const H = P.host;
    if (H.base) return H.base;
    // a build pinned on disk (`dir`): served as it is, never built; one that is not a built Storybook is refused
    if (H.dir) {
      const { pinnedBuild } = await import('./project.mjs');
      const b = pinnedBuild(H, project.where.doc);
      if (!b.index) throw new Error(`parity: host.dir ${b.dir} holds no built Storybook (an index.json and an iframe.html)`);
      if (b.stamp !== H.tag) throw new Error(`parity: host.dir ${b.dir} is stamped ${b.stamp ? `"${b.stamp}"` : 'with no tag (no .parity-tag)'}, not the tag ${H.tag} its project names: build it from that tag and stamp it`);
      const s = await serve(b.dir);
      cleanup.push(() => s.close());
      return s.base;
    }
    if (!H.build) throw new Error('parity: the storybook host needs `host.base` or `host.build`');
    // where the build goes: the project's own folder where the loader names one (a library built
    // elsewhere is built where the docs site serves its previews), else the run's scratch
    const out = project.storybookOut || scratch(label, REPO, 'build');
    buildStories(REPO, H.build, out, say, label);
    const s = await serve(out);
    cleanup.push(() => s.close());
    return s.base;
  }

  /* The running product. Started here when it is not up, the way a test
     suite creates its own database: a gate that skips half of itself when a
     server happens to be down reports green over pages nobody opened. */
  async function appUp() {
    const A = P.app || {};
    // a second checkout runs its own app beside the first: PARITY_APP_PORT moves it
    const port = process.env.PARITY_APP_PORT || A.port;
    const base = A.base ? A.base.replace('{port}', port) : null;
    if (!base) throw new Error('parity: a route needs `parity.app.base`');
    const ready = `${base}${A.ready || A.login || '/'}`;
    const answers = () => fetch(ready, { redirect: 'manual', signal: AbortSignal.timeout(2000) }).then((r) => r.status < 500, () => false);
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(new URL(base).hostname);
    let other = null;
    if (local && await answers()) {
      const u = new URL(base);
      const from = servedFrom(u.port || port, u.hostname);
      if (!from.length) say(`could not read which folder serves ${base} (lsof): reused as it is`);
      other = foreignApp(from, REPO);
    }
    if (other) throw new Error(`the app answering at ${base} is served from ${other}, not this checkout (${REPO}): its pages are another branch's. Stop it, or set PARITY_APP_PORT to a free port`);
    if (!await answers()) {
      if (!A.start) throw new Error(`parity: nothing answers at ${ready}, and the project says no way to start it (parity.app.start)`);
      say(`starting the app on ${base}…`);
      const log = scratch(label, REPO, 'app.log');
      const child = spawn(A.start.replace('{port}', port), { cwd: REPO, shell: true, detached: true, stdio: ['ignore', fs.openSync(log, 'w'), fs.openSync(log, 'a')], env: { ...process.env, ...(A.env || {}) } });
      cleanup.push(() => { try { process.kill(-child.pid, 'SIGTERM'); } catch { /* gone */ } });
      let up = false;
      for (let i = 0; i < 120 && !up; i++) { await sleep(500); up = await answers(); }
      if (!up) throw new Error(`the app did not come up at ${ready} — routes cannot be measured, and that is not a pass:\n${fs.readFileSync(log, 'utf8').split('\n').slice(-20).join('\n')}`);
    }
    let cookie = null;
    if (A.session) {
      try { cookie = execSync(A.session, { cwd: REPO, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim(); } catch { cookie = ''; }
      if (!cookie) throw new Error('the app is up but its session command gave no cookie — routes cannot be measured, and that is not a pass');
    }
    return { base, cookie };
  }

  const PAGE = page ? (P.host.kind === 'storybook'
    ? hosts.storybook({ base: await storyBase(), themeGlobal: ((project.config.paths || {}).storybook || {}).themeGlobal, frameGlobal: P.host.frameGlobal })
    // a second checkout serves its own components: PARITY_HOST_BASE moves the host, as PARITY_APP_PORT moves the app
    : hosts.host(P.host.kind, process.env.PARITY_HOST_BASE ? { ...P.host, base: process.env.PARITY_HOST_BASE } : P.host)) : null;
  const APP = app ? await appUp() : null;
  const ROUTES = APP ? hosts.app({ ...P.app, base: APP.base, schemes: project.schemes }) : null;
  const b = browser ? await launch({ chrome: CHROME }) : null;
  if (b) cleanup.push(() => b.close());
  /* code-standard 35: the time zone and the locale are the check's, never the
     machine's — UTC, and the project's own language from its context document. */
  const tabs = b ? pool(b.endpoint, envOf(project)) : null;

  const acquire = async () => {
    const tab = await tabs.acquire();
    if (APP && APP.cookie && !tab.signedIn) {
      const u = new URL(APP.base);
      await tab.send('Network.setCookie', { name: P.app.cookie, value: APP.cookie, domain: u.hostname, path: '/', httpOnly: true, sameSite: 'Lax' });
      tab.signedIn = true;
    }
    return tab;
  };

  /* A screen on its route, as its frame draws it: the caller releases the tab. */
  async function screen(t, tier) {
    if (!ROUTES || !t.mapping.route) throw new Error(`${t.name}: no route to open`);
    const tab = await acquire();
    try {
      await ROUTES.open(tab, { route: t.mapping.route, tier, viewport: screenWindow(t, t.spec.variants[0]), keepFocus: Boolean(t.mapping.page && t.mapping.page.focus), targets: measuredOf(t) });
      await drivePage(tab, t, { live: true });
      return tab;
    } catch (e) { await tabs.discard(tab); throw e; }
  }

  return { PAGE, ROUTES, APP, acquire, release: (t) => tabs.release(t), discard: (t) => tabs.discard(t), screen, close };
}
