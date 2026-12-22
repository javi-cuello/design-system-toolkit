/* Which Figma file the round trip may draw components into: the project's own scratch file (its library settings'
   draw.scratch), never a production library. eval.mjs asks it on every path that writes components there (--draw,
   --adopt-legacy, --projects … --draw) before any probe, lock or call to Figma; the screens leg has its own gate
   (to-figma.mjs screenTargetRefusal). Tested by test-draw-target.mjs. */
import { createRequire } from 'node:module';
import { libraryOf } from '../parity/project.mjs';
const req = createRequire(import.meta.url);

/* Why components are not drawn into the file `into`, one sentence, or null where they may be. `registered`: the keys of
   every file a project registers. `toolkitLibraries`: the libraries of the public roots (projects.cjs PUBLIC_MARK), the
   toolkit's own copies of public design systems, whose variables live only there: one of those whose settings name
   itself as its scratch file is drawn in place. */
export function drawTargetRefusal({ into, scratch, libKey, registered = new Set(), toolkitLibraries = new Set() }) {
  if (!scratch) return 'no draw.scratch in its library settings: name the file it draws into there';
  if (into !== scratch) return `${into} is not its scratch file (draw.scratch, ${scratch}), the only file components are drawn into`;
  if (scratch === libKey) return toolkitLibraries.has(scratch) ? null : `its draw.scratch ${scratch} is the project's own library: name a scratch file there, a library is never drawn into`;
  if (registered.has(scratch)) return `its draw.scratch ${scratch} is a file a project registers (its library, screens or docs file): name a scratch file there`;
  return null;
}

/* What drawTargetRefusal is asked with, for one project: { scratch, libKey, registered, toolkitLibraries } or { error }.
   The files are those of every projects root (the one in use, the private ones, the registered ones): a run in a copy
   under another root is held to the real projects' files too. */
export function drawFacts(label) {
  const { error, libKey, lib } = libraryOf(label);
  if (error) return { error };
  const P = req('../snapshot/projects.cjs'), registered = new Set(), toolkitLibraries = new Set();
  const was = process.env.TOOLKIT_PROJECTS_ROOT;
  try {
    for (const root of new Set([P.root(), ...P.privateRoots(), ...P.registeredRoots()])) {
      process.env.TOOLKIT_PROJECTS_ROOT = root;
      const own = P.publicRoot(root);
      for (const { files = {} } of P.projects().list) for (const [kind, value] of Object.entries(files)) for (const { key } of P.entries(value)) {
        if (key) registered.add(key);
        if (key && own && kind === 'library') toolkitLibraries.add(key);
      }
    }
  } finally { if (was === undefined) delete process.env.TOOLKIT_PROJECTS_ROOT; else process.env.TOOLKIT_PROJECTS_ROOT = was; }
  return { scratch: ((lib || {}).draw || {}).scratch, libKey, registered, toolkitLibraries };
}
