/* Which Figma file the round trip may draw components into: the project's own scratch file (its library settings'
   draw.scratch), never a production library. eval.mjs (--draw, --adopt-legacy, --projects … --draw), to-figma.mjs (--run,
   --patch, --verify, --lookup), to-figma-tokens.mjs, looks.mjs and the contract editor ask it before any probe, lock or
   call to Figma. The files the projects register are listed
   here once, for it, the screens leg's own gate (to-figma.mjs screenTargetRefusal) and what a run clears when it ends
   (cloud-draw.mjs productionFile). A key says nothing of what the file is, so eval.mjs and to-figma.mjs also ask
   Figma before a run's first write (targetFileRefusal). And what any call into Figma is asked where it passes, by the
   two doors every script's code goes through (sendRefusal): the bridge's service and the cloud. Tested by test-draw-target.mjs. */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { libraryOf } from '../parity/project.mjs';
const req = createRequire(import.meta.url);

/* Why a text is no file key, one sentence, or null: an address, a branch's path or a stray space reaches the same file as
   the key in it, and equals no key the registry lists, so every comparison below would let it by. */
export const keyRefusal = (key) => (/^[A-Za-z0-9]+$/.test(key) ? null : `${JSON.stringify(key)} is not a Figma file key: write the file's key alone, letters and digits, as its address has it after /design/`);

/* Why a file is some project's own, one sentence, or null. `unread`: the context documents whose files could not be
   listed, { doc, text }: such a project answers only for a key its text holds, and blocks no other. */
export function registeredRefusal(key, { registered = new Set(), unread = [] }) {
  if (registered.has(key)) return `${key} is a file a project registers (its library, screens or docs file): never drawn into`;
  const held = unread.find((u) => u.text.includes(key));
  return held ? `${key} is in ${held.doc}, which cannot be read, so it may be that project's own file: fix that document first` : null;
}

/* Why components are not drawn into the file `into`, one sentence, or null where they may be. The rest is drawFacts'.
   `toolkitLibraries`: the toolkit's own copies of public design systems, whose variables live only there: one of those
   whose settings name itself as its scratch file is drawn in place. A library is not drawn into because a draw makes a new
   set: one drawn again under a published set's name is another component (figma-fact:same-name-redraw-is-a-new-component),
   and an instance of the old one stays on it (figma-fact:instance-stays-on-deleted-main). It is updated in place
   (patchRefusal). */
export function drawTargetRefusal({ into, scratch, libKey, registered, toolkitLibraries = new Set(), unread }) {
  if (!scratch) return 'no draw.scratch in its library settings: name the file it draws into there';
  const bad = keyRefusal(scratch);
  if (bad) return `its draw.scratch ${bad}`;
  if (into !== scratch) return `${into} is not its scratch file (draw.scratch, ${scratch}), the only file components are drawn into`;
  if (scratch === libKey) return toolkitLibraries.has(scratch) ? null : `its draw.scratch ${scratch} is the project's own library: name a scratch file there, a library is never drawn into: a published set drawn again under its name is a new component, and what uses the old one stays on it`;
  const no = registeredRefusal(scratch, { registered, unread });
  return no && `its draw.scratch ${no}; name a scratch file there`;
}

/* The files every project registers, by its routing or as a library its audit settings name, under every projects root:
   the one in use, the default one and the registered ones, so a run in a copy under another root is held to the real
   projects' files too. { registered, unread } as registeredRefusal takes them, and `toolkitLibraries`: the libraries the
   public roots route (projects.cjs PUBLIC_MARK), less any key the default root or a registered private one holds; and
   `notScreens`: the files some project registers and does not name among its own screens files; and `scratches`: the files
   some project names as its scratch file (draw.scratch). */
export function registeredFiles(P = req('../snapshot/projects.cjs')) {
  const registered = new Set(), notScreens = new Set(), open = new Set(), held = new Set(), scratches = new Set(), unread = [], heldText = [];
  const { realOf: real, readOr: textOf } = req('../snapshot/projects.cjs');
  const own = new Set([P.defaultRoot(), ...P.registeredRoots().filter((r) => !P.publicRoot(r))].map(real));
  const was = process.env.TOOLKIT_PROJECTS_ROOT;
  try {
    for (const root of new Set([P.root(), P.defaultRoot(), ...P.registeredRoots()].map(real))) {
      process.env.TOOLKIT_PROJECTS_ROOT = root;
      const add = (key, library, screens) => { if (!key) return; registered.add(key); if (!screens.has(key)) notScreens.add(key); if (own.has(root)) held.add(key); else if (library && P.publicRoot(root)) open.add(key); };
      const { list } = P.projects();
      for (const doc of new Set([...list.map((p) => p.doc), ...P.homes().filter((h) => !list.some((p) => p.name === h.name)).map((h) => path.join(h.home, P.CONTEXT))])) {
        const text = textOf(doc), { files, error, missing } = P.routing(doc), settings = P.fenced(text, 'audit-settings');
        let libraries = {}, broken = !!error && !missing;
        try { libraries = (settings && JSON.parse(settings).libraries) || {}; } catch { broken = true; }
        const screens = new Set(P.entries((files || {}).screens).map((x) => x.key));
        for (const [kind, value] of Object.entries(files || {})) for (const { key } of P.entries(value)) add(key, kind === 'library', screens);
        for (const key of Object.keys(libraries)) { add(key, false, screens); const { scratch } = (libraries[key] || {}).draw || {}; if (scratch) scratches.add(scratch); }
        if (broken) { unread.push({ doc, text }); if (own.has(root)) heldText.push(text); }
      }
    }
  } finally { if (was === undefined) delete process.env.TOOLKIT_PROJECTS_ROOT; else process.env.TOOLKIT_PROJECTS_ROOT = was; }
  return { registered, notScreens, scratches, unread, toolkitLibraries: new Set([...open].filter((k) => !held.has(k) && !heldText.some((t) => t.includes(k)))) };
}

/* Why the screens repair does not write in `key`, or null: a library or a docs file of any project, or one a document that
   cannot be read names. A project's own screens file passes, one that is its library too: the person's go names it. Asked
   with no call to Figma; what only Figma knows of the file, screensFileRefusal asks after it. */
export function screensWriteRefusal(key, { notScreens, unread } = registeredFiles()) {
  return keyRefusal(key) || (notScreens.has(key) ? `${key} is registered as a library or a docs file, not as a screens file: the screens repair never writes there` : registeredRefusal(key, { unread }));
}

/* What a read may leave in a file: the one list, a kind by its name, the words it is told in, and the writes its code may
   hold, each as the judge names it (toolkit-check/figma-writes.mjs unasked). A caller names a kind (`leaves`), never words
   of its own. Each list is what the judge finds in the scripts sent as that kind, and test-draw-target.mjs holds the two
   equal: a script that gains a write reds that test until its kind lists it, and one that loses it leaves none behind.
   What passes under a kind is asked of the scripts themselves (kind-scripts.mjs), never of this list.
   What stays listed, and why the call cannot be left out: a property set by a name worked out as it runs, in a scan (the
   audits' own scripts tally so, and the plugin ships the same text), the screens' walk and the snapshot (what they hide and
   show again as they read); `eval` and `Function`, the doc generator's helpers and the snapshot's walk, longer than one call
   takes, so kept in the file and run from there; a throwaway page's `remove`, which clears what the check itself made.
   A call is listed by what it is called on (`i.remove`), never as a bare `remove`: the judge does not know what a name holds,
   so the bare method would let the removal of any node by. A name changed in a script reds that test until it is changed here. */
const listed = (text) => text.trim().split(/,\s+/);
const IMPORTS = listed(`figma.importComponentSetByKeyAsync, figma.importComponentByKeyAsync, figma.importStyleByKeyAsync, figma.variables.importVariableByKeyAsync`);
// (a table filled by names worked out as it runs, with a value the judge cannot show to be no method of Figma's; its name holds a comma)
const PUT = 'what may be a method, put under a name worked out as it runs';
// (the waits' own names, set on globalThis by every script that bounds what it waits for: to-figma.mjs DEADLINES)
const WAITS = listed('globalThis.__due set, globalThis.__wake set, globalThis.__after set, globalThis.__bounded set');
// (the question asked of a file whose read timed out, to-figma.mjs HEARD: sent under that read's own kind, it ends the waits overdue)
const WAKE = 'globalThis.__wake: not shown to be no write';
// (what the screens audit and repair both load: the judge that clones a screen onto a page of its own and removes it, run by an
// audit with --go and by a dry run; and the repair's fixes, in the same script, which only a write runs)
const SCREENS = [PUT, ...listed(`
    a property set by a name worked out as it runs, figma.importComponentByKeyAsync, g.__fcaLibraries set, set.layoutMode set, set.gridAutoTracks set, set.gridItemsPositioning set,
    set.gridColumnCount set, set.gridRowCount set, ?.setGridChildPosition, set.reorderRows, node.setBoundVariable, figma.variables.setBoundVariableForPaint, set.addComponentProperty,
    n.componentPropertyReferences set, globalThis.FCA set, n.removeOverrides, n.resetOverrides, figma.createPage, p.setPluginData,
    p.name set, p.remove, x.setBoundVariable, x.annotations set, x.setPluginData, x.setTextStyleIdAsync, x.textStyleId set, x.setFillStyleIdAsync, x.setStrokeStyleIdAsync, x.setEffectStyleIdAsync, x.setGridStyleIdAsync, x.setReactionsAsync, x.resize, x.clearExplicitVariableModeForCollection,
    x.setExplicitVariableModeForCollection, x.characters set, g.call: may be a method picked by a name worked out as it runs, x.setRangeTextStyleIdAsync, set.call: may be a method picked by a name worked out as it runs, x.setRangeFillStyleIdAsync,
    x.setRangeBoundVariable, c.setProperties, c.swapComponent, screen.clone, page.appendChild, clone.setExplicitVariableModeForCollection,
    clone taken from what has it, clone.remove, page.remove, Object.assign onto what may be a node`)];
export const KINDS = new Map(Object.entries({
  import: ['the library parts it imports', IMPORTS],
  probe: ["the library parts it imports, their keys kept in the file's shared data (neither in the library's own file)", [...IMPORTS.slice(0, 3), 'figma.root.setSharedPluginData']],
  look: ['the component it imports to look at, each instance it makes removed, and the waits\' own names on globalThis', [...WAITS, ...listed('d.createInstance, i.x set, i.remove, figma.importComponentSetByKeyAsync, figma.importComponentByKeyAsync, v.createInstance')]],
  forget: ['nothing: it clears what the runs kept', ['figma.root.setSharedPluginData']],
  wait: ["the wait's own names on globalThis (to-figma.mjs DEADLINES)", [...WAITS, WAKE, 'h.name: not shown to be no write']],
  memory: ["the waits' own names on globalThis; what else it sets it builds in memory", [...WAITS, WAKE, PUT]],
  scan: ['nothing: a scan sets only what it builds in memory, and may import a library variable to read it', [PUT, ...listed('a property set by a name worked out as it runs, resolveVar: may be a method picked by a name worked out as it runs, Object.assign onto what may be a node, figma.variables.importVariableByKeyAsync, e.paints set')]],
  'screens-scan': ['a throwaway page its override check clones a screen onto (--go), removed; the fixes its script holds are run by a write alone', [...SCREENS, 'FCA.guidelines: not shown to be no write']],
  'dry-run': ['a throwaway page it tries a reset or a swap on, removed; the writes it plans it makes none of', [...SCREENS, ...listed(`
    figma.root.setSharedPluginData, x.swapComponent, FunctionExpression: not judged, YieldExpression: not judged, host.clone, which: not shown to be no write, l.type set, l.name set,
    component.createInstance, i.name set, i.visible set, frame.visible set, parent.insertChild, i.resize, node.remove, x.remove, node.visible set, now.instance.remove,
    figma.variables.createVariableAlias, node.swapComponent, figma.variables.importVariableByKeyAsync, p.node.setBoundVariable, node.setTextStyleIdAsync, node.setRangeBoundVariable,
    figma.importStyleByKeyAsync, p.node.setTextStyleIdAsync, step.names: not shown to be no write, step.run: not shown to be no write, r.found set, p.was set, o.j set`)], { plans: true }],
  'doc-check': ["the page as it was: the doc generator's kept helpers, run from the file, read it back", listed('?: not shown to be no write, eval: not followed, DOCGEN.verifyDoc: not shown to be no write, result.expectation set, globalThis.readDocPage set, globalThis.verifyPage set')],
  snapshot: ["the run's claim, its temporary page and its kept parts, cleared when it ends; and the waits' own names on globalThis", [...WAITS, WAKE, PUT, ...listed(`
    figma.root.setSharedPluginData, globalThis.__RUN set, figma.createPage, p.setSharedPluginData, p.name set, __page.setSharedPluginData, unread.length set,
    r: not shown to be no write, a property set by a name worked out as it runs, globalThis.__step set, f.remove, figma.createFrame, f.name set, s.appendChild, f.setSharedPluginData,
    __holder.name set, __holder.setSharedPluginData, __box.name set, __holder.appendChild, __box.setSharedPluginData, ?.constructor: not shown to be no write,
    round: not shown to be no write, isShown: not shown to be no write, l.layerVariants set, figma.importComponentSetByKeyAsync, figma.importComponentByKeyAsync,
    exclude taken from what has it, ?.layerVariants set, trail.length set, v.createInstance, inst.setProperties, tree.name set, inst.remove, base.set.strokesInLayout set,
    base.set.fills set, base.set.dashed set, base.set.radius set, base.set.bindings set, previews.length set, ?: not shown to be no write, Function: not shown to be no write,
    Function: not followed, parent.appendChild, ?.appendChild, frame.clipsContent set, shown.createInstance, ?.count set, frame.remove, made.remove, figma.createText, t.fontName set,
    t.fontSize set, t.characters set, t.remove, inst.resize, inst.primaryAxisSizingMode set, inst.counterAxisSizingMode set, o.strokes set,
    o.strokeSides set, o.strokeAlign set, o.strokesInLayout set, o.strokeStyle set, o.strokeMiterLimit set, o.variableWidthStrokeProperties set, o.minWidth set, o.maxWidth set,
    o.minHeight set, o.maxHeight set, tokens._meta.variablesUnanswered set, tokens._meta.unansweredLookups set, res.json: not shown to be no write, node.createInstance,
    ?.setExplicitVariableModeForCollection, out._meta.timing set, scratchPage.remove, p.remove, figma.root.setPluginData, figma.root.setRelaunchData,
    ?._meta.timing set`)]],
}).map(([kind, [words, calls, more]]) => [kind, { words, calls: new Set(calls), ...more }]));

/* What a read's code may write (toolkit-check/figma-writes.mjs unasked, by the plugin typings): { all }, or { unread }, why
   it could not be judged. The last few answers are kept: one script is sent many times over. */
const judged = new Map();
function judge(code) {
  if (typeof code !== 'string' || !code.trim()) return { unread: 'none was handed over' };
  if (judged.has(code)) return judged.get(code);
  let is;
  try { const { unasked, api } = req('../toolkit-check/figma-writes.mjs'); is = { all: unasked(code, '', api()) }; } catch (e) { is = { unread: String(e.message).split('\n')[0] }; }
  if (judged.size > 19) judged.delete(judged.keys().next().value);
  judged.set(code, is);
  return is;
}
/* The first statement of a script that is none of the kind's own (kind-scripts.mjs foreignIn), { line, text }, or null: kept
   beside what the judge found, a kind each. */
function foreign(code, leaves) {
  const is = judge(code), had = (is.foreign ??= {});
  if (!(leaves in had)) try { had[leaves] = req('../component-contract/kind-scripts.mjs').foreignIn(code, leaves); } catch (e) { had[leaves] = { line: e.loc?.line ?? 1, text: String(e.message).split('\n')[0] }; }
  return had[leaves];
}
const told = (all) => `${all.slice(0, 3).map((w) => `${w.what} (line ${w.line})`).join(', ')}${all.length > 3 ? ` and ${all.length - 3} more` : ''}`;
function readRefusal(code, leaves) {
  const kind = KINDS.get(leaves), kinds = [...KINDS.keys()].join(', ');
  if (leaves != null && !kind) return `refused: what a read leaves is one named kind (${kinds}), and ${JSON.stringify(leaves)} is none`;
  const { all, unread } = judge(code);
  if (unread) return `refused: a read is judged by its code, and this one's could not be, so it may write: ${unread}`;
  // (`plans`: the kind's scripts hold their writes behind one line of their own, which says that this run makes none)
  if (kind?.plans && all.length && [...code.matchAll(/^const write = (true|false)\b/gm)].map((m) => m[1]).join() !== 'false') return `refused: sent as a read that leaves '${leaves}', and its code does not say, once, "const write = false", so it may make the writes it holds: send it as a write`;
  // (what a call is named proves nothing of the node it holds: a kind is for the toolkit's own scripts, so nothing else passes under one)
  const other = kind && foreign(code, leaves);
  if (kind ? !other : !all.length) return null;
  if (kind) return `refused: sent as a read that leaves '${leaves}' (${kind.words}), and line ${other.line} is no statement of that kind's own scripts: ${other.text}. Send it as a write, or with no kind where it writes nothing; a script of the toolkit's own is added in kind-scripts.mjs`;
  return `refused: sent as a read, and its code may write: ${told(all)}. What is not judged counts too: send it as a write, or name what it leaves there and clears (leaves: ${kinds})`;
}

/* The acts a person asks for that write into a file a project registers: the one list, each sent by the tool whose own gate
   asked the person first. `screens`: the act writes in a screens file, so never in one registered only as another kind;
   `published`: the person agreed to change a library that is published.
   The name is that tool's word, and no more: it stops a write nobody asked for, sent by a slip, and says at the door which
   act each write was; it does not prove the person was there, which only the sender's gate knows (the go on a dry run,
   confirmedUpdate, --in-place, the dashboard's button). */
export const ASKED = new Map(Object.entries({
  'the fix the person ran': {}, // the dashboard's Run (docs-site queue.js)
  "the contract editor's confirmed update": { published: true }, // to-figma.mjs --patch, past patchRefusal
  'the screen drawn in place, --in-place': { screens: true }, // to-figma.mjs --screen, past screenTargetRefusal
  "the person's go on the dry run": { screens: true }, // figma-screens-repair, past screensWriteRefusal
  'the comment the person asked for': {}, // figma-feedback.mjs --asked, which prints whose word it was
}));

/* What a call may write, one line both doors print each time they send it: a read sent with `leaves`, or a write a person
   asked for, by its act; null where a read's code is shown to write nothing, and for any other write. */
export function readNotice({ does, code = null, leaves = null, asked = null } = {}) {
  if (does === 'writes' && asked) return `sent as a write: ${asked}`;
  const kind = does === 'reads' && KINDS.get(leaves), { all = [] } = kind ? judge(code) : {};
  return all.length ? `sent as a read, may write: ${told(all)}; its kind, ${leaves}, leaves ${kind.words}` : null;
}
/* The same line, as a door prints it, for a reader of a run's output to pass over (eval-draw.mjs whyOf): it is said after a refusal
   on stdout, and had stood for its reason. */
export const NOTICE_LINE = /^\S+: sent as a (?:write: |read, may write: )/;

/* Why a call is not sent into the file `key`, one line starting "refused", or null: asked of every call by the bridge's
   service (figma-audit/server.mjs exec) and the cloud (cloud-draw.mjs cloudExec), whatever gate its caller asked before.
   `does`: 'reads', nothing in the file is changed but what the run itself puts there and clears (a temporary page, a
   claim, its kept parts, an import), or 'writes', anything else. A write into a file a project registers needs `asked`:
   which of the acts a person asks for it is (ASKED). No default: a call that says neither is refused, never taken as a read.
   A read is judged by its `code` (toolkit-check/figma-writes.mjs unasked, by the plugin typings): a call or a property set
   passes only where it is shown to be no write, or where each statement is one of the own scripts of
   the kind the caller names (`leaves`, KINDS; kind-scripts.mjs, which says what that does not hold); the door
   prints what such a read may write (readNotice). What only Figma knows of the file, a branch or a published
   library, is asked before a run's first write (targetFileRefusal, screensFileRefusal). `facts` is read for a write alone. */
export function sendRefusal(key, { does, asked = null, code = null, leaves = null, facts = registeredFiles } = {}) {
  if (does !== 'reads' && does !== 'writes') return "refused: a call into Figma says what it does there, does: 'reads' or 'writes', and this one does not (a dashboard page open since before that was asked: reload it)";
  if (does === 'reads') return readRefusal(code, leaves);
  if (!key) return 'refused: a write names no file, so nothing says whose it is: name the file';
  const bad = keyRefusal(key);
  if (bad) return `refused: ${bad}`;
  const known = facts();
  if (asked !== null && !ASKED.has(asked)) return `refused: what the person asked for is one named act (${[...ASKED.keys()].join('; ')}), and ${JSON.stringify(asked)} is none`;
  if (asked !== null) return ASKED.get(asked).screens && known.notScreens?.has(key) ? `refused: ${key} is registered as a library or a docs file, and '${asked}' writes in a screens file alone` : null;
  const no = known.toolkitLibraries.has(key) ? null : registeredRefusal(key, known);
  return no && `refused: ${no}, unless the person asked for that write (asked: '<the act>', one of draw-target.mjs ASKED)`;
}

/* What drawTargetRefusal is asked with, for one project: { scratch, libKey } and registeredFiles', or { error }. */
export function drawFacts(label) {
  const { error, libKey, lib } = libraryOf(label);
  return error ? { error } : { scratch: ((lib || {}).draw || {}).scratch, libKey, ...registeredFiles() };
}

/* Why `label`'s components are not drawn into `into`, the project named first, or null: the gate as a command asks it. */
export function drawRefusal(label, into) {
  const facts = drawFacts(label), why = facts.error || drawTargetRefusal({ into, ...facts });
  return why ? `${label}: ${why}` : null;
}

/* Why a component of `into` is not updated in place (to-figma.mjs --patch), or null: the project's own library only as
   the contract editor's confirmed update, with the contract it was made from (`base`), else the scratch file. In place, a
   published set keeps its key, its variants' keys and its property ids (figma-fact:edit-in-place-keeps-keys), and the
   publish after it changes none (figma-fact:publish-keeps-keys).
   TOOLKIT_LIBRARY_UPDATE is confirmedUpdate's answer, made by serve.mjs alone where the request says the person agreed in
   the page's dialog: it holds for that library, that node, that contract and that base, so one left set in a shell, or
   copied from another update, opens nothing. It proves which update was agreed to, not who made it: a program under the
   person's own account can do whatever the editor can, its request to the editor included. The update read back
   (`readBack`, --verify) changes no component, so needs neither: only the editor's word that it clears what the reading
   keeps there (keptCleared). `contract` and `base` are files, `target` the set's node id. */
export function patchRefusal(label, into, { base = null, target = null, contract = null, readBack = false, env = process.env } = {}) {
  if (into !== libraryOf(label).libKey) return drawRefusal(label, into);
  if (readBack) return keptCleared(into, { by: ['contract-editor'], env }) ? null : `${label}: ${into} is its library, read back only by the contract editor after its update`;
  const how = 'open the component there, Edit as draft, then Figma, Update the library component';
  if (!env.TOOLKIT_LIBRARY_UPDATE || !base || !target || !contract) return `${label}: ${into} is its library, updated only from the contract editor: ${how}`;
  let is; try { is = confirmedUpdate({ into, target, contract, base }); } catch (e) { return `${label}: ${into} is its library, and the update the person confirmed cannot be read (${e.message})`; }
  return env.TOOLKIT_LIBRARY_UPDATE === is ? null : `${label}: ${into} is its library, and this is not the update the person confirmed in the contract editor (another component, contract or base): ${how}`;
}

/* That what a run keeps in the file `into` is cleared when the run ends (toolkit-standard §D 29), said to the runs a
   command starts, in TOOLKIT_CLEARS_KEPT: by which command, `by`, in which process, for which file. It holds for that
   file and for that process's own runs alone, so a word left set in a shell, or set for another file, opens nothing. It
   says which running command took the clearing on, not that it was done: eval.mjs clearKept and the contract editor do it. */
export const clearsKept = (into, by) => `${by} ${process.pid} ${into}`;
/* Whether the command that started this run said it clears `into`. */
export const keptCleared = (into, { by = ['eval', 'contract-editor'], env = process.env } = {}) => by.some((b) => env.TOOLKIT_CLEARS_KEPT === `${b} ${process.ppid} ${into}`);

/* The one update of a library the person confirmed, as a text: its file, its node, and what the two files hold. */
export const confirmedUpdate = ({ into, target, contract, base }) => createHash('sha256').update(JSON.stringify([into, target, fs.readFileSync(contract, 'utf8'), fs.readFileSync(base, 'utf8')])).digest('hex');

/* Whether `key` has published variables, by Figma's REST API: { are } or { why }, the reason it would not say. It answers
   full members of an Enterprise organisation alone, for a token with file_variables:read, and refuses any other with a 403
   (developers.figma.com/docs/rest-api/variables-endpoints/, read 2026-12-24). */
async function publishedVariables(key, token, { fetch: send = globalThis.fetch, sleep } = {}) {
  try {
    const r = await req('./figma-rest.cjs').limited(() => send(`https://api.figma.com/v1/files/${key}/variables/published`, { headers: { 'X-Figma-Token': token }, signal: AbortSignal.timeout(30000) }), { what: `${key}'s published variables`, sleep });
    const said = await r.json(), { variables, variableCollections } = said.meta || {};
    if (!r.ok || !variables) return { why: `Figma answered ${r.status}${said.message || said.err ? `: ${String(said.message || said.err).slice(0, 160)}` : ''}` };
    return { are: Object.keys({ ...variables, ...variableCollections }).length > 0 };
  } catch (e) { return { why: String((e && e.message) || e).split('\n')[0] }; }
}

/* What Figma says the file `key` is, before anything is written there: { no }, why it could not be read, or { main }, the
   file it is a branch of (without `branch_data` a branch answers as any file does,
   figma-fact:rest-branch-names-its-main-file). */
async function fileIs(key, { token, fetch, sleep }) {
  const unread = (why) => ({ no: `${key} could not be read, so it is not known to be a file of its own: ${String((why && why.message) || why).split('\n')[0]}` });
  if (!token) return unread('no Figma token on this machine; store one with bin/set-key figma');
  let file;
  try { file = await (await import('./cloud-draw.mjs')).readFile(key, token, { query: 'depth=1&branch_data=true', what: `${key}, the file drawn into`, fetch, sleep }); } catch (e) { return unread(e); }
  return file && file.document ? { main: file.mainFileKey } : unread('Figma answered with no document');
}

/* What the file `key` itself says it publishes that REST will not (publishedVariables): { of, published }, how many
   variables and collections it holds and how many of them Figma gives any publish status but UNPUBLISHED. A read, by the
   Desktop Bridge the file is connected to (figma-fact:variable-publish-status: the cloud answers it too).
   Throws, saying why, where the file does not answer. */
export const PUBLISHES = `const all = [...await figma.variables.getLocalVariableCollectionsAsync(), ...await figma.variables.getLocalVariablesAsync()];
const said = await Promise.all(all.map((x) => x.getPublishStatusAsync()));
return { of: all.length, published: said.filter((s) => s !== 'UNPUBLISHED').length };`;
async function askFile(key) {
  const { connectedService, figmaExec } = await import('../figma-audit/services.mjs'), svc = await connectedService([key]);
  if (!svc) throw new Error('no Desktop Bridge is connected to it');
  return figmaExec(svc, key, PUBLISHES, 60000, { does: 'reads' });
}

/* Why a file is not written as a published library, or null: by its published components and styles (version.cjs
   `publishedLists`), and, where it lists none, its published variables: by REST, and where REST will not say, by the file
   itself (`ask`, askFile), which goes on only where it says none is published. A file some project names as its scratch
   file is not asked, as every component drawn would pay for it: it goes on, and the run says so (`say`). */
async function publishedRefusal(key, { scratches = new Set() }, { token, fetch, sleep, say = console.error, ask = askFile, published = req('../snapshot/version.cjs').publishedLists }) {
  let last;
  try { last = await published(key, token); } catch (e) { return `${key} could not be read, so it is not known to be a file of its own: ${String((e && e.message) || e).split('\n')[0]}`; }
  const use = 'files that use it take what is published there. Name an unpublished Figma file';
  if (last) return `${key} is a published library (last published ${last.at}): ${use}`;
  const { are, why } = await publishedVariables(key, token, { fetch, sleep });
  if (are) return `${key} is a published library (of variables): ${use}`;
  if (!why) return null;
  if (scratches.has(key)) { say(`${key} has no published component or style; whether it publishes variables is not known (${why}): if it does, do not draw there`); return null; }
  let own, not = 'it answered with no count';
  try { own = await ask(key); } catch (e) { not = String((e && e.message) || e).split('\n')[0]; }
  if (!own || !Number.isInteger(own.published)) return `${key} may be a published library: whether it publishes variables Figma's REST API does not say (${why}), and the file did not (${not}). Open ${key} in the Figma app with the Desktop Bridge plugin running, so it can say, and run this again; or name a file a project's settings give as its scratch file (draw.scratch)`;
  return own.published ? `${key} is a published library (of variables, ${own.published} of ${own.of} by the file's own word): ${use}` : null;
}

/* Why the file `into` is not written, by what Figma says it is: a branch, of a library or of any other file; a published
   library, registered or not; or a file whose answer could not be read. Null for an unpublished
   file of its own. Asked after the gates above, which need no call. Two are not asked for their publishes: a toolkit copy
   drawn in place, and a library a person agreed to change (`asked`, an act of ASKED with `published`).
   Every process that writes asks for itself: an answer handed on in the environment is one anything could have set. */
export async function targetFileRefusal(into, { facts = registeredFiles, asked = null, ...ask }) {
  const { no, main } = await fileIs(into, ask);
  if (no) return no;
  const known = facts();
  if (main) return `${into} is a branch of ${registeredRefusal(main, known) || main}. A branch merges into its main file: name a separate Figma file`;
  return known.toolkitLibraries.has(into) || (ASKED.get(asked) || {}).published ? null : publishedRefusal(into, known, ask);
}

/* Why the screens repair does not write in `key` by what Figma says it is, or null: a branch of a file it never writes in
   (screensWriteRefusal), or a published library no project registers. A branch of a screens file passes. */
export async function screensFileRefusal(key, { facts = registeredFiles, ...ask }) {
  const known = facts(), first = screensWriteRefusal(key, known);
  if (first) return first;
  const { no, main } = await fileIs(key, ask);
  if (no) return no;
  const held = main && screensWriteRefusal(main, known);
  if (held) return `${key} is a branch, and ${held}`;
  return known.registered.has(main || key) ? null : publishedRefusal(main || key, known, ask);
}

/* Why a tool that draws no component but leaves something in a file while it runs (a probe's page, its imports) is not
   run in `key`, or null: any file but a project's own, or a toolkit copy drawn in place (figma-audit/probe.mjs,
   probes/probe.mjs). */
export async function probeRefusal(key, { token, facts = registeredFiles() }) {
  return keyRefusal(key) || (facts.toolkitLibraries.has(key) ? null : registeredRefusal(key, facts)) || targetFileRefusal(key, { token, facts: () => facts });
}
