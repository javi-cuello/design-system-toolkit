#!/usr/bin/env node
/*
 * A project-data step's red, judged: the one owner of whether a red read from a project's own data is this change's or
 * the project's (bin/check-lib.sh project_bad calls it from the per-project steps). The step is run again, alone, on
 * main's toolkit over the same project: this tree's merge base with origin/main (else main), as the stored-specs and
 * offline Figma steps take it, which in bin/land's integration worktree is main before the batch. Checked out in a
 * temporary worktree with the main checkout's installs linked (worktree.mjs temp), run as `bin/check --step`.
 *
 *   Red there too, with the same failure lines: the project's own red. Said, naming the
 *     project, the step and the project's commit, and never a block (exit 0).
 *   Green there, a failure line main does not print, main skipping it, or main unable to run it: this change's, or not
 *     judged, so a block (exit 1), said why.
 *
 * Lines are compared with the trees' folders, temp folders, clock times, durations and stack frames taken out, so
 * only what the step found is compared (a real run's build log printed each, 2026-12-11). A line that carries something else that varies from run to run reads as new, and blocks: the safe way.
 * 2026-12-11: one project's own page list, a store it had not re-delivered, was red on main and refused every unrelated
 * toolkit land.
 *
 *   node tools/toolkit-check/project-red.mjs <repo> <step function> [<argument>…]   < this tree's failure detail
 *
 * The step's whole output, not its shortened detail, is compared where both sides keep it (TOOLKIT_CHECK_WHOLE here,
 * TOOLKIT_CHECK_FULL on main's run): a regression above a last-lines window is still seen. The failure lines must be
 * the same, each as often: a line more or a line fewer blocks (fewer may be a check dropped). Main's toolkit from
 * before this judge keeps no whole output; its shortened detail is compared then, and said.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { temp } from '../shared/worktree.mjs';

// the same ceiling a step has in the scheduler (check-parallel.mjs, its override included) and in bin/land's re-run; a
// thirtieth of it (a minute of 30) is kept to stop main's run and clean up before the scheduler kills the step
const CEILING = +process.env.TOOLKIT_CHECK_STEP_CEILING_MS || 1800000, MARGIN = CEILING / 30;
const tryGit = (dir, ...a) => { try { return execFileSync('git', ['-C', dir, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; } };
const real = (p) => { try { return fs.realpathSync(p); } catch { return p; } };

/* A step's failure lines as a set: folders and times out, blank lines and the step's own result line dropped. */
export function lines(text, dirs = []) {
  return list(text, dirs).reduce((m, l) => m.set(l, (m.get(l) || 0) + 1), new Map());
}
/* A folder where it stands as a whole path: not inside another name (a full stop ends a sentence, not a name, unless a name
   character follows it). Linux's temp folder is /tmp and mktemp's is
   /tmp/tmp.XXXX, so a plain substring swap made "<tmp><tmp>.XXXX", whose random name was then kept (CI, 2026-12-11). */
const pathAt = (d) => new RegExp(String.raw`(?<![\w.~-])` + d.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + String.raw`(?![\w~-]|\.[\w~-])`, 'g');
/* The same lines, each as often as printed. */
function list(text, dirs = []) {
  const subs = [...new Set(dirs.filter(Boolean).flatMap((d) => [d, real(d)]))].sort((a, b) => b.length - a.length);
  const tmp = [...new Set([os.tmpdir(), real(os.tmpdir())])].sort((a, b) => b.length - a.length);
  return String(text || '').split('\n')
    // the step's own result line, and a stack trace's frames (the code's place, never what the step found)
    .filter((l) => !/\s(ok|FAIL|warn|skip) \(\d+s\)$/.test(l) && !/^\s*(at\s.*:\d+:\d+\)?|Stack trace:)\s*$/.test(l))
    // progress, never a failure: a docs build waiting on the engine's lock, a build's pure progress line (timings, "Collecting build
    // info", "Building static entrypoints", "built in Nms", "mode:") that reports no problem; a line with a count ("12 page(s) built") or a
    // problem word stays a finding (two runs of one red print them differently)
    .filter((l) => !/^\s*docs build: another build holds the engine; waiting\s*$/.test(l) && !(/^\s*\d\d:\d\d:\d\d \[(build|vite)\] (Collecting build info|Building static entrypoints|mode:|[\w.:\/\s-]*\bbuilt in \d)/.test(l) && !/error|fail|✗|warn|unexpected|cannot|invalid|not found/i.test(l))).map((l) => {
      for (const d of subs) l = l.replace(pathAt(d), '<toolkit>');
      for (const d of tmp) l = l.replace(pathAt(d), '<tmp>');
      // a temp folder's random name, a clock time, a duration in a build log's own forms ("(4s)", "in 74ms"): never a
      // value a step finds ("150ms, expected 200ms" stays)
      return l.replace(/<tmp>\/[^\s/]+/g, '<tmp>/…').replace(/\b\d{1,2}:\d{2}:\d{2}(\.\d+)?\b/g, '<time>')
        .replace(/\(\d+(\.\d+)?m?s\)|\bin \d+(\.\d+)?\s?m?s\b/g, '<took>').trim();
    }).filter(Boolean);
}

/* The project's commit, from the first argument that is a folder (its home or store), else its home by label. */
function projectCommit(repo, args) {
  let dir = args.slice(1).find((a) => path.isAbsolute(a) && fs.existsSync(a));
  if (!dir) { try { dir = createRequire(import.meta.url)(path.join(repo, 'tools', 'snapshot', 'projects.cjs')).homeOf(args[0]); } catch { /* none */ } }
  const sha = dir && tryGit(dir, 'rev-parse', '--short=11', 'HEAD');
  if (!sha) return 'at a commit not known (no git repo found for it)';
  return `at its commit ${sha}${tryGit(dir, 'status', '--porcelain') ? ', with uncommitted changes' : ''}`;
}

/* A command in a process group of its own, its output kept; past `timeout` the whole group is killed, as check-parallel.mjs
   kills a step's: killing `sh` alone left main's node and Chrome running while their tree was removed (review,
   2026-12-11). A signal that ends this judge stops the group too. { code, out, error } */
function runGroup(cmd, argv, { cwd, env, timeout }) {
  return new Promise((resolve) => {
    let out = '', timedOut = false;
    const c = spawn(cmd, argv, { cwd, env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
    const kill = () => { try { process.kill(-c.pid, 'SIGKILL'); } catch { /* gone */ } };
    const onSignal = () => { kill(); process.exit(1); };
    process.once('SIGTERM', onSignal); process.once('SIGINT', onSignal);
    c.stdout.setEncoding('utf8'); c.stderr.setEncoding('utf8');
    c.stdout.on('data', (d) => { out += d; }); c.stderr.on('data', (d) => { out += d; });
    const timer = setTimeout(() => { timedOut = true; kill(); }, timeout);
    const end = (code, error) => { clearTimeout(timer); process.off('SIGTERM', onSignal); process.off('SIGINT', onSignal); resolve({ code, out, error }); };
    c.on('error', (e) => end(null, e.message));
    // (on exit, not close: a grandchild holding the pipes must not keep the judge waiting past its group's end)
    c.on('exit', (code, signal) => { if (timedOut) { c.stdout.destroy(); c.stderr.destroy(); end(null, 'ETIMEDOUT'); } else c.on('close', () => end(code ?? (signal ? 128 : 1))); });
  });
}

/* The verdict: { warn, say } — warn true only for the project's own red. */
export async function judge(repo, fn, args, detail, full = '') {
  // main's toolkit asked about itself would ask itself again, without end: its own red is plain red
  if (process.env.TOOLKIT_CHECK_ON_BASE) return { warn: false, say: 'not judged: this run is already main\'s toolkit' };
  const base = tryGit(repo, 'merge-base', 'HEAD', 'origin/main') || tryGit(repo, 'merge-base', 'HEAD', 'main');
  if (!base) return { warn: false, say: 'not judged: this tree has no merge base with origin/main, so main\'s toolkit cannot be asked' };
  const at = `main's toolkit at ${base.slice(0, 8)}`;
  // this tree is main's toolkit (main's own check, a branch with nothing of its own): its red is the project's, never re-run
  if (tryGit(repo, 'rev-parse', 'HEAD^{tree}') === tryGit(repo, 'rev-parse', `${base}^{tree}`) && !tryGit(repo, 'status', '--porcelain'))
    return { warn: true, say: `${args[0]}'s own red, ${projectCommit(repo, args)}: this tree is ${at} itself, so not a change's (a warning, not a block; the project fixes it)` };
  // what is left of the step's own 30 minutes (check-parallel.mjs kills the step, and this, past it), a minute kept to clean up
  const started = +process.env.TOOLKIT_STEP_STARTED || 0, budget = (started ? CEILING - (Date.now() - started * 1000) : CEILING) - MARGIN;
  if (budget < MARGIN) return { warn: false, say: `not judged: too little of the step's ${Math.round(CEILING / 60000)} minutes is left to run it on ${at}` };
  let t;
  const quiet = console.error; console.error = () => {}; // temp's lines about the installs it links
  try { t = temp(repo, base); } catch (e) { return { warn: false, say: `not judged: ${at} could not be checked out (${String(e.message).split('\n')[0]})` }; } finally { console.error = quiet; }
  const st = fs.mkdtempSync(path.join(os.tmpdir(), 'project-red-'));
  try {
    let say0 = '';
    const r = await runGroup('sh', [path.join(t.dir, 'bin', 'check'), '--step', fn, ...args], { cwd: t.dir, timeout: budget,
      env: { ...process.env, TOOLKIT_CHECK_STATE: path.join(st, 's'), TOOLKIT_CHECK_RERUN_FILE: '', TOOLKIT_CHECK_ON_BASE: '1', TOOLKIT_CHECK_FULL: path.join(st, 'full') } });
    const out = r.out, last = out.trim().split('\n').pop() || '';
    if (r.error) return { warn: false, say: `not judged: ${at} could not run ${fn} (${r.error === 'ETIMEDOUT' ? `past the ${Math.round(budget / 1000)} s left of the step: its whole process group stopped` : r.error}): this change's red until shown otherwise` };
    if (r.code !== 0 && r.code !== 1) return { warn: false, say: `not judged: ${at} could not run ${fn} (exit ${r.code}: ${last}): this change's red until shown otherwise` };
    if (r.code === 0) {
      let skipped = ''; try { skipped = fs.readFileSync(path.join(st, 's.skipped'), 'utf8'); } catch { /* none */ }
      if (skipped) return { warn: false, say: `not judged: ${at} skipped ${fn} (${last}), so there is nothing to compare: this change's red until shown otherwise` };
      return { warn: false, say: `green on ${at}: this change's red` };
    }
    // the step's whole output where main's toolkit kept it (TOOLKIT_CHECK_FULL, written by its project_bad); a main
    // from before that prints only its shortened detail, so the shortened detail is compared, said
    let theirsFull = null; try { theirsFull = fs.readFileSync(path.join(st, 'full'), 'utf8'); } catch { /* an older main */ }
    // (a step whose detail is its whole output passes none: then the details are compared, which is the whole)
    const whole = theirsFull !== null && full !== '' && theirsFull !== '';
    const dirs = [repo, t.dir], mine = lines(whole ? full : detail, dirs), theirs = lines(whole ? theirsFull : out, dirs);
    // (why main wrote none: a main from before the whole-output compare, or main's step failing through plain bad)
    const keeps = /> "\$TOOLKIT_CHECK_FULL"/.test(fs.readFileSync(path.join(t.dir, 'bin', 'check-lib.sh'), 'utf8'));
    const short = theirsFull === null && full !== '' ? ` (compared on the shortened detail: ${keeps ? `${fn} on ${at} failed outside project_bad, so it kept no whole output` : `${at} is from before the whole-output compare`})` : '';
    // nothing to compare is never the same red: a step failing silently on both sides could be anything
    if (!mine.size && !theirs.size) return { warn: false, say: `red on ${at} too, but neither side printed a failure line to compare: not judged, so this change's red until shown otherwise${short}` };
    const diff = (a, b) => [...a].flatMap(([l, k]) => Array(Math.max(0, k - (b.get(l) || 0))).fill(l));
    const more = diff(mine, theirs), fewer = diff(theirs, mine);
    if (more.length || fewer.length) return { warn: false, say: `red on ${at} too, but not the same red: ${[more.length && `${more.length} failure line${more.length === 1 ? '' : 's'} not there`, fewer.length && `${fewer.length} of main's not here`].filter(Boolean).join(', ')}: this change's${short}\n${[...more.map((l) => `+ ${l}`), ...fewer.map((l) => `- ${l}`)].slice(0, 8).join('\n')}` };
    say0 = short;
    return { warn: true, say: `${args[0]}'s own red, ${projectCommit(repo, args)}: the same on ${at}, so not this change's (a warning, not a block; the project fixes it)${say0}` };
  } finally {
    fs.rmSync(st, { recursive: true, force: true });
    t.remove();
  }
}

export async function cli(argv) {
  const [repo, fn, ...args] = argv;
  if (!repo || !fn) { console.error('usage: project-red.mjs <repo> <step function> [<argument>…]   < the failure detail'); return 2; }
  let detail = ''; try { detail = fs.readFileSync(0, 'utf8'); } catch { /* no input */ }
  let full = ''; try { full = process.env.TOOLKIT_CHECK_WHOLE ? fs.readFileSync(process.env.TOOLKIT_CHECK_WHOLE, 'utf8') : ''; } catch { /* none */ }
  const v = await judge(path.resolve(repo), fn, args, detail, full);
  console.log(v.say);
  return v.warn ? 0 : 1;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) process.exitCode = await cli(process.argv.slice(2));
