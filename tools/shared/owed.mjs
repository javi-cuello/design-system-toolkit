/*
 * What a land passed without judging, for want of time or by a fault of the machine's: a check over the projects'
 * libraries (offline-figma.mjs, reading-gate.mjs) that could not finish one is a skip, and a land takes a skip as green, so a slow machine let a
 * change through that nothing ever judged (report 7c078734). Such a skip is owed: kept in the land queue's folder as
 * { check, library, base }, `base` the commit that change was to be judged from. The next run of that check judges the
 * library from there, so its range covers the change that was not judged, with its trailers, and from its own change's
 * base too, as every other library, so no older change's trailer excuses what this one moves (judgeOwed). Kept, and
 * cleared, only once a land has pushed: a red land leaves the record as it was. A skip for any other cause owes nothing.
 *
 * `library` is the name the check says it by: a private project's alias, never its label (privacy.cjs).
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { gitIn as git } from './quiet-git.cjs';

const req = createRequire(import.meta.url);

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
/* `check` run over what it owes, from the commit each is owed from, then over every library from its own `base`:
   `judge(from, takes, older)`, `takes` the libraries of that pass by name, `older` in an owed one, where it is `base`, whose
   derive the stored contracts are of. → the exit code of each pass. `ours`: the libraries this run is of. */
export async function judgeOwed(repo, check, base, judge, { say, ours = () => true }) {
  const { bases, lost } = owedBases(repo, check), codes = [], at = (b) => b.slice(0, 9);
  for (const o of lost.filter((x) => ours(x.library))) say(`owed: ${o.library}: from ${at(o.base)}, a commit this history does not hold: judged from this change's base`);
  for (const [from, names] of bases) {
    const mine = from === base ? [] : names.filter(ours); // (owed from this change's own base: the last pass is that judging)
    if (!mine.length) continue;
    say(`owed: ${mine.join(', ')}: a land before had no time to judge it: judged from ${at(from)}, so what that land moved shows here too`);
    codes.push(await judge(from, (n) => mine.includes(n), base));
  }
  codes.push(await judge(base, () => true, null));
  return codes;
}
/* A check's word on one library, for the land that runs it (TOOLKIT_OWED_FILE, check-cache.mjs): judged from `base`, or
   left unjudged by the machine (`slow`: out of time, killed, a browser gone). Nothing where no land or full check asked. */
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

/* Every library on this machine a check may name, as it says them, or null where a root holds none or is away, so that
   nothing is known gone. Asked by the land, on the live roots: the frozen copies a check reads leave out what they could
   not take. */
export function namesHere() {
  const P = req('../snapshot/projects.cjs'), { aliasOf } = req('./privacy.cjs'), names = new Set();
  for (const root of new Set([...P.privateRoots(), ...P.registeredRoots()])) {
    const all = P.homes(root), open = P.publicRoot(root);
    if (!all.length) return null;
    for (const h of all) if (open || !P.archivedHome(h.home)) names.add(open ? h.name : aliasOf(h.name));
  }
  return names;
}
/* The record after a land of these words has pushed, written, and a line for each library still owed or judged at last. A
   library out of time keeps the commit it was owed from already; one judged is cleared only where it was judged from
   that commit or one before it. A commit HEAD does not hold can be judged from by nothing: the run's own takes its place. One that is
   none of `here` can be judged by no land: owed no longer. */
export function settleOwed(repo, words, here = namesHere()) {
  const was = owedOf(repo), next = [...was], lines = [];
  const at = (b) => b.slice(0, 9);
  // (one library may have several words, a pass from each base or two roots with its name: out of time in any is out of time)
  for (const all of Map.groupBy(words, (w) => JSON.stringify([w.check, w.library])).values()) {
    const i = next.findIndex((o) => sameOwed(o, all[0])), had = next[i], reaches = (x) => isAt(repo, 'merge-base', '--is-ancestor', x.base, had.base);
    const w = all.find((x) => x.slow) || (had && all.find(reaches)) || all[0], held = had && isAt(repo, 'merge-base', '--is-ancestor', had.base, 'origin/main');
    if (w.slow) {
      const o = held ? had : { check: w.check, library: w.library, base: w.base };
      if (had) next[i] = o; else next.push(o);
      lines.push(`${w.library}: not judged by ${w.check} (out of time, or a fault of the machine's): owed from ${at(o.base)}, judged from there by the next land that has the time`);
    } else if (had && (!held || reaches(w))) {
      next.splice(i, 1);
      lines.push(held ? `${w.library}: judged by ${w.check} from ${at(w.base)}, as a land before owed it` : `${w.library}: owed to ${w.check} from ${at(had.base)}, a commit main does not hold: judged from ${at(w.base)}, and what landed before that is judged by nothing`);
    }
  }
  if (here) for (const o of next.filter((x) => !here.has(x.library))) {
    next.splice(next.indexOf(o), 1);
    lines.push(`${o.library}: owed to ${o.check} from ${at(o.base)}, and no library of that name is here now (archived, renamed or removed): owed no longer`);
  }
  if (JSON.stringify(next) !== JSON.stringify(was)) {
    const file = fileOf(repo);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(`${file}.${process.pid}.tmp`, JSON.stringify(next)); fs.renameSync(`${file}.${process.pid}.tmp`, file);
  }
  return lines;
}
/* What is owed now, a line each (land.mjs --queue). */
export const sayOwed = (repo) => owedOf(repo).map((o) => `${o.library} owed to ${o.check} from ${o.base.slice(0, 9)}: a land could not judge it`);
