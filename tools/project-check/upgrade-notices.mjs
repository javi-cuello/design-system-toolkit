#!/usr/bin/env node
/*
 * tools/project-check/upgrade-notices.mjs — the toolkit tells a project when its newest green tag would turn the
 * project red (project separation PS4; the person's decisions of 2026-12-11, 2 and 4).
 *
 *   node tools/project-check/upgrade-notices.mjs [--dry-run]
 *
 * bin/land tags each tip it checked whole `green/<UTC time>` on origin (land.mjs, pin.mjs greenTag). This run takes the
 * newest such tag and judges each project's copy at it: the project's own gate (project-check/check.mjs --no-browser)
 * run from the toolkit at that commit (pin.mjs pinnedCopy), over a copy whose contracts that commit's derive re-made,
 * its own pin set to it in the copy alone (what a pin bump would give the project). The copies:
 *   - a project with a reference copy (projects.cjs judgedHomes): the copies frozen as a land freezes them
 *     (trial.cjs freeze <commit>, released when done);
 *   - a project without one but with a stored component: its origin's newest `project-green/<date>` tag (its own
 *     pre-push gate writes it on a green push, PS5), cloned into a temp folder and re-derived there (check-specs.cjs
 *     --rederive-at); a project with neither, or whose routing names a repo outside its own (a copy of one repo cannot
 *     stand in for it), is said and not judged.
 * A copy red at the tag and green at the project's own pin (or not pinned) gets one upgrade notice in bin/report's store
 * (reports.mjs), filed under the project and ruled back to it at once, so its session start lists it and only its
 * confirm closes it (reports.mjs NOTICES): one open notice per project, a later tag still red added to it, a tag that
 * turns it green again said on it, a tag already on it never said twice. Red at its own pin too: the project's own red,
 * said, no notice. A pinned project whose pin is more than PIN_WEEKS behind the newest tag is nagged the same way, once
 * per pin. Never a gate, never read by a land; it writes nothing in any project, only its own temp copies, removed when
 * done, and the store. --dry-run judges and says what it would file, filing nothing. Exit 2 where the toolkit's
 * origin cannot be asked for its tags. Tested by test-upgrade-notices.mjs.
 *
 * Limits: --no-browser (a copy has no built pages or server to load); a pinned copy is made for each tag judged and kept
 * in ~/.toolkit/pins (pin.mjs), which nothing prunes yet.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { greens, resolvePin, pinnedCopy, pinOf } from './pin.mjs';
import { events, fold, open, triage, readMain, fileOf, NOTICES } from '../claude-hooks/reports.mjs';

const TOOLKIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
/* Four weeks: the notices already follow every red tag, so the nag is for a pin left still; twice the fortnight a report
   may stay open before it is called stale (reports.mjs STALE), as a pin is held on purpose and a report is not. */
export const PIN_WEEKS = 4;
const WEEK = 7 * 24 * 3600 * 1000;
// (a project's whole gate, as its pre-push runs it, and a freeze with its re-derive: each stopped past this)
const LIMIT = 60 * 60 * 1000;
const DRY = process.argv.includes('--dry-run');
const tmpRoot = () => process.env.TOOLKIT_UPGRADE_TMP || os.tmpdir();
// (never a prompt: an origin that asks for credentials is a failure said, never a daily run left waiting)
const tryGit = (dir, ...a) => { try { return execFileSync('git', ['-C', dir, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_SSH_COMMAND: process.env.GIT_SSH_COMMAND || 'ssh -o BatchMode=yes' } }).trim(); } catch { return null; } };
const tool = (rel) => path.join(TOOLKIT, 'tools', ...rel.split('/'));
const node = (args, env = {}) => spawnSync(process.execPath, args, { encoding: 'utf8', env: { ...process.env, ...env }, timeout: LIMIT, killSignal: 'SIGKILL', maxBuffer: 1 << 26 });
const lastLine = (r) => String(r.stderr || r.stdout || '').trim().split('\n').pop() || `exit ${r.status}`;
const say = (l) => console.log(l);
const short = (sha) => sha.slice(0, 10);
const timeOf = (tag) => { const m = /(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/.exec(tag); return m ? Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]) : null; };

/* projects.cjs's list (homes or stores), of a root given or the projects root, or --judged: [{ name, at }]. */
function listed(cmd, { root = null, judged = false } = {}) {
  const r = node([tool('snapshot/projects.cjs'), cmd, ...(judged ? ['--judged'] : [])], root ? { TOOLKIT_PROJECTS_ROOT: root } : {});
  if (r.status !== 0) throw new Error(`projects.cjs ${cmd} did not read (${lastLine(r)})`);
  return r.stdout.split('\n').filter(Boolean).map((l) => { const i = l.indexOf('\t'); return { name: l.slice(0, i), at: l.slice(i + 1) }; });
}
// (the project folder a home lies in, the one above its figma-design-system folder (projects.cjs HOME), whose name is
// the project's label as bin/report reads it (reports.mjs labelOf))
const repoOf = (home) => { const parts = home.split(path.sep), i = parts.lastIndexOf('figma-design-system'); return i > 0 ? parts.slice(0, i).join(path.sep) : path.dirname(home); };

/* The reference copies at `sha`, frozen as a land freezes them: Map(label → { repo, root }), the run's roots kept to
   release. */
const made = [];
function frozenAt(sha, refs) {
  const r = node([tool('shared/trial.cjs'), 'freeze', sha], { TOOLKIT_FREEZE_OWNER: String(process.pid) });
  const root = (r.stdout || '').trim();
  if (r.status !== 0 || !path.isAbsolute(root)) return { why: `the reference copies were not frozen at ${short(sha)} (${lastLine(r)})` };
  const out = new Map();
  // (the round-trip roots a land's steps read beside it: the public ones alone, never the live registered copies)
  const roots = `${root}.roots`;
  for (const h of listed('homes', { root })) if (refs.has(h.name)) { const repo = repoOf(h.at); out.set(path.basename(repo), { repo, root, roots }); }
  return { copies: out };
}

/* A project's copy from its origin's newest project-green tag, at `sha`'s derive: { repo, root } or { why }. */
const ROUTING = /```json snapshot-routing\s*\n([\s\S]*?)\n```/;
function greenCopy(p, sha) {
  const url = tryGit(p.repo, 'remote', 'get-url', 'origin');
  if (!url) return { why: 'no origin to take a project-green copy from: not judged' };
  const tags = tryGit(p.repo, 'ls-remote', '--tags', '--refs', 'origin', 'refs/tags/project-green/*');
  if (tags === null) return { why: 'its origin could not be asked for its project-green tags: not judged' };
  const tag = tags.split('\n').filter(Boolean).map((l) => l.split('\t')[1].slice('refs/tags/'.length)).sort().pop();
  if (!tag) return { why: 'no reference copy and no project-green tag on its origin (its pre-push gate writes one, PS5): not judged' };
  const root = fs.mkdtempSync(path.join(tmpRoot(), 'upgrade-')), repo = path.join(root, path.basename(p.repo)), roots = path.join(root, '.roots');
  made.push(root);
  fs.writeFileSync(roots, '');
  if (tryGit(root, 'clone', '-q', '--depth', '1', '--branch', tag, url, repo) === null) return { why: `${tag} could not be cloned from its origin: not judged` };
  // (its routing pointed at the copy; a repo routed outside its own is a part the copy does not hold)
  for (const home of p.homes) {
    const doc = path.join(repo, path.relative(p.repo, home), 'context.md');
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
  return { repo, root, roots, tag };
}

/* The projects and their copies at `sha`, each sha's taken once: Map(label → { repo, root } | { why }). */
const copiesBy = new Map();
function copiesAt(sha, plan) {
  if (copiesBy.has(sha)) return copiesBy.get(sha);
  const out = new Map();
  if (plan.refs.size) {
    const f = frozenAt(sha, plan.refs);
    for (const label of plan.refLabels) out.set(label, f.copies ? f.copies.get(label) || { why: 'its reference copy was not frozen: not judged' } : { why: f.why });
  }
  for (const p of plan.others) out.set(p.label, p.why ? { why: p.why } : greenCopy(p, sha));
  copiesBy.set(sha, out);
  return out;
}

/* The project's gate over a copy, run by the toolkit at `sha`: { red, lines } or { why }. */
async function judge(c, sha) {
  let dir; try { dir = await pinnedCopy(sha); } catch (e) { return { why: `the toolkit at ${short(sha)} could not be made: ${e.message.split('\n')[0]}` }; }
  // (the copy's own pin set to the commit judged, in the copy alone: its gate then runs here, as after a bump)
  const cfg = path.join(c.repo, 'snapshot.config.json');
  try { const j = JSON.parse(fs.readFileSync(cfg, 'utf8')); if (j.toolkitPin) fs.writeFileSync(cfg, JSON.stringify({ ...j, toolkitPin: sha }, null, 2) + '\n'); } catch { /* no config: nothing pinned */ }
  const r = node([path.join(dir, 'tools', 'project-check', 'check.mjs'), '--repo', c.repo, '--no-browser'], { TOOLKIT_PROJECTS_ROOT: c.root, TOOLKIT_ROUND_TRIP_ROOTS: c.roots });
  if (r.status === null) return { why: `its gate at ${short(sha)} was stopped (${r.error ? r.error.code : r.signal}): not judged` };
  const lines = String(r.stdout || '').split('\n').filter((l) => /\bRED\b|\bFAIL|✗/.test(l)).slice(0, 5);
  return { red: r.status !== 0, lines: lines.length ? lines : [lastLine(r)] };
}

/* What the run knows of the projects: { refs, refLabels, others: [{ label, repo, homes, stores } | { label, why }], live }. */
function planOf() {
  const refHomes = listed('homes', { judged: true });
  const refs = new Set(refHomes.map((h) => h.name));
  const refLabels = [...new Set(refHomes.map((h) => path.basename(repoOf(h.at))))];
  const live = new Map();
  const stores = new Map(listed('stores').map((s) => [s.name, s.at]));
  for (const h of listed('homes')) {
    const repo = tryGit(h.at, 'rev-parse', '--show-toplevel');
    if (!repo) continue;
    const label = path.basename(repo), p = live.get(label) || { label, repo, homes: [], stores: [], names: [] };
    p.homes.push(h.at); p.names.push(h.name);
    const s = stores.get(h.name);
    if (s && path.isAbsolute(s) && fs.existsSync(s) && fs.readdirSync(s).length) p.stores.push(s);
    live.set(label, p);
  }
  const others = [...live.values()].filter((p) => !p.names.some((n) => refs.has(n)) && !refLabels.includes(p.label))
    .map((p) => (p.stores.length ? p : { label: p.label, why: 'no reference copy and no stored component: not judged' }));
  return { refs, refLabels, others, live: [...live.values()] };
}

/* The open notice of one kind ('upgrade notice' or 'pin nag') filed under a project, from the store. */
const noticeOf = (label, kind) => [...fold(events(), []).values()].find((r) => r.reporters.includes(label) && fileOf(r.where) === NOTICES && !r.done && String(r.triage?.note || '').startsWith(kind));
let main = null;
function file(label, dir, note, raw) {
  if (DRY) return say(`${label}: would file: ${note}`);
  main ||= readMain(TOOLKIT);
  const r = open({ where: NOTICES, ...raw }, { project: label, dir, head: tryGit(TOOLKIT, 'rev-parse', '--short', 'HEAD'), isNew: true, main });
  triage(r.id, 'ruling', note);
  say(`${label}: filed ${r.id}: ${note}`);
}
function add(label, r, more) {
  if (DRY) return say(`${label}: would add to ${r.id}: ${more}`);
  triage(r.id, 'ruling', `${r.triage.note}; ${more}`);
  say(`${label}: added to ${r.id}: ${more}`);
}

/* One project's verdict at the tag, put on its notice. */
function notice(label, dir, tag, sha, v) {
  const r = noticeOf(label, 'upgrade notice'), note = String(r?.triage?.note || '');
  if (r && note.includes(tag)) return say(`${label}: ${v.red ? 'red' : 'green'} at ${tag}, already on ${r.id}`);
  const greenAgain = /green again at [^;]*$/.test(note);
  if (!v.red) return r && !greenAgain ? add(label, r, `green again at ${tag}: bump the pin to it (tools/project-check/pin.mjs), then bin/report confirm closes this`) : say(`${label}: green at ${tag}`);
  if (r) return add(label, r, `${greenAgain ? 'red again' : 'still red'} at ${tag} (${short(sha)})`);
  file(label, dir, `upgrade notice: red at ${tag} (${short(sha)}), ${v.pin ? `green at its pin ${short(v.pin)}` : 'not pinned, so judged against no pin'}`, {
    repro: `node ~/Projects/toolkit/tools/project-check/pin.mjs <project> ${sha}, then the project's own check`,
    expected: `the project's gates green at ${tag}`,
    actual: `red at ${tag}: ${v.lines.join(' | ')}`,
    fix: 'fix the project for the change, or report the toolkit gap (bin/report open); bump the pin once it is green',
  });
}

/* A pinned project more than PIN_WEEKS behind the newest green tag, nagged once per pin. */
function nag(p, all) {
  const pin = pinOf(p.repo);
  if (!pin) return;
  const newest = all[0], at = all.filter((t) => t.sha === pin).map((t) => timeOf(t.tag)).sort().pop()
    ?? Number(tryGit(TOOLKIT, 'show', '-s', '--format=%ct', pin) || NaN) * 1000;
  const weeks = (timeOf(newest.tag) - at) / WEEK;
  const behind = weeks > PIN_WEEKS, r = noticeOf(p.label, 'pin nag'), last = String(r?.triage?.note || '').split('; ').pop();
  const where = `pinned at ${short(pin)}, ${Math.floor(weeks)} weeks behind the newest green tag ${newest.tag}`;
  if (r) {
    if (last.includes(short(pin))) return;
    return add(p.label, r, behind ? `now ${where}` : `caught up: pinned at ${short(pin)}, within ${PIN_WEEKS} weeks of ${newest.tag}: bin/report confirm closes this`);
  }
  if (!behind || Number.isNaN(weeks)) return;
  file(p.label, p.repo, `pin nag: ${where}`, {
    repro: 'node ~/Projects/toolkit/tools/project-check/pin.mjs <project> main',
    expected: `a pin within ${PIN_WEEKS} weeks of the newest green tag`,
    actual: where,
    fix: 'bump the pin (tools/project-check/pin.mjs <project> main) in the project\'s own commit',
  });
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  tryGit(TOOLKIT, 'fetch', '-q', 'origin');
  const all = greens();
  if (!all) { console.error('the toolkit\'s origin could not be asked for its green tags: try again when it answers'); process.exit(2); }
  if (!all.length) { say('no land has tagged a tip green yet: nothing to judge'); process.exit(0); }
  const newest = all[0], sha = resolvePin(newest.sha);
  if (!sha) { console.error(`${newest.tag} names ${short(newest.sha)}, which this toolkit cannot fetch`); process.exit(2); }
  let code = 0;
  try {
    const plan = planOf(), at = copiesAt(sha, plan);
    for (const [label, c] of at) {
      if (c.why) { say(`${label}: ${c.why}`); continue; }
      // (the copy's own pin, as the project committed it: read before a judge sets it)
      const pin = pinOf(c.repo), v = await judge(c, sha);
      if (v.why) { say(`${label}: ${v.why}`); continue; }
      if (v.red && pin && pin !== sha) {
        const base = resolvePin(pin), b = base && copiesAt(base, plan).get(label), bv = b && !b.why ? await judge(b, base) : { why: b ? b.why : `its pin ${short(pin)} is no commit here` };
        if (bv.why) { say(`${label}: red at ${newest.tag}; at its pin, ${bv.why}`); continue; }
        if (bv.red) { say(`${label}: red at ${newest.tag} and at its own pin ${short(pin)}: the project's own red, no notice`); continue; }
      }
      notice(label, c.repo, newest.tag, sha, { ...v, pin: pin && pin !== sha ? pin : null });
    }
    for (const p of plan.live) nag(p, all);
  } catch (e) { console.error(`upgrade notices: ${e.message.split('\n')[0]}`); code = 2; }
  finally {
    spawnSync(process.execPath, [tool('shared/trial.cjs'), 'release', String(process.pid)], { stdio: 'ignore' });
    for (const d of made) fs.rmSync(d, { recursive: true, force: true });
  }
  process.exit(code);
}
