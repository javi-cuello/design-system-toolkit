#!/usr/bin/env node
/*
 * tools/project-check/upgrade-notices.mjs — the toolkit tells a project when its newest green tag would turn the
 * project red (project separation PS4; the person's decisions of 2026-12-11, 2 and 4).
 *
 *   node tools/project-check/upgrade-notices.mjs [--dry-run]
 *
 * bin/land tags each tip it checked whole `green/<UTC time>` on origin (land.mjs, green-tags.cjs pushGreen). This run takes the
 * newest such tag and judges each project's copy at it: the project's own gate (project-check/check.mjs --no-browser)
 * run from the toolkit at that commit (pin.mjs pinnedCopy), over a copy whose contracts that commit's derive re-made,
 * its own pin set to it in the copy alone (what a pin bump would give the project). The copies:
 *   - a project with a reference copy (projects.cjs judgedHomes): the copies frozen as a land freezes them
 *     (trial.cjs freeze <commit>, released when done: each at its repo's newest project-green tag where it has one);
 *   - a project without one but with a stored component: its origin's newest `project-green/<UTC time>` tag on its default
 *     branch (its own push hooks write it once a green push of that branch reached origin, PS5), read from origin as a freeze reads it (green-tags.cjs onOrigin),
 *     cloned into a temp folder and re-derived there (check-specs.cjs
 *     --rederive-at); a project with neither, or whose routing names a repo outside its own (a copy of one repo cannot
 *     stand in for it), is said and not judged.
 * A copy red at the tag and green at the project's own pin (or not pinned) gets one upgrade notice in bin/report's store
 * (reports.mjs), filed under the project and ruled back to it at once, so its session start lists it and only its
 * confirm closes it (reports.mjs NOTICES): one open notice per project, naming each generated sheet the tag would change
 * and the settings new since the project's pin that may keep it, a later tag still red added to it, a tag that
 * turns it green again said on it, a tag already on it never said twice. Red at its own pin too: the project's own red,
 * said, no notice. A pinned project whose pin is more than PIN_WEEKS behind the newest tag is nagged the same way, once
 * per pin. A project pinned at the tag and red there is its own red. A notice or nag the project confirmed is never filed
 * again for the same tag or pin. A copy is judged with TOOLKIT_JUDGED_COPY set, so its gate leaves out the push hook and
 * the gates that count a branch's commits (a live checkout's facts no copy holds), and where the toolkit judging is too
 * old to know that, those reds are left out here (OWED); a gate exiting other than 0 or 1 judged nothing, said. Each project's reading of
 * the store and its filing run under a lock in the state folder (two runs at once file once), and each notice is one
 * append (reports.mjs open's triage). After a run, the pinned copies in ~/.toolkit/pins that neither the tag nor any
 * project pins are pruned (pin.mjs prunePins). Never a gate, never read by a land; it writes nothing in any project, only
 * its own temp copies, removed when done, the pins folder and the store. --dry-run judges and says what it would file,
 * filing and pruning nothing. Exit 2 where the toolkit's origin cannot be asked for its tags. Run daily before the review
 * where the review is on (tools/service/supervisor.mjs). Tested by test-upgrade-notices.mjs.
 *
 * Limits: --no-browser (a copy has no built pages or server to load). A setting is named because it is new, not because it was tried: which one keeps a sheet is
 * the project's to see.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { greens, resolvePin, pinnedCopy, prunePins } from './pin.mjs';
import { events, fold, open, triage, readMain, fileOf, NOTICES } from '../claude-hooks/reports.mjs';
import { stateDir } from '../claude-hooks/state-dir.mjs';
import { locked } from '../shared/worktree.mjs';
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url);
const { PROJECT_GREEN, timeOf, onOrigin } = req('../shared/green-tags.cjs');
const { quietGit, fetchTimeoutMs } = req('../shared/quiet-git.cjs');
const { pinOf, writePin } = req('../shared/toolkit-pin.cjs');
const contract = req('../snapshot/projects.cjs');
const { metaOf } = req('../shared/trial.cjs');

const TOOLKIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
/* Four weeks: the notices already follow every red tag, so the nag is for a pin left still; twice the fortnight a report
   may stay open before it is called stale (reports.mjs STALE), as a pin is held on purpose and a report is not. */
export const PIN_WEEKS = 4;
const WEEK = 7 * 24 * 3600 * 1000;
// (a project's whole gate, as its pre-push runs it, and a freeze with its re-derive: each stopped past this)
const LIMIT = 60 * 60 * 1000;
const DRY = process.argv.includes('--dry-run');
const tmpRoot = () => process.env.TOOLKIT_UPGRADE_TMP || os.tmpdir();
const tryGit = (dir, ...a) => { try { return execFileSync('git', ['-C', dir, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim(); } catch { return null; } };
// (every transfer from a remote, the toolkit's fetch and a project's clone and its partial checkout: never a prompt, an
// origin that asks for credentials a failure said, never a daily run left waiting; bounded, its process group killed
// past the bound, quiet-git.cjs fetchTimeoutMs)
const fetched = (dir, ...a) => quietGit(dir, a, { ms: fetchTimeoutMs() });
// (a pin as a commit here, or null: one origin could not be fetched for is judged as none)
const resolved = (pin) => { try { return resolvePin(pin); } catch { return null; } };
const tool = (rel) => path.join(TOOLKIT, 'tools', ...rel.split('/'));
const node = (args, env = {}) => spawnSync(process.execPath, args, { encoding: 'utf8', env: { ...process.env, ...env }, timeout: LIMIT, killSignal: 'SIGKILL', maxBuffer: 1 << 26 });
const lastLine = (r) => String(r.stderr || r.stdout || '').trim().split('\n').pop() || `exit ${r.status}`;
const say = (l) => console.log(l);
const short = (sha) => sha.slice(0, 10);

/* projects.cjs's list (homes or stores), of a root given or the projects root, or --judged: [{ name, at }]. */
function listed(cmd, { root = null, judged = false } = {}) {
  const r = node([tool('snapshot/projects.cjs'), cmd, ...(judged ? ['--judged'] : [])], root ? { TOOLKIT_PROJECTS_ROOT: root } : {});
  if (r.status !== 0) throw new Error(`projects.cjs ${cmd} did not read (${lastLine(r)})`);
  return r.stdout.split('\n').filter(Boolean).map((l) => { const i = l.indexOf('\t'); return { name: l.slice(0, i), at: l.slice(i + 1) }; });
}
// (the project folder a home lies in, the one above its figma-design-system folder (projects.cjs HOME), whose name is
// the project's label as bin/report reads it (reports.mjs labelOf))
const repoOf = (home) => { const parts = home.split(path.sep), i = parts.lastIndexOf('figma-design-system'); return i > 0 ? parts.slice(0, i).join(path.sep) : path.dirname(home); };

/* The reference copies at `sha`, frozen as a land freezes them: Map(label → { repo, root, roots, at }), the run's roots
   kept to release. `at` is when the project's own commit was made or tagged green: the frozen root is one new repo, so
   its HEAD tells the freeze's day, and only its account (trial.cjs metaOf) the project's. */
const made = [];
function frozenAt(sha, refs) {
  const r = node([tool('shared/trial.cjs'), 'freeze', sha], { TOOLKIT_FREEZE_OWNER: String(process.pid) });
  const root = (r.stdout || '').trim();
  if (r.status !== 0 || !path.isAbsolute(root)) return { why: `the reference copies were not frozen at ${short(sha)} (${lastLine(r)})` };
  const out = new Map();
  // (the round-trip roots a land's steps read beside it: the public ones alone, never the live registered copies)
  const roots = `${root}.roots`;
  const taken = new Map(((metaOf(root) || {}).commits || []).map((c) => [c.label, c.tag ? timeOf(c.tag) : c.time]));
  for (const h of listed('homes', { root })) if (refs.has(h.name)) { const repo = repoOf(h.at); out.set(path.basename(repo), { repo, root, roots, at: taken.get(h.name) }); }
  return { copies: out };
}

/* A project's copy from its origin's newest project-green tag, at `sha`'s derive: { repo, root, roots, at } or { why }. */
const ROUTING = /```json snapshot-routing\s*\n([\s\S]*?)\n```/;
function greenCopy(p, sha) {
  const url = tryGit(p.repo, 'remote', 'get-url', 'origin');
  if (!url) return { why: 'no origin to take a project-green copy from: not judged' };
  const root = fs.mkdtempSync(path.join(tmpRoot(), 'upgrade-')), repo = path.join(root, path.basename(p.repo)), roots = path.join(root, '.roots');
  made.push(root);
  fs.writeFileSync(roots, '');
  // (the newest project-green tag whose commit origin's default branch holds, read from origin as a freeze reads it,
  // nothing written into the project (green-tags.cjs onOrigin): a tag on a commit that branch never reached, a refused
  // push's, or a hand-pushed name, is never taken; an origin not read judges nothing)
  const g = onOrigin(p.repo, PROJECT_GREEN, { scratch: () => fs.mkdtempSync(path.join(root, '.origin-')) });
  if (g && g.unread) return { why: `its origin could not be read for its project-green tags (${g.unread}): not judged` };
  if (!g) return { why: 'no reference copy and no project-green tag on its origin\'s default branch (its push hooks write one, PS5): not judged' };
  const tag = g.tag;
  // (its commits alone, trees and files fetched for the one checked out)
  const cl = fetched(root, 'clone', '-q', '--no-checkout', '--filter=tree:0', url, repo);
  if (cl.status !== 0) return { why: `its origin could not be cloned (${cl.over ? cl.why : 'git failed'}): not judged` };
  // (a partial clone's checkout fetches the files it lacks: a transfer, bounded)
  if (fetched(repo, 'checkout', '-q', '--detach', g.sha).status !== 0) return { why: `${tag} could not be checked out from its origin: not judged` };
  // (its routing pointed at the copy; a repo routed outside its own is a part the copy does not hold)
  for (const home of p.homes) {
    const doc = path.join(repo, path.relative(p.repo, home), contract.CONTEXT);
    let md; try { md = fs.readFileSync(doc, 'utf8'); } catch { continue; }
    const m = ROUTING.exec(md), outside = [];
    let routing = null; try { routing = m && JSON.parse(m[1]); } catch { return { why: 'its snapshot-routing block is not valid JSON: not judged' }; }
    if (routing) JSON.stringify(routing, (k, v) => { if (k === 'repo' && typeof v === 'string') { const at = v.replace(/^~(?=$|\/)/, os.homedir()); if (path.isAbsolute(at) && path.relative(p.repo, at).startsWith('..')) outside.push(v); } return v; });
    if (outside.length) return { why: `its routing names a repo outside its own (${outside.join(', ')}): a copy of one repo cannot stand in for it, not judged` };
    fs.writeFileSync(doc, md.split(p.repo).join(repo));
  }
  const stores = p.stores.map((s) => path.join(repo, path.relative(p.repo, s))).filter((s) => fs.existsSync(s));
  if (stores.length) {
    const d = node([tool('snapshot/check-specs.cjs'), '--rederive-at', sha, ...stores], { TOOLKIT_PROJECTS_ROOT: root, TOOLKIT_ROUND_TRIP_ROOTS: roots });
    let out = null; try { out = JSON.parse(d.stdout); } catch { /* said below */ }
    if (d.status !== 0 || !out || out.why) return { why: `its contracts were not re-derived at ${short(sha)} (${(out && out.why) || lastLine(d)}): not judged` };
  }
  return { repo, root, roots, at: timeOf(tag) };
}

/* One project's copy at `sha`, built once, alone save a reference copy: { repo, root } | { why }. A reference copy is the one freeze at
   `sha` (it freezes every reference copy: trial.cjs freeze takes no label); any other project, its own project-green
   copy, so a project judged at its pin builds no other project's copy there. */
const frozenBy = new Map(), greenBy = new Map();
function copyAt(sha, label, plan) {
  if (plan.refLabels.includes(label)) {
    if (!frozenBy.has(sha)) frozenBy.set(sha, frozenAt(sha, plan.refs));
    const f = frozenBy.get(sha);
    return f.copies ? f.copies.get(label) || { why: 'its reference copy was not frozen: not judged' } : { why: f.why };
  }
  const p = plan.others.find((o) => o.label === label);
  if (p.why) return { why: p.why };
  const key = `${sha} ${label}`;
  if (!greenBy.has(key)) greenBy.set(key, greenCopy(p, sha));
  return greenBy.get(key);
}

/* The gates a copy cannot answer, in the words an older toolkit's gate says them red (one that does not know a judged
   copy, or holds its commit gates: before 2026-12-24): no upstream to count commits from, no hook. A run red on these
   alone judged nothing of the project's red, so a project pinned there still gets its notice. Kept while any project may
   pin such a commit: a published tag's gate is never rewritten. */
export const OWED = /RED — not run: no upstream branch to count commits from|^a push runs this check +RED/;
/* The project's gate over a copy, run by the toolkit at `sha`: { red, lines } or { why }. */
async function judge(c, sha) {
  let dir; try { dir = await pinnedCopy(sha); } catch (e) { return { why: `the toolkit at ${short(sha)} could not be made: ${e.message.split('\n')[0]}` }; }
  // (the copy's own pin set to the commit judged, in the copy alone: its gate then runs here, as after a bump)
  const cfg = path.join(c.repo, 'snapshot.config.json');
  if (pinOf(c.repo)) writePin(cfg, sha);
  // (TOOLKIT_JUDGED_COPY: no push runs from a copy, so its hook and commit gates are not applicable there, check.mjs)
  const r = node([path.join(dir, 'tools', 'project-check', 'check.mjs'), '--repo', c.repo, '--no-browser'], { TOOLKIT_PROJECTS_ROOT: c.root, TOOLKIT_ROUND_TRIP_ROOTS: c.roots, TOOLKIT_JUDGED_COPY: '1' });
  if (r.status === null) return { why: `its gate at ${short(sha)} was stopped (${r.error ? r.error.code : r.signal}): not judged` };
  // (1 is a gate red; any other exit, a hand-off refused or a crash, judged nothing)
  if (r.status !== 0 && r.status !== 1) return { why: `its gate at ${short(sha)} exited ${r.status} (${lastLine(r)}): not judged` };
  const TOTAL = /^toolkit gates: (\d+) RED$/m;
  const out = String(r.stdout || ''), said = out.split('\n').filter((l) => /\bRED\b|\bFAIL|✗/.test(l) && !TOTAL.test(l)), owed = said.filter((l) => OWED.test(l)).length;
  const red = r.status !== 0 && !(owed && Number((TOTAL.exec(out) || [])[1]) === owed);
  const lines = said.filter((l) => !OWED.test(l)).slice(0, 5);
  return { red, lines: lines.length ? lines : [lastLine(r)], sheets: sheetsIn(out) };
}

/* What a red tag would do to the sheets a project generates, and the settings that may keep them: those the toolkit knew
   at `sha` and not at the project's pin or, unpinned, when the commit judged was made or tagged green. '' where no sheet moves.
   A guess the toolkit stopped is kept by stating it, and the project is told so before its sheets move (report 6cd9d4df). */
const NAMED = 5;
/* The generated sheets a gate's output says to-code would write otherwise or remove, each once. The words are to-code.mjs's
   --check, their owner, and the test reads them off a real run of it; a sheet it says is hand-written it never touches. */
export const sheetsIn = (out) => [...new Set([...out.matchAll(/([^\s;]+\.css) (?:differs from what the contract generates|was generated and its component is|has no contract)/g)].map((m) => m[1]))];
const settingsAt = (at) => {
  const leaves = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (k.startsWith('_') ? [] : v && typeof v === 'object' ? leaves(v, `${p}${k}.`) : [p + k]));
  // (derived: what the toolkit works out from the others, no project states one)
  try { const { derived, ...stated } = JSON.parse(tryGit(TOOLKIT, 'show', `${at}:standards/audit-settings.json`))['audit-keys']; return leaves(stated); } catch { return null; }
};
function moved(c, sha, pin, sheets) {
  if (!sheets.length) return '';
  const made = !pin && c.at ? new Date(c.at).toISOString() : '';
  const from = pin ? resolved(pin) : made && tryGit(TOOLKIT, 'rev-list', '-1', '--first-parent', `--before=${made}`, sha);
  const was = from && settingsAt(from), now = settingsAt(sha), fresh = was && now && now.filter((k) => !was.includes(k));
  const some = `${sheets.slice(0, NAMED).join(', ')}${sheets.length > NAMED ? ` and ${sheets.length - NAMED} more` : ''}`;
  const since = pin ? `its pin ${short(pin)}` : `${made.slice(0, 10)}, the day the commit judged was made or tagged green`;
  return `${sheets.length} generated sheet${sheets.length > 1 ? 's' : ''} would change or go (${some}), and ${!fresh ? 'which settings are new could not be read'
    : fresh.length ? `the settings new since ${since} that may keep them: ${fresh.join(', ')}` : `no setting is new since ${since}`}`;
}

/* What the run knows of the projects: { refs, refLabels, others: [{ label, repo, homes, stores } | { label, why }], live,
   repos }, `repos` every project's checkout, an archived one's included: the pins a prune keeps. */
function planOf() {
  // (an archived project's reference copy is judged by no gate either: snapshot-standard 18)
  const refHomes = listed('homes', { judged: true }).filter((h) => !contract.archivedHome(h.at));
  const refs = new Set(refHomes.map((h) => h.name));
  const refLabels = [...new Set(refHomes.map((h) => path.basename(repoOf(h.at))))];
  const live = new Map(), archived = new Set();
  const stores = new Map(listed('stores').map((s) => [s.name, s.at]));
  for (const h of listed('homes')) {
    const repo = tryGit(h.at, 'rev-parse', '--show-toplevel');
    if (!repo) continue;
    // an archived project (snapshot-standard 18) is no longer designed or built: no toolkit tag owes it a notice, nor its pin a nag
    if (contract.archivedHome(h.at)) { archived.add(repo); continue; }
    const label = path.basename(repo), p = live.get(label) || { label, repo, homes: [], stores: [], names: [] };
    p.homes.push(h.at); p.names.push(h.name);
    const s = stores.get(h.name);
    if (s && path.isAbsolute(s) && fs.existsSync(s) && fs.readdirSync(s).length) p.stores.push(s);
    live.set(label, p);
  }
  const others = [...live.values()].filter((p) => !p.names.some((n) => refs.has(n)) && !refLabels.includes(p.label))
    .map((p) => (p.stores.length ? p : { label: p.label, why: 'no reference copy and no stored component: not judged' }));
  for (const label of new Set([...archived].map((r) => path.basename(r)))) if (!live.has(label) && !refLabels.includes(label)) others.push({ label, why: 'archived (its context document\'s phase): not judged, its pin not nagged' });
  return { refs, refLabels, others, live: [...live.values()], repos: [...new Set([...[...live.values()].map((p) => p.repo), ...archived])] };
}

/* The notices of one kind ('upgrade notice' or 'pin nag') filed under a project, from the store: { open, all }, `open`
   the one not yet confirmed, `all` every one, confirmed included, so what a project confirmed is never said again. */
const noticesOf = (label, kind) => {
  const all = [...fold(events(), []).values()].filter((r) => r.reporters.includes(label) && fileOf(r.where) === NOTICES && String(r.triage?.note || '').startsWith(kind));
  return { open: all.find((r) => !r.done), all };
};
/* Each project's reading of the store and what it files, one run at a time (two runs read before either wrote, and filed
   twice): under a lock in the state folder. */
const LOCK_WAIT = 10 * 60 * 1000;
const filing = (fn) => (DRY ? fn() : locked(path.join(stateDir(), 'upgrade-notices.lock'), fn, LOCK_WAIT));
let main = null;
function file(label, dir, note, raw) {
  if (DRY) return say(`${label}: would file: ${note}`);
  main ||= readMain(TOOLKIT);
  // (its ruling in the open event itself: two appends left it, between them or if the run died, an open report routed
  // to a toolkit session)
  const r = open({ where: NOTICES, ...raw }, { project: label, dir, head: tryGit(TOOLKIT, 'rev-parse', '--short', 'HEAD'), isNew: true, main, triage: { class: 'ruling', note } });
  say(`${label}: filed ${r.id}: ${note}`);
}
function add(label, r, more) {
  if (DRY) return say(`${label}: would add to ${r.id}: ${more}`);
  triage(r.id, 'ruling', `${r.triage.note}; ${more}`);
  say(`${label}: added to ${r.id}: ${more}`);
}

/* One project's verdict at the tag, put on its notice. */
function notice(label, dir, tag, sha, v) {
  const { open: r, all } = noticesOf(label, 'upgrade notice'), note = String(r?.triage?.note || '');
  const said = all.find((n) => String(n.triage.note).includes(tag));
  if (said) return say(`${label}: ${v.red ? 'red' : 'green'} at ${tag}, already on ${said.id}${said.done ? ' (confirmed)' : ''}`);
  const greenAgain = /green again at [^;]*$/.test(note);
  if (!v.red) return r && !greenAgain ? add(label, r, `green again at ${tag}: bump the pin to it (tools/project-check/pin.mjs), then bin/report confirm closes this`) : say(`${label}: green at ${tag}`);
  // (what the notice said last of the sheets is not said again, save after a green between: they move anew)
  const last = note.split('; ').filter((x) => /generated sheets? would change/.test(x)).pop() || '';
  const now = v.moved || (last && 'no generated sheet would change now'), more = now && (greenAgain || !last.endsWith(now)) ? `: ${now}` : '';
  if (r) return add(label, r, `${greenAgain ? 'red again' : 'still red'} at ${tag} (${short(sha)})${more}`);
  file(label, dir, `upgrade notice: red at ${tag} (${short(sha)}), ${v.pin ? `green at its pin ${short(v.pin)}` : 'not pinned, so judged against no pin'}${more}`, {
    repro: `node tools/project-check/pin.mjs <project> ${sha} in the toolkit's checkout, then the project's own check`,
    expected: `the project's gates green at ${tag}`,
    actual: `red at ${tag}: ${v.lines.join(' | ')}`,
    fix: 'fix the project for the change (where a sheet moves, state the setting that keeps it or take the new sheet), or report the toolkit gap (bin/report open); bump the pin once it is green',
  });
}

/* A pinned project more than PIN_WEEKS behind the newest green tag, nagged once per pin. */
function nag(p, all) {
  const of = pinOf(p.repo);
  const { open: r, all: nags } = noticesOf(p.label, 'pin nag'), last = String(r?.triage?.note || '').split('; ').pop();
  // (a pin with no age, set but not a full commit or no commit here, is not nagged; an open nag says so once, never left
  // naming the pin it was filed for: S28's review)
  const unaged = (why) => (r && !String(r.triage?.note || '').endsWith(`${why}: not nagged`) ? add(p.label, r, `${why}: not nagged`) : say(`${p.label}: ${why}: not nagged`));
  if (of && of.why) return unaged(of.why);
  const pin = of && of.sha;
  if (!pin) return;
  const newest = all[0], at = all.filter((t) => t.sha === pin).map((t) => timeOf(t.tag)).sort().pop()
    ?? Number(tryGit(TOOLKIT, 'show', '-s', '--format=%ct', pin) || NaN) * 1000;
  // (a pin no commit here names has no age: a nag would read it as caught up)
  if (Number.isNaN(at)) return unaged(`its pin ${short(pin)} is no commit here`);
  const weeks = (timeOf(newest.tag) - at) / WEEK;
  const behind = weeks > PIN_WEEKS, where = `pinned at ${short(pin)}, ${Math.floor(weeks)} weeks behind the newest green tag ${newest.tag}`;
  if (r) {
    // (said already: its last note names this pin and says what is true now, behind or caught up; a pin said caught up
    // that later falls behind is said again)
    if (last.includes(short(pin)) && last.startsWith('caught up') === !behind) return;
    return add(p.label, r, behind ? `now ${where}` : `caught up: pinned at ${short(pin)}, within ${PIN_WEEKS} weeks of ${newest.tag}: bin/report confirm closes this`);
  }
  // (once per pin: a nag the project confirmed is not filed again while its pin stays)
  if (!behind || nags.some((n) => { const l = String(n.triage.note).split('; ').pop(); return l.includes(short(pin)) && !l.startsWith('caught up'); })) return;
  file(p.label, p.repo, `pin nag: ${where}`, {
    repro: 'node tools/project-check/pin.mjs <project> main in the toolkit\'s checkout',
    expected: `a pin within ${PIN_WEEKS} weeks of the newest green tag`,
    actual: where,
    fix: 'bump the pin (tools/project-check/pin.mjs <project> main) in the project\'s own commit',
  });
}

const run = (() => { try { return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url)); } catch { return false; /* no script path: imported */ } })();
if (run) {
  fetched(TOOLKIT, 'fetch', '-q', 'origin');
  const all = greens();
  if (!all) { console.error('the toolkit\'s origin could not be asked for its green tags: try again when it answers'); process.exit(2); }
  if (!all.length) { say('no land has tagged a tip green yet: nothing to judge'); process.exit(0); }
  const newest = all[0];
  let sha; try { sha = resolvePin(newest.sha); } catch (e) { console.error(e.message); process.exit(2); }
  if (!sha) { console.error(`${newest.tag} names ${short(newest.sha)}, which this toolkit cannot fetch`); process.exit(2); }
  let code = 0;
  const keep = [sha];
  try {
    const plan = planOf();
    for (const label of [...plan.refLabels, ...plan.others.map((p) => p.label)]) {
      const c = copyAt(sha, label, plan);
      if (c.why) { say(`${label}: ${c.why}`); continue; }
      // (the copy's own pin, as the project committed it: read before a judge sets it)
      const of = pinOf(c.repo);
      if (of && of.why) { say(`${label}: ${of.why}: not judged`); continue; }
      const pin = of && of.sha, v = await judge(c, sha);
      if (pin) keep.push(resolved(pin));
      if (v.why) { say(`${label}: ${v.why}`); continue; }
      if (v.red && pin && resolved(pin) === sha) { say(`${label}: red at ${newest.tag}, the toolkit it pins: the project's own red, no notice`); continue; }
      if (v.red && pin) {
        const base = resolved(pin), b = base && copyAt(base, label, plan), bv = b && !b.why ? await judge(b, base) : { why: b ? b.why : `its pin ${short(pin)} is no commit here` };
        if (bv.why) { say(`${label}: red at ${newest.tag}; at its pin, ${bv.why}`); continue; }
        if (bv.red) { say(`${label}: red at ${newest.tag} and at its own pin ${short(pin)}: the project's own red, no notice`); continue; }
      }
      filing(() => notice(label, c.repo, newest.tag, sha, { ...v, pin, moved: v.red ? moved(c, sha, pin, v.sheets) : '' }));
    }
    for (const p of plan.live) filing(() => nag(p, all));
    // (the pinned copies kept: this tag's and each project's pin, live or in the copy judged, an archived project's
    // included: the gates on its commits still run at its pin (snapshot-standard 18); the rest made again if needed)
    keep.push(...plan.repos.map((r) => { const s = (pinOf(r) || {}).sha; return s && resolved(s); }));
    if (DRY) say('pinned copies: none pruned (--dry-run)');
    else for (const g of prunePins(keep)) say(`pinned copy ${short(g)} pruned: neither the newest tag nor any project pins it`);
  } catch (e) { console.error(`upgrade notices: ${e.message.split('\n')[0]}`); code = 2; }
  finally {
    spawnSync(process.execPath, [tool('shared/trial.cjs'), 'release', String(process.pid)], { stdio: 'ignore' });
    for (const d of made) fs.rmSync(d, { recursive: true, force: true });
  }
  process.exit(code);
}
