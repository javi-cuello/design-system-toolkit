// tools/shared/screens-session.mjs
// What a session of the screens audit (figma-screens-audit) and of the repair (figma-screens-repair) both need on the
// node side: the version saved before a write, the house's exempt pages, a library's published keys and components over REST, the token that reads
// them, and the prelude every printed script starts with (the probes, OVERRIDES and the shared screens walk, inlined).
// Never a skill's own: both call it (toolkit-standard §D 2).
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { inlined } from './overrides.mjs';
import { samePath } from './real-path.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

/* The lines a printed script starts with: FCA (figma-components-audit's probes), OVERRIDES (tools/shared/overrides.mjs)
   and W (tools/shared/screens-walk.js), as Audit lite embeds them. */
export function screensPrelude() {
  createRequire(import.meta.url)(path.join(ROOT, 'skills/figma-components-audit/scripts/probes.js'));
  const factory = globalThis.__FCA_PROBES_FACTORY;
  if (typeof factory !== 'function') throw new Error('probes.js did not register its factory');
  const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
  return [
    `const FCA = (${factory.toString()})();`,
    inlined(read('tools/shared/overrides.mjs'), 'OVERRIDES'),
    `const W = (function (FCA) {\n${read('tools/shared/screens-walk.js')}\n})(FCA);`,
  ];
}

// the house's exempt pages, the one list Audit lite also falls back to
export const houseExempt = () => JSON.parse(fs.readFileSync(path.join(ROOT, 'standards/audit-settings.json'), 'utf8'))['audit-defaults'].pages.exemptPages;

/* A version saved in a file's history before screens are written in it, by the audit's repair and by the screens drawn in
   place (component-contract/to-figma.mjs): `send(code)` any call that writes there. → its id, or null where Figma names
   none: no version is then known to be saved, and the caller writes nothing (NO_VERSION, its words). */
export const saveVersion = async (send, title) => (await send(`const v = await figma.saveVersionHistoryAsync(${JSON.stringify(title)}); return v && v.id;`)) || null;
export const NO_VERSION = (file) => `Figma named no version when asked to save one of ${file}, so none is known to be saved`;
/* The same, for a write printed to be run by hand: the lines its script opens with, which stop it where Figma names none. */
export const savesFirst = (title, file) => `{ const v = await figma.saveVersionHistoryAsync(${JSON.stringify(title)}); if (!(v && v.id)) throw new Error(${JSON.stringify(`refused: ${NO_VERSION(file || 'this file')}: nothing was written`)}); }`;

/* The title of the version saved before a screen is drawn in place, by the run it belongs to: the eval.mjs that started
   this process, by its id and when it started, so all its screens name one version and no other run's; else, drawn by
   hand, this process alone. `ran(pid)`: when a process started and its command, as `ps` prints them. */
const PS = (pid) => { try { return execFileSync('ps', ['-o', 'lstart=,command=', '-p', String(pid)], { encoding: 'utf8', env: { ...process.env, LC_ALL: 'C' } }).trim(); } catch { return ''; } };
export function runTitle(ran = PS) {
  const eval_ = /^(.*? \d{4}) .*\beval\.mjs(?: |$)/.exec(ran(process.ppid));
  return `Before the screens run ${eval_ ? `${process.ppid}, started ${eval_[1]}` : `${process.pid}, at ${new Date().toISOString()}`}`;
}
/* A version titled `title` in the file's history before a screen is written there: true where `held(title)` finds one, an
   earlier screen of the same run's; else one is saved now, its id, or null where Figma names none. A history that cannot
   be read, or does not show it yet, holds none: one more is saved, never one fewer. */
export async function versionFirst(send, title, held) {
  let had = false; try { had = await held(title); } catch { /* not read: another is saved */ }
  return had ? true : saveVersion(send, title);
}

/* A source library's published keys over REST: { components, variables, styles, unread: [{ kind, why }] }, and
   `named`, each published component as { key, name, set, setKey } (`set` its component set's name, or null, `setKey`
   that set's published key, joined by its node id, where it has one), for figma-screens-repair's relinks. */
export async function publishedKeys(fileKeys, { token, fetch: send = globalThis.fetch } = {}) {
  const out = { components: [], variables: [], styles: [], unread: [], named: [] };
  const get = async (u) => { const r = await send(`https://api.figma.com/v1/${u}`, { headers: { 'X-Figma-Token': token } }); if (!r.ok) throw new Error(`${r.status}`); return (await r.json()).meta || {}; };
  for (const k of fileKeys) {
    const from = out.named.length, setAt = new Map();
    const read = async (kind, u, list) => { try { out[kind].push(...list(await get(u)).map((x) => x.key)); } catch (e) { out.unread.push({ kind, why: `${k} ${u.split('/').pop()} (${e.message})` }); } };
    await read('components', `files/${k}/components`, (m) => { const cs = m.components || []; for (const c of cs) out.named.push({ key: c.key, name: c.name, set: (c.containing_frame && c.containing_frame.containingComponentSet && c.containing_frame.containingComponentSet.name) || null, at: (c.containing_frame && c.containing_frame.containingComponentSet && c.containing_frame.containingComponentSet.nodeId) || null }); return cs; });
    await read('components', `files/${k}/component_sets`, (m) => { for (const s of m.component_sets || []) setAt.set(s.node_id, s.key); return m.component_sets || []; });
    for (const c of out.named.slice(from)) { if (setAt.has(c.at)) c.setKey = setAt.get(c.at); delete c.at; }
    await read('styles', `files/${k}/styles`, (m) => m.styles || []);
    await read('variables', `files/${k}/variables/published`, (m) => Object.values(m.variables || {}));
  }
  return out;
}

/* The Figma token for reading `libraries` over REST, as the rest of the toolkit reads it: the project that lists the
   library, its snapshot.config.json's figmaToken command run in its repo, else FIGMA_TOKEN or the machine's token
   file. `fail(why)` where there is none. */
export function libraryToken(libraries, fail) {
  const { token, owner } = tokenOf(libraries);
  if (!token) fail('--library reads the library over REST, and this machine has no Figma token: bin/set-key figma');
  console.error(`--library: the token of ${owner ? 'project ' + owner.name + ' (its snapshot.config.json, else the machine\'s)' : 'this machine (no project lists the library)'}`);
  return token;
}
/* The Figma token of the project that lists one of the `files`, else the machine's: { token, owner }, each null where there is none. */
export function tokenOf(files) {
  const req = createRequire(import.meta.url), { projects } = req(path.join(ROOT, 'tools/snapshot/projects.cjs')), { readRepoConfig } = req(path.join(ROOT, 'tools/shared/repo-config.cjs'));
  let owner = null; try { owner = projects().list.find((p) => p.repo && files.some((k) => JSON.stringify(p.files || {}).includes(k))) || null; } catch (e) { owner = null; }
  let config = null; try { const r = owner ? readRepoConfig(owner.repo) : null; config = r && !r.error ? r.config : null; } catch (e) { config = null; }
  return { token: req(path.join(ROOT, 'tools/snapshot/version.cjs')).tokenFor(owner ? owner.repo : null, config), owner };
}


/* A service of this checkout holding the file, for a session that runs one screen a call (--file): one running, as
   connectedService finds it; else a run's own, started as the draws start one (eval.mjs startService, on a port no
   project claims, the bridge only), and the file waited for while the Desktop Bridge plugin finds it (it rediscovers a
   service within about 10 s: figma-audit REFERENCE.md). A service of another checkout is never used: services.mjs
   vouches for the checkout, so the code that answers is the code that runs. Said to `say`; on failure, why, naming a
   service of another checkout that holds the file. → { svc, stop } */
// The plugin looks for services when it starts and again when one it holds restarts, so a run's own service is not
// always found while the plugin stays open. After `nudgeAfter` ms without the file, the project dashboard that holds
// it is restarted through the front door (dashboards.mjs /_restart, which refuses one with an audit or a build in
// progress): the plugin's search then finds both, met live 2026-12-13. (`services`, `starter`, `nudge`, `labelFor` are the tests')
export async function serviceForScreens(fileKey, { wait = 60000, poll = 1000, nudgeAfter = 15000, say = (m) => console.error(m), log = null, services = null, starter = null, nudge = null, labelFor = labelOf } = {}) {
  const S = services || await import('../figma-audit/services.mjs');
  const near = await S.connectedService([fileKey]);
  if (near) return { svc: near, stop: async () => { if (near.onDemand) S.letGo(near); } };
  const E = starter || await import('../component-contract/eval.mjs');
  const run = await E.startService({ claimed: E.claimedPorts(undefined, S.running), ...(log && { log }) });
  say(`a service of this checkout started on port ${run.port}: waiting up to ${wait / 1000} s for the Desktop Bridge in ${fileKey} to find it`);
  const holder = async () => { for (const s of S.running().filter((x) => x.port && !x.test && x.port !== run.port)) { try { if (((await S.statusOf(s, { timeout: 3000 })).files || []).some((f) => f.fileKey === fileKey)) return s; } catch { /* not answering */ } } return null; };
  let nudged = false;
  for (const t0 = Date.now(); Date.now() - t0 < wait; await new Promise((ok) => setTimeout(ok, poll))) {
    let st = null; try { st = await S.statusOf({ port: run.port }, { timeout: 3000 }); } catch { st = null; }
    if (st && (st.files || []).some((f) => f.fileKey === fileKey)) return { svc: { port: run.port, data: run.data, transient: true }, stop: run.stop };
    if (!nudged && Date.now() - t0 >= nudgeAfter) {
      nudged = true;
      const h = await holder(), label = h && h.data ? labelFor(h.data) : null;
      if (label) { const r = await (nudge || restartDashboard)(label); say(`${fileKey} is held by ${label}'s dashboard: ${r.ok ? 'restarted, for the plugin to find this run\'s service too' : `not restarted (${r.why})`}`); }
    }
  }
  await run.stop();
  // (another checkout's service holding it is named: run from that checkout, or reopen the plugin so it finds this one)
  let other = null;
  for (const s of S.running().filter((x) => x.port && !x.test)) { try { if (((await S.statusOf(s, { timeout: 3000 })).files || []).some((f) => f.fileKey === fileKey)) { other = s; break; } } catch { /* not answering */ } }
  throw new Error(`${fileKey} did not reach this checkout's service in ${wait / 1000} s: open it in Figma and run the Desktop Bridge plugin in it${other ? ` (it is held by the service on port ${other.port}, which runs ${other.server}: run this from that checkout, or reopen the plugin)` : ''}`);
}

// a project's label from the folder its dashboard serves (snapshot/projects.cjs layout: its audit folder)
function labelOf(auditDir) {
  try { const P = createRequire(import.meta.url)('../snapshot/projects.cjs'); for (const h of P.homes()) { const w = P.layout(null, h.name); if (w && !w.error && w.audit && samePath(w.audit, auditDir)) return h.name; } } catch { /* no projects */ }
  return null;
}
// a project's dashboard restarted through the front door, refused while it has an audit or a build in progress
// (a restart done answers 302 to the dashboard's page, dashboards.mjs restart; a refusal 409 or 502, met live 2026-12-13)
export async function restartDashboard(label, { port = null } = {}) {
  const FRONT = port || (await import('../figma-audit/dashboards.mjs')).FRONT;
  const http = await import('node:http');
  return new Promise((ok) => {
    const q = http.request({ host: '127.0.0.1', port: FRONT, path: '/_restart', method: 'POST', headers: { Host: `${label}.localhost:${FRONT}`, Origin: `http://${label}.localhost:${FRONT}` }, timeout: 20000 }, (res) => { let t = ''; res.on('data', (c) => { t += c; }); res.on('end', () => ok(res.statusCode < 400 ? { ok: true } : { ok: false, why: (t || String(res.statusCode)).slice(0, 120) })); });
    q.on('timeout', () => { q.destroy(); ok({ ok: false, why: 'the front door did not answer' }); }); q.on('error', (e) => ok({ ok: false, why: e.message }));
    q.end();
  });
}
