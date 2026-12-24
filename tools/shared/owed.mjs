/*
 * What a land passed without judging, for want of time: a check over the projects' libraries (offline-figma.mjs,
 * reading-gate.mjs) that ran out of its time on one is a skip, and a land takes a skip as green, so a slow machine let a
 * change through that nothing ever judged (report 7c078734). Such a skip is owed: kept in the land queue's folder as
 * { check, library, base }, `base` the commit that change was to be judged from. The next run of that check judges the
 * library from there, so its range covers the change that was not judged, with its trailers. Kept, and cleared, only once
 * a land has pushed: a red land leaves the record as it was. A skip for any other cause owes nothing.
 *
 * `library` is the name the check says it by: a private project's alias, never its label (privacy.cjs).
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const git = (repo, ...a) => execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const isAt = (repo, ...a) => { try { git(repo, ...a); return true; } catch { return false; } };
const fileOf = (repo) => path.join(git(repo, 'rev-parse', '--path-format=absolute', '--git-common-dir'), 'land-queue', '.owed.json');
const sameOwed = (a, b) => a.check === b.check && a.library === b.library;

/* Every library owed a judging: [{ check, library, base }]. None where no record is there; one that does not read throws. */
export function owedOf(repo) {
  const file = fileOf(repo);
  let text; try { text = fs.readFileSync(file, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return []; throw e; }
  try { return JSON.parse(text); } catch (e) { throw new Error(`what lands owe a judging cannot be read (${file}): ${e.message}`); }
}
/* What `check` owes, by the commit it is owed from: { bases: Map(base → [library]), lost: [{ library, base }] }, `lost`
   those whose commit HEAD does not hold (gone, or no ancestor of it): no range from it can be read. */
export function owedBases(repo, check) {
  const bases = new Map(), lost = [];
  for (const o of owedOf(repo).filter((x) => x.check === check)) {
    if (!isAt(repo, 'merge-base', '--is-ancestor', o.base, 'HEAD')) { lost.push(o); continue; }
    bases.set(o.base, [...(bases.get(o.base) || []), o.library]);
  }
  return { bases, lost };
}
/* A check's word on one library, for the land that runs it (TOOLKIT_OWED_FILE, check-cache.mjs): judged from `base`, or
   out of time on it (`slow`). Nothing where no land or full check asked. */
export function noteOwed(check, library, base, slow) {
  if (process.env.TOOLKIT_OWED_FILE) fs.appendFileSync(process.env.TOOLKIT_OWED_FILE, `${JSON.stringify({ check, library, base, slow })}\n`);
}
/* The words a run left in the file it was handed. */
export function wordsIn(file) {
  let text = ''; try { text = fs.readFileSync(file, 'utf8'); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  return text.split('\n').filter(Boolean).map((l) => JSON.parse(l));
}
/* The words of a run, those of the checks run again after it taking their place. */
export const heardAgain = (words, again) => [...words.filter((w) => !again.some((a) => a.check === w.check)), ...again];

/* The record after a land of these words has pushed, written, and a line for each library still owed or judged at last. A
   library out of time keeps the commit it was owed from already; one judged is cleared only where it was judged from
   that commit or one before it. A commit HEAD does not hold can be judged from by nothing: the run's own takes its place. */
export function settleOwed(repo, words) {
  const was = owedOf(repo), next = [...was], lines = [];
  const at = (b) => b.slice(0, 9);
  // (two libraries of one name, in two roots: out of time on either is out of time)
  const said = new Map();
  for (const w of words) { const k = JSON.stringify([w.check, w.library]); if (!said.get(k)?.slow) said.set(k, w); }
  for (const w of said.values()) {
    const i = next.findIndex((o) => sameOwed(o, w)), had = next[i], held = had && isAt(repo, 'merge-base', '--is-ancestor', had.base, 'origin/main');
    if (w.slow) {
      const o = held ? had : { check: w.check, library: w.library, base: w.base };
      if (had) next[i] = o; else next.push(o);
      lines.push(`${w.library}: not judged by ${w.check} for want of time: owed from ${at(o.base)}, judged from there by the next land that has the time`);
    } else if (had && (!held || isAt(repo, 'merge-base', '--is-ancestor', w.base, had.base))) {
      next.splice(i, 1);
      lines.push(held ? `${w.library}: judged by ${w.check} from ${at(w.base)}, as a land before owed it` : `${w.library}: owed to ${w.check} from ${at(had.base)}, a commit main does not hold: judged from ${at(w.base)}, and what landed before that is judged by nothing`);
    }
  }
  if (JSON.stringify(next) !== JSON.stringify(was)) {
    const file = fileOf(repo);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(`${file}.${process.pid}.tmp`, JSON.stringify(next)); fs.renameSync(`${file}.${process.pid}.tmp`, file);
  }
  return lines;
}
/* What is owed now, a line each (land.mjs --queue). */
export const sayOwed = (repo) => owedOf(repo).map((o) => `${o.library} owed to ${o.check} from ${o.base.slice(0, 9)}: a land ran out of time on it`);
