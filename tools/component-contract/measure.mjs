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
 * 2026-12-18: the stage's measure was a hand script per round, its roots, legs and projects typed in each time; then a
 * script per library (derive, self, second, round), each read twice where once would have shown it under the bar.
 * 2026-12-19 (report 73d2c0c5): a whole-stage re-measure was planned while one project's last reading sat well under
 * the bar, so the stage could not exit whatever the others read.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { legArgs, roundArgs, stepFailed } from './eval.mjs';
import { MEASURES } from '../shared/status.mjs';
import { temp } from '../shared/worktree.mjs';

const req = createRequire(import.meta.url);
const TOOLKIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const LEGS = { self: (p, jobs) => legArgs(p, 'self', jobs), 'self-twice': (p, jobs) => legArgs(p, 'self', jobs, '--twice'), second: (p, jobs) => legArgs(p, 'second', jobs) };
// the stage whose exit the self and second legs are, the one the share and the verdict are read under
export const STAGE = Object.keys(MEASURES).find((k) => MEASURES[k].target && MEASURES[k].legs.join() === 'self,second');
export const USAGE = 'usage: measure.mjs --root <dir> --projects <label,label…> [--legs self,second | self-twice,second] [--jobs N] [--out <dir>] [--anyway]';
// the refusal's first line, read by bin/train (train.mjs readMeasure) as a measure waiting on these projects
export const waitLine = (ps) => `measure: waits on ${ps.join(', ')}: a whole-stage re-measure waits on their fronts`;
const hhmm = (d) => d.toTimeString().slice(0, 5);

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

/* A step as a child: node <args> from `cwd` (the pinned tree) under the root, its output appended to `log`; → its exit code. */
export const runStep = (root, cwd = TOOLKIT, kids = new Set()) => (args, log) => new Promise((res) => {
  const fd = fs.openSync(log, 'a');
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

/* Every project measured, side by side. layout(label) → its layout or { error }; refusal(label) → why this checkout may
   not write it, or nothing; run(args, log) → a promise of its exit code; stale(label, layout) → its stale contracts (none:
   no derive; not given: derive always); meetsOf(label) → a promise of status.mjs meets(STAGE, [label]) ({ ok, rows, bars });
   say(line) to the terminal. → 0, 1 or 2. */
export async function measureAll({ root, projects, legs, jobs, out, anyway = false }, { layout, refusal, run, stale = null, meetsOf, say = console.log, now = () => new Date() }) {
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
  let failed = false;
  const tell = (l) => { line(l); say(`measure: ${l}`); };
  // (each project's chain on its own: its share is read the moment its round ends, whatever the others are at)
  await Promise.all(projects.map(async (p) => { try {
    let stopped = null, own = false;
    const steps = async (list) => { for (const s of list) {
      if (stopped || s.skip) { line(`${p} ${s.name} skipped: ${stopped || s.skip}`); continue; }
      const t = Date.now(), rc = await run(s.args, path.join(out, `${p}-${s.name}.log`));
      line(`${p} ${s.name} rc ${rc} ${Math.round((Date.now() - t) / 1000)}s${rc === 1 && !s.failed(1) ? ` (${s.one})` : ''}`);
      if (s.failed(rc)) { failed = true; own = true; if (s.prep) stopped = `${s.name} ended ${rc}, and eval refuses what it leaves stale`; }
    } };
    const share = async () => { try { const m = await meetsOf(p), r = m.rows[0]; return { ...m, bar: !!m.bars[0], shown: `panel ${r[1]}, held-out ${r[2]}`, why: r[5] }; }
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
  say(`measure: ${failed ? 'a step failed' : 'no step failed'}: ${done}`);
  return failed ? 1 : 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) {
  const argv = process.argv.slice(2);
  const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv.splice(i, 2)[1] : undefined; };
  const o = optionsOf({ root: opt('--root'), projects: opt('--projects'), legs: opt('--legs'), jobs: opt('--jobs'), out: opt('--out'), rest: argv });
  if (o.error) { console.error(o.error); process.exit(2); }
  // (set before the layouts and the guard are read: both read the root at call time, as each step does)
  process.env.TOOLKIT_PROJECTS_ROOT = o.root;
  const P = req('../snapshot/projects.cjs'), { labelRefusal } = req('../shared/trial.cjs');
  // (pinned before anything is read: the derive check, the steps and the verdict all read the one commit; a refusal
  // after it costs one tree, removed at exit; the children are stopped on a signal before the tree goes)
  const pin = pinTree(TOOLKIT), kids = new Set();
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
  const run = runStep(o.root, pin.dir, kids);
  process.exitCode = await measureAll(o, { layout: (p) => P.layout(null, p), refusal: labelRefusal, run, stale: (p, w) => E.staleContracts(w.paths.components), meetsOf });
}
