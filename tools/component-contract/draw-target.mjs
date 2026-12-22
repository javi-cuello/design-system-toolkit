/* Which Figma file the round trip may draw components into: the project's own scratch file (its library settings'
   draw.scratch), never a production library. eval.mjs (--draw, --adopt-legacy, --projects … --draw), to-figma.mjs --run
   and the contract editor ask it before any probe, lock or call to Figma. The files the projects register are listed
   here once, for it, the screens leg's own gate (to-figma.mjs screenTargetRefusal) and what a run clears when it ends
   (cloud-draw.mjs productionFile). Tested by test-draw-target.mjs. */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { libraryOf } from '../parity/project.mjs';
const req = createRequire(import.meta.url);

/* Why a file is some project's own, one sentence, or null. `unread`: the context documents whose files could not be
   listed, { doc, text }: such a project answers only for a key its text holds, and blocks no other. */
export function registeredRefusal(key, { registered = new Set(), unread = [] }) {
  if (registered.has(key)) return `${key} is a file a project registers (its library, screens or docs file): never drawn into`;
  const held = unread.find((u) => u.text.includes(key));
  return held ? `${key} is in ${held.doc}, which cannot be read, so it may be that project's own file: fix that document first` : null;
}

/* Why components are not drawn into the file `into`, one sentence, or null where they may be. The rest is drawFacts'.
   `toolkitLibraries`: the toolkit's own copies of public design systems, whose variables live only there: one of those
   whose settings name itself as its scratch file is drawn in place. */
export function drawTargetRefusal({ into, scratch, libKey, registered, toolkitLibraries = new Set(), unread }) {
  if (!scratch) return 'no draw.scratch in its library settings: name the file it draws into there';
  if (into !== scratch) return `${into} is not its scratch file (draw.scratch, ${scratch}), the only file components are drawn into`;
  if (scratch === libKey) return toolkitLibraries.has(scratch) ? null : `its draw.scratch ${scratch} is the project's own library: name a scratch file there, a library is never drawn into`;
  const no = registeredRefusal(scratch, { registered, unread });
  return no && `its draw.scratch ${no}; name a scratch file there`;
}

/* The files every project registers, by its routing or as a library its audit settings name, under every projects root:
   the one in use, the default one and the registered ones, so a run in a copy under another root is held to the real
   projects' files too. { registered, unread } as registeredRefusal takes them, and `toolkitLibraries`: the libraries the
   public roots route (projects.cjs PUBLIC_MARK), less any key the default root or a registered private one holds. */
export function registeredFiles(P = req('../snapshot/projects.cjs')) {
  const registered = new Set(), open = new Set(), held = new Set(), unread = [], heldText = [];
  const real = (p) => { try { return fs.realpathSync.native(p); } catch { return path.resolve(p); } };
  const textOf = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
  const own = new Set([P.defaultRoot(), ...P.registeredRoots().filter((r) => !P.publicRoot(r))].map(real));
  const was = process.env.TOOLKIT_PROJECTS_ROOT;
  try {
    for (const root of new Set([P.root(), P.defaultRoot(), ...P.registeredRoots()].map(real))) {
      process.env.TOOLKIT_PROJECTS_ROOT = root;
      const add = (key, library) => { if (!key) return; registered.add(key); if (own.has(root)) held.add(key); else if (library && P.publicRoot(root)) open.add(key); };
      const { list } = P.projects();
      for (const doc of new Set([...list.map((p) => p.doc), ...P.homes().filter((h) => !list.some((p) => p.name === h.name)).map((h) => path.join(h.home, P.CONTEXT))])) {
        const text = textOf(doc), { files, error, missing } = P.routing(doc), settings = P.fenced(text, 'audit-settings');
        let libraries = {}, broken = !!error && !missing;
        try { libraries = (settings && JSON.parse(settings).libraries) || {}; } catch { broken = true; }
        for (const [kind, value] of Object.entries(files || {})) for (const { key } of P.entries(value)) add(key, kind === 'library');
        for (const key of Object.keys(libraries)) add(key, false);
        if (broken) { unread.push({ doc, text }); if (own.has(root)) heldText.push(text); }
      }
    }
  } finally { if (was === undefined) delete process.env.TOOLKIT_PROJECTS_ROOT; else process.env.TOOLKIT_PROJECTS_ROOT = was; }
  return { registered, unread, toolkitLibraries: new Set([...open].filter((k) => !held.has(k) && !heldText.some((t) => t.includes(k)))) };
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
