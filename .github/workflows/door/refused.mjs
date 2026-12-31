/*
 * What the check in parts tells the door (plan wow, W1.3): a red part's own words, never a failed run. Called by the door,
 * a part's check goes on when red and writes what it found; `whole` gathers the parts and gives the door its verdict and
 * one refused: list, so a refused piece ends a green run (no alarm mail) and its session reads why in its request.
 *
 *   node .github/workflows/door/refused.mjs <label> < <check output>    a red part's lines (bin/check's closing summary)
 *   node .github/workflows/door/refused.mjs --gather <dir> <outcome> <n> the n parts' files under <dir>/refused-<i>/, and the
 *                                                                        whole-check step's outcome, to $GITHUB_OUTPUT as
 *                                                                        result= and refused= (a JSON list of lines)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/* KEEP: bin/check's closing summary names each failure on a line or two, and a part runs a tenth of the steps, so 30 lines
   hold every red of one part; TAIL: with no summary (the check died), its last 10 lines are where it died. */
const SUMMARY = /^== \d+ FAILED/, KEEP = 30, TAIL = 10, ESC = String.fromCharCode(27);

/* A red part's lines: its label, then bin/check's closing summary (from its "== <n> FAILED" line), else its last lines. */
export function refusedOf(text, label) {
  const bare = String(text).split(ESC).map((p, i) => (i ? p.replace(/^\[[0-9;]*m/, '') : p)).join(''); // colours off
  const lines = bare.split('\n').map((l) => l.trimEnd()).filter(Boolean);
  const at = lines.findLastIndex((l) => SUMMARY.test(l.trim()));
  return [label, ...(at < 0 ? lines.slice(-TAIL) : lines.slice(at, at + KEEP)).map((l) => `  ${l}`)];
}

/* The n parts told together → { result, refused }: red where any part told something, where a part told nothing at all
   (it never reached its telling: named, a missing file is no pass), or where the parts were not the whole check. */
export function gather(dir, whole, n) {
  let files = [];
  try { files = fs.readdirSync(dir).filter((d) => d.startsWith('refused-')).sort((a, b) => Number(a.slice(8)) - Number(b.slice(8))); } catch { /* none */ }
  if (!files.length) return { result: 'failure', refused: ['no part told the door what it found'] };
  const silent = Array.from({ length: Number(n) || 0 }, (_, i) => i).filter((i) => !files.includes(`refused-${i}`))
    .flatMap((i) => [`part ${i}`, '  told nothing: it stopped before its end (cancelled, timed out, or a step before its check failed)']);
  const refused = [...files.flatMap((d) => fs.readdirSync(path.join(dir, d)).flatMap((f) => fs.readFileSync(path.join(dir, d, f), 'utf8').split('\n').filter(Boolean))), ...silent];
  if (!refused.length && whole !== 'success') refused.push('the parts are not the whole check: a step ran in none, or in two');
  return { result: refused.length ? 'failure' : 'success', refused };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) {
  const [a, b, c] = process.argv.slice(2);
  if (a === '--gather') {
    const g = gather(b, c, process.argv[5]);
    fs.appendFileSync(process.env.GITHUB_OUTPUT || '/dev/stdout', `result=${g.result}\nrefused=${JSON.stringify(g.refused)}\n`);
    console.log(g.refused.join('\n') || 'nothing refused');
  } else process.stdout.write(`${refusedOf(fs.readFileSync(0, 'utf8'), a || 'a part').join('\n')}\n`);
}
