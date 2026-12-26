#!/usr/bin/env node
// figma-screens-repair — scripts/session.mjs
// Prints one script for the Figma bridge's execute tool (figma_execute): the shared screens walk and its judge
// (tools/shared/screens-walk.js, with figma-components-audit's probes and tools/shared/overrides.mjs, as
// tools/shared/screens-session.mjs inlines them), then this skill's repair.js on each screen. A dry run unless --write:
// it lists what would change and writes nothing. The session passes the printed script to the tool, shows the person
// the plan, and runs it again with --write only on their go for that file (SKILL.md).
//
//   node skills/figma-screens-repair/scripts/session.mjs [--findings <audit result.json>] [--exempt "Cover,Archive"] [--selection] [--write]
//   … --write --approved <dry run.json> --screen <id>   one screen's script, held to the approved dry run's plan
//   … --findings <audit.json> --file <fileKey> --go     the dry run, then the write of each screen it passed, in one run
//   … --relink <tokens.json> [--library <fileKey>]… --findings <json> --file <fileKey>   the exact relinks, dry; then the
//                                                same with --write --approved <that dry run's result>: only what it listed
//   … --relink <its tokens.json> --to-library <fileKey> --findings <json> --file <fileKey>   the move, written the same way: every part,
//                                                variable and text style that is not that library's, on every screen audited
//   … --findings <json> --file <fileKey> [--write]   every screen of the findings, one call each through the file's
//                                                service (figmaBatches), its rows kept in the temp folder as they land
//
// It starts from the audit's findings (the user's ruling, 2026-12-12): --findings, the screens audit's result from
// this session, taken after the file's last change, names the screens. It returns { write, swept, rows, distinct,
// stopped? }: one row per screen (repair.js repairScreen).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { houseExempt, libraryToken, NO_VERSION, publishedKeys, savesFirst, saveVersion, screensPrelude, tokenOf } from '../../../tools/shared/screens-session.mjs';
import { screensFileRefusal } from '../../../tools/component-contract/draw-target.mjs';
import { jsonFile, ownTokens, picksOf, unreadValues, variablesOf } from './offers.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));

// (`source`, the repair and the prelude read once by a run of many calls, so a file edited mid-run never mixes versions)
export const repairSource = () => ({ prelude: screensPrelude(), repair: fs.readFileSync(path.join(HERE, 'repair.js'), 'utf8') });
export function repairScript({ exempt = houseExempt(), selection = false, write = false, printed = false, findings = null, only = null, approved = null, file = null, gaps = null, source = repairSource() } = {}) {
  return [
    ...source.prelude,
    ...sameFile(file),
    ...(write && printed ? [savesFirst(BEFORE.repair, file)] : []),
    `const write = ${write ? 'true' : 'false'};`,
    `const R = (function () {\n${source.repair}\n})();`,
    `const exempt = ${JSON.stringify(exempt)};`,
    // (the screens: the audit's, given its findings; else those given, the selection's, or every screen the walk reads)
    findings ? `const ids = ${JSON.stringify([...new Set((findings.audited || []).map((s) => s.id).filter((id) => id && (!only || only.includes(id))))])};`
      : only ? `const ids = ${JSON.stringify(only)};`
      : selection ? 'const sel = await W.selected(figma.currentPage.selection, exempt), ids = sel.screens.map((s) => s.id);'
      : 'const ids = []; for (const page of await W.pages(exempt)) for (const s of FCA.screensIn(page.children)) ids.push(s.id);',
    // (a write holds each screen to the plan of the dry run the go was given on, by its hash)
    `const approved = ${JSON.stringify(only && approved ? Object.fromEntries(only.filter((id) => approved[id]).map((id) => [id, approved[id]])) : approved || {})};`,
    'const swept = await W.sweep(), rows = [], notRead = ids.length ? null : await W.asLibrary();',
    'figma.skipInvisibleInstanceChildren = false;',
    // (each screen judged, then, on the go, repaired; the first one's clone held to its lists; a stop ends the run)
    `for (const id of ids) { const s = await figma.getNodeByIdAsync(id); if (!s) { rows.push({ id, left: 'no longer in the file' }); continue; } let r; try { r = await R.repairScreen(s, { write, ...(approved[id] && { hash: approved[id].hash, judged: approved[id].judged }) }); } catch (e) { r = { screen: s.name, id, error: String((e && e.message) || e), ...(e && e.stop && { stop: true }) }; } rows.push(r); if (r.stop) break; }`,
    // (a layer selected that is no screen the walk reads, or is hidden, is said: `dropped`)
    `const gaps = ${JSON.stringify(gaps || {})};`,
    `return { ...(figma.fileKey && { file: figma.fileKey }), write, swept, ...gaps, ...(notRead && { notRead }),${selection && !findings && !only ? ' ...(sel.dropped.length && { dropped: sel.dropped }),' : ''} distinct: R.distinct(rows), rows: rows.concat(gaps.rows || []), ...(rows.some((r) => r.stop) && { stopped: rows.find((r) => r.stop).error }) };`,
  ].join('\n');
}

/* A script printed from a go refuses any other file it is run in: a copy holds the same layers under the same ids. */
function sameFile(file) { return file ? [`if (figma.fileKey && figma.fileKey !== ${JSON.stringify(file)}) throw new Error("the go was given on another file (${file}): nothing was run");`] : []; }

/* What a run says of its calls, which the bridge and the cloud ask of each (draw-target.mjs sendRefusal): a dry run reads,
   and a write is the one the person gave its go for (--approved), so the project's own screens file takes it. */
const saysOf = (write) => (write ? { does: 'writes', asked: "the person's go on the dry run" } : { does: 'reads', leaves: 'dry-run' });
/* The version a write saves first (`run`, any bridge call), and the write refused where Figma names none. A printed write
   saves its own (savesFirst). */
const BEFORE = { repair: 'Screens repair: before the write', relink: 'Screens relink: before the write' };
const versionFirst = (run, svc, fileKey, title) => async () => { if (!await saveVersion((code) => run(svc, fileKey, code, 30000, saysOf(true)), title)) throw new Error(`refused: ${NO_VERSION(fileKey)}: nothing was written`); };
/* A bridge call that ends the run where a screen could not be put back, its rows kept beside the state file. */
const stopping = (run, state, what) => async (...a) => {
  const r = await run(...a);
  if (r && r.stopped) { fs.writeFileSync(state + '.stopped.json', JSON.stringify(r, null, 1)); throw new Error(`${what} stopped: ${r.stopped} (its rows: ${state}.stopped.json)`); }
  return r;
};

// (a go is given for one file: its dry run says which, and a write on another refuses it: notFor)
const ofFile = (file, batches) => batches.map((b) => ({ ...b, file }));
export function notFor(dry, fileKey) {
  const files = filesOf(dry), other = files.find((f) => f && f !== fileKey);
  return other ? `--approved is the dry run of another file (${other}): run it dry on this one` : files.includes(null) ? '--approved does not say which file it was run on: run it dry again with --file' : null;
}
const filesOf = (dry) => [].concat(dry || []).map((b) => (b && b.file) || null);
/* What a run from these findings never reaches, handed on with its result so it never reads as whole: why the audit left
   screens out, the screens it could not judge, and each kind of the library's keys not read. → a batch, or null */
const stoppedAt = (findings) => (findings && findings.overrides && findings.overrides.stopped) || null;
const unreadOf = (findings) => (findings && findings.notRead) || (stoppedAt(findings) ? `the audit stopped before its end: ${stoppedAt(findings)}` : null);
export function gapsOf(findings, unread = []) {
  const failed = (findings && findings.failed) || [], notRead = unreadOf(findings);
  if (!failed.length && !notRead && !unread.length) return null;
  return { ...(notRead && { notRead }), ...(unread.length && { unread }), rows: failed.map((f) => ({ id: f.id, screen: f.screen, left: { key: "audit|" + f.id, why: "not run: the audit could not judge this screen" + (f.why ? " (" + f.why + ")" : "") } })) };
}

/* The repair as one call per screen (services.mjs figmaBatches: each batch's rows kept in `state` as it lands, a run
   taken up where it stopped): `screens` the screen ids, `exec` any bridge call (figmaExec, the cloud runner's). A
   screen whose restore did not bring everything back stops the run there, its rows kept beside the state file
   (`<state>.stopped.json`), and the error says so. → every screen's result, in order. */
export async function repairBatches({ svc, fileKey, screens, state, write = false, exempt, findings = null, approved = null, exec, say }) {
  const { figmaBatches, figmaExec } = await import('../../../tools/figma-audit/services.mjs');
  const run = exec || figmaExec;
  // (a version in the file's history, once, before its first write: a run taken up where it stopped already saved one.
  // Not a clean undo: Figma may title its last autosave, older than the call, figma-fact:save-version-labels-last-checkpoint;
  // a screen's own undo is its snapshot)
  const fresh = write ? versionFirst(run, svc, fileKey, BEFORE.repair) : null;
  const source = repairSource();
  return ofFile(fileKey, await figmaBatches(svc, fileKey, { items: screens, size: 1, state, per: 100000, fresh, ...saysOf(write), exec: stopping(run, state, 'the repair'), ...(say && { say }), code: (batch) => repairScript({ ...(exempt && { exempt }), write, findings, approved, only: batch, source }) }));
}

/* Each library variable the file binds anywhere → its id in the file, from the file's REST JSON: a remote variable's
   id is VariableID:<its key>/<its id in the library> (read on the copy, 2026-12-14). An import by key can hang where
   the file has not enabled the library, so a variable the file already holds is taken by its id. → { key: id } */
export function variableIdsOf(doc) {
  const ids = {};
  const walk = (x) => { if (Array.isArray(x)) { for (const y of x) walk(y); return; } if (!x || typeof x !== 'object') return; for (const [k, v] of Object.entries(x)) { if (k === 'id' && typeof v === 'string') { const m = /^VariableID:([0-9a-f]{40})\//.exec(v); if (m) ids[m[1]] = v; } else walk(v); } };
  walk(doc);
  return ids;
}
async function machineToken() {
  const V = (await import('node:module')).createRequire(import.meta.url)('../../../tools/snapshot/version.cjs');
  const token = V.tokenFor(null, null); if (!token) throw new Error('no Figma token: set one with bin/set-key');
  return token;
}
/* The layer each comment of the file is pinned to, over REST (a comment on the bare canvas names none): a detached
   frame that holds one is offered. → { ids } | { why } where they could not be read */
export async function commentedNodes(fileKey, { token = null, fetch: send = globalThis.fetch } = {}) {
  try {
    const r = await send(`https://api.figma.com/v1/files/${fileKey}/comments`, { headers: { 'X-Figma-Token': token || await machineToken() } });
    if (!r.ok) return { why: `not read, Figma answered ${r.status}` };
    const { comments } = await r.json();
    if (!Array.isArray(comments)) return { why: 'not read, Figma gave no list' };
    return { ids: [...new Set(comments.flatMap((c) => [].concat(c.client_meta || []).map((m) => m.node_id).filter(Boolean)))] };
  } catch (e) { return { why: `not read, ${String((e && e.message) || e).slice(0, 120)}` }; }
}
/* What a relink is given of the file itself over REST, the same whether its script is printed or run: the ids of the
   library variables it binds, and, where a detached frame may be replaced, its comments. What could not be read is in
   `unread`, never a reason to stop: a variable is then imported by key, and a write offers every detached frame.
   With no file named, neither is read, and both say so. → { given: { ids?, comments? }, unread: [{ kind, why }] } */
export async function fileReads(fileKey, { comments = false, token = null, fetch: send = globalThis.fetch } = {}) {
  const given = {}, unread = [];
  if (!fileKey) return { given, unread: ['variable ids', ...(comments ? ['comments'] : [])].map((kind) => ({ kind, why: 'not read, no file named: --file reads them' })) };
  try {
    const r = await send(`https://api.figma.com/v1/files/${fileKey}`, { headers: { 'X-Figma-Token': token || await machineToken() } });
    if (!r.ok) throw new Error(`Figma answered ${r.status}`);
    given.ids = variableIdsOf((await r.json()).document);
  } catch (e) { unread.push({ kind: 'variable ids', why: `not read, ${String((e && e.message) || e).slice(0, 120)}` }); }
  if (comments) { given.comments = await commentedNodes(fileKey, { token, fetch: send }); if (given.comments.why) unread.push({ kind: 'comments', why: given.comments.why }); }
  return { given, unread };
}
/* The exact relinks, one step a rule the audit names: its script, what it needs (`given`), and the call. A screen runs
   only the steps its audit rows name (`rules`, screen id → [rule]); without them, every step whose need is given.
   A detached frame comes first, then a swap: each brings layers the steps after it read. */
// (`names`, what of the finder's findings is the step's; `rows`, its list of what it relinked: the script counts by them)
const RELINKS = [
  { rule: 'screen-detached', file: 'relink-detached.js', given: 'official', rows: 'replaced', names: 'f.kind === "detached" && f.by === "figma" && !f.root', call: 'relinkDetached(s, given.official, { write, comments: given.comments, picks: given.picks, approved: given.approved && (given.approved[s.id] || {}) })' },
  { rule: 'screen-foreign', file: 'relink-foreign.js', given: 'official', rows: 'swapped', names: 'f.kind === "foreign" && f.what === "component"', call: 'relinkForeign(s, given.official, { write, sources: given.sources, picks: given.picks, approved: given.approved && (given.approved[s.id] || {}) })' },
  // (after the parts: a swapped part takes its own variables and styles with it)
  { rule: 'screen-foreign', file: 'relink.js', given: 'sources', rows: 'rebound', names: 'f.kind === "foreign" && f.what === "variable"', call: 'relinkForeignVariables(s, given.candidates || [], { write, ids: given.ids || {}, sources: given.sources, picks: given.picks, approved: given.approved && (given.approved[s.id] || {}) })' },
  { rule: 'screen-foreign', file: 'relink-text.js', given: 'sources', rows: 'restyled', names: 'f.kind === "foreign" && f.what === "text style"', call: 'relinkForeignStyles(s, given.styles || [], { write, sources: given.sources, picks: given.picks, approved: given.approved && (given.approved[s.id] || {}) })' },
  { rule: 'screen-unbound', file: 'relink.js', given: 'candidates', rows: 'bound', names: 'f.kind === "unbound"', call: 'relinkScreen(s, given.candidates, { write, ids: given.ids || {}, picks: given.picks, approved: given.approved && (given.approved[s.id] || {}) })' },
  { rule: 'screen-text', file: 'relink-text.js', given: 'styles', rows: 'applied', names: 'f.kind === "raw" && f.type === "TEXT" && !f.styled', call: 'relinkTexts(s, given.styles, { write, picks: given.picks, approved: given.approved && (given.approved[s.id] || {}) })' },
];
export const RELINK_RULES = [...new Set(RELINKS.map((r) => r.rule))];
export const relinkSource = () => ({ prelude: screensPrelude(), book: fs.readFileSync(path.join(HERE, 'relink-book.js'), 'utf8'), look: fs.readFileSync(path.join(HERE, 'relink-look.js'), 'utf8'), steps: RELINKS.map((r) => ({ ...r, source: fs.readFileSync(path.join(HERE, r.file), 'utf8') })) });
/* One script relinking what the given screens hold to its one exact match, a dry run unless `write`. `given`:
   { candidates, ids } the library's variables (relink.js), { styles } its text styles (relink-text.js), { official,
   sources } its published components, and every kind of published key the finder judges by (relink-detached.js,
   relink-foreign.js, foreignGiven). → { write, swept?, answers?, rows, short?, unused? }, a row per screen and rule; `short`, the rows holding fewer layers than the
   finder named, by the script's own count; a row's `late`, that something of its step was not read in time. `given.to`, the library a move goes to, is handed on as `to` */
export function relinkScript({ only, given: all, rules = null, write = false, printed = false, file = null, gaps = null, source = relinkSource() }) {
  const given = { ...all, ...(all.approved && { approved: Object.fromEntries(only.filter((id) => all.approved[id]).map((id) => [id, all.approved[id]])) }) };
  const wanted = (r) => given[r.given] && (!rules || only.some((id) => (rules[id] || []).includes(r.rule)));
  const steps = source.steps.filter(wanted), without = [...new Set(source.steps.filter((r) => !given[r.given]).map((r) => r.rule))], files = [...new Set(steps.map((r) => r.file))], named = [...new Set(source.steps.map((r) => r.file))];
  return [
    ...source.prelude,
    ...sameFile(file),
    ...(write && printed ? [savesFirst(BEFORE.relink, file)] : []),
    `const write = ${write ? 'true' : 'false'}, ids = ${JSON.stringify(only)}, rules = ${JSON.stringify(rules && Object.fromEntries(only.map((id) => [id, rules[id] || []])))}, given = ${JSON.stringify(given)}, rows = [];`,
    // (every layer read, hidden ones too, as the audit and the repair read them)
    'figma.skipInvisibleInstanceChildren = false;',
    `const RELINK = (function () {\n${source.book}\n})();`,
    `const LOOK = (function () {\n${source.look}\n})();`,
    // (the finder takes each kind of the library's published keys as a set)
    'if (given.sources) given.sources = Object.fromEntries(Object.entries(given.sources).map(([k, v]) => [k, new Set(v)]));',
    // (what the finder gives each step, seen here, so a step cannot vouch for its own count)
    // (a run the plugin was closed on leaves its throwaway page: gone before the next one reads)
    'const swept = await W.sweep();',
    // (`turn`: a finder a step stopped waiting for may answer in a later step's turn, whose count it is not)
    'const finder = FCA.composedFrame; let named = null, turn = 0; FCA.composedFrame = async (...a) => { const mine = turn, r = await finder(...a); if (!named && mine === turn) named = r.findings; return r; };',
    `const steps = [], without = ${JSON.stringify(without)};`,
    // (each step's file once, whichever of its steps run, by one name in every script: draw-target.mjs knows a script by its statements)
    ...files.map((file) => `const F${named.indexOf(file)} = (function () {\n${steps.find((r) => r.file === file).source}\n})();`),
    ...steps.map((r) => `steps.push({ rule: ${JSON.stringify(r.rule)}, list: ${JSON.stringify(r.rows)}, names: (f) => ${r.names}, run: (s) => F${named.indexOf(r.file)}.${r.call} });`),
    // (a step that throws is that step's row, said; a screen not put back ends the run, each step it leaves said)
    'let halted = false; for (const id of ids) { const s = halted ? null : await figma.getNodeByIdAsync(id); for (const rule of without) if (!rules || rules[id].includes(rule)) rows.push({ rule, id, left: { key: rule + "|" + id, why: "not run: what it matches against was not given" } }); for (const step of steps) { if (rules && !rules[id].includes(step.rule)) continue;',
    'const key = step.rule + "|" + id; let r; named = null; turn++; RELINK.late(); if (halted) r = { id, left: { key, why: "not run: a screen could not be put back" } }; else if (!s) r = { id, left: { key, why: "no longer in the file" } }; else try { r = await step.run(s); } catch (e) { const why = String((e && e.message) || e); r = { id, screen: s.name, error: why, left: { key, why } }; }',
    // (a layer kept says so on any step's offered row. Any other pick not taken is said on it: by the step, which read
    // the layer, else by the row's own why, since a row never reached knows nothing of a change)
    'for (const o of r.offered || []) { if (RELINK.kept(given.picks, step.rule, o)) o.pick = "keep"; else if (RELINK.pickOf(given.picks, step.rule, o) && !o.refused) o.refused = o.why; }',
    'const found = (named || []).filter(step.names).length, back = (r[step.list] || []).length + (r.offered || []).length; if (named) r.found = found; if (back !== found) r.short = (found - back) + " of the " + found + " layers the finder named came back with no row";',
    'if (RELINK.late()) r.late = true; rows.push({ rule: step.rule, ...r }); if (r.stop) halted = true; } }',
    'const short = rows.filter((r) => r.short).map((r) => ({ rule: r.rule, id: r.id, why: r.short }));',
    // (every pick is answered for: on its layer's row, or here)
    'const unused = ids.flatMap((id) => RELINK.unused(given.picks, id, rows));',
    // (and handed on whole, so the next ranking starts from every answer given: offers.mjs)
    `const gaps = ${JSON.stringify(gaps || {})};`,
    'return { ...(figma.fileKey && { file: figma.fileKey }), write, ...(given.to && { to: given.to }), ...(swept && { swept }), ...(given.picks && { answers: given.picks }), ...gaps, rows: rows.concat(gaps.rows || []), ...(short.length && { short }), ...(unused.length && { unused }), ...(halted && { stopped: rows.find((r) => r.stop).left.why }) };',
  ].join('\n');
}
/* What the detached and the part relinks are given, from the official library's published keys (screens-session.mjs publishedKeys): its
   components, and as `sources` every kind that could be read, as the audit judges by them; an unread kind is left out,
   since an empty list would name every part foreign. */
export function foreignGiven(got, own = []) {
  // (where the library's variables could not be read over REST, as on every plan below Enterprise, a move knows them
  // from that library's own stored tokens: `own`, keysOf)
  if (own.length && got.unread.some((u) => u.kind === 'variables')) got = { ...got, variables: own, unread: got.unread.filter((u) => u.kind !== 'variables') };
  const read = ['components', 'variables', 'styles'].filter((k) => !got.unread.some((u) => u.kind === k));
  return { official: got.named.map((c) => ({ key: c.key, name: c.name, set: c.set ? { name: c.set, key: c.setKey || null } : null })), sources: Object.fromEntries(read.map((k) => [k, got[k]])) };
}
/* Every variable key the tokens hold, of whatever type, hidden ones too. */
export const keysOf = (tokens) => Object.values(tokens.collections || {}).flatMap((c) => Object.values(c.keys || {}));
/* The steps each screen of the audit's findings needs → { screen id: [rule] } */
export function relinkRules(findings) {
  const out = {};
  for (const s of (findings && findings.audited) || []) for (const c of s.candidates || []) if (s.id && RELINK_RULES.includes(c.rule)) { const r = out[s.id] || (out[s.id] = []); if (!r.includes(c.rule)) r.push(c.rule); }
  return out;
}
/* The steps of a move to another library: every screen the audit read looks for what is not that library's, one with no
   finding too (`screenIds`), since a part of the old library was official then. → { screen id: [rule] } */
export function moveRules(findings) {
  const had = relinkRules(findings), out = {}, f = findings || {};
  for (const id of [...(f.screenIds || []), ...(f.audited || []).map((s) => s.id)]) if (id) out[id] = [...new Set(['screen-foreign', ...(had[id] || [])])];
  return out;
}
/* Whether the stored tokens are the library's own: they name no file, and another library's would bind the screens to
   the wrong variables. `got`: its published keys; `own`: every variable key they hold. → why not, or null (also where
   it publishes none of what they hold; with its variables unread and no text style to compare, nothing says whose the
   tokens are, so they are refused) */
export function tokensOf(given, got, own = given.candidates) {
  const read = (kind) => !got.unread.some((u) => u.kind === kind) && got[kind].length, held = [['variables', given.candidates], ['styles', given.styles]].filter(([kind, list]) => read(kind) && list.length);
  if (!held.length && own.length && got.unread.some((u) => u.kind === 'variables')) return 'whose the stored tokens are cannot be told: the library\'s variables could not be read, and there is no text style of both to compare';
  return held.length && !held.some(([kind, list]) => { const keys = new Set(got[kind]); return list.some((x) => keys.has(x.key)); }) ? 'the stored tokens given are another library\'s: none of their variables or text styles is published by the library given' : null;
}
/* What a relink's dry run planned, for the write to hold to → { screen id: { layer: what it takes } } (relink-book.js
   listed), or null where the result is no relink run's. */
export function approvedRelinks(dry) {
  const { listed } = new Function(fs.readFileSync(path.join(HERE, 'relink-book.js'), 'utf8'))(), rows = [].concat(dry || []).flatMap((b) => b.rows || []).filter((r) => RELINK_RULES.includes(r.rule)), out = {};
  for (const r of rows) for (const x of RELINKS.filter((s) => s.rule === r.rule).flatMap((s) => r[s.rows] || [])) { const [at, to] = listed(r.rule, x); (out[r.id] || (out[r.id] = {}))[at] = to; }
  return rows.length ? out : null;
}
/* A dry run's call, whose late steps are asked once more on their own (`ask(id, rules)` → one screen's result), so they
   have the call's whole time. A step's second row stands in place of its first, save one that is late, failed
   or left the step again and read less. Within the batch, so a run that is killed keeps it; where Figma is gone by the
   second try, the batch fails, and the resume reads the screen again. A write is never repeated. */
const lateAgain = (run, ask, ping) => async (...a) => {
  const b = await run(...a), rows = (b && b.rows) || [], late = [...new Set(rows.filter((r) => r.late).map((r) => r.rule))];
  if (!late.length || b.stopped) return b;
  const id = rows.find((r) => r.late).id; let again;
  try { again = await ask(id, { [id]: late }); } catch (e) { const gone = await ping().then(() => null, (x) => x); if (gone) throw new Error(`${e.message} (and Figma did not answer after it: ${gone.message})`, { cause: e }); console.error(`${id}: ${late.join(', ')} not read in time, and the second try failed (${String(e.message).slice(0, 120)}): run it again`); return b; }
  // (what each try read of a rule, over all its rows: how many layers it plans, then how many it names at all)
  const read = (list, rule) => { const of = (list || []).filter((r) => r.rule === rule), sum = (keys) => of.reduce((n, r) => n + keys.reduce((m, k) => m + (r[k] || []).length, 0), 0), plans = RELINKS.filter((x) => x.rule === rule).map((x) => x.rows); return { of, plans: sum(plans), all: sum([...plans, 'offered']) }; };
  const taken = new Set(late.filter((rule) => { const one = read(rows, rule), two = read(again && again.rows, rule); return two.of.length && !(two.of.some((r) => r.late || r.error || r.left) && (two.plans < one.plans || (two.plans === one.plans && two.all < one.all))); }));
  const join = (k) => { const all = [...(b[k] || []).filter((x) => !taken.has(x.rule)), ...((again && again[k]) || []).filter((x) => taken.has(x.rule))]; return all.length ? { [k]: all } : {}; };
  const { short, unused, ...rest } = b, out = { ...rest, ...join('rows'), ...join('short'), ...join('unused') }, still = out.rows.filter((r) => r.late).map((r) => r.rule);
  if (still.length) console.error(`${id}: ${[...new Set(still)].join(', ')} not read in time, twice`);
  return out;
};
export async function relinkBatches({ svc, fileKey, screens, state, write = false, given, rules = null, exec }) {
  const { figmaBatches, figmaExec } = await import('../../../tools/figma-audit/services.mjs');
  const run = exec || figmaExec;
  const fresh = write ? versionFirst(run, svc, fileKey, BEFORE.relink) : null;
  const source = relinkSource();
  const got = await figmaBatches(svc, fileKey, { items: screens, size: 1, state, per: 100000, fresh, ...saysOf(write), exec: stopping(write ? run : lateAgain(run, (id, late) => run(svc, fileKey, relinkScript({ only: [id], given, rules: late, source }), 100000, saysOf(false)), () => run(svc, fileKey, 'return true;', 10000, saysOf(false))), state, 'the relinks'), code: (batch) => relinkScript({ only: batch, given, rules, write, source }) });
  return ofFile(fileKey, got);
}

/* The audit before the run against the audit after it: what the run settled, and what it introduced, a change the
   audit after reports that the audit before did not (the same component, layer, field and values). A change
   introduced is a value the write moved away from the component's: met live 2026-12-14, icons taken to another
   colour. → { before, after, introduced: [change] } */
export function compareAudits(before, after) {
  const key = (c) => [c.component, c.layer, c.field, c.from, c.to].join('\u0000');
  const had = new Set(((before && before.distinct && before.distinct.changes) || []).map(key));
  const counts = (a) => (a && a.distinct && a.distinct.counts) || {};
  // (a screen the audit after could not judge hides what it holds: counted, and the run fails on any more than before)
  const failed = (a) => ((a && a.failed) || []).length;
  return { before: counts(before), after: counts(after), notJudged: [failed(before), failed(after)], ...((unreadOf(after) || unreadOf(before)) && { notRead: unreadOf(after) || unreadOf(before) }), introduced: ((after && after.distinct && after.distinct.changes) || []).filter((c) => !had.has(key(c))) };
}

/* The screens --go writes, from its dry run's rows: each the dry run passed, held to its plan, and each a write left
   interrupted, its snapshot on the file, which the write restores first (repair.js), never left pending. Met live
   2026-12-14: a write cut by Figma's connection left a screen half written that --go's dry run only named. → { ids, plan } */
export const INTERRUPTED = 'a write on this screen was interrupted';
export function writeList(rows) {
  const passed = rows.filter((r) => r.hash && r.dry), pending = rows.filter((r) => String(r.left || '').startsWith(INTERRUPTED));
  return { ids: [...passed, ...pending].map((r) => r.id), plan: Object.fromEntries(passed.map((r) => [r.id, { hash: r.hash, ...(r.judged && { judged: r.judged }) }])) };
}

// One line for the run: what was written, what was left and why, and what the audit after the write says.
// (`dry`, the dry run's rows: a screen it left or failed on was never written, and is counted with the rest)
export function summaryOf(write, check, dry = []) {
  const wrote = (Array.isArray(write) ? write.flatMap((b) => b.rows || []) : write.rows || []), ids = new Set(wrote.map((r) => r.id));
  const rows = [...wrote, ...dry.filter((r) => (r.left || r.error) && !ids.has(r.id))];
  const why = {}; for (const r of rows) if (r.left || r.error) { const k = String(r.error || r.left.why || r.left).slice(0, 90); why[k] = (why[k] || 0) + 1; }
  return { written: rows.filter((r) => r.written).length, left: rows.filter((r) => r.left).length, leftChanges: rows.reduce((n, r) => n + ((r.written && r.leftChanges) || []).length, 0), errors: rows.filter((r) => r.error).length, notRestored: rows.filter((r) => r.restored === false).length, why, ...check, introduced: check.introduced.length, introducedChanges: check.introduced.slice(0, 20) };
}
// Whether a --go run failed: something the write introduced, broke or left unproven, a screen the audit after never read
// included, since its changes then count as none.
export const runFailed = (s) => !!(s.introduced || s.notRestored || s.errors || s.notRead || s.notJudged[1] > s.notJudged[0]);

if (process.argv[1] && fs.realpathSync(fileURLToPath(import.meta.url)) === fs.realpathSync(path.resolve(process.argv[1]))) {
  const args = process.argv.slice(2);
  // (an exit cuts a pipe at 64 KB: what was said is handed over first)
  const printed = (text) => new Promise((done) => { process.stdout.write(text + '\n', done); });
  const fail = (why) => { console.error(why); process.exit(2); };
  const jsonOf = (flag, f) => { try { return jsonFile(f); } catch (e) { return fail(`${flag}: ${e.message}`); } };
  let exempt, selection = false, write = false, go = false, findings = null, fileKey = null, screen = null, approved = null, dryRun = null, tokens = null, picked = null;
  const libraries = []; let to = null;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--selection') selection = true;
    else if (a === '--file') { fileKey = args[++i]; if (!fileKey || fileKey.startsWith('--')) fail('--file needs the file key'); }
    else if (a === '--screen') { screen = args[++i]; if (!screen || screen.startsWith('--')) fail('--screen needs a screen id'); }
    else if (a === '--write') write = true;
    // (step 2: each detached frame, unbound value, unstyled text and part from another library given its one exact match)
    else if (a === '--library') { const k = args[++i]; if (!k || k.startsWith('--')) fail('--library needs a file key'); libraries.push(k); }
    else if (a === '--to-library') { to = args[++i]; if (!to || to.startsWith('--')) fail('--to-library needs the file key of the library to move to'); }
    else if (a === '--relink') { const f = args[++i]; if (!f || f.startsWith('--')) fail('--relink needs the library\'s stored tokens (tokens.json)'); tokens = jsonOf(a, f); }
    // (the dry run and the write in one run, for a file whose go the person has given: each screen written to the plan
    // the dry run made of it, a moment before)
    else if (a === '--picks') { const f = args[++i]; if (!f || f.startsWith('--')) fail('--picks needs the offers with a `pick` on each group answered (offers.mjs)'); picked = jsonOf(a, f); }
    else if (a === '--go') go = true;
    else if (a === '--approved') { const f = args[++i]; if (!f) fail('--approved needs the dry run\'s result, a JSON file'); const dry = dryRun = jsonOf(a, f); approved = Object.fromEntries((Array.isArray(dry) ? dry.flatMap((b) => b.rows || []) : dry.rows || []).filter((r) => r.hash).map((r) => [r.id, { hash: r.hash, ...(r.judged && { judged: r.judged }) }])); }
    else if (a === '--findings') { const f = args[++i]; if (!f) fail('--findings needs the audit\'s result, a JSON file'); findings = jsonOf(a, f); }
    else if (a === '--exempt') { const v = args[++i]; if (v === undefined || v.startsWith('--')) fail('--exempt needs page names, comma-separated'); exempt = v.split(',').map((x) => x.trim()).filter(Boolean); }
    else fail(`unknown argument ${a}`);
  }
  // (an audit that read no screen is no clean file)
  if (findings && !screen && unreadOf(findings)) {
    if (!(findings.audited || []).some((s) => s.id)) fail(`nothing to repair from these findings: ${unreadOf(findings)}`);
    console.error(`the audit left screens out, so this run does too: ${unreadOf(findings)}`);
  }
  if (selection && (findings || fileKey || tokens)) fail('--selection prints a script for the screens selected in Figma: give neither --findings, --file nor --relink beside it');
  if (selection && screen) fail('--selection takes the screens selected in Figma: give no --screen beside it');
  // (--go's audit after the write takes the pages the audit before it did)
  if (exempt && (tokens || screen || (findings && !go))) fail('--exempt chooses the pages of a run over the whole file: the findings, or --screen, already say which screens');
  if (dryRun && !write && !go) fail('--approved goes with --write: a dry run is held to nothing');
  if (go && tokens) fail('--relink has no --go: run it dry, then with --write --approved <that result>');
  if (libraries.length && !tokens) fail('--library goes with --relink');
  if (screen && findings && ![...(findings.screenIds || []), ...(findings.audited || []).map((s) => s.id)].includes(screen)) fail(`--screen ${screen} is not among the screens these findings read`);
  if (dryRun && fileKey) { const other = notFor(dryRun, fileKey); if (other) fail(other); }
  const goFile = write && dryRun ? filesOf(dryRun).find(Boolean) || null : null;
  // (a write lands in a file of screens alone, no branch of a library nor a published one, by what Figma says it is, asked before a service starts or a script is printed; a dry run only reads)
  if (go || (write && dryRun)) { const into = fileKey || goFile, no = into ? await screensFileRefusal(into, { token: tokenOf([into]).token }) : write && notFor(dryRun, null); if (no) fail(`refused: ${no}`); }
  if (to && !tokens) fail('--to-library goes with --relink <that library\'s stored tokens.json>');
  if (to && !screen && stoppedAt(findings)) fail(`--to-library needs an audit that ran to its end, and this one stopped: ${stoppedAt(findings)}`);
  if (to && libraries.length) fail('--to-library is the one library the screens end on: give no --library beside it');
  if (to) { libraries.push(to); tokens = ownTokens(tokens); }
  if (picked && !tokens) fail('--picks goes with --relink: only a relink takes them');
  if (tokens) {
    if (!keysOf(tokens).length && !(tokens.textStyles || []).some((s) => s.key)) fail('the stored tokens hold no variable or text style with its key, so nothing could be matched: give the library\'s tokens.json');
    // (an audit before 0.9.24 names only the screens it found something on, so a move would pass the rest by)
    if (to && findings && !findings.screenIds) fail('--to-library needs an audit that names every screen it read: run figma-screens-audit again and give that result');
    let unread = [];
    const rules = findings ? (to ? moveRules : relinkRules)(findings) : null, ids = screen ? [screen] : rules ? Object.keys(rules) : null;
    if (!ids) fail('--relink runs from the audit\'s findings or one --screen');
    if (write && !dryRun) fail('--relink --write needs --approved <the dry run\'s result>: only what it listed is written');
    const given = { candidates: variablesOf(tokens), styles: tokens.textStyles || [], ...(to && { to }) };
    if (write) { given.approved = approvedRelinks(dryRun); if (!given.approved) fail('--approved holds no relink run: give the result of the same --relink command without --write'); }
    if (picked) { try { given.picks = picksOf(picked); } catch (e) { fail(e.message); } for (const [k, p] of Object.entries(given.picks)) if (!ids.includes(p.screen)) { const [rule, id, field] = k.split('|'); console.error(`${rule} on ${p.screen}: the pick "${p.name}" for ${id}${field ? ' ' + field : ''} was not used: this run does not read that screen`); } }
    if (libraries.length) {
      const got = await publishedKeys(libraries, { token: libraryToken(libraries, fail) }), lost = got.unread.filter((u) => u.kind === 'components');
      if (lost.length) fail(`the library's published components could not be read: ${lost.map((u) => u.why).join(', ')}`);
      const own = to ? keysOf(tokens) : [];
      for (const u of got.unread) console.error(own.length && u.kind === 'variables' ? `not read, so its variables are known from the stored tokens given: ${u.why}` : `not read, so its kind is not judged: ${u.why}`);
      unread = got.unread.filter((u) => !(own.length && u.kind === 'variables'));
      const wrong = tokensOf(given, got, own); if (wrong) fail(wrong);
      Object.assign(given, foreignGiven(got, own));
    } else { const n = rules ? ids.filter((id) => RELINKS.some((r) => r.given === 'official' && (rules[id] || []).includes(r.rule))).length : 0; if (n) console.error(`${n} screen(s) hold detached frames or parts from another library, not relinked: give --library <the official library's file key>`); }
    // (the dry run reads them too, so it plans what the write does)
    const file = await fileReads(fileKey || goFile, { comments: !!given.official });
    Object.assign(given, file.given); const lost = [...unreadValues(tokens), ...file.unread]; unread = [...unread, ...lost]; for (const u of lost) console.error(`${u.kind}: ${u.why}`);
    const gaps = gapsOf(screen ? null : findings, unread);
    if (!fileKey) { await printed(relinkScript({ only: ids, given, rules: screen ? null : rules, write, printed: true, file: goFile, gaps })); process.exit(0); }
    const { serviceForScreens } = await import('../../../tools/shared/screens-session.mjs');
    let got; try { got = await serviceForScreens(fileKey); } catch (e) { fail(e.message); }
    const state = path.join((await import('node:os')).tmpdir(), `screens-relink-${fileKey}-${write ? 'write' : 'dry'}.json`);
    try {
      const out = await relinkBatches({ svc: got.svc, fileKey, screens: ids, state, write, given, rules: screen ? null : rules });
      for (const x of out.flatMap((b) => [...(b.short || []), ...(b.unused || []).map((u) => ({ ...u, why: `the pick "${u.pick}" was not used: ${u.why}` }))])) console.error(`${x.rule} on ${x.id}: ${x.why}`);
      if (gaps) out.push({ ...gaps, file: fileKey });
      await printed(JSON.stringify(out, null, 1));
    } finally { await got.stop(); }
    process.exit(0);
  }
  // (a write is one screen a call: a script for one screen (--screen), or every screen through the file's service (--file))
  if (go && (write || approved || !fileKey)) fail('--go runs the dry run and the write together through --file: give neither --write nor --approved');
  if (write && !approved) fail('--write needs --approved <the dry run\'s result>: each screen is held to the plan the go was given on');
  if (write && !fileKey && !screen) fail('--write writes one screen a call: give --screen <id> for one script, or --file <fileKey> to run every screen through the file\'s service');
  if (fileKey) {
    const screens = findings ? screen ? [screen] : (findings.audited || []).map((s) => s.id).filter(Boolean) : null;
    if (!screens) fail('--file runs from the audit\'s findings: give --findings <audit result.json>');
    const { serviceForScreens } = await import('../../../tools/shared/screens-session.mjs');
    let got; try { got = await serviceForScreens(fileKey); } catch (e) { fail(e.message); }
    const svc = got.svc;
    const state = path.join((await import('node:os')).tmpdir(), `screens-repair-${fileKey}-${write ? 'write' : 'dry'}.json`);
    try {
      if (go) {
        const dryState = state, writeState = state.replace(/-dry\.json$/, '-write.json');
        const dry = await repairBatches({ svc, fileKey, screens: [...new Set(screens)], state: dryState, exempt, findings });
        const dryRows = [...dry, gapsOf(screen ? null : findings) || {}].flatMap((b) => b.rows || []), { ids, plan } = writeList(dryRows);
        console.error(`dry run: ${Object.keys(plan).length} of ${screens.length} screens to write, ${ids.length - Object.keys(plan).length} interrupted to restore`);
        const out = await repairBatches({ svc, fileKey, screens: ids, state: writeState, write: true, exempt, findings, approved: plan });
        // (then the audit again, and what the write introduced, if anything: the run's own check)
        const A = await import('../../figma-screens-audit/scripts/session.mjs');
        // (a fresh audit each run: parts an earlier run left were judged before this write)
        const afterState = state.replace(/-dry\.json$/, '-after.json');
        for (const f of [afterState, afterState + '.parts.json']) fs.rmSync(f, { force: true });
        const after = await A.auditBatches({ svc, fileKey, state: afterState, ...(exempt && { exempt }), go: true, screens: [...new Set(screens)] });
        const summary = summaryOf(out, compareAudits(findings, after), dryRows);
        console.error(`written ${summary.written}, left ${summary.left} (and ${summary.leftChanges} swaps on written screens), errors ${summary.errors}, not restored ${summary.notRestored}; changes ${summary.before.changeInstances} → ${summary.after.changeInstances}, stale ${summary.before.staleInstances} → ${summary.after.staleInstances}; introduced by the write: ${summary.introduced}; not judged ${summary.notJudged[0]} → ${summary.notJudged[1]}${summary.notRead ? `; the audit after is not whole, so its counts prove nothing of what it left out: ${summary.notRead}` : ''}`);
        process.stdout.write(JSON.stringify({ summary, dry, write: out, after }, null, 1) + '\n');
        if (runFailed(summary)) process.exitCode = 1;
      } else {
        const out = await repairBatches({ svc, fileKey, screens: [...new Set(screens)], state, write, exempt, findings, approved });
        const gaps = gapsOf(screen ? null : findings); if (gaps) out.push({ ...gaps, file: fileKey });
        process.stdout.write(JSON.stringify(out, null, 1) + '\n');
      }
    } finally { await got.stop(); }
  } else process.stdout.write(repairScript({ ...(exempt && { exempt }), selection, write, printed: true, findings, approved, file: goFile, gaps: gapsOf(screen ? null : findings), ...(screen && { only: [screen] }) }) + '\n');
}
