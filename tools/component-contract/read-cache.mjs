/*
 * The self reading's page answers, kept by what determines them (from-code --self and --second): a change to how a
 * reading is interpreted (derive.cjs, from-code's node side) re-reads every component, and none of it re-runs Chrome.
 *
 * A reading renders a combination, then asks the page questions (the walk, a computed style, an element's matched
 * rules). Each answer is kept under a chain: the page's key (pageKey: every file the page is served, its faces among
 * them, the Chrome major, the system, the locale and time zone pinned, and the node code that drives Chrome), the render (what reaches the page: its args as
 * worked out, the pointer states it forces, from-code planLabel; and the render's own source), and every question asked since that render, in order, each by its
 * whole text (a page function travels as its source and its arguments, the walker's sources among them). A question
 * changed anywhere misses, and so does every one after it in that combination: the page is launched (lazily: a
 * reading whose every answer is kept never launches Chrome), the combination rendered and its earlier questions asked
 * again, each held to its kept answer (one the page no longer gives stops the reading and drops the combination), and
 * the rest asked of the page. A miss costs a render; a stale hit would be a wrong measure, so whatever the page could
 * depend on is in the key.
 *
 * One file per combination (gzipped JSON, written whole and renamed into place), under the toolkit's common .git beside
 * the measuring lock, so every worktree and every projects root shares it. TOOLKIT_READ_CACHE=off reads through Chrome
 * and keeps nothing (eval --twice reads so: it holds Chrome's readings to each other).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { lockDir } from '../shared/lock.mjs';
import { importClosure } from '../shared/import-closure.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
// the format of what is kept: a change to it moves every key
const VERSION = 'read-cache 1';
const hash = (...parts) => createHash('sha1').update(parts.map(String).join('\0')).digest('hex');
const copy = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/* Where two answers first part, as a path and both values (each cut to 80 characters): what a disagreement names. */
export function firstDiff(a, b, at = '') {
  if (same(a, b)) return null;
  if (a && b && typeof a === 'object' && typeof b === 'object' && Array.isArray(a) === Array.isArray(b)) {
    for (const k of [...new Set([...Object.keys(a), ...Object.keys(b)])]) { const d = firstDiff(a[k], b[k], `${at}${Array.isArray(a) ? `[${k}]` : `.${k}`}`); if (d) return d; }
  }
  const cut = (v) => { const t = JSON.stringify(v) ?? 'undefined'; return t.length > 80 ? `${t.slice(0, 77)}...` : t; };
  return `${at || '(the whole answer)'}: kept ${cut(a)}, now ${cut(b)}`;
}

export const cacheOff = () => /^(off|0|no|false)$/i.test(process.env.TOOLKIT_READ_CACHE || '');
export const cacheDir = () => path.join(lockDir(), 'read-cache');

/* The node code that shapes what the page answers beyond the files it is served: how Chrome is launched (its flags, the
   window), how a function is evaluated in it, how a pointer state is forced and a page navigated (cdp.mjs); how every
   render is waited on, its fonts, pictures, DOM and animations settled (hosts.mjs); how the page is served and its
   faces checked (served.mjs); and every file they import, followed (shared/import-closure.mjs), each whole. Never what
   builds the files served (site.mjs, to-code.mjs, to-markup.mjs): those files are in the key by their bytes, so a change
   to how they are built moves only the readings whose files it changes (report 23c3d2bb: site.mjs keyed whole read
   every component of every project cold, 5 material3 components 46 s warm and 301 s after a comment changed in it).
   The reader's interpretation is not among them: its questions carry their own source. */
export const pageCodeFiles = () => importClosure([path.join(HERE, '..', 'shared', 'cdp.mjs'), path.join(HERE, '..', 'parity', 'hosts.mjs'), path.join(HERE, 'served.mjs')]);

/* A page's key: its served files (a font's by its bytes), the Chrome it runs in (its major: a release within one lays
   text out alike, an assumption, not measured), the system, the locale and time zone it is pinned to (`env`) and the
   node code that drives it (`code`: pageCodeFiles' contents and whatever else the caller renders with). No font
   installed here is in it: the reader serves the project's faces and refuses any text they do not draw, save a
   character no served face has a glyph for (served.mjs facesMissing `lacks`), which the system's fallback face draws: that
   face is the system's (`system`), and a font installed by hand that takes the fallback over is not in the key. Not in it either: on Linux, how the text
   is rasterised (hinting, antialiasing, subpixel positioning) follows the machine's fontconfig settings, unread here. */
export function pageKey({ files, chrome, system, code, env = '' }) {
  const served = Object.keys(files).sort().map((f) => `${f}\0${Buffer.isBuffer(files[f]) ? hash(files[f].toString('base64')) : files[f]}`).join('\0');
  return hash(VERSION, served, chrome, system, code, env);
}

/* The cache kept from growing: a combination not read for `days` (a hit touches its file) is removed, then every pooled
   part no kept combination names (one written in the last day is left: a run still going may not have written the
   combination that names it yet), and a write a dead run left half done. Returns what it removed: { files, bytes }. */
export function prune({ dir = cacheDir(), days = 14, now = Date.now() } = {}) {
  const gone = { files: 0, bytes: 0 }, day = 864e5;
  const remove = (f, st) => { try { fs.rmSync(f); gone.files++; gone.bytes += st.size; } catch { /* another run took it */ } };
  const all = (() => { try { return fs.readdirSync(dir, { recursive: true }).map((f) => path.join(dir, f)); } catch { return []; } })();
  const named = new Set(), pools = [];
  for (const f of all) {
    let st; try { st = fs.statSync(f); } catch { continue; }
    if (!st.isFile()) continue;
    if (f.endsWith('.tmp')) { if (now - st.mtimeMs > day) remove(f, st); continue; }
    if (!f.endsWith('.json.gz')) continue;
    if (f.includes(`${path.sep}pool${path.sep}`)) { pools.push([f, st]); continue; }
    if (now - st.mtimeMs > days * day) { remove(f, st); continue; }
    try { for (const m of zlib.gunzipSync(fs.readFileSync(f)).toString().matchAll(/"\$pool":"([0-9a-f]{40})"/g)) named.add(m[1]); } catch { /* unreadable: its parts are pruned with it */ }
  }
  for (const [f, st] of pools) if (!named.has(path.basename(f, '.json.gz')) && now - st.mtimeMs > day) remove(f, st);
  return gone;
}
/* At most once a day, by the date of a stamp beside the cache, and never in a reading's time: the first reading past the
   day claims the prune (a `pruning` file made exclusively, one a dead prune left a day ago taken over) and hands it to a
   process of its own, niced and left running; every other reading goes on. Returns { background: pid } where it started
   one, else null. 2026-12-03: the stamp was written only once the prune ended, and a prune of a 10 GB cache (1.2 million
   files, each unzipped) ran past every reading's limit, so every reading started one of its own, four at a time, and
   none ended: a land's reading gate stopped at 900 s twice, 45 minutes and nothing judged. */
/* The claim holds its taker's token, and only that taker lets it go (release): a prune that took a dead one's claim
   over is never dropped by another's end. */
const claimOf = (dir) => path.join(dir, 'pruning');
export function release(dir, token) {
  try { if (fs.readFileSync(claimOf(dir), 'utf8') === token) fs.rmSync(claimOf(dir), { force: true }); } catch { /* gone */ }
}
/* `start` launches the prune (a test's stand-in in its place). */
export function pruneDaily(dir, { start = (args) => spawn(process.execPath, args, { detached: true, stdio: 'ignore' }) } = {}) {
  const stamp = path.join(dir, 'pruned'), claim = claimOf(dir), token = `${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2)}`;
  try { if (Date.now() - fs.statSync(stamp).mtimeMs < 864e5) return null; } catch { /* never pruned */ }
  if (!fs.existsSync(dir)) return null;
  const take = () => { try { fs.writeFileSync(claim, token, { flag: 'wx' }); return true; } catch { return false; } };
  if (!take()) {
    // (one a prune left over a day ago is a dead prune's: taken over by moving it aside under a name of this run's own,
    // which one run alone can do; a claim found fresh once moved, another's just taken, is put back)
    try { if (Date.now() - fs.statSync(claim).mtimeMs < 864e5) return null; } catch { /* gone: take it below */ }
    const aside = `${claim}.${token}`;
    try {
      fs.renameSync(claim, aside);
      if (Date.now() - fs.statSync(aside).mtimeMs < 864e5) { try { fs.linkSync(aside, claim); } catch { /* another holds one */ } fs.rmSync(aside, { force: true }); return null; }
      fs.rmSync(aside, { force: true });
    } catch { /* another moved it first */ }
    if (!take()) return null;
  }
  let was = null; try { was = fs.statSync(stamp); } catch { /* never pruned */ }
  try { fs.writeFileSync(stamp, ''); } catch { /* read-only: the claim alone holds it */ }
  // (a prune that never started gives the day back: the stamp as it was, the claim let go)
  const unstarted = () => { try { if (was) fs.utimesSync(stamp, was.atime, was.mtime); else fs.rmSync(stamp, { force: true }); } catch { /* left */ } release(dir, token); };
  try {
    const c = start([fileURLToPath(import.meta.url), '--prune', dir, token]);
    c.on('error', unstarted);
    c.unref();
    return { background: c.pid };
  } catch { unstarted(); return null; }
}
export const pageCode = () => pageCodeFiles().map((f) => `${path.basename(f)}\0${fs.readFileSync(f, 'utf8')}`).join('\0');

/* One reading's questions and their kept answers. `key` is the page's (pageKey), `live` launches the page and returns
   its tab (called at the first miss only). reset(label, render) starts a combination (`label` says what is rendered,
   `render` renders it on the live page when a miss needs it); step(kind, text, ask) answers one question, `ask(tab)`
   putting it to the page; send() is a question no key can say (it names node ids): it goes to the page and nothing
   after it in the combination is kept. `pool(object)` says which parts of an answer are kept once by their content,
   whatever answer or combination holds them (an element's matched styles: the tokens' :root rule, inherited by every
   element, is over a megabyte). `stats`: another recorder's, where this one reads beside it for the same reading. */
export function recorder({ key, dir = cacheDir(), live, pool = () => false, stats = { hits: 0, misses: 0, kept: 0, launched: false, pruned: pruneDaily(dir) } }) {
  let tab = null, scope = null, at = hash(key, 'start'), table = {}, dirty = false, log = [], render = null, isLive = false, keep = true;
  const fileOf = (k) => path.join(dir, k.slice(0, 2), `${k}.json.gz`);
  const write = (f, text) => {
    const tmp = `${f}.${process.pid}.${Date.now()}.tmp`;
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(tmp, zlib.gzipSync(text));
    fs.renameSync(tmp, f);
  };
  const load = (k) => { try { return JSON.parse(zlib.gunzipSync(fs.readFileSync(fileOf(k)))); } catch { return {}; } };
  // a pooled part, by the hash of its text: written once, read once per run
  const poolOf = (h) => path.join(dir, 'pool', h.slice(0, 2), `${h}.json.gz`), pooled = new Map();
  const out = (v) => {
    if (Array.isArray(v)) return v.map(out);
    if (!v || typeof v !== 'object') return v;
    if (pool(v)) { const text = JSON.stringify(v), h = hash(text); if (!pooled.has(h)) { if (!fs.existsSync(poolOf(h))) write(poolOf(h), text); else { const n = new Date(); try { fs.utimesSync(poolOf(h), n, n); } catch { /* pruned since: written again */ write(poolOf(h), text); } } pooled.set(h, v); } return { $pool: h }; }
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, out(x)]));
  };
  const back = (v) => {
    if (Array.isArray(v)) return v.map(back);
    if (!v || typeof v !== 'object') return v;
    if (typeof v.$pool === 'string' && Object.keys(v).length === 1) {
      if (!pooled.has(v.$pool)) pooled.set(v.$pool, JSON.parse(zlib.gunzipSync(fs.readFileSync(poolOf(v.$pool)))));
      return copy(pooled.get(v.$pool));
    }
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, back(x)]));
  };
  const flush = () => {
    if (!dirty || !scope) return;
    write(fileOf(scope), JSON.stringify(table));
    dirty = false;
  };
  const page = async () => { if (!tab) { tab = await live(); stats.launched = true; } return tab; };
  // the page brought to where the chain stands: the combination rendered, each question since asked again and held to
  // its kept answer
  const goLive = async () => {
    if (isLive) return;
    const t = await page();
    if (render) await render(t);
    for (const s of log) {
      const got = await s.ask(t);
      if (!same(got, s.want)) {
        if (scope) fs.rmSync(fileOf(scope), { force: true });
        table = {}; dirty = false;
        throw new Error(`read cache: the page's answer disagrees with the kept one (${s.kind}, combination ${scope ? scope.slice(0, 12) : 'before the first render'}, question ${log.indexOf(s) + 1} of ${log.length}, ${String(s.text).slice(0, 60).replace(/\s+/g, ' ')}…, first at ${firstDiff(s.want, got)}): the combination is dropped; read again, or with TOOLKIT_READ_CACHE=off`);
      }
    }
    isLive = true;
  };
  // one question at a time, in the order asked: questions asked side by side (Promise.all) that missed together each
  // replayed the combination, interleaved on the one page, and the chain of answers took the order they were answered in
  let queue = Promise.resolve();
  const serial = (f) => { const p = queue.then(f); queue = p.catch(() => {}); return p; };
  return {
    stats,
    reset: (label, renderIt) => serial(async () => {
      flush();
      scope = at = hash(key, 'render', label);
      table = load(scope); log = []; render = renderIt; isLive = false; keep = true;
      // (read: its date says so to prune)
      if (Object.keys(table).length) try { const t = new Date(); fs.utimesSync(fileOf(scope), t, t); } catch { /* gone meanwhile */ }
    }),
    step: (kind, text, ask) => serial(async () => {
      const k = hash(at, kind, text);
      // (a pooled part gone missing is a miss, never an error)
      let want, hit = !isLive && Object.hasOwn(table, k);
      if (hit) try { want = back(table[k].r); } catch { hit = false; delete table[k]; }
      if (hit) { stats.hits++; at = k; log.push({ kind, ask, want, text }); return copy(want); }
      if (!isLive) { stats.misses++; await goLive(); }
      const r = await ask(await page());
      at = k;
      if (keep && scope) { table[k] = { r: out(copy(r)) }; dirty = true; stats.kept++; }
      return r;
    }),
    send: (method, params) => serial(async () => {
      await goLive();
      keep = false;
      return (await page()).send(method, params);
    }),
    close: () => serial(async () => { flush(); }),
  };
}

// node read-cache.mjs --prune <dir>: the daily prune in a process of its own (pruneDaily), niced; its claim let go at its end
if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })() && process.argv[2] === '--prune' && process.argv[3]) {
  const dir = process.argv[3];
  try { os.setPriority(19); } catch { /* run at the priority given */ }
  try { prune({ dir }); } finally { release(dir, process.argv[4] || ''); }
}
