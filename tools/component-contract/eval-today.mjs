/* What each reading is read from today, and so which are stale: the inputs' hashes, --standing and the reader's code.
   Reached through eval.mjs only. */
import fs from 'node:fs';
import path from 'node:path';
import { setTimeout as nap } from 'node:timers/promises';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { contracts } from './official.mjs';
import { drawSettings, drawingKey, drawRoute, unpackWalked } from './to-figma.mjs';
import { nodesStand } from './rest-read.mjs';
import { libraryOf } from '../parity/project.mjs';
import { withProjectIcons, ownIconFiles } from './to-markup.mjs';
import { contractLibrary } from './layers.mjs';
import { foldedLibrary } from './fold-states.mjs';
import { chromeUnread, installedChrome } from '../shared/cdp.mjs';
import { importClosure } from '../shared/import-closure.mjs';
import { closureOf, closuresOf, sha as hash } from './edge-store.mjs';
import { facesOf } from './faces.mjs';
import { autoLinedLibrary } from './line-box.mjs';
import { byCodePoint } from '../shared/output.mjs';
import { readerCode as fromCodeReader, cacheStatsOf } from './from-code.mjs';
import { readTaken, noteTimes, readingKeysNow, withReadings } from './eval-causes.mjs';
import { ROUTE_SAID, routeMoved, walkVersion, libraryBehind, figmaStale, measure, isStrict, isSameApartFromGaps, isSame, isSameApartFromForeign, isSameApartFromLibrary, rowKinds } from './eval-compare.mjs';
import { ledgerSets, librarySets } from './eval-report.mjs';
const req = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));

/* What each Figma reading is drawn from, per component: its stored figma.json (the geometry rows' side, and the
   arrangement to-figma draws to), the whole stored snapshot (`store`), the snapshot walk's VERSION (the reading's reader) and the drawing's code (to-figma.mjs
   and geometry.mjs, with what they import), and what a drawing of it would be today (`drawing`, to-figma's drawingKey:
   its contract, the drawing's own code, what the store gives it, the draw settings). A reading that kept its walked
   drawing is stale only by `drawing` and `walk` (drawingMoved), the rest being measured again at report time; one that
   did not, by all of them (drawnMoved). { folder: { spec, store, walk, code, settings, drawing | drawingUnchecked } },
   each a hash or the version. */
/* The Figma leg's inputs as a report reads them today: each reading's drawing keyed into the file it was drawn into, as
   taken.json says. Every measure of the leg reads them so: the draw's own ledger line, keyed without the file, read every
   reading stale (0 of 30 the same, 30 stale, on every draw of 2026-12-01, the report after it 23). */
export const figmaToday = (where, label, only = []) => { const into = readTaken(where.projectDir).figma || {}; return figmaInputs(where, only, drawSettings(libraryOf(label)), undefined, { into: (f) => (into[f] || {}).into || null }); };
export function figmaInputs(where, only = [], settings = drawSettings(), deriveOf = req('../snapshot/projects.cjs').deriveOptionsFor(where.paths.components), { into = null } = {}) {
  const sha = (x) => createHash('sha1').update(x).digest('hex');
  const tools = path.join(HERE, '..'), h = createHash('sha1');
  for (const f of importClosure([path.join(HERE, 'to-figma.mjs'), path.join(HERE, 'geometry.mjs')])) h.update(path.relative(tools, f)).update('\0').update(fs.readFileSync(f)).update('\0');
  const code = h.digest('hex');
  const walk = walkVersion() || 'none';
  const spec = (folder) => { try { return sha(fs.readFileSync(path.join(where.paths.components, folder, 'figma.json'))); } catch { return 'none'; } };
  const listed = contracts(where), folders = listed.map(({ folder }) => folder);
  // (and the whole store the drawing and its geometry read: the tokens (knownOf, styles, variables), the index, and every
  // component's figma.json (knownOf's fields, the keys a placed instance is drawn from); no fingerprint of its own)
  const s = createHash('sha1'), add = (name, f) => { s.update(name).update('\0'); try { s.update(fs.readFileSync(f)); } catch { s.update('none'); } s.update('\0'); };
  add('tokens', where.paths.tokens || ''); add('index', where.paths.index || '');
  let all = []; try { all = fs.readdirSync(where.paths.components).sort(); } catch { /* no store */ }
  for (const f of all) add(f, path.join(where.paths.components, f, 'figma.json'));
  const store = s.digest('hex');
  // (and the project's settings the drawing takes, to-figma's drawSettings, with the state axis and pointer states its
  // read-back is derived under, its own library's (deriveOptionsFor, as to-figma --verify derives it); its mode axes
  // come from the tokens, in the store's hash; and the names the token build writes per collection, which decide what a
  // placed instance's binding from another collection keeps: a build that changes them moves the read-back)
  const set = (f) => { const o = deriveOf(f) || {}; return sha(JSON.stringify([settings, req('../snapshot/projects.cjs').stateAxisIn({ stateAxis: o.stateAxis, stateAxes: (o.settings || {}).stateAxes }, (listed.find((x) => x.folder === f) || { contract: {} }).contract.component), o.pointerStates ?? null, ...(o.prefixedTokens ? [o.prefixedTokens] : [])])); };
  // (and the route it is drawn by, drawRoute: one drawn on another is stale, routeMoved)
  const route = drawRoute();
  // (and what a drawing would be today, to-figma's drawingKey: all a reading that kept its walked drawing is stale by,
  // with the walk; into the file `into` names, a folder's own where a function. One that cannot be computed is said)
  const mains = req('./derive.cjs').byComponentName(listed.map(({ contract }) => contract));
  let tokenFile = null, index = {}, unread = null;
  try { tokenFile = JSON.parse(fs.readFileSync(where.paths.tokens, 'utf8')); } catch (e) { unread = `no stored tokens to draw from (${String(e.message).split('\n')[0]})`; }
  try { index = JSON.parse(fs.readFileSync(where.paths.index, 'utf8')).components || {}; } catch { /* no index */ }
  // (the store's specs, read once for every component's placed keys, and the library's derive settings)
  let specs = null; const specsOf = () => (specs ||= req('../snapshot/store.cjs').readSpecs(where.paths.components, { compact: true }));
  const deriveOptions = req('../snapshot/projects.cjs').deriveOptionsFor(where.paths.components);
  const drawing = (f) => { if (unread) return { drawingUnchecked: unread }; try { return { drawing: drawingKey(listed.find((x) => x.folder === f).contract, where, { settings, into: typeof into === 'function' ? into(f) : into, folder: f, mains, tokenFile, index, specsOf, deriveOptions, cloud: route === 'cloud' }) }; } catch (e) { return { drawingUnchecked: String(e.message).split('\n')[0] }; } };
  // (and every contract, `contracts`: a drawing places the others' (mains), so under a push one moved is the project's own)
  const all_ = sha(JSON.stringify(listed.map(({ folder, contract }) => [folder, contract])));
  return Object.fromEntries(folders.filter((f) => !only.length || only.includes(f)).map((f) => [f, { spec: spec(f), store, walk, code, settings: set(f), contracts: all_, route, ...drawing(f) }]));
}

/* The published version of each library file a drawing takes from, read once per run (version.cjs publishedOf): the
   settings' own, each file the store is read from (the tokens' `_meta.sources`), and each other file Figma places a
   component's key in (`_meta.unreadKeys`). The project's, not one component's: a contract names no file for what it
   places. A library named by no key there (a component stored as `remote`, a key Figma refuses) has none to ask. */
export async function publishedNow(where, label, { settings = drawSettings(libraryOf(label)), token = req('../snapshot/version.cjs').tokenFor(where.repo, {}), read } = {}) {
  let meta = {}; try { meta = JSON.parse(fs.readFileSync(where.paths.tokens, 'utf8'))._meta || {}; } catch { /* no stored tokens: the settings' library alone */ }
  const files = [settings.libKey, ...Object.keys(meta.sources || {}), ...Object.values(meta.unreadKeys || {}).map((o) => o && o.file)].filter(Boolean);
  return req('../snapshot/version.cjs').publishedOf([...new Set(files)], token, { ...(read && { read }) });
}
/* Why a drawing recorded at the publishes `was` ({ file: id }) may differ from one made at `now` (publishedNow's answer),
   or null where every library is at the same one. A version either side does not hold is unknown, never the same. Asked
   only of a drawing about to be kept (eval-draw.mjs): not in figmaInputs, so no stored reading is stale by it.
   `saves`: what each file's history held when it was drawn (version.cjs savesOf); a version named or described since may be
   a publish of variables alone. Not asked of `into`, the file drawn into: each run saves versions there. */
export function publishedMoved(was, now, { saves = null, into = null } = {}) {
  if (!now) return 'the libraries\' published versions were not read in this run';
  if (!Object.keys(now).length) return 'the project names no library file to read a published version of';
  for (const [f, v] of Object.entries(now)) {
    if (!v.id) return `the published version of library file ${f} is unknown (${v.why})`;
    if (!(was || {})[f]) return `no published version of library file ${f} was recorded when it was drawn`;
    if (was[f] !== v.id && v.id.startsWith(`${was[f]} `)) return `library file ${f} was recorded by its publish date alone when it was drawn, which a removal does not move`;
    if (was[f] !== v.id) return `library file ${f} was published since (${was[f]}, now ${v.id})`;
    const seen = (saves || {})[f];
    if (f !== into && seen && v.saves && !v.saves.why && v.saves.named !== seen.named) return `library file ${f} has another version named or described since, which a publish of variables alone adds`;
  }
  return null;
}
/* What is not known of the publishes a kept drawing (`saves`, its record) is held to, a line a file, or none: only where
   something may have been missed. */
export const unseenSince = (saves, now, into = null) => Object.entries(now || {}).filter(([f, v]) => v.id && f !== into).flatMap(([f, v]) => {
  const seen = (saves || {})[f], why = !v.saves ? 'its version history was not read' : v.saves.why ? `its version history could not be read: ${v.saves.why}` : !seen ? 'its version history was not recorded when this was drawn' : v.saves.newest !== seen.newest ? 'it was saved since with no name or description, as an autosave is and as such a publish may be' : null;
  return why ? [`a publish of variables alone in library file ${f} would not be seen: ${why}`] : [];
});

/* The set a stored reading was walked from, in the file it was drawn into: { id, variants } (their ids; a boolean's
   flipped tree carries its variant's), or null where it kept no walk. */
export const drawnSetOf = (back) => { try { const w = unpackWalked(back.walked); return w.id ? { id: w.id, variants: [...new Set(w.variants.map((v) => v.id))] } : null; } catch { return null; } };
const setsOf = (where, folders) => folders.map((f) => { try { return drawnSetOf(JSON.parse(fs.readFileSync(path.join(where.projectDir, 'round-trip', `${f}.roundtrip.json`), 'utf8'))); } catch { return null; } }).filter(Boolean);
const tokenOf = (where) => req('../snapshot/version.cjs').tokenFor(where.repo, {});
/* Whether the drawings recorded in the file `into` are still there, read once per run (nodesStand's answer) for the
   components asked for (all where `only` is empty): what draw() keeps by. No recorded drawing, no request. */
export async function scratchNow(where, into, only = [], { token = tokenOf(where), read = nodesStand } = {}) {
  const taken = readTaken(where.projectDir).figma || {};
  const sets = setsOf(where, Object.keys(taken).filter((f) => taken[f].into === into && (!only.length || only.includes(f))));
  return sets.length ? read({ fileKey: into, token, sets }) : { stands: {}, version: null };
}
/* The file's version once its saved copy holds every set this run drew (`folders`), noted for the next run to compare
   (the machine's times file: a version moves at every run, so the project's folder never holds it). → why it was not
   noted, or null. The copy trails a drawing by seconds; the wait is readOverRest's, for the same copy. */
export async function noteScratch(where, into, folders, { token = tokenOf(where), read = nodesStand, within = 90000, every = 6000, sleep = nap } = {}) {
  const sets = setsOf(where, folders);
  if (!sets.length) return null;
  for (const end = Date.now() + within; ; await sleep(every)) {
    const r = await read({ fileKey: into, token, sets });
    if (r.why) return r.why;
    if (!r.version) return 'Figma\'s answer names no version';
    if (Object.values(r.stands).every((v) => v === true)) { noteTimes(where.projectDir, 'files', into, { version: r.version }); return null; }
    if (Date.now() >= end) return `Figma's saved copy did not hold every drawing after ${Math.round(within / 1000)} s`;
  }
}

/* The reader's own code: every file a self reading runs through (from-code.mjs and what it imports), but to-markup's and
   to-code's, whose output selfInputs hashes instead (each component's markup, sheet, mapping, parts and props, and what every
   page shares: the base sheet, the DOM helper, the pointer states), so a change to either moves only the components
   whose markup or sheet it changes, and a change to a tool the reading never runs (the editor, a test) moves none. */
export const readerCode = () => fromCodeReader(['to-markup.mjs', 'to-code.mjs']);

/* What a reading takes of one component's drawing. */
export const drawingInputs = ({ markup, sheet, mapping, parts }) => [markup, sheet, JSON.stringify(mapping), JSON.stringify(parts)];

/* What each component's self reading is read from, as one hash per component: it and every component it places,
   transitively (each one's contract, spec, markup, sheet, parity mapping, parts' selectors and props as stories give
   them), the base sheet,
   the tokens and their values, the project's parity settings, and the reader's own code. Two readings from the same
   inputs are the same reading (--twice holds the leg to that), so --changed reads only the components whose hash moved. */
export const selfInputs = async (label, where, only = []) => (await selfKeys(label, where, only)).inputs;
/* selfInputs, and beside it each component's `own` key: the same closure over the project's own inputs alone (its
   contracts, specs, tokens, faces, stylesheet tokens, parity settings, the Chrome major and the system), none of the
   toolkit's (the reader's code, the house settings, the markup and sheets the toolkit generates). A push judges a
   reading by it (measure's `pinned`): the toolkit moving since leaves it as it was, the project's own change moves it. */
export async function selfKeys(label, where, only = []) {
  const { loadParity } = await import('../parity/project.mjs');
  const project = await loadParity(label, { self: true });
  const { propsOf, DOM } = await import('./to-markup.mjs');
  const { BASE, pseudoClasses, entryOf } = await import('./to-code.mjs');
  const { drawnAll } = await import('./site.mjs');
  const store = req('../snapshot/store.cjs');
  // (with the project's own icons, as the self leg draws them: from-code selfSource)
  // (each text at Auto line height at the px its served face draws it at, as from-code's self source draws it: line-box.mjs)
  const library = autoLinedLibrary(withProjectIcons(foldedLibrary(contractLibrary(contracts(where).map(({ folder, contract }) => [folder, contract]))), where, { framework: 'web-components' }), facesOf(where));
  const byFolder = Object.fromEntries(Object.values(library).map((c) => [c.folder, c]));
  // (only a file that is not there is empty: any other failed read would move the key unsaid, report c3b2290a)
  const read = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return ''; throw new Error(`${f} could not be read: ${e.message}`); } };
  const own = {}, mine = {}, mains = req('./derive.cjs').byComponentName(Object.values(library)), settingsOf = req('../snapshot/projects.cjs').librarySettingsFor(project.paths.components), libraries = req('../snapshot/projects.cjs').storeLibraries(project.paths.components);
  // only what the components asked for place, transitively: the page a reading opens serves those sheets alone (site.mjs), and
  // drawing the rest cost a one-component read of a large library its whole time (report 0db2680f)
  const need = only.length ? closureOf(library, only) : new Set(Object.keys(byFolder));
  const drawn = drawnAll(library, { settingsOf, only: need });
  for (const c of Object.values(library).filter((x) => need.has(x.folder))) {
    // (null where the store holds none; one that cannot be read throws, naming its file)
    const spec = JSON.stringify(store.readSpec(project.paths.components, c.folder, { compact: true }));
    own[c.folder] = hash([JSON.stringify(c), spec, ...drawingInputs(drawn[c.folder]), JSON.stringify(propsOf(c, library, undefined, settingsOf(c.folder))), JSON.stringify(entryOf(c) || null)]);
    // (with its library's settings and which library holds it: a context document's per-library settings are the project's)
    // (and the project's own icon files it draws in place, ownIconFiles: the project's, as its contract is)
    mine[c.folder] = hash([JSON.stringify(c), spec, JSON.stringify(settingsOf(c.folder)), String(libraries ? libraries.fileOf(c.folder) : ''), ...ownIconFiles(c, library).map(({ file, svg }) => `${file}\0${svg}`)]);
  }
  // what every reading shares: the reader's code and the house settings it reads (standards/audit-settings.json: the
  // pointer states, the pseudo-classes), the base sheet, the tokens and the project's settings, every
  // contract (a token field offers the groups the whole library's contracts use, from-code offerFor), the
  // project's faces (each served by its content's hash, so their rules say their bytes), and the Chrome major and
  // system the page is measured in
  const chrome = installedChrome();
  if (chrome == null) throw chromeUnread();
  const fonts = facesOf(where).css, env = JSON.stringify((await import('../parity/session.mjs')).envOf(project));
  const project_ = [fonts, env, where.paths.styles ? read(path.join(where.paths.styles, '_tokens.scss')) : '', JSON.stringify(project.parity), JSON.stringify(tokensRead(project.snapshot, namesIn(Object.values(library)))), JSON.stringify(project.lib || null), JSON.stringify(Object.values(library)), chrome, `${process.platform} ${(await import('node:os')).release()}`];
  const shared = hash([readerCode(), read(path.join(HERE, '..', '..', 'standards', 'audit-settings.json')), read(path.join(HERE, '..', '..', 'standards', 'naming-preferences.json')), BASE, DOM, JSON.stringify(pseudoClasses()), ...project_]);
  return { inputs: closureHashes(library, own, shared, only), own: closureHashes(library, mine, hash(project_), only) };
}

/* What a reading takes of the stored tokens file (paths.tokens), for its key: the file less what only says when and
   from which release it was taken (`_meta`'s dates, release ids, hash, pages and component list, each source's the same),
   and each icon's entries kept only for an icon the library's contracts name (`named`, namesIn; with none given, all): a snapshot that adds
   an icon no component places, or that only moves its dates, moves no reading (2026-12-03: one adding two icons staled
   every self and second reading). The order of the tokens is kept: a reader takes the first that holds a value. Tested
   by test-eval.mjs. */
const SNAPSHOT_WHEN = ['snapshotAt', 'fileId', 'version', 'hash', 'pages', 'components', 'collectionCounts'], SOURCE_WHEN = ['at', 'seq', 'version', 'atOrAfter', 'pages'];
const ICON_LISTS = ['icons', 'unboundIcons'], ICON_MAPS = ['iconSizes', 'iconColours', 'iconVariables', 'iconGroups', 'iconDescriptions'];
export function tokensRead(snapshot, named) {
  if (!snapshot || typeof snapshot !== 'object' || !snapshot._meta) return snapshot ?? null;
  const placed = (x) => !named || named.has(String(typeof x === 'string' ? x : (x && x.name) || '').toLowerCase());
  const icons = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, ICON_LISTS.includes(k) && Array.isArray(v) ? v.filter(placed)
    : ICON_MAPS.includes(k) && v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([i]) => placed(i))) : v]));
  const less = (o, keys) => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)));
  const m = icons(less(snapshot._meta, SNAPSHOT_WHEN));
  if (m.sources && typeof m.sources === 'object') m.sources = Object.fromEntries(Object.entries(m.sources).map(([k, s]) => [k, !s || typeof s !== 'object' ? s : { ...less(s, SOURCE_WHEN), ...(s.owns && typeof s.owns === 'object' && { owns: icons(s.owns) }) }]));
  return { ...snapshot, _meta: m };
}
/* Every name the contracts could place an icon by, lower case: each word (letters, digits and hyphens) of every string
   they hold, and each whole segment between its slashes (an instance's `Icon/arrow-left / Size=16`, a swap's value
   `arrow-left`, an icon named `Arrow Left`), but their prose (`description`)
   and a layer's constraints (`scale` is a constraint, and an icon), which place none. */
export function namesIn(contracts) {
  const out = new Set();
  const walk = (v) => {
    // (each word, and each whole segment between slashes: an icon named `chevron_down` or `Arrow Left` is kept by it)
    if (typeof v === 'string') { const t = v.toLowerCase(); for (const w of [...t.split(/[^a-z0-9-]+/), ...t.split('/').map((x) => x.trim())]) if (w) out.add(w); return; }
    if (Array.isArray(v)) { v.forEach(walk); return; }
    if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (k === 'description' || k === 'constraints') continue; walk(k); walk(x); }
  };
  walk(contracts);
  return out;
}

/* A second reading's inputs: the first's, and the first reading it goes round from. */
export const secondKey = (inputs, first) => createHash('sha1').update(`${inputs}\0${first || ''}`).digest('hex');

/* What a reading is read from today, for measure: the installed Chrome's major, read on its own so the browser leg is
   checked by it even where the self leg's inputs cannot be computed (said, then left out). */
/* `f` run with the generators' `guess:` lines left unsaid (projects.cjs saidOnce, to console.warn): hashing what a
   reading is drawn from draws every component, and its guesses are the reading's to say, not the report's. */
export const quietGuesses = async (f) => { const warn = console.warn; console.warn = (...a) => { if (!/^guess: /.test(String(a[0]))) warn(...a); }; try { return await f(); } finally { console.warn = warn; } };
/* `figma` false leaves the Figma leg's inputs out (figmaNow, every component's drawing hashed): a run that judges only
   the legs read from code (staleToday on self and second) never reads them, and they were half its time (2026-12-17). */
export const todayOf = (label, where, only = [], log = console.log, { figma = true } = {}) => quietGuesses(() => todayOfAll(label, where, only, log, figma));
/* todayOf with the build a compared library's code is read from, pinned on disk (a reading of another is stale). */
export async function todayBuilt(label, where, only = [], log = console.log) {
  const today = await todayOf(label, where, only, log);
  const host = ((libraryOf(label).lib || {}).code || {}).parity?.host;
  if (host && host.dir) { const { tag, index } = (await import('../parity/project.mjs')).pinnedBuild(host, where.doc); today.built = { tag, index }; }
  return today;
}
/* What a Figma reading is held to today (figmaStale's `now`): whether the library is walked behind today's plugin
   (libraryBehind, libraryBehindAt) and each component's drawing inputs (figmaToday), or why those could not be checked
   (`figmaUnchecked`). */
export function figmaNow(where, label, only = [], log = console.log) {
  const today = {};
  try { const tokens = JSON.parse(fs.readFileSync(where.paths.tokens, 'utf8')); today.libraryBehind = libraryBehind(tokens, walkVersion()); today.libraryBehindAt = (plugin) => libraryBehind(tokens, plugin); } catch { /* no stored tokens: the Figma leg says so itself */ }
  // (each reading's drawing keyed into the file it was drawn into, as taken.json says)
  try { today.figma = figmaToday(where, label, only); } catch (e) { today.figmaUnchecked = String(e.message).split('\n')[0]; log(`warning: the Figma leg's inputs not checked (${today.figmaUnchecked}): a reading drawn from other ones is not said stale`); }
  return today;
}
/* The readings drawn on another route than today's, by that route: { cloud: [folder] }. Today's is the setting's
   (drawRoute), while a draw may have fallen back to the cloud by itself (chooseRoute). A push holds each to its own
   (onOwnRoute, eval.mjs --check --pinned), or such a library could not be pushed until all was drawn again (report
   8425823b); a report, a check by hand and an accept keep today's, and an accept's refusal says the way to keep that
   route (keepRoute). Pure. */
// (the route no reading of it has moved from: routeMoved owns what one recorded without a route was drawn by)
const drawnBy = (taken, f) => Object.keys(ROUTE_SAID).find((route) => !routeMoved((taken[f] || {}).drawnFrom, { route }));
export function otherRoutes(figma, taken = {}) {
  const by = {};
  for (const [f, x] of Object.entries(figma || {})) if (taken[f] && x.route && drawnBy(taken, f) !== x.route) (by[drawnBy(taken, f)] ||= []).push(f);
  return by;
}
export const onOwnRoute = (figma, taken = {}) => figma && Object.fromEntries(Object.entries(figma).map(([f, x]) => [f, { ...x, route: taken[f] ? drawnBy(taken, f) : x.route }]));
export const keepRoute = (by, stale = []) => Object.entries(by).filter(([, fs_]) => fs_.some((f) => stale.includes(f))).map(([route]) => `; or run it with TOOLKIT_DRAW_ROUTE=${route}, the route some were drawn on`).join('');
/* Each ledger set's Figma readings stale today, as a report or --check calls them (figmaStale over figmaNow): the sets
   the library's own files make (ledgerSets over every component), each { set, names, stale: { folder: why } }, and
   `unchecked` (why today's inputs could not be computed, every set then unjudged) or null. A component never drawn back
   is not counted here: the ledger line says what it measured. What status.mjs --meets reads (eval.mjs --figma-stale). */
export async function figmaStaleToday(where, label) {
  const all = contracts(where), folders = all.map(({ folder }) => folder);
  const sets = ledgerSets(folders, librarySets(where.projectDir, folders));
  const now = await quietGuesses(async () => figmaNow(where, label, folders, () => {}));
  if (now.figmaUnchecked) return { sets: sets.map(({ set, names }) => ({ set, names, stale: {} })), unchecked: now.figmaUnchecked };
  const taken = readTaken(where.projectDir).figma || {}, byFolder = new Map(all.map(({ folder, contract }) => [folder, contract]));
  const read = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
  return { unchecked: null, sets: sets.map(({ set, names }) => {
    const stale = {};
    for (const folder of names) {
      const back = read(path.join(where.projectDir, 'round-trip', `${folder}.roundtrip.json`));
      if (!back || back.unmeasured) continue;
      const why = figmaStale(taken[folder], folder, byFolder.get(folder), back, now);
      if (why) stale[folder] = why;
    }
    return { set, names, stale };
  }) };
}
/* Each ledger set's readings of `legs` (figma, self, second) as today's inputs judge them: what status.mjs --meets holds a
   stage's sets to (eval.mjs --stale-today). The Figma leg by figmaStaleToday; the self and second legs by measure over
   today's inputs (todayOf, less the Figma leg's, which figmaStaleToday reads), with `older` so a reading by other reader
   code is counted stale with why, never left out of the count: the rule a report reads them by, one owner. Per set { set, names, stale, unread, unrepeated }: `stale` and
   `unread` (a component of the set with no reading on the leg, why) keyed `<leg> <folder>`, as a ledger line's `of`
   counts only what was read, so a set read in part never reads as whole; `unrepeated` the set's self readings that are
   not the one eval.mjs --self --twice marked read the same both times (taken.json `repeated`, its readingKey); `readings`
   each reading's own key, `<leg> <folder>`, which --meets holds a round line's `read` to.
   `unchecked` a line of why today's inputs could not be computed, each leg named, or null. */
export async function staleToday(where, label, legs, { today = (names) => todayOf(label, where, names, () => {}, { figma: false }), figma = () => figmaStaleToday(where, label) } = {}) {
  const folders = contracts(where).map(({ folder }) => folder);
  const out = ledgerSets(folders, librarySets(where.projectDir, folders)).map(({ set, names }) => ({ set, names, stale: {}, unread: {}, unrepeated: [], readings: {} }));
  const of = (set) => out.find((s) => s.set === set), unchecked = [];
  if (legs.includes('figma')) {
    const f = await figma();
    if (f.unchecked) unchecked.push(`figma: ${f.unchecked}`);
    for (const s of f.sets) for (const [c, why] of Object.entries(s.stale)) if (of(s.set)) of(s.set).stale[`figma ${c}`] = why;
  }
  const code = legs.filter((l) => l === 'self' || l === 'second');
  // (only the sets' components, and what they place, keyed and measured: a component no set names is reported by none,
  // and keying and measuring every one was most of the run, 2026-12-18; no set naming one, nothing is, as an empty
  // `only` reads as every component to todayOf and measure)
  const named = [...new Set(out.flatMap((s) => s.names))];
  if (code.length && named.length) {
    const now = await today(named);
    if (now.selfUnchecked) unchecked.push(`${code.join(', ')}: ${now.selfUnchecked}`);
    const before = readingKeysNow(where.projectDir), m = withReadings(where.projectDir, measure(where, named, now, { legs: code, older: true }), before), taken = readTaken(where.projectDir).self || {};
    for (const s of out) for (const c of s.names) {
      for (const leg of code) { const x = m.legs[leg][c]; if (!x) continue; if (!x.rows) s.unread[`${leg} ${c}`] = x.skipped || 'not read'; else { s.readings[`${leg} ${c}`] = x.reading || null; if (x.stale) s.stale[`${leg} ${c}`] = x.stale; } }
      const own = m.legs.self && m.legs.self[c];
      if (code.includes('self') && own && own.rows && (!(taken[c] || {}).repeated || taken[c].repeated !== own.reading)) s.unrepeated.push(c);
    }
  }
  return { unchecked: unchecked.length ? unchecked.join('; ') : null, sets: out };
}
/* The flags --standing takes beside it, what bin/train ready asks main's eval.mjs for before it asks main's side
   (a capability read from the module, never its source text). */
export const STANDING_FLAGS = ['--reader-only'];
/* Each component of the library on the self and second legs as it stands today (eval.mjs --standing, what bin/train
   ready judges a front by): per leg, per component read, { rows (its rows and rows left to code), rowKeys (where each is, `at`, sorted, one per row), assisted (the rules it
   guessed from the design, rule:at, sorted), unsaid (what the generated code left unwritten, at:kind, sorted), predicted
   (combinations predicted, not read: a count, 'unknown' or 0), cut, notCompared (sorted), tiers (the tiers it holds,
   staleness aside: strict, gaps, same, foreign, library), stale (why, or null), offSet (true for one in no ledger set of a
   library that has them: no measure keeps it current), nothingCompared (true for one that compared no combination, so
   its 0 rows say nothing) }; a component of a ledger set not read,
   { unread: why }. Beside the legs, `given`, what the project hands both sides and no toolkit code writes: { tokens
   (its snapshot's tokens, less when they were taken), specs: { folder: its figma.json }, places: { folder: itself and what it places,
   transitively } }, hashed: never the reading's own inputs key, which holds the reader's code and the contracts, so it
   differs on every front that changes either. Every component read, not only the ledger sets', so a
   library with no panel is judged whole. The readings measured as staleToday measures them (todayOf, then measure with
   `older`), so a reading by other reader code is stale with why, never read again here. Read only. */
export async function standing(where, label, legs = ['self', 'second'], { today = (names) => todayOf(label, where, names, () => {}, { figma: false }), readerOnly = false } = {}) {
  const folders = contracts(where).map(({ folder }) => folder);
  const named = new Set(ledgerSets(folders, librarySets(where.projectDir, folders)).flatMap((s) => s.names));
  const out = Object.fromEntries(legs.map((l) => [l, {}]));
  if (!folders.length) return { unchecked: null, given: null, legs: out };
  // (readerOnly, main's side: stale by its reader code alone, today's inputs never made, most of the time a ready took)
  const now = readerOnly ? { reader: readerCode() } : await today(folders), m = measure(where, folders, now, { legs, older: true });
  const at = (x) => (typeof x === 'string' ? x : JSON.stringify(x));
  const tierOf = { strict: isStrict, gaps: isSameApartFromGaps, same: isSame, foreign: isSameApartFromForeign, library: isSameApartFromLibrary };
  for (const leg of legs) for (const c of folders) {
    const x = m.legs[leg][c]; if (!x) continue;
    if (!x.rows) { if (named.has(c)) out[leg][c] = { unread: x.skipped || 'not read' }; continue; }
    // (the tiers judged as if current: a stale reading's are what it read, held to as main's, never counted)
    const y = { ...x, stale: null, kinds: x.rows.length ? rowKinds(where, c, x.rows, x.unsaid || [], leg, x.stated) : [] };
    // (each guess as rule:at, so a rule spreading to another field is a gain; a reading with no tags said untagged)
    out[leg][c] = { rows: x.rows.length + (x.left || []).length, rowKeys: [...x.rows, ...(x.left || [])].map((v) => (v && v.at) || at(v)).sort(byCodePoint), ...(x.untagged ? { untagged: true } : { assisted: Object.entries(x.assisted || {}).flatMap(([k, l]) => (l || []).map((v) => `${k}:${at(v)}`)).sort(byCodePoint) }),
      unsaid: (x.unsaid || []).map((u) => `${u.at}:${u.kind}`).sort(byCodePoint), predicted: x.predicted || 0, cut: x.cut || 0, notCompared: [...(x.notCompared || [])].map(at).sort(byCodePoint),
      tiers: Object.keys(tierOf).filter((t) => tierOf[t](y)), stale: x.stale || null, ...(x.combinations === 0 && { nothingCompared: true }), ...(named.size && !named.has(c) && { offSet: true }) };
  }
  return { unchecked: now.selfUnchecked || null, given: givenOf(where), legs: out };
}
function givenOf(where) {
  const sha = (x) => createHash('sha1').update(x).digest('hex'), read = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
  const pairs = contracts(where).map(({ folder, contract }) => [folder, contract]), placed = closuresOf(contractLibrary(pairs));
  const tokens = where.paths.tokens ? read(where.paths.tokens) : '';
  return { tokens: tokens && sha(JSON.stringify(tokensRead(JSON.parse(tokens), { has: () => true }))),
    specs: Object.fromEntries(pairs.map(([f]) => [f, sha(read(path.join(where.paths.components, f, 'figma.json')))])),
    places: Object.fromEntries(pairs.map(([f]) => [f, [...new Set([f, ...placed([f])])]])) };
}
/* A front's standing held to main's (standing's, each side read by its own code), over every component either side
   names: { worse: [{ leg, component, was, now, gained, more?, unreadByMain?, mainStale? }] (more rows, an assisted rule:at main's
   reading lacks, and in `more`: a row where main's has none, an unsaid at:kind or a field not compared main's lacks,
   more combinations predicted or cut, none compared at all, a tier main's holds lost), stale: [{ leg, component, why, unread }] (the front's
   reading not current, untagged, unread, or missing where main's was read), unheld: [{ leg, component, why, by }]
   (main's reading no base for it, so nothing compared: `by` 'main', stale under main's code (one `offSet` is based instead); 'copy', the two sides'
   `given` differs in its own figma.json, that of one it places, or the tokens, or one side lacks it), based: [{ leg, component, why }] (said: main's reading
   untagged, its guesses not compared, unread, there or on both sides, or of no combination where the front's compared some, not compared, or stale and offSet, compared as it stands) }. A front's strict reading with no row is worse than no
   reading there could be, so it is never unheld. A component main has no reading of at all is held to nothing: 0 rows,
   no guess, nothing unsaid. `base` null, main not held to: the front's staleness alone. Pure; tested by test-eval.mjs. */
export function regressedOf(base, front) {
  const worse = [], stale = [], based = [], unheld = [], legOf = (x, leg) => ((x && x.legs && x.legs[leg]) || {});
  const none = { rows: 0, assisted: [], unsaid: [], predicted: 0, cut: 0, notCompared: [], tiers: [] };
  const count = (v) => (typeof v === 'number' ? v : v ? Infinity : 0), none0 = (x) => !!x.nothingCompared;
  // (a key can stand twice in a list: each of a's past those b holds)
  const past = (a, b) => { const left = [...(b || [])]; return (a || []).filter((k) => { const i = left.indexOf(k); if (i < 0) return true; left.splice(i, 1); return false; }); };
  const A = (base && base.given) || null, B = (front && front.given) || null;
  const apart = (c) => { if (!A || !B) return null; if (A.tokens !== B.tokens) return 'the tokens'; const x = [...new Set([...(A.places[c] || [c]), ...(B.places[c] || [c])])].filter((f) => A.specs[f] !== B.specs[f]).sort(byCodePoint); return x.length ? `the figma.json of ${x.join(', ')}` : null; };
  const legs = [...new Set([...Object.keys((base && base.legs) || {}), ...Object.keys((front && front.legs) || {})])];
  for (const leg of legs) for (const c of [...new Set([...Object.keys(legOf(base, leg)), ...Object.keys(legOf(front, leg))])].sort(byCodePoint)) {
    const b = legOf(base, leg)[c], f = legOf(front, leg)[c];
    // (read by neither side: main's gap, not the front's, said; one main's root has and the copy does not: copied again)
    if (b && b.unread && (!f || f.unread)) { based.push({ leg, component: c, why: `unread on both sides (${b.unread})` }); continue; }
    if (!f && b && B && !(c in B.specs)) { unheld.push({ leg, component: c, why: 'not in the front\'s copy', by: 'copy' }); continue; }
    if (!f || f.unread) { if (f || (b && !b.unread)) stale.push({ leg, component: c, why: f ? `unread (${f.unread})` : 'not read by the front', unread: true }); continue; }
    if (f.stale) { stale.push({ leg, component: c, why: f.stale }); continue; }
    if (f.untagged) { stale.push({ leg, component: c, why: 'its reading carries no assisted tags (taken before them)', unread: true }); continue; }
    // (main not held to at all, null: the front's staleness alone, said by the caller)
    if (!base) continue;
    // (main's reading there but unread: no count to hold to, said; only one main never read at all is held to none)
    if (b && b.unread) { based.push({ leg, component: c, why: `unread (${b.unread})` }); continue; }
    const read = !!b, was = read ? b : none;
    if (!read && (base.given === null || (A && !(c in A.specs))) && (f.rows || !(f.tiers || []).includes('strict'))) { unheld.push({ leg, component: c, why: 'not in main\'s root', by: 'copy' }); continue; }
    if (read && (f.rows || !(f.tiers || []).includes('strict'))) {
      const other = apart(c);
      const owed = b.stale && !b.offSet;
      if (owed || other) { unheld.push({ leg, component: c, why: owed ? b.stale : `${other} not the same on both sides`, by: owed ? 'main' : 'copy' }); continue; }
      // (one in no ledger set: no measure reads it again after a land, so held to as it stands, and said)
      if (b.stale) based.push({ leg, component: c, why: `${b.stale}, held to as it stands` });
    }
    // (main's compared no combination and the front's did: main's few rows are no count to hold it to; where neither did, held as any)
    if (none0(was)) { based.push({ leg, component: c, why: 'main\'s compared no combination' }); if (!none0(f)) continue; }
    if (read && b.untagged) based.push({ leg, component: c, why: 'untagged' });
    // (main's reading untagged carries no guesses to hold the front's to: its assisted rules not compared)
    const gained = read && b.untagged ? [] : past(f.assisted, was.assisted);
    const more = [...past(f.rowKeys, was.rowKeys).map((k) => `a row at ${k}`), ...past(f.unsaid, was.unsaid).map((k) => `unsaid ${k}`), ...past(f.notCompared, was.notCompared).map((k) => `not compared ${k}`),
      ...(count(f.predicted) > count(was.predicted) ? [`predicted ${was.predicted || 0} → ${f.predicted}`] : []), ...(count(f.cut) > count(was.cut) ? [`cut ${was.cut || 0} → ${f.cut}`] : []),
      ...(none0(f) && !none0(was) ? ['no combination compared'] : []), ...past(was.tiers, f.tiers).map((t) => `loses the ${t} tier`)];
    if (f.rows > was.rows || gained.length || more.length) worse.push({ leg, component: c, was: was.rows, now: f.rows, gained, ...(more.length && { more }), ...(!read && { unreadByMain: true }), ...(was.stale && { mainStale: true }) });
  }
  return { worse, stale, based, unheld };
}
async function todayOfAll(label, where, only, log, figma = true) {
  const today = { chrome: installedChrome() };
  try { today.browserReader = fromCodeReader(); } catch (e) { today.browserUnchecked = String(e.message).split('\n')[0]; log(`warning: the browser leg's reader not checked (${today.browserUnchecked}): every reading from code is said stale`); }
  if (figma) Object.assign(today, figmaNow(where, label, only, log));
  try { const k = await selfKeys(label, where, only); Object.assign(today, { inputs: k.inputs, own: k.own, reader: readerCode() }); } catch (e) { today.selfUnchecked = String(e.message).split('\n')[0]; log(`warning: the self leg's inputs not checked (${today.selfUnchecked}): every self and second reading is said stale`); }
  return today;
}

/* Each component's hash with every component it places, transitively (a component a contract names anywhere, placed or
   swapped to, that the library holds; `library` by component name, each with its folder), over each one's own hash and
   what all share: so a change to one moves it and what places it, nothing else. */
export function closureHashes(library, own, shared, only = []) {
  const byFolder = Object.fromEntries(Object.values(library).map((c) => [c.folder, c]));
  const closure = closuresOf(library);
  return Object.fromEntries(Object.keys(byFolder).filter((f) => !only.length || only.includes(f)).map((f) => [f, hash([shared, ...[...closure([f])].sort().map((g) => `${g}:${own[g]}`)])]));
}

/* The read cache's line for a run, summed from each reading's output (from-code's `read cache: …` line): answers kept
   (hits), combinations asked of the page (misses), answers newly kept and readings that launched Chrome, over the
   readings that said one (from-code cacheStatsOf, the one reader of its cacheSaid); null where none did (the cache off,
   nothing read). Tested by test-eval.mjs. */
export function cacheLine(outputs, what) {
  const t = { n: 0, hits: 0, misses: 0, kept: 0, launched: 0 };
  for (const o of outputs) {
    const s = cacheStatsOf(o);
    if (!s) continue;
    t.n++; t.hits += s.hits; t.misses += s.misses; t.kept += s.kept; if (s.launched) t.launched++;
  }
  return t.n ? `${what} read cache: ${t.hits} hits, ${t.misses} misses (combinations asked of the page), ${t.kept} answers newly kept; Chrome launched by ${t.launched} of ${t.n} readings` : null;
}

/* The refusals of the browser leg that need no browser: a mapping with an exception saying no why (external.mjs unsaidWhy,
   the words from-code says it in). { component: { kind, message } } over `only` (every mapped component where empty). A
   refusal that needs the build's stories (a story not found) is not here: only a read says it. */
export async function precheckRefusals(label, only = []) {
  const { loadParity } = await import('../parity/project.mjs'), { unsaidWhy } = await import('../parity/external.mjs');
  let project; try { project = await loadParity(label); } catch { return {}; }
  // (only a compared library is opened by external.mjs openLibrary, whose entryOf says it; a governed one is read by run.mjs)
  if (project.mode !== 'compared') return {};
  const out = {};
  for (const t of project.targets || []) {
    if (only.length && !only.includes(t.folder)) continue;
    const message = t.mapping && unsaidWhy(t.folder, t.mapping);
    if (message) out[t.folder] = { kind: 'unsaid-why', message };
  }
  return out;
}
