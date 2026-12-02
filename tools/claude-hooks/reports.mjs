#!/usr/bin/env node
/*
 * tools/claude-hooks/reports.mjs — a project reports, the toolkit fixes
 * (toolkit-standard §D 8). One place a project session files a toolkit gap,
 * and the toolkit's sessions take it up from there (bin/report).
 *
 *   bin/report open --tool <tool> --where <file:line or row> --repro "<command>" --expected "…" --actual "…" [--fix "…"]
 *                                                 run in the project; its label and folder become <project> in the repro,
 *                                                 expected, actual and fix; the same tool, file
 *                                                 (its line aside) and wrong result is the same report; [--same <id>] joins
 *                                                 one worded otherwise, and the open ones on that tool and file are listed
 *   bin/report claim <id> | release <id>          the session working on it (CLAUDE_CODE_SESSION_ID); only it releases
 *   bin/report triage <id> fact|mechanic|ruling|gap [--note "…"]   a ruling goes back to its reporters' projects
 *   bin/report confirm <id>                       in a reporting project, once settled, after its repro was rerun against the fix
 *   bin/report close <id> --why "…" [--same <id>]  a report that was wrong, or a duplicate of another (--same)
 *   bin/report list [--open | --settled-for <label>]
 *
 * The store is one append-only file of events, reports.jsonl in the state
 * folder (state-dir.mjs); a report's state is folded from them on every read
 * and never written down (§D 17). A report is settled by a commit on the
 * toolkit's origin/main that carries `Report: <id>` and touches a test: read
 * from git log, not recorded, because bin/land rewrites SHAs. The same gap
 * reported after its fix reopens it: settles and closes before it no longer
 * count. Written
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
  // a torn line (a write cut short) is skipped, never the store
  return text.split('\n').filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
}
// a torn last line gets its newline first, so the next event is a line of its own
const append = (ev) => {
  const f = storePath();
  let torn = false;
  try { const size = fs.statSync(f).size; if (size) { const fd = fs.openSync(f, 'r'); const b = Buffer.alloc(1); fs.readSync(fd, b, 0, 1, size - 1); fs.closeSync(fd); torn = b[0] !== 10; } } catch { /* no store yet */ }
  fs.appendFileSync(f, (torn ? '\n' : '') + JSON.stringify(ev) + '\n');
};

const norm = (s) => String(s ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
// the file a place names, its line left out: a line moves with every edit above it
export const fileOf = (where) => norm(where).replace(/(?::\d+(?:[-:]\d+)*|#l\d+(?:-l?\d+)?|,? line \d+(?:-\d+)?)$/, '');
// the key a repeat is known by: the tool, the file and what is wrong, never the line or who found it
export const idOf = ({ tool, where, expected, actual }) => createHash('sha256').update([norm(tool), fileOf(where), norm(expected), norm(actual)].join('\u0000')).digest('hex').slice(0, 8);
/* What a reporter's label and folder become in what a report says (repro, expected, actual, fix; never the tool or
   the place, which the id is made of): `<project>`, since a fix's test copies the report and the toolkit names no
   project (§D 6). The folder whole, by segment (`acme-old` is not `acme`), without case on macOS, whose disk ignores
   it; the label inside names too (AcmeButton, acme_tokens.json), unless the match is a whole path segment the
   toolkit's own tree has (a project called `web` leaves knowledge/web/ alone). */
const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
let segments = null;
const toolkitSegments = (toolkit) => {
  if (!segments) segments = new Set(git(toolkit, ['ls-files']).split('\n').flatMap((f) => f.toLowerCase().split('/')).flatMap((x) => [x, x.replace(/\.[^.]*$/, '')]));
  return segments;
};
export const unlabel = (text, label, dir, toolkit = TOOLKIT) => {
  let t = String(text ?? '');
  const home = process.env.HOME || '';
  const flags = process.platform === 'darwin' ? 'gi' : 'g';
  for (const d of [dir, dir && home && dir.startsWith(home + '/') ? '~' + dir.slice(home.length) : null].filter(Boolean)) t = t.replace(new RegExp(`${esc(d)}(?=[/\\s'"\`]|$)`, flags), '<project>');
  if (!label) return t;
  const own = toolkitSegments(toolkit).has(label.toLowerCase());
  return t.replace(new RegExp(`(?<![a-z0-9])${esc(label)}`, 'gi'), (m, at, whole) => {
    const before = whole[at - 1], after = whole[at + m.length];
    const segment = (before === '/' || after === '/') && (before === undefined || /[/\s'"`]/.test(before)) && (after === undefined || /[/\s'"`]/.test(after));
    return own && segment ? m : '<project>';
  });
};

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
export { rootOf };
const isToolkit = (dir, toolkit) => rootOf(dir) === rootOf(toolkit);

/* The toolkit's main, read for reports: { commits: [{ sha, at, ids, tests }], strays, unread }. Only a commit touching a
   test settles; a `Report:` line git does not read as a trailer is a stray, said, never counted; a main that cannot be
   read is said (unread), never taken for "nothing settled". */
const TEST = /(^|\/)(tests?|__tests__)\/|(^|\/)test-[^/]+$|\.(test|spec)\.[^/]+$/;
const ID = /^[0-9a-f]{8}$/;
export function readMain(toolkit = TOOLKIT, ref = 'origin/main') {
  if (!git(toolkit, ['rev-parse', '--verify', '--quiet', `${ref}^{commit}`])) return { commits: [], strays: [], unread: `${ref} not found in ${toolkit}` };
  const out = git(toolkit, ['log', ref, '-E', '--grep=^Report:', '--format=%x00%H%x01%ct %at%x01%(trailers:key=Report,valueonly,separator=%x02)%x01%B%x01', '--name-only']);
  const commits = [], strays = [];
  for (const c of out.split('\u0000').filter((x) => x.trim())) {
    const [sha, ct, trailers, body, files] = c.split('\u0001');
    const ids = [...new Set((trailers || '').split(/[\u0002,\s]+/).filter((x) => ID.test(x)))];
    if (!ids.length) { if (/^Report:/m.test(body || '')) strays.push(sha.slice(0, 10)); continue; }
    // the later of the commit and author dates: a rebase moves the first, a cherry-pick keeps the second
    commits.push({ sha: sha.slice(0, 10), at: Math.max(...ct.split(' ').map(Number)) * 1000, ids, tests: (files || '').split('\n').some((f) => TEST.test(f.trim())) });
  }
  return { commits, strays, unread: null };
}
export const settling = (toolkit = TOOLKIT, ref = 'origin/main') => readMain(toolkit, ref).commits;

// when a session last acted: its gate state, written on each of its tool calls (gates.mjs), as plans are judged
const gatesActive = (session) => { try { return fs.statSync(path.join(stateDir(), `toolkit-gates-${session}.json`)).mtimeMs; } catch { return 0; } };

export function fold(evs, commits = [], { now = Date.now(), activeAt = gatesActive } = {}) {
  const all = new Map();
  for (const e of evs) {
    if (e.kind === 'open') {
      let r = all.get(e.id);
      if (!r) all.set(e.id, r = { id: e.id, tool: e.tool, where: e.where, repro: e.repro, expected: e.expected, actual: e.actual, fix: e.fix, opened: e.at, head: e.head, reporters: [], confirmed: [], claim: null, triage: null, settledBy: null, closed: null, dupOf: null, reopened: 0, session: route(e) });
      if (e.project && !r.reporters.includes(e.project)) r.reporters.push(e.project);
      continue;
    }
    const r = all.get(e.id);
    if (!r) continue;
    if (e.kind === 'claim') r.claim = { session: e.session, at: e.at };
    else if (e.kind === 'release') r.claim = null;
    else if (e.kind === 'triage') r.triage = { class: e.class, note: e.note || '' };
    else if (e.kind === 'confirm' && !r.confirmed.includes(e.project)) r.confirmed.push(e.project);
    else if (e.kind === 'close') { r.closed = e.why || 'closed'; r.dupOf = e.same || null; }
    // the same gap seen again after its fix: what closed or settled it before no longer does
    else if (e.kind === 'reopen') { r.reopened = e.at; r.opened = e.at; r.closed = null; r.dupOf = null; r.confirmed = []; r.triage = null; r.claim = null; }
  }
  // newest first from git log: the first test-touching commit after the last reopen settles
  for (const c of commits) if (c.tests) for (const id of c.ids) { const r = all.get(id); if (r && !r.settledBy && !(c.at < r.reopened - 1000)) r.settledBy = c.sha; }
  for (const r of all.values()) {
    r.status = r.closed ? 'closed' : r.settledBy ? 'settled' : r.triage?.class === 'ruling' ? 'routed' : 'open';
    r.done = r.status === 'closed' || (r.status !== 'open' && r.reporters.every((p) => r.confirmed.includes(p)));
    r.claimedBy = r.claim && Math.max(r.claim.at, activeAt(r.claim.session)) > now - HOUR ? r.claim.session : null;
    r.stale = r.status === 'open' && now - r.opened > STALE;
  }
  return all;
}

// null where this machine has no store: the id cannot be checked here
export const known = (id) => (fs.existsSync(storePath()) ? fold(events()).has(id) : null);
const need = (all, id) => { const r = all.get(id); if (!r) throw new Error(`no report ${id} in ${storePath()} (bin/report list)`); return r; };

/* A report: refused without what shows it; a reporter's label and folder are taken out first. The same tool, file
   and wrong result is the same report (another reporter, or a reopen once settled or closed); `same` joins one by id
   that is worded otherwise; open reports on the same tool and file are returned as `near`, for the reporter to join. */
const SCRUBBED = ['repro', 'expected', 'actual', 'fix'];
export function open(raw, { project, head, dir, at = Date.now(), same, toolkit = TOOLKIT } = {}) {
  for (const k of ['tool', 'where', 'repro', 'expected', 'actual']) if (!String(raw[k] || '').trim()) throw new Error(`--${k} is required: a report says what to run, what it should give and what it gives`);
  const f = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, v === undefined || !SCRUBBED.includes(k) ? v : unlabel(v, project, dir, toolkit)]));
  const all = fold(events(), settling(toolkit), { now: at });
  if (same) need(all, same);
  let id = same || idOf(f);
  // a report closed as a duplicate is its target: a repeat joins that one
  for (let hops = 0; all.get(id)?.dupOf && hops < 10; hops++) id = all.get(id).dupOf;
  const was = all.get(id);
  const added = !was || !was.reporters.includes(project);
  if (added) append({ at, kind: 'open', id, tool: was ? was.tool : f.tool, where: was ? was.where : f.where, repro: f.repro, expected: f.expected, actual: f.actual, ...(f.fix ? { fix: f.fix } : {}), project, head });
  // seen again after its fix, after a close as wrong, or after its ruling was confirmed: open again
  const reopened = !!was && (was.status === 'settled' || was.status === 'closed' || (was.status === 'routed' && was.done));
  if (reopened) append({ at, kind: 'reopen', id, project });
  const near = was ? [] : ranked(all).filter((r) => norm(r.tool) === norm(f.tool) && fileOf(r.where) === fileOf(f.where));
  return { id, repeat: !!was, added, reopened, near, session: route(was || f) };
}
const act = (kind, extra) => (id, ...a) => { need(fold(events()), id); const ev = { at: Date.now(), kind, id, ...extra(...a) }; append(ev); return ev; };
export const claim = act('claim', (session, at) => ({ session, ...(at !== undefined ? { at } : {}) }));
export const release = (id, session, at) => {
  const r = need(fold(events()), id);
  if (r.claim?.session !== session) throw new Error(`${id} is ${r.claim ? `claimed by ${r.claim.session.slice(0, 8)}` : 'not claimed'}: only its claimer releases it`);
  return act('release', () => ({ session, ...(at !== undefined ? { at } : {}) }))(id);
};
export const triage = (id, cls, note) => { if (!CLASSES.includes(cls)) throw new Error(`triage takes one of ${CLASSES.join('|')}`); return act('triage', () => ({ class: cls, ...(note ? { note } : {}) }))(id); };
// a project confirms only what it reported, once the toolkit settled it or ruled it back to the project
export const confirm = (id, project, toolkit = TOOLKIT) => {
  const main = readMain(toolkit);
  const r = need(fold(events(), main.commits), id);
  if (!r.reporters.includes(project)) throw new Error(`${id} was not reported by ${project}: only a reporter confirms it`);
  if (r.status === 'open' && main.unread) throw new Error(`${id} cannot be confirmed here: the toolkit's main is unreadable (${main.unread})`);
  if (r.status !== 'settled' && r.status !== 'routed') throw new Error(`${id} is ${r.status}: confirm once a commit with its Report: trailer and a test is on origin/main (or it was ruled back to the project)`);
  return act('confirm', () => ({ project }))(id);
};
// a duplicate is closed with the report it repeats (same), so a later repeat joins that one
export const close = (id, why, same) => {
  if (!String(why || '').trim()) throw new Error('close takes --why');
  if (same) { const all = fold(events()); need(all, same); if (same === id) throw new Error('a report is not its own duplicate'); }
  return act('close', () => ({ why, ...(same ? { same } : {}) }))(id);
};

// the toolkit's to fix: open, most reporters first, then the oldest
export const ranked = (all) => [...all.values()].filter((r) => r.status === 'open').sort((a, b) => b.reporters.length - a.reporters.length || a.opened - b.opened);
// a project's to confirm: settled or ruled back to it, not yet confirmed there
export const forProject = (all, label) => [...all.values()].filter((r) => (r.status === 'settled' || r.status === 'routed') && r.reporters.includes(label) && !r.confirmed.includes(label));

const age = (ms) => (ms >= DAY ? `${Math.floor(ms / DAY)}d` : `${Math.max(0, Math.floor(ms / HOUR))}h`);
export const lines = (list, now = Date.now()) => list.map((r) => `${r.id} · ${r.tool} · ${r.where} · ${r.reporters.length} reporter${r.reporters.length === 1 ? '' : 's'} · ${age(now - r.opened)}${r.stale ? ' (stale: open past 14 days)' : ''}${r.claimedBy ? ` · claimed by ${r.claimedBy.slice(0, 8)}` : ''}`);
// a project reads its own report with its label put back
const withLabel = (text, label) => (label ? text.replace(/<project>/g, label) : text);
const projectLine = (r, label) => withLabel(`${r.id} · ${r.tool} · ${r.where} · ${r.status === 'settled' ? `settled by ${r.settledBy}: rerun \`${r.repro}\`, then bin/report confirm ${r.id}` : `a ruling for this project${r.triage.note ? ` (${r.triage.note})` : ''}, shown by \`${r.repro}\`: record it in the context document, then bin/report confirm ${r.id}`}`, label);

export function counts(all, commits = [], now = Date.now(), main = {}) {
  const open = ranked(all);
  const settling = commits.filter((c) => c.tests && c.ids.some((id) => all.has(id)));
  return {
    open: open.length,
    stale: open.filter((r) => r.stale).length,
    oldest: open.length ? age(now - Math.min(...open.map((r) => r.opened))) : null,
    settled: [...all.values()].filter((r) => r.status === 'settled' && !r.done).length,
    settling: settling.length,
    multi: settling.filter((c) => c.ids.filter((id) => all.has(id)).length > 1).length,
    unread: main.unread || null,
    strays: main.strays || [],
  };
}
export const countsLine = (c) => `reports (bin/report): ${c.open} open${c.oldest ? ` (oldest ${c.oldest}, ${c.stale} stale)` : ''}, ${c.settled} settled awaiting their projects' confirm, ${c.multi} of ${c.settling} settling commit(s) settled more than one${c.unread ? `; settling unread (${c.unread})` : ''}${c.strays?.length ? `; ${c.strays.length} commit(s) with a Report: line git does not read as a trailer: ${c.strays.join(', ')}` : ''}`;

/* The Stop hook's one refusal here: a report this session claimed, neither settled nor released. */
export function claimNote(session, toolkit = TOOLKIT) {
  if (!session) return null;
  const evs = events();
  if (!evs.some((e) => e.kind === 'claim' && e.session === session)) return null;
  // a main that cannot be read cannot say the claim was not settled: no refusal on that basis
  const main = readMain(toolkit);
  if (main.unread) return null;
  const held = [...fold(evs, main.commits).values()].filter((r) => r.claim?.session === session && r.status === 'open');
  if (!held.length) return null;
  return `This session claimed report(s) ${held.map((r) => r.id).join(', ')} (toolkit-standard §D 8): land the fix with a test and a "Report: <id>" trailer, or hand it back with bin/report release <id>.`;
}

/* The session start: in the toolkit, the open reports, this session's first; in a project, what waits on it. */
export function startLines(cwd, toolkit = TOOLKIT, { session, nameOf, now = Date.now() } = {}) {
  const main = readMain(toolkit);
  const all = fold(events(), main.commits, { now });
  const unread = main.unread ? [`  (settling not read: ${main.unread}; a settled report shows as open)`] : [];
  if (isToolkit(cwd, toolkit)) {
    const open = ranked(all);
    if (!open.length) return [];
    let name = '';
    try { name = (nameOf ? nameOf(session) : '').replace(/ \(session .*$/, ''); } catch { /* unnamed: every report */ }
    const known = [GENERAL, ...ROUTES.map(([s]) => s)].includes(name);
    const mine = known ? open.filter((r) => r.session === name) : open;
    const others = open.length - mine.length;
    return [`Reports from projects (bin/report; §D 8), ${known ? `routed to ${name}` : 'open'}: claim one before fixing it (bin/report claim <id>); the fix lands with a test and a "Report: <id>" trailer, and neither carries a reporter's label.`,
      ...lines(mine, now).map((l) => `  ${l}`), ...(others ? [`  and ${others} others routed to other sessions (bin/report list --open)`] : []), ...unread];
  }
  const label = labelOf(cwd);
  const mine = forProject(all, label);
  return mine.length ? [`Toolkit reports this project filed that wait on it (bin/report; §D 8):`, ...mine.map((r) => `  ${projectLine(r, label)}`), ...unread] : unread;
}

// every flag takes a value but --open; one given none is refused, never read as true
const SWITCHES = new Set(['open']);
export function flags(args) {
  const o = { _: [] };
  for (let i = 0; i < args.length; i++) {
    if (!args[i].startsWith('--')) { o._.push(args[i]); continue; }
    const eq = args[i].indexOf('=');
    if (eq > 2) { o[args[i].slice(2, eq)] = args[i].slice(eq + 1); continue; }
    const k = args[i].slice(2);
    if (SWITCHES.has(k)) { o[k] = true; continue; }
    if (args[i + 1] === undefined || args[i + 1].startsWith('--')) throw new Error(`--${k} takes a value`);
    o[k] = args[++i];
  }
  return o;
}

if (process.argv[1] && (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })() === fileURLToPath(import.meta.url)) {
  const [cmd, ...rest] = process.argv.slice(2);
  const session = process.env.CLAUDE_CODE_SESSION_ID || '';
  try {
    const o = flags(rest), id = o._[0];
    if (cmd === 'open') {
      if (isToolkit(process.cwd(), TOOLKIT)) throw new Error('open is run from the project that found the gap, never from the toolkit: the toolkit fixes what it finds itself');
      const dir = rootOf(process.cwd());
      const r = open({ tool: o.tool, where: o.where, repro: o.repro, expected: o.expected, actual: o.actual, fix: o.fix }, { project: labelOf(process.cwd()), dir, head: git(TOOLKIT, ['rev-parse', '--short', 'HEAD']), same: o.same });
      console.log(`${r.id} ${r.reopened ? 'reopened: settled or closed before, seen again' : !r.repeat ? 'opened' : r.added ? 'already open: this project added as a reporter' : 'already reported by this project'}, routed to ${r.session}`);
      if (r.near.length) console.log(`open on the same tool and file: if one is this gap, join it instead (bin/report open … --same <id>) and close this one (bin/report close ${r.id} --why "same as <id>"):\n${lines(r.near).map((l) => `  ${l}`).join('\n')}`);
    } else if (cmd === 'claim' || cmd === 'release') {
      if (!session) throw new Error(`${cmd} needs CLAUDE_CODE_SESSION_ID: run it from a Claude Code session`);
      (cmd === 'claim' ? claim : release)(id, session);
      console.log(`${id} ${cmd === 'claim' ? 'claimed' : 'released'}`);
    } else if (cmd === 'triage') { triage(id, o._[1], typeof o.note === 'string' ? o.note : ''); console.log(`${id} triaged ${o._[1]}${o._[1] === 'ruling' ? ': routed back to its reporters' : ''}`); }
    else if (cmd === 'confirm') { const label = labelOf(process.cwd()); confirm(id, label); console.log(`${id} confirmed by ${label}`); }
    else if (cmd === 'close') { close(id, o.why, o.same); console.log(`${id} closed${o.same ? `: a repeat joins ${o.same}` : ''}`); }
    else if (cmd === 'list') {
      const main = readMain();
      if (main.unread) console.error(`settling not read: ${main.unread}`);
      if (main.strays.length) console.error(`a Report: line git does not read as a trailer, in ${main.strays.join(', ')}: those settle nothing`);
      const all = fold(events(), main.commits);
      if (o['settled-for']) for (const r of forProject(all, o['settled-for'])) console.log(projectLine(r, o['settled-for']));
      else {
        const list = o.open ? ranked(all) : [...all.values()].filter((r) => !r.done);
        for (const [l, r] of lines(list).map((l, i) => [l, list[i]])) console.log(`${l} · ${r.status} · ${r.session}`);
      }
    } else { console.error('usage: bin/report open|claim|release|triage|confirm|close|list (tools/claude-hooks/reports.mjs, the header)'); process.exit(2); }
  } catch (e) { console.error(`bin/report: ${e.message}`); process.exit(1); }
}
