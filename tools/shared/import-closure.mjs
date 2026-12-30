/*
 * The files a module runs through, for a hash of the code that makes something: eval.mjs's reader hash (from-code's
 * closure) and site.mjs's drawing cache (the generator's closure).
 */
import fs from 'node:fs';
import path from 'node:path';
import { moduleNames } from './module-names.mjs';

/* The files a module runs through: its relative imports, static and literal dynamic, its literal require()s (each as
   module-names.mjs reads them, comments aside), and each
   data file it names from its own folder (`new URL('./x.json', import.meta.url)`), followed transitively. A path built at run time is not followed: the reader's only ones load a project's own files
   (parity/project.mjs its parity settings, external.mjs a repo's components), which selfInputs hashes as the project's. */
/* The list carries `missed`: each file named that `io` holds none of, { file, from } (from null for an entry), so a caller
   can say what it left out; a relative name in a test's fixture string is one, so the closure itself never refuses. */
// (`io` reads the files: the disk's by default; another, a commit's blobs, so a closure is found without taking it out)
const disk = { exists: (f) => fs.existsSync(f), isFile: (f) => fs.existsSync(f) && fs.statSync(f).isFile(), read: (f) => fs.readFileSync(f, 'utf8') };
export function importClosure(entries, skip = new Set(), io = disk) {
  const seen = new Set(), missed = [];
  const visit = (f, from = null) => {
    if (seen.has(f) || skip.has(f)) return;
    if (!io.exists(f)) { missed.push({ file: f, from }); return; }
    seen.add(f);
    const { names, code } = moduleNames(io.read(f));
    for (const { spec } of names) {
      if (!/^\.{1,2}\//.test(spec || '')) continue;
      const to = path.resolve(path.dirname(f), spec);
      visit(['', '.js', '.cjs', '.mjs', '.json'].map((x) => to + x).find((x) => io.isFile(x)) || to, f);
    }
    for (const m of code.matchAll(/new URL\((['"])(\.{1,2}\/[^'"]+\.json)\1, import\.meta\.url\)/g)) visit(path.resolve(path.dirname(f), m[2]), f);
  };
  for (const e of entries) visit(e);
  return Object.assign([...seen].sort(), { missed });
}
