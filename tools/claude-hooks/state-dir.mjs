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
/* Whether there is a transcript to read. Only a file that is not there is none: one that cannot be looked at throws, as
   one that cannot be read does. */
export function hasTranscript(fs, file) {
  if (!file) return false;
  try { fs.statSync(file); return true; } catch (e) { if (e.code === 'ENOENT' || e.code === 'ENOTDIR') return false; throw e; }
}
/* The names in a folder of transcripts: none only where it is not there, as above. */
export const inFolder = (fs, dir) => (hasTranscript(fs, dir) ? fs.readdirSync(dir) : []);
