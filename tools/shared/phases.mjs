/*
 * A phase's target is fixed before its work starts (the person, 2026-12-23: a plan that "admits no recalculation halfway
 * through"). tools/component-contract/phases.json holds one record a phase: the day it opened, the version of what a
 * reading counts (eval-compare DEFINITION_VERSION), the named gaps it sets aside, and its criteria, each with what it is
 * counted over, the command that reads it, its start and its target.
 *
 *   node phases.mjs --check              the record against main's: nothing loosened once a phase is open, and no library
 *                                        with more unanswered states than its limit. 0 held, 1 refused, 77 a library not read.
 *                                        Main's is the record at this run's base (gate-base.mjs checkBase: the merge base
 *                                        with origin/main; TOOLKIT_CHECK_BASE at main's own tip)
 *   node phases.mjs --exit <stage>       refused (1) while one of its criteria has no command that reads it
 *   node phases.mjs --unanswered         how many state values each library's contracts leave unanswered, by to-code's
 *                                        own gaps (unsaidSettings), a private library by its alias
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { same } from '../component-contract/read-cache.mjs';
import { unreadCriteria as unread } from '../claude-hooks/stages.mjs';
import { checkBase } from './gate-base.mjs';

export { unread }; // (owned there: a stage is asked for it as it opens and as it exits)

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../..'), FILE = 'tools/component-contract/phases.json';

/* A target no easier than another: a floor no lower, a count of faults no higher, or none worse than the start made a count. */
const asHard = (now, was) => (was.atLeast != null ? now.atLeast >= was.atLeast : was.worse != null ? now.bad != null || now.worse <= was.worse : now.bad != null && now.bad <= was.bad);

/* What is wrong with the record as it stands: `now` it, `was` main's (null: none yet), `definition` and `namedGaps` what
   the code counts by. A recount says the share of every library both ways, and both must meet the target. Pure. */
export function lockProblems(now, was, { definition, namedGaps }) {
  const out = [];
  for (const [id, p] of Object.entries(now)) {
    if (!p.criteria?.length) out.push(`${id}: no criteria`);
    for (const c of p.criteria || []) {
      for (const k of ['id', 'says', 'over', 'target']) if (!c[k]) out.push(`${id} ${c.id || '(unnamed)'}: no ${k}`);
      if (!c.read && (p.opened || !c.step)) out.push(`${id} ${c.id}: no command reads it${p.opened ? ', and its phase is open: build its reader first' : ' and no step builds one'}`);
      if (c.start == null && !c.step) out.push(`${id} ${c.id}: its start is not read and no step reads it`);
    }
    if (!p.opened || p.closed) continue;
    const least = Math.max(0, ...(p.criteria || []).map((c) => c.target?.atLeast || 0));
    if (p.definition !== definition) {
      const r = p.recount, all = r && r.to === definition && r.from === p.definition ? [...Object.values(r.was || {}), ...Object.values(r.now || {})] : [];
      if (!all.length || !same(Object.keys(r.was || {}).sort(), Object.keys(r.now || {}).sort())) out.push(`${id}: opened counting by version ${p.definition}, the code counts by ${definition}: record a recount with every library's share both ways`);
      else if (all.some((n) => n < least)) out.push(`${id}: a library is under ${least}% by one of the two ways of counting`);
    }
    // (one dropped since makes the count stricter, so only one added is said)
    const more = namedGaps.filter((g) => !(p.namedGaps || []).includes(g));
    if (more.length) out.push(`${id}: a gap is set aside that it did not open with (${more.join(', ')})`);
  }
  for (const [id, p] of Object.entries(was || {})) {
    if (!p.opened) continue;
    const n = now[id];
    if (!n || n.opened !== p.opened) { out.push(`${id}: open on main, its record is gone or reopened`); continue; }
    if (n.definition !== p.definition || !same(n.namedGaps, p.namedGaps)) out.push(`${id}: what it opened counting by was changed`);
    for (const c of p.criteria) {
      const m = n.criteria.find((x) => x.id === c.id);
      if (!m) { out.push(`${id} ${c.id}: removed after the phase opened`); continue; }
      if (m.over !== c.over) out.push(`${id} ${c.id}: counted over something else after the phase opened`);
      if (!asHard(m.target, c.target)) out.push(`${id} ${c.id}: its target was loosened after the phase opened`);
      for (const [lib, l] of Object.entries(c.limits || {})) if (!((m.limits || {})[lib] <= l)) out.push(`${id} ${c.id}: ${lib}'s limit rose from ${l}`);
    }
  }
  return out;
}

/* Where a library leaves more states unanswered than its limit, and which it could not count. Pure. */
export function overLimit(limits, counts) {
  return { over: Object.entries(limits).filter(([l, n]) => counts[l] != null && counts[l] > n).map(([l, n]) => `${l}: ${counts[l]} state values unanswered, ${n} the most it may leave: ship the settings that answer them with the change`),
    unread: Object.keys(limits).filter((l) => counts[l] == null) };
}

const KINDS = new Set(['state-value', 'checked-axis', 'disabled-axis']);
/* One root's libraries, counted in a process of its own: the root is read from the environment. */
async function countHere() {
  const req = createRequire(import.meta.url), P = req('../snapshot/projects.cjs'), { aliasOf } = req('./privacy.cjs');
  const { contracts } = await import('../component-contract/official.mjs'), { unsaidSettings } = await import('../component-contract/to-code.mjs');
  const root = process.env.TOOLKIT_PROJECTS_ROOT, open = fs.existsSync(path.join(root, '.round-trip-public')), out = {};
  for (const l of fs.readdirSync(root).filter((x) => fs.existsSync(path.join(root, x, 'figma-design-system')))) {
    const seen = new Set();
    for (const { contract, folder } of contracts(P.layout(null, l))) for (const g of unsaidSettings(contract)) if (KINDS.has(g.kind)) seen.add(`${folder} ${g.kind} ${g.at} ${g.why.split(':')[0]}`);
    out[open ? l : aliasOf(l)] = seen.size;
  }
  return out;
}
function unanswered(roots) {
  const out = {};
  for (const r of roots) {
    const c = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--count-root'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: r } });
    if (c.status === 0) Object.assign(out, JSON.parse(c.stdout.trim().split('\n').pop()));
  }
  return out;
}
const roots = () => { try { return fs.readFileSync(process.env.TOOLKIT_ROUND_TRIP_ROOTS || path.join(process.env.HOME, '.toolkit/round-trip-roots'), 'utf8').split('\n').map((x) => x.replace(/#.*/, '').trim()).filter((x) => x && fs.existsSync(x)); } catch { return []; } };

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) {
  const a = process.argv.slice(2), now = JSON.parse(fs.readFileSync(path.join(ROOT, FILE), 'utf8'));
  if (a[0] === '--count-root') console.log(JSON.stringify(await countHere()));
  else if (a[0] === '--unanswered') { const c = unanswered(roots()); for (const [l, n] of Object.entries(c)) console.log(`${l}: ${n}`); process.exitCode = Object.keys(c).length && Object.values(c).every((n) => !n) ? 0 : 1; }
  else if (a[0] === '--exit') { const u = now[a[1]] ? unread(now[a[1]]) : [`${a[1]}: no record`]; for (const l of u) console.error(l); process.exitCode = u.length ? 1 : 0; }
  else if (a[0] === '--check' && checkBase(ROOT).bad) { console.error(checkBase(ROOT).bad); process.exitCode = 1; }
  else if (a[0] === '--check') {
    const { DEFINITION_VERSION, NAMED_GAPS } = await import('../component-contract/eval-compare.mjs');
    // (main's record as at this run's base, gate-base.mjs checkBase, its one owner: none where there is no base)
    let was = null; const { base } = checkBase(ROOT);
    try { if (base) was = JSON.parse(execFileSync('git', ['-C', ROOT, 'show', `${base}:${FILE}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })); } catch { /* main has none yet */ }
    const bad = lockProblems(now, was, { definition: DEFINITION_VERSION, namedGaps: Object.keys(NAMED_GAPS) });
    const limits = Object.assign({}, ...Object.values(now).filter((p) => p.opened && !p.closed).flatMap((p) => p.criteria.map((c) => c.limits || {})));
    const r = overLimit(limits, unanswered(roots()));
    for (const l of [...bad, ...r.over]) console.error(l);
    if (r.unread.length) console.error(`skip: not counted here: ${r.unread.join(', ')}`);
    if (!bad.length && !r.over.length && !r.unread.length) console.log('every open phase keeps its target');
    process.exitCode = bad.length || r.over.length ? 1 : r.unread.length ? 77 : 0;
  } else { console.error('phases.mjs --check | --exit <stage> | --unanswered'); process.exitCode = 2; }
}
