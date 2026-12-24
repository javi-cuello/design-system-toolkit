/*
 * The files a module runs through, for a hash of the code that makes something: eval.mjs's reader hash (from-code's
 * closure) and site.mjs's drawing cache (the generator's closure).
 */
import fs from 'node:fs';
import path from 'node:path';

/* The files a module runs through: its relative imports, static and literal dynamic, its literal require()s, and each
   data file it names from its own folder (`new URL('./x.json', import.meta.url)`), followed transitively. A path built at run time is not followed: the reader's only ones load a project's own files
   (parity/project.mjs its parity settings, external.mjs a repo's components), which selfInputs hashes as the project's. */
// (`io` reads the files: the disk's by default; another, a commit's blobs, so a closure is found without taking it out)
const disk = { exists: (f) => fs.existsSync(f), isFile: (f) => fs.existsSync(f) && fs.statSync(f).isFile(), read: (f) => fs.readFileSync(f, 'utf8') };
export function importClosure(entries, skip = new Set(), io = disk) {
  const seen = new Set();
  const visit = (f) => {
    if (seen.has(f) || skip.has(f) || !io.exists(f)) return;
    seen.add(f);
    const src = io.read(f);
    for (const m of src.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*|\b(?:require|req)\s*\(\s*|\bcreateRequire\([^)]*\)\s*\(\s*)(['"`])(\.{1,2}\/[^'"`$]+)\1/g)) {
      const to = path.resolve(path.dirname(f), m[2]);
      visit(['', '.js', '.cjs', '.mjs', '.json'].map((x) => to + x).find((x) => io.isFile(x)) || to);
    }
    for (const m of src.matchAll(/new URL\((['"])(\.{1,2}\/[^'"]+\.json)\1, import\.meta\.url\)/g)) visit(path.resolve(path.dirname(f), m[2]));
  };
  for (const e of entries) visit(e);
  return [...seen].sort();
}
