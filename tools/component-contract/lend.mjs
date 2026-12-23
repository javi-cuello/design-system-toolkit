// The cloud's imports for a Desktop Bridge drawing, in one place: which keys it lent into a file, kept per file, checked
// alive in the desktop app's copy before they are taken, and the names of the keys a contract prefers. Figma's desktop
// app can stop answering every import a plugin asks (a key that does not exist too) while it answers a lookup by id, and
// the cloud imports the same keys in under a second (2026-12-07). to-figma.mjs (the drawing and its readback) and
// figma-audit/probe.mjs (the bridge's fitness check, through eval.mjs) both lend through here.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { hiddenFromPublishing } from './layers.mjs';

const req = createRequire(import.meta.url);
const DAY = 24 * 3600 * 1000;
/* A lent id unused this long is dropped from its file's cache and lent again when next wanted: the cache of a file drawn
   into once does not grow for good. */
export const LENT_DAYS = 30;
/* A name the cloud gave for a preferred key is asked again after this long: a component renamed in its library is named
   anew by the next run an hour on. A key it found no component for is never kept: asked again each run. */
export const NAMES_MS = 3600 * 1000;
const home = () => process.env.TOOLKIT_LENT_DIR || path.join(os.homedir(), '.toolkit', 'lent');
export const lentFile = (into) => path.join(home(), `${into}.json`);
export const namesFile = (libKey) => path.join(home(), `names-${libKey || 'none'}.json`);
const readJson = (at) => { try { const j = JSON.parse(fs.readFileSync(at, 'utf8')); return j && typeof j === 'object' && !Array.isArray(j) ? j : {}; } catch { return {}; } };
const writeJson = (at, j) => { fs.mkdirSync(path.dirname(at), { recursive: true }); fs.writeFileSync(at, JSON.stringify(j)); };

/* The plugin code that answers which of `pairs` ([key, { id, style?, variable? }]) the file holds as lent: the node, style
   or variable by its id, of that key. A node gone, or one whose key is another's, is not. A lookup still unanswered 5 s
   before the run's deadline (globalThis.__toolkitDeadline, figma-audit server.mjs) ends the code with null, the file
   silent, so the run never outlasts its call in Figma and holds the file from the caller's next call (report d4c0f1e1). */
export const aliveCode = (pairs) => `const P = ${JSON.stringify(pairs)}; const out = [];
const END = globalThis.__toolkitDeadline ? globalThis.__toolkitDeadline - 5000 : Infinity, LATE = {};
const bounded = async (p) => { const b = Math.max(0, END - Date.now()); if (b === Infinity) return p; let t; try { return await Promise.race([p, new Promise((ok) => { t = setTimeout(() => ok(LATE), b); })]); } finally { clearTimeout(t); } };
for (const [k, x] of P) { const n = await bounded((x.variable ? figma.variables.getVariableByIdAsync(x.id) : x.style ? figma.getStyleByIdAsync(x.id) : figma.getNodeByIdAsync(x.id)).catch(() => null)); if (n === LATE) return null; if (n && n.key === k) out.push(k); }
return out;`;

/* The plugin code that imports `list` ([{ key, style?, variable? }]) in the file it runs in and answers key → { id, style?,
   variable? } for each it got, each import bound to `ms`: a key it could not import is left out, and the drawing asks for
   it itself. A key is a set's or a component's, both asked at once and the first that answers taken, as RUNTIME's either. */
export const lendCode = (list, ms = 20000) => `const L = ${JSON.stringify(list)}; const out = {};
const bound = async (p) => { let t; try { return await Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error('no answer')), ${ms}); })]); } finally { clearTimeout(t); } };
const either = (key) => new Promise((ok, no) => { let failed = 0; for (const f of [() => figma.importComponentSetByKeyAsync(key), () => figma.importComponentByKeyAsync(key)]) f().then(ok, () => { if (++failed === 2) no(new Error('neither')); }); });
await Promise.all(L.map(async (x) => { try { const n = await bound(x.variable ? figma.variables.importVariableByKeyAsync(x.key) : x.style ? figma.importStyleByKeyAsync(x.key) : either(x.key)); if (n && n.id) out[x.key] = x.variable ? { id: n.id, variable: true } : x.style ? { id: n.id, style: true } : { id: n.id }; } catch (e) { /* asked again by the drawing */ } }));
return out;`;

/* The plugin code that names each of `keys` as the snapshot's walk does (a variant by its set's name): key → name, or
   null where Figma says no component has the key (deleted, or never published); a key it could not settle (no answer,
   another refusal) is left out, and the walk asks for it itself. */
export const nameCode = (keys, ms = 20000) => `const K = ${JSON.stringify(keys)}; const out = {};
const bound = async (p) => { let t; try { return await Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error('no answer')), ${ms}); })]); } finally { clearTimeout(t); } };
const GONE = /not found|could not find|does not exist|no (published )?component/i;
await Promise.all(K.map(async (key) => { const why = [];
  const n = await bound(new Promise((ok, no) => { for (const f of [() => figma.importComponentSetByKeyAsync(key), () => figma.importComponentByKeyAsync(key)]) f().then(ok, (e) => { why.push(String(e && e.message || e)); if (why.length === 2) no(new Error(why.join('; '))); }); })).catch((e) => e);
  // (null only where both imports said no such key: one refused otherwise is left for the walk)
  if (n instanceof Error) { if (why.length === 2 && why.every((w) => GONE.test(w))) out[key] = null; return; }
  out[key] = n.type === 'COMPONENT' && n.parent && n.parent.type === 'COMPONENT_SET' ? n.parent.name : n.name; }));
return out;`;

/* One cloud session per file for the run (cloud-draw.mjs's cloudExec, the machine's Figma token for its answers over
   REST), each turn's cost said on stderr. Refused, thrown, where the machine has no token. */
const runners = new Map();
/* The line each cloud turn's cost is said in (cloudRunner's `say`), for a reader of a run's output to pass over: eval.mjs
   whyOf, where a cost line said after a refusal had stood for its reason. */
export const COST_LINE = /^cloud: \d+ call\(s\), \d+ ms, \$/;
export async function cloudRunner(repo, fileKey, { libKey = null, into = fileKey, keep = null } = {}) {
  // (`keep` false: nothing of the run is kept in the file, a production file a run only reads or writes as asked)
  const at = `${fileKey}\0${keep}`;
  if (!runners.has(at)) {
    const token = req('../snapshot/version.cjs').tokenFor(repo, {});
    if (!token) throw new Error('refused: the cloud reads its answers over REST, and this machine has no Figma token: bin/set-key figma');
    const { cloudExec, keepsIn } = await import('./cloud-draw.mjs');
    const { stripped } = await import('../snapshot/mcp.mjs');
    // (nothing is kept in the project's library file itself unless the drawing goes there: keepsIn)
    const exec = cloudExec(fileKey, token, { keep: keep === null ? keepsIn(fileKey, { libKey, into }) : keep, say: (x, calls, why) => console.error(why ? `cloud: ${why}` : `cloud: ${x.sent.length} call(s), ${x.ms} ms, $${x.cost.toFixed(4)}, tokens in ${((x.usage || {}).input_tokens || 0) + ((x.usage || {}).cache_creation_input_tokens || 0)}, cached ${(x.usage || {}).cache_read_input_tokens || 0}, out ${(x.usage || {}).output_tokens || 0}`) });
    // (sent without its comments, as the snapshot's own cloud run sends its plugin: what the agent copies is half the size)
    runners.set(at, (code, ms, say) => exec(stripped(code), ms, say));
  }
  return runners.get(at);
}

/* `want` ([{ key, style?, variable? }]) lent into the file `at` keeps the cache of: each kept from an earlier run taken
   only where the file still holds it (aliveCode, through `exec`, the bridge); the rest imported by `cloud` and taken once
   the desktop app's copy holds them, asked `tries` times `wait` ms apart. Answers { lent, asked, missing, said, unread? }: `lent`
   key → { id, style?, variable? } for the drawing; `missing` the keys the cloud imported that the copy still did not hold,
   which the caller says rather than import them where the import may never answer; `said` what else to say; `unread`,
   with some missing, why the copy's last check went unanswered (its error), which is no proof the copy lacks them.
   `since` (ms), the library's last version (its snapshot's _meta.version.at): an id lent before it is lent again, never
   taken. The file keeps the copy it imported until it accepts the library's update, and a key's import answers that
   copy's id no more once the library publishes (a fresh import gives the published one under a new id: Figma forum,
   "Is there any way to check if a instance is up to date"); a page header placed the Button the cloud had lent before the
   publish, its 36 against the library's 32, 2026-12-15. `lentAt` is when each id was lent; `at` when it was last found
   alive. `since` may be a function, key → ms, where the keys come from libraries published apart (to-figma lentSince).
   The version is the snapshot's: a library published again after it is not seen, so an id lent between the two publishes
   is still taken, and said so with the date it was checked against. */
export async function lend(want, { at, exec, cloud, since = 0, now = Date.now(), tries = 6, wait = 5000, sleep = (ms) => new Promise((ok) => setTimeout(ok, ms)) }) {
  const have = {}, said = [], sinceOf = typeof since === 'function' ? since : () => since, wanted = new Set(want.map((w) => w.key));
  const dates = (ks) => [...new Set(ks.map(sinceOf))].sort((a, b) => a - b).map((t) => new Date(t).toISOString()).join(', ');
  const older = [];
  for (const [k, x] of Object.entries(readJson(at))) if (x && typeof x.id === 'string' && now - (x.at || 0) < LENT_DAYS * DAY) { if (wanted.has(k) && (x.lentAt || 0) < (sinceOf(k) || 0)) older.push(k); else have[k] = x; }
  if (older.length) said.push(`${older.length} id(s) lent before the library's version of ${dates(older)} lent again: the file's older copy is never drawn`);
  const pairsOf = (ks, from) => ks.map((k) => { const { at: _, lentAt: __, ...x } = from[k]; return [k, x]; });
  // (`unread`: why the last check went unanswered, its error or the file's silence; cleared by one that answers)
  let unread = null;
  const aliveOf = async (ks, from) => { try { const a = await exec(aliveCode(pairsOf(ks, from)), 60000, { does: 'reads' }); unread = Array.isArray(a) ? null : 'the file did not answer which it holds'; return Array.isArray(a) ? new Set(a) : null; } catch (e) { unread = String((e && e.message) || e).split('\n')[0]; return null; } };
  const earlier = want.map((x) => x.key).filter((k) => have[k]);
  if (earlier.length) {
    const alive = await aliveOf(earlier, have);
    // (the file silent on which it holds: every one kept, and RUNTIME's lent checks each by its key before taking it)
    if (!alive) said.push(`the file did not answer which of ${earlier.length} id(s) lent before it holds: kept, each checked by its key as it is taken`);
    else for (const k of earlier) if (alive.has(k)) have[k] = { ...have[k], at: now }; else delete have[k];
  }
  // (one taken as lent before was checked against the snapshot's publish only: a later one is not seen until it is retaken)
  const checked = want.map((x) => x.key).filter((k) => have[k] && sinceOf(k) > 0);
  if (checked.length) said.push(`${checked.length} id(s) lent before taken, checked against the snapshot's publish of ${dates(checked)}; retake the snapshot to check a later one`);
  const ask = want.filter((x) => !have[x.key]);
  let fresh = {}, missing = [];
  if (ask.length) {
    try { fresh = (await cloud(lendCode(ask), 180000, { does: 'reads', leaves: 'the parts it lends, imported' })) || {}; } catch (e) { said.push(`the cloud did not answer: ${String(e.message).split('\n')[0]}; those imported here`); }
    missing = Object.keys(fresh);
    for (let i = 0; missing.length && i < tries; i++) {
      if (i) await sleep(wait);
      const alive = await aliveOf(missing, fresh);
      if (alive) missing = missing.filter((k) => !alive.has(k));
    }
    for (const k of Object.keys(fresh)) if (!missing.includes(k)) have[k] = { ...fresh[k], at: now, lentAt: now };
  }
  writeJson(at, have);
  const lent = Object.fromEntries(want.filter((x) => have[x.key]).map((x) => [x.key, pairsOf([x.key], have)[0][1]]));
  return { lent, asked: ask.length, missing, said, ...(missing.length && unread && { unread }) };
}

/* The names of `keys` (a contract's preferred keys) for the library `libKey`'s walk, asked of `cloud` (nameCode) where the
   cache has none newer than NAMES_MS: key → name, or null for a key the cloud found no component for (never kept, so
   asked again each run); a key it could not settle is left out, and the walk asks for it itself. */
export async function namesOf(keys, { at, cloud, now = Date.now() }) {
  if (!keys.length) return {};
  const kept = readJson(at), names = {};
  for (const k of keys) if (kept[k] && typeof kept[k].name === 'string' && now - (kept[k].at || 0) < NAMES_MS) names[k] = kept[k].name;
  const ask = keys.filter((k) => !(k in names));
  if (ask.length) {
    let got = {};
    try { got = (await cloud(nameCode(ask), 120000, { does: 'reads', leaves: 'what it imports to name' })) || {}; } catch { /* the walk names them itself, as before */ }
    for (const k of ask) if (k in got) { names[k] = got[k]; if (typeof got[k] === 'string') kept[k] = { name: got[k], at: now }; else delete kept[k]; }
    for (const [k, x] of Object.entries(kept)) if (!x || now - (x.at || 0) >= NAMES_MS) delete kept[k];
    writeJson(at, kept);
  }
  return names;
}

/* The keys among `wanted` of text styles whose stored bindings (textStyles[].bound) name a variable hidden from
   publishing: Figma's desktop app never answers their import (report 74af6cbe). Tested by test-to-figma.mjs. */
export function hiddenStyleKeys(tokenFile, wanted) {
  const want = new Set((wanted || []).filter(Boolean)), hidden = new Set(hiddenVarKeys(tokenFile, Object.values((tokenFile && tokenFile.collections) || {}).flatMap((c) => Object.values(c.keys || {}))));
  return ((tokenFile && tokenFile.textStyles) || []).filter((t) => t && want.has(t.key) && Object.values(t.bound || {}).some((b) => b && hidden.has(b.key))).map((t) => t.key);
}
/* The keys among `wanted` of variables the tokens mark hidden from publishing (a collection's `hidden`, its names): no
   file can import one. Tested by test-to-figma.mjs. */
export function hiddenVarKeys(tokenFile, wanted) {
  const want = new Set(wanted.filter(Boolean)), out = new Set();
  for (const col of Object.values((tokenFile && tokenFile.collections) || {})) for (const n of col.hidden || []) { const k = (col.keys || {})[n]; if (k && want.has(k)) out.add(k); }
  return [...out];
}
/* When each key `want` lends was last published (ms), for lend's `since`, and what to say of it: { since: key → ms, said }.
   The snapshot's _meta.version is its first library's alone; where it reads several, each key is checked against the
   publish of the source it comes from (_meta.sources[file].version, which repin writes per file): a variable by its
   collection, a style by its list, a component by the file its index entry names, an icon by the file that owns it. A key
   of no source the snapshot names is checked against the newest of them. A version the snapshot does not record checks
   nothing, said, never taken as no publish since. Tested by test-to-figma.mjs. */
export function lentSince(want, keys = {}, tokenFile = {}, index = {}) {
  const meta = (tokenFile && tokenFile._meta) || {}, sources = meta.sources && typeof meta.sources === 'object' ? meta.sources : {};
  const stamp = (v) => Date.parse((v && v.at) || '') || 0, ids = Object.keys(sources), said = [], wanted = want.map((x) => x.key);
  if (ids.length < 2) {
    const t = stamp(meta.version) || (ids.length ? stamp(sources[ids[0]].version) : 0);
    if (!t && wanted.length) said.push('library version unknown: lent ids not checked against a publish');
    return { since: () => t, said };
  }
  const owner = (kind, name) => ids.find((s) => ((sources[s] && sources[s].owns && sources[s].owns[kind]) || []).includes(name)) || null;
  const of = new Map(), put = (k, s) => { if (typeof k === 'string' && k && s && !of.has(k)) of.set(k, s); };
  for (const [c, col] of Object.entries(tokenFile.collections || {})) { const s = owner('collections', c); for (const k of Object.values((col && col.keys) || {})) put(k, s); }
  for (const kind of ['textStyles', 'paintStyles', 'effects']) for (const st of tokenFile[kind] || []) if (st) put(st.key, owner(kind, st.name));
  for (const [list, kind] of [['styles', 'textStyles'], ['fillStyles', 'paintStyles'], ['effects', 'effects']]) for (const [n, k] of Object.entries(keys[list] || {})) put(k, owner(kind, n));
  const fileOf = {}; for (const e of Object.values(index.components || {})) if (e && e.name && e.file && sources[e.file]) fileOf[e.name] = e.file;
  const component = (n, k) => put(k, fileOf[n] || owner('icons', n));
  for (const [n, k] of Object.entries(keys.icons || {})) component(n, k);
  for (const [n, k] of Object.entries(keys.sets || {})) component(n, k);
  for (const [n, vs] of Object.entries(keys.variants || {})) for (const k of Object.values(vs || {})) component(n, k);
  for (const props of Object.values(keys.swapKeys || {})) for (const vals of Object.values(props || {})) for (const [n, k] of Object.entries(vals && typeof vals === 'object' ? vals : {})) component(n, k);
  for (const m of Object.values(keys.modes || {}).flat()) if (m) put(m.key, owner('collections', m.collection));
  const newest = Math.max(0, ...ids.map((s) => stamp(sources[s] && sources[s].version)));
  const since = (k) => (of.has(k) ? stamp(sources[of.get(k)].version) : newest);
  const unknown = wanted.filter((k) => !since(k)), unowned = wanted.filter((k) => !of.has(k) && since(k));
  if (unknown.length) said.push(`library version unknown${(() => { const f = [...new Set(unknown.map((k) => of.get(k)).filter(Boolean).map((s) => sources[s].file || s))]; return f.length ? ` (${f.join(', ')})` : ''; })()}: ${unknown.length} lent id(s) not checked against a publish`);
  if (unowned.length) said.push(`${unowned.length} lent id(s) of no source the snapshot names checked against its newest publish, ${new Date(newest).toISOString()}`);
  return { since, said };
}
/* The component, component-set, style and variable keys a drawing may import, each once, for a file not its library's:
   Figma's desktop app can stop answering every import a plugin asks (even of a key that does not exist; variables too,
   once its component imports had stalled for a while, 2026-12-07) while the cloud answers them in under a second, so on
   the Desktop Bridge they are imported through the cloud first (lend.mjs) and the drawing takes each by its id
   (RUNTIME's lent). A component, style or mode collection hidden from publishing by its name (_ or .) is left out
   wherever the name is known: no other file can import it, and the drawing never asks (importMain); a variable hidden
   from publishing (`hidden`, the tokens' names) alike. */
export function lendable(c, keys, hidden = new Set()) {
  const comps = new Set(), styles = new Set(), vars = new Set();
  const add = (set, k) => { if (typeof k === 'string' && k) set.add(k); };
  for (const m of [keys.styles, keys.effects, keys.fillStyles]) for (const [n, k] of Object.entries(m || {})) if (!hiddenFromPublishing(n)) add(styles, k);
  add(comps, keys.iconContainer); add(comps, keys.image);
  for (const [n, k] of Object.entries(keys.icons || {})) if (!hiddenFromPublishing(n)) add(comps, k);
  for (const [n, k] of Object.entries(keys.sets || {})) if (!hiddenFromPublishing(n)) add(comps, k);
  for (const [n, vs] of Object.entries(keys.variants || {})) if (!hiddenFromPublishing(n)) for (const k of Object.values(vs || {})) add(comps, k);
  for (const props of Object.values(keys.swapKeys || {})) for (const vals of Object.values(props || {})) for (const [n, k] of Object.entries(vals && typeof vals === 'object' ? vals : {})) if (!hiddenFromPublishing(n)) add(comps, k);
  // (and each swap a walked contract's records hold, by the key the walk recorded (keys.records, a part's `rec.swaps`):
  // the drawing imports that one (importMain), not the set's key above. The record keeps no name, so one hidden from
  // publishing is asked, and the cloud refuses it at once as the drawing's import would. Left out, a project's sun,
  // moon-star and menu went to the desktop app, which never answered, and Top navigation was not drawn, report 59780263)
  for (const parts of Object.values(keys.records || {})) for (const rec of Object.values(parts || {})) for (const sw of Object.values((rec && rec.swaps) || {})) add(comps, sw && sw.key);
  // (a slot's preferred instance whose type the walk recorded is never imported: RUNTIME writes it as given; the contract
  // keeps no name for one, so one hidden from publishing is asked, and the cloud's import of it fails as the drawing's would)
  for (const p of Object.values(c.props || {})) if (p && p.type === 'slot') for (const k of p.preferred || []) if (!/^COMPONENT(_SET)?$/.test((p.preferredTypes || {})[k] || '')) add(comps, k);
  for (const [n, k] of Object.entries(keys.vars || {})) if (!hidden.has(n)) add(vars, k);
  for (const [h, k] of Object.entries(keys.held || {})) if (!hidden.has(String(h).split('\0')[1])) add(vars, k);
  for (const [n, t] of Object.entries(keys.textVars || {})) if (!hidden.has(n)) add(vars, t && t.key);
  for (const m of Object.values(keys.modes || {}).flat()) if (m && !hiddenFromPublishing(m.collection)) add(vars, m.key);
  return [...[...comps].map((key) => ({ key })), ...[...styles].filter((k) => !comps.has(k)).map((key) => ({ key, style: true })),
    ...[...vars].filter((k) => !comps.has(k) && !styles.has(k)).map((key) => ({ key, variable: true }))];
}
/* The keys a contract's properties prefer (an instance swap's or a slot's preferred values), each once: the walk of a
   drawn set names each, by an import where the file does not hold it. */
export const preferredKeys = (c) => [...new Set(Object.values((c && c.props) || {}).flatMap((p) => (p && Array.isArray(p.preferred) ? p.preferred : [])).filter((k) => typeof k === 'string' && /^[0-9a-f]{40}$/.test(k)))];
