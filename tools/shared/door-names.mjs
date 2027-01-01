/*
 * The door's private names (pick.mjs namedIn), held as the door environment's secret DOOR_NAMES: set from
 * project-names.sh's pattern, with the pattern's sha beside it as the environment's variable DOOR_NAMES_SHA, one record
 * for the repo whichever clone set it, so bin/ship can say when the projects have moved since (report 690282ee). The
 * pattern itself is never printed: it reaches gh on stdin.
 *
 *   node tools/shared/door-names.mjs --set      bin/door-names: sets DOOR_NAMES and DOOR_NAMES_SHA (gh, --env door)
 *   node tools/shared/door-names.mjs --check    bin/door-names --check: whether DOOR_NAMES_SHA is project-names.sh's now; exits 1 if not
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
/* The pattern held when this machine has no private projects: it matches nothing (pick.mjs namedIn's case). */
const NONE = '(?!)';
export const shaOf = (pattern) => createHash('sha256').update(String(pattern).trim() || NONE).digest('hex');
/* What bin/ship says of the door's names, or '' when the recorded sha is the pattern's now. */
export const namesSaid = (pattern, recorded) => (!String(recorded || '').trim()
  ? "the door's private names were never set: run bin/door-names, so the door can judge a piece by them"
  : recorded.trim() === shaOf(pattern) ? '' : "the projects have moved since the door's private names were set: run bin/door-names, or a new project's name passes the door");
const gh = (...a) => execFileSync('gh', a, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }).trim();
const repo = () => gh('repo', 'view', '--json', 'nameWithOwner', '-q', '.nameWithOwner');
/* DOOR_NAMES_SHA, or '' when it was never set (gh says the variable "was not found"; a missing environment or no access
   is an error, said). */
const recorded = (r) => { try { return gh('variable', 'get', 'DOOR_NAMES_SHA', '--env', 'door', '--repo', r); } catch (e) { if (/was not found/i.test(String(e.stderr))) return ''; throw e; } };
// (its errors are never repeated: they can name a private project's folder)
const pattern = () => { try { return execFileSync(path.join(ROOT, 'tools/toolkit-check/project-names.sh'), { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { throw new Error(`project-names.sh failed (exit ${e.status ?? e.code}), its words not repeated here`); } };
/* The line bin/ship says before it asks the door, or ''; a check that cannot run is said, never a stop. */
export const namesCheck = () => { try { return namesSaid(pattern(), recorded(repo())); } catch (e) { return `the door's private names could not be checked (${String(e.stderr || e.message).trim().split('\n')[0]})`; } };

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) {
  const [flag, ...rest] = process.argv.slice(2);
  try {
    if (flag === '--set' && !rest.length) {
      const p = pattern(), held = p.trim() || NONE, r = repo(); // (no private projects here: a pattern that matches nothing, so the door judges and takes)
      execFileSync('gh', ['secret', 'set', 'DOOR_NAMES', '--env', 'door', '--repo', r], { input: held, stdio: ['pipe', 'ignore', 'pipe'] });
      try { gh('variable', 'set', 'DOOR_NAMES_SHA', '--env', 'door', '--repo', r, '--body', shaOf(p)); } catch (e) { throw new Error(`DOOR_NAMES was set but its sha was not (${String(e.stderr || e.message).trim().split('\n')[0]}): run bin/door-names again`); }
      console.log(`bin/door-names: DOOR_NAMES set on ${r}'s door environment, its sha beside it`);
    } else if (flag === '--check' && !rest.length) {
      const said = namesSaid(pattern(), recorded(repo()));
      console.log(said || "bin/door-names: the door's private names are the projects' now");
      process.exit(said ? 1 : 0);
    } else { console.error('usage: node tools/shared/door-names.mjs --set | --check (bin/door-names [--check])'); process.exit(2); }
  } catch (e) { console.error(`bin/door-names: ${String(e.stderr || e.message).trim().split('\n')[0]}`); process.exit(1); }
}
