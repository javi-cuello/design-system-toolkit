#!/usr/bin/env node
/*
 * The closing pass, run (toolkit-standard §D 13, CLAUDE.md step 4): what can
 * be computed, computed, and what only a person can answer, asked.
 *
 *   node tools/toolkit-check/closing.mjs [--brief]   (bin/closing; --brief: the open items alone, for the session hooks)
 *   node tools/toolkit-check/closing.mjs --judgement <standard>… [--prompt <file>]   the judgement rules of those
 *     standards, by handle and title; with --prompt, only those whose *Reviewed:* names that file
 *
 * Written on 2026-10-03 after the session that wrote three of the closing
 * items skipped two of them the same day — "check what users see" and
 * "finished means shipped" — because the pass was prose in a file and the
 * session was executing a list of the maintainer's messages. A principle
 * without a trigger does not run (toolkit-standard §D 0); this is the trigger.
 *
 * Over the toolkit and every registered project repo on this machine:
 *   - uncommitted and unpushed work (finished means shipped), and what blocks a push
 *   - a main behind its origin or diverged from it, each origin fetched when its last try is ten minutes old
 *   - the user-facing files changed since the upstream — templates, styles,
 *     fonts, scripts — so the pages they draw are looked at before they ship
 *   - the parity run's time against its accepted time (§D 0's third question)
 *   - the rulings and deviating comments new since the last accepted run (§D 8)
 *   - the report loop's counts (bin/report): open, oldest, settled and unconfirmed
 *   - cases changed since the upstream that were traced, not executed
 *   - the judgement rules (*Reviewed:*) of every standard the change touches,
 *     by handle: a rule no script checks is read here, or nowhere
 * Then the questions of §D 0 and the toolkit question, which no script answers.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFile, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { rulesOf } from './rules.mjs';
import { namedIn } from './multigrep.mjs';
import { areas } from '../claude-hooks/standards-read.mjs';
import { sweep, reapChromes, chromeItems } from './leftovers.mjs';
import { answer } from '../shared/output.mjs';
import { readSeen, seenLine, SEEN } from '../shared/machines.mjs';
// (git that never prompts: quiet-git.cjs, its one owner)
const { quietEnv } = createRequire(import.meta.url)('../shared/quiet-git.cjs');
import { stateDir, plansDir } from '../claude-hooks/state-dir.mjs';
import { stageOrder, cellOf, headText, loggedExits, planDone } from '../claude-hooks/stages.mjs';
import { openPlans } from '../claude-hooks/gates.mjs';
import { sessions, sessionDir } from '../memory-check/sessions.mjs';
import { events as reportEvents, fold as foldReports, readMain, counts as reportCounts, countsLine } from '../claude-hooks/reports.mjs';

/* Headless Chromes: the reap is said, on stderr in brief mode (the Stop hook reads stdout as open items, and a reap
   is done, not open); one a living parent has held over a day is an item. */
export function chromeOutput({ brief, ...opts } = {}) {
  const { reaped, left } = reapChromes(opts);
  const note = reaped.length ? [`${brief ? 'toolkit: ' : '  '}reaped ${reaped.length} headless Chrome(s) the toolkit left: ${reaped.join(', ')}`] : [];
  return { out: brief ? [] : note, err: brief ? note : [], items: chromeItems(left) };
}

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TOOLKIT = path.resolve(HERE, '../..');
const gitRaw = (repo, args) => { try { return execFileSync('git', ['-C', repo, '-c', 'core.quotePath=off', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return ''; } };
const git = (repo, args) => { try { return execFileSync('git', ['-C', repo, '-c', 'core.quotePath=off', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; } };

/* The files a reader of the product sees drawn: templates, snippets, styles,
   fonts, client scripts — by shape, so a third project's tree fits. */
export const USER_FACING = /\.(php|html|tsx|jsx|vue|svelte|astro|s[ac]ss|css|woff2?|ttf|otf)$|(^|\/)(templates|snippets|components|layouts|pages|public|fonts)\//;
const NOT_FACING = /(^|\/)(tests?|__tests__|stories|node_modules|vendor|kirby|measured|snapshot)\/|\.(test|stories|spec)\.|\/content\//;
export const facing = (files) => files.filter((f) => USER_FACING.test(f) && !NOT_FACING.test(f));

export function repoState(repo) {
  // porcelain entries start with a status column that may be a space: split before trimming (-z: a name with a space is quoted without it)
  const dirty = gitRaw(repo, ['status', '--porcelain', '-z', '--no-renames']).split('\0').filter((l) => l.trim() && !/ content\//.test(l));
  const upstream = git(repo, ['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}']);
  const unpushed = upstream ? git(repo, ['log', '--oneline', `${upstream}..HEAD`]).split('\n').filter(Boolean) : [];
  // what origin has that this clone lacks: another machine's pushes, read as of the last fetch (fetchDue below)
  // (a server's content commits, the paths check.exempt names, are left out: nobody works on them here, and every
  // half hour they would be said again)
  let exempt = [];
  try { const e = createRequire(import.meta.url)('../shared/repo-config.cjs').readRepoConfig(repo).config?.check?.exempt; exempt = Array.isArray(e) ? e.filter((x) => typeof x === 'string' && x) : []; } catch { exempt = []; }
  // (--full-history keeps merges, counted as unpushed counts them; each exempt entry a prefix, as pre-push reads it:
  // its glob characters escaped, then a trailing *, which in git's default pathspec crosses folders)
  const behind = upstream ? git(repo, ['log', '--oneline', '--full-history', `HEAD..${upstream}`, ...(exempt.length ? ['--', '.', ...exempt.map((e) => `:(exclude)${e.replace(/[*?[\]\\]/g, '\\$&')}*`)] : [])]).split('\n').filter(Boolean) : [];
  // every commit origin has that this lacks, content too: what makes a push of this side non-fast-forward
  const behindAll = upstream ? git(repo, ['rev-list', '--count', `HEAD..${upstream}`]) : '';
  const changed = upstream ? git(repo, ['diff', '--name-only', `${upstream}...HEAD`]).split('\n').filter(Boolean) : [];
  return { dirty, upstream, unpushed, behind, behindAll: Number(behindAll) || 0, changed, facing: facing(changed) };
}

/* A project worked from two machines diverged for a day unseen (report 08622fea): closing read origin as last
   fetched, so a push from the other machine was never "behind". Each repo is fetched when its last fetch is older
   than `every` (FETCH_HEAD's time), so the Stop hook's pass costs a network call once in ten minutes, not every turn.
   Two sessions fetching at once can collide on a ref lock: the loser says so and the next pass fetches again. */
export function fetchDue(repo, { now = Date.now(), every = 10 * 60 * 1000 } = {}) {
  // FETCH_HEAD is per worktree: --git-path finds this checkout's own; the mark is the last try, failed ones
  // too, so an offline machine or a refused login costs one attempt in ten minutes, not one each turn
  const files = [git(repo, ['rev-parse', '--git-path', 'FETCH_HEAD']), git(repo, ['rev-parse', '--git-path', FETCH_MARK])];
  if (!files[0]) return false;
  const last = Math.max(0, ...files.map((f) => { try { return fs.statSync(path.resolve(repo, f)).mtimeMs; } catch { return 0; } }));
  return now - last > every;
}
export const FETCH_MARK = 'toolkit-fetch-tried', SWEPT_MARK = 'toolkit-swept';
/* Marks a fetch tried, before it runs (fetchDue reads it). */
export const markFetch = (repo) => mark(repo, git(repo, ['rev-parse', '--git-path', FETCH_MARK]));
/* Whether a repo's worktrees and branches are to be swept: once a day. What the sweep takes is over a day old as it is, and asking git
   whether each branch is on main was 11 s of every turn's end, 50 of them parked (2027-01-01, report 6b6bbd2d). Marked once it is done, in the folder its worktrees share; a mark of a day to come is none. */
const sweptAt = (repo) => path.join(git(repo, ['rev-parse', '--git-common-dir']), SWEPT_MARK);
const sweepDue = (repo) => { try { return Math.abs(Date.now() - fs.statSync(path.resolve(repo, sweptAt(repo))).mtimeMs) > 864e5; } catch { return true; } };
function mark(repo, f) {
  if (f) try { fs.writeFileSync(path.resolve(repo, f), new Date().toISOString() + '\n'); } catch { /* the next pass tries again */ }
}
/* A fetch that failed, as an open item: behind is then as of the last good fetch, and the session is told. */
export function fetchFailed(done) {
  if (!done || done.status === 0) return null;
  const why = (done.stderr || done.err?.message || '').trim().split('\n').pop() || `exit ${done.status}`;
  return `origin not fetched (${why.slice(0, 160)}): behind and diverged are as of the last fetch; tried again in ten minutes`;
}

/* The lines a repo's place against its upstream earns: behind is said always (work on a stale main is the
   divergence starting); ahead and behind both is diverged, said with both counts and how to join them. A project's
   work goes to origin's main and nowhere else (PS6): a stranded main is said, never parked on a branch; `land`, the
   toolkit, which lands through bin/land. */
export function upstreamLines(s, { land = false } = {}) {
  if (!s.upstream) return ['no upstream branch: nothing here is shipped'];
  const a = s.unpushed.length, b = (s.behind || []).length, all = Math.max(b, s.behindAll || 0);
  const join = land ? `land it with bin/land, which rebases onto ${s.upstream}` : `rebase onto ${s.upstream} (git pull --rebase), fix the red, push main`;
  if (a && all) return [`diverged from ${s.upstream}: ${a} commit(s) here it lacks, ${all} there this lacks${b < all ? ` (${all - b} content only)` : ''} — another machine or session pushed meanwhile; ${join}; never reset either side`];
  if (b) return [`${b} commit(s) behind ${s.upstream}: pull (git pull --ff-only) before working here, or the work diverges`];
  if (a) return [`${a} unpushed commit(s) — finished means shipped; ${land ? 'land it with bin/land, or say what blocks it' : 'fix the red, push main'}`];
  return [];
}

/* A project's parity facts, read the way the engine reads them: the time of
   its last run against the accepted one, and the rulings new since. */
async function parity(repo) {
  // a file that cannot be read or parsed throws naming itself, so the pass says which file (pass, below)
  const read = (f) => { if (!fs.existsSync(f)) return null; try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { throw new Error(`${path.relative(repo, f)} is not readable JSON (${e.message})`); } };
  const P = read(path.join(repo, 'snapshot.config.json'))?.parity;
  if (!P || !P.baseline) return null;
  const dir = path.join(repo, P.baseline.dir);
  const out = { time: null, lessons: null };
  const { slower } = await import('../parity/timing.mjs');
  const now = read(path.join(dir, 'timing.json')), kept = read(path.join(dir, 'accepted', 'timing.json'));
  // only a full run is held to the accepted one; a scoped run's time says its scope
  if (now && kept) out.time = { now: now.total, scope: now.scope, kept: now.scope === kept.scope ? kept.total : null, warning: slower(kept, now) };
  else if (now) out.time = { now: now.total, scope: now.scope, kept: null, warning: null };
  const index = read(path.join(dir, 'accepted', 'lessons.json'));
  if (index) {
    try {
      const { loadProject } = await import('../parity/project.mjs');
      const { lessons, deviations } = await import('../parity/lessons.mjs');
      const project = await loadProject(repo);
      const declared = [];
      for (const t of project.targets) for (const table of [t.mapping.waivers, t.mapping.appWaivers, ...[...t.variants.values()].map((r) => r.own)]) for (const [key, waiver] of Object.entries(table || {})) declared.push({ target: t.name, key, waiver });
      out.lessons = lessons([...declared, ...deviations(repo, P.stylesheets || [])], index, []);
    } catch (e) { out.lessons = { error: e.message }; }
  }
  return out;
}

/* Files deleted since the upstream that a tracked file still names — a CI
   workflow, a doc, a comment. Project C's CI ran two PHP gates for a push
   after they moved to the toolkit, and failed (2026-10-03): the docs had been
   searched, the workflow had not. */
export function stillNamed(repo, upstream) {
  if (!upstream) return [];
  const gone = gitRaw(repo, ['diff', '--name-only', '--diff-filter=D', `${upstream}...HEAD`]).split('\n').filter(Boolean);
  /* A file is searched for by its name, unless other tracked files share it
     (every screen folder holds a figma.json): then by its folder, which is
     what a reference names — "design/screens/2-1-list" — and the whole folder
     is reported once. Searching "figma.json" named every deleted screen as
     still referenced everywhere (2026-10-13). */
  const tracked = gitRaw(repo, ['ls-files']).split('\n').filter(Boolean);
  const shared = (name) => tracked.some((t) => path.basename(t) === name);
  const todo = [], said = new Set();
  for (const f of gone) {
    // a shared name (README.md) is searched by its folder, unless the folder lives on: then by the file's own path
    // (a folder named everywhere would flag every mention; code joining the folder to the name is not seen)
    const lives = tracked.some((t) => t.startsWith(path.dirname(f) + '/'));
    const needle = shared(path.basename(f)) ? (lives ? f : path.dirname(f)) : path.basename(f);
    if (needle === '.' || said.has(needle)) continue;
    said.add(needle);
    todo.push({ f, needle });
  }
  /* One pass over the tracked files for every needle (multigrep.mjs), not one `git grep` per deleted file
     (1443 spawns, 31 s, on a project that had deleted many). */
  const hitsOf = namedIn(repo, todo.map((t) => t.needle), ['.', ':!content', ':!*.lock', ':!**/CHANGELOG.md']);
  const out = [];
  for (const { f, needle } of todo) {
    const hits = hitsOf.get(needle).filter((h) => !/changes\.json$/.test(h));
    if (hits.length) out.push(`${needle === path.dirname(f) ? needle + '/' : f} is deleted and still named in ${hits.slice(0, 3).join(', ')}${hits.length > 3 ? ' …' : ''}`);
  }
  return out;
}

/* The plugins whose files changed: §B's unscripted rules are checked by hand. */
export const pluginsChanged = (changed) => [...new Set(changed.map((f) => (f.match(/^plugins\/([^/]+)\//) || [])[1]).filter((p) => p && p !== '_shared'))];

/* Cases changed since the upstream that say they were traced or not walked:
   a claim proven only on paper is open until it has met a real project. */
export function tracedCases(repo, changed, base = '@{u}') {
  const out = [];
  for (const f of changed.filter((x) => /tests\/cases\.md$/.test(x))) {
    const p = path.join(repo, f);
    if (!fs.existsSync(p)) continue;
    const diff = git(repo, ['diff', `${base}...HEAD`, '--', f]);
    for (const l of diff.split('\n')) if (/^\+.*(\*traced\*|Traced:|not walked|Read by:)/i.test(l)) out.push(`${f}: ${l.slice(1).trim().slice(0, 100)}`);
  }
  return out;
}

/* The closing questions, read from toolkit-standard §D 0, which owns them: one list,
   so the pass and the standard cannot drift apart. */
export function questions(toolkit = TOOLKIT) {
  const md = fs.readFileSync(path.join(toolkit, 'standards', 'toolkit-standard.md'), 'utf8');
  const d0 = md.slice(md.indexOf('### 0 · '), md.indexOf('### 1 · '));
  return [...d0.matchAll(/^\d+\. ([\s\S]*?)(?=^\d+\. |^\S|\n\n)/gm)].map((m) => m[1].replace(/\*\*/g, '').replace(/\s+/g, ' ').trim());
}

/* The judgement rules of the named standards: every rule whose marker is
   *Reviewed:*, by handle. No script checks these, so this list is the moment
   they are read (toolkit-standard §C clause D). */
export function judgement(names, toolkit = TOOLKIT, prompt = null) {
  return names.map((n) => {
    const file = path.join(toolkit, 'standards', n + '.md');
    const rules = fs.existsSync(file) ? rulesOf(n, fs.readFileSync(file, 'utf8')) || [] : [];
    // A standard with parts says which: skill-standard's clause B and its §B 3 are different rules.
    const reviewed = (r) => { const m = r.block.match(/\*Reviewed:\*[^\n]*/g) || []; return m.length && (!prompt || m.some((x) => x.includes('`' + prompt + '`'))); };
    return [n, rules.filter((r) => reviewed(r) && !/Retired/.test(r.title))
      .map((r) => { const p = (r.part.match(/^Part ([A-Z])\b/) || [])[1]; return p ? `§${p} ${r.handle}` : r.handle; })];
  }).filter(([, hs]) => hs.length);
}
/* The standards a change touches: each changed file's area, a changed standard
   itself. A context document records design conventions, so it reads
   figma-standard's (the edit hook's area). */
export function touched(repo, changed, projectRepos = [], toolkit = TOOLKIT) {
  const out = new Set();
  for (const f of changed) {
    const m = f.match(/^standards\/([a-z]+-standard)\.md$/);
    if (repo === toolkit && m) out.add(m[1]);
    for (const a of areas(path.join(repo, f), toolkit, projectRepos)) out.add(a.standard.replace(/\.md$/, ''));
  }
  return [...out].sort();
}

/* The cadence (toolkit-standard §D 11): whether the periodic independent
   review is owed. A review is a commit whose `Review:` trailer names it
   independent and names review.md, the list it read against; nothing else is
   recorded. A change's own review carries a `Review:` trailer too, and once
   closed the owed review in silence; one calling itself independent did so
   again (2026-10-31), so the list's name is what tells them apart. */
export const REVIEW_DAYS = 14;
export function cadence(repo, now = Date.now(), ref = 'HEAD') { // bin/review reads origin/main: a review it landed is there before any pull
  const out = [];
  const last = git(repo, ['log', '-1', '--format=%cI', '-i', '--grep=^Review:.*independent.*review\\.md', ref]);
  const days = last ? (now - Date.parse(last)) / 864e5 : Infinity;
  if (days > REVIEW_DAYS) out.push(`an independent review is owed (last ${last ? last.slice(0, 10) : 'never'}; every ${REVIEW_DAYS} days, §D 11): fresh agents read the toolkit end to end against tools/toolkit-check/review.md; the commit closing it carries a Review: trailer naming it independent and naming review.md`);
  return out;
}

/* The review's queue (toolkit-standard §D 11), computed each time and never stored (§D 0, §D 17): what
   was left for later since the last periodic review. Each project's `Toolkit: none — <why>` reasons, counted,
   since a lesson filed as a project's own is the one the toolkit never hears of; and where the toolkit names
   its own open edges (an *Open:* line; a "Known limit" section with none is a standing fact, not work). `repos` is [[name, dir]], toolkit first. */
export function queue(repos, toolkit = TOOLKIT) {
  const last = git(toolkit, ['log', '-1', '--format=%cI', '-i', '--grep=^Review:.*independent.*review\\.md']);
  const since = last || '2000-01-01';
  const out = [];
  for (const [name, dir] of repos) {
    const reasons = new Map();
    for (const l of git(dir, ['log', `--since=${since}`, '--format=%B']).split('\n')) {
      const m = l.match(/^Toolkit:\s*none\s*[—-]+\s*(.+)$/i);
      if (m) reasons.set(m[1].trim(), (reasons.get(m[1].trim()) || 0) + 1);
    }
    for (const [why, n] of [...reasons].sort((a, b) => b[1] - a[1])) out.push({ source: name, kind: 'toolkit-none', text: why, count: n });
  }
  // An *Open:* line opens a paragraph, a list item or a quote with the marker; prose about the marker,
  // wrapped so a line happens to start with it, is not one (the review of 2026-11-12 found review.md queued
  // three times for it). A paragraph opens after a blank line or a heading.
  const lines = {};
  for (const l of git(toolkit, ['grep', '-n', '-E', '^[[:blank:]]*([-*>][[:blank:]]+)?\\*Open:\\*', '--', '*.md', ':!CHANGELOG.md', ':!**/CHANGELOG.md', ':!standards/changelog/*', ':!**/tests/cases.md']).split('\n').filter(Boolean)) {
    const [file, line] = l.split(':');
    const text = l.slice(file.length + line.length + 2);
    if (/^[ \t]*\*Open:\*/.test(text)) {
      lines[file] ??= fs.readFileSync(path.join(toolkit, file), 'utf8').split('\n');
      const prev = Number(line) > 1 ? lines[file][Number(line) - 2].trim() : '';
      if (prev !== '' && !/^#/.test(prev)) continue;
    }
    out.push({ source: 'toolkit', kind: 'open-edge', text: `${file}:${line}` });
  }
  return { since: last ? last.slice(0, 10) : 'never', items: out };
}

/* The sessions /checkout --prune would fold and delete in a repo's project folder (tools/memory-check/sessions.mjs),
   said by kind, never by count, so the Stop hook keeps the line once (stop-items.mjs keys a line whole). A folder
   two repos share is said once (`seen`); a folder that cannot be read is said as not read, never as tidy. */
export function sessionsOwed(repo, opts = {}, seen = new Set()) {
  let dir, list;
  try { dir = sessionDir(repo, opts.root); if (seen.has(dir)) return { items: [] }; seen.add(dir); list = sessions(dir, opts); }
  catch (e) { return { items: [], unread: String(e.message || e) }; }
  const kinds = [list.some((s) => s.copy) && 'older copies of a session name', list.some((s) => s.stale && !s.copy) && 'stale side sessions'].filter(Boolean);
  return { items: kinds.length ? [`${kinds.join(' and ')}: /checkout --prune in that project folds and deletes them`] : [] };
}

/* Review branches bin/review held (a reviewer's High, a red check, a conflict): nothing landed, and the next
   owed run deletes the branch (unless a person committed on it) and redoes it with the reason (tools/toolkit-check/review.md, *How a review runs*). */
export function reviewBranches(repo) {
  return git(repo, ['branch', '--list', 'review/*', '--no-merged', 'main', '--format=%(refname:short)']).split('\n').filter(Boolean)
    .map((b) => ({ branch: b, commits: Number(git(repo, ['rev-list', '--count', `main..${b}`])) || 0 }));
}

/* The repo's open alerts of one `kind` (dependabot, code-scanning), read through gh: nineteen sat unread for a day because nothing
   here said them (2026-11-01), and 240 of CodeQL's for eight weeks. gh absent, signed out or offline is said as not read, never as none. `ask` is the
   gh call, given by the test. */
export function alerts(repo, ask = (args) => execFileSync('gh', args, { cwd: repo, encoding: 'utf8', timeout: 5000, stdio: ['ignore', 'pipe', 'pipe'] }), kind = 'dependabot') {
  const severity = kind === 'dependabot' ? '.security_advisory.severity' : '(.rule.security_severity_level // .rule.severity)';
  let rows;
  try { rows = ask(['api', '--paginate', `repos/{owner}/{repo}/${kind}/alerts?state=open&per_page=100`, '--jq', `.[] | ${severity}`]).split('\n').filter(Boolean); }
  catch (e) { return { unread: String((e && (e.stderr || e.message)) || e).trim().split('\n')[0].slice(0, 120) }; }
  const by = {};
  for (const sev of rows) by[sev] = (by[sev] || 0) + 1;
  return { open: rows.length, by };
}
/* What the full pass says of the open alerts, of each kind: { text, flag }, `flag` where some are open. */
export const alertsSaid = (repo, ask) => [['dependabot', 'security', 'update the lockfile that pins each'], ['code-scanning', 'code-scanning', 'fix each, or dismiss it there with its reason']].flatMap(([kind, what, then]) => {
  const a = alerts(repo, ask, kind);
  if (a.unread) return [{ text: `  (${what} alerts not read: ${a.unread})`, flag: false }];
  return a.open ? [{ text: `${a.open} open ${what} alert(s) (${Object.entries(a.by).map(([k, n]) => `${n} ${k}`).join(', ')}): ${then} (gh api repos/{owner}/{repo}/${kind}/alerts)`, flag: true }] : [];
});

const MAIN_RUNS = ['run', 'list', '--branch', 'main', '--status', 'completed', '--limit', '60', '--json', 'conclusion,headSha,createdAt,workflowName,event'];
/* Main's CI, read through gh: its check failed on every push for eight hours (2026-11-30 22:43 to 2026-12-01 06:23)
   while each land's local check was green, and nothing at a turn's end said so. The newest completed run on main is
   read; red is said with since when and how many runs in a row, so a failure is seen on the next turn, never by its
   emails. gh absent, signed out, offline or slow is said as not read, never as green. `ask` is the gh call, given by
   the test. */
export function ciMain(repo, ask = (args) => execFileSync('gh', args, { cwd: repo, encoding: 'utf8', timeout: 4000, stdio: ['ignore', 'pipe', 'pipe'] })) {
  let runs;
  try { runs = JSON.parse(ask(MAIN_RUNS)); }
  catch (e) { return { unread: String((e && (e.stderr || e.message)) || e).trim().split('\n')[0].slice(0, 120) }; }
  // Dependabot's own runs judge an advisory, never main: one that failed is not run again once the package is updated by
  // hand, so it read as red for good (2026-12-24). Whether it is still open is the alert list's to say (alerts, above).
  const read = runs.length;
  if (!read) return { none: true };
  // each workflow on its own: runs of another (a code scan) interleave, and its green must never hide this one's red
  const red = (r) => r.conclusion === 'failure' || r.conclusion === 'timed_out' || r.conclusion === 'startup_failure';
  // a run cancelled or skipped judged nothing: read as the newest, it hid the red before it
  const pushed = runs.filter((r) => r.event === 'push' && r.workflowName !== 'Dependabot Updates' && r.conclusion !== 'skipped');
  const newest = pushed.filter((r, i) => pushed.findIndex((o) => o.workflowName === r.workflowName) === i);
  runs = runs.filter((r) => r.workflowName !== 'Dependabot Updates' && (red(r) || r.conclusion === 'success'));
  const by = new Map();
  for (const r of runs) { if (!by.has(r.workflowName)) by.set(r.workflowName, []); by.get(r.workflowName).push(r); }
  const reds = [];
  for (const [workflow, rs] of by) {
    if (!red(rs[0])) continue;
    let n = 0; while (n < rs.length && red(rs[n])) n++;
    reds.push({ workflow, red: n, since: rs[n - 1].createdAt, sha: rs[0].headSha.slice(0, 8), more: n === rs.length });
  }
  if (reds.length) return { reds };
  // (and an older green says nothing of a newest push nobody judged)
  const unjudged = newest.find((r) => r.conclusion !== 'success');
  if (unjudged) return { unread: `${unjudged.workflowName}'s newest push run was ${unjudged.conclusion}` };
  // the check runs on a push: with none among the runs read, a code scan's green says nothing of it
  return runs.some((r) => r.event === 'push') ? { green: true } : { unread: `none of the last ${read} runs is a push's check that passed` };
}

/* A command beside the pass → { err, stdout, stderr, status }, `timeout` ms at most. The limit is kept here, not by execFile: the pass
   stands still while it reads a repo, and execFile's timer, late, threw away the answer of a child long done and called it exit 0. So at the
   limit the loop turns first: an end that waited is heard, with all it said; a child still running is stopped. The pipes are let go in both
   cases, since a process a child left behind may hold them open. */
export const later = (cmd, args, { timeout, ...opts }) => new Promise((res) => {
  let slow = false;
  const child = execFile(cmd, args, { encoding: 'utf8', ...opts }, (err, stdout, stderr) => {
    clearTimeout(timer);
    // (one stopped has no answer, whatever it ended with: a command that takes the stop and ends at 0 said half of it)
    if (slow) { const why = `no answer in ${timeout / 1000} s`; return res({ err: new Error(why), stdout: '', stderr: why, status: null }); }
    res({ err, stdout: stdout || '', stderr: stderr || '', status: err ? (typeof err.code === 'number' ? err.code : null) : 0 });
  });
  const atLimit = (had) => setImmediate(() => {
    const got = child.stdout.bytesRead + child.stderr.bytesRead, ended = child.exitCode !== null || child.signalCode !== null;
    if (ended && got > had) return atLimit(got);
    if (!ended) { slow = true; child.kill(); }
    child.stdout.destroy(); child.stderr.destroy();
  });
  const timer = setTimeout(atLimit, timeout, -1);
});

if ((process.argv[1] && (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })() === fileURLToPath(import.meta.url)) && process.argv.includes('--queue')) {
  const contract = createRequire(import.meta.url)('../snapshot/projects.cjs');
  const repos = [['toolkit', TOOLKIT], ...contract.repos().filter((r) => fs.existsSync(r.dir)).map((r) => [r.name, r.dir])];
  await answer(queue(repos));
  process.exit(0);
}
if ((process.argv[1] && (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })() === fileURLToPath(import.meta.url)) && process.argv.includes('--judgement')) {
  const args = process.argv.slice(process.argv.indexOf('--judgement') + 1);
  const pi = args.indexOf('--prompt'), prompt = pi >= 0 ? args[pi + 1] : null;
  const names = args.filter((a, i) => !a.startsWith('--') && !(pi >= 0 && i === pi + 1));
  const found = judgement(names, TOOLKIT, prompt);
  // Nothing listed is never "no rules": a misspelt standard or prompt would read as a clean list.
  if (!found.length) { console.error(`no judgement rules for ${names.join(', ') || '(no standard named)'}${prompt ? ` whose *Reviewed:* names ${prompt}` : ''}; check the names`); process.exit(1); }
  for (const [n] of found) {
    const file = path.join(TOOLKIT, 'standards', n + '.md');
    const rules = rulesOf(n, fs.readFileSync(file, 'utf8')) || [];
    const shown = new Set(judgement([n], TOOLKIT, prompt)[0][1]);
    console.log(`judgement rules — ${n}:`);
    for (const r of rules) { const p = (r.part.match(/^Part ([A-Z])\b/) || [])[1]; const h = p ? `§${p} ${r.handle}` : r.handle;
      if (shown.has(h)) console.log(`  ${h} · ${(r.title.match(/\*\*(.+?)\*\*/) || [, r.title.replace(/^(?:### )?\S+ [·—] /, '')])[1].replace(/`/g, '')}`); }
  }
  process.exit(0);
}
/* What the plans owe (toolkit-standard §D 28, "Every open item sits in a plan"): in the plans folder, a plan that names
   no owner, and one done but still there; in it and in each session's open plan, a stage not passed with no estimate.
   A report is a fix with its own owner (its route, §D 8): no plan is owed for it. */
export function plansOwed({ dir = plansDir(), state = stateDir(), exits = loggedExits() } = {}) {
  const out = [];
  // a stage done as bin/status reads it, its own plan's exit 0 or a waiver (stageOrder); a Backlog stage owes no estimate yet
  const unestimated = (text, plan) => stageOrder(headText(text), plan, exits, () => null).stages.filter((s) => !s.done && !s.backlog && !(cellOf(s.row, 'Estimate') || '').trim()).map((s) => s.id);
  let names = [];
  try { names = fs.readdirSync(dir).filter((f) => f.endsWith('.md')).sort(); } catch { /* no folder: nothing parked */ }
  for (const f of names) {
    const plan = path.join(dir, f), text = fs.readFileSync(plan, 'utf8');
    const owner = (text.match(/^[ \t*_]*owner[ \t*_]*:[ \t*_]*(\S.*)$/im) || [])[1];
    if (planDone(text)) { out.push(`plans folder: ${f} is done: ${owner ? `${owner.trim()} removes` : 'remove'} it (§D 28)`); continue; }
    if (!owner) out.push(`plans folder: ${f} names no owner: an "Owner: <session>" line under its title (§D 28)`);
    const u = unestimated(text, plan);
    if (u.length) out.push(`plans folder: ${f}${owner ? ` (${owner.trim()})` : ''}: stage(s) ${u.join(', ')} with no estimate: an Estimate column, hours or days once its needs are met (§D 28)`);
  }
  // each session's open plan, as the session start lists them: not done, touched within two weeks (openPlans)
  for (const p of openPlans('none', state)) {
    const u = unestimated(fs.readFileSync(p.path, 'utf8'), p.path);
    if (u.length) out.push(`session plan ${path.basename(p.path).replace(/^toolkit-plan-|\.md$/g, '').slice(0, 8)}: stage(s) ${u.slice(0, 8).join(', ')}${u.length > 8 ? ' …' : ''} with no estimate (§D 28)`);
  }
  return out;
}
/* The pass over every repo, toolkit first: one repo's broken state (a malformed config, a file that cannot be read, a
   tool that throws) is one line about that repo, and the pass goes on to the next, so the session hooks never lose every
   repo's items for one project's file. `contract` is projects.cjs; `out` and `err` the two streams. Returns the open count. */
export async function pass(repos, { brief: BRIEF = false, contract, out = console.log, err = console.error } = {}) {
  let open = 0;
  const sessionFolders = new Set();
  let where = '';
  const say = (l) => { if (!BRIEF) out(l); else if (/^\n?\S/.test(l)) where = l.trim(); };
  const flag = (l) => { open++; out(BRIEF ? `${where.split(' — ')[0]}: ${l}` : `  ! ${l}`); };
  /* The slow reads run beside the sequential ones, started now and awaited where each is said: every project's gate plan
     (a node process each, 10 s at most, so a project's hanging config never holds the hook past its own timeout) and
     main's CI (a network call), which in sequence cost 5 s of the hook's 20. */
  const listed = contract.projects().list, withRepo = new Set(listed.filter((p) => p.repo).map((p) => p.name));
  // an archived project (snapshot-standard 18) is no longer designed or built: its parity run owes nothing, so its facts are
  // not read; its repo's own state (uncommitted, unpushed, a gate its commits fail) is still said
  const archived = new Set(listed.filter(contract.archived).map((p) => p.name));
  const planned = new Map();
  for (const [name, repo] of repos) if (name !== 'toolkit' && withRepo.has(name)) planned.set(name, later('node', [path.join(TOOLKIT, 'tools/project-check/check.mjs'), '--repo', repo, '--plan'], { timeout: 10000 }));
  // each repo's origin, fetched beside the rest when its last fetch is ten minutes old (fetchDue), 5 s at most
  const fetches = new Map();
  for (const [name, repo] of repos) if (git(repo, ['rev-parse', '--abbrev-ref', '@{u}']) && fetchDue(repo)) { markFetch(repo); fetches.set(name, later('git', ['-C', repo, 'fetch', '--quiet', '--no-tags', '--prune', '--no-auto-maintenance'], { timeout: 5000, env: quietEnv(repo) })); }
  const ciRead = repos.some(([n]) => n === 'toolkit') ? later('gh', MAIN_RUNS, { cwd: repos[0][1], timeout: 4000 }) : null;
  for (const [name, repo] of repos) {
    say(`\n${name} — ${repo}`);
    try {
      // this repo's fetch first: the sweep deletes branches, and the two would meet on a ref lock
      const fetched = fetches.has(name) ? await fetches.get(name) : null;
      // worktrees and branches merged, clean and a day old go without asking, once a day; the rest bin/check warns of (leftovers.mjs)
      const due = sweepDue(repo), gone = due ? sweep(repo) : [];
      if (due) mark(repo, sweptAt(repo));
      if (gone.length) out(`${BRIEF ? `${name}: ` : '  '}removed ${gone.length} merged worktree(s) or branch(es): ${gone.join(', ')}`);
      const s = repoState(repo);
      const unfetched = fetchFailed(fetched);
      if (unfetched) flag(unfetched);
      if (s.dirty.length) flag(`${s.dirty.length} uncommitted: ${s.dirty.slice(0, 5).map((l) => l.slice(3)).join(', ')}${s.dirty.length > 5 ? ' …' : ''}`);
      for (const l of upstreamLines(s, { land: name === 'toolkit' })) flag(l);
      // the loose ends this checkout's branch adds (toolkit-standard §D 10; tools/claude-hooks/loose-ends.mjs, the one owner), as
      // bin/check refuses them: said here too, so a session ending sees them before a land does
      if (name === 'toolkit') {
        try { const { checkBranch } = await import('../claude-hooks/loose-ends.mjs'); for (const h of checkBranch(repo, { base: 'origin/main' }).refused) flag(`a loose end this branch adds: ${h.kind} at ${h.where === 'message' ? `commit ${h.commit}'s message` : `${h.file}:${h.line}`}`); }
        catch (e) { flag(`its loose ends could not be read: ${String((e && e.message) || e).split('\n')[0]}`); }
      }
      if (s.facing.length) flag(`${s.facing.length} user-facing file(s) changed since ${s.upstream || 'nothing'}: look at the pages they draw before they ship — ${s.facing.slice(0, 6).join(', ')}${s.facing.length > 6 ? ' …' : ''}`);
      // a skill changed: did it make the agent better or worse? (§D 13; each task costs real tokens, so asked, not run)
      if (name === 'toolkit' && s.changed.some((f) => /^skills\//.test(f))) flag(`skills changed since ${s.upstream}: run tools/skill-evals over each project (about $0.6 a task) and compare with the last line of its results`);
      // a plugin changed: skill-standard §B 3, 5–7 and 9–13 are its conformance checklist's to check
      for (const pl of pluginsChanged(s.changed)) flag(`plugin ${pl} changed: run figma-plugin-creator's conformance checklist on it (skill-standard §B)`);
      for (const l of stillNamed(repo, s.upstream)) flag(l);
      // The judgement rules of what changed, said by handle: read each against the change.
      // What this repo will ship (changed since the upstream), never another session's uncommitted files.
      for (const [n, hs] of judgement(touched(repo, s.changed, repos.slice(1).map(([, r]) => r)))) flag(`judgement rules to read against this change — ${n}: ${hs.join(', ')}`);
      const traced = tracedCases(repo, s.changed);
      for (const t of traced) flag(`a case proven on paper only: ${t}`);
      // a project with no code repo registered (a library only) has no gates to plan
      if (name !== 'toolkit' && planned.has(name)) {
        // a toolkit gate this project cannot run (tools/project-check/check.mjs --plan)
        const plan = await planned.get(name);
        // a plan that did not finish (a bad config, a crash) is a finding, never a quiet "nothing"
        if (!/^toolkit gates:/m.test(plan.stdout || '')) flag(`toolkit gates could not be planned: ${((plan.stderr || plan.stdout || '').trim().split('\n').pop() || `exit ${plan.status}`).slice(0, 160)}`);
        for (const l of (plan.stdout || '').split('\n').filter((x) => (/RED/.test(x) && !/^toolkit gates:/.test(x)) || /check\.without names/.test(x))) flag(`toolkit gate: ${l.replace(/\s{2,}/g, ' — ')}`);
        // a project's unreadable parity files are one line about that project, never the pass's end
        let p = null;
        if (!archived.has(name)) try { p = await parity(repo); } catch (e) { flag(`parity facts not read: ${String(e.message || e).split('\n')[0].slice(0, 200)}`); }
        if (p && p.time) {
          if (p.time.warning) flag(`parity run: ${p.time.warning}`);
          else say(`  parity run ${(p.time.now / 1000).toFixed(1)}s${p.time.kept ? ` against the accepted ${(p.time.kept / 1000).toFixed(1)}s` : p.time.scope && p.time.scope !== 'all' ? ` (scoped to ${p.time.scope}; the full run is what the accepted time holds)` : ' (nothing accepted yet)'}`);
        }
        if (p && p.lessons && !p.lessons.error) {
          if (p.lessons.length) flag(`${p.lessons.length} ruling(s) or deviating comment(s) new since the last accepted run — project fact or toolkit lesson, decided in that change (§D 8): ${p.lessons.slice(0, 4).map((l) => `${l.target}: ${l.key}`).join('; ')}${p.lessons.length > 4 ? ' …' : ''}`);
          else say('  no ruling new since the last accepted run');
        } else if (p && p.lessons && p.lessons.error) say(`  (the parity facts could not be read: ${p.lessons.error.split('\n')[0]})`);
      }
      // older copies of a session name (a /clear keeps the name) and week-old unnamed sessions crowd the picker
      const so = sessionsOwed(repo, {}, sessionFolders);
      for (const l of so.items) flag(l);
      if (so.unread) say(`  (sessions not read: ${so.unread})`);
      if (name === 'toolkit') for (const l of cadence(repo)) flag(l);
      // (a wait for the measuring lock past ten minutes, its holder named: said, not owed, lock.mjs longWaits)
      if (name === 'toolkit') try { for (const l of (await import('../shared/lock.mjs')).longWaits()) out(BRIEF ? `${name}: ${l}` : `  ${l}`); } catch { /* unread: bin/status says it */ }
      // other machines' wip branches on project origins (PS6), as the daily review last read them: said every session
      // while any is listed, with the list's age, never by reading origin here
      if (name === 'toolkit') { const w = seenLine(readSeen(path.join(stateDir(), SEEN))); if (w) flag(w); }
      // the report loop's own measure (§D 8), counted, never a gate; and what the plans owe (§D 28)
      if (name === 'toolkit') {
        try { const m = readMain(repo); say(`  ${countsLine(reportCounts(foldReports(reportEvents(), m.commits), m.commits, Date.now(), m))}`); } catch (e) { say(`  (reports not read: ${e.message})`); }
        try { for (const l of plansOwed()) flag(l); }
        catch (e) { flag(`the plans could not be read: ${String((e && e.message) || e).split('\n')[0].slice(0, 160)}`); }
      }
      // headless Chromes the toolkit left go here too; one a live run has held over 24 hours is said, never silent
      if (name === 'toolkit') {
        const c = chromeOutput({ brief: BRIEF });
        for (const l of c.out) out(l);
        for (const l of c.err) err(l);
        for (const l of c.items) flag(l);
      }
      if (name === 'toolkit') for (const b of reviewBranches(repo)) flag(`review branch ${b.branch} was held, not merged (${b.commits} commit(s); its last message says why): the next owed bin/review run redoes it, unless a person has committed on it, which keeps it theirs; nothing is owed here unless that reason is yours to fix`);
      // main's CI, on the brief pass too (4 s at most): a red seen only in its emails went eight hours unread
      if (name === 'toolkit') {
        const read = await ciRead;
        const c = ciMain(repo, () => { if (read.err) throw Object.assign(new Error(read.err.message), { stderr: read.stderr }); return read.stdout; });
        if (c.unread) say(`  (main's CI not read: ${c.unread})`);
        else for (const r of c.reds || []) flag(`main's CI is red: ${r.workflow} failed on ${r.red}${r.more ? '+' : ''} push(es) in a row since ${r.since.slice(0, 16).replace('T', ' ')} UTC, last on ${r.sha}: read the failing step (gh run view --log-failed) and fix it before the next land`);
      }
      // not on the Stop hook's brief pass, which has 20 s and runs every turn: a network call there can cost 5 of them
      if (name === 'toolkit' && !BRIEF) {
        for (const x of alertsSaid(repo)) (x.flag ? flag : say)(x.text);
      }
      if (!s.dirty.length && !unfetched && !upstreamLines(s).length && !s.facing.length && !traced.length) say('  clean, shipped');
    } catch (e) { flag(`the closing pass could not read this repo: ${String(e.message || e).split('\n')[0].slice(0, 200)}; the other repos are still listed`); }
  }
  return open;
}

if ((process.argv[1] && (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })() === fileURLToPath(import.meta.url))) {
  const contract = createRequire(import.meta.url)('../snapshot/projects.cjs');
  const repos = [['toolkit', TOOLKIT]];
  for (const r of contract.repos()) if (fs.existsSync(r.dir)) repos.push([r.name, r.dir]);
  const BRIEF = process.argv.includes('--brief');
  const open = await pass(repos, { brief: BRIEF, contract });
  if (BRIEF) { if (!open) console.log('nothing the script can see is open'); process.exit(0); }
  console.log(`\nwhat no script answers (toolkit-standard §D 0):\n${questions().map((q, i) => `  ${i + 1}. ${q}`).join('\n')}`);
  console.log(`\n${open ? `${open} item(s) to close or name before saying done` : 'nothing the script can see is open'}`);
  process.exit(0);
}
