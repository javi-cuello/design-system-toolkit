#!/usr/bin/env node
/*
 * The integration read: before a branch of merged fixes lands, only the components those fixes touch are read again, from
 * that branch's tree, on trial copies, and each one's differing-row count on the self and second legs is held to a base
 * measure's logs. A count that rose names the branch as worse there; --bisect names the commit that first raised it.
 *
 *   node tools/component-contract/integrate-read.mjs --tree <toolkit tree> --base <log dir> <project>=<component,…>…
 *   node tools/component-contract/integrate-read.mjs --bisect --tree <toolkit tree> --base <log dir> [--onto <ref>] <project>=<component,…>…
 *     [--root <projects root>]   where the projects are (TOOLKIT_PROJECTS_ROOT, else the default root)
 *     [--out <dir>]              where each run keeps its copies and logs, <dir>/<run>/<sha>/ (default
 *                                <default root>/temp/trial/integrate-read: the trial copies' folder, never a real project)
 *
 * At each tree: every project copied by trial.cjs copy() into the run's own folder (kept), its toolkit pin cleared in the
 * copy (a pinned project's token build hands off to its pin, project-check/pin.mjs handOff, and the branch's would never
 * run), then, under that copy, the tree's own derive (write.cjs), tokens (tokens/build.mjs), eval.mjs --self --jobs 4 and
 * eval.mjs --second on the named components only. The count is each component's first "<c>: <c>: … against Figma at N
 * combinations: … K differ" line, the one eval prints per component (named gaps among its K), in a measure's logs as base:
 * <project>-self.log (or <project>-selftwice.log) and <project>-second.log. The rounds ledger is no base: it keeps which
 * components read the same, not each one's differing rows. A base dir without a log or a count for each component and leg
 * is refused before anything is read (exit 2), never compared as "?".
 * Prints "<sha> <project> <component> <leg> <before> → <after>"; a rise is a count above its base, a component with no
 * count now, a count at another number of combinations than its base (said "at A → B combinations": no longer like for
 * like), or a step that failed (said "<step> failed": the eval read what the copy held before it); exit 1 on any rise, 2
 * on a usage error, a base missing or a copy that failed, else 0.
 * --bisect reads again at each first-parent commit of the tree's branch after --onto (origin/main), oldest first, each in
 * a detached worktree removed after it (on an interrupt too), and stops at the first that rose: "first rise at <sha>:
 * <subject>", exit 1.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { CONFIG, pinOf, writePin } = require('../shared/toolkit-pin.cjs');
export const LEGS = { self: ['self', 'selftwice'], second: ['second'] };

/* A component's count in an eval log, its first "<c>: <c>: … at N combinations … K differ" line: { n: K, at: N }, or null. */
export function differ(log, component) {
  const c = component.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = String(log || '').match(new RegExp(`^${c}: ${c}: .*?(?:at (\\d+) combinations.* )?(\\d+) differ`, 'm'));
  return m ? { n: Number(m[2]), at: m[1] === undefined ? null : Number(m[1]) } : null;
}
/* Each component × leg: { project, component, leg, before, after, at, failed, rose }, `before` and `after` counts. A rise
   is a count above its base, no count now, a count at another number of combinations (`at` [base, now]), or a `failed`
   step of the project's; no base is shown "?" (the CLI refuses one before reading). */
export function compare(project, components, baseLog, nowLog, failed = null) {
  return components.flatMap((component) => Object.keys(LEGS).map((leg) => {
    const b = differ(baseLog(leg), component), a = differ(nowLog(leg), component);
    const at = a && b && a.at !== b.at ? [b.at, a.at] : null;
    return { project, component, leg, before: b?.n ?? null, after: a?.n ?? null, at, failed, rose: !a || !!at || !!failed || (b !== null && a.n > b.n) };
  }));
}
export const lineOf = (sha, r) => `${sha} ${r.project} ${r.component} ${r.leg} ${r.before ?? '?'} → ${r.after ?? '?'}` +
  `${r.at ? ` (at ${r.at[0] ?? '?'} → ${r.at[1] ?? '?'} combinations)` : ''}${r.failed ? ` (${r.failed} failed)` : ''}`;
const read = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
/* The base log of a leg: the first of its names found in `dir`. */
const baseOf = (dir, project) => (leg) => LEGS[leg].map((n) => read(path.join(dir, `${project}-${n}.log`))).find(Boolean) || '';
/* What the base dir lacks for these projects and components: a leg's log, or a component's count in it, one line each. */
export function baseProblems(dir, specs) {
  return specs.flatMap(({ project, components }) => Object.keys(LEGS).flatMap((leg) => {
    const log = baseOf(dir, project)(leg);
    if (!log) return [`no ${LEGS[leg].map((n) => `${project}-${n}.log`).join(' or ')} in ${dir}`];
    return components.filter((c) => !differ(log, c)).map((c) => `no ${leg} count for ${c} in ${dir}'s ${project} log`);
  }));
}

/* One tree read, in <out>/<its short sha>/: each project copied there (`copy`, trial.cjs's: { dest, at }) under root/,
   its steps run by `run` (spawnSync's shape) from the tree under that copy, logs beside it. `home(label)`: the project's
   real home, which the copy's at() maps. → { sha, rows }; throws on a copy that failed. */
export function readAt(tree, specs, { base, out, copy, home, run = spawnSync, say = console.log }) {
  const sha = spawnSync('git', ['-C', tree, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).stdout.trim() || 'unknown';
  const at = path.join(out, sha), root = path.join(at, 'root'), rows = [];
  fs.mkdirSync(root, { recursive: true });
  for (const { project, components } of specs) {
    const c = copy(project, { into: root });
    if (pinOf(c.dest)) writePin(path.join(c.dest, CONFIG), ''); // (the copy's own config: the branch's token build runs)
    const env = { ...process.env, TOOLKIT_PROJECTS_ROOT: root };
    const steps = [
      ['derive', ['tools/component-contract/write.cjs', path.join(c.at(home(project)), 'snapshot', 'components')]],
      ['tokens', ['tools/tokens/build.mjs', '--repo', c.dest]],
      ['self', ['tools/component-contract/eval.mjs', '--project', project, '--self', '--jobs', '4', ...components]],
      ['second', ['tools/component-contract/eval.mjs', '--project', project, '--second', ...components]],
    ];
    let failed = null;
    for (const [step, args] of steps) {
      const r = run(process.execPath, args, { cwd: tree, env, encoding: 'utf8', maxBuffer: 1 << 28 });
      const log = path.join(at, `${project}-${step}.log`);
      fs.writeFileSync(log, `${r.stdout || ''}${r.stderr || ''}`);
      if (r.status !== 0) { failed ??= step; say(`${sha} ${project} ${step}: exit ${r.status ?? r.error?.message} (${log})`); }
    }
    for (const r of compare(project, components, baseOf(base, project), (leg) => read(path.join(at, `${project}-${leg}.log`)), failed)) { rows.push(r); say(lineOf(sha, r)); }
  }
  return { sha, rows };
}

/* "<project>=<component,…>" arguments, in order. */
export function specsOf(args) {
  return args.map((a) => { const [project, list] = a.split('='); return { project, components: (list || '').split(',').filter(Boolean) }; });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) {
  const argv = process.argv.slice(2);
  const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv.splice(i, 2)[1] : null; };
  const flag = (k) => { const i = argv.indexOf(k); if (i >= 0) argv.splice(i, 1); return i >= 0; };
  const bisect = flag('--bisect'), tree = opt('--tree'), base = opt('--base'), onto = opt('--onto') || 'origin/main', rootArg = opt('--root'), outArg = opt('--out');
  const specs = specsOf(argv);
  if (!tree || !base || !specs.length || specs.some((s) => !s.project || !s.components.length || s.project.startsWith('-'))) {
    console.error('usage: integrate-read.mjs [--bisect [--onto <ref>]] --tree <toolkit tree> --base <log dir> [--root <projects root>] [--out <dir>] <project>=<component,…>…');
    process.exit(2);
  }
  const lacks = baseProblems(path.resolve(base), specs);
  if (lacks.length) { console.error(`integrate-read: the base cannot be compared with:\n  ${lacks.join('\n  ')}`); process.exit(2); }
  if (rootArg) process.env.TOOLKIT_PROJECTS_ROOT = path.resolve(rootArg);
  const trial = require('../shared/trial.cjs');
  const run = path.join(path.resolve(outArg || path.join(trial.DEFAULT_ROOT, 'temp', 'trial', 'integrate-read')), new Date().toISOString().replace(/[:.]/g, '-'));
  const P = require('../snapshot/projects.cjs');
  const home = (label) => { const w = P.layout(null, label); if (w.error) throw new Error(w.error); return w.projectDir; };
  const once = (t) => readAt(t, specs, { base: path.resolve(base), out: run, copy: trial.copy, home });
  console.log(`integrate-read: copies and logs kept in ${run}`);
  try {
    if (!bisect) process.exit(once(path.resolve(tree)).rows.some((r) => r.rose) ? 1 : 0);
    const shas = spawnSync('git', ['-C', tree, 'rev-list', '--first-parent', '--reverse', `${onto}..HEAD`], { encoding: 'utf8' });
    if (shas.status !== 0) { console.error(`integrate-read: no commits of ${tree} after ${onto}: ${shas.stderr.trim()}`); process.exit(2); }
    let wt = null;
    const drop = () => { if (wt) spawnSync('git', ['-C', tree, 'worktree', 'remove', '--force', wt]); wt = null; }; // not-shared: the worktree just added
    for (const sig of ['SIGINT', 'SIGTERM']) process.once(sig, () => { drop(); process.exit(130); });
    for (const sha of shas.stdout.split('\n').filter(Boolean)) {
      wt = path.join(run, `wt-${sha.slice(0, 12)}`);
      const add = spawnSync('git', ['-C', tree, 'worktree', 'add', '-q', '--detach', wt, sha], { encoding: 'utf8' }); // not-shared: a worktree of the --tree named, under --out; the test names a temp tree
      if (add.status !== 0) { console.error(`integrate-read: no worktree at ${sha}: ${add.stderr.trim()}`); process.exit(2); }
      let rose;
      try { rose = once(wt).rows.some((r) => r.rose); } finally { drop(); }
      if (rose) { console.log(`first rise at ${sha.slice(0, 12)}: ${spawnSync('git', ['-C', tree, 'log', '-1', '--format=%s', sha], { encoding: 'utf8' }).stdout.trim().slice(0, 80)}`); process.exit(1); }
    }
    console.log('no rise on any commit');
    process.exit(0);
  } catch (e) { console.error(`integrate-read: ${e.message}`); process.exit(2); }
}
