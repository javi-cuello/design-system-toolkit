/* What a land or a check that failed says of itself (§D 28, a failure asks for its lesson at once): one JSON line per
   refusal or red, { kind: 'land'|'check', outcome: 'refused'|'red', session, at, why }, in <state>/toolkit-events.jsonl.
   The program that failed writes it (land.mjs, check-cache.mjs), so loose-ends.mjs failureCheck reads the outcome
   itself, never a shell's text, which a pipe, a background run or a grep's own output misstates. */
import fs from 'node:fs';
import path from 'node:path';
import { stateDir, appendJsonl } from './state-dir.mjs';

export const EVENTS = () => path.join(stateDir(), 'toolkit-events.jsonl');

/* One failure, by the program that failed; a ledger that cannot be written never changes its outcome. */
export function logFailure(kind, outcome, why, { session = process.env.CLAUDE_CODE_SESSION_ID || '', at = new Date().toISOString(), file = EVENTS() } = {}) {
  try { appendJsonl(file, { kind, outcome, session, at, why: String(why || '').split('\n')[0].slice(0, 300) }); } catch { /* unrecorded */ }
}

/* The session's failures whose `at` falls in [from, to] (ms). No session: none. */
export function failuresIn(session, from, to = Date.now(), file = EVENTS()) {
  if (!session) return [];
  let text = ''; try { text = fs.readFileSync(file, 'utf8'); } catch { return []; }
  return text.split('\n').filter((l) => l.includes(session)).map((l) => { try { return JSON.parse(l); } catch { return null; } })
    .filter((e) => e && e.session === session && Date.parse(e.at) >= from && Date.parse(e.at) <= to);
}
