/* Which Figma file the round trip may draw components into: the project's own scratch file (its library settings'
   draw.scratch), never a production library. eval.mjs (--draw, --adopt-legacy, --projects … --draw), to-figma.mjs (--run,
   --patch, --verify, --lookup), looks.mjs and the contract editor ask it before any probe, lock or call to Figma. The files the projects register are listed
   here once, for it, the screens leg's own gate (to-figma.mjs screenTargetRefusal) and what a run clears when it ends
   (cloud-draw.mjs productionFile). A key says nothing of what the file is, so eval.mjs and to-figma.mjs also ask
   Figma before a run's first write (targetFileRefusal). And what any call into Figma is asked where it passes, by the
   two doors every script's code goes through (sendRefusal): the bridge's service and the cloud. Tested by test-draw-target.mjs. */
import fs from 'node:fs';
import path from 'node:path';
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
   `notScreens`: the files some project registers and does not name among its own screens files. */
export function registeredFiles(P = req('../snapshot/projects.cjs')) {
  const registered = new Set(), notScreens = new Set(), open = new Set(), held = new Set(), unread = [], heldText = [];
  const real = (p) => { try { return fs.realpathSync.native(p); } catch { return path.resolve(p); } };
  const textOf = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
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
        for (const key of Object.keys(libraries)) add(key, false, screens);
        if (broken) { unread.push({ doc, text }); if (own.has(root)) heldText.push(text); }
      }
    }
  } finally { if (was === undefined) delete process.env.TOOLKIT_PROJECTS_ROOT; else process.env.TOOLKIT_PROJECTS_ROOT = was; }
  return { registered, notScreens, unread, toolkitLibraries: new Set([...open].filter((k) => !held.has(k) && !heldText.some((t) => t.includes(k)))) };
}

/* Why the screens repair does not write in `key`, or null: a library or a docs file of any project, or one a document that
   cannot be read names. A project's own screens file passes, one that is its library too: the person's go names it. Asked
   with no call to Figma, so a branch of a library, or a published library no project registers, is not known here. */
export function screensWriteRefusal(key, { notScreens, unread } = registeredFiles()) {
  return keyRefusal(key) || (notScreens.has(key) ? `${key} is registered as a library or a docs file, not as a screens file: the screens repair never writes there` : registeredRefusal(key, { unread }));
}

/* What a read's code may write, in words, or null where the judge shows it writes nothing (toolkit-check/figma-writes.mjs
   unasked, by the plugin typings): { may } or { unread }, why it could not be judged. The last few answers are kept: one
   script is sent many times over. */
const judged = new Map();
function judge(code) {
  if (typeof code !== 'string' || !code.trim()) return { unread: 'none was handed over' };
  if (judged.has(code)) return judged.get(code);
  let is;
  try { const { unasked, api } = req('../toolkit-check/figma-writes.mjs'), all = unasked(code, '', api()); is = { may: all.length ? `${all.slice(0, 3).map((w) => `${w.what} (line ${w.line})`).join(', ')}${all.length > 3 ? ` and ${all.length - 3} more` : ''}` : null }; } catch (e) { is = { unread: String(e.message).split('\n')[0] }; }
  if (judged.size > 19) judged.delete(judged.keys().next().value);
  judged.set(code, is);
  return is;
}
const inWords = (t) => typeof t === 'string' && Boolean(t.trim());
function readRefusal(code) {
  const { may, unread } = judge(code);
  if (unread) return `refused: a read is judged by its code, and this one's could not be, so it may write: ${unread}`;
  return may && `refused: sent as a read, and its code may write: ${may}. What is not judged counts too: send it as a write, or say in words what it leaves there and clears (leaves: '<what>')`;
}

/* What a read sent with `leaves` is said to do, one line both doors print each time they send it, or null where its code
   is shown to write nothing: the words let it by, and nothing holds the code to them. */
export function readNotice({ does, code = null, leaves = null } = {}) {
  if (does !== 'reads' || !inWords(leaves)) return null;
  const { may, unread } = judge(code);
  return may || unread ? `sent as a read, may write: ${may || `its code could not be judged, ${unread}`}; says it leaves ${leaves.trim()}` : null;
}

/* Why a call is not sent into the file `key`, one line starting "refused", or null: asked of every call by the bridge's
   service (figma-audit/server.mjs exec) and the cloud (cloud-draw.mjs cloudExec), whatever gate its caller asked before.
   `does`: 'reads', nothing in the file is changed but what the run itself puts there and clears (a temporary page, a
   claim, its kept parts, an import), or 'writes', anything else. A write into a file a project registers needs `asked`:
   in words, who asked for that write. No default: a call that says neither is refused, never taken as a read.
   A read is judged by its `code` (toolkit-check/figma-writes.mjs unasked, by the plugin typings): a call or a property set
   passes only where it is shown to be no write, unless the caller says in words what it leaves there and clears (`leaves`).
   Those words are the caller's own: a write sent with them passes here, and the door prints what its code may write beside
   them (readNotice); nothing holds the code to the words. And a branch of a library is
   not known to be one (targetFileRefusal asks Figma that, before a drawing). `facts` is read for a write alone. */
export function sendRefusal(key, { does, asked = null, code = null, leaves = null, facts = registeredFiles } = {}) {
  if (does !== 'reads' && does !== 'writes') return "refused: a call into Figma says what it does there, does: 'reads' or 'writes', and this one does not (a dashboard page open since before that was asked: reload it)";
  if (does === 'reads') return inWords(leaves) ? null : readRefusal(code);
  if (!key) return 'refused: a write names no file, so nothing says whose it is: name the file';
  const bad = keyRefusal(key);
  if (bad) return `refused: ${bad}`;
  if (typeof asked === 'string' && asked.trim()) return null;
  const known = facts(), no = known.toolkitLibraries.has(key) ? null : registeredRefusal(key, known);
  return no && `refused: ${no}, unless the person asked for that write (asked: '<who asked>')`;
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
   TOOLKIT_LIBRARY_UPDATE is set by serve.mjs alone, on the update the person confirmed: a mark that stops a run made by
   mistake, no lock, since a shell can set it too. The update read back
   (`readBack`, --verify) changes no component, so needs neither: only the editor's word that it clears what the reading
   keeps there (TOOLKIT_CLEARS_KEPT). */
export function patchRefusal(label, into, { base = null, readBack = false, env = process.env } = {}) {
  if (into !== libraryOf(label).libKey) return drawRefusal(label, into);
  return readBack ? (env.TOOLKIT_CLEARS_KEPT === 'contract-editor' ? null : `${label}: ${into} is its library, read back only by the contract editor after its update`) : base && env.TOOLKIT_LIBRARY_UPDATE === 'contract-editor' ? null : `${label}: ${into} is its library, updated only from the contract editor: open the component there, Edit as draft, then Figma, Update the library component`;
}

/* Why the file `into` is not written, by what Figma says it is: a branch, of a library or of any other file; a published
   library no project registers (version.cjs `publishedLists`: one that publishes variables alone lists nothing there, so it
   passes as unpublished); or a file whose answer could not be read. Null for an unpublished
   file of its own. Asked after the gates above, which need no call, and which alone let a registered file by (a toolkit
   library drawn in place, a screens file, the editor's confirmed update): one is not asked for its publishes. Without
   `branch_data` a branch answers as any file does (figma-fact:rest-branch-names-its-main-file).
   Every process that writes asks for itself: an answer handed on in the environment is one anything could have set. */
export async function targetFileRefusal(into, { token, facts = registeredFiles, fetch, sleep, published = req('../snapshot/version.cjs').publishedLists }) {
  const unread = (why) => `${into} could not be read, so it is not known to be a file of its own: ${String((why && why.message) || why).split('\n')[0]}`;
  if (!token) return unread('no Figma token on this machine; store one with bin/set-key figma');
  let file;
  try { file = await (await import('./cloud-draw.mjs')).readFile(into, token, { query: 'depth=1&branch_data=true', what: `${into}, the file drawn into`, fetch, sleep }); } catch (e) { return unread(e); }
  if (!file || !file.document) return unread('Figma answered with no document');
  const known = facts(), main = file.mainFileKey;
  if (main) return `${into} is a branch of ${registeredRefusal(main, known) || main}. A branch merges into its main file: name a separate Figma file`;
  if (known.registered.has(into)) return null;
  let last;
  try { last = await published(into, token); } catch (e) { return unread(e); }
  return last && `${into} is a published library (last published ${last.at}): files that use it take what is published there. Name an unpublished Figma file`;
}

/* Why a tool that draws no component but leaves something in a file while it runs (a probe's page, its imports) is not
   run in `key`, or null: any file but a project's own, or a toolkit copy drawn in place (figma-audit/probe.mjs,
   probes/probe.mjs). */
export async function probeRefusal(key, { token, facts = registeredFiles() }) {
  return keyRefusal(key) || (facts.toolkitLibraries.has(key) ? null : registeredRefusal(key, facts)) || targetFileRefusal(key, { token, facts: () => facts });
}
