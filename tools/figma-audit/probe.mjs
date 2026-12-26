#!/usr/bin/env node
/*
 * Is the Figma bridge fit to draw in this file? Each check below answers one of the bridge's known failure modes, in
 * the order a fault hides the next, and the first that fails names the mode and what fixes it, so a draw that would
 * fail an hour in is refused in seconds, and a dropped call is never read as evidence about the file.
 *
 *   service    the one a run started (TOOLKIT_BRIDGE_PORT), else the project's docs service holding the file, else any
 *              service of this checkout the file is connected to, else the project's own, started on demand (serviceOf)
 *   port       nothing else listens on its port (a console MCP holding [::1] there takes the plugin: mode 4)
 *   connected  the file's Desktop Bridge is connected to it (a file switch or another plugin dropped it: mode 1)
 *   answers    a trivial call comes back (a call that hangs with the file connected: mode 1, the plugin stalled)
 *   instances  a layer inside an instance can be read by its id (after hours the plugin degrades and they "do not
 *              exist" on every call: mode 5, restart the plugin; figma_reload_plugin does not fix it; reads that
 *              only met "Unable to establish connection to Figma" are Figma's servers out of reach: a failure
 *              of its own, never mode 5, fixed by reopening the Figma app; reads that never answer in 5 s are the
 *              desktop app's stalled lookup, not checked, the library step deciding)
 *   library    a font loads and a library component imports (both hang in a file whose library API stalled: mode 3,
 *              reopen the plugin in that file; an import that only met that connection error is asked again in the
 *              other open files: one importing there puts it in this file's plugin, every one failing is an outage;
 *              the font load and each import bounded apart: a font that never answers refuses, an import that never
 *              answers passes with a warning as a fresh one does, report f3468c9b),
 *              and a library style and component not yet in the file import too, each bounded (FRESH). One of
 *              those never answering while the keys the file holds answer PASSES WITH A WARNING (`warn: true`), never a
 *              refusal (report 5977a55f): the bridge draws, and the cloud is no longer chosen at the probe. Every
 *              consumer says the warning (figma-route.mjs warnings: eval.mjs, audit-session.mjs, figmaRoute's `said`),
 *              and a component draw whose import then goes unanswered on its retry too falls to the cloud where the
 *              cloud reaches the file, else says "cloud not tried: <why>" (eval.mjs cloudFallBack, draw's fallBack)
 *
 * A payload bug (mode 2) is what is left when every check passes and one script still fails. A check with nothing to
 * check on the file's current page (no instance, no library instance) is said as skipped, never as passed.
 *
 *   node tools/figma-audit/probe.mjs --project <label> [--file <fileKey>]    (default: the library's draw.scratch)
 */
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import fs, { realpathSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { drawServiceFor, running, call, figmaExec, pick, statusOf, connectedService, ensureServiceFor, ours, serviceCommands } from './services.mjs';
import { samePath } from '../shared/real-path.mjs';
import { NS } from '../component-contract/cloud-draw.mjs';
import { lentFile } from '../component-contract/lend.mjs';
import { hiddenStyleKeys } from '../component-contract/to-figma.mjs';

const req = createRequire(import.meta.url);

/* A promise given up on after ms, as a timeout error: a stalled bridge never answers, so waiting is the fault. */
const within = (p, ms, what) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(Object.assign(new Error(`${what}: no answer in ${ms / 1000} s`), { timeout: true })), ms); })]).finally(() => clearTimeout(t)); };

/* In the file: the first instance with a child, that child read back by id; a font loaded; a remote component
   imported by key. Each says what it found, so a file with no instance or no library says so rather than passing. */
export const IN_FILE = `
const out = {};
const step = async (k, f) => { try { out[k] = await f(); } catch (e) { out[k] = { error: String(e && e.message || e) }; } };
// (the bridge runs with documentAccess "dynamic-page": an instance's main is read with getMainComponentAsync, never
// the mainComponent getter, which throws there)
const insts = figma.currentPage.findAllWithCriteria({ types: ['INSTANCE'] });
// Figma's servers not answering ("Unable to establish connection to Figma") costs 10 s a call, and the in-file check
// has 65: one count of those waits for both steps, at most three in all, and the first such message kept
const OFFLINE = /unable to establish connection to figma/i;
// A lookup bounded at 11 s, just past that 10 s error, so a read Figma's servers do not answer still says so: Figma's
// desktop app can leave a lookup unanswered for good (every by-id read of an instance's layer on carbon's About page,
// 8 of 8, while the hosts, a font and the imports answered in milliseconds, 2026-12-08), and one such read held the
// whole check to its 70 s, said as mode 3, a font or an import hanging. LATE is what a lookup past its bound gives;
// READ_MS, when set, is the bound (the test's)
const LATE = {};
const BOUND = typeof READ_MS !== 'undefined' ? READ_MS : 11000;
// Every call is bounded by the run's deadline too (globalThis.__toolkitDeadline, set by the service, figma-audit
// server.mjs), less 5 s to answer: a font load or an import that never answers (mode 3) held the check past its 65 s,
// and its run went on in Figma after the probe gave up, so a retry met the file "busy with run 9" (report d4c0f1e1).
// Past it, a call gives LATE, so the code ends within its time, its run mark cleared, and says what never answered
const END = globalThis.__toolkitDeadline ? globalThis.__toolkitDeadline - 5000 : Infinity;
const bounded = async (p, ms = BOUND) => { const b = Math.max(0, Math.min(ms, END - Date.now())); if (b === Infinity) return p; let t; try { return await Promise.race([p, new Promise((ok) => { t = setTimeout(() => ok(LATE), b); })]); } finally { clearTimeout(t); } };
let waits = 0, waited = null;
const offline = (msg) => { if (!OFFLINE.test(msg)) return false; waits++; waited = waited || msg; return true; };
await step('instances', async () => {
  // the degraded plugin (mode 5) loses every instance's insides, so the first of up to three that reads back passes
  // (a read that fails on the plugin answers at once; one Figma's servers do not answer waits 10 s, counted above);
  // one instance can fail alone where its insides are another library's, which Figma fetches from its servers
  // ("Unable to establish connection to Figma"); in the library's own file only its own components' instances count.
  // The child read is the first that is not an instance (its insides are this file's), else the first.
  // Verdict: any null read is mode 5 ('gone'); any other throw is { error } (mode 5?); only when every failed read was
  // that connection error is it { unreachable }: Figma's servers did not answer, which says nothing of the plugin
  const own = typeof OWN !== 'undefined' && OWN;
  // (every try counts toward the three, a lookup that waited on Figma's servers too. In the library's own file such a
  // lookup that met it is no proof of Figma's servers down: Figma answers a main it cannot give (why, unproven) with the same "Unable to establish connection" (figma-console issue #133), and the drawing, taking its
  // components from the file itself, needs none of it. Read as an outage, it refused carbon's connected, answering file
  // and asked the person to reopen it (2026-12-07): skipped, as an instance of another library is)
  let tried = 0, reads = 0, gone = false, threw = null, unreached = false, hung = 0;
  for (const n of insts.slice(0, 200)) {
    // (two reads that never answered end it: at most 22 s, leaving the library step its three waits within the 65)
    if (tried >= 3 || hung >= 2) break;
    if (!n.children || !n.children.length) continue;
    // (a lookup Figma's servers do not answer is met like a read that met them: noted, and the next instance tried)
    if (own) { let m; try { m = await bounded(n.getMainComponentAsync()); if (m === LATE) { hung++; tried++; continue; } } catch (e) { if (!offline(String(e && e.message || e))) throw e; tried++; continue; } if (!m || m.remote) continue; }
    tried++; reads++;
    const c = n.children.find((k) => k.type !== 'INSTANCE') || n.children[0];
    // (in the library's own file an own instance's insides are the file's: none is fetched from Figma's servers, so a read
    // that meets "Unable to establish connection" is Figma's answer for an id it cannot find (issue #133), the degraded
    // plugin, mode 5: carbon's tab loaded fonts and remote mains at once while its own insides failed so, 2026-12-07)
    // (bounded: a read that never answers is counted, and the next instance tried)
    try { const got = await bounded(figma.getNodeByIdAsync(c.id)); if (got === LATE) { hung++; continue; } if (got) return 'ok'; gone = true; } catch (e) { const msg = String(e && e.message || e); if (offline(msg)) { if (own) gone = true; else unreached = true; } else threw = threw || msg; }
  }
  if (gone) return 'gone';
  if (threw) return { error: threw };
  // (only reads that never answered: no proof of mode 5, whose reads come back null at once; said, and the import decides)
  if (hung && !unreached) return { unanswered: hung };
  // (no layer read at all, only lookups unanswered: said so, never as insides that could not be read)
  if (unreached) return { unreachable: waited, ...(!reads && { unread: true }), ...(hung && { unanswered: hung }) };
  return own ? "none of this file's own on this page" : 'none on this page';
});
// The font load and each library import below are bounded apart (BOUND, 11 s): a hang says which call hung, and an
// import's alone passes with a warning (probe()), where one bound over the whole check refused it as mode 3 (report f3468c9b)
await step('font', async () => { const t0 = Date.now(); if (await bounded(figma.loadFontAsync({ family: 'Inter', style: 'Regular' })) === LATE) return { unanswered: 'the font load' }; return Date.now() - t0; });
await step('library', async () => {
  // the library's own file: the drawing takes its components from the file itself, never asked of a library: to-figma's ownFile
  if (typeof OWN !== 'undefined' && OWN) return "not needed: this is the library's own file, whose components the drawing takes from it";
  // the first library component that imports passes: an old library's instance refusing is not the bridge's fault,
  // so up to five are tried, and it fails only when every one did
  // (an import that cannot reach Figma's servers says nothing of the bridge, but stops the draw: said apart as unreachable)
  // The library's own keys, from its stored snapshot (KEYS, [key, isSet]), are imported first, with a budget of their
  // own: the page the person left open decides nothing. Its instances spent the three waits on reads Figma answers
  // "Unable to establish connection" for an id it cannot find (issue #133), and a project's drawing file was refused
  // as Figma's servers down with no import ever asked (2026-12-07). Any key that imports passes; only keys whose every
  // import met that error are unreachable; one refused otherwise is said as it is
  if (typeof KEYS !== 'undefined' && KEYS.length) {
    let failed = null, offlineOnly = null;
    for (const [key, isSet] of KEYS.slice(0, 2)) {
      const t1 = Date.now();
      // (a key the cloud imported in this file for the drawing, LENT, is read here by its id, as the drawing takes it:
      // Figma's desktop app can stop answering a plugin's component imports while it answers a lookup by id, 2026-12-07)
      const lent = typeof LENT !== 'undefined' && LENT[key];
      // (bounded as the instance reads are: one past it falls to the import)
      if (lent) { const n = await bounded(figma.getNodeByIdAsync(lent.id)); if (n !== LATE && n && n.key === key) return Date.now() - t1; }
      try { if (await bounded(isSet ? figma.importComponentSetByKeyAsync(key) : figma.importComponentByKeyAsync(key)) === LATE) return { unanswered: [(isSet ? 'component set ' : 'component ') + key] }; return Date.now() - t1; }
      catch (e) { const msg = String(e && e.message || e); if (OFFLINE.test(msg)) offlineOnly = offlineOnly || msg; else failed = failed || msg; }
    }
    if (failed) throw new Error("none of the library's own keys imported: " + failed);
    return { unreachable: offlineOnly, keys: KEYS.slice(0, 2) };
  }
  // (a lookup or an import that waited on Figma's servers counts toward the five, and the three waits shared with the
  // instance step end it: once they are spent, no call is made)
  if (waits >= 3) return { unreachable: waited };
  let tried = 0, first = null, unreached = false;
  const seen = new Set(), keys = [];
  // (at most 200 instances looked at, so a page of thousands never runs into the timeout read as a stall)
  for (const n of insts.slice(0, 200)) {
    if (tried >= 5 || waits >= 3) break;
    let counted = false;
    try {
      const m = await bounded(n.getMainComponentAsync());
      if (m === LATE) return { unanswered: ['the main of instance ' + n.id] };
      if (!m || !m.remote || seen.has(m.key)) continue;
      seen.add(m.key); keys.push([m.key, false]); tried++; counted = true;
      const t1 = Date.now();
      if (await bounded(figma.importComponentByKeyAsync(m.key)) === LATE) return { unanswered: ['component ' + m.key] };
      return Date.now() - t1;
    } catch (e) { const msg = String(e && e.message || e); if (offline(msg)) { unreached = true; if (!counted) tried++; } else first = first || msg; }
  }
  if (first) throw new Error(tried + ' tried, none imported: ' + first);
  if (unreached) return { unreachable: waited, keys };
  return 'no library instance on this page';
});
// A library style and component this file was never given (FRESH, picked by probe()), each import bounded: the keys above
// are lent or long imported, and Figma's docs say nothing of a second import of a key being fetched rather than served
// from the file's copy (figma.importStyleByKeyAsync, importComponentByKeyAsync: "Loads a ... from the team library",
// https://developers.figma.com/docs/plugins/api/figma/). A probe passed a scratch file whose two keys were lent while the
// draw's text styles and a component never imported: one screen 208 s against 3 s an hour before (2026-12-11). What it
// imports is kept on the file's root ('probe-imported'), so the next probe takes another; every one taken, the first is
// asked again and said as maybe the file's copy. Per kind: a refusal tries the next (three at most); one past its bound
// or meeting the connection error ends the kind, so the step waits at most two bounds
if (typeof FRESH !== 'undefined' && !(typeof OWN !== 'undefined' && OWN)) await step('fresh', async () => {
  // (not asked where the library step did not pass, which probe() reads first, nor once the three waits are spent: an
  // outage's 10 s waits here would push the whole check past its 65 s, said as mode 3, never as Figma's servers down)
  if ((out.library && typeof out.library === 'object') || waits >= 3) return 'not asked: the library step did not pass';
  let had = []; try { had = JSON.parse(figma.root.getSharedPluginData(${JSON.stringify(NS)}, 'probe-imported') || '[]'); } catch (e) { had = []; }
  if (!Array.isArray(had)) had = [];
  const late = [], cached = [], keys = [];
  let refused = null, unreached = null, t0 = Date.now(), any = false;
  for (const list of [FRESH.styles || [], FRESH.components || []]) {
    if (!list.length) continue;
    const left = list.filter(([k]) => !had.includes(k));
    if (!left.length) cached.push(list[0][0]);
    let done = false, why = null;
    for (const [key, kind] of (left.length ? left : list).slice(0, 3)) {
      const what = (kind === 'style' ? 'style ' : 'component ') + key;
      try {
        const n = await bounded(kind === 'style' ? figma.importStyleByKeyAsync(key) : kind ? figma.importComponentSetByKeyAsync(key) : figma.importComponentByKeyAsync(key));
        if (n === LATE) { late.push(what); break; }
        if (!had.includes(key)) had.push(key);
        done = any = true; break;
      } catch (e) { const msg = String(e && e.message || e); if (offline(msg)) { unreached = unreached || msg; keys.push([key, kind]); break; } why = why || msg; }
    }
    if (!done && why && !late.length && !unreached) refused = refused || why;
  }
  if (any) try { figma.root.setSharedPluginData(${JSON.stringify(NS)}, 'probe-imported', JSON.stringify(had.slice(-200))); } catch (e) { /* a file that keeps nothing: the next probe takes the same keys */ }
  if (late.length) return { unanswered: late };
  if (unreached) return { unreachable: unreached, keys };
  if (refused) return { error: refused };
  return any ? { ms: Date.now() - t0, ...(cached.length && { cached }) } : 'no library style or component in the snapshot';
});
return out;`;

/* In another open file: the keys whose import met only the connection error, imported there. 'imports' when one does;
   { offline } when every one met that error too; any other answer said as it is, which proves neither way. */
export const ELSEWHERE = `
let offline = null, other = null;
// (each import bounded by the run's deadline less 5 s, as IN_FILE's: one that never answers ends the code, never its run)
const END = globalThis.__toolkitDeadline ? globalThis.__toolkitDeadline - 5000 : Infinity, LATE = {};
const bounded = async (p) => { const b = Math.max(0, END - Date.now()); if (b === Infinity) return p; let t; try { return await Promise.race([p, new Promise((ok) => { t = setTimeout(() => ok(LATE), b); })]); } finally { clearTimeout(t); } };
for (const [key, isSet] of KEYS) {
  try { if (await bounded(isSet === 'style' ? figma.importStyleByKeyAsync(key) : isSet ? figma.importComponentSetByKeyAsync(key) : figma.importComponentByKeyAsync(key)) === LATE) return { error: 'an import never answered within its time' }; return 'imports'; }
  catch (e) { const msg = String(e && e.message || e); if (/unable to establish connection to figma/i.test(msg)) offline = offline || msg; else other = other || msg; }
}
return other ? { error: other } : { offline };`;
/* The two as they are sent, what the caller knows set before them. */
export const inFileCode = ({ own = false, keys = null, lent = {}, fresh = null } = {}) => (own ? 'const OWN = true;\n' : '') + (keys && keys.length ? `const KEYS = ${JSON.stringify(keys)};\n` : '') + (Object.keys(lent).length ? `const LENT = ${JSON.stringify(lent)};\n` : '') + (fresh ? `const FRESH = ${JSON.stringify(fresh)};\n` : '') + IN_FILE;
export const elsewhereCode = (keys) => `const KEYS = ${JSON.stringify(keys)};\n${ELSEWHERE}`;

/* The checks, run in order until one fails; each { check, ok, said }. `io` is the world (the service, the port's
   listeners, the calls), which the test replaces. `through`: the last check to run ('answers' for a read that draws
   nothing and imports nothing: bin/audit). */
export async function probe(label, fileKey, io, { through = null } = {}) {
  const out = [];
  // `skipped`: passed with nothing to check (no instance, no library instance on the page), said apart. A failure names
  // its `cause`, which to-figma.mjs chooseRoute reads: 'plugin' (the bridge's own: its service, port, connection, plugin
  // tab, font or library API; the cloud does not share it), 'library' (an import the library refused), 'servers' (Figma's
  // servers out of reach from every open file); the cloud meets the last two too. 'plugin' is the default on purpose: a
  // failure the bridge met is the bridge's unless it is proven the library's or the servers', and the cloud's own first
  // call (eval.mjs, `return 1`) still refuses a run the cloud cannot draw either
  const say = (check, ok, said, skipped = false, cause = 'plugin') => { out.push({ check, ok, said, ...(skipped && { skipped: true }), ...(!ok && { cause }) }); return ok; };
  // (a service that could not be had says why, the fix it names in place of the caller's: the dashboards service down, another checkout's)
  let svc = null, why = null;
  try { svc = await io.service(fileKey); } catch (e) { why = e.message; }
  if (!say('service', !!svc, svc ? `port ${svc.port}${svc.borrowed ? `, which ${fileKey} is connected to (it serves ${svc.data})` : ''}` : `no docs service running for ${label}: ${why || io.serviceFix || 'start it (tools/figma-audit/README.md)'}`)) return out;
  const own = new Set([svc.pid, ...(io.servicePids ? io.servicePids(svc) : [])].map(String));
  const others = io.listeners(svc.port).filter((pid) => !own.has(String(pid)));
  if (!say('port', !others.length, others.length ? `mode 4: another process (${others.join(', ')}) listens on ${svc.port}, and the plugin may dial it: give the project a port no MCP holds, or stop that one with its owner's OK` : 'only the service listens')) return out;
  let status;
  try { status = await within(io.status(svc), 5000, 'status'); } catch (e) { say('connected', false, `the service did not answer /status: ${e.message}`); return out; }
  const files = (status.files || []).map((f) => f.fileKey);
  if (!say('connected', files.includes(fileKey), files.includes(fileKey) ? 'the Desktop Bridge is connected' : `mode 1: ${fileKey} is not connected to the service on port ${svc.port} (connected: ${files.join(', ') || 'none'}): open the file in Figma and run the Desktop Bridge plugin in it`)) return out;
  try { await within(io.exec(svc, fileKey, 'return 1', 10000), 12000, 'a trivial call'); say('answers', true, 'a trivial call came back'); } catch (e) { say('answers', false, `mode 1: ${e.message}: the plugin is connected but not answering; close and reopen it in the file`); return out; }
  if (through === 'answers') return out;
  let r;
  // a timeout here is the stalled library API (mode 3); any other error is the script's or the file's, said as it is
  // (the library's keys imported through the cloud first where the caller lends them, as the drawing's are: one the
  // cloud could not lend is imported here, as before)
  let lentKeys = {};
  // (only the keys the check imports, the first two: IN_FILE's KEYS.slice(0, 2); io.lend checks each alive in this file
  // before it is given, lend.mjs, so a lent id the desktop app's copy does not hold falls to the import, bounded here)
  if (!io.own && io.lend && io.keys && io.keys.length) { try { lentKeys = (await io.lend(fileKey, io.keys.slice(0, 2).map(([key]) => ({ key })), (code, ms, says) => io.exec(svc, fileKey, code, ms, says))).lent || {}; } catch { lentKeys = {}; } }
  // (the fresh keys: a library style and component this file was never given, none lent nor checked above: FRESH in IN_FILE)
  const given = new Set([...Object.keys(lentKeys), ...(io.keys || []).map(([k]) => k)]);
  const cand = !io.own && io.fresh ? io.fresh(fileKey) : null;
  const fresh = cand && { styles: (cand.styles || []).filter(([k]) => !given.has(k)), components: (cand.components || []).filter(([k]) => !given.has(k)) };
  try { r = await within(io.exec(svc, fileKey, inFileCode({ own: io.own, keys: io.keys, lent: lentKeys, fresh }), 65000, { does: 'reads', leaves: 'probe' }), 70000, 'the in-file checks'); } catch (e) { say('library', false, /timed? ?out|no answer|plugin_timeout/i.test(e.message) ? `mode 3: ${e.message}: a font load or a library import hangs; reopen the plugin in this file` : `the in-file checks failed: ${e.message}`); return out; }
  const err = (x) => x && typeof x === 'object' && x.error;
  // Figma's servers out of reach (an instance's insides or an import met only "Unable to establish connection to
  // Figma") says nothing of the plugin, but no draw goes through it: every library import waits out its bound, and the
  // first component outran its nine minutes with every later one to follow (2026-12-04). So it fails, with its own cause
  // and fix, never as mode 5 or a stalled API (`unreachable`, for the caller); the file named by the name the bridge gives
  const nameOf = (k) => ((status.files || []).find((f) => f.fileKey === k) || {}).fileName || k;
  const name = nameOf(fileKey);
  // Only what was seen is said. The same imports are asked in the other open files (up to three, at once): one that
  // imports there puts the fault in this file's plugin tab, never Figma's servers; only every file meeting the error
  // is an outage. A probe once said "Figma can't reach its servers: reopen the Figma app" when one tab's imports had
  // stopped answering and the network was fine (2026-12-07)
  const down = async (check, msg, keys) => {
    const others = keys && keys.length ? files.filter((k) => k !== fileKey).slice(0, 3) : [];
    const seen = await Promise.all(others.map(async (k) => { try { return [k, await within(io.exec(svc, k, elsewhereCode(keys), 25000, { does: 'reads', leaves: 'import' }), 27000, 'an import')]; } catch (e) { return [k, { error: e.message }]; } }));
    const fine = seen.filter(([, r]) => r === 'imports').map(([k]) => nameOf(k));
    const off = seen.filter(([, r]) => r && r.offline).map(([k]) => nameOf(k));
    const said = fine.length ? `imports in ${name} are not answering (${msg}); ${fine.join(', ')} ${fine.length > 1 ? 'import' : 'imports'} fine: close and reopen the Desktop Bridge plugin in ${name}`
      : off.length && off.length === seen.length ? `imports in every open file (${[name, ...off].join(', ')}) met "${msg}": Figma can't reach its servers; reopen the Figma app, then run the bridge in ${name}`
      : `imports in ${name} are not answering (${msg}); ${seen.length ? `no other open file imported to compare (${seen.map(([k, r]) => `${nameOf(k)}: ${(r && (r.error || r.offline)) || String(r)}`).join('; ')})` : keys && keys.length ? 'no other open file to compare' : 'no import was asked here to repeat in another file'}: close and reopen the Desktop Bridge plugin in ${name}, and if they still do not answer, the Figma app`;
    out.push({ check, ok: false, unreachable: true, said, cause: !fine.length && off.length && off.length === seen.length ? 'servers' : 'plugin' }); return out;
  };
  // (a layer read on the page left open that met "Unable to establish connection" is no outage: Figma says the same of an
  // id it cannot find (figma-console issue #133), and that page is none the drawing reads. Blocking on it refused carbon's
  // and a project's drawing file, connected, whose fonts and imports answered at once (2026-12-07); the outage gate is the
  // library step's import of a real key, below)
  if (r.instances && r.instances.unanswered && !r.instances.unreachable) say('instances', true, `not checked: ${r.instances.unanswered} ${r.instances.unanswered > 1 ? 'lookups' : 'lookup'} on the page left open never answered in 11 s (Figma's desktop app can stall a lookup while answering every other call; a degraded plugin answers null at once), so ${io.own ? "the draw goes on, the library's own file drawing from its components, not this page's instances, and says any component that fails" : 'the import below decides'}`, true);
  else if (r.instances && r.instances.unreachable) say('instances', true, `not checked: a layer on the page left open did not read back (${r.instances.unreachable}); Figma says that of an id it cannot find as well, so the import below decides`, true);
  else if (err(r.instances)) { say('instances', false, `mode 5?: reading a layer inside an instance threw (${r.instances.error}): if it says the node does not exist, restart the plugin`); return out; }
  // (in the library's own file the check reads the page the person last left open, whose instances the drawing never
  // reads: it draws from the file's components on pages of its own. A layer there unread is said and the draw goes on,
  // each component's own failure said by the draw; blocking on it asked the person to restart carbon's plugin over an
  // About page's samples while material3 drew 27 of 27, 2026-12-07)
  else if (io.own && r.instances === 'gone') say('instances', true, "mode 5?: a layer inside an instance on the page left open does not read back by its id; the library's own file draws from its components, not this page's instances, so the draw goes on and says any component that fails", true);
  else if (!say('instances', r.instances !== 'gone', r.instances === 'gone' ? 'mode 5: a layer inside an instance does not exist by its id: the plugin has degraded; restart it (reloading does not fix it)' : r.instances === 'ok' ? 'a layer inside an instance reads back' : `not checked: ${r.instances}`, r.instances !== 'ok' && r.instances !== 'gone')) return out;
  // (a font load or an import that never answered by the run's deadline, IN_FILE's bounded: the stalled library API, the
  // bridge's own, said before the run could outlast its call)
  // A font load that never answered refuses: no text draws without it. A library import (or the lookup before it) that
  // never answered, the font loaded, passes with a warning, as a fresh one does below: the draw retries each import
  // that hangs after the rest, on the cloud where it reaches the file (b4383023, 208d31ac; report f3468c9b)
  if (r.font && typeof r.font === 'object' && r.font.unanswered) { say('library', false, `mode 3: ${r.font.unanswered} never answered in 11 s: the font loads hang; close and reopen the Desktop Bridge plugin in ${name}`); return out; }
  if (r.library && typeof r.library === 'object' && r.library.unanswered) { out.push({ check: 'library', ok: true, warn: true, said: `font in ${r.font} ms; ${r.library.unanswered.join(', ')} never answered in 11 s: drawn on the bridge; a drawing whose import never answers is drawn again after the rest, on Figma's cloud where it reaches the file, else on the bridge, and named. If many are, close and reopen the Desktop Bridge plugin in ${name}` }); return out; }
  if (err(r.font) || err(r.library)) { say('library', false, `${err(r.font) ? `the font did not load (${r.font.error})` : `a library component did not import (${r.library.error}): unpublished, or this file cannot reach its library`}`, false, err(r.font) ? 'plugin' : 'library'); return out; }
  if (r.library && r.library.unreachable) return down('library', r.library.unreachable, r.library.keys);
  // (a fresh import past its bound is the bridge's: the draw's own imports of keys the file lacks would hang the same, and
  // the cloud, which imports them in under a second, draws instead: cause 'plugin', chooseRoute)
  const f = r.fresh;
  // (passed, said as a warning (`warn`), never a refusal: the keys the file holds answer, so every drawing whose imports
  // it holds draws, and one whose import never answers is retried after the rest and named by the draw (eval.mjs draw).
  // Refusing here stopped a whole scoped redraw over one key, its cloud backup unable to reach the scratch file, and the
  // person keeps the plugin open between runs (report 5977a55f, 2026-12-15). No Figma source says why an import never
  // answers nor what clears it short of reopening the plugin or the file, so the run cannot fix it, only go on round it)
  if (f && f.unanswered) { out.push({ check: 'library', ok: true, warn: true, said: `an import of a library key not yet in this file never answered (${f.unanswered.join(', ')}) in 11 s, while the keys it already holds answer: drawn on the bridge; a drawing whose import never answers is drawn again after the rest, on Figma's cloud where it reaches the file, else on the bridge, and named. If many are, close and reopen the Desktop Bridge plugin in ${name}` }); return out; }
  if (f && f.unreachable) return down('library', f.unreachable, f.keys);
  if (err(f)) { say('library', false, `a library key not yet in this file did not import (${f.error}): unpublished, or this file cannot reach its library`, false, 'library'); return out; }
  const freshSaid = f && typeof f.ms === 'number' ? `; a style and a component not yet in this file imported in ${f.ms} ms${f.cached ? ` (${f.cached.join(', ')} imported by an earlier probe: the answer may be the file's own copy)` : ''}` : typeof f === 'string' ? `; fresh imports not checked: ${f}` : '';
  say('library', true, `font in ${r.font} ms; ${typeof r.library === 'number' ? `a library component imported in ${r.library} ms` : `import not checked: ${r.library}`}${freshSaid}`, typeof r.library !== 'number' && !(f && typeof f.ms === 'number'));
  return out;
}

/* The real world for a project: its service (or the run's, drawServiceFor), every process of it (a --watch parent and
   its child alike), the port's listeners, its /status, and code run in the file. `fix`: the one step that starts a
   service, as the caller would have it taken (eval.mjs --draw names its own); by default the service started by hand. */
/* Up to two of the library's own published keys, from its stored snapshot (each component's figma.json: its set's key,
   else its own), by folder name: none hidden from publishing (a name starting _ or .), never one the snapshot lacks. */
export const keysOf = (dir, n = 2) => {
  let names = []; try { names = fs.readdirSync(dir).sort(); } catch { return []; }
  const out = [];
  for (const f of names) {
    if (out.length >= n) break;
    let j; try { j = JSON.parse(fs.readFileSync(path.join(dir, f, 'figma.json'), 'utf8')); } catch { continue; }
    if (!j || typeof j.key !== 'string' || /^[_.]/.test(String(j.name || ''))) continue;
    out.push([j.key, !!j.set]);
  }
  return out;
};
/* The candidates for the fresh imports (IN_FILE's FRESH): up to six library text then paint styles from the stored tokens
   (none binding a variable hidden from publishing),
   and up to six components from the stored snapshot (keysOf), none the cloud lent into this file (its cache, `lent`,
   lend.mjs lentFile): a lent key is in the file already. { styles: [[key, 'style']], components: [[key, isSet]] }. */
export const freshOf = (paths, lent) => {
  let held = {}; try { held = JSON.parse(fs.readFileSync(lent, 'utf8')) || {}; } catch { held = {}; }
  let t = {}; try { t = JSON.parse(fs.readFileSync(paths.tokens, 'utf8')) || {}; } catch { t = {}; }
  // (a text style binding a variable hidden from publishing is left out: its import never answers on desktop, and the
  // draw never makes it, report 74af6cbe)
  const unimportable = new Set(hiddenStyleKeys(t, (t.textStyles || []).map((x) => x && x.key)));
  const styles = [...(t.textStyles || []), ...(t.paintStyles || [])].filter((x) => x && typeof x.key === 'string' && !/^[_.]/.test(String(x.name || '')) && !held[x.key] && !unimportable.has(x.key)).slice(0, 6).map((x) => [x.key, 'style']);
  return { styles, components: keysOf(paths.components, 1e4).filter(([k]) => !held[k]).slice(0, 6) };
};
export const world = (where, own = false, fix = null, { borrow = true } = {}) => ({
  own,
  keys: own ? [] : keysOf((where.paths || {}).components),
  fresh: own ? null : (fileKey) => freshOf(where.paths || {}, lentFile(fileKey)),
  serviceFix: process.env.TOOLKIT_BRIDGE_PORT ? `nothing serves port ${process.env.TOOLKIT_BRIDGE_PORT}, which TOOLKIT_BRIDGE_PORT names: the run that set it has ended; unset it` : fix || `the dashboards service starts it when it is opened (http://127.0.0.1:9220/); if that page does not answer, start the service: ${serviceCommands().start}`,
  service: (fileKey) => serviceOf(where, fileKey, { borrow }), listeners,
  servicePids: (svc) => { try { return running().filter((x) => x.data && samePath(x.data, svc.data)).map((x) => x.pid); } catch { return []; } },
  status: (svc) => call(svc, '/status'), exec: (svc, f, code, t, says) => figmaExec(svc, f, code, t, { does: 'reads', ...says }),
});

/* The service the probe checks, and the drawing after it runs its code through: the one TOOLKIT_BRIDGE_PORT names, where
   a run set it (drawServiceFor); else the project's own (by its folder, and under TOOLKIT_WORKTREE by its main home's
   too: the dashboards serve the main checkout's home, and a worktree's folder matched none, report ff6f737e) when it
   holds the file; else any running service of this checkout the file is connected to, whatever folder it serves
   (connectedService: /exec routes a call by its file, and the Desktop Bridge dials only the services running when it
   starts), its port pinned in `env` for the rest of the run, as eval.mjs pins one it borrows; else the project's own,
   whose `connected` check names the file to open; else, for a project with a port of its own, its dashboard started on
   demand as eval.mjs --draw starts it (ensureServiceFor, which starts none while a service holds the file; report
   d77b81fa: the probe failed until the person opened the dashboard). `borrow: false` (bin/audit, which reads the
   project's records through the service it probes) takes the one TOOLKIT_BRIDGE_PORT names, where set, else the
   project's own by its folder alone, as before. The project's own counts as holding the file only when it runs this
   checkout (ours): another checkout's on the same folder, pinned, would be refused at its first call (vouch). A service
   that cannot be had throws, its message the one fix. */
export async function serviceOf(where, fileKey, { borrow = true, env = process.env, list = running, holds = async (s) => (await ours(s)) && ((await statusOf(s, { timeout: 3000 })).files || []).some((f) => f.fileKey === fileKey),
  connected = (keys) => connectedService(keys, { list }), ensure = ensureServiceFor, homes = () => req('../snapshot/projects.cjs').homes() } = {}) {
  if (env.TOOLKIT_BRIDGE_PORT || !borrow) return drawServiceFor(where.audit, { env, list });
  const main = (() => { try { const h = homes().find((x) => x.name === where.label); return h && h.home ? path.join(h.home, 'audit') : null; } catch { return null; } })();
  const folders = [where.audit, ...(main && !samePath(main, where.audit) ? [main] : [])];
  const all = list();
  const mine = folders.map((f) => pick(all, f)).find(Boolean) || null;
  const pin = (s) => { if (s && !samePath(s.data, where.audit)) env.TOOLKIT_BRIDGE_PORT = String(s.port); return s; };
  if (mine && await holds(mine).catch(() => false)) return pin(mine);
  const near = await connected([fileKey]);
  if (near) return pin({ ...near, borrowed: true });
  if (mine || !where.port) return pin(mine);
  return pin(await ensure(folders.at(-1), { fileKey, borrow: true, connected }));
}

/* The pids listening on a TCP port, by lsof; none where lsof cannot say. */
export function listeners(port) {
  try { return [...new Set(execFileSync('lsof', ['-nP', `-iTCP:${port}`, '-sTCP:LISTEN', '-t'], { encoding: 'utf8', timeout: 3000, stdio: ['ignore', 'pipe', 'ignore'] }).split('\n').filter(Boolean))]; } catch { return []; }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return realpathSync(process.argv[1]); } catch { return null; } })()) {
  const argv = process.argv.slice(2);
  const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
  const label = opt('--project');
  if (!label) { console.error('usage: probe.mjs --project <label> [--file <fileKey>]'); process.exit(2); }
  const projects = req('../snapshot/projects.cjs');
  const where = projects.layout(null, label);
  if (where.error) { console.error(where.error); process.exit(2); }
  const { libraryOf } = await import('../parity/project.mjs');
  const file = opt('--file') || ((libraryOf(label).lib || {}).draw || {}).scratch;
  if (!file) { console.error(`${label}: no --file and no draw.scratch in its library settings`); process.exit(2); }
  // (the check imports into the file and records there what it imported)
  { const no = await (await import('../component-contract/draw-target.mjs')).probeRefusal(file, { token: req('../snapshot/version.cjs').tokenFor(where.repo, {}) }); if (no) { console.error(`refused: ${no}`); process.exit(2); } }
  const out = await probe(label, file, world(where, libraryOf(label).libKey === file));
  for (const o of out) console.log(`${o.skipped ? 'skip' : o.warn ? 'warn' : o.ok ? 'ok  ' : 'FAIL'} ${o.check.padEnd(10)} ${o.said}`);
  process.exit(out.every((o) => o.ok) ? 0 : 1);
}
