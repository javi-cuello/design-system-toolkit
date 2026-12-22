#!/usr/bin/env node
/*
 * A stage's full measure of the round trip (toolkit-standard §D 28): per project, its contracts derived again (write.cjs)
 * where one is stale (eval.mjs staleContracts; else said skipped) and its tokens built (tools/tokens/build.mjs), since a
 * retake leaves both stale and eval refuses stale ones; then each leg on its panel and held-out set read in full (self
 * once, then second), then its round (`--diff --round`, the ledger line status.mjs --meets reads). The moment its round
 * ends, the project's share under the stage (STAGE: status.mjs meets, for it alone) is printed; where its legs meet the
 * bar (meets `bars`) its self leg is read again --twice, its second leg again (keyed on the self reading) and its round again, and the exit verdict printed (with
 * `--legs self-twice,second` the self leg is read twice up front, and the verdict follows its one round). Every eval step is spelled by eval.mjs itself (legArgs, roundArgs); eval.mjs
 * --projects stays the light re-read (each leg --changed, project by project). Projects run side by side, each its own
 * chain, never waiting on another's (a step's turn is the measuring lock's), a project's steps in turn; each measuring leg is its own eval.mjs taking the measuring lock, so the lock's slots pace them. Every
 * step runs under TOOLKIT_PROJECTS_ROOT=<root> from one commit: the checkout's HEAD, in a detached worktree made at the
 * first step (worktree.mjs temp, the main checkout's installs linked) and removed at the end, on a signal too (pinTree);
 * what is uncommitted in the checkout is not measured, and is named. (2026-12-20, report a3eb3afb: a land moved main's
 * derive.cjs mid-measure; the self leg had read the old code, the second refused its contract, and the measure was void.)
 *
 *   node tools/component-contract/measure.mjs --root <dir> --projects <label,label…> [--legs self,second | self-twice,second] [--jobs 4] [--out <dir>] [--anyway]
 *
 * More than one project: before any step, each one's last reading is read (status.mjs meets, as the share is). Where one
 * reads under the stage's bar, fresh by today's inputs (meets `under`; a stale or unread one blocks nothing), the stage cannot exit whatever the others read, so the run is refused,
 * exit 2, each such project named with its share and why (waitLine, the line bin/train reads as waiting): a
 * whole-stage re-measure waits on its fronts, a one-project run (--projects <it>) is allowed, and --anyway skips the
 * guard. A project whose last reading cannot be read, or has none, blocks nothing.
 *
 * Each step's output goes to <out>/<project>-<step>.log, and a line `== HH:MM <project> <step> rc N Ns` to
 * <out>/done.log as it ends, `== all done HH:MM` last; --out defaults to <projects root>/temp/measure-<date>-<time>-<root's
 * folder name>-<pid> (projects.cjs defaultRoot: the folder beside the toolkit, where the trial copies and integrate-read
 * keep theirs), so two runs started in one minute never share a folder. A step fails as eval.mjs stepFailed says, at
 * rc 2 or more: an eval leg's or round's 1 is its findings, said `measured, with findings`, and write.cjs's 1 is a
 * component or more not derived, said, the rest derived and measured on. The token build fails at 1 too (out of
 * date or refused: eval would refuse what it leaves stale). A project whose derive or token build fails runs nothing
 * further, each step left said `skipped`; one with no repo has no tokens to build (eval checks none), said. Exits 0 when
 * no step failed, 1 when any did, and 2,
 * before any step, on a usage error, an unknown label, a project this checkout may not write (trial.cjs labelRefusal,
 * the guard eval's writing modes run), or a project under the bar in a run of several.
 * The share, the bar and the verdict go to the terminal and done.log; a share that cannot be read is said, and fails nothing.
 * Falls (report 57317848): before a project's first step its rounds ledger is read (strictState), and after each round
 * the lines appended since are held to it by one rule (strictDiff): each unit's state at the last new line that knew it
 * against its state at the last line before of the same `definition` that knew it. `fall: <library> <leg>: <unit> left
 * strict (<why>)` for a unit known strict then and known not strict now, `rise: … now strict (was <why>)` for the
 * converse; a unit strict then and known by no new line (stale, refused, renamed, removed) is counted, not named (it may
 * have moved to the held-out set), on one `not read now:` line, never a fall, and held to that same line once it is read
 * again; a held-out unit is counted, never named. A line that does not say which units were strict is one `not told
 * apart:` line, a fall only by what its count proves; a leg with any unit not read, or that eval stopped after three
 * failures is a failed step, its project's share not read (it would count the units left unread as not strict: 20% said
 * of a leg read 2 of 10, 2026-12-21) and its round not taken; a leg with no new strict line, or none before under its
 * definition, one `not compared:` line; a project found in several ledgers is said, its falls not read; to the terminal
 * and done.log; a fall still standing after a project's last round (one of the first round strict again in the second is
 * none) makes the run exit 1, its last line naming each. A carbon panel moved 100% to 96.6% between two measures of one
 * day (2026-12-20) and nothing said so. The ledger is the one record: no file of measure's own.
 * The base (report 57317848): before the tree is pinned, bin/land's queue (land.mjs queued) is waited on, polled every
 * 30 s for an hour at most, then gone on from, said, an entry whose bin/land is gone skipped (its pid, worktree.mjs
 * pidAlive); before each step, the pinned tree's own trial.cjs labelRefusal is
 * asked, the guard each eval and write.cjs step runs, and a refusal stops every chain at once, in one line with its own
 * text ("the base moved" only for main past the pinned commit; a guard that crashes is said and stops as one), each step
 * after it skipped: a land mid-run had cost an hour's self leg, then refused the
 * second (2026-12-20).
 * 2026-12-18: the stage's measure was a hand script per round, its roots, legs and projects typed in each time; then a
 * script per library (derive, self, second, round), each read twice where once would have shown it under the bar.
 * 2026-12-19 (report 73d2c0c5): a whole-stage re-measure was planned while one project's last reading sat well under
 * the bar, so the stage could not exit whatever the others read.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { legArgs, roundArgs, stepFailed, notStrictWhy } from './eval.mjs';
import { MEASURES } from '../shared/status.mjs';
import { temp, pidAlive } from '../shared/worktree.mjs';

const req = createRequire(import.meta.url);
const TOOLKIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const LEGS = { self: (p, jobs) => legArgs(p, 'self', jobs), 'self-twice': (p, jobs) => legArgs(p, 'self', jobs, '--twice'), second: (p, jobs) => legArgs(p, 'second', jobs) };
// the stage whose exit the self and second legs are, the one the share and the verdict are read under
export const STAGE = Object.keys(MEASURES).find((k) => MEASURES[k].target && MEASURES[k].legs.join() === 'self,second');
export const USAGE = 'usage: measure.mjs --root <dir> --projects <label,label…> [--legs self,second | self-twice,second] [--jobs N] [--out <dir>] [--anyway]';
// the refusal's first line, read by bin/train (train.mjs readMeasure) as a measure waiting on these projects
export const waitLine = (ps) => `measure: waits on ${ps.join(', ')}: a whole-stage re-measure waits on their fronts`;
const hhmm = (d) => d.toTimeString().slice(0, 5);

/* What a project's ledger lines say of each unit, per stage leg (the panel's lines and the held-out set's, each leg's one or
   a list, oldest first): { [leg | '<leg> held-out']: the last line's { at, strictly, of, definition, strict (the
   units strict; null: the line does not say which), not (those known not strict), notStrict: { unit: why }, stale (null: not told which), read }, and `lines`, all of them so }. A unit a
   line neither holds strict nor knows not strict (stale, refused, missing) is not known by it. An untagged line (strictly
   null) knows nothing. Pure. */
export function strictState(panel = {}, held = {}) {
  const out = {};
  for (const [sets, set] of [[panel, null], [held, 'held-out']]) for (const leg of MEASURES[STAGE].legs) {
    const lines = [].concat((sets || {})[leg] || []).filter((x) => x.strictly != null).map((x) => {
      const notStrict = Object.fromEntries((x.notStrict || []).map((e) => [e.name, notStrictWhy(e)])), read = Object.keys(x.read || {});
      // (a line written before strictSet: read less notStrict where that is its strict count, else not told; one before
      // staleSet: by notStrict's own `held`, else none where its stale count is none, else not told)
      const units = read.filter((c) => !(c in notStrict)).sort(), strict = x.strictSet || (units.length === x.strictly ? units : null);
      const stale = x.staleSet || (x.notStrict ? x.notStrict.filter((e) => (e.held || []).some((h) => /^stale\b/.test(h))).map((e) => e.name) : x.stale ? null : []);
      return { at: `${x.date} ${x.commit}`, strictly: x.strictly, of: x.of, definition: Number(x.definition) || 0, strict, not: strict && stale ? read.filter((c) => !strict.includes(c) && !stale.includes(c)) : [], notStrict, stale, read };
    });
    if (lines.length) out[set ? `${leg} ${set}` : leg] = { ...lines.at(-1), lines };
  }
  return out;
}
/* Each unit's state at the last of these lines that knew it: Map unit → { strict } or { why }. A line that does not say
   which units were strict takes back what was known of those it read: any of them may have moved in it. Pure. */
const knownBy = (lines) => {
  const m = new Map();
  for (const x of lines) {
    if (!x.strict) { for (const u of x.read) m.delete(u); continue; }
    for (const u of x.strict) m.set(u, { strict: true });
    for (const u of x.not) m.set(u, { why: x.notStrict[u] || 'not strict' });
  }
  return m;
};
/* What moved between two strictStates: { lines, falls: ['<library> <leg> <unit>'] }. One rule, both sides (knownBy): each
   unit's state at the last line written since `before` that knew it, held to its state at the last line up to `before`
   that did, all of the last line's `definition`. Known strict then and known not strict now is a fall, the converse a
   rise; one strict then and known by no new line is said by count alone, never a fall. So a unit one round read not strict
   and the next left stale is a fall of this run, and the next run holds it to that round, its last known state: the fall
   is said by the run that saw it, once. Where the last line that does not say which units were strict read units no later
   line knew, that is said, and a fall is only what its count proves: its strict units beyond those that may still be. A
   leg with no new line, or none before under its definition, is said, never compared. Pure. */
export function strictDiff(label, before, now) {
  const lines = [], falls = [], units = (k) => `${k} unit${k > 1 ? 's' : ''}`;
  for (const leg of new Set([...Object.keys(before || {}), ...Object.keys(now || {})])) {
    const b = (before || {})[leg], n = (now || {})[leg], at = `${label} ${leg}`, heldOut = leg.endsWith(' held-out'), never = heldOut ? ' (a held-out unit is never named)' : '';
    if (!b) { lines.push(`not compared: ${at}: no strict reading before (now strictly ${n.strictly} of ${n.of})`); continue; }
    if (!n || n.at === b.at) { lines.push(`not compared: ${at}: no strict reading now (last ${b.at}: strictly ${b.strictly} of ${b.of})`); continue; }
    const ours = (x) => x.definition === n.definition, base = b.lines.filter(ours);
    if (!base.length) { lines.push(`not compared: ${at}: read under definition ${n.definition}, last under ${b.definition}: two definitions never compare (strictly ${b.strictly} of ${b.of} → ${n.strictly} of ${n.of})`); continue; }
    if (!n.strict) { lines.push(`not told apart: ${at}: strictly ${b.strictly} of ${b.of} → ${n.strictly} of ${n.of}, and the line now does not say which units were strict`); continue; }
    const was = knownBy(base), is = knownBy(n.lines.slice(n.lines.findLastIndex((x) => x.at === b.at) + 1).filter(ours));
    const strictIn = (m) => [...m.keys()].filter((u) => m.get(u).strict), left = (u) => is.has(u) && !is.get(u).strict;
    const strict = strictIn(was), fell = strict.filter(left), unread = strict.filter((u) => !is.has(u));
    // (the last line that does not say which: what it read that no later line knew)
    const k = base.findLastIndex((x) => !x.strict), old = base[k], untold = old ? old.read.filter((u) => !was.has(u)) : [];
    const rose = strictIn(is).filter((u) => (was.has(u) ? !was.get(u).strict : !untold.includes(u)));
    if (heldOut) {
      const moved = `strictly ${strict.length - unread.length} → ${strictIn(is).length} of ${n.of}`;
      if (fell.length) { lines.push(`fall: ${at}: ${moved}${rose.length ? `, ${fell.length} left strict` : ''}${never}`); falls.push(`${at} ${fell.length}`); }
      if (rose.length) lines.push(`rise: ${at}: ${moved}${fell.length ? `, ${rose.length} now strict` : ''}${never}`);
    } else {
      for (const u of fell) { lines.push(`fall: ${at}: ${u} left strict (${is.get(u).why})`); falls.push(`${at} ${u}`); }
      for (const u of rose) lines.push(`rise: ${at}: ${u} now strict (${was.has(u) ? `was ${was.get(u).why}` : 'not read last time'})`);
    }
    // (never named, on the panel either: one gone from it may be the held-out set's now)
    if (unread.length) { const st = unread.filter((u) => (n.stale || []).includes(u)).length; lines.push(`not read now: ${at}: ${units(unread.length)} strict last time${st ? `, ${st} stale` : ''}${never}`); }
    if (old && (old.read.length ? untold.some((u) => !(is.get(u) || {}).strict) : k === base.length - 1)) {
      // (each unit it read may have been a strict one: those a later line knew and those not known fallen now, left out)
      const least = old.read.length ? old.strictly - (old.read.length - untold.length) - untold.filter((u) => !left(u)).length : 0;
      if (least > 0) { lines.push(`fall: ${at}: at least ${units(least)} left strict${never}`); falls.push(`${at} at least ${least}`); }
      lines.push(`not told apart: ${at}: strictly ${old.strictly} of ${old.of} → ${n.strictly} of ${n.of}, and the line of ${old.at} does not say which units were strict: one fallen and one not read cannot be told apart`);
    }
  }
  return { lines, falls };
}

/* bin/land's queue waited on before the tree is pinned (a land mid-run moves main past it): queued() → its entries
   (land.mjs queued), polled `every` ms up to `cap` ms, then gone on from, said. An entry whose bin/land is gone (its pid
   not alive: worktree.mjs pidAlive) is skipped, said once; one with no pid (queued before entries carried it) is waited
   on. → true when it drained. */
export async function waitQueue(queued, { say = console.log, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), every = 30e3, cap = 3600e3, now = Date.now, alive = pidAlive } = {}) {
  const dead = new Set();
  const live = () => queued().filter((x) => { if (x.pid == null || alive(x.pid)) return true;
    const k = `${x.branch} ${String(x.sha).slice(0, 8)}`; if (!dead.has(k)) { dead.add(k); say(`measure: skips bin/land's queue entry ${k}: its bin/land (pid ${x.pid}) is gone`); } return false; });
  let q = live();
  if (!q.length) return true;
  const t0 = now();
  say(`measure: waits on bin/land's queue (${q.map((x) => `${x.branch} ${String(x.sha).slice(0, 8)}`).join(', ')}): a land mid-run would move main past the pinned commit`);
  while (q.length) {
    if (now() - t0 >= cap) { say(`measure: bin/land's queue still queued after ${Math.round(cap / 60e3)} min (${q.map((x) => x.branch).join(', ')}): measuring anyway; a move stops it before its next step`); return false; }
    await sleep(every);
    q = live();
  }
  say(`measure: bin/land's queue drained after ${Math.round((now() - t0) / 1000)}s`);
  return true;
}

/* The audit settings `main` (the project's own, parsed) records that `copy` lacks or holds another value of, each by its
   path: a setting recorded after a copy was made is measured without (report 0b70feeb, 2026-12-22: a root width ruling
   six days old read as rows). Its own aside, at the top or a library's: where it is
   (`repo`), the file it draws in (`draw`), notes (`_…`); deeper, such a key is a setting's own. Pure. */
export function settingsBehind(copy, main, at = []) {
  const obj = (x) => x && typeof x === 'object' && !Array.isArray(x);
  const aside = !at.length || (at.length === 2 && at[0] === 'libraries');
  return Object.entries(main || {}).flatMap(([k, v]) => {
    if (aside && (k === 'repo' || k === 'draw' || k.startsWith('_'))) return [];
    const mine = obj(copy) ? copy[k] : undefined, name = [...at, k];
    if (obj(v) && obj(mine)) return settingsBehind(mine, v, name);
    return mine === undefined ? [`${name.join('.')} (lacks it)`] : JSON.stringify(mine) === JSON.stringify(v) ? [] : [`${name.join('.')} (differs)`];
  });
}
/* The sections whose own keys are settings; every other may be keyed by a component's name, so it is said alone. */
const SETTING_SECTIONS = new Set(['components', 'variants', 'tokens', 'pages']);
/* A measured project's line where its audit settings are not the project's own on origin/main, as last fetched; null
   where they are, or where the default root holds no project of that name. `P`: projects.cjs. */
export function settingsLine(P, p, copyDoc, show = (doc) => execFileSync('git', ['-C', path.dirname(doc), 'show', `origin/main:./${path.basename(doc)}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 })) {
  // (a parse error quotes the text it stopped at, which may be a component's name: said without it)
  const of = (md) => { const t = P.fenced(md, 'audit-settings') || '{}'; try { return JSON.parse(t); } catch { throw new Error('an audit-settings block that does not parse'); } };
  try {
    const was = process.env.TOOLKIT_PROJECTS_ROOT;
    let own;
    try { delete process.env.TOOLKIT_PROJECTS_ROOT; own = P.layout(null, p).doc; } finally { if (was !== undefined) process.env.TOOLKIT_PROJECTS_ROOT = was; }
    if (!own || path.resolve(own) === path.resolve(copyDoc)) return null;
    // (each by its section and setting alone, never what it is keyed by under them: a component there may be held out)
    const behind = [...new Set(settingsBehind(of(fs.readFileSync(copyDoc, 'utf8')), of(show(own))).map((l) => {
      const [, at, how] = /^(.*) \((lacks it|differs)\)$/s.exec(l), keys = at.split('.'), k = keys[0] === 'libraries' ? keys.slice(2) : keys, said = k.slice(0, SETTING_SECTIONS.has(k[0]) ? 2 : 1);
      return `${said.join('.') || 'a library'} (${k.length > said.length ? 'differs' : how})`;
    }))];
    return behind.length ? `${p} measured with ${behind.length} audit setting${behind.length > 1 ? 's' : ''} not as its own origin/main records them: ${behind.join(', ')}` : null;
  } catch (e) { return `${p} audit settings not compared with its own origin/main: ${String(e && e.message || e).split('\n')[0]}`; }
}

/* A project's steps in order, each { name, args (to node, from the toolkit's root), prep, failed(rc), one (what its rc 1
   says, where 1 is no failure) } or { name, skip: why }. */
const evalJs = path.join('tools', 'component-contract', 'eval.mjs');
export function stepsOf(p, where, legs, jobs, { derive = true } = {}) {
  return [
    derive ? { name: 'derive', args: [path.join('tools', 'component-contract', 'write.cjs'), where.paths.components], prep: true, failed: stepFailed, one: 'derived, a component or more not: named in its log' }
      : { name: 'derive', skip: 'every contract is what its spec derives' },
    where.repo ? { name: 'tokens', args: [path.join('tools', 'tokens', 'build.mjs'), '--repo', where.repo], prep: true, failed: (rc) => rc >= 1 } : { name: 'tokens', skip: 'no repo, so no tokens eval checks' },
    ...legs.map((l) => ({ name: l, args: [evalJs, ...LEGS[l](p, jobs)], failed: stepFailed, one: 'measured, with findings' })),
    { name: 'round', args: [evalJs, ...roundArgs(p)], failed: stepFailed, one: 'measured, with findings' },
  ];
}
/* The second pass of a project whose one read meets the bar: its self leg read twice, its second leg again (keyed on the self reading), then its round again. */
export const twiceSteps = (p, jobs) => [
  { name: 'self-twice', args: [evalJs, ...LEGS['self-twice'](p, jobs)], failed: stepFailed, one: 'measured, with findings' },
  // (the second leg is keyed on the self reading it read: a self leg read afresh through Chrome leaves it stale, so it
  // reads again before the round, else the round counts the second leg unmeasured; seen 2026-12-18, second 0 of 30)
  { name: 'second-twice', args: [evalJs, ...LEGS.second(p, jobs)], failed: stepFailed, one: 'measured, with findings' },
  { name: 'round-twice', args: [evalJs, ...roundArgs(p)], failed: stepFailed, one: 'measured, with findings' },
];

/* The tree every step runs from: `toolkit`'s HEAD in a detached worktree (make: worktree.mjs temp), each uncommitted path
   in `toolkit` said as not measured. → { dir, remove }. */
export function pinTree(toolkit, say = console.log, make = temp) {
  const git = (...a) => execFileSync('git', ['-C', toolkit, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  const sha = git('rev-parse', 'HEAD').trim(), dirty = git('status', '--porcelain').split('\n').filter(Boolean).map((l) => l.slice(3));
  if (dirty.length) say(`measure: uncommitted in ${toolkit}, not measured: ${dirty.join(', ')}`);
  const t = make(toolkit, sha);
  say(`measure: every step runs from ${sha.slice(0, 8)}, in ${t.dir}`);
  return t;
}

/* A step as a child: node <args> from `cwd` (the pinned tree) under the root, its output in `log`, emptied first (a reused --out keeps no old
   run's failure line); → its exit code. */
export const runStep = (root, cwd = TOOLKIT, kids = new Set()) => (args, log) => new Promise((res) => {
  const fd = fs.openSync(log, 'w');
  const c = spawn(process.execPath, args, { cwd, env: { ...process.env, TOOLKIT_PROJECTS_ROOT: root }, stdio: ['ignore', fd, fd] });
  kids.add(c);
  c.on('error', () => { kids.delete(c); fs.closeSync(fd); res(2); });
  c.on('close', (code) => { kids.delete(c); fs.closeSync(fd); res(code ?? 2); });
});

/* The options, checked before any step: { error } or { root, projects, legs, jobs, out, anyway }. */
export function optionsOf({ root, projects, legs, jobs, out, rest: given = [] }, now = new Date(), pid = process.pid) {
  const rest = given.filter((x) => x !== '--anyway'), ps = (projects || '').split(',').filter(Boolean), ls = (legs || 'self,second').split(',').filter(Boolean);
  if (rest.length || !root || !ps.length || !ls.length || ls.some((l) => !LEGS[l]) || (jobs != null && !/^[1-9]\d*$/.test(jobs))) return { error: `${rest.length ? `${rest[0]} is not an option here\n` : ''}${USAGE}` };
  const p2 = (n) => String(n).padStart(2, '0'), stamp = `${now.getFullYear()}-${p2(now.getMonth() + 1)}-${p2(now.getDate())}-${p2(now.getHours())}${p2(now.getMinutes())}`;
  return { root: path.resolve(root), projects: ps, legs: ls, jobs: +(jobs || 4), out: path.resolve(out || path.join(req('../snapshot/projects.cjs').defaultRoot(), 'temp', `measure-${stamp}-${path.basename(path.resolve(root))}-${pid}`)), anyway: given.includes('--anyway') };
}

/* The pinned tree's own guard (`dir`/tools/shared/trial.cjs labelRefusal), asked in a process under `root` as each step's
   is → (label) → its refusal's first line, or null where it allows. A child that crashes (no exit 0) is said as one and
   stops the run as a refusal does: a guard that cannot answer allows nothing. */
export const baseRefusalIn = (dir, root) => (p) => {
  const r = spawnSync(process.execPath, ['-e', `process.stdout.write(require(${JSON.stringify(path.join(dir, 'tools', 'shared', 'trial.cjs'))}).labelRefusal(${JSON.stringify(p)}) || '')`], { cwd: dir, encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: root } });
  return r.status === 0 ? r.stdout.trim().split('\n')[0] || null
    : `the pinned tree's guard did not answer (${r.error ? r.error.message : r.status == null ? `killed by ${r.signal}` : `exit ${r.status}`}): ${((e) => e.find((l) => /^\w*Error\b/.test(l)) || e.at(-1))(String(r.stderr || '').trim().split('\n').filter(Boolean)) || 'no output'}`;
};
/* The tree pinned only once bin/land's queue (queued) is waited on, and only where every label is known (an unknown one
   is refused at once, never after a wait): a land mid-run moves main past the pin. → pin()'s tree. */
export async function pinAfterQueue(known, queued, pin, wait = waitQueue) { if (known) await wait(queued); return pin(); }
/* The units a leg's log says were not read, by eval.mjs readSelf's own line for each: { broken, refused (from-code's exit 3,
   its `[refused: kind]` at the line's end) }, each unit once however many passes said it. For counting: a held-out one is
   among them, so none is printed. Pure. */
export function unreadOf(log) {
  const of = { broken: new Set(), refused: new Set() };
  for (const [, c, why] of log.matchAll(/^(\S.*?): not read — (.*)$/gm)) of[/\[refused: [^\]]+\]\s*$/.test(why) ? 'refused' : 'broken'].add(c);
  return { broken: [...of.broken], refused: [...of.refused] };
}
/* A project's strictState from its ledger as status.mjs ledgers() reads it, panel and held-out (foundIn each): which lines
   are a set's reading is decided there alone. No ledger: no state. A project found in several roots cannot be held to one
   ledger: thrown, so measureAll says it (falls not read), never skipped unsaid. */
export function strictOfLedgers(p, panel, held = []) {
  if (panel.length > 1) throw new Error(`found in ${panel.length} ledgers (${panel.map((x) => x.home || x.root).join(', ')}), so no one last measure to hold it to`);
  const byLeg = (at) => Object.groupBy(at[0]?.lines || [], (x) => x.leg);
  return strictState(byLeg(panel), byLeg(held));
}
/* Every project measured, side by side. layout(label) → its layout or { error }; refusal(label) → why this checkout may
   not write it, or nothing; run(args, log) → a promise of its exit code; stale(label, layout) → its stale contracts (none:
   no derive; not given: derive always); meetsOf(label) → a promise of status.mjs meets(STAGE, [label]) ({ ok, rows, bars });
   say(line) to the terminal; strictOf(label) → a promise of its strictState (none: no falls read); baseRefusal(label) →
   why the pinned tree's guard refuses its next step, or nothing (none: not asked); settings(label, layout) → its
   settingsLine, said and never a refusal (none: not asked). → 0, 1 or 2. */
export async function measureAll({ root, projects, legs, jobs, out, anyway = false }, { layout, refusal, run, stale = null, meetsOf, strictOf = null, baseRefusal = null, settings = null, say = console.log, now = () => new Date() }) {
  const ws = Object.fromEntries(projects.map((p) => [p, layout(p)]));
  const bad = projects.map((p) => ws[p].error || refusal(p)).filter(Boolean);
  if (bad.length) { for (const b of bad) say(b); return 2; }
  // (several projects, one under the bar by its last reading: the stage cannot exit whatever the others read, so the
  // whole-stage run waits on that one's fronts; only a fresh reading blocks (meets `under`): one stale or unread since a
  // front landed is the re-measure's to read, else the train's re-measure is refused for ever; one that cannot be read,
  // or none yet, blocks nothing)
  if (projects.length > 1 && !anyway) {
    const under = (await Promise.all(projects.map(async (p) => { try { const m = await meetsOf(p), r = m.rows[0];
      return !m.under?.[0] ? null : `  ${p}: panel ${r[1]}, held-out ${r[2]}; ${r[5]}`; } catch { return null; } }))).map((l, i) => l && [projects[i], l]).filter(Boolean);
    if (under.length) {
      say(`${waitLine(under.map(([p]) => p))}, under the ${STAGE} bar by the last reading, so the stage cannot exit whatever the others read:`);
      for (const [, l] of under) say(l);
      say(`next: their fronts, then one alone (--projects ${under[0][0]}) is allowed; --anyway runs them all`);
      return 2;
    }
  }
  fs.mkdirSync(out, { recursive: true });
  const done = path.join(out, 'done.log'), line = (l) => fs.appendFileSync(done, `== ${hhmm(now())} ${l}\n`);
  say(`measure: ${projects.join(', ')} under ${root}, legs ${legs.join(', ')}; logs in ${out}`);
  let failed = false, moved = null;
  const tell = (l) => { line(l); say(`measure: ${l}`); }, fellBy = {};
  if (settings) for (const p of projects) { const l = settings(p, ws[p]); if (l) tell(l); }
  // (each project's chain on its own: its share is read the moment its round ends, whatever the others are at)
  await Promise.all(projects.map(async (p) => { try {
    let stopped = null, own = false, base = null;
    // (the ledger's strict units before any step: what this measure's rounds are held to)
    const strictNow = async () => { try { return await strictOf(p); } catch (e) { tell(`${p} strict units not read: ${String(e && e.message || e).split('\n')[0]}`); return null; } };
    if (strictOf) base = await strictNow();
    const said = new Set(), refusedUnits = new Set(), text = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '');
    const steps = async (list) => { for (const s of list) {
      if (moved) { own = true; line(`${p} ${s.name} skipped: ${moved}`); continue; }
      if (stopped || s.skip) { line(`${p} ${s.name} skipped: ${stopped || s.skip}`); continue; }
      // (asked before each step as its own guard would ask: a move stops every chain here, never after a leg's hour)
      const why = baseRefusal && baseRefusal(p);
      // (the refusal's own text said; "the base moved" only for the behind-origin one, main past the pin)
      if (why || moved) { failed = true; own = true; if (!moved) { const w = String(why).split('\n')[0]; moved = /\bis behind /.test(w) ? 'the base moved' : /^the pinned tree's guard did not answer/.test(w) ? 'the pinned guard failed' : 'the pinned guard refused'; tell(`stopped before ${p} ${s.name}: ${moved}: ${w}`); } line(`${p} ${s.name} skipped: ${moved}`); continue; }
      const log = path.join(out, `${p}-${s.name}.log`), t = Date.now(), rc = await run(s.args, log);
      line(`${p} ${s.name} rc ${rc} ${Math.round((Date.now() - t) / 1000)}s${rc === 1 && !s.failed(1) ? ` (${s.one})` : ''}`);
      if (s.failed(rc)) { failed = true; own = true; if (s.prep) stopped = `${s.name} ended ${rc}, and eval refuses what it leaves stale`; }
      // (eval ends a leg it stopped with 1, as one with findings: its own line says which, as reading-gate.mjs reads it)
      else if (/^three failures in a row: stopped/m.test(text(log))) { failed = true; own = true; stopped = `${s.name} stopped after three failures in a row`; tell(`${p} ${stopped}: the units it left are not read, so no round is taken and no share said`); }
      else if (!s.prep && !/^round/.test(s.name)) {
        // (a unit refused as a finding, from-code's exit 3, reads so at every measure: the round is taken and the share
        // says it; its second leg has no first reading to go round from, the same refusal. Any other was left unread by
        // this run, which so measured less than its sets)
        const { broken, refused } = unreadOf(text(log));
        for (const c of refused) refusedUnits.add(c);
        const k = broken.filter((c) => !refusedUnits.has(c)).length;
        if (k) { failed = true; own = true; stopped = `${s.name} left ${k} unit${k > 1 ? 's' : ''} not read`; tell(`${p} ${s.name}: ${k} unit${k > 1 ? 's' : ''} not read (named in its log), so no round is taken and no share said`); }
      }
      // (a round that ended appended its lines: held to the last measure's, each move said once; the falls the latest round's)
      else if (strictOf && base && /^round/.test(s.name)) {
        const n = await strictNow();
        if (n) { const d = strictDiff(p, base, n); fellBy[p] = d.falls; for (const l of d.lines) if (!said.has(l)) { said.add(l); line(l); say(l); } }
      }
    } };
    const share = async () => { try { const m = await meetsOf(p), r = m.rows[0]; return { ...m, bar: !!m.bars[0], shown: `panel ${r[1]}, held-out ${r[2]}${refusedUnits.size ? `, not the whole set's: ${refusedUnits.size} unit${refusedUnits.size > 1 ? 's' : ''} refused, not read` : ''}`, why: `${r[5]}${m.unchecked?.[0] ? ` (today's inputs: ${m.unchecked[0]})` : ''}` }; }
      catch (e) { tell(`${p} ${STAGE} not read: ${String(e && e.message || e).split('\n')[0]}`); return null; } };
    const verdict = (m) => tell(`${p} ${STAGE} exit: ${m.ok ? 'met' : `not met: ${m.why}`} (${m.shown})`);
    await steps(stepsOf(p, ws[p], legs, jobs, { derive: !stale || stale(p, ws[p]).length > 0 }));
    // (a project with a failed step has no share worth reading: its ledger line is not this run's whole measure)
    if (own) return;
    const m = await share();
    if (!m) return;
    if (legs.includes('self-twice')) return verdict(m);
    if (!m.bar) return tell(`${p} ${STAGE} read once: ${m.shown}; under the bar (${m.why})`);
    tell(`${p} ${STAGE} read once: ${m.shown}; at the bar: the self leg read twice, the second leg and the round again`);
    await steps(twiceSteps(p, jobs));
    if (own) return;
    const m2 = await share();
    if (m2) verdict(m2);
  // (one project's throw stops that project alone, said, never the others' chains)
  } catch (e) { failed = true; try { tell(`${p} stopped: ${String(e && e.message || e).split('\n')[0]}`); } catch { /* the done log cannot be written: the run's exit says it failed */ } } }));
  fs.appendFileSync(done, `== all done ${hhmm(now())}\n`);
  const fell = Object.values(fellBy).flat();
  say(`measure: ${failed ? 'a step failed' : 'no step failed'}${moved ? ` (${moved})` : ''}${fell.length ? `; ${fell.length} fell from strict: ${fell.join(', ')}` : ''}: ${done}`);
  return failed || fell.length ? 1 : 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) {
  const argv = process.argv.slice(2);
  const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv.splice(i, 2)[1] : undefined; };
  const o = optionsOf({ root: opt('--root'), projects: opt('--projects'), legs: opt('--legs'), jobs: opt('--jobs'), out: opt('--out'), rest: argv });
  if (o.error) { console.error(o.error); process.exit(2); }
  // (set before the layouts and the guard are read: both read the root at call time, as each step does)
  process.env.TOOLKIT_PROJECTS_ROOT = o.root;
  const P = req('../snapshot/projects.cjs'), { labelRefusal } = req('../shared/trial.cjs');
  // (bin/land's queue drained before the tree is pinned: a land mid-run moves main past it, and its next leg is refused)
  // (only where every label has a layout: an unknown one is refused below at once, never after a wait)
  const { queued } = await import('../shared/land.mjs');
  // (pinned before anything is read: the derive check, the steps and the verdict all read the one commit; a refusal
  // after it costs one tree, removed at exit; the children are stopped on a signal before the tree goes)
  const pin = await pinAfterQueue(o.projects.every((p) => !P.layout(null, p).error), () => queued(TOOLKIT), () => pinTree(TOOLKIT)), kids = new Set();
  process.on('exit', () => { for (const c of kids) c.kill('SIGTERM'); pin.remove(); });
  for (const [sig, rc] of [['SIGINT', 130], ['SIGTERM', 143], ['SIGHUP', 129]]) process.on(sig, () => process.exit(rc));
  const S = await import(path.join(pin.dir, 'tools', 'shared', 'status.mjs'));
  const E = await import(path.join(pin.dir, 'tools', 'component-contract', 'eval.mjs'));
  // (status.mjs --meets for one project, its ledgers read afresh each time: a round just wrote its line)
  const meetsOf = async (p) => {
    const panel = S.ledgers({ registered: true }), held = S.ledgers({ set: 'held-out', registered: true }), at = S.foundIn(panel, p, o.root);
    const today = await S.staleAll(at.length === 1 ? at : [], MEASURES[STAGE].legs);
    return S.meets(STAGE, [p], panel, held, o.root, { staleNow: (x) => today.get(x) });
  };
  // (one project's ledger, read afresh: a round just appended)
  const strictOf = async (p) => strictOfLedgers(p, ...[undefined, 'held-out'].map((set) => S.foundIn(S.ledgers({ set, registered: true }), p, o.root)));
  // (the pinned tree's own guard, in a process as each step's is: main moved past the pin refuses there, so here first)
  const baseRefusal = baseRefusalIn(pin.dir, o.root);
  const run = runStep(o.root, pin.dir, kids);
  process.exitCode = await measureAll(o, { layout: (p) => P.layout(null, p), refusal: labelRefusal, run, stale: (p, w) => E.staleContracts(w.paths.components), meetsOf, strictOf, baseRefusal, settings: (p, w) => settingsLine(P, p, w.doc) });
}
