/*
 * The point a Figma file was last deliberately released, so a snapshot can be
 * pinned to it:
 *
 *   published — a library: its last publish. A publish stamps updated_at on
 *               every published component and style, and the newest is it.
 *   named     — a design file: its latest named version ("Save to version
 *               history" with a label; autosaves have none).
 *
 * Every keystroke touches a file, so neither reads last_touched_at. Answers
 * { id, label, at, editedSince } or null — editedSince is the newest autosave
 * after the release, null when the file has not moved since. Needs a token
 * with library_content:read and file_versions:read.
 *
 * Lifted from one project's ops/figma/version.js: nothing in it was that
 * project's, and the other project recorded `version: null` for want of it.
 */
const { execSync } = require('child_process');
const { createHash } = require('crypto');
const { limited } = require('../shared/figma-rest.cjs');
const { readRepoConfig } = require('../shared/repo-config.cjs');

/* Every read is bounded: with none, a Figma that took the connection and never
   answered held the snapshot, and every delivery queued behind it, for as long
   as the socket lived. `fetch` is read at call time, so a test stands in for Figma. */
const TIMEOUT = 30000; // the bound, in ms: chosen, no measure recorded
const API = 'https://api.figma.com';
/* A 429 is sent again once, after a Retry-After of 30 s or less, by the shared rule (tools/shared/figma-rest.cjs),
   so a rate limit holds a read, and the deliveries queued behind it, about 31 s at most; anything longer is said at
   once. (Before, a 429 was read as JSON like any answer and said as Figma's `err`, with no wait.) Each send gets its
   own time limit. */
async function get(p, token, timeout = TIMEOUT) {
  const url = p.startsWith(`${API}/`) ? p : API + p;
  const r = await limited(() => globalThis.fetch(url, { headers: { 'X-Figma-Token': token }, signal: AbortSignal.timeout(timeout) })
    .catch((e) => { throw late(e, timeout); }), { tries: 1, longest: 30, what: url.slice(API.length).split('?')[0] });
  // the body is read under the same limit, and running out there is not "not JSON"
  try { return await r.json(); } catch (e) { throw ['TimeoutError', 'AbortError'].includes(e.name) ? late(e, timeout) : new Error('not JSON'); }
}
function late(e, timeout) {
  return new Error(['TimeoutError', 'AbortError'].includes(e.name) ? `Figma did not answer within ${timeout / 1000}s` : e.message);
}

/* A named version can sit behind any number of autosaves: reading the first
   page alone (30 versions) called a file with a named version 31 saves back
   unreleased. Pages are followed until one is found, to a bound. */
const PAGES = 20;
/* The newest version `is` holds of, from the first page read (`versions`) on, or null within the bound. */
async function newestOf(is, versions, token, timeout) {
  for (let page = 1; ; page++) {
    const v = versions.versions.find(is);
    if (v) return v;
    const next = versions.pagination && versions.pagination.next_page;
    // the token goes to Figma only
    if (!next || page >= PAGES || !String(next).startsWith(`${API}/`)) return null;
    versions = await get(String(next), token, timeout);
    if (!versions.versions) throw new Error(versions.err || versions.message || 'no versions');
  }
}
async function released(fileKey, mode, token, { timeout = TIMEOUT, before = null } = {}) {
  let versions = await get(`/v1/files/${fileKey}/versions?page_size=50`, token, timeout);
  // Figma reports an error as `err`, not `message`: a rate limit, before the
  // shared rule took 429s, was read as "no versions" and sent a reader looking
  // for the wrong thing.
  // A 404 is also what Figma answers a token whose account cannot open the file:
  // a project's libraries read "Not found" while they plainly existed (2026-10-30).
  if (versions.status === 404) throw new Error("Not found — a wrong key, or the token's Figma account cannot open the file (bin/set-key figma, or `figmaToken` in snapshot.config.json)");
  if (!versions.versions) throw new Error(versions.err || versions.message || 'no versions');
  // (the newest save before the run that asks began, where it says: a snapshot writes a temporary page, and Figma
  // saves that as a version of its own, which no person made and no publish is owed; report 811703aa)
  const saved = before ? versions.versions.find((x) => x.created_at < before) : versions.versions[0];
  const latest = saved ? saved.created_at : null;
  const editedSince = (at) => (latest && at && latest > at ? latest : null);
  if (mode === 'named') {
    const v = await newestOf((x) => x.label && x.label.trim() !== '', versions, token, timeout);
    return v && { id: v.id, label: v.label, at: v.created_at, editedSince: editedSince(v.created_at) };
  }
  const last = await publishedLists(fileKey, token, { timeout });
  return last && { id: last.at, label: 'published', at: last.at, lists: last.lists, editedSince: editedSince(last.at) };
}

/* What a file has published: { at, lists, id } or null for nothing. `at` is the newest stamp, `lists` a hash of every
   published component's and style's key and stamp, `id` the two together: a publish that only removed something stamps nothing, so the newest
   stamp alone read as the publish before it. */
async function publishedLists(fileKey, token, { timeout = TIMEOUT } = {}) {
  const [c, s] = await Promise.all([get(`/v1/files/${fileKey}/components`, token, timeout), get(`/v1/files/${fileKey}/styles`, token, timeout)]);
  // (a list Figma would not give is a refusal, said as one with Figma's own words: never read as "never published",
  // which is only a file whose lists are both empty)
  for (const [what, x] of [['components', c], ['styles', s]]) if (!x.meta) throw new Error(`Figma refused the file's published ${what}${x.status ? ` (${x.status}: ${String(x.message || x.err || 'no message').slice(0, 160)})` : `: ${String(x.message || x.err || 'an answer with no list').slice(0, 160)}`} — a token short of library_content:read, or one whose account cannot open the file (bin/set-key figma)`);
  // (null: the file lists no published component or style, so it was never published. A publish of variables alone
  // stamps neither list and goes unseen here: Figma's published-variables list, GET /v1/files/:key/variables/published,
  // needs the file_variables:read scope, which the project's token does not carry; developers.figma.com/docs/rest-api/variables-endpoints/)
  const all = [...c.meta.components, ...s.meta.styles], at = all.map((x) => x.updated_at).sort().pop();
  if (!at) return null;
  const lists = createHash('sha256').update(JSON.stringify(all.map((x) => [x.key, x.updated_at]).sort((a, b) => (`${a}` < `${b}` ? -1 : 1)))).digest('hex').slice(0, 16);
  return { at, lists, id: `${at} ${lists}` };
}

/* What a file's version history holds that a publish of variables alone would show in: { newest, named }, the id of its
   newest version and of the newest with a name or a description (null for none), or { why }. Every publish adds a version
   to the file's history, with the description typed at the publish (help.figma.com/hc/en-us/articles/360038006754 and
   360025508373, read 2026-12-24). One published with no description is not told from an autosave: a version in the REST
   answer has an id, a time, a label, a description and a user, and no kind (developers.figma.com/docs/rest-api/version-history-types/). */
async function savesOf(fileKey, token, { timeout = TIMEOUT } = {}) {
  try {
    const first = await get(`/v1/files/${fileKey}/versions?page_size=50`, token, timeout);
    if (!first.versions) return { why: String(first.err || first.message || 'no versions') };
    const named = await newestOf((x) => `${x.label || ''}${x.description || ''}`.trim() !== '', first, token, timeout);
    return { newest: first.versions[0] ? first.versions[0].id : null, named: named && named.id };
  } catch (e) { return { why: String((e && e.message) || e).split('\n')[0] }; }
}
const publishedAndSaves = async (key, token) => { const v = await publishedLists(key, token); return v && { ...v, saves: await savesOf(key, token) }; };

/* Each of `files`' last publish, { [key]: { id, saves } | { why } }, never thrown: `why` is what stopped the read. A file that
   lists nothing published has no known version: a library of variables alone publishes unseen (`publishedLists`), so no two
   reads of it are the same publish. Where a file lists some, a publish of its variables alone shows in `saves` (savesOf).
   `read` is a stand-in in the tests. */
async function publishedOf(files, token, { read = publishedAndSaves } = {}) {
  const one = async (key) => {
    if (!token) return { why: 'no Figma token: bin/set-key figma' };
    try { const v = await read(key, token); return v ? { id: v.id, ...(v.saves && { saves: v.saves }) } : { why: 'Figma lists no published component or style in it, and a publish of variables alone would not show' }; } catch (e) { return { why: String((e && e.message) || e).split('\n')[0] }; }
  };
  return Object.fromEntries(await Promise.all(files.map(async (key) => [key, await one(key)])));
}

/**
 * A project's Figma token: FIGMA_TOKEN, else the command its
 * snapshot.config.json names as `figmaToken` (run in the repo; a project
 * keeps its secret wherever its stack keeps secrets; read here where `config`
 * names none, so no caller has to load it; one that fails is said), else the machine's one
 * token file (FIGMA_TOKEN_FILE, default ~/.config/figma/token), else none.
 * The file is the default every project reaches without a step of its own:
 * one of two registered projects had no command, so its snapshot was never
 * held to the published library (2026-10-03). The token is a person's, not a
 * project's; one file per machine is where it belongs.
 */
const TOKEN_FILE = () => process.env.FIGMA_TOKEN_FILE || require('node:path').join(require('node:os').homedir(), '.config/figma/token');
// (one that no header can carry, a line break kept in it, is none: fetch would repeat it whole in its error)
const sendable = (t, what = 'Figma token') => { if (!t || /^[\x21-\x7e]+$/.test(t)) return t || null; console.error(`the ${what} holds a line break, a space or a character no header takes: set it again with bin/set-key`); return null; };
// (each once a process: a run asks for the token many times. Never the command's own words, which may hold the secret)
const toldOf = new Set(), tell = (line) => { if (!toldOf.has(line)) { toldOf.add(line); console.error(line); } };
function tokenFor(repo, config) {
  if (process.env.FIGMA_TOKEN) return sendable(process.env.FIGMA_TOKEN.trim());
  let command = repo && config && config.figmaToken;
  if (repo && !command) {
    const r = readRepoConfig(repo);
    if (r.error && !r.missing) tell(`whether the project names a figmaToken command is not known (${r.error}): this machine's own Figma token is used, where it has one`);
    command = r.config && r.config.figmaToken;
  }
  if (command) {
    let why = 'answered nothing';
    try { const t = execSync(command, { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); if (t) return sendable(t); } catch (e) { why = `failed (${e.status == null ? e.signal || e.code || 'not started' : `exit ${e.status}`})`; }
    tell(`the project's figmaToken command (${repo}/snapshot.config.json) ${why}: this machine's own Figma token is used, where it has one`);
  }
  try { return sendable(require('node:fs').readFileSync(TOKEN_FILE(), 'utf8').trim()); } catch { return null; }
}

/** Whether one of the file's 50 newest versions is labelled `label`, in Figma's own history. */
async function labelled(fileKey, label, token, { timeout = TIMEOUT } = {}) {
  const v = await get(`/v1/files/${fileKey}/versions?page_size=50`, token, timeout);
  if (!v.versions) throw new Error(v.err || v.message || 'no versions');
  return v.versions.some((x) => (x.label || '').trim() === label);
}

/**
 * When the file was last saved in Figma: its newest version, autosaves
 * included (Figma autosaves an edited file within minutes). The audit
 * dashboard compares it with the file's last snapshot, so a file edited since
 * is marked "snapshot again". Null for a file with no versions.
 */
async function lastEdit(fileKey, token, { timeout = TIMEOUT } = {}) {
  const v = await newest(fileKey, token, { timeout });
  return v ? v.at : null;
}

/**
 * The file's newest version, { id, at }, or null for a file with none. Asked
 * when a snapshot arrives, it is the version the snapshot is at or after: the
 * router records it, so a reader of Figma's REST API (oracle-figma) reads the
 * file at that version. No version is saved for it: a saved one adds an entry
 * to the history of the project's own file.
 */
async function newest(fileKey, token, { timeout = TIMEOUT } = {}) {
  const v = await get(`/v1/files/${fileKey}/versions?page_size=1`, token, timeout);
  if (v.status === 404) throw new Error("Not found — a wrong key, or the token's Figma account cannot open the file");
  if (!v.versions) throw new Error(v.err || v.message || 'no versions');
  return v.versions[0] ? { id: v.versions[0].id, at: v.versions[0].created_at } : null;
}

/**
 * Where Figma's REST API places a component key (a set's or a component's): its set asked first, then the component
 * where no set has the key (GET /v1/component_sets/:key, /v1/components/:key; each answer's meta.file_key names the
 * library file that publishes it, developers.figma.com/docs/rest-api/component-endpoints/). Answers
 *   { status: 200, file, name }  found: the file it is published from, its name (a variant by its set's);
 *   { status: 403 }              "no permission to view": published in a library this token's account cannot open;
 *   { status: 404 }              neither kind has it: no published component has the key (local to the file it sits
 *                                in, unpublished, or deleted);
 *   { refused }                  the token itself refused (a bad one, or one short of a scope), in Figma's words;
 *   null                         no answer to read (a network failure, a timeout, any other status).
 * A 429 that outlasts the shared rule's tries is thrown, never passed over at full speed. The one ask of a key:
 * mcp.mjs settleUnseen names an import the app left unanswered by it, deliver.cjs says why a placed component is
 * in no library the project reads by it. Probed 2026-12-15: a placed set in an organisation's library answered
 * 403 "You don't have permission to view this component set", a copy's own unpublished set 404 for both kinds.
 */
async function componentOrigin(key, token, { send = globalThis.fetch, sleep } = {}) {
  const ask = async (kind) => {
    const r = await limited(() => send(`${API}/v1/${kind}/${key}`, { headers: { 'X-Figma-Token': token }, signal: AbortSignal.timeout(TIMEOUT) }), { what: `${kind} ${key}`, ...(sleep && { sleep }) });
    return { status: r.status, body: await r.json().catch(() => null) };
  };
  const tried = (p) => p.catch((e) => { if (e && e.status === 429) throw e; return null; });
  let r = await tried(ask('component_sets'));
  if (r && r.status === 404) r = await tried(ask('components'));
  if (!r) return null;
  const said = String((r.body && (r.body.message || r.body.err)) || '');
  if (r.status === 404) return { status: 404 };
  // (a 403 is the library's only as Figma says it of a key this account may not view: one for a token short of a
  // scope, or a bad token, says otherwise, and is the token's)
  if (r.status === 403 && /permission to view/i.test(said)) return { status: 403 };
  if (r.status === 401 || r.status === 403) return { refused: `Figma's REST API refused the token (${r.status}: ${(said || 'no message').slice(0, 160)})` };
  if (r.status === 200 && r.body && r.body.meta) { const m = r.body.meta, f = m.containing_frame || {}; return { status: 200, file: m.file_key || null, name: (f.containingComponentSet && f.containingComponentSet.name) || m.name || null }; }
  return null;
}

module.exports = { released, publishedLists, publishedOf, tokenFor, sendable, lastEdit, newest, labelled, componentOrigin };

/* `node version.cjs <fileKey> published|named` — for a check that wants the
   live answer (FIGMA_TOKEN in the environment). */
if (require.main === module) {
  const [key, mode] = process.argv.slice(2);
  const token = process.env.FIGMA_TOKEN && tokenFor();
  if (!key || !['published', 'named'].includes(mode) || !token) { console.error('usage: FIGMA_TOKEN=… version.cjs <fileKey> published|named'); process.exit(2); }
  released(key, mode, token).then((v) => console.log(JSON.stringify(v)), (e) => { console.error(`figma: ${e.message}`); process.exit(1); });
}
