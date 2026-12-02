#!/usr/bin/env node
/*
 * tools/claude-hooks/reports.mjs — a project reports, the toolkit fixes
 * (toolkit-standard §D 8). One place a project session files a toolkit gap,
 * and the toolkit's sessions take it up from there (bin/report).
 *
 *   bin/report open --tool <tool> --where <file:line or row> --repro "<command>" --expected "…" --actual "…" [--fix "…"]
 *   bin/report claim <id> | release <id>          the session working on it (CLAUDE_CODE_SESSION_ID)
 *   bin/report triage <id> fact|mechanic|ruling|gap [--note "…"]   a ruling goes back to its reporters' projects
 *   bin/report confirm <id>                       in the project, after its repro was rerun against the fix
 *   bin/report close <id> --why "…"               a duplicate or a report that was wrong
 *   bin/report list [--open | --settled-for <label>]
 *
 * The store is one append-only file of events, reports.jsonl in the state
 * folder (state-dir.mjs); a report's state is folded from them on every read
 * and never written down (§D 17). A report is settled by a commit on the
 * toolkit's origin/main that carries `Report: <id>` and touches a test: read
 * from git log, not recorded, because bin/land rewrites SHAs. Written
 * 2026-12-02, when gaps a project found reached the toolkit only as messages
 * to whichever session was open, and the maintainer asked for "a more
 * permanent workflow rather than send things to a session".
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { stateDir } from './state-dir.mjs';

const TOOLKIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const HOUR = 3600 * 1000, DAY = 24 * HOUR;
// a report open this long is said to be stale at every start; it is never dropped
export const STALE = 14 * DAY;
export const CLASSES = ['fact', 'mechanic', 'ruling', 'gap'];
/* Which of the toolkit's standing sessions fixes a report, by the folder its tool or place is in (the user's
   sessions: round-trip, toolkit-kb, toolkit-general). The first folder that holds it wins; the rest is general's. */
export const ROUTES = [
  ['round-trip', ['tools/component-contract', 'tools/parity', 'tools/snapshot', 'tools/tokens', 'plugins/design-system-snapshot']],
  ['toolkit-kb', ['knowledge', 'research']],
];
export const GENERAL = 'toolkit-general';

export const storePath = () => path.join(stateDir(), 'reports.jsonl');
const git = (dir, args) => { try { return execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; } };

export function events(file = storePath()) {
  let text = '';
  try { text = fs.readFileSync(file, 'utf8'); } catch { return []; }
  return text.split('\n').filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
}
const append = (ev) => fs.appendFileSync(storePath(), JSON.stringify(ev) + '\n');

const norm = (s) => String(s ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
// the key a repeat is known by: what is wrong and where, never who found it
export const idOf = ({ tool, where, expected, actual }) => createHash('sha256').update([tool, where, expected, actual].map(norm).join('\u0000')).digest('hex').slice(0, 8);

const clean = (s) => String(s || '').trim().replace(/^~\/Projects\/toolkit\/|^\.\//, '');
const under = (s, folder) => s === folder || s.startsWith(folder + '/');
export function route({ tool, where }) {
  const places = [clean(where), clean(tool), `tools/${clean(tool)}`];
  for (const [session, folders] of ROUTES) if (places.some((p) => folders.some((f) => under(p, f)))) return session;
  return GENERAL;
}

/* The repo a folder belongs to, a worktree's main checkout included: a project's label is that folder's name. */
const rootOf = (dir) => {
  const common = git(dir, ['rev-parse', '--path-format=absolute', '--git-common-dir']);
  if (!common) return path.resolve(dir);
  const real = (() => { try { return fs.realpathSync(common); } catch { return common; } })();
  return path.basename(real) === '.git' ? path.dirname(real) : real;
};
export const labelOf = (dir) => path.basename(rootOf(dir));
const isToolkit = (dir, toolkit) => rootOf(dir) === rootOf(toolkit);

/* Commits on the toolkit's main that name reports: { sha, ids, tests }. Only those touching a test settle. */
const TEST = /(^|\/)(tests?|__tests__)\/|(^|\/)test-[^/]+$|\.(test|spec)\.[^/]+$/;
export function settling(toolkit = TOOLKIT, ref = 'origin/main') {
  const out = git(toolkit, ['log', ref, '-E', '--grep=^Report:', '--format=%x00%H%x01%(trailers:key=Report,valueonly,separator=%x02)%x01', '--name-only']);
  return out.split('\u0000').filter((c) => c.trim()).map((c) => {
    const [sha, trailers, files] = c.split('\u0001');
    const ids = [...new Set((trailers || '').split(/[\u0002,\s]+/).filter((x) => /^[0-9a-f]{8}$/.test(x)))];
    return { sha: sha.slice(0, 10), ids, tests: (files || '').split('\n').some((f) => TEST.test(f.trim())) };
  }).filter((c) => c.ids.length);
}

// when a session last acted: its gate state, written on each of its tool calls (gates.mjs), as plans are judged
const gatesActive = (session) => { try { return fs.statSync(path.join(stateDir(), `toolkit-gates-${session}.json`)).mtimeMs; } catch { return 0; } };

export function fold(evs, commits = [], { now = Date.now(), activeAt = gatesActive } = {}) {
  const all = new Map();
  for (const e of evs) {
    if (e.kind === 'open') {
      let r = all.get(e.id);
      if (!r) all.set(e.id, r = { id: e.id, tool: e.tool, where: e.where, repro: e.repro, expected: e.expected, actual: e.actual, fix: e.fix, opened: e.at, head: e.head, reporters: [], confirmed: [], claim: null, triage: null, settledBy: null, closed: null, session: route(e) });
      if (e.project && !r.reporters.includes(e.project)) r.reporters.push(e.project);
      continue;
    }
    const r = all.get(e.id);
    if (!r) continue;
    if (e.kind === 'claim') r.claim = { session: e.session, at: e.at };
    else if (e.kind === 'release') r.claim = null;
    else if (e.kind === 'triage') r.triage = { class: e.class, note: e.note || '' };
    else if (e.kind === 'confirm' && !r.confirmed.includes(e.project)) r.confirmed.push(e.project);
    else if (e.kind === 'close') r.closed = e.why || 'closed';
  }
  for (const c of commits) if (c.tests) for (const id of c.ids) { const r = all.get(id); if (r && !r.settledBy) r.settledBy = c.sha; }
  for (const r of all.values()) {
    r.status = r.closed ? 'closed' : r.settledBy ? 'settled' : r.triage?.class === 'ruling' ? 'routed' : 'open';
    r.done = r.status === 'closed' || (r.status !== 'open' && r.reporters.every((p) => r.confirmed.includes(p)));
    r.claimedBy = r.claim && Math.max(r.claim.at, activeAt(r.claim.session)) > now - HOUR ? r.claim.session : null;
    r.stale = r.status === 'open' && now - r.opened > STALE;
  }
  return all;
}

export const known = (id) => fold(events()).has(id);
const need = (all, id) => { const r = all.get(id); if (!r) throw new Error(`no report ${id} in ${storePath()} (bin/report list)`); return r; };

export function open(f, { project, head, at = Date.now() }) {
  for (const k of ['tool', 'where', 'repro', 'expected', 'actual']) if (!String(f[k] || '').trim()) throw new Error(`--${k} is required: a report says what to run, what it should give and what it gives`);
  const id = idOf(f);
  const was = fold(events()).get(id);
  const added = !was || !was.reporters.includes(project);
  if (added) append({ at, kind: 'open', id, tool: f.tool, where: f.where, repro: f.repro, expected: f.expected, actual: f.actual, ...(f.fix ? { fix: f.fix } : {}), project, head });
  return { id, repeat: !!was, added, session: route(f) };
}
const act = (kind, extra) => (id, ...a) => { need(fold(events()), id); const ev = { at: Date.now(), kind, id, ...extra(...a) }; append(ev); return ev; };
export const claim = act('claim', (session, at) => ({ session, ...(at !== undefined ? { at } : {}) }));
export const release = act('release', (session, at) => ({ session, ...(at !== undefined ? { at } : {}) }));
export const triage = (id, cls, note) => { if (!CLASSES.includes(cls)) throw new Error(`triage takes one of ${CLASSES.join('|')}`); return act('triage', () => ({ class: cls, ...(note ? { note } : {}) }))(id); };
export const confirm = act('confirm', (project) => ({ project }));
export const close = (id, why) => { if (!String(why || '').trim()) throw new Error('close takes --why'); return act('close', () => ({ why }))(id); };

// the toolkit's to fix: open, most reporters first, then the oldest
export const ranked = (all) => [...all.values()].filter((r) => r.status === 'open').sort((a, b) => b.reporters.length - a.reporters.length || a.opened - b.opened);
// a project's to confirm: settled or ruled back to it, not yet confirmed there
export const forProject = (all, label) => [...all.values()].filter((r) => (r.status === 'settled' || r.status === 'routed') && r.reporters.includes(label) && !r.confirmed.includes(label));

const age = (ms) => (ms >= DAY ? `${Math.floor(ms / DAY)}d` : `${Math.max(0, Math.floor(ms / HOUR))}h`);
export const lines = (list, now = Date.now()) => list.map((r) => `${r.id} · ${r.tool} · ${r.where} · ${r.reporters.length} reporter${r.reporters.length === 1 ? '' : 's'} · ${age(now - r.opened)}${r.stale ? ' (stale: open past 14 days)' : ''}${r.claimedBy ? ` · claimed by ${r.claimedBy.slice(0, 8)}` : ''}`);
const projectLine = (r) => `${r.id} · ${r.tool} · ${r.where} · ${r.status === 'settled' ? `settled by ${r.settledBy}: rerun \`${r.repro}\`, then bin/report confirm ${r.id}` : `a ruling for this project${r.triage.note ? ` (${r.triage.note})` : ''}: record it in the context document, then bin/report confirm ${r.id}`}`;

export function counts(all, commits = [], now = Date.now()) {
  const open = ranked(all);
  const settling = commits.filter((c) => c.tests && c.ids.some((id) => all.has(id)));
  return {
    open: open.length,
    stale: open.filter((r) => r.stale).length,
    oldest: open.length ? age(now - Math.min(...open.map((r) => r.opened))) : null,
    settled: [...all.values()].filter((r) => r.status === 'settled' && !r.done).length,
    settling: settling.length,
    multi: settling.filter((c) => c.ids.filter((id) => all.has(id)).length > 1).length,
  };
}
export const countsLine = (c) => `reports (bin/report): ${c.open} open${c.oldest ? ` (oldest ${c.oldest}, ${c.stale} stale)` : ''}, ${c.settled} settled awaiting their projects' confirm, ${c.multi} of ${c.settling} settling commit(s) settled more than one`;

/* The Stop hook's one refusal here: a report this session claimed, neither settled nor released. */
export function claimNote(session, toolkit = TOOLKIT) {
  if (!session) return null;
  const evs = events();
  if (!evs.some((e) => e.kind === 'claim' && e.session === session)) return null;
  const held = [...fold(evs, settling(toolkit)).values()].filter((r) => r.claim?.session === session && r.status === 'open');
  if (!held.length) return null;
  return `This session claimed report(s) ${held.map((r) => r.id).join(', ')} (toolkit-standard §D 8): land the fix with a test and a "Report: <id>" trailer, or hand it back with bin/report release <id>.`;
}

/* The session start: in the toolkit, the open reports, this session's first; in a project, what waits on it. */
export function startLines(cwd, toolkit = TOOLKIT, { session, nameOf, now = Date.now() } = {}) {
  const all = fold(events(), settling(toolkit), { now });
  if (isToolkit(cwd, toolkit)) {
    const open = ranked(all);
    if (!open.length) return [];
    let name = '';
    try { name = (nameOf ? nameOf(session) : '').replace(/ \(session .*$/, ''); } catch { /* unnamed: every report */ }
    const known = [GENERAL, ...ROUTES.map(([s]) => s)].includes(name);
    const mine = known ? open.filter((r) => r.session === name) : open;
    const others = open.length - mine.length;
    return [`Reports from projects (bin/report; §D 8), ${known ? `routed to ${name}` : 'open'}: claim one before fixing it (bin/report claim <id>); the fix lands with a test and a "Report: <id>" trailer.`,
      ...lines(mine, now).map((l) => `  ${l}`), ...(others ? [`  and ${others} others routed to other sessions (bin/report list --open)`] : [])];
  }
  const label = labelOf(cwd);
  const mine = forProject(all, label);
  return mine.length ? [`Toolkit reports this project filed that wait on it (bin/report; §D 8):`, ...mine.map((r) => `  ${projectLine(r)}`)] : [];
}

function flags(args) {
  const o = { _: [] };
  for (let i = 0; i < args.length; i++) {
    if (args[i].startsWith('--')) { const k = args[i].slice(2); o[k] = args[i + 1] !== undefined && !args[i + 1].startsWith('--') ? args[++i] : true; } else o._.push(args[i]);
  }
  return o;
}

if (process.argv[1] && (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })() === fileURLToPath(import.meta.url)) {
  const [cmd, ...rest] = process.argv.slice(2);
  const o = flags(rest), id = o._[0];
  const session = process.env.CLAUDE_CODE_SESSION_ID || '';
  try {
    if (cmd === 'open') {
      const r = open({ tool: o.tool, where: o.where, repro: o.repro, expected: o.expected, actual: o.actual, fix: typeof o.fix === 'string' ? o.fix : undefined }, { project: labelOf(process.cwd()), head: git(TOOLKIT, ['rev-parse', '--short', 'HEAD']) });
      console.log(`${r.id} ${!r.repeat ? 'opened' : r.added ? 'already open: this project added as a reporter' : 'already reported by this project'}, routed to ${r.session}`);
    } else if (cmd === 'claim' || cmd === 'release') {
      if (!session) throw new Error(`${cmd} needs CLAUDE_CODE_SESSION_ID: run it from a Claude Code session`);
      (cmd === 'claim' ? claim : release)(id, session);
      console.log(`${id} ${cmd === 'claim' ? 'claimed' : 'released'}`);
    } else if (cmd === 'triage') { triage(id, o._[1], typeof o.note === 'string' ? o.note : ''); console.log(`${id} triaged ${o._[1]}${o._[1] === 'ruling' ? ': routed back to its reporters' : ''}`); }
    else if (cmd === 'confirm') { const label = labelOf(process.cwd()); confirm(id, label); console.log(`${id} confirmed by ${label}`); }
    else if (cmd === 'close') { close(id, o.why); console.log(`${id} closed`); }
    else if (cmd === 'list') {
      const all = fold(events(), settling());
      if (o['settled-for']) for (const r of forProject(all, o['settled-for'])) console.log(projectLine(r));
      else {
        const list = o.open ? ranked(all) : [...all.values()].filter((r) => !r.done);
        for (const [l, r] of lines(list).map((l, i) => [l, list[i]])) console.log(`${l} · ${r.status} · ${r.session}`);
      }
    } else { console.error('usage: bin/report open|claim|release|triage|confirm|close|list (tools/claude-hooks/reports.mjs, the header)'); process.exit(2); }
  } catch (e) { console.error(`bin/report: ${e.message}`); process.exit(1); }
}
