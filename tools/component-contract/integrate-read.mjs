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
 * At each tree: every project copied by trial.cjs copy() into the run's own folder (kept), then, under that copy, the
 * tree's own derive (write.cjs), tokens (tokens/build.mjs), eval.mjs --self --jobs 4 and eval.mjs --second on the named
 * components only. The base is a measure's logs: <project>-self.log (or <project>-selftwice.log) and <project>-second.log,
 * each component's first "<c>: <c>: … N differ" line. The rounds ledger is no base: it keeps which components read the
 * same, not each one's differing rows. Prints "<sha> <project> <component> <leg> <before> → <after>"; exit 1 when any
 * count rose or a component has no count now, 2 on a usage error or a copy that failed, else 0.
 * --bisect reads again at each first-parent commit of the tree's branch after --onto (origin/main), oldest first, each in
 * a detached worktree removed after it, and stops at the first that rose: "first rise at <sha>: <subject>", exit 1.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
export const LEGS = { self: ['self', 'selftwice'], second: ['second'] };

/* A component's differing-row count in an eval log: its first "<c>: <c>: … N differ" line, or null. */
export function differ(log, component) {
  const c = component.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = String(log || '').match(new RegExp(`^${c}: ${c}: .* (\\d+) differ`, 'm'));
  return m ? Number(m[1]) : null;
}
/* Each component × leg: { project, component, leg, before, after, rose }. A rise is a count above its base, or no count
   now (a component that did not read); no base is shown "?" and holds nothing. */
export function compare(project, components, baseLog, nowLog) {
  return components.flatMap((component) => Object.keys(LEGS).map((leg) => {
    const before = differ(baseLog(leg), component), after = differ(nowLog(leg), component);
    return { project, component, leg, before, after, rose: after === null || (before !== null && after > before) };
  }));
}
export const lineOf = (sha, r) => `${sha} ${r.project} ${r.component} ${r.leg} ${r.before ?? '?'} → ${r.after ?? '?'}`;
const read = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
/* The base log of a leg: the first of its names found in `dir`. */
const baseOf = (dir, project) => (leg) => LEGS[leg].map((n) => read(path.join(dir, `${project}-${n}.log`))).find(Boolean) || '';

/* One tree read, in <out>/<its short sha>/: each project copied there (`copy`, trial.cjs's: { dest, at }) under root/,
   its steps run by `run` (spawnSync's shape) from the tree under that copy, logs beside it. `home(label)`: the project's
   real home, which the copy's at() maps. → { sha, rows }; throws on a copy that failed. */
export function readAt(tree, specs, { base, out, copy, home, run = spawnSync, say = console.log }) {
  const sha = spawnSync('git', ['-C', tree, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).stdout.trim() || 'unknown';
  const at = path.join(out, sha), root = path.join(at, 'root'), rows = [];
  fs.mkdirSync(root, { recursive: true });
  for (const { project, components } of specs) {
    const c = copy(project, { into: root });
    const env = { ...process.env, TOOLKIT_PROJECTS_ROOT: root };
    const steps = [
      ['derive', ['tools/component-contract/write.cjs', path.join(c.at(home(project)), 'snapshot', 'components')]],
      ['tokens', ['tools/tokens/build.mjs', '--repo', c.dest]],
      ['self', ['tools/component-contract/eval.mjs', '--project', project, '--self', '--jobs', '4', ...components]],
      ['second', ['tools/component-contract/eval.mjs', '--project', project, '--second', ...components]],
    ];
    for (const [step, args] of steps) {
      const r = run(process.execPath, args, { cwd: tree, env, encoding: 'utf8', maxBuffer: 1 << 28 });
      const log = path.join(at, `${project}-${step}.log`);
      fs.writeFileSync(log, `${r.stdout || ''}${r.stderr || ''}`);
      if (r.status !== 0) say(`${sha} ${project} ${step}: exit ${r.status ?? r.error?.message} (${log})`);
    }
    for (const r of compare(project, components, baseOf(base, project), (leg) => read(path.join(at, `${project}-${leg}.log`)))) { rows.push(r); say(lineOf(sha, r)); }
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
    for (const sha of shas.stdout.split('\n').filter(Boolean)) {
      const wt = path.join(run, `wt-${sha.slice(0, 12)}`);
      const add = spawnSync('git', ['-C', tree, 'worktree', 'add', '-q', '--detach', wt, sha], { encoding: 'utf8' }); // not-shared: a worktree of the --tree named, under --out; the test names a temp tree
      if (add.status !== 0) { console.error(`integrate-read: no worktree at ${sha}: ${add.stderr.trim()}`); process.exit(2); }
      let rose;
      try { rose = once(wt).rows.some((r) => r.rose); } finally { spawnSync('git', ['-C', tree, 'worktree', 'remove', '--force', wt]); } // not-shared: the worktree just added
      if (rose) { console.log(`first rise at ${sha.slice(0, 12)}: ${spawnSync('git', ['-C', tree, 'log', '-1', '--format=%s', sha], { encoding: 'utf8' }).stdout.trim().slice(0, 80)}`); process.exit(1); }
    }
    console.log('no rise on any commit');
    process.exit(0);
  } catch (e) { console.error(`integrate-read: ${e.message}`); process.exit(2); }
}
