// Design system snapshot — v0.155.4 · plugin-standard v1.1.0
// @ts-check
// Reads everything a codebase takes from a design file and posts it to a
// local server (the toolkit's snapshot ROUTER, which hands it to whichever
// project owns this file): from a library,
// the variables with their aliases, text and effect styles, every
// component's variants as measured node trees and the icon SVGs; from a
// screens file, every top-level frame marked ready for dev. One click after a publish or a named
// version, no bridge, no call limit.
// Data stored: one relaunch-data entry on the document root (the Tools button)
// and one root pluginData key, `snapshotFileId`, written once so the file can
// say which file it is; one clientStorage key, `pairingCode`, this machine's
// router code, asked for once; one POST to localhost per run, or
// with nothing listening there, a JSON file the user saves.

// Port 9317, and localhost by name: devAllowedDomains takes hostnames only,
// so an IP literal is a manifest error and the IPv6-vs-IPv4 split cannot be
// dodged that way. 9227 had to go because figma-console-mcp holds the ::1
// half of it — localhost resolves there first on a Mac, and every snapshot
// came back "server answered 404" from a server that was not the receiver.
const SERVER = 'http://localhost:9317';

/*
 * The router's pairing code (tools/snapshot/pairing.cjs), asked for once and
 * kept in clientStorage, which is this user's, on this machine, and never in
 * the file. The router refuses a post and a `?file=` question without it: a
 * page in a browser can reach localhost and sends the same `Origin: null` as
 * this plugin, so the code is what tells them apart. A query parameter, never
 * a header: a custom header makes the fetch a preflighted one.
 */
let pairingCode = '';
/** @param {string} path */
const routed = (path) => `${SERVER}${path}${path.includes('?') ? '&' : '?'}code=${encodeURIComponent(pairingCode)}`;
/** The router's refusal of the code, when it gave one: what the window shows beside the field. */
let unpaired = '';

/*
 * HEADLESS: this same file run as a body through the Desktop Bridge, with no
 * UI and no `__html__`. The dashboard's validator stage reads the library
 * this way — the component trees it validates come from the live file, by
 * the same walk that writes the snapshot, so the audit and the store cannot
 * describe one component in two shapes. Nothing is posted anywhere and no
 * relaunch data is written; the scratch page the boolean walk needs is
 * created and removed as it is for a snapshot. The caller may prepend
 * `const SCOPE = [ids]` to walk those component sets alone,
 * `const WHOLE_AT = { "<tree name>": "0.3,0.4.1" }` — where, in each tree as the
 * library recorded it, an instance held its layers — to record those of a
 * drawing's instances alike (to-figma.mjs wholeAtOf),
 * `const MODE_COPIES = [collection ids]` — the collections the library's own
 * component sets modes on, which a drawing's modes are named by too
 * (laterModeVersions; to-figma.mjs modeCopiesCode), and
 * `const PAGES = "<regex source>"` — the project's `componentPages` — and
 * `const SECTION = "<regex>"` with `const EXCLUDE = [names]` — its
 * `sectionHeader` and `excludeSections` — so the walk and the components
 * audit select pages by the one rule the project wrote down, not by this
 * file's own (toolkit-standard §D 7): on one library the plugin's own rule
 * read 111 sets where the audit read 104, the seven in a DEPRECATED section
 * the project keeps out. `const FULL =
 * true` returns the whole library payload instead, previews and icons
 * included: what the UI would post, for a caller that posts it itself.
 * `const FACTS = true` returns what the audit's tokens and icons stages read
 * (collectFacts): the tokens, the icons without SVGs, what the components
 * bind. `const SCREENS = true` returns a screens file's payload, as the
 * window posts it to the router (collectScreens, its PNGs included);
 * `const SCREENS = [ids]` reads those frames alone, each whole, its `_meta`
 * marked `scoped` (with `notFound`), never stored as the file's screens.
 * `const SCREENS = 'names'` lists every frame as a draft travels, its own
 * dev status kept, nothing walked or exported, its `_meta` marked `names`:
 * the first call of a screens snapshot through the cloud, which then reads
 * the ready frames by id, a few to a call (tools/snapshot/mcp.mjs).
 * Inside another plugin, which has a `__html__` of its own, the caller
 * shadows it first (`const __html__ = undefined;`), as Audit lite does.
 */
const HEADLESS = typeof __html__ === 'undefined';

if (!HEADLESS) figma.showUI(__html__, { themeColors: true, width: 320, height: 160 });

/*
 * Which FILE this is, in a way the receiver can rely on.
 *
 * `figma.fileKey` was undefined for a plugin run from Development, which is how
 * this one is always run, until the manifest asked for it (0.67.0) — so every payload arrived anonymous, and a receiver
 * had nothing to check. That mattered the moment a second project existed: the
 * plugin posts to a fixed port, so whichever repo happened to be listening
 * wrote whatever was snapshotted, and two libraries both named "UI library"
 * gave nobody a clue.
 *
 * So the file identifies itself. The id is generated once, stored on the
 * document root, and travels with every payload after that: unique because we
 * make it, stable because it lives in the file, and unaffected by renaming the
 * file or duplicating a page — but not by duplicating the FILE: a copy carries
 * its original's plugin data, id and all. So the manifest asks for the key
 * (0.67.0), every run sends it, and the router addresses a payload by it
 * first: a copy, with a key of its own, is a new file whatever id it carries.
 *
 * Read here, and written by Snapshot alone (stamp, in the window's code): the
 * write is an EDIT, so opening the window makes none, nor does a headless run,
 * whose pluginData is another plugin's.
 *
 * A view-only file cannot be stamped. It returns null rather than inventing an
 * id per run, because an id that changes every time is worse than none: it
 * would look like a new file each snapshot.
 */
function fileId() {
  try { return figma.root.getPluginData('snapshotFileId') || null; } catch (e) { return null; }
}

/** @param {string} text @param {string=} kind */
/* A step, and where it has a count, how far through it is: the window draws
   a bar that fills (knowledge/ui/patterns/feedback.md, *Loading*). */
/* Cancel, pressed in the window, is checked here: each step and each component, icon set,
   graphic and frame says where it is first, so a run stops between two of them, never inside one. */
let cancelled = false;
/** @type {{ type: string, text: string, done?: number, total?: number } | null} */ let lastSaid = null;
const say = (text, done, total) => {
  if (cancelled) throw new Cancelled('cancelled');
  lastSaid = { type: 'progress', text, done, total };
  if (!HEADLESS) figma.ui.postMessage(lastSaid);
};

// ---- helpers ---------------------------------------------------------------
/* A colour as CSS writes it. A Display P3 file's values are of that space (DocumentNode.documentColorProfile), and a hex
   would read them as sRGB, so each says its space (0.145.0). */
/** @param {RGB | RGBA} c @param {number=} opacity */
const colour = (c, opacity) => {
  const a = ('a' in c ? c.a : 1) * (opacity === undefined ? 1 : opacity);
  if (figma.root && figma.root.documentColorProfile === 'DISPLAY_P3') return `color(display-p3 ${[c.r, c.g, c.b].map((v) => +v.toFixed(4)).join(' ')}${a >= 0.9995 ? '' : ` / ${+a.toFixed(3)}`})`;
  const rgb = [c.r, c.g, c.b].map((v) => Math.round(v * 255));
  if (a >= 0.9995) return '#' + rgb.map((v) => ('0' + v.toString(16)).slice(-2)).join('');
  return `rgb(${rgb.join(' ')} / ${+a.toFixed(3)})`;
};
// Figma's cloud (the MCP route) hands a description back HTML-escaped, where the app gives the text as typed;
// unescaped on both routes, so a literal entity typed in the app also reads as its character.
/** @param {string} t */
const unescaped = (t) => t.replace(/&(lt|gt|amp|quot|#39);/g, (m, e) => ({ lt: '<', gt: '>', amp: '&', quot: '"', '#39': "'" })[e]);
/** @param {unknown} v */
const clean = (v) => (typeof v === 'symbol' ? 'mixed' : v);
/** @param {unknown} v */
const round = (v) => (typeof v === 'number' ? +v.toFixed(2) : v);
/** What drives a layer's place or size (its x, y, width, height, turn and path points), kept to six decimals: two
 *  decimals drew the last digit of every layer a turn or an offset moved (a group 33.7768 high drawn 33.7722 for a turn of
 *  -2.16 stored against -2.16467), and the comparison reads two as it always did. Six is below Figma's own float (a
 *  float32 holds seven digits; a double's noise past the sixth, 1e-14 left over from a turn and back, is not a value). @param {unknown} v */
const exact = (v) => (typeof v === 'number' ? +v.toFixed(6) + 0 : v);
/** A layer's rotation, 0 where the walk's two decimals read none (a turn under a hundredth of a degree is the matrix's
 *  rounding), else at `exact`. @param {any} n */
const turned = (n) => ('rotation' in n && typeof n.rotation === 'number' && round(n.rotation) ? exact(n.rotation) : 0);
// the most characters of path data a vector's `paths` keep: a dot or a chevron, never a glyph's kilobytes
const PATHS_CAP = 12000;
/** FNV-1a, eight hex digits: a short, stable name for a long string (a vector's paths). @param {string} s */
const digest = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0; return h.toString(16).padStart(8, '0'); };

/** @type {Record<string, VariableCollection | null>} */
const colCache = {};
/** The name a collection is stored under in the tokens (and a binding records it by): its own, except another library's
 *  under a name a local collection holds, which is `<name> (remote)`. @param {any} c @param {Set<string>} localNames */
const entryName = (c, localNames) => (c.remote && localNames.has(c.name) ? `${c.name} (remote)` : c.name);
const localNamesOf = async () => new Set([...(await ownCollections().catch((e) => refusedRead('local collections', e) || new Map())).values()].map((/** @type {any} */ x) => x.name));
/** @param {string} cid @param {string | null} [at] */
async function collectionOf(cid, at) {
  // (a lookup Figma never answers is given up, as a variable's is (`answered`), counted and never asked again this run:
  // one waited for with no limit could hang the walk)
  if (!(cid in colCache)) {
    const mine = (await ownCollections().catch(() => new Map())).get(cid), skip = timedOut > 2;
    const got = mine || await answered(() => timed('collection', figma.variables.getVariableCollectionByIdAsync(cid))).catch((e) => refusedRead(`collection ${cid}`, e, at || undefined));
    if (got === MISSED) { gaveUp(cid, 'collection', skip); missed.add(cid); colCache[cid] = null; } else colCache[cid] = got;
  }
  return colCache[cid];
}
/** A layer set to another mode of a collection than it inherits (a small variant's Mobile type), by the names a
 *  build and the tokens file know them by; recorded since 0.75.0. One that does not resolve is left out.
 *  @param {SceneNode} n */
async function modesOf(n, o) {
  const set = /** @type {any} */ (n).explicitVariableModes;
  if (!set || !Object.keys(set).length) return null;
  /** @type {Record<string, string>} */
  const out = {};
  // (and by their ids, Figma's own: the collection's id and the mode's, as the layer holds them, 0.135.0. `modes` joins a
  // collection by its name, which a later version of a remote one renames (laterModeVersions); these never change)
  /** @type {Record<string, string>} */
  const byId = {};
  for (const [cid, mid] of Object.entries(set)) {
    const c = await collectionOf(cid, fieldAt(n, 'explicitVariableModes'));
    if (!c && o && refusedReads.has(`collection ${cid}`)) (o.unread ||= {}).modes = [o.unread.modes, `${cid}: ${/** @type {any} */ (refusedReads.get(`collection ${cid}`)).reason}`].filter(Boolean).join('; ');
    const m = c && c.modes.find((x) => x.modeId === mid);
    if (c && m) { out[c.name] = m.name; byId[cid] = mid; }
    if (c && c.remote && o) modeVersions.push([o, c, mid]);
  }
  if (o && Object.keys(byId).length) o.modeIds = byId;
  return Object.keys(out).length ? out : null;
}
/* A remote collection Figma holds in two versions under one key (a library that remade it: an older one of 2 modes, the
   published one of 9 holding both of the older's mode ids): a layer's mode can sit on the older's id, set there by Figma
   itself, while Figma resolves it by the later one. Each mode a set's (or a screen's) walk read on a remote collection
   is named, once that set is walked, by the latest version of its key among those the same walk read modes on: the one
   whose modes include every other's, the most of them. Only that walk's own, so a name never hangs on what else a run
   looked up before it. A drawn icon's helper mode read "selected" where it paints, and the library names, "primary"
   (one library's Button and Link, 2026-12-08). Tested by tests/test-walk.mjs.
   A reader of a drawing adds the versions the library's own component sets modes on (MODE_COPIES, `modeCopies`): Figma
   keeps a mode it is asked to set on a version of its own choosing, one that may hold no mode of that id, and where the
   drawing set it on no other the walk of the drawing met none to name it by (one library's Link icon, its "link" mode
   kept on the version of two modes, read as none, 2026-12-10).
   @type {[any, VariableCollection, string][]} */
let modeVersions = [];
/** @type {VariableCollection[]} */
let modeCopies = [];
function laterModeVersions() {
  const all = [...new Set([...modeVersions.map(([, c]) => c), ...modeCopies])];
  for (const [o, c, mid] of modeVersions) {
    const later = all.filter((x) => x !== c && x.key === c.key && x.modes.length > c.modes.length && c.modes.every((m) => x.modes.some((y) => y.modeId === m.modeId)) && x.modes.some((y) => y.modeId === mid));
    if (!later.length) continue;
    const top = later.sort((a, b) => b.modes.length - a.modes.length)[0], m = top.modes.find((y) => y.modeId === mid), was = c.modes.find((y) => y.modeId === mid);
    const modes = o.modes || {};
    // (only the entry this version gave, or none: a local collection of that name keeps its own; its place kept)
    if (c.name in modes && (!was || modes[c.name] !== was.name)) continue;
    o.modes = c.name in modes ? Object.fromEntries(Object.entries(modes).map(([k, v]) => (k === c.name ? [top.name, m.name] : [k, v]))) : { ...modes, [top.name]: m.name };
  }
  modeVersions = [];
}
/** @type {Record<string, Variable | null>} */
const varCache = {};
/* A variable name as the token build keys it (tools/tokens dtcg.js slug per segment, build-tokens sharedNames): a case or
   punctuation split is one name there (`Pill Edge` and `pill-edge`). Kept equal to dtcg.js slug by tests/test-walk.mjs.
   @param {string} n */
// (built from code points: a headless run's tool call decodes escapes in the source, tools/snapshot/test-mcp.mjs)
const cp = (...xs) => String.fromCodePoint(...xs);
const JOINERS = new RegExp('[' + cp(0x200C, 0x200D) + ']', 'g');
const SEPARATORS = new RegExp(String.raw`(?:[^\p{L}\p{Mn}\p{Mc}\p{N}]|[${cp(0xFE00)}-${cp(0xFE0F)}${cp(0xE0100)}-${cp(0xE01EF)}])+`, 'gu');
const nameKey = (n) => String(n).split('/').map((x) => {
  // (composed first, a zero-width joiner dropped: tools/shared/slug.mjs's rule)
  let s = String(x).normalize('NFC').replace(JOINERS, '').trim();
  const neg = /^-\s*(?=[0-9])/.test(s);
  if (neg) s = s.replace(/^-\s*/, '');
  s = s.replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, '$1-$2').toLowerCase().replace(SEPARATORS, '-').replace(/^-+|-+$/g, '');
  return neg ? 'minus-' + s : s;
}).filter(Boolean).join('.');
/* The names (nameKey) more than one collection the snapshot holds: from the tokens it read (sharedOf, the collections
   another library's included, as the build reads them), or, in a run that read none (a bridge part with no tokens call
   handed over), the file's own collections. A binding to one records its collection (bindingCollections).
   @type {Set<string> | null} */
let sharedNames = null;
/** @param {Record<string, { values: Record<string, Record<string, unknown>> }>} cols */
const sharedOf = (cols) => {
  /** @type {Record<string, number>} */ const at = {};
  for (const c of Object.values(cols)) for (const k of new Set(Object.values(c.values || {}).flatMap((m) => Object.keys(m || {})).map(nameKey))) at[k] = (at[k] || 0) + 1;
  return new Set(Object.keys(at).filter((k) => at[k] > 1));
};
/** The collection of each variable a layer binds (on itself, its fills, strokes and effects) whose name another
 *  collection also holds, by the variable's name: `{ "pill-edge": "Shades 1" }`; null where none does. A binding is
 *  otherwise recorded by name alone, which such a name does not settle (0.96.0). A name bound from two collections on
 *  one layer keeps both, sorted.
 *  @param {SceneNode} n */
async function bindingCollections(n) {
  if (!sharedNames) {
    // (counted by collection name, as sharedOf counts the collections the tokens join by name)
    /** @type {Record<string, Set<string>>} */ const at = {};
    const mine = await localNamesOf();
    for (const v of (await ownVariables()).values()) { const c = await collectionOf(v.variableCollectionId); (at[nameKey(v.name)] ||= new Set()).add(c ? entryName(c, mine) : v.variableCollectionId); }
    sharedNames = new Set(Object.keys(at).filter((k) => at[k].size > 1));
  }
  // (a paint's binding only where the walk records the paint, as paintNames keeps it: a fill that paints nothing, a
  // Transparent token's, records no fill, so its collection is not recorded either; a stroke, kept whatever it paints,
  // is; a list Figma gives as mixed (a text's ranges, `textRangeFills`) is taken as bound, and a text's range fills
  // are its fills where those are one list)
  // (a layer's own: only the fields numberBindings records, NUMBER_FIELDS and a text's own, textBound)
  const { fills, strokes, effects, textRangeFills, ...rest } = (n.boundVariables || {});
  const own = Object.fromEntries(Object.entries(rest).filter(([k]) => NUMBER_FIELDS.has(k)));
  const ids = aliasesOn({ boundVariables: own }, new Set());
  for (const field of TEXT_FIELDS) { const id = textBound(n, field); if (id) ids.add(id); }
  for (const [kind, all, listed] of [['fills', false, [fills, textRangeFills]], ['strokes', true, [strokes]]]) {
    if (!Array.isArray(n[kind])) { aliasesOn({ boundVariables: listed }, ids); continue; }
    for (const p of n[kind]) { const k = await paintKept(p, all); if (k.kept && k.bound) ids.add(k.bound.id); }
  }
  // (an effect's only where its values are recorded, effectLayers': a visible one, with no effect style, whose own
  // layers the walk leaves unrecorded)
  if (!('effectStyleId' in n && n.effectStyleId) && Array.isArray(n.effects)) aliasesOn({ effects: n.effects.filter((x) => x.visible !== false) }, ids);
  /** @type {Record<string, any>} */ const o = {};
  const mine = await localNamesOf();
  for (const id of ids) {
    const v = await variable(id), c = v && sharedNames.has(nameKey(v.name)) && await collectionOf(v.variableCollectionId, fieldAt(n, 'boundVariables')), cn = c && entryName(c, mine);
    if (c) o[v.name] = o[v.name] && o[v.name] !== cn ? [...new Set([].concat(o[v.name], cn))].sort() : cn;
  }
  return Object.keys(o).length ? o : null;
}
/** @param {string} id */
// A lookup Figma never answers (a library variable it cannot fetch: on one large library the first of 171 hung the
// run for good, Cancel included, 2026-11-25) is given up after a while; after three, the rest are not asked, and the
// tokens say how many went unread (`unanswered`: the lookups given up on and those never asked after, so the count is
// every one unread). A collection's lookup likewise (`answered`, MISSED when it never comes).
const VARIABLE_WAIT = 5000;
let unanswered = 0, timedOut = 0;
/** @type {Set<string>} */ const missed = new Set();
/** @type {Map<string, any>} */ const cols = new Map();
// Each one given up on, by its id (a component's by its key) and where it was needed (`lookingAt`: the page and set the
// walk was reading; none outside the walk), so a refusal names them: the count alone took a live read of the run's
// temporary page to trace (2026-11-30).
/** @type {{ id: string, kind: string, at?: string, notAsked?: boolean }[]} */ let unread = [];
/** @type {string | null} */ let lookingAt = null;
/* A read Figma refused (its promise rejected, or a property threw), where the run goes on without what it held: said once by
   what was asked, with where it was met and why, and sent in the run's `unreadable` (boundUnread), so an absence it leaves is
   never read as Figma saying nothing. On a layer the walk records, the layer says it too (`unread`: the field and why). The
   one place such a read is let go (0.150.0). Returns null, what the caller reads on with. */
/** @type {Map<string, { name: string, reason: string }>} */ const refusedReads = new Map();
const refusedRead = (/** @type {string} */ name, /** @type {unknown} */ e, /** @type {string | null | undefined} */ at = lookingAt) => {
  if (!refusedReads.has(name)) refusedReads.set(name, { name, reason: `Figma refused the read${at ? `, first met at ${at}` : ''}: ${message(e)}` });
  return null;
};
/** A layer and one of its fields, as a refused read says where it was met. @param {any} n @param {string} field */
const fieldAt = (n, field) => `${n.name} (${n.id}) ${field}`;
/** A field left unread, on its layer's record. @param {any} o @param {string} field @param {unknown} e */
const sayUnread = (o, field, e) => { o.unread = { ...o.unread, [field]: (o.unread && o.unread[field]) || message(e) }; };
/** A layer's own field left unread, on its record and in the run's list. @param {any} n @param {any} o @param {string} field @param {unknown} e */
const unreadOn = (n, o, field, e) => { sayUnread(o, field, e); refusedRead(fieldAt(n, field), e); };
const gaveUp = (/** @type {string} */ id, /** @type {string} */ kind, notAsked = false) => { unanswered++; unread.push({ id, kind, ...(lookingAt && { at: lookingAt }), ...(notAsked && { notAsked }) }); };
// The file's own variables and collections, each list read in one call a run, so only another library's is asked by
// id and waited for: under load a lookup by id of the file's own outlasted the wait three times in one run in parts
// (each answered at once when asked later), and the rule above left the 50 after them unread (2026-11-30).
// A list is given a longer wait (a large library lists thousands), and one Figma never answers is a lookup given up on,
// counted (the store refuses the run: what the lists feed, the tokens and the names collections share, would be
// short) while each id is asked by id as before. A list's miss is a strike like any other (`timedOut`); one met after the
// third was never asked, and its entry says so (`notAsked`), as every lookup's does. One that fails is thrown to a
// reader of the whole list; a lookup of one id takes it as no list and asks by id (`.catch`).
const LIST_WAIT = 30000;
/** @type {Promise<Map<string, any>> | null} */ let ownVars = null, ownCols = null;
const ownOf = (/** @type {string} */ what, /** @type {() => Promise<{ id: string }[]>} */ list) => {
  const skipped = timedOut > 2;
  return answered(list, LIST_WAIT).then((xs) => {
    if (xs !== MISSED) return new Map(xs.map((x) => [x.id, x]));
    gaveUp(what, 'list', skipped); return new Map();
  });
};
const ownVariables = () => (ownVars ||= ownOf('local variables', () => timed('list', figma.variables.getLocalVariablesAsync())));
const ownCollections = () => (ownCols ||= ownOf('local collections', () => timed('list', figma.variables.getLocalVariableCollectionsAsync())));
// Where a run's time went: each kind of Figma call it waits on, counted with its total ms (`[count, ms]`), sent as
// `_meta.timing`. A screens file read slowly gave no clue which call it waited on (2026-12-04).
/** @type {Record<string, number[]>} */ let timing = {};
/* The line the window shows when a run ends: what was read and how long it took, nothing more. Which calls the time
   went to is in `_meta.timing` alone: in the window, kinds that overlap read as a sum longer than the run (0.111.0). */
/** @param {any} payload @param {boolean} icons @param {number} ms */
const finishedLine = (payload, icons, ms) => ('components' in payload
  ? `${payload.components.length} components, ${payload.iconSets.length} icon sets${icons ? ' exported' : ' named'}, ${(payload.graphics || []).length} graphics`
  : `${payload.screens.filter((/** @type {any} */ s) => s.tree).length} of ${payload.screens.length} frames ready for dev`)
  + `, read in ${Math.round(ms / 1000)} s`;
/** @template T @param {string} kind @param {Promise<T>} p @returns {Promise<T>} */
const timed = (kind, p) => { const t = Date.now(), k = (timing[kind] ||= [0, 0]); k[0]++; return p.finally(() => { k[1] += Date.now() - t; }); };
// A style's name, asked once a run by its id: a screen names the same few styles on thousands of layers.
/** @type {Map<string, Promise<BaseStyle | null>>} */ const styles = new Map();
// Each run (the window stays open between them) asks again what the last gave up on: its three tries are its own.
function freshLookups() {
  unanswered = 0; timedOut = 0; importsTimedOut = 0; fontsTimedOut = 0; unread = []; refusedReads.clear(); lookingAt = null; ownVars = null; ownCols = null; styles.clear(); mainsRead = null;
  for (const id of missed) { delete varCache[id]; delete colCache[id]; }
  missed.clear(); cols.clear(); sharedNames = null; modeVersions = [];
}
const MISSED = Symbol('missed');
// (a component's import strikes on its own count: Figma's app leaves unanswered an import of a key no one here may
// see, and three of those stopped every variable lookup after them, 2026-12-07)
let importsTimedOut = 0;
/** @template T @param {() => Promise<T>} ask @param {number} [wait] @param {boolean} [imports] @returns {Promise<T | typeof MISSED>} */
async function answered(ask, wait = VARIABLE_WAIT, imports = false) {
  if ((imports ? importsTimedOut : timedOut) > 2) return MISSED;
  const p = ask();
  // (past a second, the window says so with a bar that runs without a count: the run is waiting, not hung; once it is
  // answered, the step it interrupted is said again)
  let t, slow, waited = false; const L = {}, got = await Promise.race([p, new Promise((r) => {
    t = setTimeout(() => r(L), wait);
    slow = setTimeout(() => { waited = true; if (!HEADLESS) figma.ui.postMessage({ type: 'progress', text: 'Figma is slow' }); }, 1000);
  })]).finally(() => { clearTimeout(t); clearTimeout(slow); });
  if (waited && lastSaid && !HEADLESS && !cancelled) figma.ui.postMessage(lastSaid);
  if (got === L) { if (imports) importsTimedOut++; else timedOut++; return MISSED; }
  return /** @type {T} */ (got);
}
/* A layer asked by its id, given the wait a variable's lookup is: Figma's app, its connection lost, left one unanswered
   for over twenty minutes inside a walk, and the part with it (2026-12-07; asked alone, it failed after 16 s, "Unable to
   establish connection to Figma"). One never answered is given up on and counted, as a variable's, so the store refuses
   the run, naming it, rather than walk on as if the layer were not there. A lookup Figma refuses still throws. */
/** @param {string} kind @param {string} id @param {() => Promise<any>} ask */
async function bounded(kind, id, ask) {
  const skip = timedOut > 2, got = await answered(ask);
  if (got === MISSED) { gaveUp(id, kind, skip); return null; }
  return /** @type {any} */ (got);
}
// (and every other call the walk awaits of Figma's, a layer's main component and a style by its id, the same way)
const nodeById = (/** @type {string} */ id) => bounded('layer', id, () => timed('node', figma.getNodeByIdAsync(id)));
/* The mains the bindings' read of a run was given (boundOn), by the instance's id, so the walk after it asks for none of
   them again; one Figma did not give is not among them, and is asked again. null: nothing read them (a call that reads the
   bindings alone keeps none, for its memory). A copy the walk makes has an id of its own, so none is read from here. */
/** @type {Map<string, ComponentNode> | null} */ let mainsRead = null;
const mainOf = async (/** @type {InstanceNode} */ n) => (mainsRead && mainsRead.get(n.id)) || bounded('main component', n.id, () => timed('main', n.getMainComponentAsync()));
/* An instance's main where it is on no page of the file, [key, { id, remote }] of its set or itself: another library's
   (`remote`), or one deleted from the file (no page above it: Figma keeps it for its instances, 0.141.0; itself deleted, or
   inside a frame or section deleted), by its id where it has no key; null for the file's own. `remote` is Figma's word, kept
   for a main that cannot be read later: a deleted one can have a key too. Throws where Figma does not say. */
const lentOf = (/** @type {any} */ mc) => {
  if (!mc) return null;
  const owner = mc.parent && mc.parent.type === 'COMPONENT_SET' ? mc.parent : mc;
  let top = owner; while (top && top.parent) top = top.parent;
  const key = mc.remote ? owner.key : top.type !== 'PAGE' && top.type !== 'DOCUMENT' && (owner.key || owner.id);
  return key ? /** @type {[string, Lent]} */ ([key, { id: owner.id, remote: !!mc.remote }]) : null;
};
/** @typedef {{ id: string, remote: boolean }} Lent */
async function variable(id) {
  if (id in varCache) return varCache[id];
  const mine = (await ownVariables().catch(() => new Map())).get(id);
  if (mine) return (varCache[id] = mine);
  const skip = timedOut > 2, got = await answered(() => timed('variable', figma.variables.getVariableByIdAsync(id)));
  // (one never read is counted once and never asked again: read as none for the rest of the run)
  if (got === MISSED) { gaveUp(id, 'variable', skip); missed.add(id); return (varCache[id] = null); }
  return (varCache[id] = got);
}
/* Each variable a walk records by name, by its id, its key and its collection's id (0.135.0): a binding is stored by the
   variable's name, which a translator then had to look up by name, a lookup two collections or two imports of one
   library can answer twice. Kept once per component set (its spec's `variables`) or per screen (its tree's root), never
   per layer: one table, its names the ones the layers record. A name two variables answer to lists both.
   @type {Map<string, Map<string, { id: string, key: string, collectionId: string }>>} */
let varsSeen = new Map();
/** The variable's name, as the walk records it, noted in varsSeen. @param {any} v */
const noted = (v) => {
  const at = varsSeen.get(v.name) || varsSeen.set(v.name, new Map()).get(v.name);
  if (!at.has(v.id)) at.set(v.id, varIds(v));
  return v.name;
};
/** varsSeen as recorded, then emptied: one entry per name, a list where two variables share it; null where none. */
const takeVars = () => {
  const out = Object.fromEntries([...varsSeen].map(([k, m]) => [k, m.size === 1 ? [...m.values()][0] : [...m.values()]]));
  varsSeen = new Map();
  return Object.keys(out).length ? out : null;
};
/** A variable's id, key and collection's id, for a record that names it once (a style's binding). @param {any} v */
const varIds = (v) => ({ id: v.id, key: v.key, collectionId: v.variableCollectionId });
/* A library imported into a file more than once leaves a copy of its collection per import, and of each variable in it,
   under one key, each copy holding its own import's values; one copy's list can even hold two of one variable. Atlassian's
   file holds four copies of its colour collection, and its Neutral300A both as `…/2242:47` (blue 40) and `…/3315:0`
   (blue 14). A read took whichever it met first, by walk and list order, and two reads of one file stored 14 and 40.
   One rule picks the copy now: the one imported last, by its id's `<session>:<counter>`, numbers a file only counts up,
   so the closest to what the library publishes now (Figma's list of a library's collections lists none of a community
   file's, and names no values). `importedAt` is null for an id not of that shape: no order is read into it. */
/** @param {unknown} id */
const importedAt = (id) => { const m = /\/(\d+):(\d+)$/.exec(String(id)); return m ? [+m[1], +m[2]] : null; };
/** Whether `a` was imported after `b`. @param {unknown} a @param {unknown} b */
const later = (a, b) => { const x = importedAt(a), y = importedAt(b); return !!x && (!y || x[0] > y[0] || (x[0] === y[0] && x[1] > y[1])); };
/** A remote variable id's key (`VariableID:<key>/<session>:<counter>`), or null. @param {unknown} id */
const keyOfId = (id) => { const m = /^VariableID:([^/]+)\/\d+:\d+$/.exec(String(id)); return m ? m[1] : null; };
/** @param {unknown} id */
async function styleName(id) {
  if (!id || typeof id !== 'string') return null;
  // a failed ask is not kept: the next layer asks again, as before the memo
  if (!styles.has(id)) styles.set(id, bounded('style', id, () => timed('style', figma.getStyleByIdAsync(id))).catch((e) => { styles.delete(id); throw e; }));
  const s = await styles.get(id);
  return s ? s.name : null;
}
/* The fields of a layer's own bindings numberBindings records: one owner for bindingCollections too. */
const PAD_FIELDS = ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft'];
const RADIUS_FIELDS = ['topLeftRadius', 'topRightRadius', 'bottomRightRadius', 'bottomLeftRadius'];
const STROKE_FIELDS = ['strokeTopWeight', 'strokeRightWeight', 'strokeBottomWeight', 'strokeLeftWeight'];
const SIZE_FIELDS = ['minWidth', 'minHeight', 'maxWidth', 'maxHeight', 'width', 'height'];
/* The fields a text binds, all that https://developers.figma.com/docs/plugins/api/VariableBindableTextField/ lists (read
   2026-12-23), in the order they are recorded: a face's style (`fontStyle`, a string variable such as "Semi Bold") apart
   from its weight, a number, since one is no reading of the other (0.146.0). A text style records its own but for the
   paragraph's, which a text alone records (0.145.0). */
const TEXT_FIELDS = ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'lineHeight', 'letterSpacing', 'paragraphSpacing', 'paragraphIndent'];
const STYLE_FIELDS = TEXT_FIELDS.filter((k) => !k.startsWith('paragraph'));
/* The one variable a text's field is bound to, by id: null where none, or where its parts bind two or a part
   binds none (the text lists a part's as its own: figma-fact:part-bound-reads-as-bound). Of a text with no
   style alone: a style's bindings are the style's, recorded with it. */
/** @param {any} n @param {string} field @returns {string | null} */
const textBound = (n, field) => {
  if (n.type !== 'TEXT' || n.textStyleId) return null;
  const ids = new Set([].concat((n.boundVariables || {})[field] || []).map((a) => a.id));
  if (ids.size !== 1 || typeof n.getStyledTextSegments !== 'function') return ids.size === 1 ? [...ids][0] : null;
  const parts = new Set(n.getStyledTextSegments(['boundVariables']).map((s) => ((s.boundVariables || {})[field] || {}).id));
  return parts.size > 1 ? null : [...ids][0];
};
const NUMBER_FIELDS = new Set([...PAD_FIELDS, 'itemSpacing', 'counterAxisSpacing', 'gridRowGap', 'gridColumnGap', ...RADIUS_FIELDS, ...STROKE_FIELDS, 'strokeWeight', 'opacity', ...SIZE_FIELDS, 'visible']);
/* Each field by its variable's name; one Figma does not answer by its id, as a paint's is (0.150.1): dropped, the number read
   as typed by hand. */
/** @param {SceneNode} n */
async function numberBindings(n) {
  const bv = /** @type {Record<string, {id: string} | undefined>} */ (('boundVariables' in n && n.boundVariables) || {});
  const name = async (/** @type {string} */ k) => { const b = bv[k]; if (!b || !('id' in b)) return null; const v = await variable(b.id); return v ? noted(v) : b.id; };
  const four = async (/** @type {string[]} */ keys) => { const r = await Promise.all(keys.map(name)); return r.some(Boolean) ? r : null; };
  /** @type {Record<string, unknown>} */ const out = {};
  const pad = await four(PAD_FIELDS); if (pad) out.pad = pad;
  const gap = await name('itemSpacing'); if (gap) out.gap = gap;
  const crossGap = await name('counterAxisSpacing'); if (crossGap) out.crossGap = crossGap;
  // (a grid's gaps bound to a token, as a row's gap is: 0.132.0)
  const rowGap = await name('gridRowGap'); if (rowGap) out.gridRowGap = rowGap;
  const columnGap = await name('gridColumnGap'); if (columnGap) out.gridColumnGap = columnGap;
  const radius = await four(RADIUS_FIELDS);
  if (radius) out.radius = radius.every((r) => r === radius[0]) ? radius[0] : radius;
  const stroke = await four(STROKE_FIELDS);
  const strokeOne = await name('strokeWeight');
  if (stroke || strokeOne) out.strokeWeight = stroke ? stroke.map((w) => w || strokeOne) : [strokeOne, strokeOne, strokeOne, strokeOne];
  const opacity = await name('opacity'); if (opacity) out.opacity = opacity;
  for (const k of SIZE_FIELDS) { const v = await name(k); if (v) out[k === 'width' ? 'w' : k === 'height' ? 'h' : k] = v; }
  // a boolean variable that shows or hides the layer, per mode (VariableBindableNodeField 'visible'): never read, so a
  // layer a mode hides drew in every mode (0.95.0)
  const visible = await name('visible'); if (visible) out.visible = visible;
  for (const field of TEXT_FIELDS) { const id = textBound(n, field), v = id && await variable(id); if (id) out[field] = v ? noted(v) : id; }
  return Object.keys(out).length ? out : null;
}

/**
 * A text style's variable bindings: `{ fontFamily, fontSize, fontWeight, fontStyle,
 * lineHeight, letterSpacing }`, each `{ collection, name }`, present only where
 * bound. A face's style (a string variable such as "Semi Bold") is its own
 * field, never read as the weight (0.146.0).
 * @param {TextStyle} s
 */
async function textStyleBindings(s) {
  const bv = /** @type {Record<string, any>} */ (s.boundVariables || {});
  /** @type {Record<string, {collection: string | null, name: string}>} */ const out = {};
  // a bound key ships as an alias object OR a one-element array of them
  const one = (/** @type {any} */ x) => (Array.isArray(x) ? x[0] : x);
  for (const field of STYLE_FIELDS) {
    const alias = one(bv[field]);
    if (alias && alias.id) out[field] = await styleBinding(alias.id);
  }
  return out;
}

/**
 * The variable a style binds a field to: its collection as that collection's entry is named, and its id, key and
 * collection's id beside its name (0.135.0: a name alone is looked up by name). One Figma does not answer is named by its
 * id, as a paint's is: dropped, the field read as bound to nothing (0.147.1 for an effect, 0.149.0 for a text style).
 * @param {string} id @returns {Promise<{collection: string | null, name: string}>}
 */
async function styleBinding(id) {
  const v = await variable(id);
  if (!v) return { collection: null, name: id };
  const c = await collectionOf(v.variableCollectionId);
  return { collection: c ? entryName(c, await localNamesOf()) : null, name: v.name, ...varIds(v) };
}
/**
 * The variables a paint style's stored paints are bound to, by where each is among them: `paints.0.color`,
 * `paints.0.stops.1.color`. Beside the paints, which keep the name alone: a drawing compares those with a layer's own.
 * @param {any[]} paints the style's, in stored order
 */
async function paintStyleBindings(paints) {
  /** @type {Record<string, {collection: string | null, name: string}>} */ const out = {};
  for (const [i, p] of paints.entries()) for (const [at, x] of [[`paints.${i}.color`, p], ...(GRADIENTS.has(p.type) ? p.gradientStops.map((/** @type {any} */ st, /** @type {number} */ n) => [`paints.${i}.stops.${n}.color`, st]) : [])]) {
    const alias = x.boundVariables && x.boundVariables.color;
    if (alias) out[at] = await styleBinding(alias.id);
  }
  return out;
}

/**
 * A component's anatomy, drawn on everything it can show AT ONCE: the default
 * variant as an instance with every boolean property on — except where two of
 * them turn out to be alternatives, which overlap gives away — exported at
 * 2x, and its parts measured on that same instance, relative to the image's
 * edges (its render bounds, which take in shadows), so a marker cannot drift
 * from what it labels. Any boolean switched back off is named in `hidden`,
 * so a reader is told rather than left to wonder what is missing.
 *
 * A part is a text layer or a nested instance, or a container a boolean
 * shows or hides; other frames are looked through. Each says which boolean
 * shows it (`optional`), inherited from a container that does. Repeated
 * siblings of one kind (a slot's five items) are one part with a count.
 * @param {ComponentSetNode | ComponentNode} set @param {SceneNode} shown
 */
// Every temporary node (a render, a measurement) is built on a page of its
// own, removed when the run ends, so nothing appears on the page the
// designer is looking at. A page left by a run that crashed is reused: known by
// the mark it is made with, never by its name alone, which a person's page may have.
const SCRATCH = 'Snapshot (temporary)';
/** @type {PageNode | null} */ let scratchPage = null;
const temporaryPage = () => { const p = figma.createPage(); p.setSharedPluginData('toolkit.snapshot', 'temporary', '1'); p.name = SCRATCH; return p; };
const scratch = () => scratchPage
  || (scratchPage = figma.root.children.find((p) => p.name === SCRATCH && p.getSharedPluginData('toolkit.snapshot', 'temporary')) || temporaryPage());

// The same file runs where the Figma MCP runs it (use_figma, tools/snapshot/mcp.mjs), in Figma's cloud: there a node
// whose text is in a font the cloud lacks cannot be moved, and every page is loaded on its own. Each falls back (as does drawnIn, below) only
// where the app's own call is refused, so a snapshot is the same from either.
/** @param {BaseNode & ChildrenMixin} parent @param {SceneNode} node @returns {boolean} whether it moved */
const place = (parent, node) => {
  try { parent.appendChild(node); return true; } catch (e) { if (/unloaded font/.test(message(e))) return false; throw e; }
};
// Said before it starts: on a large file loading every page takes minutes, and a window still on "Starting…" reads as hung.
// `tell`: a snapshot says it (a window still on "Starting…" reads as hung); detect() on open stays quiet.
const loadPages = async (tell = false) => {
  // A snapshot loads page by page, each named: on one large library loadAllPagesAsync never returned (2026-11-25),
  // and one call says nothing of where it is. Opening the plugin (detect) keeps the one call.
  if (tell) {
    const all = figma.root.children;
    for (let i = 0; i < all.length; i++) { say(`loading page "${all[i].name}"`, i, all.length); await timed('pages', all[i].loadAsync()); }
    return;
  }
  try { await figma.loadAllPagesAsync(); } catch (e) {
    for (const p of figma.root.children) await p.loadAsync();
  }
};

async function anatomyOf(set, shown) {
  const defs = set.componentPropertyDefinitions || {};
  const booleans = Object.keys(defs).filter((k) => defs[k].type === 'BOOLEAN');
  const frame = figma.createFrame();
  scratch().appendChild(frame);
  frame.clipsContent = false;
  /** @type {InstanceNode | null} */ let made = null;
  try {
    const inst = made = /** @type {ComponentNode} */ (shown).createInstance();
    place(frame, inst);
    if (booleans.length) inst.setProperties(Object.fromEntries(booleans.map((k) => [k, true])));
    /*
     * A PLAIN COPY, and a mutable one.
     *
     * Every part is measured against this, and the re-draw below moves it —
     * switching a boolean off changes the instance's bounds. 0.37.0 rebased
     * it with `Object.assign` onto the object Figma returned, which is the
     * API's own and not ours to write: the assignment threw, the throw was
     * swallowed by the catch that keeps a failed anatomy from sinking the
     * preview, and the component lost its anatomy entirely. `table-toolbar` —
     * the very component the overlap rule was written for — came back from
     * the next snapshot with a preview and no anatomy at all.
     */
    const bounds0 = inst.absoluteRenderBounds || inst.absoluteBoundingBox;
    if (!bounds0) return null;
    let origin = { x: bounds0.x, y: bounds0.y, width: bounds0.width, height: bounds0.height };
    const label = (/** @type {string} */ ref) => nameIn(Object.keys(defs), ref);
    /** @type {{ name: string, type: string, x: number, y: number, w: number, h: number, optional?: string, component?: string, count?: number }[]} */
    const parts = [];
    /** @param {SceneNode} node @param {string | undefined} optional */
    const walk = async (node, optional) => {
      /** @type {Map<string, any>} */ const seen = new Map();
      for (const c of /** @type {any} */ (node).children || []) {
        if (!isShown(c)) continue;
        const ref = c.componentPropertyReferences && c.componentPropertyReferences.visible;
        const opt = ref ? label(ref) : optional;
        const b = c.absoluteBoundingBox;
        if (!b || !b.width || !b.height) continue;
        const isPart = c.type === 'INSTANCE' || c.type === 'TEXT' || !!ref;
        if (!isPart) { await walk(c, opt); continue; }
        let component;
        if (c.type === 'INSTANCE') {
          const main = await mainOf(c);
          component = main ? (main.parent && main.parent.type === 'COMPONENT_SET' ? main.parent.name : main.name) : undefined;
        }
        const kind = `${c.type}|${c.name}|${component || ''}`;
        if (seen.has(kind)) { seen.get(kind).count = (seen.get(kind).count || 1) + 1; continue; }
        const part = { name: c.name, type: c.type === 'TEXT' ? 'text' : c.type === 'INSTANCE' ? 'instance' : 'frame',
          x: Math.round(b.x - origin.x), y: Math.round(b.y - origin.y), w: Math.round(b.width), h: Math.round(b.height),
          ...(opt && { optional: opt }), ...(component && { component }),
          // where a text box's words sit in it, so a marker points at them
          ...(c.type === 'TEXT' && c.textAlignHorizontal !== 'LEFT' && { align: String(c.textAlignHorizontal).toLowerCase() }) };
        seen.set(kind, part);
        parts.push(part);
      }
    };
    await walk(inst, undefined);
    if (!parts.length) return null;

    /*
     * "Every option on" is wrong where two options are alternatives.
     *
     * A table toolbar has a Filter panel, a Sort panel and a Group panel, and
     * one boolean each. All three on at once is not a component with all its
     * parts showing, it is three overlays stacked on one another: the drawing
     * came out as three popovers on top of each other, most of each hidden,
     * and the markers for the covered parts pointed into another panel.
     *
     * Overlap is the evidence, so nothing has to know what a "panel" is:
     * where two parts shown by DIFFERENT booleans cover each other more than
     * half, they are alternatives. Keep the first in reading order, switch
     * the rest off, and draw again. A boolean that shows a part overlapping
     * nothing is untouched, which is every ordinary optional part.
     */
    const area = (p) => p.w * p.h;
    const over = (p, q) => Math.max(0, Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x))
      * Math.max(0, Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y));
    const optional = parts.filter((p) => p.optional);
    /** @type {Set<string>} */ const off = new Set();
    for (let i = 0; i < optional.length; i++) {
      for (let j = i + 1; j < optional.length; j++) {
        const p = optional[i], q = optional[j];
        if (p.optional === q.optional || off.has(p.optional) || off.has(q.optional)) continue;
        if (over(p, q) > Math.min(area(p), area(q)) / 2) off.add(q.optional);
      }
    }
    /*
     * The re-draw must never cost the drawing.
     *
     * Switching the alternatives off is an IMPROVEMENT to the picture, and an
     * improvement that fails should leave the picture it was improving — not
     * take it down with it. The first version threw partway through and the
     * component shipped with no anatomy at all, which is strictly worse than
     * the overlapping one it set out to fix.
     */
    if (off.size) {
      const keep = parts.slice(), keepOrigin = origin;
      try {
        /*
         * BY THE PROPERTY'S FULL KEY, not the label.
         *
         * A component property is addressed as `Filter panel#123:4`, and a
         * layer's `componentPropertyReferences.visible` carries that whole
         * string — which is stripped to `Filter panel` for reading, because
         * that is what a person calls it. Feeding the stripped name back to
         * `setProperties` is not a property this component has, so Figma
         * rejected it and the re-draw threw on EVERY component that needed
         * it. The fallback added alongside it then restored the overlapping
         * drawing, correctly and silently, which is how a rule that fires
         * nowhere looked like a rule with nothing to do.
         */
        const keyOf = new Map(booleans.map((k) => [label(k), k]));
        const pairs = [...off].map((k) => [keyOf.get(k), false]).filter(([k]) => k);
        if (pairs.length !== off.size) throw new Error('a boolean to switch off has no property key');
        inst.setProperties(Object.fromEntries(pairs));
        const again = inst.absoluteRenderBounds || inst.absoluteBoundingBox;
        if (!again) throw new Error('no bounds after the re-draw');
        parts.length = 0;
        origin = { x: again.x, y: again.y, width: again.width, height: again.height };
        await walk(inst, undefined);
        if (!parts.length) throw new Error('the re-draw left nothing to label');
      } catch (e) {
        /*
         * Back to the drawing with everything on, overlaps and all — and the
         * RESTORE has to succeed before the measurements go back with it.
         *
         * The first version swallowed a failed restore and put `parts` back
         * to the all-on measurement anyway, while the instance might still be
         * drawn with the alternatives off. The exported PNG would then
         * disagree with every marker on it, and `hidden` would be empty, so
         * nothing said the picture and its labels were describing different
         * drawings. A missing anatomy is recoverable; a wrong one is believed.
         */
        off.clear();
        try {
          inst.setProperties(Object.fromEntries(booleans.map((k) => [k, true])));
        } catch (e2) {
          return null;   // cannot say what is drawn, so do not label it
        }
        parts.length = 0;
        for (const p of keep) parts.push(p);
        origin = keepOrigin;
      }
    }

    const png = figma.base64Encode(await inst.exportAsync({ format: 'PNG', constraint: { type: 'SCALE', value: 2 } }));
    return { w: Math.round(origin.width), h: Math.round(origin.height), png, parts,
      ...(off.size && { hidden: [...off] }) };
  } finally { frame.remove(); if (made && !made.removed) made.remove(); }
}

/** @type {Record<string, { name: string, ref: Record<string, unknown> | null }>} */
const swapCache = {};
/* An instance swap's value (a component's id) as its name, and as what a drawing imports it by (`ref`, 0.135.0): its id,
   its published key, and where it is a variant its set's key and its own name, the variant the name leaves out. A
   component Figma does not find keeps its raw id as its name, and no ref. */
/** @param {string} id */
async function swapOf(id) {
  if (!(id in swapCache)) {
    const node = await nodeById(id);
    const set = node && node.parent && node.parent.type === 'COMPONENT_SET' ? node.parent : null;
    // a variant is named by its set: "sun / Size=20" reads as sun
    swapCache[id] = { name: node ? (set ? set.name : node.name) : id,
      ref: node ? { id, ...(node.key && { key: node.key }), ...(set && { ...(set.key && { setKey: set.key }), variant: node.name }) } : null };
  }
  return swapCache[id];
}
/** A value of Figma's with every number in it at `exact`. @param {any} v @returns {any} */
const exactly = (v) => (typeof v === 'number' ? exact(v) : Array.isArray(v) ? v.map(exactly) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, exactly(x)])) : v);
/* The component a layer belongs to, or its outermost instance where it is in none: what a path is read from.
   @param {any} n */
const rootOf = (n) => {
  let top = null;
  for (let x = n; x; x = x.parent) { if (x.type === 'COMPONENT') return x; if (x.type === 'INSTANCE') top = x; }
  return top;
};
/* design-system-snapshot generated start — written by plugins/design-system-snapshot/sync.mjs from tools/snapshot/spec.cjs and tools/tokens/from-snapshot.mjs; never edit by hand */
/** Every layer's path. @param {any} tree @param {(node: any, path: string, ancestors: any[]) => any} visit */
function layerPaths(tree, visit) {
  const seen = new Set();
  /** @type {(node: any, prefix: string, ancestors: any[]) => void} */
  const down = (node, prefix, ancestors) => {
    let path = prefix ? `${prefix} > ${node.name}` : node.name;
    if (seen.has(path)) {
      let i = 2;
      while (seen.has(`${path}#${i}`)) i++;
      path = `${path}#${i}`;
    }
    seen.add(path);
    if (visit(node, path, ancestors) === false) return;
    for (const child of node.children || []) down(child, path, [...ancestors, node]);
  };
  for (const child of tree.children || []) down(child, '', [tree]);
}
/** @type {(v: any) => boolean} */
const isComposed = (v) => !!v && typeof v === 'object' && 'color' in v && 'opacity' in v;
/* design-system-snapshot generated end */
/* A layer's path from its component, by `layerPaths` over what a walk records: its shown layers. null inside a nested
   instance, whose layers are its own component's, and for one not shown.
   @param {any} root @param {string} id @returns {string | null} */
const pathIn = (root, id) => {
  /** @param {any} n @returns {any} */
  const recorded = (n) => ({ id: n.id, name: n.name, children: n !== root && n.type === 'INSTANCE' ? [] : (n.children || []).filter(isShown).map(recorded) });
  /** @type {string | null} */ let found = null;
  layerPaths(recorded(root), (/** @type {any} */ c, /** @type {string} */ path) => { if (c.id === id) found = path; });
  return found;
};
/* What a pattern repeats or a reaction leads to, named as another file can find it (0.146.0): a component by its key (a
   variant by its set's and its own name), a layer of the same component by its path. null where it is neither: the
   caller says it unread.
   @param {any} from the layer that names it; null for a style @param {string} id
   @returns {Promise<{ component: string, variant?: string } | { layer: string } | null>} */
async function placeOf(from, id) {
  const node = /** @type {any} */ (await nodeById(id));
  if (!node) return null;
  if (node.type === 'COMPONENT' || node.type === 'COMPONENT_SET') {
    const ref = /** @type {any} */ ((await swapOf(id)).ref);
    if (ref.variant) return ref.setKey ? { component: ref.setKey, variant: ref.variant } : null;
    return ref.key ? { component: ref.key } : null;
  }
  const root = from && rootOf(from), theirs = rootOf(node);
  const path = root && theirs && theirs.id === root.id ? pathIn(root, id) : null;
  return path ? { layer: path } : null;
}
/* What a paint says that its colour or its one word does not, under Figma's own names (0.145.0): how an image is cropped,
   tiled and filtered, how a pattern repeats, a blend mode off NORMAL, and an opacity no colour holds (an image's,
   a gradient's with a bound stop; an unbound colour holds it in its alpha, and a bound solid's is its variable's:
   figma-fact:bound-paint-opacity-is-its-variables). What is recorded of none of them is `unreadOf`'s. */
/** @param {any} p @returns {Record<string, unknown>} */
const paintMore = (p) => {
  /** @type {Record<string, unknown>} */ const o = {};
  if (p.type === 'IMAGE') {
    if (p.scaleMode === 'CROP' && p.imageTransform) o.imageTransform = p.imageTransform.map((r) => r.map(exact));
    if (p.scaleMode === 'TILE' && typeof p.scalingFactor === 'number') o.scalingFactor = exact(p.scalingFactor);
    const filters = Object.entries(p.filters || {}).filter(([, v]) => v).map(([k, v]) => [k, exact(v)]);
    if (filters.length) o.filters = Object.fromEntries(filters);
  }
  if (p.type === 'VIDEO' && p.scaleMode) o.scaleMode = p.scaleMode;
  if (p.type === 'PATTERN') Object.assign(o, given(p, ['tileType', 'scalingFactor', 'spacing', 'horizontalAlignment', 'verticalAlignment']));
  if (p.blendMode && p.blendMode !== 'NORMAL') o.blendMode = p.blendMode;
  const isBound = (x) => !!(x.boundVariables && x.boundVariables.color);
  const holds = p.type === 'SOLID' || GRADIENTS.has(p.type) && !p.gradientStops.some(isBound);
  if (!holds && typeof p.opacity === 'number' && p.opacity < 1) o.opacity = exact(p.opacity);
  return o;
};
/** The named values an object of Figma's has, numbers at `exact`. @param {any} x @param {string[]} keys */
const given = (x, keys) => Object.fromEntries(keys.filter((k) => x[k] !== undefined && x[k] !== null).map((k) => [k, typeof x[k] === 'object' ? { x: exact(x[k].x), y: exact(x[k].y) } : exact(x[k])]));
/* What a paint or an effect says that nothing records: a shader named by one file's own id, and a video's own
   crop, scale and filters. Said in `unrecorded`. */
const UNREAD_IN = { SHADER: ['id', 'properties'], VIDEO: ['videoTransform', 'scalingFactor', 'filters'] };
/** @param {any} x @returns {string[]} */
const unreadOf = (x) => (UNREAD_IN[x.type] || []).filter((k) => x[k] !== undefined && x[k] !== null && !(typeof x[k] === 'object' && !Object.keys(x[k]).length));
/** @param {unknown} paints */
/*
 * A linear gradient as an angle and stops, the way CSS wants it.
 *
 * Lived only inside the paint-style loop until 2026-09-08, so a gradient
 * painted directly on a node came through as the bare word GRADIENT_LINEAR —
 * a value nothing downstream could render or compare. An empty state's halo
 * was that word.
 */
async function gradient(p) {
  const more = paintMore(p);
  // (a radial, angular or diamond one too, 2026-11-28: each was the bare word GRADIENT_ANGULAR, its stops and placement
  // lost, so a stroke painted with one could be neither drawn nor compared. The Plugin API's GradientPaint carries
  // gradientTransform and gradientStops for all four types, @figma/plugin-typings plugin-api.d.ts. The angle is a linear
  // one's alone: the others are placed by the transform)
  const [[a, b, c], [d, e, f]] = p.gradientTransform;
  const det = a * e - b * d;
  const inv = (/** @type {number} */ x, /** @type {number} */ y) => [(e * (x - c) - b * (y - f)) / det, (-d * (x - c) + a * (y - f)) / det];
  const [x0, y0] = inv(0, 0.5), [x1, y1] = inv(1, 0.5);
  const angle = Math.round(Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI + 90 + 360) % 360;
  const stops = [];
  for (const st of p.gradientStops) {
    const bound = st.boundVariables && st.boundVariables.color;
    const v = bound ? await variable(bound.id) : null;
    stops.push({ position: +st.position.toFixed(4), color: v ? noted(v) : bound ? bound.id : colour(st.color, 'opacity' in more ? undefined : p.opacity) });
  }
  // The transform itself, rounded: the handles' angle alone does not fix a
  // diagonal's direction on a box that is not square. Two 135° gradients in
  // one screen rendered at CSS 135° and 110.9°; the colour at a point is the
  // transform's first row applied to it, so a reader derives the CSS angle
  // and the stop positions from this and the box it fills.
  const transform = p.gradientTransform.map((row) => row.map((v) => +v.toFixed(6)));
  return p.type === 'GRADIENT_LINEAR' ? { type: 'GRADIENT_LINEAR', angle, transform, stops, ...more } : { type: p.type, transform, stops, ...more };
}
const GRADIENTS = new Set(['GRADIENT_LINEAR', 'GRADIENT_RADIAL', 'GRADIENT_ANGULAR', 'GRADIENT_DIAMOND']);

/*
 * One effect's values, as the Plugin API gives them (plugin-api.d.ts DropShadowEffect, InnerShadowEffect, BlurEffect):
 * a shadow's colour, offset, blur radius and spread, and the variables any of them binds; a blur's radius (and its
 * kind, start and end where progressive); a noise's, a texture's and a glass's own values (0.145.0); a shader its type
 * alone, the rest said in `unrecorded`. Shared by an effect style's layers
 * and a layer's own effects with no style, which recorded only the word `literal` until 2026-11-28, so no reader could
 * draw or compare them.
 */
/** @param {any} x @param {SceneNode} [node] the layer that owns the effect; none for a style's */
async function effectLayer(x, node) {
  const blur = x.type === 'LAYER_BLUR' || x.type === 'BACKGROUND_BLUR';
  if (!blur && x.type !== 'DROP_SHADOW' && x.type !== 'INNER_SHADOW') {
    const size = x.noiseSizeVector, uneven = size && size.x !== size.y;
    return { type: x.type, ...(typeof x.radius === 'number' && { blur: exact(x.radius) }), ...given(x, ['noiseType']), ...(uneven ? { noiseSize: { x: exact(size.x), y: exact(size.y) } } : given(x, ['noiseSize'])),
      ...given(x, ['density', 'clipToShape', 'lightIntensity', 'lightAngle', 'refraction', 'depth', 'dispersion', 'opacity']), ...(x.color && { color: colour(x.color) }), ...(x.secondaryColor && { secondaryColor: colour(x.secondaryColor) }), ...given(x, ['blendMode']) };
  }
  // The variables each field is bound to, as for a text style: the token export kept a shadow's references and the
  // snapshot sent only its resolved values, so a shadow built from the snapshot lost its tier. A blur's radius likewise
  // (`bound.blur`, 0.100.6: bindingCollections named its collection while no field recorded the binding)
  /** @type {Record<string, {collection: string | null, name: string}>} */ const bound = {};
  const bv = /** @type {Record<string, {id: string} | undefined>} */ (x.boundVariables || {});
  let spread = x.spread || 0;
  for (const [field, key] of blur ? [['blur', 'radius']] : [['color', 'color'], ['x', 'offsetX'], ['y', 'offsetY'], ['blur', 'radius'], ['spread', 'spread']]) {
    const at = bv[key];
    if (!at) continue;
    // (a style is read once, in the tokens, its binding whole; a layer's is in its set's or screen's table of variables,
    // named, 0.135.0)
    const v = await variable(at.id);
    const binding = await styleBinding(at.id);
    bound[field] = node && v ? { collection: binding.collection, name: noted(v) } : binding;
    // a bound spread draws its variable's value, and re-binding the colour zeroes the stored one (tested 2026-12; the
    // other fields untested): a stored 0 is read from the variable, for the layer's own mode where a layer owns it
    if (field === 'spread' && v && !x.spread) {
      const n = node ? (() => { try { return v.resolveForConsumer(node).value; } catch (e) { refusedRead(fieldAt(node, `effects.${key} (variable ${v.id})`), e); return undefined; } })() : await defaultValue(v, await collectionOf(v.variableCollectionId));
      if (typeof n === 'number') spread = n;
    }
  }
  const b = Object.keys(bound).length ? { bound } : {};
  if (blur) return { type: x.type, blur: x.radius, ...(x.blurType === 'PROGRESSIVE' && { blurType: 'PROGRESSIVE', ...given(x, ['startRadius', 'startOffset', 'endOffset']) }), ...b };
  // (a shadow's blend mode, and a drop shadow's showing behind a see-through layer, recorded either way: a drawing wrote
  // NORMAL and false for every one, unread, 0.135.0)
  return { type: x.type, x: x.offset.x, y: x.offset.y, blur: x.radius, spread, color: colour(x.color), ...b,
    ...(typeof x.blendMode === 'string' && { blendMode: x.blendMode }), ...(x.type === 'DROP_SHADOW' && typeof x.showShadowBehindNode === 'boolean' && { showShadowBehindNode: x.showShadowBehindNode }) };
}
/* A variable's value made of a colour and an opacity (VariableComposedColor, @figma/plugin-typings 1.142.0), each its own
   value or the variable it names: kept as those two parts, never one colour, since neither the typings nor the REST
   spec says the opacity's unit or how it meets the colour's own alpha. Kept raw it named a variable by one file's own id
   (0.147.1). A variable's collection is named as its entry is (entryName, 0.148.1): by its own name alone, another
   library's read as the local one of that name. One Figma does not answer keeps its id, as a paint's does. */
/** @param {any} x @returns {Promise<Record<string, unknown>>} */
async function composedOf(x) {
  const mine = await localNamesOf();
  const part = async (/** @type {any} */ p) => {
    if (!p || p.type !== 'VARIABLE_ALIAS') return typeof p === 'number' ? exact(p) : colour(p);
    const v = await variable(p.id), c = v && await collectionOf(v.variableCollectionId);
    return v ? { variable: v.name, ...(c && { collection: entryName(c, mine) }) } : { variable: p.id };
  };
  return { color: await part(x.color), opacity: await part(x.opacity) };
}
/* A style's variable in its collection's default mode, an alias followed (a few hops at most): a style has no layer to
   resolve for, and an extension collection's override is not seen. Unknown when the collection or its default is. */
async function defaultValue(v, c) {
  for (let hop = 0; v && c && c.defaultModeId && hop < 5; hop++) {
    const val = (v.valuesByMode || {})[c.defaultModeId];
    if (!(val && typeof val === 'object' && val.type === 'VARIABLE_ALIAS')) return val;
    v = await variable(val.id);
    c = v ? await collectionOf(v.variableCollectionId) : null;
  }
  return undefined;
}

// (`all`: a style's own paints, or a stroke's, a clear one included: the style is a token whatever it paints, and a
// stroke takes its room in the layout whatever it paints)
/* Whether a paint is recorded, and the variable its colour binds (null where none, or one Figma does not answer):
   { kept, bound, v }. A hidden paint never is; and, but for `all`, one that paints nothing is none: at no opacity, or
   bound to a colour clear in every mode (a Transparent token on an icon's frame, which a reader took for a fill to
   draw). Clear: under half an 8-bit step, which a screen draws as 0 (Figma stores one library's Transparent at
   0.00001). paintNames records what it keeps, and bindingCollections the collection of what it keeps, so a layer never
   names the collection of a binding it records nowhere (0.100.6).
   @param {any} p @param {boolean} all */
async function paintKept(p, all) {
  const clear = (/** @type {number} */ a) => a < 0.5 / 255;
  if (p.visible === false || (!all && clear(p.opacity))) return { kept: false, bound: null, v: null };
  const bound = (p.boundVariables && p.boundVariables.color) || null;
  const v = bound && await variable(bound.id);
  if (!all && v && Object.values(v.valuesByMode).every((c) => c && typeof c === 'object' && 'a' in c && clear(c.a))) return { kept: false, bound, v };
  return { kept: true, bound, v: v || null };
}
/** A paint switched off, as it reads switched on. @param {any} p */
const switchedOn = (p) => ({ ...p, visible: true });
/** @param {any} paints @param {boolean} all @param {any} from the layer painted, which a pattern's source is named from */
async function paintNames(paints, all = false, from = null) {
  if (!Array.isArray(paints)) return 'mixed';
  const out = [];
  for (const p of paints) {
    const { kept, bound, v } = await paintKept(p, all);
    if (!kept) continue;
    // (an object only where the paint says more than its one word, paintMore: never both forms for one paint, 0.145.0)
    const more = paintMore(p), source = p.type === 'PATTERN' && p.sourceNodeId ? await placeOf(from, p.sourceNodeId) : null;
    if (source) more.source = source;
    const says = Object.keys(more).length > 0;
    if (bound || p.type === 'SOLID') { const color = bound ? (v ? noted(v) : bound.id) : colour(p.color, p.opacity); out.push(says ? { type: 'SOLID', color, ...more } : color); }
    else if (GRADIENTS.has(p.type)) out.push(await gradient(p));
    // An image's scale mode is the whole question for a reader: Crop and Tile
    // have no CSS `object-fit` answer, Fill and Fit do. `IMAGE` alone cannot
    // be told apart, so the validator's image rule was silent on every stored
    // snapshot and fired only from its own live reader.
    else if (p.type === 'IMAGE') out.push(says ? { type: 'IMAGE', scaleMode: p.scaleMode, ...more } : 'IMAGE:' + p.scaleMode);
    else out.push(says ? { type: p.type, ...more } : p.type);
  }
  return out;
}

// ---- tokens ------------------------------------------------------------------
// Figma's AUTO line height is the font's ascender + descender rounded to whole
// pixels. Measuring it needs a font load, which has hung in degraded sandboxes,
// so the measure is raced against a timeout and falls back to the metric; the
// source is recorded either way (`measured`, `drawn` where the font does not load
// and a text drawn in the style gives the line, `metric`, `unmeasured`), and a
// measure cut by the timeout says so (`lineHeightTimedOut`): its value is the
// fallback's, which another run that measures in time would not give. The metric is the file's own (familyMetric),
// never a table of fonts named here: one held Inter alone, and every other
// family fell to 1.2. Where the file fixes none, it is recorded unmeasured.
// (`font`: another library's style whose own font reads mixed gives the one its text uses)
// (three measures cut short and the rest are not tried: a font load that hangs hangs for every style, and with Figma's
// window out of sight each cut fires a minute late, not in 4 s: chained timers, Chromium's intensive wake-up throttling)
let fontsTimedOut = 0;
/** @param {TextStyle} s @param {FontName} font @returns {Promise<{ h: number | null, how: 'measured' | 'drawn' | 'timedOut' }>} */
const measureStyle = (s, font) => new Promise((resolve) => {
  if (fontsTimedOut > 2) return resolve({ h: null, how: 'timedOut' });
  const timer = setTimeout(() => { fontsTimedOut++; resolve({ h: null, how: 'timedOut' }); }, 4000);
  Promise.resolve().then(() => figma.loadFontAsync(font)).then(() => {
    const t = figma.createText();
    scratch().appendChild(t);
    t.fontName = font; t.fontSize = s.fontSize; t.characters = 'Hg';
    const h = t.height; t.remove();
    clearTimeout(timer); resolve({ h, how: 'measured' });
  }).catch(() => { clearTimeout(timer); resolve({ h: drawnIn(s), how: 'drawn' }); });
});
/* A font the run cannot load (use_figma, in Figma's cloud): the height of a one-line text already drawn in the style,
   which is the same line, set by the same metrics. Null where none is, and the metric stands. */
/** @param {TextStyle} s @returns {number | null} */
const drawnIn = (s) => {
  // (the pages a snapshot stores: a drawing page of the round trip searched whole crashed Figma on a large library)
  for (const p of storedPages()) {
    const t = /** @type {TextNode[]} */ (p.findAllWithCriteria({ types: ['TEXT'] }))
      .find((x) => x.textStyleId === s.id && x.textAutoResize === 'WIDTH_AND_HEIGHT' && x.characters && !/\n/.test(x.characters) && !x.characters.includes(String.fromCharCode(0x2028)));
    if (t) return t.height;
  }
  return null;
};

/* Where a family's Auto line height (a share of its size) lies, from text already drawn in that family, where a style's
   line can be neither measured nor found drawn: Figma draws ascender + descender rounded to whole pixels, so a one-line
   text of size s and height h puts it in [(h - 0.5) / s, (h + 0.5) / s), and every such text narrows that. Only text
   with an Auto line height and no leading trim (a trimmed one is cut to its cap height), never the run's own. Null
   where none is. */
/** @param {string | undefined} family @returns {[number, number] | null} */
const familyMetric = (family) => {
  let lo = -Infinity, hi = Infinity;
  // (the pages a snapshot stores: a drawing page of the round trip searched whole crashed Figma on a large library)
  for (const p of storedPages()) {
    for (const t of /** @type {TextNode[]} */ (p.findAllWithCriteria({ types: ['TEXT'] }))) {
      const f = t.fontName, lh = t.lineHeight, size = t.fontSize;
      if (typeof f !== 'object' || f.family !== family || typeof lh !== 'object' || lh.unit !== 'AUTO' || typeof size !== 'number' || !size) continue;
      if (t.leadingTrim !== 'NONE' || t.textAutoResize !== 'WIDTH_AND_HEIGHT' || !t.characters || /\n/.test(t.characters) || t.characters.includes(String.fromCharCode(0x2028))) continue;
      lo = Math.max(lo, (t.height - 0.5) / size); hi = Math.min(hi, (t.height + 0.5) / size);
    }
  }
  return Number.isFinite(lo) && lo < hi ? [lo, hi] : null;
};
/* The Auto line height Figma draws at `size`, in whole pixels, where the family's range fixes it to one; null where it
   does not, recorded unmeasured: never a rounded guess. */
/** @param {number} size @param {[number, number] | null} range @returns {number | null} */
const autoLineAt = (size, range) => {
  if (!range) return null;
  const a = Math.round(size * range[0]), b = Math.round(size * range[1] - 1e-9);
  return a === b ? a : null;
};

/* The variables one layer binds, by id, added to `ids`: on the layer, and its fills, strokes and effects, a gradient's stops included. */
const aliasesOn = (/** @type {any} */ n, /** @type {Set<string> & { by?: Map<string, string> }} */ ids) => {
  // (`by`, where the set keeps it: the first layer and field each is bound at, which a refused read of it names)
  const add = (/** @type {string} */ id, /** @type {string} */ field) => { if (ids.by && !ids.has(id)) ids.by.set(id, fieldAt(n, field)); ids.add(id); };
  const take = (/** @type {any} */ b, /** @type {string} */ field) => { if (Array.isArray(b)) b.forEach((x) => take(x, field)); else if (b && b.type === 'VARIABLE_ALIAS') add(b.id, field); else if (b && typeof b === 'object') for (const [k, x] of Object.entries(b)) take(x, field ? `${field}.${k}` : k); };
  take(n && n.boundVariables, '');
  for (const kind of ['fills', 'strokes', 'effects']) for (const x of Array.isArray(n[kind]) ? n[kind] : []) {
    take(x && x.boundVariables, kind);
    // (a gradient's stops bind their own, apart from the paint's)
    for (const st of (x && x.gradientStops) || []) take(st.boundVariables, `${kind}.gradientStops`);
  }
  return ids;
};
/* Every variable the components on `pages` bind, by id: on the component, its layers, and their fills, strokes and effects;
   and, as `effectStyles` on the set, every effect style they use, read in the same pass (a second walk of every layer,
   by findAll, ran Figma's cloud out of memory in a library's tokens call, 2 runs of 2, 2026-12-10). */
// (each layer read as it is reached, none held: a list of every layer under every component, as findAll() gives, ran
// Figma's cloud out of memory on a library of 233 sets, "in findAll: InternalError: out of memory", 2026-12-07)
// (an instance not built yet, which hands over no children, built by kidsOf as the walk builds it: in Figma's cloud a
// nested one held a remote collection's only binding, and the tokens lacked the collection the walk named, 7ab5305e)
/** @typedef {Set<string> & { effectStyles: Set<string>, by: Map<string, string>, met: Map<string, Lent>, done: Set<string>, unread: { name: string, page?: string, reason: string }[] }} Bound */
/* What a walk of the bindings has found, empty or taken up from what an earlier call kept (boundKept): the ids, the effect
   styles, where each is first bound (`by`), the mains met that are on no page of the file (lentOf: key → { id, remote }), those of them read, and what could not be. */
/** @param {{ ids?: string[], fx?: string[], by?: [string, string][], met?: [string, Lent][], done?: string[], unread?: Bound['unread'] }} [was] @returns {Bound} */
const boundSet = (was = {}) => Object.assign(new Set(was.ids || []), { effectStyles: new Set(was.fx || []), by: new Map(was.by || []), met: new Map(was.met || []), done: new Set(was.done || []), unread: [...(was.unread || [])] });
const boundKept = (/** @type {Bound} */ b) => ({ ids: [...b], fx: [...b.effectStyles], by: [...b.by], met: [...b.met], done: [...b.done], unread: b.unread });
/* One component read whole into `ids`. An instance whose main Figma does not give is counted and said (`unread`), never
   read as placing nothing, and its lookup taken off the run's count: the walk of the component asks it again, and the store
   refuses a run where that goes unanswered. */
const boundUnder = async (/** @type {any} */ c, /** @type {Bound} */ ids, /** @type {string | undefined} */ page) => {
  let missing = 0;
  // (kept with the bindings, so a cloud run's later call says what this one could not read)
  const shut = (/** @type {any} */ n, /** @type {string} */ field, /** @type {unknown} */ e) => { ids.unread.push({ name: fieldAt(n, field), page, reason: `Figma refused the read: ${message(e)}` }); };
  // (and each collection a layer sets a mode on, by its id: a collection whose variables nothing here binds, an icon's colour helper
  // or a tile's, is otherwise missing from the tokens, so no axis names it and a drawing cannot set its mode)
  const under = async (/** @type {any} */ n) => {
    aliasesOn(n, ids);
    try { for (const m of Object.keys(n.explicitVariableModes || {})) { if (!ids.has(m)) ids.by.set(m, fieldAt(n, 'explicitVariableModes')); ids.add(m); } } catch (e) { shut(n, 'explicitVariableModes', e); }
    try { const s = n.effectStyleId; if (typeof s === 'string' && s) { if (!ids.effectStyles.has(s)) ids.by.set(s, fieldAt(n, 'effectStyleId')); ids.effectStyles.add(s); } } catch (e) { shut(n, 'effectStyleId', e); }
    if (n.type === 'INSTANCE') {
      const was = { unanswered, unread: unread.length };
      try {
        const mc = await mainOf(n), lent = lentOf(mc);
        if (mainsRead && mc) mainsRead.set(n.id, mc);
        if (lent && !ids.met.has(lent[0])) ids.met.set(...lent);
      } catch { missing++; }
      if (unanswered > was.unanswered) { missing++; unanswered = was.unanswered; unread.length = was.unread; }
    }
    if ('children' in n) for (const k of n.children.length ? n.children : kidsOf(n)) await under(k);
  };
  try { await under(c); } finally { if (missing) ids.unread.push({ name: `what ${c.name} binds`, page, reason: `Figma did not give the main component of ${missing} instance(s) inside it: what only that component binds is not read` }); }
};
/* The components on `pages`, each read whole into `ids`. */
const boundRoots = async (/** @type {readonly PageNode[]} */ pages, /** @type {Bound} */ ids) => {
  for (const p of pages) for (const c of p.findAllWithCriteria({ types: ['COMPONENT_SET', 'COMPONENT'] })) if (c.type === 'COMPONENT_SET' || !c.parent || c.parent.type !== 'COMPONENT_SET') await boundUnder(c, ids, p.name);
};
/* Then each main those met that is on no page (another library's, or one deleted), once, its variants no instance shows
   among it, and those met inside it (0.143.0, report ae1c4b66: the walk stores each whole, and a variable only such a
   variant binds was missing from the tokens). One that cannot be read is said. `until`, a time by the clock (0: none):
   past it, none is begun after the first. */
const boundLent = async (/** @type {Bound} */ ids, until = 0) => {
  let read = 0;
  // (a Map's iteration takes the entries added while it runs)
  for (const [key, { id, remote }] of ids.met) {
    if (ids.done.has(key)) continue;
    if (until && read && Date.now() >= until) return;
    ids.done.add(key); read++;
    const was = { unanswered, unread: unread.length }, page = remote ? REMOTE_PAGE : ORPHAN_PAGE;
    let why = 'is not in the file to read'; const c = await nodeById(id).catch((e) => { why = `was refused by Figma: ${message(e)}`; return null; });
    if (unanswered > was.unanswered) { unanswered = was.unanswered; unread.length = was.unread; }
    if (!c || (c.type !== 'COMPONENT_SET' && c.type !== 'COMPONENT')) { ids.unread.push({ name: `what ${key} binds`, page, reason: `the main ${id}, met placed, ${why}` }); continue; }
    try { await boundUnder(c, ids, c.remote ? REMOTE_PAGE : ORPHAN_PAGE); } catch (e) { ids.unread.push({ name: `what ${c.name} binds`, page, reason: `its bindings left unread: ${message(e)}` }); }
  }
};
/* Both, for a run that walks the file after: the mains given are kept for it (mainsRead), and the lookups left unanswered here
   are said here (`unread`) and spend none of the walk's own three tries. */
const boundOn = async (/** @type {readonly PageNode[]} */ pages) => {
  const ids = boundSet(), was = timedOut; mainsRead = new Map();
  try { await boundRoots(pages, ids); await boundLent(ids); } finally { timedOut = was; }
  return ids;
};
/* The pages whose components a snapshot stores: never this plugin's scratch page or one a person marks Scratch, which
   the stored specs leave out too, so the live and stored audits count the same bindings. */
const storedPages = () => figma.root.children.filter((p) => p.name !== SCRATCH && !isScratchPage(p));
/* What the file's components bind, read once a run (collectTokens starts it afresh): the tokens read uses it to find
   another library's collections. */
/** @type {Bound | null} */ let boundIds = null;
/* What the components bind, read by an earlier call of a cloud run and handed to this one (tools/snapshot/mcp.mjs): one
   call walking every layer and reading the tokens ran Figma's cloud out of memory, 2026-12-10. null: walked here. */
/** @type {Bound | null} */ let boundGiven = null;
/* Where collectComponents stopped for its time (`until`), or null: { id, at, of }. */
let cutShort = null;
async function boundVariableIds() { return boundIds || (boundIds = await boundOn(storedPages())); }
/* What that read could not (`unread`), and every read refused since (refusedReads), for the run's `unreadable`. */
const boundUnread = () => [...(boundIds ? boundIds.unread : []), ...refusedReads.values()];

/* A mode's name as the token build slugs it: a copy of tools/tokens/modes.cjs's `slug`, since Figma imports nothing, held to
   it by tests/test-walk-tokens.mjs. (The variation selectors by their numbers: a cloud run's call decodes a backslash u, tools/snapshot/mcp.mjs.) */
const SELECTORS = [[0xFE00, 0xFE0F], [0xE0100, 0xE01EF]].map((r) => r.map((c) => String.fromCodePoint(c)).join('-')).join('');
const BETWEEN_WORDS = new RegExp(String.raw`(?:[^\p{L}\p{Mn}\p{Mc}\p{N}]|[${SELECTORS}])+`, 'gu');
/** @param {string} name */
const modeSlug = (name) => { const n = String(name).normalize('NFC').replace(/\p{Join_Control}/gu, '').trim();
  return (/^-\s*(?=[0-9])/.test(n) ? 'minus-' : '') + n.replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, '$1-$2').toLowerCase().replace(BETWEEN_WORDS, '-').replace(/^-+|-+$/g, ''); };
/** The mode of `modes` that `name` asks for: the one of that exact name, else the one alike but for case (`iOS`, `ios`: two slugs)
 *  or of its slug, as the token build pairs two collections' modes. Two alike: neither is taken, and it is said once (refusedReads, the run's `unreadable`).
 *  @param {readonly { name: string }[]} modes @param {string} name @param {string} collection @returns {any} */
const modeNamed = (modes, name, collection) => {
  const own = modes.find((m) => m.name === name), as = modeSlug(name), low = name.toLowerCase();
  const alike = own ? [] : modes.filter((m) => m.name.toLowerCase() === low || (!!as && modeSlug(m.name) === as)), at = `${collection}'s mode ${name}`;
  if (alike.length > 1 && !refusedReads.has(at)) refusedReads.set(at, { name: at, reason: `${alike.map((m) => m.name).join(' and ')} are one name to the token build: neither is taken for it; rename one in Figma` });
  return own || (alike.length === 1 ? alike[0] : undefined);
};

async function collectTokens() {
  boundIds = boundGiven;   // a run reads the file as it is now: the window stays open between runs
  freshLookups();
  const collections = [...(await ownCollections()).values()];
  // Every collection under its own name, with its own modes: the payload
  // assumes no collection is called anything in particular (toolkit-standard
  // §D 7). It carried five named lookups until 0.32.0 — a convenience for two
  // repo receivers that no longer exist — and with them five collection names
  // and four mode names compiled into a plugin that serves every project.
  // No collections is a components-only file of a system whose variables live
  // elsewhere: its tokens are empty, and the store merges it without erasing
  // the other file's.

  /** @param {VariableCollection} collection @param {string=} modeName @param {Set<string> | null=} only the variable ids to read, where not every one */
  async function read(collection, modeName, only = null) {
    // (a variable a component binds that its collection's list leaves out, a hidden one of another library's: read with the rest)
    const listed = new Set(collection.variableIds), unlisted = [...(unlistedIn.get(collection.id) || [])].filter((x) => !listed.has(x));
    const mode = collection.modes.find((m) => !modeName || m.name === modeName) || collection.modes[0];
    /** @type {Record<string, unknown>} */ const out = {};
    /** @type {Record<string, string>} */ const alias = {};
    /** @type {Record<string, { id: string, collection: string | null, collectionId: string, modeId?: string, modes?: number, further?: string[] }>} */ const aliasTo = {};
    /** @type {Record<string, string>} */ const keys = {};
    // the fields Figma's picker offers each variable in; mode-independent, as a key is
    /** @type {Record<string, string[]>} */ const scopes = {};
    // the string Dev Mode prints for the variable, per platform (WEB, ANDROID, iOS); hand-typed, so it can drift from the exported name
    /** @type {Record<string, Record<string, string>>} */ const codeSyntax = {};
    // each variable's type, as Figma names it: a value does not say it (a time is a number, and words may read as a colour)
    /** @type {Record<string, string>} */ const types = {};
    /** @type {Record<string, string>} */ const described = {};
    /** @type {string[]} */ const hidden = [];
    /** @type {Map<string, string>} each name written, by the variable it was read from */ const wrote = new Map();
    for (const id of [...collection.variableIds, ...unlisted]) {
      if (only && !only.has(id)) continue;
      const v = await variable(id);
      if (!v) continue;
      // An EXTENDED collection shares its parent's variables and has modes of
      // its own, so `valuesByMode` — keyed by the parent's modes — has nothing
      // under them. Read here, one project's "Brand B" was stored with both its
      // modes and not one value. Figma resolves the extension's values,
      // overrides and inherited alike, through this call.
      const own = collection.isExtension ? await v.valuesByModeForCollectionAsync(collection) : v.valuesByMode;
      // (a variable another import of its library also holds: read whole from the copy imported last, its mode matched
      // by id, else by name (modeNamed); a mode only this copy has keeps this copy's value, since the later copy's
      // default wrote one value into every mode (Atlassian's icon helper: link, selected and disabled all one grey). Stored
      // under this copy's name, which a binding records, and once where this list holds it twice. An extension's own
      // values stay its own: only its aliases follow the rule)
      const src = collection.isExtension ? v : await newest(v);
      if (wrote.get(v.name) === src.id) continue;
      wrote.set(v.name, src.id);
      // A tier hidden from publishing is a decision about who may use it; the
      // token export marks it, and lost it when it read the snapshot.
      if (src.hiddenFromPublishing && !hidden.includes(v.name)) hidden.push(v.name);
      // What the variable is for, in the designer's words. The doc generator
      // reads OKLCH sources from here and a docs site reads the role; neither
      // could while the snapshot left it behind and they walked the file live.
      if (src.description) described[v.name] = src.description;
      // its key: what another file imports it by (tools/component-contract/to-figma.mjs binds a drawing to it)
      keys[v.name] = v.key;
      scopes[v.name] = [...src.scopes];
      if (src.codeSyntax && Object.keys(src.codeSyntax).length) codeSyntax[v.name] = { ...src.codeSyntax };
      /** @type {VariableValue | undefined} */
      let raw = own[mode.modeId];
      if (src !== v) {
        const sc = await collectionOf(src.variableCollectionId);
        const sm = sc && (sc.modes.find((m) => m.modeId === mode.modeId) || modeNamed(sc.modes, mode.name, sc.name));
        if (sm) raw = src.valuesByMode[sm.modeId];
      }
      let ref = null, led = null;
      // follow aliases to the value, remembering the first hop's name (each hop by the same rule: an alias into another
      // import's copy reads the copy imported last, so it says what that variable's own entry says)
      while (raw && typeof raw === 'object' && 'type' in raw && raw.type === 'VARIABLE_ALIAS') {
        const hop = await variable(raw.id);
        const target = hop && await newest(hop);
        if (!target) { if (led) delete led.further; break; }
        const tc = await figma.variables.getVariableCollectionByIdAsync(target.variableCollectionId);
        // By its slug (modeNamed), as the store's own reader (tokens.cjs) takes it:
        // one collection's `Dark` is another's `dark`, and an exact match alone
        // fell through to the target's FIRST mode, a Light value written into the
        // Dark map, well-formed and wrong.
        // (a target with no mode of that name, a single-mode primitives collection, is read at its default mode)
        const tm = tc ? (modeNamed(tc.modes, mode.name, tc.name) || tc.modes.find((m) => m.modeId === tc.defaultModeId) || tc.modes[0]) : null;
        // (and where the first hop leads, 0.151.0: Figma takes that collection's mode from the layer that uses the
        // variable (plugin-api.d.ts, resolveForConsumer), so the value here holds for the mode it was read at alone. The
        // variable, its collection and that mode by Figma's own ids, the collection's entry by its name, and how many
        // modes it has, since this payload may hold no entry of it: a reader takes
        // the layer's mode of it instead, and follows that entry's own alias on from there. `further`, 0.155.0: the
        // collections of several modes the value crosses after that one, which only the chain read here says; none, [])
        if (!ref) { ref = target.name; led = { id: target.id, collection: tc ? entryName(tc, await localNamesOf()) : null, collectionId: target.variableCollectionId, ...(tc && tm && { modeId: tm.modeId, modes: tc.modes.length, further: [] }) }; }
        else if (led && led.further && tc && tc.modes.length > 1) led.further.push(entryName(tc, await localNamesOf()));
        raw = tm ? target.valuesByMode[tm.modeId] : undefined;
      }
      const motion = v.resolvedType === 'EASING' || v.resolvedType === 'TIMING';
      types[v.name] = v.resolvedType;
      out[v.name] = raw && typeof raw === 'object' && 'r' in raw ? colour(raw) : isComposed(raw) ? await composedOf(raw) : motion ? exactly(raw) : raw;
      if (ref && led) { alias[v.name] = ref; aliasTo[v.name] = led; }
    }
    return { values: out, alias, aliasTo, described, hidden, keys, scopes, codeSyntax, types };
  }

  say('reading variables');
  /** @type {Map<string, Set<string>>} the variables a component binds, by their collection's id, that collection's list lacks */
  const unlistedIn = new Map();
  // Every collection, every mode, under Figma's own names. Read once here and
  // reused for the legacy keys below, so nothing is fetched twice.
  /** @type {Record<string, { modes: string[], defaultMode?: string, values: Record<string, unknown>, alias: Record<string, unknown>, aliasTo: Record<string, any>, descriptions: Record<string, string>, hidden?: string[], keys?: Record<string, string>, scopes?: Record<string, string[]>, codeSyntax?: Record<string, Record<string, string>>, extends?: string }>} */
  const byName = {};
  // and the collections of another library whose variables the components bind (a component file whose colours, spaces
  // and radii live in a foundations file has none local), marked remote: a name a local one holds is that one
  const ids = await boundVariableIds(), others = new Map(), joined = /** @type {Record<string, number>} */ ({}), here = new Set(collections.map((c) => c.name)), localIds = new Set(collections.map((c) => c.id));
  let n = 0; const libs = new Set();
  for (const i of ids) {
    // counted: a large library binds thousands, each fetched on its own, and a still window reads as hung
    // (each one: a lookup Figma is slow to answer waits a few seconds, and the count says which)
    // (the first of another library's makes Figma load that library, and Figma, this window with it, stops until it
    // has: said before asking, and a moment given for the window to show it, since nothing can be said during. Only
    // where a window shows it: a run with none (HEADLESS: the Bridge, the cloud) waits on no timer of its own, since a
    // Figma window out of sight fires chained timers once a minute (Chromium's intensive wake-up throttling): 75 such
    // pauses held a library's tokens read past the Bridge's ten minutes, 2026-12-07)
    const lib = i.includes('/') && i.split('/')[0];
    if (lib && !libs.has(lib)) { libs.add(lib); say('Figma pauses to load a library it uses', n++, ids.size); if (!HEADLESS) await new Promise((r) => setTimeout(r, 50)); }
    else say('reading the variables the components use', n++, ids.size);
    // (a collection id, from a layer's mode: asked as it is; a variable id, its collection when remote)
    const isCol = i.startsWith('VariableCollectionId:');
    const v = isCol ? null : await variable(i).catch((e) => refusedRead(`variable ${i}`, e, ids.by.get(i)));
    // (each collection asked once, and one never answered counted once)
    const cid = isCol ? i : v && v.remote ? v.variableCollectionId : null;
    const skip = timedOut > 2;
    if (cid && !cols.has(cid)) cols.set(cid, await answered(() => figma.variables.getVariableCollectionByIdAsync(cid)).then((x) => (x === MISSED ? (gaveUp(cid, 'collection', skip), null) : x), (e) => refusedRead(`collection ${cid}`, e, ids.by.get(i))));
    const c = cid ? cols.get(cid) : null;
    // (two of them under one name, one library's collection and another's: each kept, their variables joined below)
    // (a hidden variable, or a whole collection, that Figma's list of a remote collection's variables leaves out: its
    // collection reads 0 where a variable names it as its own, so the variable is kept by what binds it)
    if (c && !isCol && !localIds.has(c.id) && !c.variableIds.includes(i)) unlistedIn.set(c.id, (unlistedIn.get(c.id) || new Set()).add(i));
    // (a collection of another library a local one's name also holds: kept apart, under its own name below)
    if (c && !localIds.has(c.id) && !(others.get(c.name) || []).some((x) => x.id === c.id)) others.set(c.name, [...(others.get(c.name) || []), c]);
  }
  // (another library's collection under a name a local one holds is kept apart from it, as its own entry named
  // `<name> (remote)`: the local's modes, values and build stay as they were, and a reader looking a variable up finds
  // the remote's by its own name. Only the variables the components bind: the rest of a collection a local one's name
  // shadowed repeats names other collections hold, and the build prefixes a name two collections hold, renaming tokens)
  // (the copies of one library's collection under one name, the one imported last first, so the first-held rule below
  // keeps its names and modes whichever the walk met first; different libraries' collections keep the order bound)
  for (const [name, cs] of others) {
    const byKey = new Map(); for (const c of cs) byKey.set(c.key, [...(byKey.get(c.key) || []), c]);
    others.set(name, [...byKey.values()].flatMap((g) => g.sort((a, b) => (later(a.id, b.id) ? -1 : later(b.id, a.id) ? 1 : 0))));
  }
  // (each remote variable key's id imported last, among the variables the components bind and every copy's list: fixed
  // before any value is read, so no read's order adds to it; `newest` adds the variable's own collection's list. A copy
  // neither bound nor listed by a bound copy, one reached only through an alias, is known by its own list alone: still
  // one answer per read, though not the file's last import where an unbound earlier copy is the only one aliased)
  /** @param {Map<string, string>} into @param {Iterable<string>} list */
  const note = (into, list) => { for (const id of list) { const k = keyOfId(id); if (k && (!into.has(k) || later(id, into.get(k)))) into.set(k, id); } return into; };
  const lastOf = note(new Map(), ids);
  for (const cs of others.values()) for (const c of cs) note(lastOf, c.variableIds);
  // (each list indexed once, and each variable answered once: a scan of its list per variable, mode and hop took 5 s on
  // one collection of 5 000, reviewed)
  /** @type {Map<string, Map<string, string>>} */ const listOf = new Map();
  /** @type {Map<string, any>} */ const newer = new Map();
  /** A remote variable as the copy of its library imported last holds it; a local one, or one no later copy is known of, as it is. @param {any} v */
  async function newest(v) {
    const k = v && v.remote ? keyOfId(v.id) : null;
    if (!k) return v;
    if (newer.has(v.id)) return newer.get(v.id);
    if (!listOf.has(v.variableCollectionId)) { const c = await collectionOf(v.variableCollectionId); listOf.set(v.variableCollectionId, note(new Map(), (c && c.variableIds) || [])); }
    const mine = /** @type {Map<string, string>} */ (listOf.get(v.variableCollectionId)).get(k), all = lastOf.get(k);
    const best = [mine, all].reduce((b, i) => (i && later(i, b) ? i : b), v.id);
    const got = best === v.id ? v : await variable(best);
    const out = got && got.key === v.key ? got : v;
    newer.set(v.id, out);
    return out;
  }
    /** @type {[string, any, any[]][]} */
  const todo = [...collections.map((c) => /** @type {[string, any, any[]]} */ ([c.name, c, []])), ...[...others].map(([n, cs]) => /** @type {[string, any, any[]]} */ ([entryName(cs[0], here), cs[0], cs.slice(1)]))];
  for (const [key, c, rest] of todo) {
    // its default mode by name: the base a token build writes on :root. A reader took the first mode it listed, and
    // the DTCG files are named, so sorted, by mode: one library's base was an accent theme, not Light
    const def = c.modes.find((m) => m.modeId === c.defaultModeId);
    // (and the collection by its id and key, each mode by its id, 0.135.0: a layer's mode and a binding's collection were
    // joined to it by name alone; `copies`, the ids of another import's or library's collection of that name joined in)
    const entry = { modes: c.modes.map((m) => m.name), ...(def && { defaultMode: def.name }), values: {}, alias: {}, aliasTo: {}, descriptions: {}, ...(c.remote && { remote: true }),
      id: c.id, ...(c.key && { key: c.key }), modeIds: Object.fromEntries(c.modes.map((m) => [m.name, m.modeId])), ...(rest.length && { copies: rest.map((o) => o.id) }) };
    // Which collection an extension extends, so a reader can say what it is.
    if (c.isExtension) {
      const parent = await figma.variables.getVariableCollectionByIdAsync(c.parentVariableCollectionId).catch((e) => refusedRead(`collection ${c.parentVariableCollectionId}`, e, `${c.name}, which extends it`));
      if (parent) entry.extends = parent.name;
    }
    for (const m of c.modes) {
      const r = await read(c, m.name, key !== c.name ? ids : null);
      entry.values[m.name] = r.values;
      entry.alias[m.name] = r.alias; entry.aliasTo[m.name] = r.aliasTo;
      // a description belongs to the variable, not the mode: every mode reads the same one
      entry.descriptions = r.described;
      if (r.hidden.length) entry.hidden = r.hidden;
      entry.keys = r.keys;
      entry.scopes = r.scopes;
      if (Object.keys(r.codeSyntax).length) entry.codeSyntax = r.codeSyntax;
      if (Object.keys(r.types).length) entry.types = r.types;
    }
    // (a second library's collection of the same name: its variables join, mode by mode name, a name the first holds
    // kept as the first's; a component binds either, and the walk names a binding by its variable's name alone)
    const held = new Set(Object.keys(entry.keys || {}));
    // (a mode matched by name, as an alias's is, under the first's spelling; a mode only one side has
    // holds only that side's variables)
    for (const o of rest) {
      for (const m of o.modes) {
      const r = await read(o, m.name, key !== c.name ? ids : null);
      const mn = (modeNamed(entry.modes.map((/** @type {string} */ x) => ({ name: x })), m.name, key) || m).name;
      if (!entry.modes.includes(mn)) { entry.modes.push(mn); entry.values[mn] = {}; entry.alias[mn] = {}; entry.aliasTo[mn] = {}; entry.modeIds[mn] = m.modeId; }
      for (const [k, v] of Object.entries(r.values)) if (!held.has(k)) { entry.values[mn][k] = v; if (k in r.alias) { entry.alias[mn][k] = r.alias[k]; entry.aliasTo[mn][k] = r.aliasTo[k]; } }
      entry.keys = entry.keys || {}; entry.scopes = entry.scopes || {};
      for (const [k, v] of Object.entries(r.keys)) if (!held.has(k) && !(k in entry.keys)) {
        entry.keys[k] = v; entry.scopes[k] = r.scopes[k];
        if (r.described[k]) entry.descriptions[k] = r.described[k];
        if (r.hidden.includes(k)) entry.hidden = [...(entry.hidden || []), k];
        if (r.codeSyntax[k]) entry.codeSyntax = { ...(entry.codeSyntax || {}), [k]: r.codeSyntax[k] };
        if (r.types[k]) entry.types = { ...(entry.types || {}), [k]: r.types[k] };
      }
      }
      // (a third of that name keeps the second's where they meet, values and keys alike)
      for (const k of Object.keys(entry.keys || {})) held.add(k);
    }
    if (key !== c.name || rest.length || unlistedIn.has(c.id)) joined[key] = Object.keys(entry.keys || {}).length;
    byName[key] = entry;
  }
  // (a collection kept apart keeps only the names no other collection holds, exactly: a name two hold is one variable to
  // a binding, recorded by name, and the build prefixes it in both, renaming tokens a project already uses (one library's
  // `--space-0` became `--spacing-2-space-0`); a name that only slugs alike (`⚠️ Space025`, `Space025`) is two, and the
  // build writes it once; an entry left with none is not stored, as when its name was shadowed)
  for (const [key, c] of todo) {
    const e = byName[key];
    if (key === c.name || !e) continue;
    const others = new Set(Object.entries(byName).filter(([k]) => k !== key).flatMap(([, x]) => Object.keys(x.keys || {})));
    for (const n of Object.keys(e.keys || {})) if (others.has(n)) {
      delete e.keys[n]; if (e.scopes) delete e.scopes[n]; if (e.descriptions) delete e.descriptions[n]; if (e.codeSyntax) delete e.codeSyntax[n]; if (e.types) delete e.types[n];
      for (const m of Object.keys(e.values)) { delete e.values[m][n]; if (e.alias[m]) { delete e.alias[m][n]; delete e.aliasTo[m][n]; } }
      if (e.hidden) e.hidden = e.hidden.filter((h) => h !== n);
    }
    joined[key] = Object.keys(e.keys || {}).length;
    if (e.hidden && !e.hidden.length) delete e.hidden;
    if (e.types && !Object.keys(e.types).length) delete e.types;
    // (a mode left with no variable, one of the other libraries' copies of the collection, is not kept: a build would write an empty file for it)
    for (const m of e.modes.filter((x) => !Object.values(e.values[x] || {}).some((y) => y !== undefined))) { e.modes = e.modes.filter((x) => x !== m); delete e.values[m]; delete e.alias[m]; delete e.aliasTo[m]; delete e.modeIds[m]; }
    if (e.modes.length && !e.modes.includes(e.defaultMode)) e.defaultMode = e.modes[0];
    if (!Object.keys(e.keys || {}).length) { delete byName[key]; delete joined[key]; }
  }
  /** @type {Record<string, number>} */ const collectionCounts = {};
  for (const c of collections) collectionCounts[c.name] = c.variableIds.length;
  // (two of one name: the variables recorded, a name both hold once)
  for (const [key, c] of todo.slice(collections.length)) if (byName[key]) collectionCounts[key] = joined[key] ?? c.variableIds.length;

  say('reading text styles');
  // a line height or letter spacing as a fraction of the font size, to four places: tools/shared/text-units.js's,
  // which test-text-units.mjs holds this copy to (Figma's sandbox imports nothing)
  /** @type {(o: { unit: string, value?: number } | null | undefined, fontSize?: number) => number | null} */
  const perFontSize = (o, fontSize) => (!o ? null : o.unit === 'PERCENT' ? +(o.value / 100).toFixed(4) : o.unit === 'PIXELS' && fontSize ? +(o.value / fontSize).toFixed(4) : null);
  const textStyles = [];
  // and the styles of another library the components' text uses (a component file whose type lives in a foundations
  // file has no local style), marked remote: a name a local one holds is that one
  const local = await figma.getLocalTextStylesAsync(), names = new Set(local.map((s) => s.name));
  const inside = (n) => { for (let p = n.parent; p; p = p.parent) if (p.type === 'COMPONENT' || p.type === 'COMPONENT_SET') return true; return false; };
  // (each style's text one that holds words, where any does: one with none says no font, and its style was dropped)
  const at = new Map();
  for (const t of storedPages().flatMap((pg) => pg.findAllWithCriteria({ types: ['TEXT'] }))) if (typeof t.textStyleId === 'string' && t.textStyleId && inside(t) && (!at.has(t.textStyleId) || (!at.get(t.textStyleId).characters.length && t.characters.length))) at.set(t.textStyleId, t);
  const textOf = new Map();
  const remote = /** @type {TextStyle[]} */ ((await Promise.all([...at.keys()].map(async (i) => { const s = await bounded('style', i, () => figma.getStyleByIdAsync(i)); if (s) textOf.set(s, at.get(i)); return s; }))).filter((s) => s && s.remote && !names.has(s.name) && names.add(s.name)));
  // (each family's metric read once a run, where a style needs it)
  /** @type {Map<string | undefined, [number, number] | null>} */
  const metrics = new Map();
  for (const s of [...local, ...remote]) {
    // (a remote style whose family is bound to that library's variable says its font is mixed: a text using it says which)
    // (its first character's font, read as a segment: a family the file lacks reads mixed from getRangeFontName, the segment still names it)
    const node = textOf.get(s), seg = node && node.characters.length ? node.getStyledTextSegments(['fontName'], 0, 1)[0] : null, first = seg ? seg.fontName : null;
    const font = typeof s.fontName === 'object' ? s.fontName : typeof first === 'object' && first ? first : { family: undefined, style: undefined };
    // (one whose font nothing here can tell, bound to a variable this file cannot resolve, is no style a build can write)
    if (s.remote && !font.family) continue;
    let lh, source, cut = false;
    if (s.lineHeight.unit === 'AUTO') {
      // the facts mode writes nothing: measuring draws a text on a scratch page, and no audit check reads a line height
      const m = typeof FACTS !== 'undefined' && FACTS ? { h: null, how: null } : await measureStyle(s, font), h = m.h;
      cut = m.how === 'timedOut';
      if (h !== null) { lh = +(h / s.fontSize).toFixed(4); source = m.how; }
      else {
        if (!metrics.has(font.family)) metrics.set(font.family, familyMetric(font.family));
        const px = autoLineAt(s.fontSize, metrics.get(font.family) || null);
        // (none the file's own text fixes: unmeasured, and the token build omits it and says so, never a guess)
        if (px !== null) { lh = +(px / s.fontSize).toFixed(4); source = 'metric'; } else { lh = null; source = 'unmeasured'; }
      }
    } else { lh = perFontSize(s.lineHeight, s.fontSize); source = 'style'; }
    textStyles.push({
      // its key, as each effect's: what another file imports it by (tools/component-contract/to-figma.mjs)
      name: s.name, key: s.key, ...(s.remote && { remote: true }), family: font.family, weight: font.style, size: s.fontSize,
      lineHeight: lh, lineHeightSource: source, ...(cut && { lineHeightTimedOut: true }),
      // In em, whichever unit the style uses, as the line height is: pixels
      // were sent raw beside percent as a fraction, and every reader took
      // both for em, so -0.5px read as -0.5em.
      letterSpacing: perFontSize(s.letterSpacing, s.fontSize),
      // its case and decoration, ORIGINAL and NONE included: a field left out reads as unknown, and a reading that ties two
      // styles narrows them by what code shows (from-code styleFor), which it could not while neither was recorded
      textCase: s.textCase || 'ORIGINAL', textDecoration: s.textDecoration || 'NONE',
      // the two spacings a style owns beside its line height: between the
      // paragraphs of a block, and between the items of a list. A designer
      // changed both on every Text style on 2026-09-06 and the snapshot
      // said nothing, because nothing here carried them. Always sent, 0
      // included, so a change back to nothing is a change the diff can see.
      paragraphSpacing: typeof s.paragraphSpacing === 'number' ? s.paragraphSpacing : 0,
      listSpacing: typeof s.listSpacing === 'number' ? s.listSpacing : 0,
      // The variables the style's fields are bound to, as Figma records them.
      // Readers guessed them from a naming convention (`<style>/size`) because
      // nothing here said; a binding that broke the convention went missing.
      bound: await textStyleBindings(s),
      // As the designer typed them, for documentation that shows the units the
      // file uses (130%, 24px, Auto); the fields above are converted for code.
      authored: { lineHeight: s.lineHeight, letterSpacing: s.letterSpacing },
      // The style's library key, so a documentation page can apply the style
      // itself to its sample text.
      key: s.key,
    });
  }

  // Colour styles: solids and linear gradients, stops as token names where
  // bound. The gradient angle comes from the handles (inverse of
  // gradientTransform, in the node's unit square), so a gradient drawn on a
  // wide frame reads as on a square one — the CSS side states the direction
  // it needs when that is not enough.
  const paintStyles = [];
  for (const ps of await figma.getLocalPaintStylesAsync()) {
    const paints = [], shown = ps.paints.filter((p) => p.visible !== false);
    for (const p of shown) {
      const [said] = await paintNames([p], true);
      // (a style is in no component, so a pattern of a layer has no path: said unread)
      if (p.type === 'PATTERN' && p.sourceNodeId && !said.source) unrecordedSeen.push(`${ps.name}.paints.sourceNodeId`);
      paints.push(typeof said === 'object' ? said : p.type === 'SOLID' ? { type: 'SOLID', color: said } : { type: p.type });
    }
    paintStyles.push({ name: ps.name, paints, bound: await paintStyleBindings(shown) });
  }

  const effects = [];
  // and the effect styles of another library the components use (a component file whose shadows live in a foundations
  // file has none local), marked remote, as its text styles are: a name a local one holds is that one
  const localFx = await figma.getLocalEffectStylesAsync(), fxNames = new Set(localFx.map((e) => e.name));
  // (read off the components on the pages a snapshot stores, as the variables they bind are: a whole-file search of
  // every layer, the round trip's drawing pages with it, crashed Figma on a large library, 2026-11-26)
  const { effectStyles: fxIds, by: fxBy } = await boundVariableIds();
  const remoteFx = /** @type {EffectStyle[]} */ ((await Promise.all([...fxIds].map((i) => bounded('style', i, () => figma.getStyleByIdAsync(i)).catch((e) => refusedRead(`style ${i}`, e, fxBy.get(i)))))).filter((e) => e && e.type === 'EFFECT' && e.remote && !fxNames.has(e.name) && fxNames.add(e.name)));
  for (const e of [...localFx, ...remoteFx]) {
    const layers = [];
    // (a blur layer has a radius and nothing else; it is sent so the style is documented whole, and a token build skips
    // it with a warning, as DTCG's shadow type cannot carry it)
    for (const x of e.effects.filter((y) => y.visible !== false)) layers.push(await effectLayer(x));
    effects.push({ name: e.name, key: e.key, ...(e.remote && { remote: true }), layers });
  }

  // (the names a binding records its collection for, from what was read: collectComponents reads them next)
  sharedNames = sharedOf(byName);
  return {
    _meta: {
      file: figma.root.name, fileKey: figma.fileKey, fileId: fileId(), snapshot: new Date().toISOString().slice(0, 10), plugin: VERSION,
      // Per collection, under its own name. The store computes the collection
      // LIST from the merged store — a two-file project's list is not this
      // file's — so sending one from here would be a second answer.
      collectionCounts: collectionCounts,
      lineHeightNote: 'AUTO line heights replaced with ratios measured from rendered single-line text nodes; CSS normal does not match Figma AUTO.',
      // the Auto line heights whose font measure the 4 s timeout cut (each says `lineHeightTimedOut`): the store refuses a
      // snapshot holding any, as it refuses one with a lookup unanswered
      ...(textStyles.some((x) => x.lineHeightTimedOut) && { lineHeightsTimedOut: textStyles.filter((x) => x.lineHeightTimedOut).length }),
      // The page list in the file's order: category headers (`🔷 INPUTS`),
      // dividers (`---`) and component pages, so a reader can group
      // components the way the file does (figma-standard rule 11).
      // The scratch page this run makes for its own renders is not the
      // file's: it reached a docs site's category list once, between being
      // created and removed.
      pages: storedPages().map((p) => p.name),
      // how many components each of those pages holds, a set once, in the same order (0.153.0): a page of none was told
      // from one of some by its name. Null for a page Figma refuses to read, never 0
      pageComponents: storedPages().map(componentsOn),
    },
    // Every collection, every mode, under Figma's own names.
    collections: byName,
    textStyles,
    paintStyles,
    effects,
  };
}

// ---- node trees --------------------------------------------------------------
// One tree per variant, or per screen frame: what a parity probe needs — box,
// layout, strokes per side and alignment, fills as token names, text style,
// effect. Instances are named, not descended: their spec is their component's.
// screens walk their instances whole (a screen IS an instance of its screen
// component); the library walks only what an override touched
let walkWhole = false;
/* How deep the walk reads: a library's component at 12 levels; a screen at 32, since a screen built as an instance of a
   template holds the library's components inside the template's layers (a job card's tags sat at 12 and were never read,
   their words drawn back as the library's samples, 2026-12-11). */
let depthCap = 12;
// Where a reader says the library recorded an instance's layers (WHOLE_AT, a tree's name → the places, in the tree as
// recorded, of its instances that held layers): a drawing is read the same, `trail` being where the walk is in the tree
// it is recording (each layer's number among the recorded ones of its parent, the root's none) and `treeName` that tree
/** @type {Map<string, Set<string>> | null} */ let wholeAt = null;
/** @type {number[]} */ const trail = [];
let treeName = '';

/* The plugin's release, sent in every payload's `_meta.plugin`, so a reader
   can tell "this field was not recorded then" from "no layer had it then":
   the store graded the first rotation, opacity or shadow a library ever drew
   as nothing, because the field was recorded nowhere in the older snapshot
   (review of 2 October 2026, round 4). Kept equal to package.json by
   tests/test-walk.mjs. */
const VERSION = '0.155.4';

/**
 * An instance sized as its component `v` is drawn: resized only where it is
 * off the component's size, and, where the component has auto layout, each
 * axis's sizing set to the component's, resized or not, so a boolean flipped
 * after re-hugs what it leaves on each axis the component hugs, as the
 * component would. It holds whatever resize() does to the sizing modes
 * (figma-fact:resize-pins-fixed-sizing). Used by the flipped trees and the
 * dark previews. Tested by tests/test-walk.mjs.
 * @param {InstanceNode} inst
 * @param {ComponentNode} v
 */
function sizedLike(inst, v) {
  if (inst.width !== v.width || inst.height !== v.height) inst.resize(v.width, v.height);
  if (v.layoutMode && v.layoutMode !== 'NONE') { inst.primaryAxisSizingMode = v.primaryAxisSizingMode; inst.counterAxisSizingMode = v.counterAxisSizingMode; }
}

/** @type {string[]} */
const unrecordedSeen = [];
// (every one, once: 200 met and 40 sent were all until 0.152.0, the rest lost with nothing said)
const leftUnrecorded = () => [...new Set(unrecordedSeen)];

/*
 * A boolean-flipped variant, walked as the frame detachInstance() would leave, without detaching: a detach left Figma's
 * publish dialog counting two components of one library modified after a snapshot that saved nothing (0.111.0), and a
 * snapshot changes nothing in the file. What the detached frame recorded, the live instance records the same way:
 *  - the root as a FRAME, its own fields and children walked as a frame's (walk's `asFrame`);
 *  - each child's place among all its parent's children, hidden ones counted, so hidden sublayers are handed over for
 *    the walk (skipInvisibleInstanceChildren off, put back after);
 *  - a slot stays a SLOT, as detaching turned it into a frame and the walk had to put it back;
 *  - each instance inside it carries the overrides its component's own layer holds (overridesOf): Figma lists on a
 *    nested instance only what was overridden on it directly, never what it inherits, and inside a detached frame the
 *    component's overrides were the instance's own.
 * Tested by tests/test-walk.mjs.
 */
/** @type {any} */ let liveRoot = null;
/* The component a flipped tree is an instance of, `within` (the variant, never its whole set): a counterpart's full
   address is one of its own layers, found among them before Figma is asked for it by id. Figma's desktop app left such a
   lookup unanswered for good (a library's data table header cell's resizer, `I4547:163224;43292:32019`, answered at once
   by a walk of its host, never by getNodeByIdAsync), and the drawn set's walk and its snapshot were refused for it
   (2026-12-08). Found by its address, never by listing the variant: an address `I<a>;<b>;<c>` is layer a among the
   variant's own (no instance entered), then `I<a>;<b>` among a's own, and so on; each step reads only the layers of one
   component. Listing every layer of the variant, hidden instance children among them, once per tree took a 41-component
   library's dropdown menu walk from 10 s to 494 s (0.123.0, 2026-12-08). */
/** @type {any} */ let liveWithin = null;
/** @param {any} n @param {string} want a layer among n's own, entering no instance below n; with `slots`, an instance's
    slots too, whose content its component places keeps its own bare id (the walk's slot counterparts, 0.112.0), read
    only where n's own hold none of it, a review found */
const amongOwn = (n, want, slots = false, inside = false) => {
  for (const c of ('children' in n && n.children) || []) {
    if (!inside && c.id === want) return c;
    const h = c.type === 'INSTANCE' ? (slots ? amongOwn(c, want, true, true) : null) : amongOwn(c, want, slots, inside && c.type !== 'SLOT');
    if (h) return h;
  }
  return null;
};
/** @param {any} within @param {string} id */
const ownLayer = (within, id) => {
  if (within.id === id) return within;
  const seg = id.startsWith('I') ? id.slice(1).split(';') : [id];
  let at = amongOwn(within, seg[0]) || amongOwn(within, seg[0], true);
  // (the address as the component holds it: a slot's content placed in a nested instance there keeps the slot in its id,
  // I<host>;<slot>;<item>, where an instance of the component names it without, I<inst>;<host>;<item>, probed live on
  // a library's page header, 2026-12-10; read as no layer, it was asked of Figma by id, which never answered)
  const real = [seg[0]];
  for (let i = 1; at && i < seg.length; i++) {
    if (at.type !== 'INSTANCE') { at = null; break; }
    const want = `I${[...real, seg[i]].join(';')}`;
    let next = amongOwn(at, want) || amongOwn(at, want, true);
    if (!next) { const s = slotted(at, seg[i]); if (s) { real.push(s.slot); next = s.node; } }
    real.push(seg[i]); at = next;
  }
  return at;
};
/* A slot's content in instance `inst`'s own layers (no instance below it entered) whose id is its slot's and `last`:
   { node, slot (the slot's own last segment) }, or null. Anywhere in the slot, no instance in it entered: content
   wrapped in a frame there keeps the same address, the frame left out of it (I<host>;<slot>;<item>, an instance of
   the component I<inst>;<host>;<item>), probed live (2026-12-10, review); read among the slot's own children alone it
   was no layer, and Figma was asked for it by id. */
/** @param {any} inst @param {string} last */
const slotted = (inst, last) => {
  /** @param {any} n @param {string} want @returns {any} */
  const within = (n, want) => {
    for (const c of ('children' in n && n.children) || []) {
      if (c.id === want) return c;
      if (c.type !== 'INSTANCE') { const h = within(c, want); if (h) return h; }
    }
    return null;
  };
  /** @param {any} n @returns {any} */
  const look = (n) => {
    for (const c of ('children' in n && n.children) || []) {
      if (c.type === 'SLOT') { const k = within(c, `${c.id};${last}`); if (k) return { node: k, slot: c.id.split(';').pop() }; }
      if (c.type !== 'INSTANCE') { const h = look(c); if (h) return h; }
    }
    return null;
  };
  return look(inst);
};
/** @param {string} id */
const counterpartById = async (id) => (liveWithin && ownLayer(liveWithin, id)) || nodeById(id);
/** @param {InstanceNode} inst @param {any} [within] the component it is an instance of */
async function flippedWalk(inst, within = null) {
  const was = figma.skipInvisibleInstanceChildren;
  figma.skipInvisibleInstanceChildren = false; liveRoot = inst; liveWithin = within; layerIds = new Map();
  try { return await walk(inst, 0, undefined, false, true); } finally { figma.skipInvisibleInstanceChildren = was; liveRoot = null; liveWithin = null; }
}
/* An instance's overrides, by the ids its counterparts have in the component. Inside a flipped variant (liveRoot),
   what a detach would make its own: its counterpart's (the component's layer, `I<root>;5:6;7:8` → `I5:6;7:8`,
   `I<root>;5:6` → `5:6`, or the nearest shorter address below), those the root holds on it or below it, and its own,
   each layer's fields merged; listed
   in one pinned order, its own id first, then the rest by id, each layer's fields sorted (Figma's order for a
   detached copy cannot be read without detaching). Anywhere else its own, as Figma lists them. */
/** @param {any} n @returns {Promise<{ id: string, list: { id: string, overriddenFields: string[] }[], cp: any }>} */
async function overridesOf(n) {
  const pre = liveRoot && 'I' + liveRoot.id + ';';
  if (!pre || typeof n.id !== 'string' || !n.id.startsWith(pre)) return { id: n.id, list: n.overrides, cp: null };
  const back = (/** @type {string} */ id) => {
    if (!id.startsWith(pre)) return id;
    const rest = id.slice(pre.length).split(';');
    return rest.length === 1 ? rest[0] : 'I' + rest.join(';');
  };
  // The counterpart is the layer `back` names; where Figma has none there, the nearest shorter address holding an
  // instance of the same name: an instance placed in a nested instance's slot belongs to the component, not to the
  // nested one, so its layer is not under the nested instance's address. A flipped tree read such an instance's
  // overrides as none and dropped its layers, where the unflipped variant recorded them (one library's tab bar item in
  // a header's tabs slot, 0.112.0).
  /** @type {any} */ let cp = null;
  let self = back(n.id);
  // Every shorter address ending in the layer's own id, longest first, those keeping the outer hosts first:
  // `A;B;C`, then `A;C`, `B;C`, then `C` (a slot two hosts down is `A;C`, whose overrides are the component's).
  const segs = n.id.slice(pre.length).split(';'), last = segs.length - 1;
  /** @type {number[][]} */ const picks = [];
  for (let mask = (1 << last) - 1; mask >= 0; mask--) picks.push([...segs.keys()].filter((i) => i === last || (mask >> i) & 1));
  const outer = (/** @type {number[]} */ x, /** @type {number[]} */ y) => { for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; };
  picks.sort((x, y) => (y.length - x.length) || outer(x, y));
  for (const pick of picks) {
    const rest = pick.map((i) => segs[i]), at = rest.length === 1 ? rest[0] : 'I' + rest.join(';');
    /** @type {any} */ let hit = null;
    try { hit = await counterpartById(at); } catch (e) { refusedRead(`layer ${at}`, e, fieldAt(n, 'the component it is placed in')); }
    if (hit && hit.type === 'INSTANCE' && (pick.length === segs.length || hit.name === n.name)) { cp = hit; self = typeof hit.id === 'string' ? hit.id : at; break; }
  }
  const fromRoot = (liveRoot.overrides || []).filter((/** @type {any} */ ov) => ov.id === n.id || ov.id.startsWith(n.id + ';'));
  // every live id at or below this instance is said at the counterpart's address, so one layer is one entry (its own id,
  // which holds a slot the instance's address leaves out, ownLayer: the address the component's own walk records)
  const here = (/** @type {string} */ id) => (id === n.id ? self
    : id.startsWith(n.id + ';') ? 'I' + self.replace(/^I/, '') + ';' + id.slice(n.id.length + 1) : back(id));
  /** @type {Map<string, Set<string>>} */ const by = new Map();
  for (const ov of [...((cp && cp.overrides) || []), ...[...fromRoot, ...n.overrides].map((ov) => ({ ...ov, id: here(ov.id) }))]) {
    const id = ov.id;
    if (!by.has(id)) by.set(id, new Set());
    for (const f of ov.overriddenFields) /** @type {Set<string>} */ (by.get(id)).add(f);
  }
  const ids = [...by.keys()].sort((a, b) => (a === self ? -1 : b === self ? 1 : a < b ? -1 : a > b ? 1 : 0));
  return { id: self, list: ids.map((id) => ({ id, overriddenFields: [.../** @type {Set<string>} */ (by.get(id))].sort() })), cp };
}

/* Whether an instance holds a nested instance of another component than its counterpart in the instance's main `mc` (a
   variant switched on it, or a swap): Figma lists no such change in any instance's `overrides`, the enclosing ones' or
   its own (figma-fact:nested-variant-not-in-overrides), so an instance read through its overrides alone was its main's
   layers, the counterpart's variant in place of the one it holds (one library's multi-select dropdown read with its
   menu's single-select items, both in the library and in its drawing, 2026-12-10). Each shown instance below `n`, at
   any depth, against the layer its address names in `mc` (`I<n>;<a>;<b>` → `I<a>;<b>`, ownLayer); one with no
   counterpart there (a slot's content) is not compared. One whose component one of the instance's own instance-swap
   properties sets (its `componentPropertyReferences.mainComponent` names a key of `cps`, figma-fact:swap-property-names-its-key) is not compared either: the
   instance's props already say that swap and a reader applies it, so opening it read an icon swapped by property as
   another component, its layers at the instance's size against the main's at its own (one library's list item's reveal
   button and a rail's nav items, both in the drawing alone, the rail's readback past its time, 2026-12-10). Its own
   layers are still compared, against the component the property chose. */
/** @param {any} n @param {any} mc @param {Record<string, any>} [cps] the instance's own component properties */
async function swappedInside(n, mc, cps = {}) {
  if (!mc || typeof n.id !== 'string') return false;
  const pre = (n.id.startsWith('I') ? n.id : 'I' + n.id) + ';';
  const byProp = (/** @type {any} */ c) => { try { const k = c.componentPropertyReferences && c.componentPropertyReferences.mainComponent; return !!(k && k in cps); } catch (e) { refusedRead(fieldAt(c, 'componentPropertyReferences'), e); return false; } };
  /** @type {Map<string, any>} */ const mains = new Map();
  const mainNode = async (/** @type {any} */ x) => {
    if (!mains.has(x.id)) mains.set(x.id, (await mainOf(x)) || null);
    return mains.get(x.id);
  };
  const mainId = async (/** @type {any} */ x) => { const m = await mainNode(x); return m ? m.id : null; };
  /** @param {any} x */
  const inside = async (x) => {
    for (const c of ('children' in x && kidsOf(x)) || []) {
      // (one a swap property sets is not compared, its own layers are, against the component the property chose: a
      // variant switched inside it is in no props and no overrides either, probed live, 2026-12-10, review)
      if (c.type === 'INSTANCE' && byProp(c)) { const m = await mainNode(c); let own = {}; try { own = c.componentProperties || {}; } catch (e) { refusedRead(fieldAt(c, 'componentProperties'), e); } if (m && await swappedInside(c, m, own)) return true; continue; }
      if (c.type === 'INSTANCE' && typeof c.id === 'string' && c.id.startsWith(pre)) {
        const rest = c.id.slice(pre.length).split(';'), cp = ownLayer(mc, rest.length === 1 ? rest[0] : 'I' + rest.join(';'));
        if (cp && cp.type === 'INSTANCE') { const [a, b] = [await mainId(c), await mainId(cp)]; if (a && b && a !== b) return true; }
      }
      if (await inside(c)) return true;
    }
    return false;
  };
  return inside(n);
}

/* Annotation categories by id, read once a run: a note names its category
   (Development, Interaction, Accessibility, Content), not an id. */
let noteCategories = null;
/** @param {SceneNode} n */
async function notesOf(n) {
  if (!('annotations' in n) || !n.annotations || !n.annotations.length) return null;
  if (!noteCategories) {
    noteCategories = new Map();
    try { for (const c of await timed('notes', figma.annotations.getAnnotationCategoriesAsync())) noteCategories.set(c.id, c.label); } catch (e) { refusedRead('annotation categories', e, fieldAt(n, 'annotations')); }
  }
  const out = n.annotations
    .map((a) => ({ text: (a.labelMarkdown || a.label || '').trim(), ...(a.categoryId && noteCategories.get(a.categoryId) && { category: noteCategories.get(a.categoryId) }), ...(a.properties && a.properties.length && { properties: a.properties.map((p) => p.type) }) }))
    .filter((a) => a.text || a.properties);
  return out.length ? out : null;
}

/*
 * A screen's instance layer carries the notes its main component's layer holds: Figma keeps an
 * annotation on the layer it was written on, so a rule pinned once on a template's header never
 * reached the screens built on it (2026-11-10). The counterparts are the layer's id without its
 * first part, then without each next one (`I15:2054;1:2433;1:850` → `I1:2433;1:850` → `1:850`),
 * the notes of every one gathered nearest first, a text said twice kept once. One counts only
 * when it is a local component's layer (a library's copy says what its own snapshot says) and
 * carries the layer's own name, so a part renamed or swapped under a new name takes nothing.
 * Each note says the component it came from. Screens runs only. A layer inside a library
 * instance has no local counterpart (checked 2026-11-10), so a note there is not read.
 */
const sourceSeen = new Map();
/** @param {SceneNode} n */
async function componentNotesOf(n) {
  if (!walkWhole || typeof n.id !== 'string' || !n.id.startsWith('I')) return null;
  const segs = n.id.slice(1).split(';');
  /** @type {any[]} */
  const got = [];
  for (let k = 1; k < segs.length; k++) {
    const rest = segs.slice(k), id = rest.length === 1 ? rest[0] : 'I' + rest.join(';');
    if (!sourceSeen.has(id)) {
      /** @type {any} */
      let src = null;
      try { src = await counterpartById(id); } catch (e) { refusedRead(`layer ${id}`, e, fieldAt(n, 'annotations')); }
      let notes = null;
      let c = src && src.parent;
      while (c && c.type !== 'COMPONENT') c = c.parent;
      const owner = c && c.parent && c.parent.type === 'COMPONENT_SET' ? c.parent : c;
      const own = src && owner && !owner.remote && (await notesOf(src));
      if (own) {
        const from = c ? componentName(owner) : null;
        notes = own.map((x) => (from ? { ...x, from } : x));
      }
      sourceSeen.set(id, src ? { name: src.name, notes } : null);
    }
    const hit = sourceSeen.get(id);
    // the name is compared on every layer, not once per counterpart: a swapped part shares the id
    if (hit && hit.notes && hit.name === n.name) for (const x of hit.notes) if (!got.some((g) => g.text === x.text)) got.push(x);
  }
  return got.length ? got : null;
}

/* One of Figma's own objects as JSON keeps it: JSON has no Infinity (a layout grid's Auto count) and would store null, so
   it is kept as the word. */
/** @param {unknown} v */
const plainOf = (v) => JSON.parse(JSON.stringify(v, (_, x) => (x === Infinity ? 'Infinity' : x)));

/* Whether an instance has none of what its component paints there, every paint emptied or hidden: said as an empty list,
   where a layer that never had any says nothing (0.145.0). */
/** @param {any} n @param {'fills' | 'strokes'} kind */
async function cleared(n, kind) {
  if (n.type !== 'INSTANCE') return false;
  const mc = /** @type {any} */ (await mainOf(n));
  return !!mc && Array.isArray(mc[kind]) && (await paintNames(mc[kind], kind === 'strokes')).length > 0;
}
/* What REST alone says of a layer, on the layers rest-walk.mjs builds from its answer: Figma's own have no such property
   (@figma/plugin-typings 1.142.0), so it is never read of one, only asked whether it is there (0.147.1). */
/** @param {any} n @param {'scrollBehavior' | 'fixedChildrenStated'} k */
const restSays = (n, k) => (k in n ? n[k] : undefined);
/* Whether a layer is one of those its frame keeps in place while it scrolls: null where that cannot be told. REST says it
   of the layer itself; the plugin counts them from the end of all the frame's layers, hidden ones among them, which an
   instance hands over only while skipInvisibleInstanceChildren is off, so their ids are read then and the layer found by
   its own (figma-fact:fixed-children-are-the-last). */
/** @param {any} n @returns {boolean | null} */
const staysPut = (n) => {
  const word = restSays(n, 'scrollBehavior');
  if (word) return word === 'FIXED';
  const at = n.parent, count = at && at.numberOfFixedChildren;
  if (!count) return false;
  const was = figma.skipInvisibleInstanceChildren;
  /** @type {string[]} */ let ids;
  if (was) figma.skipInvisibleInstanceChildren = false;
  try { ids = at.children.map((/** @type {any} */ c) => c.id); } finally { if (was) figma.skipInvisibleInstanceChildren = was; }
  return count > ids.length || !ids.includes(n.id) ? null : ids.slice(-count).includes(n.id);
};
/* A layer's prototype reactions: each trigger and its actions as Figma gives them, a layer they lead to by `placeOf` and a
   variable, collection or mode by its name, never one file's own id (0.146.0). What is named by neither is left out, its
   key kept in `reactionsUnread` for `unrecorded` to say. `action` is Figma's older word for the first of `actions`. (0.145.0) */
/** @type {Record<string, string>} */ const NAMED_AS = { destinationId: 'destination', variableId: 'variable', variableCollectionId: 'collection', variableModeId: 'mode' };
/** @type {WeakMap<object, string[]>} */ const reactionsUnread = new WeakMap();
/** @param {any} n @returns {Promise<any[]>} */
async function reactionsOf(n) {
  /** @type {Set<string>} */ const unread = new Set();
  const named = async (/** @type {any} */ x) => {
    if (Array.isArray(x)) { const all = []; for (const y of x) all.push(await named(y)); return all; }
    if (!x || typeof x !== 'object') return x;
    /** @type {[string, unknown][]} */ const kept = [];
    for (const [k, v] of Object.entries(x)) {
      if (v === undefined) continue;
      if (k !== 'id' && !/Id$/.test(k)) { kept.push([k, await named(v)]); continue; }
      const as = k === 'id' && x.type === 'VARIABLE_ALIAS' ? 'variable' : NAMED_AS[k];
      if (as && v === null) { kept.push([as, null]); continue; }
      if (!v) continue;
      let got = null;
      if (as === 'destination') got = await placeOf(n, v);
      else if (as === 'variable') { const it = await variable(v); got = it && noted(it); }
      else if (as) {
        const c = x.variableCollectionId ? await collectionOf(x.variableCollectionId) : null;
        const m = as === 'mode' && c ? c.modes.find((/** @type {any} */ y) => y.modeId === v) : c;
        got = m && m.name;
      }
      if (as && got) kept.push([as, got]); else unread.add(k);
    }
    return Object.fromEntries(kept);
  };
  const list = [];
  for (const r of Array.isArray(n.reactions) ? n.reactions : []) list.push(await named({ trigger: r.trigger, actions: r.actions || (r.action ? [r.action] : []) }));
  reactionsUnread.set(list, [...unread]);
  return list;
}
/* A face's variable font axes as Figma states them, by tag in one order (FontName.variationSettings, 0.148.0), none for a
   static font. One the family has (figma.getFontFamilyVariationAxes) and the face leaves out, as `opsz` can be
   (figma-fact:axes-beside-the-style-name), is null: no value stated. A family Figma does not know adds none,
   and that refusal is said by the run and on the text (`unread.fontName`, 0.150.1). */
/** @param {any} f @param {any} n the text @param {any} o its record @returns {{ variationSettings?: Record<string, number | null> }} */
function axesOf(f, n, o) {
  const own = f && f.variationSettings, api = /** @type {any} */ (figma);
  if (!own || !Object.keys(own).length) return {};
  /** @type {string[]} */ let has = [];
  if (typeof api.getFontFamilyVariationAxes === 'function') try { has = api.getFontFamilyVariationAxes(f.family) || []; } catch (e) { sayUnread(o, 'fontName', e); refusedRead(`font axes of ${f.family}`, e, fieldAt(n, 'fontName')); }
  return { variationSettings: Object.fromEntries([...new Set([...Object.keys(own), ...has])].sort().map((k) => [k, typeof own[k] === 'number' ? round(own[k]) : null])) };
}
/* The fields a text's parts can differ in, but for their fills (`fillRanges`), each as a text layer records it (0.145.0). */
const SPAN = (/** @type {any} */ v) => (v.unit === 'AUTO' ? 'auto' : round(v.value) + (v.unit === 'PERCENT' ? '%' : ''));
/** @type {Record<string, (v: any, n: any, o: any) => any>} */
const RUN_FIELDS = {
  textStyleId: async (v) => ({ textStyle: (await styleName(v)) || 'literal' }), fontSize: (v) => ({ fontSize: round(v) }), fontName: (v, n, o) => ({ fontFamily: v.family, fontStyle: v.style, ...axesOf(v, n, o) }), fontWeight: (v) => ({ fontWeight: v }),
  lineHeight: (v) => ({ lineHeight: SPAN(v) }), letterSpacing: (v) => ({ letterSpacing: SPAN(v) }), textCase: (v) => ({ textCase: v }), textDecoration: (v) => ({ textDecoration: v }), textWrapStyle: (v) => ({ textWrapStyle: v }),
  paragraphSpacing: (v) => ({ paragraphSpacing: round(v) }), paragraphIndent: (v) => ({ paragraphIndent: round(v) }), listSpacing: (v) => ({ listSpacing: round(v) }),
  hyperlink: (v) => ({ hyperlink: { type: v.type, value: v.value } }), openTypeFeatures: (v) => (Object.keys(v).length ? { openTypeFeatures: { ...v } } : {}),
};
/* What a text says as figma.mixed that no part's record holds, or, for its features and its link, none where its parts read
   the same: with RUN_FIELDS, every text property typed `| figma.mixed` on https://developers.figma.com/docs/plugins/api/TextNode/
   (read 2026-12-23). */
const MIXED_UNREAD = ['leadingTrim', 'openTypeFeatures', 'hyperlink', 'textDecorationStyle', 'textDecorationOffset', 'textDecorationThickness', 'textDecorationColor', 'textDecorationSkipInk'];
/** A text's parts with what each alone has, where they differ in more than their fills; null where they do not. @param {any} n @param {any} o */
async function runsOf(n, o) {
  if (typeof n.getStyledTextSegments !== 'function') return null;
  // (parts of two styles, one of them none: that part says its size and face, as a text with no style does)
  const keys = Object.keys(RUN_FIELDS).filter((k) => typeof n[k] === 'symbol' || (typeof n.textStyleId === 'symbol' && k.startsWith('font')));
  if (!keys.length) return null;
  const runs = [];
  for (const s of n.getStyledTextSegments(keys)) {
    const run = { start: s.start, end: s.end };
    for (const k of keys) if (s[k] !== null && s[k] !== undefined) Object.assign(run, await RUN_FIELDS[k](s[k], n, o));
    runs.push(run);
  }
  return new Set(runs.map(({ start, end, ...has }) => JSON.stringify(has))).size > 1 ? runs : null;
}

/* A layer's stroke, as the walk records it on any frame and on a component set (one owner, 0.108.0): its paints, the
   weight of each side, its alignment and whether it takes room in an auto layout. */
/** @param {any} n @param {Record<string, unknown>} o */
async function strokeOf(n, o) {
  if ('strokes' in n && Array.isArray(n.strokes) && (n.strokes.length || await cleared(n, 'strokes'))) {
    o.strokes = await paintNames(n.strokes, true, n);
    o.strokeSides = 'strokeTopWeight' in n
      ? [n.strokeTopWeight, n.strokeRightWeight, n.strokeBottomWeight, n.strokeLeftWeight]
      : [clean(n.strokeWeight), clean(n.strokeWeight), clean(n.strokeWeight), clean(n.strokeWeight)];
    o.strokeAlign = n.strokeAlign;
    // Whether an inside stroke SHRINKS the box or is drawn over it. Two nodes
    // in one library disagreed — a text field's stroke took its pixel from the
    // inner frame, a list's did not — and without the flag a comparison has to
    // map both to a CSS border and be two pixels wrong on one of them.
    if ('strokesIncludedInLayout' in n) o.strokesInLayout = n.strokesIncludedInLayout;
    // its colour style by name, its miter limit off Figma's default and its varying width (0.145.0). The default is 4: the
    // REST API's strokeMiterAngle is "By default" 28.96 degrees (figma/rest-api-spec api_types.ts), and an SVG miter
    // limit, which Figma's is, is 1 / sin(angle / 2)
    const line = await styleName(n.strokeStyleId); if (line) o.strokeStyle = line;
    if (typeof n.strokeMiterLimit === 'number' && round(n.strokeMiterLimit) !== 4) o.strokeMiterLimit = round(n.strokeMiterLimit);
    // (UNIFORM is Figma's word for a stroke of one width, given on every plain stroke: figma-fact:a-plain-stroke-has-a-uniform-width-profile)
    if (n.variableWidthStrokeProperties && n.variableWidthStrokeProperties.widthProfile !== 'UNIFORM') o.variableWidthStrokeProperties = plainOf(n.variableWidthStrokeProperties);
  }
  // …and on a frame with no stroke of its own where its auto layout includes strokes: the setting lays its stroked
  // children out too under Legacy auto layout only (a divider's line 1 down in a frame 1 high:
  // figma-fact:line-stroke-room-not-drawable; under Latest it draws nothing, spec.cjs strokeEffect), and read only off
  // a stroked node it was lost (0.104.0)
  else if (n.strokesIncludedInLayout === true && 'layoutMode' in n && n.layoutMode !== 'NONE') o.strokesInLayout = true;
}
/* A layer's minimum and maximum sizes, where it has any (a frame's and a component set's, 0.108.0). */
/** @param {any} n @param {Record<string, unknown>} o */
function sizeLimits(n, o) {
  if (!('minWidth' in n)) return;
  if (n.minWidth) o.minWidth = n.minWidth; if (n.maxWidth) o.maxWidth = n.maxWidth;
  if (n.minHeight) o.minHeight = n.minHeight; if (n.maxHeight) o.maxHeight = n.maxHeight;
}

// An instance Figma has not built yet hands over no children while skipInvisibleInstanceChildren is on, visible ones
// included: a placed icon and switch were recorded empty in some variants though REST lists their layers. One read with
// the flag off builds them; it is put back at once, and the walk drops the hidden ones as everywhere.
/** @param {any} n */
const kidsOf = (n, f = figma) => {
  // (each child's visibility read while the flag is off: once it is back on, a hidden sublayer read with it off is no
  // node Figma knows, and reading it throws "does not exist")
  const k = 'skipInvisibleInstanceChildren', off = !n.children.length && f[k];
  if (off) f[k] = false;
  try { return n.children.filter(isShown); } finally { if (off) f[k] = true; }
};
/* Whether a layer is drawn: a sublayer Figma lists but no longer has (an instance's, read across a change of
   skipInvisibleInstanceChildren) is not, rather than stopping the snapshot; any other failure still stops it. */
/** @param {SceneNode} c */
const isShown = (c) => { try { return c.visible !== false; } catch (e) { if (!/not exist/.test(message(e))) throw e; } };
/** A frame's auto layout as the walk records it, on a layer or on a component set (0.102.0), none where it has none.
    @param {any} n @returns {Record<string, unknown>} */
function autoLayout(n) {
  /** @type {Record<string, unknown>} */ const o = {};
  if (!('layoutMode' in n) || n.layoutMode === 'NONE') return o;
  o.layout = n.layoutMode; o.pad = [n.paddingTop, n.paddingRight, n.paddingBottom, n.paddingLeft];
  o.gap = clean(n.itemSpacing); o.wrap = n.layoutWrap === 'WRAP';
  // the spacing between wrapped lines, where Figma sets one apart from
  // itemSpacing; listed as recorded under `gap` until 0.49.0, which it
  // never was. Null is "the same as items", and is recorded as that value:
  // left out, a reader had nothing to hold a wrapped row's line spacing to,
  // and the unrecorded check skips a null (review of 2 October 2026,
  // round 3, S14).
  if (o.wrap) o.crossGap = typeof n.counterAxisSpacing === 'number' ? clean(n.counterAxisSpacing) : o.gap;
  // …and how those lines share the frame's room, where not AUTO (0.145.0)
  if (o.wrap && n.counterAxisAlignContent && n.counterAxisAlignContent !== 'AUTO') o.counterAxisAlignContent = n.counterAxisAlignContent;
  // Figma's grid layout (layoutMode GRID): its tracks, each column and row's count, gap and sizes (a FIXED track its px,
  // a FLEX its share), which a grid of cards is laid out by; only GRID was recorded before 0.132.0, and nine cards drawn
  // back in one row, four columns wide on the design (report 99ac9c48)
  if (n.layoutMode === 'GRID') {
    const sizes = (xs) => (Array.isArray(xs) ? xs.map((t) => ({ type: t.type, ...(typeof t.value === 'number' && { value: clean(t.value) }) })) : undefined);
    o.grid = { columns: n.gridColumnCount, rows: n.gridRowCount, columnGap: clean(n.gridColumnGap), rowGap: clean(n.gridRowGap), columnSizes: sizes(n.gridColumnSizes), rowSizes: sizes(n.gridRowSizes),
      // whether it adds its own rows, and whether its layers flow into its cells (0.145.0), each off Figma's default alone
      ...(n.gridAutoTracks && n.gridAutoTracks !== 'NONE' && { gridAutoTracks: n.gridAutoTracks }), ...(n.gridItemsPositioning && n.gridItemsPositioning !== 'MANUAL' && { gridItemsPositioning: n.gridItemsPositioning }) };
  }
  // canvas stacking, first on top: which of two overlapping children paints over the other (0.62.0)
  if (n.itemReverseZIndex) o.firstOnTop = true;
  o.align = n.primaryAxisAlignItems + '/' + n.counterAxisAlignItems;
  return o;
}
/* A layer's node id as the walk records it: anywhere but a flipped tree, Figma's own; inside one (liveRoot), its
   counterpart's in the component, the root the variant's own. Built from the layer's own last segment and its nearest
   instance or slot above it, as the component addresses it (ownLayer, slotted): under the root, or a slot of the
   root's, the bare segment (`I<root>;5:6` → `5:6`); under a nested instance, that instance's address and the segment
   (`I5:6;7:8`); under a slot of a nested instance, the slot's address and the segment (`I5:6;<slot>;7:8`), where the
   instance's own address leaves the slot out (`I<root>;5:6;7:8`) and read as text named no layer (review, 0.135.0).
   A layer whose parents Figma does not give is read as its address less the root's. None where Figma gives none. */
/** @type {Map<string, string | null>} */ let layerIds = new Map();
/** @param {any} n @returns {string | null} */
const layerId = (n) => {
  if (typeof n.id !== 'string') return null;
  if (!liveRoot) return n.id;
  if (n === liveRoot || n.id === liveRoot.id) return liveWithin && typeof liveWithin.id === 'string' ? liveWithin.id : n.id;
  const pre = 'I' + liveRoot.id + ';';
  if (!n.id.startsWith(pre)) return n.id;
  if (layerIds.has(n.id)) return /** @type {string | null} */ (layerIds.get(n.id));
  const last = n.id.split(';').pop();
  let id;
  if (!n.parent) { const rest = n.id.slice(pre.length).split(';'); id = rest.length === 1 ? rest[0] : 'I' + rest.join(';'); }
  else {
    let a = n.parent;
    while (a && a !== liveRoot && a.id !== liveRoot.id && a.type !== 'SLOT' && a.type !== 'INSTANCE') a = a.parent;
    const up = !a || a === liveRoot || a.id === liveRoot.id ? null : layerId(a);
    id = !up ? last : a.type === 'INSTANCE' ? 'I' + up.replace(/^I/, '') + ';' + last : up.startsWith('I') ? up + ';' + last : last;
  }
  layerIds.set(n.id, id);
  return id;
};
/** @param {SceneNode} n @param {number} depth @param {number} [at] its place among all its parent's children, none inside an instance @param {boolean} [inInstance] @param {boolean} [asFrame] an instance walked as the frame it would detach to (flippedWalk) @returns {Promise<Record<string, unknown>>} */
async function walk(n, depth, at, inInstance = false, asFrame = false) {
  /** @type {Record<string, unknown>} */
  const o = { name: n.name, type: asFrame ? 'FRAME' : n.type, w: exact(n.width), h: exact(n.height) };
  // Its node id (0.135.0): a hidden layer was addressed by its name and place, a flipped tree's layer by its path and
  // name, and a layer inside an instance by its name and which of its same-named siblings it is, each a guess where two
  // match. Inside a flipped tree, the component's own layer's id (layerId); inside an instance, Figma's
  // `I<instance>;<layer>`, whose last segment is the layer's id in the innermost component that holds it (its main's,
  // one instance down; a nested instance's own component's, two or more down).
  const id = layerId(n);
  if (id) o.id = id;
  // (a screen's table of the variables its layers record by name starts at its root, varsSeen; a set's, at the set)
  if (depth === 0 && walkWhole) varsSeen = new Map();
  // where the layer sits in its parent: alignment inside a box is what a
  // size-only comparison cannot see (a menu centred instead of packed right)
  // n.x/n.y is the origin of the node's own transform, which for a rotated
  // layer is not where the eye sees it: the disclaimer icosphere is stored at
  // 587 in a 402 frame and drawn at 164. Every consumer has to reason about
  // that, and two of them reasoned differently — one waived x as "the visual
  // right edge", another matched x directly and was also right, because the
  // adjustment depends on the angle. So a rotated layer also carries the box
  // the eye sees, in the same coordinates, and nothing downstream has to
  // derive it. absoluteBoundingBox is Figma's own answer for that box.
  if (depth > 0) {
    o.x = exact(n.x); o.y = exact(n.y);
    // Its place among all its parent's children, hidden ones counted (0.83.0), handed down by the parent's loop: two
    // layers two booleans show, both hidden by default, are each walked alone at the same visible place, and only this
    // says which comes first. None inside an instance, whose hidden children Figma does not hand over
    // (skipInvisibleInstanceChildren).
    if (typeof at === 'number') o.index = at;
    // What a reader sees turned, which is not the layer's rotation: Figma
    // turns an image fill inside its frame with its own transform, and a
    // layer rotated 180 around a fill rotated 180 shows the asset upright.
    // The disclaimer hero shipped upside down because only the layer's
    // rotation was recorded, and a rotation is invisible to every other
    // property — the box, the fills and the effects all measure the same.
    if ('fills' in n && Array.isArray(n.fills)) {
      const img = n.fills.find((f) => f.type === 'IMAGE' && f.imageTransform);
      if (img) {
        const [[a, b], [c, d]] = img.imageTransform;
        const deg = Math.round((Math.atan2(b, a) * 180) / Math.PI);
        if (deg) o.fillRotation = deg;
      }
    }
    // (a turn the walk's rounding reads as none is none: a float's 1e-14 left over from a turn and back recorded
    // rotation 0 and a visual box, 2026-11-30)
    if (turned(n) && n.absoluteBoundingBox && n.parent && 'absoluteBoundingBox' in n.parent && n.parent.absoluteBoundingBox) {
      const b = n.absoluteBoundingBox, p = n.parent.absoluteBoundingBox;
      o.visual = { x: exact(b.x - p.x), y: exact(b.y - p.y), w: exact(b.width), h: exact(b.height) };
    }
  }
  Object.assign(o, autoLayout(n));
  if ('layoutSizingHorizontal' in n) o.sizing = n.layoutSizingHorizontal + '/' + n.layoutSizingVertical;
  // a layer in a grid: its cell, by the row and column it starts at and how many each it spans (0.132.0)
  // (a span is recorded only as the API gives it: the typings state no default (GridChildrenMixin), so a missing one is
  // never written as 1; a reader counts it as a gap. No-guess, toolkit-standard §D 15; round-trip, 2026-12-14)
  try { if (n.parent && n.parent.layoutMode === 'GRID' && n.layoutPositioning !== 'ABSOLUTE' && typeof n.gridRowAnchorIndex === 'number') o.cell = { row: n.gridRowAnchorIndex, column: n.gridColumnAnchorIndex, ...(typeof n.gridRowSpan === 'number' && { rowSpan: n.gridRowSpan }), ...(typeof n.gridColumnSpan === 'number' && { columnSpan: n.gridColumnSpan }), ...(n.gridChildHorizontalAlign && n.gridChildHorizontalAlign !== 'AUTO' && { alignX: n.gridChildHorizontalAlign }), ...(n.gridChildVerticalAlign && n.gridChildVerticalAlign !== 'AUTO' && { alignY: n.gridChildVerticalAlign }) }; } catch (e) { unreadOn(n, o, 'cell', e); }
  if ('layoutPositioning' in n && n.layoutPositioning === 'ABSOLUTE') o.absolute = true;
  // how a layer no auto layout places follows its parent's size (a focus ring stretched round its button, a spinner
  // kept at its centre), left out at Figma's default, pinned top left (0.61.0)
  const placed = o.absolute || !(n.parent && 'layoutMode' in n.parent && n.parent.layoutMode !== 'NONE');
  if (placed && n.type !== 'COMPONENT' && n.constraints && (n.constraints.horizontal !== 'MIN' || n.constraints.vertical !== 'MIN')) o.constraints = n.constraints.horizontal + '/' + n.constraints.vertical;
  sizeLimits(n, o);
  if ('cornerRadius' in n && clean(n.cornerRadius) !== 0) {
    o.radius = clean(n.cornerRadius) === 'mixed' && 'topLeftRadius' in n
      ? [n.topLeftRadius, n.topRightRadius, n.bottomRightRadius, n.bottomLeftRadius] : clean(n.cornerRadius);
    // a vector's corners are its vertices', which a mixed radius does not say: each rounded vertex's own, [x, y, radius]
    // in its network's coordinates, so a drawing rounds the same corners (an arrow's tip read "mixed" and was drawn
    // square, 0.107.0)
    if (o.radius === 'mixed' && n.type === 'VECTOR') {
      try {
        const vs = (n.vectorNetwork && n.vectorNetwork.vertices) || [];
        const round3 = vs.filter((v) => typeof v.cornerRadius === 'number' && v.cornerRadius > 0).map((v) => [round(v.x), round(v.y), round(v.cornerRadius)]);
        if (round3.length) o.vertexRadii = round3;
      } catch (e) { unreadOn(n, o, 'vectorNetwork', e); }
    }
  }
  // Corner smoothing (Figma's "squircle") and a mask layer: both change what
  // is drawn and neither has a plain CSS equivalent, which is exactly what a
  // build has to be told. Recorded since 0.33.0 — without them the
  // component-validator's snapshot path reported those classes silent while
  // its live reader saw them.
  if ('cornerSmoothing' in n && n.cornerSmoothing) o.smoothing = round(n.cornerSmoothing);
  // (and which kind of mask, 0.145.0: one by brightness read as one by alpha)
  if ('isMask' in n && n.isMask) { o.mask = true; if (n.maskType) o.maskType = n.maskType; }
  // the ratio its size is locked to, and its layout grids as Figma lists them (0.145.0)
  if (n.targetAspectRatio) o.targetAspectRatio = { x: exact(n.targetAspectRatio.x), y: exact(n.targetAspectRatio.y) };
  if (Array.isArray(n.layoutGrids) && n.layoutGrids.length) o.layoutGrids = plainOf(n.layoutGrids);
  if ('opacity' in n && n.opacity !== 1) o.opacity = round(n.opacity);
  // A designer's Dev Mode annotation: behaviour no measurement can see ("if
  // logged into one account, this item is read-only"). Recorded since 0.58.0
  // with its category, so the store can list a note that is new or changed
  // and a build reads it beside the layer it is pinned to.
  // its own first, then those its main component's layer holds (screens runs, 0.71.0)
  const mine = (await notesOf(n)) || [];
  const notes = [...mine, ...((await componentNotesOf(n)) || []).filter((x) => !mine.some((m) => m.text === x.text))];
  if (notes.length) o.notes = notes;
  // Which numbers are tokens. A padding of 16 and Spacing/16 measure the same;
  // only the binding says whether the design decided it or someone typed it.
  const bound = await numberBindings(n);
  if (bound) o.bindings = bound;
  // and which collection a bound name came from, where another collection holds the name too (0.96.0)
  const from = await bindingCollections(n);
  if (from) o.collections = from;
  // which mode of a collection the layer is set to, where it is set (a component's small variant at Mobile type)
  const modes = await modesOf(n, o);
  if (modes) o.modes = modes;
  if ('clipsContent' in n && n.clipsContent) o.clips = true;
  // which way it scrolls, how many of its layers stay put while it does, and its prototype reactions (0.145.0)
  if (n.overflowDirection && n.overflowDirection !== 'NONE') o.overflowDirection = n.overflowDirection;
  if (n.numberOfFixedChildren) o.numberOfFixedChildren = n.numberOfFixedChildren;
  // (and each of them by itself, 0.146.0: they are the last of the frame's layers, hidden ones counted, which this record
  // leaves out, so the count alone named the wrong ones: figma-fact:fixed-children-are-the-last)
  if (staysPut(n)) o.scrollBehavior = 'FIXED';
  // (one that sticks, by REST's word: the plugin has none, so `unrecorded` says it of the frame)
  else if (restSays(n, 'scrollBehavior') === 'STICKY_SCROLLS') o.scrollBehavior = 'STICKY_SCROLLS';
  if (n.reactions && n.reactions.length) o.reactions = await reactionsOf(n);
  // (NORMAL kept too, 0.145.0: a layer set to it blends its own layers apart from what lies under it, and one that passes
  // through, Figma's default, does not)
  // a blend mode and a dashed stroke both change what is drawn, and neither
  // was recorded
  if ('blendMode' in n && n.blendMode && n.blendMode !== 'PASS_THROUGH') o.blendMode = n.blendMode;
  if ('dashPattern' in n && Array.isArray(n.dashPattern) && n.dashPattern.length) o.dashed = n.dashPattern.map(round);
  // its export settings (0.135.0), each format with its size constraint (SCALE 2, WIDTH 100) and suffix: a drawing
  // left them off, unread. Figma exposes no scale factor on an export setting; its SCALE constraint is that
  if ('exportSettings' in n && Array.isArray(n.exportSettings) && n.exportSettings.length) o.exports = n.exportSettings.map((e) => ({ format: e.format, ...(e.constraint && { constraint: e.constraint.type, value: e.constraint.value }), ...(e.suffix && { suffix: e.suffix }) }));
  // a stroke's ends where they are not cut square (a rounded line), and an ellipse drawn as part of a circle or a ring
  // (a progress indicator at 50%), in degrees, left out where it is whole: neither was read, so a half circle drawn
  // back whole compared the same (0.62.0)
  if ('strokeCap' in n && typeof n.strokeCap === 'string' && n.strokeCap !== 'NONE' && Array.isArray(n.strokes) && n.strokes.length) o.strokeCap = n.strokeCap;
  // how it turns its corners where that is not Figma's default, MITER (0.144.0): MIXED where a vector's own corners
  // differ. An earlier walk recorded none, so its silence is no MITER
  if ('strokeJoin' in n && n.strokeJoin !== 'MITER' && Array.isArray(n.strokes) && n.strokes.length) o.strokeJoin = typeof n.strokeJoin === 'string' ? n.strokeJoin : 'MIXED';
  if (n.type === 'ELLIPSE' && n.arcData) {
    const a = n.arcData, deg = (r) => Math.round((r * 180) / Math.PI * 100) / 100;
    if (a.innerRadius || Math.abs(a.endingAngle - a.startingAngle - 2 * Math.PI) > 1e-6) o.arc = { start: deg(a.startingAngle), end: deg(a.endingAngle), inner: Math.round(a.innerRadius * 1000) / 1000 };
  }
  // A vector's outline, as a digest of its paths at the walk's rounding: a dot drawn back as a square of its size read
  // the same, since only its box was recorded (0.85.0). A digest, not the paths, which run to kilobytes in a glyph; the
  // fill rule is left out, as a closed path fills under either. One outline written two ways (a box closed twice) still
  // reads as two.
  // The paths themselves too, Figma's own vectorPaths at the walk's rounding, so a drawing draws the dot it was given and
  // not its box (0.86.0). Not inside an instance, whose drawing is its component's, and not past PATHS_CAP characters (a
  // large glyph's kilobytes): there only the outline is kept, and a drawing has its box to draw.
  if (n.type === 'VECTOR' && Array.isArray(n.vectorPaths) && n.vectorPaths.length) {
    // (the outline and the cap read the paths at two decimals, as before: a digest and a cap that moved with the extra digits
    // would call every stored vector changed, and keep fewer; the paths themselves are kept at `exact`)
    const at = (p, f) => String(p.data).replace(/-?\d*\.?\d+(e-?\d+)?/g, (x) => String(f(+x) + 0));
    const flat = n.vectorPaths.map((p) => at(p, round));
    o.outline = digest(flat.join('|'));
    if (!inInstance && flat.reduce((s, d) => s + d.length, 0) <= PATHS_CAP) o.paths = n.vectorPaths.map((p) => ({ windingRule: p.windingRule, data: at(p, exact) }));
  }
  // A mirror is not a turn. Figma keeps a flip in the matrix and reports it as
  // a rotation (a horizontal mirror reads -180), so a mirrored layer was
  // recorded upside down and its code's scaleX(-1) waived as a difference.
  // The flip is taken out of the matrix first, and what is left is the turn.
  if ('relativeTransform' in n && n.relativeTransform) {
    const [[a, c], [b, d]] = n.relativeTransform;
    if (a * d - b * c < 0) {
      const deg = (Math.atan2(b, -a) * 180) / Math.PI, read = round(deg) + 0;
      // a horizontal mirror turned 180 is a vertical one, which is how a
      // stylesheet says it (scaleY(-1))
      o.flip = Math.abs(read) === 180 ? 'y' : 'x';
      if (read && Math.abs(read) !== 180) o.rotation = exact(deg) + 0;
    } else if (turned(n)) o.rotation = turned(n);
  } else if (turned(n)) o.rotation = turned(n);
  if ('fills' in n && Array.isArray(n.fills)) { const f = await paintNames(n.fills, false, n); if (f.length || await cleared(n, 'fills')) o.fills = f;
    // (one switched off, apart from those painted, which every reader draws: where it lies in Figma's list, and its paint, 0.146.0)
    const off = [];
    for (const [at, p] of n.fills.entries()) if (p.visible === false) off.push({ at, paint: (await paintNames([switchedOn(p)], true, n))[0] });
    if (off.length) o.hiddenFills = off;
  }
  // A text whose words carry more than one fill (a count in dark, its total in grey) reads its fills mixed, and was
  // stored with no colour at all: drawn back in Figma's default black. Each run of one fill is recorded by where it
  // starts and ends, its paints and colour style named as a layer's are (0.131.0).
  else if (n.type === 'TEXT' && typeof n.fills === 'symbol' && typeof n.getStyledTextSegments === 'function') {
    const ranges = [];
    // (a run's own colour style named too, as a layer's is: a styled run draws with its style, not the raw paint)
    for (const seg of n.getStyledTextSegments(['fills', 'fillStyleId'])) { const f = await paintNames(seg.fills, false, n); const st = typeof seg.fillStyleId === 'string' && seg.fillStyleId ? await styleName(seg.fillStyleId) : null; ranges.push({ start: seg.start, end: seg.end, fills: f, ...(st && { fillStyle: st }) }); }
    // (the layer keeps no fills of its own: every reader of a layer's fills (a store's diff, a parity gate, an audit) reads
    // this text as before, colourless, and a reader of the runs reads fillRanges)
    if (ranges.length) o.fillRanges = ranges;
  }
  if ('fillStyleId' in n) { const fs = await styleName(clean(n.fillStyleId)); if (fs) o.fillStyle = fs; }
  await strokeOf(n, o);
  if ('effectStyleId' in n && n.effectStyleId) o.effect = await styleName(n.effectStyleId);
  // (only where one of them draws: a layer whose effects are all hidden draws none, as a reading of it shows, so it
  // records no effect, never a `literal` with no layers no reader could tell from one it lost)
  else if ('effects' in n && Array.isArray(n.effects) && n.effects.some((e) => e.visible !== false)) o.effect = 'literal';
  // WHAT the effects are, beside whether they came from a style. An inner
  // shadow, a shadow with spread, a background or progressive blur each cost
  // a build something different, and a style name says none of it.
  if ('effects' in n && Array.isArray(n.effects) && n.effects.length) {
    const kinds = n.effects.filter((e) => e.visible !== false).map((e) => e.type
      + (e.blurType === 'PROGRESSIVE' ? '_PROGRESSIVE' : '')
      + ((e.type === 'INNER_SHADOW' || e.type === 'DROP_SHADOW') && (e.spread || e.boundVariables?.spread) ? ':spread' : '')); // (bound counts as a spread, its variable 0 included: a colour re-bind stores 0, and the REST oracle cannot resolve the variable to tell)
    if (kinds.length) o.effects = kinds;
    // and with no style, each visible effect's values (effectLayer), in the order Figma lists them: a hidden one draws nothing
    if (o.effect === 'literal' && kinds.length) o.effectLayers = await Promise.all(n.effects.filter((e) => e.visible !== false).map((e) => effectLayer(e, n)));
  }
  if (n.type === 'TEXT') {
    // whole, so copy the design decides can be compared with what renders (cut
    // at 400 characters until 0.89.0, and the contract kept the cut copy)
    o.text = n.characters;
    o.textStyle = typeof n.textStyleId === 'symbol' ? 'mixed' : (await styleName(n.textStyleId)) || 'literal';
    // A text with no style has no name to say its size and face with, so they
    // are said as they are: the contract writes them as values, and code read
    // its browser's default 16px where nothing recorded the 12px drawn.
    // A variable font's text (its segments carry variationSettings) reads its
    // fontName as mixed in one face: the segments say the face, and only
    // where they all agree on it.
    /** @type {any} */ let f = n.fontName;
    if (typeof f === 'symbol' && typeof n.getStyledTextSegments === 'function') {
      // (a face at another weight of its axes is another face)
      const each = n.getStyledTextSegments(['fontName']).map((s) => s.fontName);
      f = new Set(each.map((x) => JSON.stringify([x.family, x.style, axesOf(x, n, o)]))).size === 1 ? each[0] : null;
    }
    // (a styled text's too, which its style gives)
    Object.assign(o, axesOf(f, n, o));
    if (o.textStyle === 'literal') {
      if (typeof n.fontSize === 'number') o.fontSize = round(n.fontSize);
      if (f && typeof f === 'object') { o.fontFamily = f.family; o.fontStyle = f.style; }
      // (its weight as a number, which a face's name does not give: 0.145.0)
      if (typeof n.fontWeight === 'number') o.fontWeight = n.fontWeight;
    }
    const runs = await runsOf(n, o);
    if (runs) o.styledTextSegments = runs;
    // Alignment inside the box, which the box itself cannot show: a heading
    // filling its container measures identically whether the words sit left
    // or centred, and the phone Disclaimer shipped centred against a frame
    // nobody could check. Every other visual difference this loop catches;
    // this one needed a person to notice.
    o.textAlign = n.textAlignHorizontal;
    // Fixed, height-growing or fully hugging: the difference between text
    // that reflows and text that clips, and the input half of every
    // truncation rule a build applies.
    if (n.textAutoResize) o.textAutoResize = n.textAutoResize;
    // Everything else a text layer can say that its style does not, and that
    // a reader can see: SMALL CAPS and UPPERCASE, an underline, where the
    // words sit in a taller box, and letter spacing or line height typed onto
    // the layer over the style's. Each of these renders and none of them was
    // recorded, so the check could not have caught one.
    // Truncation is a design decision the box cannot show: a title clipped to
    // one line with an ellipsis measures exactly like a title whose sample
    // text happens to fit, and the code wrapping it to two lines was waived
    // as "the sample is longer" because nothing recorded the intent.
    if (n.textTruncation && n.textTruncation !== 'DISABLED') o.truncate = n.textTruncation;
    if (typeof n.maxLines === 'number' && n.maxLines > 0) o.maxLines = n.maxLines;
    if (typeof n.paragraphSpacing === 'number' && n.paragraphSpacing > 0) o.paragraphSpacing = round(n.paragraphSpacing);
    if (typeof n.listSpacing === 'number' && n.listSpacing > 0) {
      o.listSpacing = round(n.listSpacing);
      // whether the text holds a list for that spacing to space (0.138.0): Figma's list spacing is "the spacing between
      // list items" (StyledTextSegment.listSpacing), and a range whose listOptions type is NONE is "plain text and is not
      // part of any list" (TextListOptions), developers.figma.com, read 2026-12-12. The one type every segment holds;
      // 'MIXED' where they differ; none recorded for a text with no characters, or a segment that names no type
      const segs = n.characters && typeof n.getStyledTextSegments === 'function' ? n.getStyledTextSegments(['listOptions']) : [];
      const each = segs.map((s) => s.listOptions && s.listOptions.type), types = [...new Set(each)];
      if (each.length && each.every((t) => typeof t === 'string')) o.listType = types.length === 1 ? types[0] : 'MIXED';
    }
    // its trim to the capitals, the OpenType features off their default and its link (0.145.0); one that differs between
    // parts of the text (a symbol) is said in `unrecorded`
    if (typeof n.leadingTrim === 'string' && n.leadingTrim !== 'NONE') o.leadingTrim = n.leadingTrim;
    if (n.openTypeFeatures && typeof n.openTypeFeatures === 'object' && Object.keys(n.openTypeFeatures).length) o.openTypeFeatures = { ...n.openTypeFeatures };
    if (n.hyperlink && typeof n.hyperlink === 'object') o.hyperlink = { type: n.hyperlink.type, value: n.hyperlink.value };
    if (n.textCase && n.textCase !== 'ORIGINAL') o.textCase = n.textCase;
    if (n.textDecoration && n.textDecoration !== 'NONE') o.textDecoration = n.textDecoration;
    // the decoration's own face, only where it differs from what Figma gives an underline (read on a fresh text node,
    // 2026-12-05: SOLID, AUTO offset and thickness, an AUTO colour, ink skipped), and the paragraph and wrap settings the
    // same way; each is the whole node's (a text with several ranges reads mixed, a symbol, and records none)
    const decorated = typeof n.textDecoration === 'string' && n.textDecoration !== 'NONE';
    if (decorated && n.textDecorationStyle && typeof n.textDecorationStyle === 'string' && n.textDecorationStyle !== 'SOLID') o.textDecorationStyle = n.textDecorationStyle;
    const length = (v) => (v && typeof v === 'object' && v.unit !== 'AUTO' && typeof v.value === 'number' ? round(v.value) + (v.unit === 'PERCENT' ? '%' : 'px') : undefined);
    if (decorated && length(n.textDecorationOffset)) o.textDecorationOffset = length(n.textDecorationOffset);
    if (decorated && length(n.textDecorationThickness)) o.textDecorationThickness = length(n.textDecorationThickness);
    const dc = n.textDecorationColor;
    if (decorated && dc && typeof dc === 'object' && dc.value && typeof dc.value === 'object' && dc.value.color) o.textDecorationColor = colour(dc.value.color, dc.value.opacity);
    if (decorated && n.textDecorationSkipInk === false) o.textDecorationSkipInk = false;
    if (typeof n.paragraphIndent === 'number' && n.paragraphIndent > 0) o.paragraphIndent = round(n.paragraphIndent);
    if (typeof n.textWrapStyle === 'string' && n.textWrapStyle !== 'AUTO') o.textWrapStyle = n.textWrapStyle;
    if (n.hangingPunctuation === true) o.hangingPunctuation = true;
    if (n.hangingList === true) o.hangingList = true;
    if (n.textAlignVertical && n.textAlignVertical !== 'TOP') o.textAlignVertical = n.textAlignVertical;
    const ls = n.letterSpacing, lh = n.lineHeight;
    if (ls && typeof ls === 'object' && ls.value) o.letterSpacing = round(ls.value) + (ls.unit === 'PERCENT' ? '%' : '');
    /*
     * A node's AUTO line height is recorded AS 'auto', not dropped.
     *
     * It used to be skipped entirely, so the field was simply absent — which
     * is indistinguishable from "not a text node" and from "an older
     * snapshot". `component-validator`'s W9 and A4 test `lineHeight ===
     * 'auto'` and therefore could never fire on stored input: 15 rows exist
     * from when the check ran live, 0 from every snapshot since, and the
     * class read as "checked and clean" while it was structurally unable to
     * answer. A text style's AUTO is measured to a ratio elsewhere and says
     * so in `lineHeightSource`; a NODE's has no such treatment, so the honest
     * record is the word itself.
     */
    if (lh && typeof lh === 'object') {
      if (lh.unit === 'AUTO') o.lineHeight = 'auto';
      else if (lh.value) o.lineHeight = round(lh.value) + (lh.unit === 'PERCENT' ? '%' : '');
    }
  }
  if (n.type === 'INSTANCE' && !asFrame) {
    const mc = await mainOf(n);
    // named as the library names the component (page namespace included),
    // so an instance of Graphic/Switch is not read as the Switch control
    const owner = mc && mc.parent && mc.parent.type === 'COMPONENT_SET' ? mc.parent : mc;
    o.instanceOf = mc ? componentName(owner) + (owner !== mc ? ' / ' + mc.name : '') : null;
    // (one on no page of the file, noted for collectComponents to walk: remoteMet; a flag that throws is said below)
    try {
      const met = wholeAt ? null : lentOf(mc);
      if (met && !remoteMet.has(met[0])) remoteMet.set(...met);
    } catch (e) { /* said where `foreign` is read */ }
    /*
     * The component's IDENTITY, beside its name.
     *
     * `instanceOf` is a display string, and every reader that tried to turn it
     * back into a component had to guess: cut at the first " / " and a
     * component genuinely named `Table - Cell / Fill` loses half its name
     * (42 components across two projects are named that way, and one library
     * lost 447 of its 4,873 edges to the cut); match by name and a project
     * that defines `Button` in both its web and its mobile library cannot say
     * which was placed (15 such names in one project).
     *
     * Neither is guessable from a string, and neither has to be: the main
     * component is in hand right here. `setKey` is the published key of the
     * SET where there is one, because that is what a reader addresses; `key`
     * is the variant's own. A local-only component has no key, so the id is
     * kept as the within-file fallback.
     */
    if (mc) {
      if (owner.key) o.instanceOfKey = owner.key;
      o.instanceOfId = owner.id;
      // how many variants another library's set has (0.153.0): no store of this file holds that set, so a reader asking
      // whether an instance shows one of many had nothing to count
      if (owner.type === 'COMPONENT_SET' && owner.remote) { try { o.instanceOfVariants = owner.children.length; } catch (e) { unreadOn(n, o, 'instanceOfVariants', e); } }
    }
    // an instance resized with the scale tool, its layers drawn at that factor (InstanceNode.scaleFactor), where it is
    // not 1 (0.135.0): unread, a drawing placed it at 1
    if (typeof n.scaleFactor === 'number' && n.scaleFactor !== 1) o.scaleFactor = exact(n.scaleFactor);
    /** @type {Record<string, unknown>} */ const props = {};
    // an instance of a set Figma holds in error throws as its set does: its props unread, the set said once
    let cps = {};
    try { cps = n.componentProperties; } catch (e) { const name = (owner || n).name; if (!unreadable.some((x) => x.name === name)) unreadable.push({ name, reason: message(e) }); }
    /** @type {Record<string, unknown>} */ const swaps = {};
    // each property's type, by Figma's own key, its id included (0.153.0): `props` holds the value alone, under the name
    // alone, so a text "true" read as a boolean, and of two properties of one name the last was kept. Those two have each
    // its value here too, by the same key (a swap's as `swapDefaults` has it: the name, the ids and keys)
    /** @type {Record<string, string>} */ const propTypes = {};
    /** @type {Record<string, unknown>} */ const propValues = {};
    const twin = (/** @type {string} */ k) => twinIn(Object.keys(cps), k);
    for (const k of Object.keys(cps)) {
      const cp = cps[k];
      propTypes[k] = cp.type;
      if (twin(k)) propValues[k] = cp.value;
      // an instance swap is a node id; the component's name is what a reader needs, and its key what a drawing imports
      // (`swaps`, by the property's name, 0.135.0: the name was the set's alone, its variant lost)
      if (cp.type === 'INSTANCE_SWAP' && typeof cp.value === 'string') {
        const sw = await swapOf(cp.value);
        props[bare(k)] = sw.name;
        if (sw.ref) swaps[bare(k)] = sw.ref;
        if (sw.ref && twin(k)) propValues[k] = { name: sw.name, ...sw.ref };
      } else props[bare(k)] = cp.value;
    }
    o.props = props;
    if (Object.keys(propTypes).length) o.propTypes = propTypes;
    if (Object.keys(propValues).length) o.propValues = propValues;
    if (Object.keys(swaps).length) o.swaps = swaps;
    // (its overrides, and inside a flipped variant its counterpart in the component, below)
    const ovs = await overridesOf(n);
    // a nested instance the component exposes (Figma's exposed instances): its props are the component's to pass on.
    // Inside a flipped variant Figma says none of the root's own nested instances is exposed, only the component's
    // layer does, so a flipped tree recorded none where its unflipped variant recorded one, and a drawing exposing it
    // read as a difference (a navigation rail's FAB in each tree with Show Menu off, 0.115.0): there its counterpart's
    try { if (n.isExposedInstance || (ovs.cp && ovs.cp.isExposedInstance === true)) o.exposed = true; } catch (e) { unreadOn(n, o, 'isExposedInstance', e); }
    // an instance is its component's spec — unless something inside it was
    // overridden, in which case the overridden layers are walked so the
    // override is in the snapshot rather than hidden behind the name. The
    // instance's own props, name and visibility are recorded on it already, so
    // those alone walk nothing; on a layer inside it they are what changed
    // there: a layer hidden, renamed or set to other props inside an instance
    // was read as its main's, every layer shown (2026-11-30)
    const own = ['componentProperties', 'name', 'visible'];
    // (a plugin's data is no override of how anything looks, wherever it is set: Figma lists it among an instance's
    // overridden fields, even once cleared, so a drawing's own mark on what it placed walked every icon it drew, each
    // read with its component's glyph and colour where the library's instance walked nothing (2026-12-02))
    const overrides = ovs.list.map((ov) => ({ id: ov.id, overriddenFields: ov.overriddenFields.filter((f) => f !== 'pluginData') }))
      .filter((ov) => ov.overriddenFields.some((f) => ov.id !== ovs.id || !own.includes(f)));
    // An instance whose component exposes nested instances is walked too,
    // override or none, so each exposed one inside is recorded as exposed
    // (the component's API): walked only where an override happened to exist,
    // a library's instance carrying a same-value fill override recorded its
    // menu item's shortcut exposed and a drawing's, carrying none, did not
    // (3 rows of one library's round trip, 0.106.0). Figma's own list, read
    // off the instance, never a guess from names.
    let exposing = false;
    try { exposing = Array.isArray(n.exposedInstances) && n.exposedInstances.length > 0; } catch (e) { unreadOn(n, o, 'exposedInstances', e); }
    // An instance whose props flip more than one boolean off its component's defaults is walked too: the store walks a
    // set's booleans one flipped at a time, so no variant it keeps holds these layers, and a reader had none to read
    // them from (a menu's rows in a slot, each showing its avatar and its caption: their layers read as missing in the
    // library and present in its drawing, 2026-12-08). Figma's own defaults, read off the component.
    let flips = 0;
    try { const defs = (owner && owner.componentPropertyDefinitions) || {}; for (const k of Object.keys(cps)) if (cps[k].type === 'BOOLEAN' && defs[k] && defs[k].defaultValue !== cps[k].value) flips++; } catch (e) { unreadOn(n, o, 'componentProperties', e); }
    // a screen is an instance of a screen component: walked whole, because
    // its layers are the page (a _Default screen with no override had none)
    // An instance whose main lives in another library is walked too, override or none: no snapshot of this library holds
    // that main, so a reader had no layers to read its insides from, and one side of a comparison recorded them (for an
    // override that happened to exist) while the other had none (a flag's icon, a page layout's logo and buttons: their
    // layers read as missing on one side, 2026-12-08). Figma's own flag, read off the main.
    // Bounded: FOREIGN_BUDGET layers a run inside such instances walked for that alone; past it one is left bare and said
    // (in `unreadable`, once a component), never cut silently. `foreign: true` marks the one walked for it, so the store
    // tells a snapshot taken before it apart by that mark alone.
    let foreign = false;
    try { foreign = !!(mc && mc.remote); } catch (e) { const name = (owner || n).name; if (!unreadable.some((x) => x.name === name)) unreadable.push({ name, reason: message(e) }); }
    // (not in a reading of a drawing, WHOLE_AT given: drawn into another file than the library, every one of the library's
    // own components is a remote main there, and the library's walk, whose mains were its own, opened none of them; one it
    // did open, another library's, WHOLE_AT names and asLibrary opens. A library's chevron icon read bare in its own walk
    // and with its glyph in the drawing, four components of one library, 2026-12-11)
    if (wholeAt) foreign = false;
    // An instance the library recorded the layers of, where a reader says so (WHOLE_AT) and this reading does not for
    // want of an override: the library's holds one a drawing never made (a same-value one Figma still lists), and its
    // layers read as none on the drawn side alone (a menu's list items and a form's checkboxes, 2026-12-09)
    const asLibrary = !!(wholeAt && wholeAt.has(treeName) && wholeAt.get(treeName).has(trail.join('.')));
    // An instance holding a nested instance of another component than its main's copy there is walked too: Figma lists
    // that change in no `overrides` (swappedInside). Asked only where nothing else opens it.
    // and one whose own instance-swap property is off its component's default (0.142.0; its variant's, by key, 0.142.1): the part it swaps is then another
    // component than its main's, and what Figma draws on that node (its clip, fills, strokes, radii) is read here, live,
    // by the walk's own recorders, never modelled from the swap (plugin-api.d.ts: swapComponent keeps overrides by
    // heuristics). A derive took the part's styling from the swapped-out component's walk, or named it a gap
    let swapOff = false;
    // (off its variant's own, not its set's: a set states one defaultValue per property (plugin-api.d.ts
    // componentPropertyDefinitions, "on this component set") while each variant may place another component in the layer
    // the property sets, and node ids differ between imports of one remote component; so the component the instance's
    // bound layer draws is compared by key with the one its main's bound layer draws, unread on either side: not off)
    const boundIn = (/** @type {any} */ x, /** @type {string} */ k) => { for (const c of ('children' in x && kidsOf(x)) || []) { try { if (c.type === 'INSTANCE' && c.componentPropertyReferences && c.componentPropertyReferences.mainComponent === k) return c; } catch (e) { refusedRead(fieldAt(c, 'componentPropertyReferences'), e); } if (c.type !== 'INSTANCE') { const f = boundIn(c, k); if (f) return f; } } return null; };
    const keyAt = async (/** @type {any} */ x) => { if (!x) return null; const m = await mainOf(x); return (m && m.key) || null; };
    try { const defs = (owner && owner.componentPropertyDefinitions) || {}; for (const k of Object.keys(cps)) { if (cps[k].type !== 'INSTANCE_SWAP' || !defs[k]) continue; const [a, b] = [await keyAt(boundIn(n, k)), await keyAt(mc && boundIn(mc, k))]; if (a && b && a !== b) { swapOff = true; break; } } } catch (e) { unreadOn(n, o, 'componentProperties', e); }
    const swapped = !(overrides.length || walkWhole || exposing || flips > 1 || asLibrary) && depth < depthCap && (swapOff || await swappedInside(n, mc, cps));
    const forForeign = foreign && !(overrides.length || walkWhole || exposing || flips > 1 || asLibrary || swapped);
    // another library's instance opened for its off-default swap alone spends the same budget (never marked `foreign`: a
    // reader takes a foreign layer as a container, and this one is read as the instance it is)
    const swapForeign = foreign && swapped && swapOff;
    if ((forForeign || swapForeign) && foreignLeft <= 0) { const name = componentName(owner); if (!unreadable.some((x) => x.name === name)) unreadable.push({ name, reason: `another library's component left bare: the run's ${FOREIGN_BUDGET} layers inside such instances were spent` }); }
    else if ((overrides.length || walkWhole || exposing || flips > 1 || foreign || asLibrary || swapped) && depth < depthCap) {
      // (`overrides` said wherever the library's instance says it, even of none the drawing has: it is what a reader tells an instance read through its overrides by)
      if (overrides.length || walkWhole || asLibrary) o.overrides = overrides.map((ov) => ov.overriddenFields.join(','));
      const kids = [];
      for (const c of kidsOf(n)) { trail.push(kids.length); try { kids.push(await walk(c, depth + 1, undefined, true)); } finally { trail.pop(); } }
      o.children = kids;
      const size = (x) => (x.children || []).reduce((a, c) => a + 1 + size(c), 0);
      if (forForeign) { o.foreign = true; foreignLeft -= size(o); } else if (swapForeign) foreignLeft -= size(o);
    }
    // An instance left bare whose main is one of the library's own icons: the store keeps no spec of an icon page's
    // components, so no reader had the colour its glyph is drawn in, and a holder's icon colour was measured nowhere (a
    // select's chevron, report c1c8926b). The one colour its main paints, recorded on it (0.134.0): `glyph`, beside it
    // `glyphCollection` where another collection holds that name (as `collections` says a layer's); a main painting more
    // than one, or none, records nothing. Read by the contract's mains (derive.cjs mainsFrom), never as the instance's own.
    // (a main whose remote flag throws is left as the rest of the walk leaves it: said in `unreadable` above)
    let local = false;
    try { local = !!mc && !mc.remote; } catch (e) { /* said above */ }
    const iconPage = !o.children && local && pageOf(mc);
    if (iconPage && isIconPage(iconPage)) {
      const g = await mainGlyph(mc);
      if (g) { o.glyph = g.name; if (g.collection) o.glyphCollection = g.collection; }
      // and whether the instance is at its set's own defaults (every variant prop at Figma's defaultValue): the props a
      // mark that states none draws it at, so a reading can hold such a mark to this colour alone (0.136.0)
      try {
        const defs = (owner && owner.componentPropertyDefinitions) || {};
        const axes = Object.keys(cps).filter((k) => cps[k].type === 'VARIANT');
        if (g && axes.length && axes.every((k) => defs[k] && defs[k].defaultValue === cps[k].value)) o.glyphAtDefault = true;
      } catch (e) { unreadOn(n, o, 'componentProperties', e); }
    }
    return o;
  }
  unrecordedSeen.push(...unrecorded(n, o));
  // (a layer with children past the cap is marked `cut`: its children were not read, never that it has none, so a reader
  // compares nothing below it and never takes what it lacks as hidden)
  if ('children' in n && depth >= depthCap && n.children.some(isShown)) o.cut = true;
  // (a whole screen's root says the cap it was walked to: a reader knows where an absent child is the walk's cut)
  if (depth === 0 && walkWhole) o.cap = depthCap;
  if ('children' in n && depth < depthCap) {
    const kids = [];
    for (const [i, c] of n.children.entries()) if (isShown(c)) { trail.push(kids.length); try { kids.push(await walk(c, depth + 1, inInstance ? undefined : i, inInstance)); } finally { trail.pop(); } }
    o.children = kids;
  }
  // …and is said on it once its layers are walked: each by id, key and collection's id (0.135.0)
  if (depth === 0 && walkWhole) { const vars = takeVars(); if (vars) o.variables = vars; }
  return o;
}

// A component is named by its set or itself, under its page when the page is
// not the component's own: the Graphic page's Switch is "Graphic/Switch".
/** @param {SceneNode} s */
const componentName = (s) => {
  let p = s.parent;
  while (p && p.type !== 'PAGE') p = p.parent;
  const pageName = p ? p.name.replace(/^\W+\s*/, '').trim() : '';
  // Trimmed on both sides before comparing. A leading space on a component's
  // name is invisible in the layers panel and made this test fail, so a set
  // called " List item - Selection" on a page of the same name came out as
  // "List item - Selection/ List item - Selection" — a doubled component in
  // every consuming repo, and a folder nobody could explain. The name is sent
  // trimmed too: a repo should not carry a typo it cannot see.
  const own = s.name.trim();
  // a private component's underscore is set aside on both sides: "_Label" on a page "_Label" is that page's own
  return own.replace(/^_/, '').indexOf(pageName.replace(/^_/, '')) === 0 ? own : pageName + '/' + own;
};

/*
 * What the project's context document says of this file, as the router answers kind() (projects.cjs fileSettings):
 * `iconPages` and `graphicPages` (page-name patterns), `darkModes` ({ collection: mode }, its tokens.modes), and
 * `dividerPage` and `screenSectionMember` (how a screens file's pages make sections, the house's rule unless the
 * project's). Empty with no router: each then falls to a reading of names, the house's for sections, a guess for the
 * rest, listed in the payload's `_meta.guessed`.
 */
/** @type {Record<string, any>} */
let fileSettings = {};
/** @type {Set<string>} */
const guessed = new Set();
/** @param {string} key @param {RegExp} byName */
const pageTest = (key, byName) => (/** @type {PageNode} */ page) => {
  if (fileSettings[key]) return new RegExp(fileSettings[key], 'u').test(page.name);
  const hit = byName.test(page.name);
  if (hit) guessed.add(`${key}: ${page.name} taken by its name; audit-settings pages.${key} says`);
  return hit;
};
// (the name an icon page has where nothing says: audit-lite copies it, as it reads a file no router speaks for)
const ICON_PAGE_NAME = /^\W*\s*(Icons?|Iconography)$/i;
const isIconPage = pageTest('iconPages', ICON_PAGE_NAME);
/* The collection's mode the dark previews take: the project's (`darkModes`); unsaid, the one mode named Dark, as the
   token build reads a Light/Dark axis, a guess said; none so named, or two, none, and said where a mode's name holds "dark". */
/** @param {{ name: string, modes: { name: string, modeId: string }[] }} c */
const darkModeOf = (c) => {
  const own = (fileSettings.darkModes || {})[c.name];
  if (own) {
    const named = modeNamed(c.modes, own, c.name) || null;
    if (!named) guessed.add(`darkModes: ${c.name} has no mode ${own}, or two that fit it, which audit-settings tokens.modes colorScheme.dark names, so no dark previews`);
    return named;
  }
  const darks = c.modes.filter((x) => modeSlug(x.name) === 'dark'), m = darks.length === 1 ? darks[0] : null;
  if (m) guessed.add(`darkModes: ${c.name}'s ${m.name} taken by its name; audit-settings tokens.modes colorScheme.dark says`);
  else if (c.modes.some((x) => /dark/i.test(x.name))) guessed.add(`darkModes: ${c.name} has no mode named Dark, or two, so no dark previews; say which in audit-settings tokens.modes colorScheme.dark`);
  return m;
};
/* How a screens file's pages make sections (snapshot-standard rule 24): a divider page ends one, a member page sits in
   the one above, any other page heads one. The plugin's own rule (a page of dashes and spaces alone, a leading dash)
   unless the router sends the project's (audit-settings pages dividerPage, screenSectionMember). */
const SECTIONS = { dividerPage: /^[-\s]+$/.source, screenSectionMember: /^\s*-/.source };
/** @param {string} name @returns {'divider' | 'member' | 'header'} */
const sectionRole = (name) => new RegExp(fileSettings.dividerPage || SECTIONS.dividerPage, 'u').test(name) ? 'divider'
  : new RegExp(fileSettings.screenSectionMember || SECTIONS.screenSectionMember, 'u').test(name) ? 'member' : 'header';
/* A scratch page ("Scratch" after any marker, alone or followed by a spaced dash, a colon or a bracket) holds
   trials, never the library: its components are not read and it is not in the page list
   (snapshot-standard rule 27). "Scratch card" and "Scratch-card" are a component's page. A run that names
   component ids reads them. A page to-figma draws on ("Round trip · <component>", payload.cjs DRAWING_PAGE) is one
   too: the store drops it anyway, and walking thirty of them made a large library's run crash Figma (2026-11-26).
   (Matched in any case, unlike the store's exact prefix: to-figma only ever writes the exact one.) */
const isScratchPage = (page) => /^(Round trip · |\W*Scratch(\s+[-–—]|\s*([:([]|$)))/i.test(page.name);
/* A graphic is an illustration, not a glyph: a raster or a drawing placed at a
   size, with no Size axis and no currentColor. It exports as a PNG because a
   graphic's fill is usually an image, and an SVG of an image is that image
   base64'd inside a wrapper nobody wants. */
const isGraphicPage = pageTest('graphicPages', /^\W*\s*Graphics?$/i);
/* How many visible solid fills and strokes inside an icon are not bound to a
   variable or a style: a glyph a consumer cannot recolour by token. Counted
   here because the SVG an icon exports as carries the colour and not where
   it came from. */
const unboundPaints = (node) => {
  let n = 0;
  const visit = (x) => {
    if (x.visible === false) return;
    for (const [kind, style] of [['fills', 'fillStyleId'], ['strokes', 'strokeStyleId']]) {
      const paints = Array.isArray(x[kind]) ? x[kind] : [];
      const bound = (x.boundVariables && x.boundVariables[kind]) || [];
      if (x[style]) continue;
      paints.forEach((p, i) => { if (p && p.type === 'SOLID' && p.visible !== false && !(p.boundVariables && p.boundVariables.color) && !bound[i]) n++; });
    }
    for (const c of x.children || []) visit(c);
  };
  visit(node);
  return n;
};
/* The variables an icon binds, on every layer of it as a component's are read (aliasesOn), each once ({ name, id, key,
   collectionId }); and `fill`, the first its visible solid fills and strokes bind, in drawing order: what an instance of it
   is drawn in until it is given a colour; the SVG it exports as carries the colour and not its token. One Figma does not
   answer is named by its id (0.150.1): passed over, the next layer's was said. One it refuses is said by the run too. */
const glyphPaints = async (node) => {
  /** @type {Set<string>} */ const ids = new Set();
  /** @type {string | null} */ let first = null;
  const visit = (x, shown) => {
    const drawn = shown && x.visible !== false;
    aliasesOn(x, ids);
    if (drawn) for (const kind of ['fills', 'strokes']) for (const p of Array.isArray(x[kind]) ? x[kind] : []) {
      if (!first && p && p.type === 'SOLID' && p.visible !== false && p.boundVariables && p.boundVariables.color) first = p.boundVariables.color.id;
    }
    for (const c of x.children || []) visit(c, drawn);
  };
  visit(node, true);
  const variables = [];
  for (const id of ids) {
    const v = await variable(id).catch((e) => refusedRead(`variable ${id}`, e, `the icon ${node.name} (${node.id})`));
    variables.push(v ? { name: v.name, ...varIds(v) } : { name: id, id });
  }
  const fill = variables.find((v) => v.id === first);
  return { ...(fill && { fill: fill.name }), ...(variables.length && { variables }) };
};
/* The page a node sits on, null for one on none (a remote main). */
const pageOf = (/** @type {BaseNode | null} */ n) => { let p = n && n.parent; while (p && p.type !== 'PAGE') p = p.parent; return p; };
/* The one colour a component's layers below its root paint (visible solid fills and strokes, each as paintNames names it),
   with the collection the layer binding it records where another collection holds that name (bindingCollections); null
   where they paint none or more than one, or paint what is no one colour (a gradient, an image, a text's mixed fills),
   or bind its name from two collections.
   As Figma draws it: a boolean operation by its own paints, never its operands'; a mask's paint draws nothing. Once a
   main a run (cleared at each run's start). */
/** @type {Map<string, { name: string, collection?: string } | null>} */ const glyphOfMain = new Map();
const mainGlyph = async (/** @type {ComponentNode} */ mc) => {
  if (glyphOfMain.has(mc.id)) return glyphOfMain.get(mc.id);
  /** @type {Map<string, Set<string>>} */ const seen = new Map();
  let mixed = false;
  const visit = async (/** @type {any} */ x) => {
    if (x.visible === false || mixed) return;
    if (x !== mc && !x.isMask) {
      // (a layer drawn at less than its full opacity, or blended, draws no colour its paint names: no one colour recorded)
      if ((typeof x.opacity === 'number' && x.opacity < 1) || (typeof x.blendMode === 'string' && !['NORMAL', 'PASS_THROUGH'].includes(x.blendMode))) { mixed = true; return; }
      // (a stroke of no width on every side draws nothing: Figma's per-side weights where its one weight reads mixed)
      const noStroke = x.strokeWeight === 0 || (typeof x.strokeWeight === 'symbol' && ['strokeTopWeight', 'strokeRightWeight', 'strokeBottomWeight', 'strokeLeftWeight'].every((k) => x[k] === 0));
      for (const kind of ['fills', 'strokes']) {
        if (kind === 'strokes' && noStroke) continue;
        if (typeof x[kind] === 'symbol') { mixed = true; return; }
        if (!Array.isArray(x[kind])) continue;
        const names = await paintNames(x[kind]);
        if (!Array.isArray(names) || !names.length) continue;
        // (only a solid paint is one colour: a gradient or an image painted there is none a glyph's color can say)
        // (and one painted at less than full opacity is that colour thinned, which its name alone does not say)
        if (x[kind].some((p) => p && p.visible !== false && (p.type !== 'SOLID' || (typeof p.opacity === 'number' && p.opacity < 1))) || names.some((nm) => typeof nm !== 'string')) { mixed = true; return; }
        const from = (await bindingCollections(x)) || {};
        for (const nm of names) { if (!seen.has(nm)) seen.set(nm, new Set()); for (const c of [].concat(from[nm] || [])) seen.get(nm).add(c); }
      }
    }
    if (x.type === 'BOOLEAN_OPERATION' && x !== mc) return;
    for (const c of x.children || []) await visit(c);
  };
  await visit(mc);
  // (one name its layers bind from two collections that share it is no one token: nothing recorded, never one of them)
  const [name] = !mixed && seen.size === 1 ? [...seen.keys()] : [];
  const cols = name ? [...seen.get(name)] : [];
  const out = name && cols.length < 2 ? { name, ...(cols.length === 1 && { collection: cols[0] }) } : null;
  glyphOfMain.set(mc.id, out);
  return out;
};
/* One entry per icon variant: its set's name, the size it is drawn at, its unbound paints and the
   variable its glyph is painted with, and with `svg` its export. The facts mode reads it without
   the export, which is the slow part and which no check reads. */
const iconFacts = async (/** @type {(ComponentSetNode | ComponentNode)[]} */ iconSets, /** @type {boolean} */ svg) => {
  const icons = [];
  for (const [i, s] of iconSets.entries()) {
    say('reading icons', i, iconSets.length);
    for (const k of s.type === 'COMPONENT_SET' ? s.children : [s]) {
      const m = /Size=(\d+)/.exec(k.name);
      // (its set's key, else its own (0.140.0): what an instance of it records, instanceOfKey, so two sets of one name
      // are stored and drawn apart, never one glyph written over the other)
      const out = { name: s.name, size: m ? +m[1] : Math.round(k.width), ...(s.key && { key: s.key }) };
      if (svg) out.svg = await k.exportAsync({ format: 'SVG_STRING' });
      icons.push(Object.assign(out, { unbound: unboundPaints(k) }, await glyphPaints(k)));
    }
  }
  return icons;
};
/** @param {PageNode | SectionNode | FrameNode} scope */
// (by Figma's index of types, not findAll, whose test of every layer ran Figma's cloud out of memory in a large
// library's tokens call, 2026-12-10, as a whole-library findAll did, 2026-12-07)
const componentSets = (scope) => /** @type {(ComponentSetNode | ComponentNode)[]} */ (scope.findAllWithCriteria({ types: ['COMPONENT_SET', 'COMPONENT'] }).filter((n) =>
  n.type === 'COMPONENT_SET' || (n.parent !== null && n.parent.type !== 'COMPONENT_SET')));

/** @param {PageNode} page */
const componentsOn = (page) => { try { return componentSets(page).length; } catch (e) { return refusedRead(`the components on the page ${page.name}`, e); } };

/** @param {boolean} withIcons */
// (`given`: tokens a call before this one read, a whole run's tokens call through the MCP, tools/snapshot/mcp.mjs scriptCalls)
async function collectLibrary(withIcons, given = null) {
  walkWhole = false;
  depthCap = 12;
  guessed.clear();
  await loadPages(true);
  say('reading the variables and styles');
  const tokens = given || await collectTokens();

  // Filled after the closures below exist: the loop is `collectComponents`.
  /** @type {{ name: string, w: number, h: number, png: string, dark?: string }[]} */
  const previews = [];
  // A library with a dark mode gets each preview in it too, so the docs can
  // follow the reader's theme. Dark is the mode whose name says so, the same
  // test the docs use for a mode's ground; a library drawn dark by default
  // already exports dark. The collections are the ones the variables read so
  // far belong to (this file's tokens, and every variable a component walk
  // met), not this file's local ones: a components file whose colours come
  // from a separate foundations library has no local collection at all.
  /** @type {Record<string, VariableCollection | null>} */ const collections = {};
  /*
   * Every collection a bound value depends on, alias chain included.
   *
   * A semantic colour usually aliases a primitive, and the primitive's
   * collection has its own Light and Dark. Switching only the collection the
   * layer binds leaves the alias to resolve in the primitive's default mode:
   * the button's background changed and the icon inside it stayed light-mode
   * dark, on a dark button, in every dark render of one library.
   */
  const dependsOn = async () => {
    const ids = new Set();
    const seen = new Set();
    const follow = async (v) => {
      if (!v || seen.has(v.id)) return;
      seen.add(v.id);
      ids.add(v.variableCollectionId);
      for (const value of Object.values(v.valuesByMode || {})) {
        for (const x of isComposed(value) ? [value.color, value.opacity] : [value]) if (x && x.type === 'VARIABLE_ALIAS') await follow(await variable(x.id));
      }
    };
    for (const v of Object.values(varCache)) await follow(v);
    return ids;
  };
  const darkModes = async () => {
    const out = [];
    for (const id of await dependsOn()) {
      if (!(id in collections)) collections[id] = await collectionOf(id);
      const c = collections[id];
      const m = c && darkModeOf(c);
      if (c && m && m.modeId !== c.defaultModeId) out.push({ c, m });
    }
    return out;
  };
  const components = await collectComponents({ withIcons, previews, darkModes, remote: [] });

  const iconPage = figma.root.children.find(isIconPage);
  const iconSets = iconPage ? componentSets(iconPage) : [];
  const graphicPage = figma.root.children.find(isGraphicPage);
  const graphicSets = graphicPage ? componentSets(graphicPage) : [];
  const icons = withIcons ? await iconFacts(iconSets, true) : [];
  /*
   * The graphics, at twice the size they are drawn.
   *
   * They came through as bare 320x320 nodes with an IMAGE fill and no asset
   * until 2026-09-08, which left an Empty state with a hole where its
   * illustration goes and nothing in the repo able to draw it. Exported at 2x
   * because the design places them at 120 and 40, and a raster placed at 1x is
   * soft on every screen anyone actually owns.
   */
  const graphics = [];
  if (withIcons) {
    for (const [i, g] of graphicSets.entries()) {
      say('reading graphics', i, graphicSets.length);
      const node = g.type === 'COMPONENT_SET' ? g.children[0] : g;
      const bytes = await node.exportAsync({ format: 'PNG', constraint: { type: 'SCALE', value: 2 } });
      graphics.push({ name: componentName(g), w: Math.round(node.width), h: Math.round(node.height), png: figma.base64Encode(bytes) });
    }
  }

  // What a layer held that no key could carry — the evidence the spec-key gate
  // needs that the file is holding something back. The screens route has sent
  // it since it was written; the library route collected the same list while
  // walking variants and dropped it, so the store recorded `unrecorded: null`
  // for every library and the gate had nothing to read. Filled here rather
  // than in collectTokens, which runs before the walk that populates it.
  tokens._meta.unrecorded = leftUnrecorded();
  if (guessed.size) tokens._meta.guessed = [...guessed];
  if (unanswered) tokens._meta.variablesUnanswered = unanswered;
  if (unread.length) tokens._meta.unansweredLookups = unread.slice(0, 40);
  // The page the icons came from, by name. An icon page's components are
  // exported as SVGs and get no component spec — deliberately, since a spec
  // per glyph would swamp the store and give the docs a page per icon — but
  // that made every icon invisible to any check that reads names. A library
  // audited from its snapshot saw 40 of its 69 components; the 29 on the icon
  // page were not missing, they were unaddressable, because nothing said
  // which page they were on and a reader may not assume a page's name
  // (toolkit-standard §D 7). The names are already stored; this is the one
  // field that makes them usable.
  // Each icon's group: the frame or section it sits in on the icon page, as
  // the file sorts them (Accessibility, Arrows…), so the docs can head each.
  // The nearest one wins; a set straight on the page has none.
  const groupOf = (n) => { for (let p = n.parent; p && p.type !== 'PAGE'; p = p.parent) if ((p.type === 'FRAME' || p.type === 'SECTION') && p.name.trim()) return p.name.trim(); return null; };
  const iconGroups = Object.fromEntries(iconSets.map((s) => [s.name, groupOf(s)]).filter(([, g]) => g));
  // Each icon's description, where it has one: an icon library keeps its
  // search keywords there (Lucide's tags), which the docs show and search.
  const iconDescriptions = Object.fromEntries(iconSets.map((s) => [s.name, unescaped(s.description || '').trim()]).filter(([, d]) => d));
  return { tokens, components, icons, iconSets: iconSets.map((s) => s.name), iconPage: iconPage ? iconPage.name : null, ...(Object.keys(iconGroups).length && { iconGroups }), ...(Object.keys(iconDescriptions).length && { iconDescriptions }), graphics, previews, ...(boundUnread().length + unreadable.length && { unreadable: [...boundUnread(), ...unreadable] }) };
}


// What a node can say that the snapshot does not send.
//
// The other half of the completeness question: the consuming repo can prove
// every recorded property is compared, and nothing could prove Figma was not
// holding something back. Four defects in one day were exactly that — an
// alignment, a truncation, an image fill's rotation and a rotated layer's
// visible box, each found only after a person saw the page was wrong.
//
// So every renderable property is listed here, and a node carrying one this
// walk does not record is reported with the run. The list is what a browser
// can draw; a property Figma has and CSS cannot express does not belong on
// it, and neither does one whose default means "nothing to draw".
// (a choice of ours among the names https://unpkg.com/@figma/plugin-typings@1.142.0/plugin-api.d.ts declares)
const RENDERABLE = [
  'rotation', 'opacity', 'blendMode', 'clipsContent', 'dashPattern',
  'textAlignHorizontal', 'textAlignVertical', 'textCase', 'textDecoration',
  'textTruncation', 'maxLines', 'letterSpacing', 'lineHeight', 'paragraphSpacing', 'listSpacing',
  'paragraphIndent', 'textWrapStyle', 'hangingPunctuation', 'hangingList',
  'strokeAlign', 'strokeWeight', 'cornerRadius', 'itemSpacing', 'counterAxisSpacing',
  'minWidth', 'maxWidth', 'minHeight', 'maxHeight', 'layoutWrap', 'strokeCap', 'strokeJoin',
];
/** @type {Record<string, unknown>} */
const DEFAULTS = { rotation: 0, opacity: 1, blendMode: 'PASS_THROUGH', clipsContent: false,
  textAlignHorizontal: 'LEFT', textAlignVertical: 'TOP', textCase: 'ORIGINAL',
  textDecoration: 'NONE', textTruncation: 'DISABLED', maxLines: 0, paragraphSpacing: 0, listSpacing: 0,
  paragraphIndent: 0, textWrapStyle: 'AUTO', hangingPunctuation: false, hangingList: false,
  strokeAlign: 'INSIDE', cornerRadius: 0, itemSpacing: 0, counterAxisSpacing: null,
  layoutWrap: 'NO_WRAP', strokeCap: 'NONE', strokeJoin: 'MITER' };
/** @param {SceneNode} n @param {Record<string, unknown>} o */
function unrecorded(n, o) {
  const missing = [];
  // a stroke property with no visible stroke behind it draws nothing: the
  // first real run flagged 40 properties and every one was this class — an
  // empty dashPattern (the universal default), a strokeAlign on unstroked
  // text, a letter spacing of zero percent
  const stroked = 'strokes' in n && Array.isArray(n.strokes) && n.strokes.some((s) => s.visible !== false);
  for (const k of RENDERABLE) {
    let v; try { v = /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (n))[k]; } catch (e) { unreadOn(n, o, k, e); continue; }
    if (v === undefined || v === null || typeof v === 'symbol') continue;
    if (k in DEFAULTS && v === DEFAULTS[k]) continue;
    if (typeof v === 'object' && 'unit' in v && v.unit === 'AUTO') continue;
    if (typeof v === 'number' && v === 0) continue;
    if (Array.isArray(v) && v.length === 0) continue;
    if (typeof v === 'object' && 'value' in v && !v.value) continue;
    if ((k === 'strokeWeight' || k === 'strokeAlign' || k === 'dashPattern') && !stroked) continue;
    // the turn Figma reports for a mirror is carried as the mirror (`flip`)
    if (k === 'rotation' && 'flip' in o) continue;
    // recorded under its own name, or under the one this snapshot gives it
    const as = { textAlignHorizontal: 'textAlign', textTruncation: 'truncate', cornerRadius: 'radius',
      itemSpacing: 'gap', dashPattern: 'dashed', clipsContent: 'clips', strokeWeight: 'strokeSides',
      counterAxisSpacing: 'crossGap', layoutWrap: 'wrap', paragraphSpacing: 'paragraphSpacing' }[k] || k;
    if (!(as in o) && !(k in o)) missing.push(`${n.name}.${k}`);
  }
  // a text whose parts differ in one of these, and a stroke's colour style Figma did not give (0.145.0)
  const has = /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (n));
  if (n.type === 'TEXT') {
    const parts = 'styledTextSegments' in o, kept = /** @type {Record<string, unknown>} */ (o.bindings || {});
    for (const k of MIXED_UNREAD) if (typeof has[k] === 'symbol' && !(parts && k in RUN_FIELDS)) missing.push(`${n.name}.${k}`);
    // (a field its parts bind to more than one variable, or one Figma did not give; a text of one style leaves them to it)
    if (typeof n.textStyleId === 'symbol' || !n.textStyleId) for (const field of TEXT_FIELDS) if (!(field in kept) && [].concat((n.boundVariables || {})[field] || []).length) missing.push(`${n.name}.boundVariables.${field}`);
  }
  for (const kind of ['fills', 'strokes', 'effects']) if (Array.isArray(has[kind])) for (const x of /** @type {any[]} */ (has[kind])) if (x.visible !== false) for (const k of unreadOf(x)) missing.push(`${n.name}.${kind}.${k}`);
  for (const k of (o.reactions && reactionsUnread.get(/** @type {any} */ (o.reactions))) || []) missing.push(`${n.name}.reactions.${k}`);
  // (the end a layer that stays put is pinned to, where an auto layout places it and `constraints` is left out: the fixed
  // ones are the last of their frame's children, on top of what scrolls, @figma/plugin-typings 1.142.0)
  const pin = /** @type {any} */ (has.constraints);
  if (staysPut(n) === null) missing.push(`${n.name}.scrollBehavior`);
  if (staysPut(n) && pin && !('constraints' in o) && (pin.horizontal !== 'MIN' || pin.vertical !== 'MIN')) missing.push(`${n.name}.constraints`);
  // (a scrolling auto layout's count reads 0 whatever was set, so its 0 is no answer; REST, which marks each layer, says so
  // by `fixedChildrenStated`: figma-fact:fixed-children-count-reads-0-in-auto-layout, 0.146.0)
  if (has.numberOfFixedChildren === 0 && !restSays(n, 'fixedChildrenStated') && has.layoutMode && has.layoutMode !== 'NONE' && has.overflowDirection && has.overflowDirection !== 'NONE') missing.push(`${n.name}.numberOfFixedChildren`);
  // (whether its layers stick while it scrolls, which no property of @figma/plugin-typings 1.142.0 says: once for the frame)
  if (has.overflowDirection && has.overflowDirection !== 'NONE' && !restSays(n, 'fixedChildrenStated') && Array.isArray(has.children) && has.children.length) missing.push(`${n.name}.children.scrollBehavior`);
  // (a pattern whose source `placeOf` could not name, a hidden one too)
  for (const kind of ['fills', 'strokes']) if (Array.isArray(has[kind])) {
    const asked = /** @type {any[]} */ (has[kind]).filter((p) => p.type === 'PATTERN' && p.sourceNodeId && (kind === 'fills' || p.visible !== false)).length;
    const kept = [.../** @type {any[]} */ (o[kind] || []), ...(kind === 'fills' ? /** @type {any[]} */ (o.hiddenFills || []).map((h) => h.paint) : [])].filter((p) => p && p.type === 'PATTERN' && p.source).length;
    if (asked > kept) missing.push(`${n.name}.${kind}.sourceNodeId`);
  }
  if (stroked && has.strokeStyleId && !('strokeStyle' in o)) missing.push(`${n.name}.strokeStyleId`);
  return missing;
}

// A library has variable collections and component sets; a screens file has
// neither. Decided on open so the button needs no choice.
/*
 * Library or screens. A file with variables is a library. So is one with
 * component sets and no frame marked Ready for dev: a design system can keep
 * its components in a file of their own and its variables in another, and
 * reading "no variables" as "screens" sent one project's whole component
 * library down the screens route, where it was refused as an unknown screens
 * file. A screens file marks its frames; a components file does not.
 */
async function detect() {
  // (asked afresh, not the run's shared list (ownCollections): it runs on opening and between runs, outside any run's
  // freshLookups, so a shared list could be the last run's, from before a collection was added or removed, and a list
  // it read would be dropped by the run's freshLookups anyway)
  const collections = await figma.variables.getLocalVariableCollectionsAsync();
  if (collections.length > 0) return 'library';
  await loadPages();
  const marked = figma.root.children.some((page) => page.children.some((f) => f.devStatus && f.devStatus.type));
  const sets = figma.root.findAllWithCriteria({ types: ['COMPONENT_SET'] }).length;
  return sets > 0 && !marked ? 'library' : 'screens';
}


/*
 * The kind the router's routing records for this file, which is the answer;
 * detect() is the guess for a file no project claims yet, where the router
 * will refuse it whichever kind it is sent as.
 */
// Whether the project lists this file as an asset library (the router's word, asked by kind): only then is each
// variant of a set rendered as an asset of its own. Unrouted, it is not.
let assetFile = false;
// Whether the file's project has an audit service the snapshot updates (the router's `audit`, its project block's
// `port`): only then does the window show "Update audit", and only its unticked state is sent (`?audit=0`).
let auditService = false;
// The library's roles in its project's routing block (the router's `roles`), for the window: what it says it takes, and
// "Export icons" only where icons is among them. null unrouted or unsaid: the general sentence and the row stay.
/** @type {string[] | null} */
let fileRoles = null;
// Whether the file holds what "Export icons" sends (icons, graphics, component previews): a library whose roles say
// neither components nor icons (tokens alone, a Foundations file) holds none; unsaid, it may. Read again at the click,
// so a router that came up or a block edited since the window opened decides, not the window's first state.
const withAssets = () => fileRoles === null || fileRoles.some((r) => r === 'components' || r === 'icons');
// (and what the router refused in its answer, a setting of the file that is no pattern among them: a snapshot stops on
// it, said, rather than read names in its place)
let refusedKind = '';
async function kind() {
  assetFile = false;
  auditService = false;
  fileRoles = null;
  fileSettings = {};
  refusedKind = '';
  try {
    const q = [figma.fileKey, fileId()].filter(Boolean).map((id) => `file=${encodeURIComponent(String(id))}`).join('&');
    const res = await fetch(routed(`/?${q}`), { method: 'GET' });
    const said = await res.json();
    unpaired = res.status === 401 ? String(said.error || 'The router does not know this plugin: paste its pairing code.') : '';
    assetFile = said.asset === true;
    auditService = said.audit === true;
    fileRoles = Array.isArray(said.roles) ? said.roles.filter((r) => typeof r === 'string') : null;
    if (res.status >= 500 && said.error) refusedKind = String(said.error);
    fileSettings = said.settings && typeof said.settings === 'object' ? said.settings : {};
    const known = said.kind;
    if (known === 'library' || known === 'screens') return known;
  } catch (e) { /* not listening: the guess stands, and the button says so */ }
  return detect();
}


/**
 * Which layers each component property drives, over every layer of every
 * variant, hidden ones included: `{ "Label text": { kind: "characters",
 * layers: [["Content", "Label"]] } }`. A layer is its list of names below its
 * variant, a repeated name numbered among its visible siblings from the second
 * (`Label[2]`), as the contract numbers them; a list, so a name with a slash
 * stays one name. A nested instance is recorded but not entered: the
 * references inside it name the inner component's properties. A property
 * that drives its layers in some variants only names them (`variants`): a
 * set may give each size its own icon swap, both on the one Icon layer.
 * `all` is every property key of the set, by which one of two that share a name
 * is told (nameIn), where `keys` holds some alone.
 * @param {any[]} roots
 */
function propLinks(roots, keys, kinds = ['characters', 'visible', 'mainComponent'], all = [...(keys || [])]) {
  const links = /** @type {Record<string, { kind: string, layers: string[][], variants?: string[], layerVariants?: string[][] }>} */ ({});
  // (per property, per layer, the variants it is driven in)
  const by = /** @type {Record<string, Set<string>[]>} */ ({});
  let root = '';
  const named = (/** @type {string} */ k) => nameIn(all, k);
  // (`only`: the set's keys no layer outside a placed instance takes, looked for inside them; null, not inside at all)
  /** @param {any} node @param {string[]} at @param {Set<string> | null} only @param {boolean} [inside] */
  const walk = (node, at, only, inside = false) => {
    const seen = /** @type {Record<string, number>} */ ({});
    for (const c of node.children || []) {
      const n = c.visible === false ? (seen[c.name] || 0) + 1 : (seen[c.name] = (seen[c.name] || 0) + 1);
      const here = [...at, c.name + (n > 1 ? `[${n}]` : '')], refs = c.componentPropertyReferences || {};
      for (const kind of kinds) {
        const ref = /** @type {any} */ (refs)[kind];
        // (inside a placed instance a reference is its component's own, unless it is one of this set's keys: a
        // property the set exposes on a nested layer)
        if (!ref || (only ? !only.has(ref) : inside)) continue;
        const prop = named(ref), l = links[prop] || (links[prop] = { kind, layers: [] }), per = by[prop] || (by[prop] = []);
        let i = l.layers.findIndex((x) => JSON.stringify(x) === JSON.stringify(here));
        if (i < 0) i = l.layers.push(here) - 1;
        (per[i] || (per[i] = new Set())).add(root);
      }
      if (c.type !== 'INSTANCE' || only) walk(c, here, only, inside || c.type === 'INSTANCE');
    }
  };
  for (const v of roots) { root = v.name; walk(v, [], null); }
  // a placed instance's insides are read only for a key no outer layer takes (walk 0.90.2): read whole, every instance
  // in every variant, they made a large library's snapshot many times slower
  const only = new Set([...(keys || [])].filter((k) => k.includes('#') && !(named(k) in links)));
  if (only.size) for (const v of roots) { root = v.name; walk(v, [], only); }
  const names = (/** @type {Set<string>} */ w) => roots.map((v) => v.name).filter((n) => w.has(n));
  for (const [prop, l] of Object.entries(links)) {
    const all = new Set(by[prop].flatMap((x) => [...x]));
    if (all.size < roots.length) l.variants = names(all);
    // (each layer's own variants where they are not the property's: two swaps driving one layer in turn, one per state)
    if (by[prop].some((x) => x.size < all.size)) l.layerVariants = by[prop].map(names);
  }
  return links;
}

/*
 * Every component set on every component page, as the store records it:
 * props, slots, the variants walked, each boolean flipped once per variant
 * on a scratch page, the description, and — for a snapshot — the previews.
 * One function because two callers walk it: `collectLibrary` for a snapshot
 * and the headless tail below for a live audit, and a second copy of this
 * loop is how a live reader ends up describing a component in a different
 * shape from its stored spec.
 */
/*
 * A slot's preferred value, `{ type, key }` (or a bare key), as a name.
 *
 * A key names nothing to a reader unless the same snapshot stored that
 * component: across three stored libraries 7 of 23 did not (2026-11-04). A
 * key of this file's own components is named from the file, which imports
 * nothing and so leaves the file as it was; only another library's key is
 * imported, once per key, and given 5 s, since a hung import would hang the
 * snapshot. A variant is named by its set. What cannot be named is null,
 * never guessed; one whose import went unanswered is counted with the
 * lookups given up on (`answered`), and the store refuses that snapshot.
 */
/** @type {Map<string, string|null>} */ const prefNames = new Map();
// the sets the last walk could not read, each with Figma's reason (a set Figma itself holds in error: conflicting
// variant names), sent beside the components so the store says them rather than the walk stopping on the first
/** @type {{ name: string, page?: string, reason: string }[]} */ let unreadable = [];
// (measured 2026-12-08 through the bridge: a library file's components hold 30 861 layers inside 7 202 instances of
// other libraries' components, the largest 272; another's, 74. The budget covers the first whole, and bounds the rest)
const FOREIGN_BUDGET = 50000; let foreignLeft = FOREIGN_BUDGET;
/* Another library's components a walk met placed (an instance whose main is remote), key → the main's id (its set's,
   where it is a variant) and whether it is remote, in the order met, one per key (a file can hold two copies of one key, a library imported at
   two versions: the first met is read). collectComponents walks them after the file's own pages (0.139.0), each as one
   of the library's own sets on REMOTE_PAGE, marked `remote`: their library cannot be opened by every account (REST
   403), so the copy the file holds is the only one a snapshot can read, and no file key is known for them. A main met
   inside one is walked too. A reading of a drawing (WHOLE_AT) meets every library component as remote: none noted.
   A main deleted from the file but kept by Figma for the instances still placed (no parent, not remote: no page walk
   reaches it) is met the same way, by its key (its id where it has none), and walked on ORPHAN_PAGE, marked `orphan`
   (0.141.0): one library copy placed 16 such mains, a Select menu set of 63 variants among them, read as unstored. */
/** @type {Map<string, Lent>} */ let remoteMet = new Map();
/** @type {string[]} */ let remoteWalked = [];
/** Whether a call's walk of `remoteMet` stopped for its time with some left. */ let remoteLeft = false;
const REMOTE_PAGE = 'Another library';
const ORPHAN_PAGE = 'Deleted from the file';
/** @type {Map<string, string>|null} */ let localKeys = null;
async function preferredName(/** @type {any} */ x) {
  const key = typeof x === 'string' ? x : x && x.key;
  if (!key) return null;
  if (!localKeys) {
    localKeys = new Map();
    try { for (const n of figma.root.findAllWithCriteria({ types: ['COMPONENT', 'COMPONENT_SET'] })) if (n.key) localKeys.set(n.key, n.type === 'COMPONENT' && n.parent && n.parent.type === 'COMPONENT_SET' ? n.parent.name : n.name); } catch (e) {
      refusedRead("the file's components by key", e);   // named from imports alone
    }
  }
  if (localKeys.has(key)) return /** @type {string} */ (localKeys.get(key));
  if (prefNames.has(key)) return /** @type {string|null} */ (prefNames.get(key));
  let name = null;
  try {
    // (an import Figma leaves unanswered is a lookup given up on, as a variable's: counted in `unanswered`, so the
    // store refuses the snapshot rather than keep a null it cannot tell from a key that names nothing)
    const skip = importsTimedOut > 2, node = /** @type {any} */ (await answered(() => x && x.type === 'COMPONENT_SET' ? timed('import', figma.importComponentSetByKeyAsync(key)) : timed('import', figma.importComponentByKeyAsync(key)), VARIABLE_WAIT, true));
    if (node === MISSED) gaveUp(key, 'component', skip);
    else name = node ? (node.type === 'COMPONENT' && node.parent && node.parent.type === 'COMPONENT_SET' ? node.parent.name : node.name) : null;
  } catch (e) { name = null; }
  prefNames.set(key, name);
  return name;
}

async function collectComponents({ withIcons, previews, darkModes, scope = null, pages = null, section = null, exclude = null, slice = null, until = 0, remote = null, remoteDone = null }) {
  // `until`, a time by the clock: past it, the call stops before its next walk (never before its first, so each call
  // walks one at least) and says where (`cutShort`: the set, the walk it stopped at, the set's whole count); the sets
  // after it are left for the next call. A part's time is its layers', not its walks' count: 483 walks of one library's
  // date pickers ran past Figma's cloud deadline of about 200 s where 395 of another page took 58 s (2026-12-07).
  cutShort = null;
  let walkedHere = 0;
  // a run names from the file as it is now: a component renamed since the last run is read again
  localKeys = null; prefNames.clear(); unreadable = []; foreignLeft = FOREIGN_BUDGET; glyphOfMain.clear();
  // (another library's components: `remote`, [key, { id, remote }] pairs the calls before this one met (none, [], in a whole run),
  // walked with those this call meets, less `remoteDone`, the keys walked already; null, a call that walks none of them)
  remoteMet = new Map(remote || []); remoteWalked = []; remoteLeft = false;
  // a preferred value's name its caller already has (PREF_NAMES, key → name, null for a key that names nothing: the
  // round trip asks Figma's cloud, which answers a deleted component's key "not found" at once) is taken as given and
  // never imported here: Figma's desktop app left such an import unanswered twice and the walk of three components
  // was given up on (2026-12-07)
  if (typeof PREF_NAMES !== 'undefined' && PREF_NAMES) for (const k of Object.keys(PREF_NAMES)) prefNames.set(k, PREF_NAMES[k]);
  const components = [];
  // An asset library (illustrations, photos, graphics), as its project lists it: each variant of its sets is an
  // asset of its own, so each gets a preview, not only the default. Guessed from an icon page until 0.92.0, which
  // rendered every variant of a components library that has one, 4 778 at 2x, and crashed Figma.
  const assetLibrary = assetFile;
  // A page's section is the last header before it, the same walk the audit
  // scanners make; a page under an excluded section is not a component page.
  let current = null;
  const wanted = [];
  for (const p of figma.root.children) {
    if (section && section.test(p.name)) current = p.name;
    if (isIconPage(p) || (!scope && isScratchPage(p))) continue;
    if (exclude && current && exclude.has(current)) continue;
    if (pages && !pages.test(p.name)) continue;
    wanted.push(p);
  }
  // a scope names its sets: each found by its id and filed under its page, never a walk of every node of every page
  // (findAll's callback on each): carbon's 97 pages ran Figma's cloud runtime out in any call after a session's first,
  // a host value thrown past every catch, where the scoped lookup reads the same set whole (2026-12-07)
  const pageOf = (n) => { let x = n; while (x && x.type !== 'PAGE') x = x.parent; return x; };
  const scoped = scope ? (await Promise.all([...scope].map((id) => nodeById(id)))).filter((n) => n && (n.type === 'COMPONENT_SET' || (n.type === 'COMPONENT' && n.parent !== null && n.parent.type !== 'COMPONENT_SET'))) : null;
  const sets = wanted.map((page) => (scoped ? scoped.filter((n) => { const pg = pageOf(n); return !!pg && pg.id === page.id; }) : componentSets(page)));
  let count = sets.reduce((n, l) => n + l.length, 0);
  let read = 0;
  /* One set walked: its variants, each boolean flipped on each, its props, slots, links and preview, pushed to
     `components` (filed under `pageName`); `until`, the time past which it stops before its next walk (0: never). */
  const walkSet = async (/** @type {any} */ s, /** @type {string} */ pageName, /** @type {number} */ until, /** @type {'remote'|'orphan'|null} */ lent = null) => {
    if (cutShort) return;
    // (its name too: a large one holds the count a while, and the window says which)
    say(`reading components: ${s.name}`, read++, count);
    lookingAt = `${pageName} / ${s.name}`;
    // (the set's own table of the variables its walks record by name: none carried over from the tokens' read or the set before)
    varsSeen = new Map();
    /** @type {Record<string, unknown>} */ const props = {};
    let defs;
    try { defs = s.componentPropertyDefinitions; } catch (e) { unreadable.push({ name: s.name, page: pageName, reason: message(e) }); return; }
    // (past its time before a set begins: stopped at its first walk here, before its slots and links are read for nothing;
    // its count as its walks count it, each variant and each boolean's flip of each)
    if (until && walkedHere && Date.now() > until) { const at = slice && slice[s.id] ? slice[s.id][0] : 0; cutShort = { id: s.id, at, of: (s.type === 'COMPONENT_SET' ? s.children.length : 1) * (1 + Object.keys(defs).filter((k) => defs[k].type === 'BOOLEAN').length) }; return; }
    // (two of one name each under Figma's key, 0.154.0: by the name alone the last was kept)
    const named = (/** @type {string} */ k) => nameIn(Object.keys(defs), k);
    for (const k of Object.keys(defs)) props[named(k)] = defs[k].type === 'VARIANT' ? defs[k].variantOptions : defs[k].type;
    // each instance swap's default, by name and by what a drawing imports it by (swapOf, 0.135.0): `props` says its
    // type alone, and a drawing set the default it guessed; one Figma does not find is said by its raw id alone
    /** @type {Record<string, unknown>} */ const swapDefaults = {};
    // each text property's default (0.137.0, spec.cjs DEFAULTS_RELEASE): the property's own value, never the words a layer holds in some variant,
    // which no document says are it; one bound to a variable (an alias, no string) is not recorded
    /** @type {Record<string, string>} */ const textDefaults = {};
    for (const k of Object.keys(defs)) { const d = defs[k]; if (d.type === 'TEXT' && typeof d.defaultValue === 'string') textDefaults[named(k)] = d.defaultValue; }
    for (const k of Object.keys(defs)) {
      const d = defs[k];
      if (d.type !== 'INSTANCE_SWAP' || typeof d.defaultValue !== 'string') continue;
      const sw = await swapOf(d.defaultValue);
      swapDefaults[named(k)] = sw.ref ? { name: sw.name, ...sw.ref } : { id: d.defaultValue };
    }
    /*
     * A SLOT's settings, which live on the PROPERTY and not on the node.
     *
     * A slot is a component property of the set — `props` records it as
     * `"Items slot": "SLOT"` — and everything that says what may go in it
     * and how much of it is on that definition: the description, the
     * preferred instances, and the minimum and maximum number of layers.
     * The first attempt read them off the SLOT node, where only the two
     * limits happen to be mirrored, so `component-validator`'s W12 could
     * ask about the range and never about the contents.
     *
     * Kept beside `props` rather than inside it, because `props[name]` is a
     * type or a list of variant options to every reader there is, and
     * turning one entry into an object would break all of them.
     *
     * Every field is read only where the runtime has it, so an API without
     * one records nothing rather than a confident empty list — the
     * difference between "no preferred instances were set" and "this
     * snapshot cannot see them" is the whole value of the record.
     */
    /** @type {Record<string, unknown>} */ const slots = {};
    for (const k of Object.keys(defs)) {
      const d = /** @type {any} */ (defs[k]);
      if (d.type !== 'SLOT') continue;
      /** @type {Record<string, unknown>} */ const out = {};
      if ('description' in d) out.description = d.description || '';
      /*
       * The limits live inside `slotSettings`, not on the definition.
       *
       * The first two attempts guessed: `minimumLayers`/`maximumLayers` on
       * the NODE (where they are mirrored, so it half-worked), then the
       * same names on the definition (where they do not exist). What
       * settled it was recording `fields` — the keys the runtime actually
       * exposed — and reading them back from a real snapshot: `type`,
       * `description`, `preferredValues`, `slotSettings`.
       *
       * So the object is stored WHOLE rather than picked apart by another
       * guess, and the named fields are lifted out of it where they are
       * there. One more snapshot then shows its shape without a third
       * round of naming things from memory.
       */
      const st = d.slotSettings;
      if (st && typeof st === 'object') {
        /** @type {Record<string, unknown>} */ const copy = {};
        for (const k of Object.keys(st)) { const v = st[k]; if (v === null || typeof v !== 'object') copy[k] = v; }
        out.settings = copy;
        // No lifting. `settings` carries the runtime's own keys —
        // `minChildren`, `maxChildren`, `displayEmptyByDefault`,
        // `allowPreferredValuesOnly`, `stretchChildOnInsert` — and a reader
        // takes them from there. An earlier version lifted them under
        // `minimumLayers`/`maximumLayers`, names the runtime does not use,
        // so every lifted field was `undefined` in every snapshot ever
        // taken. Storing the object whole is what made the real names
        // visible; picking at it again by guess is what this replaced.
      }
      const pref = d.preferredValues || d.preferredInstances;
      if (Array.isArray(pref)) {
        const given = pref.filter((x) => (x && (x.name || x.key)) || String(x));
        out.preferred = given.map((x) => (x && (x.name || x.key)) || String(x));
        // in the same order as `preferred`, a name or null (preferredName says how)
        out.preferredNames = [];
        for (const x of given) out.preferredNames.push(await preferredName(x));
        // …and the type Figma gives each (COMPONENT or COMPONENT_SET; null for a bare key), so a drawing writes the
        // value as given without an import to learn it, one that may never answer (0.105.0)
        out.preferredTypes = given.map((x) => (x && typeof x === 'object' && typeof x.type === 'string' ? x.type : null));
      }
      // Everything the runtime DID expose, so a reader can tell a field
      // that is absent from a field this plugin never asked for.
      out.fields = Object.keys(d);
      slots[named(k)] = out;
    }
    /*
     * Which layers each property drives: a text property its words, a
     * boolean what it shows, an instance swap the instance it replaces.
     *
     * The walked trees say what a variant looks like but not why: a
     * component contract (tools/component-contract) read `Label text: TEXT` and a
     * text layer reading "Label", with nothing joining them. Figma keeps
     * the join on the layer, in `componentPropertyReferences`; it is read
     * here over every layer of every variant, hidden ones included (a
     * boolean that is off hides exactly the layer it drives), and kept
     * beside `props` for the same reason `slots` is. A layer is its path
     * of names below the variant, the address the trees use.
     */
    const members = s.type === 'COMPONENT_SET' ? s.children : [s];
    const links = propLinks(members, new Set(Object.keys(s.componentPropertyDefinitions || {})));
    // …and the slot layers each slot property is (0.137.0): Figma joins them by the layer's
    // `componentPropertyReferences.slotContentId` (developers.figma.com, working with component properties; plugin
    // typings 1.142.0 do not list the key), kept in the slot's own record as `layers` (and `variants` where only some
    // variants hold it), never named after the layer
    // (every slot's list written, empty where no layer references it, so a reader tells an unbound slot from an older
    // walk that read none)
    for (const prop of Object.keys(slots)) slots[prop].layers = [];
    for (const [prop, l] of Object.entries(propLinks(members, new Set(Object.keys(slots)), ['slotContentId'], Object.keys(defs)))) {
      if (!slots[prop]) continue;
      slots[prop].layers = l.layers;
      if (l.variants) slots[prop].variants = l.variants;
      if (l.layerVariants) slots[prop].layerVariants = l.layerVariants;
    }
    const variants = [];
    // A slice of the set's walks, `slice[id]` = [from, to), in the order they run (each variant, then each boolean's flip
    // of each variant): a set too large for one call is walked in several, its slices joined in order (mcp.mjs join;
    // the cloud ends a call at about 200 s, 2 170 walks of one set ran past it, 2026-12-07). Every other field is the
    // whole set's in each slice.
    const cut = slice && slice[s.id];
    let walkAt = -1;
    let stopAt = -1;
    const takes = () => {
      walkAt++;
      if (cut && (walkAt < cut[0] || walkAt >= cut[1])) return false;
      if (stopAt >= 0) return false;
      if (until && walkedHere && Date.now() > until) { stopAt = walkAt; return false; }
      walkedHere++;
      return true;
    };
    // Each variant's place in its set, beside its tree (never its x and
    // y, which readers add up as a layer's place in its parent): the set's
    // arrangement is the library's, and a drawing that invents a grid of
    // boxes overlaps what paints outside them (a tooltip's bubbles).
    for (const v of members) {
      if (!takes()) continue;
      treeName = v.name; trail.length = 0;
      const t = await walk(v, 0);
      if (s.type === 'COMPONENT_SET') t.place = { x: round(v.x), y: round(v.y) };
      variants.push(t);
    }
    // A boolean property is a variant the grid does not show: it hides or
    // shows layers inside every variant. Each one is flipped from its
    // default on each variant — one at a time, never the power set — and
    // walked as its own tree named `<variant>, <Prop>=<value>`, so a story
    // can measure it like any other. The instance is walked live, as the
    // frame it would detach to (flippedWalk), and removed: never detached,
    // because detaching an instance whose nested instances hold filled
    // slots left Figma's publish dialog counting its component modified
    // (two components of one library, 0.111.0).
    const booleans = Object.keys(defs).filter((k) => defs[k].type === 'BOOLEAN');
    for (const k of booleans) {
      const flipped = !defs[k].defaultValue;
      for (const v of members) {
        if (!takes()) continue;
        const inst = /** @type {ComponentNode} */ (v).createInstance();
        // where it could not move to the temporary page it sits on a real one, so it goes whatever is thrown
        try {
          place(scratch(), inst);
          // the tree must measure the component as drawn, and re-hug what
          // the boolean leaves where the component hugs (sizedLike)
          sizedLike(inst, v);
          inst.setProperties({ [k]: flipped });
          treeName = `${v.name}, ${named(k)}=${flipped ? 'True' : 'False'}`; trail.length = 0;
          const tree = await flippedWalk(inst, v);
          tree.name = treeName;
          variants.push(tree);
        } finally { if (!inst.removed) inst.remove(); }
      }
    }
    // The designer's guidance, as written: purpose, Usage, Don't. Always
    // sent, empty included, so a description deleted in Figma is a change a
    // diff can see. Markdown, because the structured form uses headings.
    const description = unescaped(s.descriptionMarkdown || s.description || '');
    // The default variant as drawn, for documentation before any code
    // exists: the only preview a design-only project can have. Sent beside
    // the components, like graphics, not inside them: a receiver copies a
    // component's keys into a committed spec, and a base64 image there is a
    // megabyte of diff on every snapshot.
    if (withIcons) {
      const shown = s.type === 'COMPONENT_SET' ? (s.defaultVariant || s.children[0]) : s;
      try {
        const bytes = await timed('export', shown.exportAsync({ format: 'PNG', constraint: { type: 'SCALE', value: 2 } }));
        // (its set's id and key, as its component carries them: the receiver files it by key, never by the order of
        // two of one name, which one failed export would shift)
        /** @type {{ name: string, id: string, key: string, w: number, h: number, png: string, dark?: string, anatomy?: any, variants?: {name: string, png: string, dark?: string}[] }} */
        const preview = { name: componentName(s), id: s.id, key: s.key, w: Math.round(shown.width), h: Math.round(shown.height), png: figma.base64Encode(bytes) };
        previews.push(preview);
        {
          // Dark, where the file has a dark mode. An instance inside a frame set to dark: modes are inherited, so
          // the component itself is never touched. Sized as drawn, as the
          // boolean walk above does (sizedLike). The frame must not clip: a new frame is 100 by
          // 100 and clips, which cut every render at 100px and every
          // shadow at its top and left edge.
          const darkOf = async (/** @type {ComponentNode} */ node) => {
            const frame = figma.createFrame();
            scratch().appendChild(frame);
            frame.clipsContent = false;
            /** @type {InstanceNode | null} */ let made = null;
            try {
              const inst = made = node.createInstance();
              // the mode goes on the frame that holds it, or on the instance itself where it cannot be held
              const held = place(frame, inst);
              sizedLike(inst, node);
              // Every collection the render binds, nested instances included:
              // the walk stops at an instance, so an icon's colour, bound
              // inside the icon, came from a collection it never met and
              // stayed light-mode dark on a dark button.
              for (const n of [inst, ...inst.findAll(() => true)]) {
                for (const b of Object.values(/** @type {any} */ (n).boundVariables || {})) for (const a of [].concat(b)) if (a && a.id) await variable(a.id);
              }
              const dark = await darkModes();
              if (!dark.length) return null;
              for (const { c, m } of dark) (held ? frame : inst).setExplicitVariableModeForCollection(c, m.modeId);
              return figma.base64Encode(await inst.exportAsync({ format: 'PNG', constraint: { type: 'SCALE', value: 2 } }));
            } catch (e) { return refusedRead(`${componentName(s)}'s dark picture (${node.name})`, e); /* the light preview still ships */ } finally { frame.remove(); if (made && !made.removed) made.remove(); }
          };
          const d = await darkOf(/** @type {ComponentNode} */ (shown));
          if (d) preview.dark = d;
          // An asset library's variants, each an asset of its own, in both
          // modes: a logo bound to the theme vanished on the docs' dark
          // ground when only its light render was sent.
          if (assetLibrary && members.length > 1) {
            preview.variants = [];
            for (const v of members) {
              try {
                const vd = d ? await darkOf(/** @type {ComponentNode} */ (v)) : null;
                preview.variants.push({ name: v.name, png: figma.base64Encode(await v.exportAsync({ format: 'PNG', constraint: { type: 'SCALE', value: 2 } })), ...(vd && { dark: vd }) });
              } catch (e) { refusedRead(`${componentName(s)}'s picture of ${v.name}`, e); /* the rest still ship */ }
            }
          }
        }
        try { const a = await anatomyOf(s, shown); if (a) preview.anatomy = a; } catch (e) { refusedRead(`${componentName(s)}'s anatomy`, e); /* the preview still ships */ }
      } catch (e) { refusedRead(`${componentName(s)}'s picture`, e); /* its spec still ships */ }
    }
    // a page that is not the component's own is a namespace: the Graphic
    // page's Switch is not the control.
    //
    // `figmaName` is what the file itself calls it, sent only where the
    // namespace changed the name. Without it the two cases are one string:
    // a component the plugin prefixed (`cursor` on the Graphic page) and one
    // actually named `Graphic/cursor` in Figma both arrive as
    // `Graphic/cursor`, and a name check reading the store cannot tell them
    // apart. It reported six bare-slash findings against a library that has
    // none, which a live run of the same file disproved.
    const display = componentName(s);
    const own = s.name.trim();
    // The component's own published key, so an instance recorded against it
    // can be resolved to THIS spec without matching a display name. The id
    // is already here and is the within-file fallback for a local-only
    // component, which has no key.
    // `slots` only where the set has one, so its absence on a component
    // without slots is not mistaken for a snapshot that cannot see them.
    // (a slice says its walks and the set's whole count, so the join can tell a slice that never ran, or a set changed
    // between the plan and its parts, from a set walked whole)
    // (stopped for its time: this set's walks so far a slice, none left out of the count; the next call takes the rest)
    const from = cut ? cut[0] : 0;
    if (stopAt >= 0) cutShort = { id: s.id, at: stopAt, of: walkAt + 1 };
    if (stopAt === from) return;
    const to = stopAt >= 0 ? stopAt : cut ? cut[1] : walkAt + 1;
    laterModeVersions();
    const base = { name: display, id: s.id, page: pageName, description, props, variants, ...((cut || stopAt >= 0) && { slice: [from, to, walkAt + 1] }) };
    if (Array.isArray(s.documentationLinks) && s.documentationLinks.length) base.documentationLinks = s.documentationLinks.map((l) => ({ uri: l.uri }));
    if (Object.keys(swapDefaults).length) base.swapDefaults = swapDefaults;
    if (Object.keys(textDefaults).length) base.textDefaults = textDefaults;
    // the set's size, with its variants' places above
    // and its own auto layout where it has one (0.102.0): a variant filling its set fills that layout's room, which a
    // drawing of the set laid out by hand cannot give it
    // …and its own stroke, minimum and maximum, as a frame's (0.108.0): a set whose stroke takes room in its layout
    // keeps its variants that far in from its padding, which a drawing taking none put 1 px off (38 components of one
    // library); in auto layout whether it takes room is said either way, so an older walk's set is told from a set
    // with no stroke
    if (s.type === 'COMPONENT_SET') {
      const al = autoLayout(s);
      base.set = { w: round(s.width), h: round(s.height), ...al, ...(al.layout && 'layoutSizingHorizontal' in s && { sizing: s.layoutSizingHorizontal + '/' + s.layoutSizingVertical }) };
      await strokeOf(s, base.set);
      if (al.layout && !('strokesInLayout' in base.set) && 'strokesIncludedInLayout' in s) base.set.strokesInLayout = s.strokesIncludedInLayout;
      // …and its fills, dash and corners, as a frame's (0.135.0): a drawing painted every set its own violet dashes on
      // no fill at radius 5, the library's never read
      if (Array.isArray(s.fills) && s.fills.length) { const f = await paintNames(s.fills); if (f.length) base.set.fills = f; }
      if (Array.isArray(s.dashPattern) && s.dashPattern.length) base.set.dashed = s.dashPattern.map(round);
      if ('cornerRadius' in s && clean(s.cornerRadius) !== 0) base.set.radius = clean(s.cornerRadius) === 'mixed' && 'topLeftRadius' in s ? [s.topLeftRadius, s.topRightRadius, s.bottomRightRadius, s.bottomLeftRadius] : clean(s.cornerRadius);
      // (every binding of its own, as a frame's: its stroke's alone until 0.135.0, its padding, gap and corners unsaid)
      const bound = await numberBindings(s);
      if (bound) base.set.bindings = bound;
      sizeLimits(s, base.set);
    }
    // the variables its walks and its own fields record by name, by id, key and collection's id (0.135.0; a slice's own,
    // joined by tools/snapshot/mcp.mjs joinSlices). The previews' lookups record nothing
    const variables = takeVars();
    if (variables) base.variables = variables;
    if (Object.keys(slots).length) base.slots = slots;
    if (Object.keys(links).length) base.links = links;
    // which variant Figma treats as the default, so a contract's defaults are Figma's
    if (s.type === 'COMPONENT_SET' && s.defaultVariant) base.defaultVariant = s.defaultVariant.name;
    if (s.key) base.key = s.key;
    if (lent) base[lent] = true;
    components.push(own === display ? base : Object.assign({ name: display, figmaName: own }, base));
  };
  // each list is its page's: the page a component is filed under (0.65.0 dropped it, and every library snapshot
  // stopped on `page is not defined`)
  for (const [i, list] of sets.entries()) {
    const page = wanted[i];
    for (const s of list) await walkSet(s, page.name, until);
  }
  /* Then another library's components the walk met placed (remoteMet), and those met inside them, each walked whole as
     the library's own sets are (its time asked between them, never inside one), on REMOTE_PAGE: a snapshot's run
     (collectLibrary), or a run in parts' last calls, given what its parts met. Any other call (a part, a reader's
     scoped walk) walks none, and a part leaves what it met in remoteMet for its caller. */
  if (remote) {
    const done = new Set(remoteDone || []);
    // (a Map's iteration takes the entries added while it runs: a main met inside one walked here is walked too)
    for (const [key, { id, remote: theirs }] of remoteMet) {
      if (done.has(key) || cutShort) continue;
      if (until && walkedHere && Date.now() > until) { remoteLeft = true; break; }
      done.add(key); remoteWalked.push(key);
      let gone = 'is not in the file to read'; const s = await nodeById(id).catch((e) => { gone = `was refused by Figma: ${message(e)}`; return null; });
      if (!s || (s.type !== 'COMPONENT_SET' && s.type !== 'COMPONENT')) { unreadable.push({ name: key, page: theirs ? REMOTE_PAGE : ORPHAN_PAGE, reason: `the main ${id}, met placed, ${gone}` }); continue; }
      // (one of the file's own, deleted: its page and mark its own, never another library's)
      const lent = s.remote ? 'remote' : 'orphan', at = s.remote ? REMOTE_PAGE : ORPHAN_PAGE;
      count++; walkedHere++;
      // (one whose read left a lookup unanswered is left unread and said, its lookups and preview taken back: a lent main Figma is
      // slow to give, never the reason the library's own snapshot is refused (2 of 216 lent mains of one copy, 2026-12-15).
      // Its timeouts stay counted: past three, the rest are not asked, each said the same way)
      const was = { unanswered, unread: unread.length, n: components.length, previews: previews.length };
      // (a deleted main Figma refuses to read, or to place for a flip, is said and taken back, never the snapshot's end)
      let threw = null;
      try { await walkSet(s, at, 0, lent); } catch (e) { if (!s.remote) threw = e; else throw e; }
      if (threw) {
        unreadable.push({ name: componentName(s), page: at, reason: `a deleted component left unread: ${message(threw)}` });
        components.length = was.n; previews.length = was.previews; unanswered = was.unanswered; unread.length = was.unread;
      } else if (unanswered > was.unanswered) {
        unreadable.push({ name: componentName(s), page: at, reason: `${s.remote ? "another library's" : 'a deleted'} component left unread: ${unanswered - was.unanswered} lookup(s) inside it went unanswered` });
        components.length = was.n; previews.length = was.previews; unanswered = was.unanswered; unread.length = was.unread;
      }
    }
  }
  lookingAt = null;
  return components;
}

/** A post that reached nothing: the window offers the download instead. */
class Unreachable extends Error {}
/** @param {unknown} e */
// a property's name without the id Figma appends (`Label#12:3`); a `#` the name itself holds (`# of lines`) stays
const bare = (k) => k.replace(/#\d+:\d+$/, '');
// whether another of these properties has its name too, and the name each is recorded by: its own, or Figma's key where two share it
const twinIn = (/** @type {string[]} */ keys, /** @type {string} */ k) => keys.some((x) => x !== k && bare(x) === bare(k));
const nameIn = (/** @type {string[]} */ keys, /** @type {string} */ k) => (twinIn(keys, k) ? k : bare(k));
const message = (e) => String((e && typeof e === 'object' && /** @type {{message?: unknown}} */ (e).message) || e);
/** The router refused the code: the window asks for it again. */
class Unpaired extends Error {}
class Cancelled extends Error {}

// ---- the window and the headless entry: everything below runs from the UI or a bridge, never from use_figma's run,
// which calls collectLibrary itself and is cut here to stay under its size cap (tools/snapshot/mcp.mjs, CUT).

/* Which frames a screens run reads (snapshot-standard rule 24): with SCREENS true, every frame and section at a page's
   top; a frame ready for dev with its tree, the rest by name alone. With SCREENS a list of frame ids (the screens leg's
   read back, tools/component-contract/eval.mjs --screens), those frames alone, each with its tree, marked or not: a
   frame a drawing just made carries no dev status, and is read for what it holds. */
function screenRead(f, wanted) {
  if (f.type !== 'FRAME' && f.type !== 'SECTION') return null;
  if (wanted) return wanted.has(f.id) ? 'tree' : null;
  return f.devStatus ? 'tree' : 'name';
}

async function collectScreens() {
  glyphOfMain.clear(); unreadable = [];
  freshLookups();
  guessed.clear();
  walkWhole = true;
  depthCap = 32;
  sourceSeen.clear(); // a component's notes are read fresh each run
  await loadPages(true);
  const screens = [];
  // The section a page sits in: the nearest header page above it. A page
  // named with a leading dash is a member ("-- Main screens"), or a divider
  // when it is nothing but dashes, which ends the section; any other page is
  // a header and starts one. Two sections may each hold a "-- Main screens",
  // so a screen is addressed by section, page and name: snapshot-standard rule 24.
  let section = null, read = 0;
  const wanted = typeof SCREENS !== 'undefined' && Array.isArray(SCREENS) ? new Set(SCREENS) : null;
  const names = typeof SCREENS !== 'undefined' && SCREENS === 'names';
  const ready = figma.root.children.reduce((n, page) => n + page.children.filter((f) => screenRead(f, wanted) === 'tree').length, 0);
  for (const page of figma.root.children) {
    const role = sectionRole(page.name);
    if (role === 'divider') { section = null; continue; }
    if (role === 'header') section = page.name.trim();
    for (const f of page.children) {
      const reads = screenRead(f, wanted) && (names ? 'name' : screenRead(f, wanted));
      if (!reads) continue;
      // Ready for dev (or Completed) is the designer's own "this one counts",
      // and the API allows it only on a node directly under a page or section
      // — which is exactly this loop. An unmarked frame is a draft: its name
      // travels so the receiver can say what it passed over, its tree does
      // not. A name prefix was the alternative and would have been silent
      // when forgotten; this control is visible in the file. (Told which frames to read, each is read whole: screenRead.)
      const devStatus = (f.devStatus && f.devStatus.type) || null;
      if (reads === 'name') { screens.push({ section, page: page.name, frame: f.name, id: f.id, devStatus: names ? devStatus : null }); continue; }
      say('reading frames', read++, ready);
      // The frame as a picture, beside the frame as numbers. Every property
      // can match while the composition does not: an upside-down image, a
      // border drawn twice, a title that wraps — each measures identical and
      // each shipped. A person spotting them by holding the page next to the
      // frame is the thing this loop exists to replace, so the frame travels
      // with the snapshot and the check does the holding.
      // Scaled so the longest side is 1200: this is compared as regions, not
      // as pixels — two rasterisers never agree pixel for pixel — and a full
      // 9794-tall export would cost more than it tells.
      // (the export runs while the walk reads: the walk changes nothing in the file, so neither sees the other)
      const scale = Math.min(1, 1200 / Math.max(f.width, f.height));
      const [image, tree] = await Promise.all([
        Promise.resolve().then(() => timed('export', f.exportAsync({ format: 'PNG', constraint: { type: 'SCALE', value: scale } })))
          .then((bytes) => ({ scale, data: figma.base64Encode(bytes) })).catch((e) => refusedRead(`${page.name} / ${f.name}'s picture`, e)), // its tree still ships
        walk(f, 0),
      ]);
      laterModeVersions();
      screens.push({ section, page: page.name, frame: f.name, id: f.id, devStatus, image, tree });
    }
  }
  // (a read of chosen frames says so, and which it did not find at a page's top, so it is never stored as the file's
  // screens (payload.cjs) and its reader can fail on a frame missing)
  const scoped = wanted && { scoped: [...wanted], notFound: [...wanted].filter((id) => !screens.some((x) => x.id === id)) };
  return { _meta: { file: figma.root.name, fileKey: figma.fileKey, fileId: fileId(), snapshot: new Date().toISOString().slice(0, 10), plugin: VERSION, unrecorded: leftUnrecorded(), ...(guessed.size && { guessed: [...guessed] }), ...scoped, ...(names && { names: true }) }, ...(boundUnread().length + unreadable.length && { unreadable: [...boundUnread(), ...unreadable] }), screens };
}

/*
 * Is the router listening, asked BEFORE the button is live.
 *
 * Collecting a library is half a minute of reading the designer's file, and
 * until now the only way to learn nothing was listening was to spend it and be
 * told at the end. The UI greys the button out and shows the command instead.
 * Any answer is a router listening: one that answers 500 is up and broken, and
 * its own error is what the person needs, never "Nothing is listening" and a
 * snapshot quietly saved as a file (0.67.1).
 */
async function reachable() {
  try {
    const res = await fetch(SERVER, { method: 'GET' });
    return res.status > 0;
  } catch (e) {
    return false;
  }
}


if (!HEADLESS) {
  // What Snapshot keeps in the file, once: its id (fileId), and the plugin's entry in the right panel's Tools section
  // (the manifest's relaunchButtons carry the same command). Written only when missing: a receiver that compares edits
  // with releases would otherwise see every run as unreleased work. Quiet on a view-only file.
  const stamp = () => {
    try {
      if (!fileId()) figma.root.setPluginData('snapshotFileId', 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
      if (!('snapshot' in figma.root.getRelaunchData())) figma.root.setRelaunchData({ snapshot: 'Post tokens, components and frames to the repo' });
    } catch (e) { /* view-only */ }
  };
  const ready = () => Promise.all([kind(), reachable()]).then(([mode, up]) =>
    figma.ui.postMessage({ type: 'ready', mode, up, unpaired: up ? unpaired : '', audit: up && auditService, roles: fileRoles, assets: withAssets(), server: SERVER, file: figma.root.name, version: VERSION }));
  figma.clientStorage.getAsync('pairingCode').then((c) => { pairingCode = typeof c === 'string' ? c : ''; }, () => {}).then(ready);


  figma.ui.onmessage = async (/** @type {{type: string, icons?: boolean, audit?: boolean, height?: number, code?: string}} */ msg) => {
    try {
      // the code pasted into the window: kept, then the router asked again, so a wrong one is said at once
      if (msg.type === 'pair') {
        pairingCode = String(msg.code || '').trim();
        await figma.clientStorage.setAsync('pairingCode', pairingCode);
        await ready();
      }
      // read by the walk's next step (say); the run is stopped there, and its temporary page removed below
      if (msg.type === 'cancel') cancelled = true;
      if (msg.type === 'snapshot') {
        cancelled = false;
        stamp();
        figma.skipInvisibleInstanceChildren = true;
        const mode = await kind();
        if (refusedKind) throw new Error(`the router refused to answer for this file, so nothing was read. Its cause: ${refusedKind}`);
        /** @type {any} */ let payload;
        timing = {}; const began = Date.now();
        try {
          payload = mode === 'library' ? await collectLibrary(msg.icons !== false && withAssets()) : await collectScreens();
        } catch (e) {
          if (e instanceof Cancelled) throw e;
          // Figma's own message alone ("Cannot read properties of null") names no
          // cause a designer can act on; where it stopped does.
          throw new Error(`the snapshot stopped while reading the file, so nothing was sent (${message(e)}). Snapshot again; if it stops at the same place, reload the plugin (Plugins › Development › Reload).`);
        } finally { if (scratchPage) { scratchPage.remove(); scratchPage = null; } }
        const report = finishedLine(payload, msg.icons !== false, Date.now() - began);
        ('tokens' in payload ? payload.tokens : payload)._meta.timing = { ms: Date.now() - began, began: new Date(began).toISOString(), calls: timing };
        // Nothing listening: the snapshot is handed to the UI as a file to
        // save, so the plugin works for someone with no router and no repo.
        if (!(await reachable())) {
          say('saving the snapshot as a file');
          figma.ui.postMessage({ type: 'file', mode, report, name: `${figma.root.name} ${mode} snapshot.json`, text: JSON.stringify({ kind: mode, ...payload }) });
          return;
        }
        say('sending the snapshot');
        // "Update audit" unticked: the router records it with the delivery, and the audit service does not re-run
        const res = await fetch(routed(`/${mode}${auditService && msg.audit === false ? '?audit=0' : ''}`), { method: 'POST', body: JSON.stringify(payload) })
          .catch(() => { throw new Unreachable(`the router stopped answering, so nothing was written.`); });
        /* Not `res.ok` alone: the router replies once the receiver has finished,
           so the status IS the outcome and the body says what happened. This
           reported "done" over refused and crashed writes for as long as the
           reply came back the moment the payload landed. */
        const answer = await res.text();
        if (res.status === 401) throw new Unpaired(answer);
        if (!res.ok) throw new Error(answer || `the router answered ${res.status} and said nothing more, so the snapshot may not be written. Its output has the cause.`);
        // The router's own answer names who wrote it ("<project>: written"): a
        // repo's receiver or, for a design-only project, the toolkit's store.
        figma.ui.postMessage({ type: 'done', mode, report, answer });
      }
      if (msg.type === 'resize') figma.ui.resize(320, Math.min(420, Math.max(96, msg.height ?? 96)));
      if (msg.type === 'close') figma.closePlugin();
    } catch (e) {
      // the window says it beside the button; a toast as well said it twice
      figma.ui.postMessage({ type: 'failed', text: message(e), unreachable: e instanceof Unreachable, unpaired: e instanceof Unpaired, cancelled: e instanceof Cancelled });
    }
  };
}

/*
 * The facts the audit's tokens and icons stages read (figma-foundations-audit
 * scripts/library.mjs, liveView), from the live file: the tokens payload, the
 * icon facts without their SVGs, the variables the file's own components bind,
 * each by its name, id, key and collection's id, and how many components it has off the icon and scratch pages. The
 * same reader as a snapshot, so the live audit and the store cannot describe a
 * token in two shapes (toolkit-standard §D 5).
 */
async function collectFacts() {
  await loadPages();
  say('reading the variables and styles');
  const tokens = await collectTokens();
  const iconPage = figma.root.children.find(isIconPage);
  const iconSets = iconPage ? componentSets(iconPage) : [];
  const icons = await iconFacts(iconSets, false);
  // what the components bind, off the icon page as the stored specs are: what an icon binds counts through the icon facts (owns.iconVariables)
  const pages = storedPages().filter((p) => p !== iconPage);
  /** @type {Map<string, any>} */ const used = new Map();
  const bound = await boundOn(pages);
  // (a variable Figma does not give is one whose use is not known: counted and said, never read as unused. A collection's id
  // among them, a mode a layer sets, names no variable)
  // (an icon's own among them, asked by iconFacts)
  let lost = 0;
  for (const id of new Set(icons.flatMap((i) => (i.variables || []).map((v) => v.id)))) if (missed.has(id) && !bound.has(id)) lost++;
  for (const id of bound) {
    if (id.startsWith('VariableCollectionId:')) continue;
    const v = await variable(id).catch(() => { lost++; return null; });
    if (v) used.set(v.id, { name: v.name, ...varIds(v) }); else if (missed.has(id)) lost++;
  }
  const unread = [...bound.unread, ...refusedReads.values(), ...(lost ? [{ name: 'what the components and icons bind', reason: `Figma did not give ${lost} variable(s) they bind: which ones is not known` }] : [])];
  const components = pages.reduce((n, p) => n + componentSets(p).length, 0);
  return { tokens, icons, iconSets: iconSets.map((s) => s.name), iconPage: iconPage ? iconPage.name : null, used: [...used.values()].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : a.id < b.id ? -1 : 1)), components, ...(unread.length && { unreadable: unread }) };
}

// No `return` at the top level: Figma evaluates this file as a SCRIPT, and a
// top-level return is a SyntaxError there — the plugin was dead from the
// commit that added the headless branch until the console said "Illegal
// return statement". The bridge evaluates it as a function BODY and needs the
// value, so the service appends `return __headless();` when it serves this
// file for headless use (figma-audit/server.mjs).
/* The names more than one collection holds (sharedOf), from the collections collectTokens reads, by names alone: the
   file's own, and another library's a stored component binds (joined by name, one a local collection's name held
   apart as `<name> (remote)`, a bound variable its list leaves out added), with no value, style or font read. A scoped headless run's, when no SHARED is handed in. */
async function namesShared() {
  /** @type {Record<string, { values: Record<string, Record<string, number>> }>} */ const byName = {};
  const take = async (c, key = c.name, extra = []) => { const into = ((byName[key] ||= { values: { names: {} } }).values.names); for (const id of [...c.variableIds, ...extra]) { const v = await variable(id); if (v) into[v.name] = 1; } };
  const local = [...(await ownCollections()).values()], here = new Set(local.map((c) => c.name)), seen = new Set(), apartKeys = new Set();
  for (const c of local) await take(c);
  const ids = await boundVariableIds();
  for (const i of ids) {
    const isCol = i.startsWith('VariableCollectionId:');
    const v = isCol ? null : await variable(i).catch((e) => refusedRead(`variable ${i}`, e, ids.by.get(i)));
    const cid = isCol ? i : v && v.remote ? v.variableCollectionId : null;
    // (a bound variable of another library's collection whose list leaves it out: read with that collection, as collectTokens does)
    if (v && v.remote && cid && seen.has(cid)) { const g = await collectionOf(cid); if (g && !g.variableIds.includes(i)) await take(g, entryName(g, here), [i]); }
    if (!cid || seen.has(cid)) continue;
    seen.add(cid);
    const skip = timedOut > 2, got = await answered(() => figma.variables.getVariableCollectionByIdAsync(cid)).then((x) => (x === MISSED ? (gaveUp(cid, 'collection', skip), null) : x), (e) => refusedRead(`collection ${cid}`, e, ids.by.get(i)));
    if (got && !local.some((l) => l.id === got.id)) { const k = entryName(got, here); if (k !== got.name) apartKeys.add(k); await take(got, k, v && v.remote && !got.variableIds.includes(i) ? [i] : []); }
  }
  // (a collection kept apart repeats no name another holds, as collectTokens stores it)
  for (const k of apartKeys) {
    const held = new Set(Object.entries(byName).filter(([n]) => n !== k).flatMap(([, x]) => Object.keys(x.values.names)));
    for (const n of Object.keys(byName[k].values.names)) if (held.has(n)) delete byName[k].values.names[n];
  }
  return sharedOf(byName);
}
async function __headless() {
  // put back on the way out: the caller's next read (Audit lite's components scan, the bridge's next script) sees what it saw before
  const skip = figma.skipInvisibleInstanceChildren;
  figma.skipInvisibleInstanceChildren = true;
  walkWhole = false;
  depthCap = 12;
  await loadPages();
  const scope = typeof SCOPE !== 'undefined' && Array.isArray(SCOPE) && SCOPE.length ? new Set(SCOPE) : null;
  const pages = typeof PAGES === 'string' && PAGES ? new RegExp(PAGES) : null;
  // (where the library recorded an instance's layers, handed in by a reader of a drawing: see wholeAt)
  wholeAt = typeof WHOLE_AT !== 'undefined' && WHOLE_AT && typeof WHOLE_AT === 'object' ? new Map(Object.entries(WHOLE_AT).map(([k, v]) => [k, new Set(String(v).split(','))])) : null;
  // (the versions of a remote collection the library's own component sets modes on, handed in by a reader of a drawing: see laterModeVersions)
  modeCopies = typeof MODE_COPIES !== 'undefined' && Array.isArray(MODE_COPIES) ? /** @type {VariableCollection[]} */ ((await Promise.all(MODE_COPIES.map((/** @type {string} */ id) => collectionOf(id)))).filter((c) => c && c.remote)) : [];
  trail.length = 0;
  const section = typeof SECTION === 'string' && SECTION ? new RegExp(SECTION) : null;
  const exclude = typeof EXCLUDE !== 'undefined' && Array.isArray(EXCLUDE) && EXCLUDE.length ? new Set(EXCLUDE) : null;
  try {
    // a screens file's payload, as the window posts it to the router's /screens, its time said as the window says it
    // (tools/snapshot/mcp.mjs bridge: a screens snapshot through the Desktop Bridge, the snapshot plugin left unrun)
    if (typeof SCREENS !== 'undefined' && SCREENS) { timing = {}; const began = Date.now(); const out = await collectScreens(); out._meta.timing = { ms: Date.now() - began, calls: timing }; return out; }
    if (typeof FULL !== 'undefined' && FULL) return Object.assign(await collectLibrary(true), { fileKey: figma.fileKey || null, fileName: figma.root.name });
    if (typeof FACTS !== 'undefined' && FACTS) return Object.assign(await collectFacts(), { fileKey: figma.fileKey || null, fileName: figma.root.name, at: new Date().toISOString() });
    // (the names a binding records its collection for, as a whole run has them: those every collection the tokens hold
    // shares, another library's too. Handed in as SHARED (names.mjs sharedOf over the stored snapshot's collections), or
    // read by names alone, never the whole tokens)
    sharedNames = typeof SHARED !== 'undefined' && Array.isArray(SHARED) ? new Set(SHARED) : await namesShared();
    const components = await collectComponents({ withIcons: false, previews: [], darkModes: async () => [], scope, pages, section, exclude });
    return { components, ...(unanswered && { unanswered, unread: unread.slice(0, 40) }), ...(boundUnread().length + unreadable.length && { unreadable: [...boundUnread(), ...unreadable] }), fileKey: figma.fileKey || null, fileName: figma.root.name, at: new Date().toISOString() };
  } finally { figma.skipInvisibleInstanceChildren = skip; if (scratchPage) { scratchPage.remove(); scratchPage = null; } }
}
