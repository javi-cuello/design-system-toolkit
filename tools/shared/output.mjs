// What makes a written file the same for the same input (toolkit-standard §D 23): one sort order on every machine,
// and a run's report left alone when only its date and run time moved.
import fs from 'node:fs';

// Names in one order on every machine: the locale pinned, as a sort with none follows the machine's. Options as
// localeCompare's (`{ numeric: true }`); a sort callback passes none. tools/parity/parity-report.mjs keeps its own
// unchanged-report rule, as it dates each component's verdict, not the report.
export const compareNames = (a, b, options) => String(a).localeCompare(String(b), 'en', options);
/* Two strings in UTF-16 code-unit order, the same on every machine and locale: an order a compared or committed file holds (a
   localeCompare with no locale follows the machine's, and ICU's collation moves between Node releases). Plain `<` compares
   code units, not code points: they differ only for a character outside the BMP against one in U+E000–U+FFFF, and every
   order written so far is in code units, so it is kept. CommonJS reads this one too (require of an ES module). */
export const byCodePoint = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/* A run's answer as one JSON line, awaited before process.exit: a pipe takes 64 KB at a time, and an exit straight after
   the print cuts the rest, which main-guards.mjs refuses anywhere (2026-12-22: a library's standing reached bin/train ready cut, as no JSON;
   2026-12-24: the outside libraries' contract check too, so lands judged none of them). */
export const answer = (x, replacer) => new Promise((done) => process.stdout.write(`${JSON.stringify(x, replacer)}\n`, done));

/* A run's report, written unless it differs from the one on disk only in what every run changes (its date, its
   seconds): those stay readable, and an unchanged result leaves the file as it was. Returns whether it wrote. */
export function writeReport(file, report, volatile = ['at', 'seconds']) {
  const strip = (r) => JSON.stringify(Object.fromEntries(Object.entries(r).filter(([k]) => !volatile.includes(k))));
  let before = null;
  try { before = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { /* none yet, or unreadable: written */ }
  if (before && strip(before) === strip(report)) return false;
  fs.writeFileSync(file, JSON.stringify(report, null, 2) + '\n');
  return true;
}
