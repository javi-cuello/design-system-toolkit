import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

/* Where plans, the gates' state and the carry live: never $TMPDIR, which a reboot empties (probed 2026-11-20: nothing
   in it older than the boot), while a plan holds days of agreed work. TOOLKIT_STATE_DIR moves it (the tests'). */
const made = new Set();
export const stateDir = () => {
  const d = process.env.TOOLKIT_STATE_DIR || path.join(os.homedir(), '.claude', 'toolkit-state');
  if (!made.has(d)) { try { fs.mkdirSync(d, { recursive: true }); } catch { /* read-only: each write says so */ } made.add(d); }
  return d;
};
/* A session's plan: here, not in gates.mjs, so a tool that needs only the path (bin/worktree's fronts cap) does not
   bring the gates, and through them other skills, into a sparse clone (bin/get follows imports). */
/* One JSON line appended to a ledger file: the one way a state ledger is written (refusals.mjs, events.mjs). */
export const appendJsonl = (file, rec) => fs.appendFileSync(file, JSON.stringify(rec) + '\n');
export const planPath = (session) => path.join(stateDir(), `toolkit-plan-${session || 'none'}.md`);
/* The private repo two machines share (state.mjs, bin/state), beside the projects (the contract's root), and the plans
   folder in it: every plan not in a session's hands, parked or owned, one file each, synced with the reports log so
   both machines read one set (toolkit-standard §D 28). The stage exits log stays per machine, so a stage passed on the
   other one reads as not passed here until its plan says so. projects.cjs comes with this file into a sparse clone
   (bin/get follows the require). TOOLKIT_SHARED_REPO and TOOLKIT_PLANS_DIR move them (the tests'). */
export const sharedRepo = () => process.env.TOOLKIT_SHARED_REPO || path.join(createRequire(import.meta.url)('../snapshot/projects.cjs').root(), 'toolkit-state');
export const plansDir = () => process.env.TOOLKIT_PLANS_DIR || path.join(sharedRepo(), 'plans');
/* What a plan leaves for later, read from its stored reading and never run: nothing is run to read the later list, by a
   land or by `bin/status --exit`, for the toolkit does not control that folder's text (toolkit-standard §D 24; report dc622bcf).
   An exit does run the plan's own Exit cell. Only the owning session runs its later.py. A plan has a list where <plansDir>/<plan>/later.md
   stands (laterPlans). Its reading is the last one later.py appended to later-readings.tsv beside it, one row a signal
   (item, when, last milestone Done, number, seconds, by, sha; `when` local time, to the minute) closed by a row named
   `reading`, whose number is how many items were past their count and not put off, or "not read: <items>" where a signal
   gave no number. → { plan, missing } where no reading stands, else { plan, when, at (ms), by, rows: [[item, number]],
   past, unread: '' or that "not read: …" }. */
export const laterPlans = () => { try { return fs.readdirSync(plansDir(), { withFileTypes: true }).filter((d) => d.isDirectory() && fs.existsSync(path.join(plansDir(), d.name, 'later.md'))).map((d) => d.name).sort(); } catch (e) { if (e.code === 'ENOENT') return []; throw e; } };
export function laterList(plan) {
  let lines = [];
  try { lines = fs.readFileSync(path.join(plansDir(), plan, 'later-readings.tsv'), 'utf8').split('\n').filter((l) => l.trim() && !l.startsWith('item\t')).map((l) => l.split('\t')); } catch (e) { if (e.code !== 'ENOENT') throw e; /* none: missing */ }
  const end = lines.findLastIndex((c) => c[0] === 'reading');
  if (end < 0) return { plan, missing: true };
  const start = lines.slice(0, end).findLastIndex((c) => c[0] === 'reading') + 1, [, when = '', , n = '', , by = ''] = lines[end], counted = /^\d+$/.test(n);
  return { plan, missing: false, when, at: Date.parse(when), by: by || 'a reader not recorded', rows: lines.slice(start, end).map((c) => [c[0], c[3] || '']), past: counted ? Number(n) : 0, unread: counted ? '' : n || 'not read: no count' };
}
/* A reading (laterList) as it is printed: { table, warning }, `warning` '' for a reading with none past and every signal read. */
const ago = (ms) => { const m = Math.max(0, Math.round(ms / 60000)); return m < 60 ? `${m} min` : m < 2880 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} days`; };
export function laterShown(r, now = Date.now()) {
  if (r.missing) return { table: '', warning: `plans/${r.plan}/later.md has no stored reading (later-readings.tsv): its owning session reads it with later.py` };
  const w = Math.max(4, ...r.rows.map(([i]) => i.length));
  const table = [`the list plans/${r.plan} leaves for later, as read ${r.when} by ${r.by}, ${Number.isNaN(r.at) ? 'its age not known' : `${ago(now - r.at)} ago`} (later-readings.tsv):`,
    ...r.rows.map(([i, n]) => `  ${i.padEnd(w)}  ${n}`), `  ${r.unread || `${r.past} past its count and not put off`}`].join('\n');
  const warning = r.unread ? `its last reading did not read every signal (${r.unread})` : r.past ? `${r.past} item(s) past its count and not put off at its last reading` : '';
  return { table, warning: warning && `plans/${r.plan}/later.md: ${warning}` };
}
/* Whether there is a transcript to read. Only a file that is not there is none: one that cannot be looked at throws, as
   one that cannot be read does. */
export function hasTranscript(fs, file) {
  if (!file) return false;
  try { fs.statSync(file); return true; } catch (e) { if (e.code === 'ENOENT' || e.code === 'ENOTDIR') return false; throw e; }
}
/* The names in a folder of transcripts: none only where it is not there, as above. */
export const inFolder = (fs, dir) => (hasTranscript(fs, dir) ? fs.readdirSync(dir) : []);
