/* What a land or a check that failed says of itself (§D 28, a failure asks for its lesson at once): one JSON line per
   refusal or red, { kind: 'land'|'check', outcome: 'refused'|'red', session, at, why }, in <state>/toolkit-events.jsonl;
   and an agent the deadline hook denied, { kind: 'agent', outcome: 'deadline', agent, … }, once per agent.
   The program that failed writes it (land.mjs, check-cache.mjs, hooks.mjs), so loose-ends.mjs failureCheck reads the
   outcome itself, never a shell's or a report's text, which a pipe, a background run, a grep's own output or a
   reviewer quoting a failure misstates. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { stateDir, appendJsonl } from './state-dir.mjs';

export const EVENTS = () => path.join(stateDir(), 'toolkit-events.jsonl');

/* How long an event is kept: a turn reads only its own, and every Stop reads the file whole, so it never grows past a
   week's (the way land.mjs sweep keeps its outcomes a day). */
export const KEEP_MS = 7 * 24 * 3600 * 1000;

/* One failure, by the program that failed; a ledger that cannot be written never changes its outcome. Lines older than
   KEEP_MS are dropped at the append, read from the oldest: lines are written in time order, so a fresh first line
   means nothing to drop and no rewrite. */
export function logFailure(kind, outcome, why, { session = process.env.CLAUDE_CODE_SESSION_ID || '', at = new Date().toISOString(), file = EVENTS(), agent = '' } = {}) {
  try {
    const old = Date.parse(at) - KEEP_MS, stale = (l) => { try { return Date.parse(JSON.parse(l).at) < old; } catch { return true; /* a cut line */ } };
    let lines = []; try { lines = fs.readFileSync(file, 'utf8').split('\n').filter(Boolean); } catch { /* none yet */ }
    if (lines.length && stale(lines[0])) { const tmp = `${file}.${process.pid}.tmp`; fs.writeFileSync(tmp, lines.filter((l) => !stale(l)).map((l) => l + '\n').join('')); fs.renameSync(tmp, file); }
    appendJsonl(file, { kind, outcome, session, at, ...(agent ? { agent: String(agent) } : {}), why: String(why || '').split('\n')[0].slice(0, 300) });
  } catch { /* unrecorded */ }
}

/* The session's failures whose `at` falls in [from, to] (ms). No session: none. */
export function failuresIn(session, from, to = Date.now(), file = EVENTS()) {
  if (!session) return [];
  let text = ''; try { text = fs.readFileSync(file, 'utf8'); } catch { return []; }
  return text.split('\n').filter((l) => l.includes(session)).map((l) => { try { return JSON.parse(l); } catch { return null; } })
    .filter((e) => e && e.session === session && Date.parse(e.at) >= from && Date.parse(e.at) <= to);
}

/* The agents the deadline hook denied, any time the file still holds: their ids. */
export function deadlineAgents(file = EVENTS()) {
  let text = ''; try { text = fs.readFileSync(file, 'utf8'); } catch { return new Set(); }
  return new Set(text.split('\n').filter((l) => l.includes('"deadline"')).map((l) => { try { return JSON.parse(l); } catch { return null; } })
    .filter((e) => e && e.kind === 'agent' && e.outcome === 'deadline' && e.agent).map((e) => e.agent));
}

/* A shell program's failure (bin/check's red before its cache runs): node events.mjs <kind> <outcome> <why>. */
if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) {
  const [kind, outcome, ...why] = process.argv.slice(2);
  if (kind && outcome) logFailure(kind, outcome, why.join(' '));
}
