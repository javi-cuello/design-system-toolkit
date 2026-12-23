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
 * Once a combination has missed and the page is live, each question is kept a second way: by the render, its own text
 * and the page's state as it was asked (pageTracker: the DOM, every open shadow root and same-origin frame, the CSSOM,
 * each element's scroll, form value and interactive pseudo-classes, the window's size and scroll, the focus, the
 * selection, the fonts, the animations and the media features), and asked so again when the chain misses. A change to
 * the walker's source misses the walker alone: the matched rules asked after it, of a page it left as it found it, are
 * kept by that page (the walker's source in the chain had missed every one of them, 440 of a reading's 729 page-seconds,
 * 2026-12-18). Kept so only where the question left the page as it found it (a reading of the page after the question
 * saw nothing change: no mutation, no flagged event, the same cheap fingerprint), the page read again before such an
 * answer is given; never after a CDP method that may change what no reading sees (a forced pseudo-class, an emulation:
 * READS_ONLY lists the rest), sent by the recorder or inside a question. Not in the state, so a stale answer where a
 * question depends on it: the page's JavaScript heap (globals a question reads), closed shadow roots, an element's
 * custom states (ElementInternals), a pointer position, a style Chrome keeps from a released forced state until
 * restyled (shared/cdp.mjs releaseStates), a running endless animation's time; and seen only where its full reading is
 * taken for another change, since no mutation or event says it: a form control's checked or value, or an element's
 * scroll, set by script with no event dispatched (hosts.mjs dispatches its own), a shadow root attached, a custom
 * element defined, a sheet's rules replaced or a declaration edited in place with the rule count unchanged, and what a
 * question changes after its reading after it (a programmatic scroll's event a frame later); the page is read again
 * before the first answer kept by state after a question, not before each of a run of them, so the answers in a run
 * are given by the state read before it. A question read around is
 * run as the page runs a script (an indirect eval inside an async function): a top-level const or let it declares no
 * longer outlives it, and its error reads "Uncaught (in promise)". TOOLKIT_READ_CACHE=verify asks the page at each such
 * hit and stops the reading on any difference.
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
export const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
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
export const cacheVerify = () => /^verify$/i.test(process.env.TOOLKIT_READ_CACHE || '');

/* The page's state, as one reading: in the page, a factory whose result answers [digest, changed], `changed` saying
   whether anything was seen to change since the last reading (or the tracker is new to this document). The digest is
   taken whole (pageState, below) only when something did; otherwise the last one is given back, so a reading costs a
   MutationObserver's records, a flag set by events, and a fingerprint of what neither sees (the window's size and
   scroll, the sheets and their rule counts, the fonts, the animations, the focus and selection, the address). Held on
   a symbol of the global, never a name a question enumerates. */
export function pageTracker() {
  const KEY = Symbol.for('toolkit.read-cache.tracker');
  const PSEUDO = [':hover', ':active', ':focus', ':focus-visible', ':focus-within', ':target', ':checked', ':indeterminate', ':placeholder-shown', ':autofill', ':user-invalid', ':user-valid', ':popover-open', ':modal', ':open', ':fullscreen', ':playing', ':paused', ':default', ':defined'];
  const MEDIA = ['(prefers-color-scheme: dark)', '(prefers-reduced-motion: reduce)', '(prefers-contrast: more)', '(forced-colors: active)', '(hover: hover)', '(pointer: fine)', '(inverted-colors: inverted)', '(prefers-reduced-transparency: reduce)', 'print'];
  const EVENTS = ['scroll', 'focusin', 'focusout', 'input', 'change', 'selectionchange', 'toggle', 'beforetoggle', 'resize', 'load', 'error', 'animationstart', 'animationend', 'animationcancel', 'transitionrun', 'transitionstart', 'transitionend', 'transitioncancel', 'fullscreenchange', 'close', 'cancel'];
  const sheetText = (s) => { let rules; try { rules = [...s.cssRules].map((r) => r.cssText).join('\n'); } catch { rules = '(unreadable)'; } return [s.href, s.disabled, s.media && s.media.mediaText, rules].join('\u0001'); };
  const countsOf = (list) => [...list].map((s) => { try { return `${s.cssRules.length}${s.disabled ? 'd' : ''}`; } catch { return 'x'; } }).join(',');
  const fingerprint = () => {
    const sel = getSelection(), vv = visualViewport, a = document.activeElement;
    return JSON.stringify([location.href, innerWidth, innerHeight, devicePixelRatio, scrollX, scrollY, vv && [vv.scale, vv.offsetLeft, vv.offsetTop, vv.width, vv.height],
      countsOf(document.styleSheets), countsOf(document.adoptedStyleSheets || []), document.fonts.status, document.fonts.size, document.getAnimations().map((x) => (x.effect && x.effect.getComputedTiming().iterations === Infinity ? x.playState : `${x.playState}${x.currentTime}`)).join(','),
      a && a.tagName, a && a.getAttribute && a.getAttribute('data-contract-id'), document.hasFocus(), sel && [sel.rangeCount, sel.type, sel.anchorOffset, sel.focusOffset, String(sel)], document.visibilityState, !!document.fullscreenElement]);
  };
  // the whole state: every root (the document, each open shadow root, each same-origin frame's document) by its markup,
  // its sheets by their rules' text, and each element's state the markup does not say
  const pageState = (observe) => {
    const out = [fingerprint(), MEDIA.map((q) => matchMedia(q).matches ? 1 : 0).join(''), [...document.fonts].map((f) => [f.family, f.style, f.weight, f.stretch, f.unicodeRange, f.status].join(' ')).join('|')];
    const roots = [document];
    for (let i = 0; i < roots.length; i++) {
      const root = roots[i], isDoc = root.nodeType === 9;
      observe(root);
      out.push(`#root ${i}`, isDoc ? root.documentElement ? root.documentElement.outerHTML : '' : root.innerHTML);
      for (const s of [...(root.styleSheets || []), ...(root.adoptedStyleSheets || [])]) out.push(sheetText(s));
      let n = 0;
      for (const el of root.querySelectorAll('*')) {
        n++;
        const bits = [];
        if (el.scrollTop || el.scrollLeft) bits.push(`s${el.scrollTop},${el.scrollLeft}`);
        if ('value' in el && /^(INPUT|TEXTAREA|SELECT|BUTTON|OUTPUT|OPTION)$/.test(el.tagName)) bits.push(`v${JSON.stringify(el.value)}${el.checked ? 'c' : ''}${el.indeterminate ? 'i' : ''}${el.selected ? 'o' : ''}${el.selectedIndex ?? ''}`);
        if (el.tagName === 'IMG') bits.push(`i${el.complete}${el.naturalWidth}x${el.naturalHeight}`);
        const on = PSEUDO.filter((p) => { try { return el.matches(p); } catch { return false; } });
        if (on.length) bits.push(on.join(''));
        if (el.shadowRoot) { bits.push(`r${roots.length}`); roots.push(el.shadowRoot); }
        if (el.tagName === 'IFRAME') { let d = null; try { d = el.contentDocument; } catch { /* another origin's: its own state unread */ } bits.push(d ? `f${roots.length}` : 'f-'); if (d) roots.push(d); }
        if (bits.length) out.push(`${n}:${bits.join(' ')}`);
      }
    }
    return out.join('\u0000');
  };
  const hex = async (text) => {
    if (!(globalThis.crypto && crypto.subtle)) return text;
    const b = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
    return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  };
  let t = globalThis[KEY];
  if (!t || t.doc !== document) {
    t = { doc: document, flag: true, digest: null, fp: null, observers: [] };
    const mark = () => { t.flag = true; };
    // (on the document too: an element's load or error never reaches the window, its path stops at the document)
    for (const e of EVENTS) { addEventListener(e, mark, true); document.addEventListener(e, mark, true); }
    document.addEventListener('selectionchange', mark, true);
    const seen = new WeakSet();
    t.observe = (root) => {
      if (seen.has(root)) return; seen.add(root);
      const o = new MutationObserver(mark); o.observe(root, { subtree: true, childList: true, attributes: true, characterData: true }); t.observers.push(o);
      if (root.nodeType === 9 && root !== document && root.defaultView) for (const e of EVENTS) { root.defaultView.addEventListener(e, mark, true); root.addEventListener(e, mark, true); }
    };
    t.read = async () => {
      let changed = t.flag; t.flag = false;
      for (const o of t.observers) if (o.takeRecords().length) changed = true;
      const fp = fingerprint();
      if (fp !== t.fp) changed = true;
      if (changed || t.digest == null) {
        // (what changes while the digest is hashed is a change after it: seen at the next reading)
        // (the page's own origin left out: the reader serves each run at a port of its own, the page the same)
        const text = pageState(t.observe).split(location.origin).join('(origin)');
        for (const o of t.observers) o.takeRecords();
        t.flag = false; t.fp = fingerprint(); t.digest = null;
        const d = await hex(text);
        t.digest = d;
      }
      return [t.digest, changed];
    };
    globalThis[KEY] = t;
  }
  return t.read();
}
// (a reading as an expression; how a recorder reads the page by default (`pageReads`), a test's stand-in in its place; and an expression asked with a reading before and after it, in one round trip: the
// expression run as the page runs a script, its completion value its answer)
const READ = `(${pageTracker})()`;
// (an answer Runtime.evaluate gives by no value at the top, a number JSON has no word for or a bigint, comes back
// undefined, as asked bare: inside the object it would come back null)
export const readAround = (expr) => `(async () => { const a = await ${READ}; const r = await (0, eval)(${JSON.stringify(expr)}); const b = await ${READ};
  return (typeof r === 'number' && (!Number.isFinite(r) || Object.is(r, -0))) || typeof r === 'bigint' ? { a, b } : { a, b, r }; })()`;
// the CDP methods a question may send that change nothing on the page (any other blinds the state: `blind` below)
const READS_ONLY = /^(CSS\.(getMatchedStylesForNode|getComputedStyleForNode|getInlineStylesForNode|getPlatformFontsForNode|enable)|DOM\.(getDocument|requestNode|describeNode|resolveNode|querySelector|querySelectorAll|getBoxModel|getContentQuads|getOuterHTML|enable)|Runtime\.(evaluate|callFunctionOn|getProperties|releaseObject|releaseObjectGroup)|Accessibility\.(enable|getFullAXTree|getPartialAXTree|queryAXTree|getChildAXNodes))$/;
export const pageReads = { read: (t) => t.evaluate(READ), around: (t, expr) => t.evaluate(readAround(expr)) };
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
   element, is over a megabyte). `stats`: another recorder's, where this one reads beside it for the same reading.
   Once live, each question is kept by the page's state too (the header): `verify` asks the page at each hit so kept
   (TOOLKIT_READ_CACHE=verify) and throws on any difference; `reads` reads the page's state (pageReads). */
export function recorder({ key, dir = cacheDir(), live, pool = () => false, verify = cacheVerify(), reads = pageReads, stats = { hits: 0, misses: 0, kept: 0, byState: 0, verified: 0, launched: false, pruned: pruneDaily(dir) } }) {
  let tab = null, scope = null, at = hash(key, 'start'), table = {}, dirty = false, log = [], render = null, isLive = false, keep = true;
  // the page's state as last read (`state`, a digest), whether nothing has been asked of the page since (`fresh`), the
  // questions asked since that wait for the next reading to say they left the page as they found it (`waiting`), and
  // whether this combination keeps any answer by state (`byState`: none, and no reading is spent to look one up)
  // (`blind`: a CDP method sent that may change what no reading sees, a forced pseudo-class or an emulation: nothing
  // after it in the combination is kept or found by state)
  let state = null, fresh = false, settled = false, waiting = [], byState = false, blind = false;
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
  // (an answer as kept, rebuilt whole: every part a new object and a pooled one copied, so it is handed out as it is,
  // and what a caller changes in it reaches nothing kept; copied again, a warm reading spent 7 s of its 36 in copies)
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
  const stateKey = (kind, text, d) => hash(scope, 'state', kind, text, d);
  const keepByState = (q, d) => { if (!keep || !scope) return; table[stateKey(q.kind, q.text, d)] = { r: q.kept, s: 1 }; dirty = true; byState = true; };
  // a reading of the page's state: anything changed since the last drops what waited on it (and the question being
  // asked, once it has touched the page); nothing changed keeps what waited, under the state they were asked in
  const reading = ([d, changed], q = null) => {
    if (changed) { if (q && q.started) q.dirty = true; } else for (const w of waiting) keepByState(w, d);
    waiting = []; state = d; fresh = true; settled = false;
  };
  // (settled: read on its own, nothing asked of the page since)
  const readNow = async () => { reading(await reads.read(await page())); settled = true; };
  // the tab a question is asked through: each evaluation read around in the same round trip, a raw send leaving the
  // state unknown until the next reading
  const tracked = (t, q) => Object.assign(Object.create(t), {
    evaluate: async (expr) => {
      let got;
      try { got = await reads.around(t, expr); } catch (e) { q.dirty = true; waiting = []; fresh = settled = false; throw e; }
      reading(got.a, q); q.started = true; reading(got.b, q);
      return got.r;
    },
    send: (method, params) => { q.started = true; fresh = settled = false; if (!READS_ONLY.test(method)) { q.dirty = true; blind = true; waiting = []; } return t.send(method, params); },
  });
  // the page brought to where the chain stands: the combination rendered, each question since asked again and held to
  // its kept answer
  const goLive = async () => {
    if (isLive) return;
    const t = await page();
    state = null; fresh = settled = false; waiting = [];
    if (render) await render(t);
    // (a question asked again here that sends what may change the page unseen blinds the state as it did when first asked)
    const again = Object.assign(Object.create(t), { send: (method, params) => { if (!READS_ONLY.test(method)) blind = true; return t.send(method, params); } });
    for (const s of log) {
      const got = await s.ask(again);
      if (!same(got, back(s.stored))) {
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
      if (waiting.length && isLive && keep) await readNow();
      flush();
      scope = at = hash(key, 'render', label);
      table = load(scope); log = []; render = renderIt; isLive = false; keep = true;
      state = null; fresh = settled = false; waiting = []; blind = false; byState = Object.values(table).some((e) => e && e.s);
      // (read: its date says so to prune)
      if (Object.keys(table).length) try { const t = new Date(); fs.utimesSync(fileOf(scope), t, t); } catch { /* gone meanwhile */ }
    }),
    step: (kind, text, ask) => serial(async () => {
      const k = hash(at, kind, text);
      // (a pooled part gone missing is a miss, never an error)
      let want, hit = !isLive && Object.hasOwn(table, k);
      if (hit) try { want = back(table[k].r); } catch { hit = false; delete table[k]; }
      if (hit) { stats.hits++; at = k; log.push({ kind, ask, stored: table[k].r, text }); return want; }
      if (!isLive) { stats.misses++; await goLive(); }
      const t = await page(), chain = keep && scope, track = chain && !blind;
      // kept by the page's state as it stands: read where nothing says it yet, and again before an answer so kept is
      // given after a question was asked of the page, so a change since (an event a frame late, a timer) is seen; a
      // run of answers so given shares the one reading before it, nothing asked of the page between them
      let byIt = null;
      if (track && byState) {
        if (!fresh) await readNow();
        else if (!settled && Object.hasOwn(table, stateKey(kind, text, state))) await readNow();
        const sk = stateKey(kind, text, state);
        if (Object.hasOwn(table, sk)) try { byIt = { want: back(table[sk].r), stored: table[sk].r, settled }; } catch { delete table[sk]; }
        if (byIt && !verify) { stats.hits++; stats.byState++; at = k; table[k] = { r: byIt.stored }; dirty = true; return byIt.want; }
      }
      const q = { kind, text, started: false, dirty: false };
      const r = await ask(track ? tracked(t, q) : t);
      at = k;
      if (chain) { q.kept = out(copy(r)); table[k] = { r: q.kept }; dirty = true; stats.kept++; }
      if (chain && track && !q.dirty && !blind) { if (fresh) keepByState(q, state); else waiting.push(q); }
      if (byIt) {
        // (verify: the page asked again where its state keeps an answer, held to it, and to leaving the page as it found it)
        const why = !same(byIt.want, r) ? `first at ${firstDiff(byIt.want, r)}` : q.dirty ? 'the question changed the page, though kept as one that leaves it as it found it' : null;
        if (why) {
          fs.rmSync(fileOf(scope), { force: true }); table = {}; dirty = false;
          throw new Error(`read cache (verify): the page's answer disagrees with the one kept by its state (${kind}, combination ${scope.slice(0, 12)}, ${String(text).slice(0, 60).replace(/\s+/g, ' ')}…, ${why}): the combination is dropped`);
        }
        stats.verified++;
        // (verify gives the next answer kept by state on the reading it would be given on unverified: the question asked
        // again left the page as it found it, a send among its asks one that reads only)
        if (!q.dirty) { fresh = true; settled = byIt.settled; }
      }
      return r;
    }),
    send: (method, params) => serial(async () => {
      await goLive();
      keep = false; waiting = []; settled = false;
      return (await page()).send(method, params);
    }),
    close: () => serial(async () => { if (waiting.length && isLive && keep) await readNow(); flush(); }),
  };
}

// node read-cache.mjs --prune <dir>: the daily prune in a process of its own (pruneDaily), niced; its claim let go at its end
if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })() && process.argv[2] === '--prune' && process.argv[3]) {
  const dir = process.argv[3];
  try { os.setPriority(19); } catch { /* run at the priority given */ }
  try { prune({ dir }); } finally { release(dir, process.argv[4] || ''); }
}
