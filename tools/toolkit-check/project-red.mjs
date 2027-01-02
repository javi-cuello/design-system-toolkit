#!/usr/bin/env node
/*
 * A project-data step's red, judged: the one owner of whether a red read from a project's own data is this change's or
 * the project's (bin/check-lib.sh project_bad calls it from the per-project steps). The step is run again, alone, on
 * main's toolkit over the same project: this tree's merge base with origin/main (else main), as the stored-specs and
 * offline Figma steps take it, which in bin/land's integration worktree is main before the batch; at main's own tip, the
 * commit TOOLKIT_CHECK_BASE names (checkBase). Checked out in a
 * temporary worktree with the main checkout's installs linked (worktree.mjs temp), run as `bin/check --step`.
 *
 *   Red there too, with the same failure lines: the project's own red. Said, naming the
 *     project, the step and the project's commit, and never a block (exit 0; 3 when this tree is main's toolkit itself, so nothing ran beside it).
 *   Green there: run once more here, alone. Red again, or not run to its end: this change's, a block (exit 1). Green: passed,
 *     and said, its first red still shown (exit 4): a wait missed under load fell a land, and leaves main's tip untagged.
 *   A failure line main does not print, main skipping it, or main unable to run it: this change's, or not judged, so a
 *     block (exit 1), said why.
 *
 * Lines are compared with the trees' folders, temp folders, clock times, durations and stack frames taken out, so
 * only what the step found is compared (a real run's build log printed each, 2026-12-11). A line that carries something else that varies from run to run reads as new, and blocks: the safe way.
 * 2026-12-11: one project's own page list, a store it had not re-delivered, was red on main and refused every unrelated
 * toolkit land.
 *
 *   node tools/toolkit-check/project-red.mjs <repo> <step function> [<argument>…]   < this tree's failure detail
 *   node tools/toolkit-check/project-red.mjs --record <repo> <step function> <green|skip|red> [<argument>…]   < its detail
 *
 * Over a land's frozen reference copies, main's run is not needed where the base's tree left a record of the same red
 * over the same copies (record, recorded: project-separation PS3): said with the record's time. Any other record (green,
 * skipped, a different red) is run again on main, so a record only spares a re-run, never blocks.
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
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { temp } from '../shared/worktree.mjs';
import { checkBase } from '../shared/gate-base.mjs';
import { endsWithMe } from '../shared/owned-run.mjs';
import { stepLeftMs } from './ceiling.mjs';

// the same ceiling a step has in the scheduler (check-parallel.mjs, its override included) and in bin/land's re-run; a
// thirtieth of it (a minute of 30) is kept to stop main's run and clean up before the scheduler kills the step
const CEILING = +process.env.TOOLKIT_CHECK_STEP_CEILING_MS || 1800000;
const MARGIN = CEILING / 30;
const tryGit = (dir, ...a) => { try { return execFileSync('git', ['-C', dir, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 256 * 1024 * 1024 }).trim(); } catch { return ''; } };
const rawGit = (dir, ...a) => { try { return execFileSync('git', ['-C', dir, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 256 * 1024 * 1024 }); } catch { return ''; } };
const real = (p) => { try { return fs.realpathSync(p); } catch { return p; } };

/* The records (project-separation PS3): each per-project step's result over a frozen reference copy, kept by the run
   that made it, keyed by that run's toolkit tree, the step, its arguments (the frozen root, and a path in it, under a placeholder) and the
   frozen root's content. A land's integration tree becomes main's on its push, so the next land finds its base's record and
   judges a red against it with no re-run; a base with none is run as before, and its run records itself (it is a
   bin/check too). Kept under ~/.toolkit/project-red (TOOLKIT_PROJECT_RED_RECORDS), each for KEEP_DAYS. */
const RECORDS = () => process.env.TOOLKIT_PROJECT_RED_RECORDS || path.join(os.homedir(), '.toolkit', 'project-red');
// chosen: two weeks, longer than any branch is judged against one base in this repo's lands (a base a fortnight old reruns)
const KEEP_DAYS = 14;
const sha1 = (x) => createHash('sha1').update(x).digest('hex');
/* The frozen root this step judges in (bin/check-lib.sh judged_in: TOOLKIT_PROJECTS_ROOT, a trial.cjs freeze, given as
   the step's last argument), else null: a step over a live or stand-in root is never recorded nor looked up. */
function frozenRoot(args) {
  const r = process.env.TOOLKIT_PROJECTS_ROOT;
  return r && args.length && args[args.length - 1] === r && fs.existsSync(path.join(r, '.git', 'toolkit-frozen.json')) ? r : null;
}
/* A frozen root's content: every file the freeze took (each label's folder, its _repos, its stores) and the roots file
   beside it, the root taken out of those that name it (a context document, a routing, the roots file), so two lands'
   freezes of the same copies, re-derived alike, key the same, and a change to any file a step may read keys apart (the
   review of PS3: a label's folder alone missed its code repos under _repos and the roots file). Kept in the root's .git
   once made (a step per label asks it). null when the root has no commit. */
export function rootKey(root) {
  const kept = path.join(root, '.git', 'toolkit-root-key');
  try { const k = fs.readFileSync(kept, 'utf8'); if (/^[0-9a-f]{40}$/.test(k)) return k; } catch { /* not made yet */ }
  // (-z, never trimmed: a name git would quote, or a file's trailing space, read as it is)
  const ls = rawGit(root, 'ls-tree', '-r', '-z', '--full-tree', 'HEAD');
  if (!ls) return null;
  const forms = [...new Set([root, real(root)])].sort((x, y) => y.length - x.length);
  const out = (text) => { for (const f of forms) text = text.split(f).join('<root>'); return text; };
  const naming = new Set(rawGit(root, 'grep', '-l', '-z', '--full-name', '-F', ...forms.flatMap((f) => ['-e', f]), 'HEAD').split('\0').filter(Boolean).map((l) => l.replace(/^HEAD:/, '')));
  let roots = ''; try { roots = out(fs.readFileSync(`${root}.roots`, 'utf8')); } catch { /* none beside it */ }
  const key = sha1(ls.split('\0').filter(Boolean).map((l) => {
    const [meta, file] = l.split('\t');
    return naming.has(file) ? `${meta.split(' ').slice(0, 2).join(' ')} ${sha1(out(rawGit(root, 'show', `HEAD:${file}`)))}\t${file}` : l;
  }).join('\0') + `\0roots\t${sha1(roots)}`);
  // (written whole, then moved in: a step beside it never reads half a key)
  try { const tmp = `${kept}.${process.pid}`; fs.writeFileSync(tmp, key); fs.renameSync(tmp, kept); } catch { /* read-only: made again next time */ }
  return key;
}
/* The record's file for a toolkit tree, or null where none can be kept (no frozen root, no copy of the label). */
function recordFile(tree, fn, args) {
  const root = frozenRoot(args), ck = root && rootKey(root);
  return ck ? path.join(RECORDS(), `${sha1(JSON.stringify([tree, fn, args.map((a) => (a === root || a.startsWith(`${root}/`) ? `<root>${a.slice(root.length)}` : a)), ck]))}.json`) : null;
}
/* This tree's run of a step, recorded (bin/check-lib.sh call_step, after each step): its outcome (green, skip, red), and
   for a red its detail and whole output, which a later judge compares. A tree with uncommitted changes is not one a
   later base can be, so it is not recorded. Returns why not, or ''. */
export function record(repo, fn, args, outcome, detail = '', whole = '') {
  if (!frozenRoot(args)) return 'not over a frozen root';
  // (a root a step wrote into reads apart from its commit, which the key names: neither recorded nor looked up)
  if (tryGit(frozenRoot(args), 'status', '--porcelain')) return 'a step wrote into the frozen root, so it no longer reads as its commit';
  if (tryGit(repo, 'status', '--porcelain')) return 'uncommitted changes';
  // (the tree the step ran on: HEAD as call_step found it, never one a lander moved under the step, the review of PS3)
  const head = tryGit(repo, 'rev-parse', 'HEAD');
  if (process.env.TOOLKIT_RECORD_HEAD && head !== process.env.TOOLKIT_RECORD_HEAD) return 'the tree moved during the step';
  const tree = tryGit(repo, 'rev-parse', 'HEAD^{tree}'), f = tree && recordFile(tree, fn, args);
  if (!f) return 'the frozen root has no commit';
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = `${f}.${process.pid}`;
  fs.writeFileSync(tmp, JSON.stringify({ at: new Date().toISOString(), outcome, detail, whole, dirs: [repo, process.env.TOOLKIT_PROJECTS_ROOT, path.dirname(process.env.TOOLKIT_PROJECTS_ROOT)] }));
  fs.renameSync(tmp, f);
  const old = Date.now() - KEEP_DAYS * 86400000;
  for (const n of fs.readdirSync(path.dirname(f))) { const p = path.join(path.dirname(f), n); try { if (fs.statSync(p).mtimeMs < old) fs.rmSync(p, { force: true }); } catch { /* gone: another run pruned it */ } }
  return '';
}
/* The base tree's record of this step over this copy, or null. */
function recorded(repo, base, fn, args) {
  const root = frozenRoot(args);
  if (!root || tryGit(root, 'status', '--porcelain')) return null;
  const tree = tryGit(repo, 'rev-parse', `${base}^{tree}`), f = tree && recordFile(tree, fn, args);
  try { return f ? JSON.parse(fs.readFileSync(f, 'utf8')) : null; } catch { return null; }
}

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
      // the page-structure step's header names where the project was read (its commit, a judged copy, a frozen root), never
      // a finding: two runs over one copy say it two ways (a land of PS3, 2026-12-15: main said the sha, the branch "as frozen")
      l = l.replace(/^(\S+) (at [0-9a-f]{7,}( with uncommitted changes)?|as judged above|as frozen for this run), its site built from this tree$/, '$1 <read at>, its site built from this tree');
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
    let c, out = '', timedOut = false;
    const kill = () => { if (c?.pid) try { process.kill(-c.pid, 'SIGKILL'); } catch { /* gone */ } };
    const letGo = endsWithMe(kill);
    c = spawn(cmd, argv, { cwd, env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
    c.stdout.setEncoding('utf8'); c.stderr.setEncoding('utf8');
    c.stdout.on('data', (d) => { out += d; }); c.stderr.on('data', (d) => { out += d; });
    const timer = setTimeout(() => { timedOut = true; kill(); }, timeout);
    const end = (code, error) => { clearTimeout(timer); letGo(); resolve({ code, out, error }); };
    c.on('error', (e) => end(null, e.message));
    // (on exit, not close: a grandchild holding the pipes must not keep the judge waiting past its group's end)
    c.on('exit', (code, signal) => { if (timedOut) { c.stdout.destroy(); c.stderr.destroy(); end(null, 'ETIMEDOUT'); } else c.on('close', () => end(code ?? (signal ? 128 : 1))); });
  });
}

/* The two sides' failure lines compared: the same, each as often, is the project's own red (warn); anything else blocks. */
function compare(repo, args, mineText, theirsText, dirs, at, short) {
  const mine = lines(mineText, dirs), theirs = lines(theirsText, dirs);
  // nothing to compare is never the same red: a step failing silently on both sides could be anything
  if (!mine.size && !theirs.size) return { warn: false, say: `red on ${at} too, but neither side printed a failure line to compare: not judged, so this change's red until shown otherwise${short}` };
  const diff = (a, b) => [...a].flatMap(([l, k]) => Array(Math.max(0, k - (b.get(l) || 0))).fill(l));
  const more = diff(mine, theirs), fewer = diff(theirs, mine);
  if (more.length || fewer.length) return { warn: false, say: `red on ${at} too, but not the same red: ${[more.length && `${more.length} failure line${more.length === 1 ? '' : 's'} not there`, fewer.length && `${fewer.length} of main's not here`].filter(Boolean).join(', ')}: this change's${short}\n${[...more.map((l) => `+ ${l}`), ...fewer.map((l) => `- ${l}`)].slice(0, 8).join('\n')}` };
  return { warn: true, say: `${args[0]}'s own red, ${projectCommit(repo, args)}: the same on ${at}, so not this change's (a warning, not a block; the project fixes it)${short}` };
}

/* The verdict: { warn, say } — warn true only for the project's own red. */
export async function judge(repo, fn, args, detail, full = '') {
  // main's toolkit asked about itself would ask itself again, without end: its own red is plain red
  if (process.env.TOOLKIT_CHECK_ON_BASE) return { warn: false, say: 'not judged: this run is already main\'s toolkit' };
  const { base, bad } = checkBase(repo); // (the commit this tree is judged from)
  if (!base) return { warn: false, say: `not judged: ${bad || 'this tree has no merge base with origin/main'}, so main's toolkit cannot be asked` };
  const at = `main's toolkit at ${base.slice(0, 8)}`;
  // this tree is main's toolkit (main's own check, a branch with nothing of its own): its red is the project's, never re-run
  if (tryGit(repo, 'rev-parse', 'HEAD^{tree}') === tryGit(repo, 'rev-parse', `${base}^{tree}`) && !tryGit(repo, 'status', '--porcelain'))
    return { warn: true, once: true, say: `${args[0]}'s own red, ${projectCommit(repo, args)}: this tree is ${at} itself, so not a change's (a warning, not a block; the project fixes it)` };
  // the base's record of this step over this copy (a land's run left it): the same red there is the project's own, said
  // with no re-run. A record can only spare a re-run, never block: green, skipped or a different red in it is run again
  // on main, as before (the third review of PS3: a record kept 14 days does not hold the machine's Chrome, node or
  // installs, so a green one could refuse every land after an update turned the step red for all)
  const rec = recorded(repo, base, fn, args);
  if (rec && rec.outcome === 'red') {
    const whole = full !== '' && rec.whole !== '';
    const v = compare(repo, args, whole ? full : detail, whole ? rec.whole : rec.detail, [repo, process.env.TOOLKIT_PROJECTS_ROOT, path.dirname(process.env.TOOLKIT_PROJECTS_ROOT), ...rec.dirs], `${at} (its record of ${rec.at.slice(0, 16).replace('T', ' ')}, no re-run)`, whole ? '' : ' (compared on the shortened detail)');
    if (v.warn) return v;
  }
  // what is left of the step's own 30 minutes (check-parallel.mjs kills the step, and this, past it), a minute kept to clean up
  const budget = stepLeftMs();
  if (budget < MARGIN) return { warn: false, say: `not judged: too little of the step's ${Math.round(CEILING / 60000)} minutes is left to run it on ${at}` };
  let t;
  const quiet = console.error; console.error = () => {}; // temp's lines about the installs it links
  try { t = temp(repo, base); } catch (e) { return { warn: false, say: `not judged: ${at} could not be checked out (${String(e.message).split('\n')[0]})` }; } finally { console.error = quiet; }
  const st = fs.mkdtempSync(path.join(os.tmpdir(), 'project-red-'));
  try {
    // (`as`: its state's name; TOOLKIT_CHECK_ON_BASE, so a red in it is plain red and judged no further)
    const stepIn = (dir, timeout, as) => runGroup('sh', [path.join(dir, 'bin', 'check'), '--step', fn, ...args], { cwd: dir, timeout,
      env: { ...process.env, TOOLKIT_CHECK_STATE: path.join(st, as), TOOLKIT_CHECK_RERUN_FILE: '', TOOLKIT_CHECK_ON_BASE: '1', TOOLKIT_CHECK_FULL: path.join(st, `${as}.full`) } });
    const r = await stepIn(t.dir, budget, 's');
    const out = r.out, last = out.trim().split('\n').pop() || '';
    if (r.error) return { warn: false, say: `not judged: ${at} could not run ${fn} (${r.error === 'ETIMEDOUT' ? `past the ${Math.round(budget / 1000)} s left of the step: its whole process group stopped` : r.error}): this change's red until shown otherwise` };
    if (r.code !== 0 && r.code !== 1) return { warn: false, say: `not judged: ${at} could not run ${fn} (exit ${r.code}: ${last}): this change's red until shown otherwise` };
    if (r.code === 0) {
      const skips = (as) => { try { return fs.readFileSync(path.join(st, `${as}.skipped`), 'utf8'); } catch { return ''; } };
      if (skips('s')) return { warn: false, say: `not judged: ${at} skipped ${fn} (${last}), so there is nothing to compare: this change's red until shown otherwise` };
      const left = stepLeftMs(), red = { warn: false, say: `green on ${at}: this change's red` };
      if (left < MARGIN) return { ...red, say: `${red.say} (too little of its time is left to run it once more)` };
      const twice = await stepIn(repo, left, 'again');
      if (twice.code !== 0 || skips('again')) return { ...red, say: `${red.say}, ${twice.error ? 'not run to its end when run once more' : twice.code === 0 ? 'skipped when run once more' : 'and red again when run once more'}` };
      return { warn: false, passed: true, say: `green on ${at}, and green here when run once more: red by chance, so not held against this change. What it said first:` };
    }
    // the step's whole output where main's toolkit kept it (TOOLKIT_CHECK_FULL, written by its project_bad); a main
    // from before that prints only its shortened detail, so the shortened detail is compared, said
    let theirsFull = null; try { theirsFull = fs.readFileSync(path.join(st, 's.full'), 'utf8'); } catch { /* an older main */ }
    // (a step whose detail is its whole output passes none: then the details are compared, which is the whole)
    const whole = theirsFull !== null && full !== '' && theirsFull !== '';
    // (why main wrote none: a main from before the whole-output compare, or main's step failing through plain bad)
    const keeps = /> "\$TOOLKIT_CHECK_FULL"/.test(fs.readFileSync(path.join(t.dir, 'bin', 'check-lib.sh'), 'utf8'));
    const short = theirsFull === null && full !== '' ? ` (compared on the shortened detail: ${keeps ? `${fn} on ${at} failed outside project_bad, so it kept no whole output` : `${at} is from before the whole-output compare`})` : '';
    return compare(repo, args, whole ? full : detail, whole ? theirsFull : out, [repo, t.dir, process.env.TOOLKIT_PROJECTS_ROOT], at, short);
  } finally {
    fs.rmSync(st, { recursive: true, force: true });
    t.remove();
  }
}

export async function cli(argv) {
  // `--record <repo> <function> <green|skip|red> <argument>…   < the detail`, the whole in TOOLKIT_CHECK_WHOLE: call_step's
  // record of the step just run; a record not kept is said on stderr, never a failure of the step
  if (argv[0] === '--record') {
    const [, repo, fn, outcome, ...args] = argv;
    let detail = '', whole = '';
    if (outcome === 'red') { try { detail = fs.readFileSync(0, 'utf8'); } catch { /* none */ } try { whole = process.env.TOOLKIT_CHECK_WHOLE ? fs.readFileSync(process.env.TOOLKIT_CHECK_WHOLE, 'utf8') : ''; } catch { /* none */ } }
    let why; try { why = record(path.resolve(repo), fn, args, outcome, detail, whole); } catch (e) { why = String(e.message).split('\n')[0]; }
    // (an uncommitted tree said once a freeze: a land's tree is never one, so a later land would re-run unseen)
    const once = why === 'uncommitted changes' && process.env.TOOLKIT_PROJECTS_ROOT && path.join(process.env.TOOLKIT_PROJECTS_ROOT, '.git', 'toolkit-unrecorded');
    if (once) { try { fs.writeFileSync(once, '', { flag: 'wx' }); console.error(`  no result recorded for later lands over this freeze: ${repo} has uncommitted changes`); } catch { /* said already */ } }
    else if (why && why !== 'not over a frozen root') console.error(`  ${fn}: its result not recorded for later lands (${why})`);
    return 0;
  }
  const [repo, fn, ...args] = argv;
  if (!repo || !fn) { console.error('usage: project-red.mjs <repo> <step function> [<argument>…]   < the failure detail\n       project-red.mjs --record <repo> <step function> <green|skip|red> [<argument>…]   < its detail'); return 2; }
  let detail = ''; try { detail = fs.readFileSync(0, 'utf8'); } catch { /* no input */ }
  let full = ''; try { full = process.env.TOOLKIT_CHECK_WHOLE ? fs.readFileSync(process.env.TOOLKIT_CHECK_WHOLE, 'utf8') : ''; } catch { /* none */ }
  const v = await judge(path.resolve(repo), fn, args, detail, full);
  console.log(v.say);
  // (3: a warning with nothing run beside it, a red seen once, which bin/check-lib.sh project_bad never keeps for later lands)
  return v.passed ? 4 : v.warn ? (v.once ? 3 : 0) : 1;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) process.exitCode = await cli(process.argv.slice(2));
