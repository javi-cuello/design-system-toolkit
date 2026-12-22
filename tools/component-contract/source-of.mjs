/* The source of a file split by job, for the cases that read code as text: the entry, then the modules named after it
   (eval.mjs, then eval-causes.mjs, …), so a case that says "nowhere" looks in all of them. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export function sourceOf(entry) {
  const base = path.basename(entry, '.mjs');
  return [entry, ...fs.readdirSync(HERE).filter((f) => f.startsWith(`${base}-`) && f.endsWith('.mjs')).sort()].map((f) => fs.readFileSync(path.join(HERE, f), 'utf8')).join('\n');
}
