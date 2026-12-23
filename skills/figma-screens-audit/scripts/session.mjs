#!/usr/bin/env node
// figma-screens-audit — scripts/session.mjs
// The screens audit run from a session: prints one script for the Figma bridge's execute tool (figma_execute), the
// shared prelude (tools/shared/screens-session.mjs: the probes, OVERRIDES and the shared screens walk) and this skill's
// screens.js, unchanged, as Audit lite embeds them.
// The session passes the printed script to the tool and judges what it returns (SKILL.md, *Judging screen rows*).
//
//   node skills/figma-screens-audit/scripts/session.mjs [--exempt "Cover,Archive"] [--selection] [--library <fileKey>]… [--go]
//   … --file <fileKey>   every screen one call each through the file's service (figmaBatches), each part's result kept in
//                        the temp folder as it lands, then one call for the missing libraries; the parts merged into
//                        what one call over the file returns, printed as JSON. A whole file's override check passes
//                        the bridge's two-minute budget only this way.
//
//   --exempt     page names the walk leaves out: the project's exemptPages, from its context document; without it,
//                the house default (standards/audit-settings.json), as Audit lite uses with no document
//   --selection  walk only the screens the current selection covers (a screen, a layer in one, a section); a page
//                is everything on it selected. Nothing it covers walks every screen.
//   --library    a source library's file key, once per source (components, icons, patterns): its published
//                components, sets, text styles and variables read over REST, so a part from any other library is
//                named (screen-foreign). Without one, only the parts that are the file's own (screen-local). Published
//                variables are refused on a plan without them: said, and only variables go unjudged then.
//   --go         the person's go for this file: the override check runs, judged by Figma's own reset on a throwaway
//                clone of each screen (a page it removes, and sweeps if a run stopped). Without it, the check does not
//                run and the result says so.
//
// The script returns { audited, screens, names, screenIds, pages, failed, scope, notRead? }: audited is one entry per
// screen with candidates, in the audit's shape ({ set, id, page, candidates }), screenIds every screen read; scope says whether a selection scoped it,
// and notRead why the screens it names, or all, were not read: a component page in the file, or a screen gone.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { houseExempt, publishedKeys, libraryToken, screensPrelude } from '../../../tools/shared/screens-session.mjs';
import * as OVERRIDES from '../../../tools/shared/overrides.mjs';

/* What its calls say they leave in the file (draw-target.mjs sendRefusal): the code alone does not show that what it sets is its own. */
const SCANS = 'nothing: a scan sets only what it builds in memory';

const HERE = path.dirname(fileURLToPath(import.meta.url));

// (`source`, screens.js and the prelude read once by a run of many calls, so a file edited mid-run never mixes versions)
export const auditSource = () => ({ prelude: screensPrelude(), screens: fs.readFileSync(path.join(HERE, 'screens.js'), 'utf8') });
export function sessionScript({ exempt = houseExempt(), selection = false, sources = null, go = false, only = null, source = auditSource() } = {}) {
  return [
    ...source.prelude,
    `const S = (function (FCA, W) {\n${source.screens}\n})(FCA, W);`,
    `const exempt = ${JSON.stringify(exempt)};`,
    // a selection the walk does not reach (a library's frame, an exempt page) scopes nothing, and says so
    // (a part of a run made one screen a call names its screens by id)
    only ? `const sel = null, only = ${JSON.stringify(only)};`
      : selection
      ? 'const sel = await S.selected(figma.currentPage.selection, exempt);\nconst only = sel.screens.map((s) => s.id);'
      : 'const sel = null, only = [];',
    `const out = await S.run(exempt, only, ${JSON.stringify(sources)}, ${go ? 'true' : 'false'}, ${only ? 'true' : 'false'});`,
    // (a part names no selection: the merge says the whole file)
    "return Object.assign(out, { scope: sel && only.length ? { screens: sel.screens.map((s) => s.name), dropped: sel.dropped } : { whole: true, dropped: sel ? sel.dropped : [] } });",
  ].join('\n');
}

// a script that lists the screens the walk reads, by id, and one for the missing libraries over the whole file
function prelude(source = auditSource()) { return [...source.prelude, `const S = (function (FCA, W) {\n${source.screens}\n})(FCA, W);`]; }
export function listScript({ exempt = houseExempt(), source } = {}) {
  return [...prelude(source), `const ids = []; for (const page of await W.pages(${JSON.stringify(exempt)})) for (const s of FCA.screensIn(page.children)) ids.push(s.id);`, 'return ids;'].join('\n');
}
export function librariesScript({ exempt = houseExempt(), sources = null, foreign = {}, source } = {}) {
  return [...prelude(source), `return await S.libraries(${JSON.stringify(exempt)}, ${JSON.stringify(sources)}, ${JSON.stringify(foreign)});`].join('\n');
}

/* The parts of a run made one screen a call, merged into what one call over the file returns: entries and names in
   order, pages by id, failures, the distinct changes and stale touches by key (OVERRIDES.mergeDistinct), the override
   check's sweep and stop, and the foreign components by name, summed (the libraries call's input). */
export function mergeParts(parts) {
  const ok = parts.filter(Boolean), pageIds = new Set(), foreign = {};
  for (const p of ok) { for (const id of p.pageIds || []) pageIds.add(id); for (const [k, n] of Object.entries(p.foreign || {})) foreign[k] = (foreign[k] || 0) + n; }
  const total = (xs) => xs.reduce((n, x) => n + x.instances, 0);
  const changes = OVERRIDES.mergeDistinct(ok.map((p) => (p.distinct && p.distinct.changes) || [])), stale = OVERRIDES.mergeDistinct(ok.map((p) => (p.distinct && p.distinct.stale) || []));
  const stopped = ok.find((p) => p.overrides && p.overrides.stopped);
  const notRun = ok.find((p) => p.overrides && p.overrides.notRun);
  return {
    audited: ok.flatMap((p) => p.audited || []), screens: ok.reduce((n, p) => n + (p.screens || 0), 0), names: ok.flatMap((p) => p.names || []), screenIds: ok.flatMap((p) => p.screenIds || []), pages: pageIds.size,
    failed: ok.flatMap((p) => p.failed || []),
    ...(ok.some((p) => p.olderPages) && { olderPages: Math.max(...ok.map((p) => p.olderPages || 0)) }),
    distinct: { changes, stale, counts: { changes: changes.length, changeInstances: total(changes), stale: stale.length, staleInstances: total(stale) } },
    overrides: stopped ? { stopped: stopped.overrides.stopped } : notRun ? notRun.overrides : { judged: true, swept: ok.reduce((n, p) => n + ((p.overrides && p.overrides.swept) || 0), 0) },
    scope: { whole: true, dropped: [] }, foreign,
  };
}

/* The audit as one call per screen through the file's service (services.mjs figmaBatches: each part kept in `state` as
   it lands, a run taken up where it stopped), then one call for the missing libraries. `exec` is any bridge call. */
// (`screens`, when given, the screens to audit, of those the file lists: a repair's check of the screens it wrote)
export async function auditBatches({ svc, fileKey, state, exempt = houseExempt(), sources = null, go = false, screens = null, exec, say = (m) => console.error(m) }) {
  const { figmaBatches, figmaExec } = await import('../../../tools/figma-audit/services.mjs');
  const run = exec || figmaExec, source = auditSource();
  const listed = await run(svc, fileKey, listScript({ exempt, source }), 60000, { does: 'reads', leaves: SCANS });
  const ids = screens ? listed.filter((id) => screens.includes(id)) : listed;
  // (the parts kept beside the state once all are in, until the libraries call is done: figmaBatches removes its own
  // state at its end, and a failed last call would otherwise judge every screen again)
  const kept = state + '.parts.json', sig = JSON.stringify([fileKey, ids, exempt, sources, go, sessionScript({ exempt, sources, go, only: ['*'], source })]);
  let parts = null;
  try { const k = JSON.parse(fs.readFileSync(kept, 'utf8')); if (k.sig === sig) { parts = k.parts; say(`the parts of an earlier run, all in, taken up (${kept})`); } } catch { /* none kept */ }
  if (!parts) {
    // (a part whose clone check stops the run stops it there, as one call over the file would)
    const stopping = async (...a) => { const r = await run(...a); if (r && r.overrides && r.overrides.stopped) throw Object.assign(new Error(r.overrides.stopped), { stopped: r }); return r; };
    try { parts = await figmaBatches(svc, fileKey, { items: ids, size: 1, state, per: 100000, does: 'reads', leaves: SCANS, exec: stopping, say, code: (batch) => sessionScript({ exempt, sources, go, only: batch, source }) }); }
    catch (e) { const st = e.cause && e.cause.stopped; if (!st) throw e; let done = []; try { done = JSON.parse(fs.readFileSync(state, 'utf8')).results || []; } catch { done = []; } return mergeParts([...done, st]); }
    fs.writeFileSync(kept, JSON.stringify({ sig, parts }));
  }
  const merged = mergeParts(parts);
  const lib = await run(svc, fileKey, librariesScript({ exempt, sources, foreign: merged.foreign, source }), 100000, { does: 'reads', leaves: SCANS });
  if (lib.entry) merged.audited.push(lib.entry);
  merged.libraries = lib.libraries;
  // (nothing read is said, or a file of screens with one component page looks clean)
  // (judged by the screens read, never by what the file is once the run ends: a component page made and gone while it
  // read, or a screen deleted or left out of the list, is named too)
  const asked = screens || ids, unread = asked.filter((id) => { const p = parts[ids.indexOf(id)]; return !(p && (p.screens || (p.failed || []).length)); });
  const some = `${unread.length} of ${asked.length} screens were not read (${unread.join(', ')})`;
  if (lib.notRead && unread.length === asked.length) merged.notRead = lib.notRead;
  else if (unread.length) merged.notRead = lib.notRead ? lib.notRead.replace('no screen was read', some) : `${some}: gone from the file, or not among its screens when the run came to them; run it again`;
  if (merged.notRead) say(merged.notRead);
  fs.rmSync(kept, { force: true });
  return merged;
}

if (process.argv[1] && fs.realpathSync(fileURLToPath(import.meta.url)) === fs.realpathSync(path.resolve(process.argv[1]))) {
  const args = process.argv.slice(2);
  const fail = (why) => { console.error(why); process.exit(2); };
  /** @type {string|undefined} */ let value;
  let selection = false, given = false, go = false, fileKey = null;
  const libraries = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--selection') { selection = true; continue; }
    if (a === '--go') { go = true; continue; }
    if (a === '--file') { fileKey = args[++i]; if (!fileKey || fileKey.startsWith('--')) fail('--file needs the file key'); continue; }
    if (a === '--library') { const k = args[++i]; if (!k || k.startsWith('--')) fail('--library needs a file key'); libraries.push(k); continue; }
    if (a === '--exempt' || a.startsWith('--exempt=')) {
      if (given) fail('--exempt is given once');
      given = true;
      if (a !== '--exempt') { value = a.slice('--exempt='.length); continue; }
      value = args[++i];
      if (value === undefined || value.startsWith('--')) fail('--exempt needs page names, comma-separated (--exempt= for none)');
      continue;
    }
    fail('unknown argument: ' + a);
  }
  const exempt = given ? String(value).split(',').map((s) => s.trim()).filter(Boolean) : houseExempt();
  let sources = null;
  if (libraries.length) {
    const token = libraryToken(libraries, fail);
    const got = await publishedKeys(libraries, { token });
    // (what could not be read is left unjudged, said: an empty list would name every part foreign)
    // (Figma's REST endpoint for published variables answers 403 on any plan below Enterprise, whatever the token: the
    // variables are judged in the file instead, from the libraries available to it; any other 403 is the token's access)
    for (const u of got.unread) console.error(`not read, so its kind is not judged: ${u.why}${!/\(403\)/.test(u.why) ? '' : u.kind === 'variables' ? ' — the REST published-variables endpoint needs an Enterprise plan; the run judges variables from the libraries available in the file instead' : ' — the token has no access to that file: give one that can read it (its project\'s figmaToken in snapshot.config.json, or bin/set-key figma)'}`);
    sources = {};
    for (const k of ['components', 'variables', 'styles']) if (!got.unread.some((u) => u.kind === k)) sources[k] = got[k];
  }
  if (fileKey) {
    if (selection) fail('--file runs every screen of the file: --selection is a single call\'s');
    const { serviceForScreens } = await import('../../../tools/shared/screens-session.mjs');
    let got; try { got = await serviceForScreens(fileKey); } catch (e) { fail(e.message); }
    const state = path.join((await import('node:os')).tmpdir(), `screens-audit-${fileKey}${go ? '-go' : ''}.json`);
    try { process.stdout.write(JSON.stringify(await auditBatches({ svc: got.svc, fileKey, state, exempt, sources, go }), null, 1) + '\n'); } finally { await got.stop(); }
  } else process.stdout.write(sessionScript({ exempt, selection, sources, go }) + '\n');
}
