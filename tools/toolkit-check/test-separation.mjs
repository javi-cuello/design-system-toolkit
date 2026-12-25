#!/usr/bin/env node
/*
 * The separation map (project-separation plan, PS1): every gate path in bin/check and bin/land that reads a project's
 * data, each run by its own command against a stand-in projects root holding projects broken in the way that path reads,
 * and what each does today: whether the broken project blocks a land (the toolkit's own red), is judged against main
 * (project_bad: warned when main is red the same way), is only warned, or is skipped, and how long it took.
 *
 *   node tools/toolkit-check/test-separation.mjs          the assertions: each path does today what the map says
 *   node tools/toolkit-check/test-separation.mjs --map    the map as a table; exit 0 only when every path's stand-in ran
 *   node tools/toolkit-check/test-separation.mjs --live   PS2's exit: a land reads round-trip's reference copies alone,
 *                                                          frozen into one root, each label once; the live projects root a
 *                                                          sentinel whose every context document fails if read
 *   node tools/toolkit-check/test-separation.mjs --privacy PS5's exit: a private copy under any root (the projects root,
 *                                                          a registered root with no public mark, as round-trip-products
 *                                                          is) is never named by its label in a trailer a toolkit tool
 *                                                          writes for a public commit (Figma-shape, Reading,
 *                                                          Reading-cause), nor in the freeze's land line or the reading
 *                                                          gate's lines; a public root's library is, by its label.
 *                                                          Its scope is public commits and their trailers: offline-
 *                                                          figma's other lines are land output, not checked
 *   Any other argument is refused (exit 2): an unknown mode ran the default suite and passed for it.
 *
 * Nothing here reads or writes a live project: TOOLKIT_PROJECTS_ROOT and TOOLKIT_ROUND_TRIP_ROOTS name the stand-in
 * root and roots file, every cache a step keeps under ~/.toolkit is moved into the temp folder, and the stand-in root
 * sits in the temp folder, so projects.cjs privateRoots leaves the default root out. The dashboards step's process
 * table is stood in for (check-services.mjs claims and judge, fed a stand-in service): the real one names live folders.
 * The offline Figma and reading gates read a project only where a land moves their code, so they run in a temporary
 * worktree of this commit with one comment added to each gate's code (worktree.mjs temp, removed after).
 *
 * The plan's belief "every path reaches its data through projects.cjs, so a copy root covers it" is tested at the end:
 * the reaches a copy root alone does not cover are each probed and listed.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { temp } from '../shared/worktree.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const req = createRequire(import.meta.url);
const MODES = ['--map', '--live', '--privacy'], unknown = process.argv.slice(2).filter((a) => !MODES.includes(a));
if (unknown.length || process.argv.length > 3) { console.error(`usage: test-separation.mjs [${MODES.join(' | ')}]${unknown.length ? ` (${unknown.join(' ')} is no mode)` : ''}`); process.exit(2); }
const MAP = process.argv.includes('--map'), LIVE = process.argv.includes('--live'), PRIVACY = process.argv.includes('--privacy');
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'separation-')));
const ROOT = path.join(tmp, 'projects'), ROOTS = path.join(tmp, 'round-trip-roots');
const moved = [];
process.on('exit', () => { for (const t of moved) t.remove(); fs.rmSync(tmp, { recursive: true, force: true }); });

// every place a step reads or writes outside the stand-in root, moved into the temp folder
const ENV = {
  ...process.env,
  TOOLKIT_PROJECTS_ROOT: ROOT, TOOLKIT_ROUND_TRIP_ROOTS: ROOTS,
  TOOLKIT_OFFLINE_FIGMA_CACHE: path.join(tmp, 'cache', 'offline-figma'), TOOLKIT_READING_GATE_CACHE: path.join(tmp, 'cache', 'reading-gate'),
  TOOLKIT_ALIAS_KEY_FILE: path.join(tmp, 'cache', 'alias-key'), TOOLKIT_CHECK_SPECS_CACHE: path.join(tmp, 'cache', 'check-specs'),
  TOOLKIT_UNCLAIMED: path.join(tmp, 'cache', 'unclaimed'), TOOLKIT_CHECK_RERUN_FILE: '', TOOLKIT_PROJECT_RED_RECORDS: path.join(tmp, 'cache', 'project-red'),
};
// (CI out: a land runs on a machine, where a skip is a skip; in CI every skip is a failure)
delete ENV.TOOLKIT_CHECK_ON_BASE; delete ENV.TOOLKIT_WORKTREE; delete ENV.CI;

/* The stand-in projects, each a git repo as a real one is. */
const write = (f, body) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, body); };
const routing = (r) => '```json snapshot-routing\n' + (typeof r === 'string' ? r : JSON.stringify(r)) + '\n```\n';
const LIB = { library: { key: 'ZqZqZqZqZq12', id: 'ZqZqZqZqZq12', roles: ['components'] } };
const STANDINS = {
  // its routing block does not parse, so its layout does not read; a built site and accepted readings on every leg
  unread: {
    'design-system-context.md': '# unread\n\n' + routing('{ not json'),
    'site/index.html': '<!doctype html><title>unread</title>\n',
    'round-trip/accepted.json': JSON.stringify({ figma: { Button: { rows: 1 } }, self: { Button: { rows: 1 } }, browser: { Button: { rows: 1 } } }),
  },
  // its layout reads, and its data is red: a contract that does not parse, a stamped note with no graded change, an
  // audit folder with no record, a Parity table with an rgb() colour, accepted readings on the Figma and self legs
  redlog: {
    'design-system-context.md': '# redlog\n\n' + routing({ files: LIB }),
    'snapshot/changes.json': JSON.stringify([{ at: '2026-12-01', components: { detail: { button: [{ rule: 'R1', what: 'a stamped note' }] } }, grade: { changes: [] } }]),
    // (the index names Button's library, so its red is the broken contract alone, not a settings line a change to how
    // a stored component finds its library moves: the time picker's land, 2026-12-19)
    'snapshot/index.json': JSON.stringify({ components: { button: { name: 'Button', page: 'Button', file: LIB.library.key } } }),
    'snapshot/components/button/figma.json': JSON.stringify({ name: 'Button', type: 'COMPONENT_SET', variants: [{ name: 'Size=md', type: 'COMPONENT' }] }),
    'snapshot/components/button/contract.json': '{ not json\n',
    'audit/.keep': '',
    'site/parity/visual/index.html': '<table class="table diffs"><tr><th>x</th><td>rgb(1, 2, 3)</td></tr></table>\n',
    'round-trip/accepted.json': JSON.stringify({ figma: { Button: { rows: 1 } }, self: { Button: { rows: 1 } } }),
  },
  // its routing names a code repo that is not there
  gonerepo: { 'design-system-context.md': '# gonerepo\n\n' + routing({ repo: path.join(ROOT, 'gonerepo-code'), files: LIB }) },
};
const git = (dir, ...a) => execFileSync('git', ['-C', dir, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
for (const [label, files] of Object.entries(STANDINS)) {
  const repo = path.join(ROOT, label);
  for (const [f, body] of Object.entries(files)) write(path.join(repo, 'figma-design-system', f), body);
  git(repo, 'init', '-q', '-b', 'main');
  git(repo, '-c', 'user.email=t@t', '-c', 'user.name=t', 'add', '-A');
  git(repo, '-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qm', 'stand-in');
}
fs.writeFileSync(ROOTS, '');
const home = (label) => path.join(ROOT, label, 'figma-design-system');

/* A command, its output, exit code and time. */
function run(cmd, argv, { cwd = REPO, env = ENV, timeout = 1800000 } = {}) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    let out = '';
    const c = spawn(cmd, argv, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] });
    const timer = setTimeout(() => c.kill('SIGKILL'), timeout);
    c.stdout.on('data', (d) => { out += d; }); c.stderr.on('data', (d) => { out += d; });
    c.on('close', (code) => { clearTimeout(timer); resolve({ code, out, secs: (Date.now() - t0) / 1000 }); });
  });
}
const read = (f) => { try { return fs.readFileSync(f, 'utf8').trim(); } catch { return ''; } };
/* One bin/check step alone (bin/check --step, as the scheduler runs it): its verdict read from its state files.
   blocks: the step failed (the land's red); judged: a project_bad red judged against main; how: what it did. */
let n = 0;
async function step(fn, args = [], { tree = REPO } = {}) {
  const st = path.join(tmp, 'state', String(n++));
  fs.mkdirSync(path.dirname(st), { recursive: true });
  const r = await run('sh', [path.join(tree, 'bin', 'check'), '--step', fn, ...args], { cwd: tree, env: { ...ENV, TOOLKIT_CHECK_STATE: st } });
  const failed = read(`${st}.failed`), warned = read(`${st}.warned`), skipped = read(`${st}.skipped`);
  // (project_bad's verdict lines, project-red.mjs judge: the project's own red, or this change's, or not judged)
  const judged = /'s own red, |this change's red|^\s*not judged: /m.test(r.out);
  const how = failed ? (judged ? 'red, judged on main: blocks' : 'red: blocks') : warned ? (judged ? 'project_bad: warned, same red on main' : 'warned') : skipped ? 'skip' : /warn \(\d+s\)/.test(r.out) ? 'warned' : 'ok';
  return { ran: r.code === 0 || r.code === 1, blocks: Boolean(failed), how, secs: r.secs, out: r.out };
}
/* A node snippet under the stand-in environment, its last line JSON. */
async function snippet(code, { cwd = REPO } = {}) {
  const r = await run(process.execPath, ['--input-type=module', '-e', code], { cwd });
  let v = null; try { v = JSON.parse(r.out.trim().split('\n').pop()); } catch { /* none */ }
  return { ran: r.code === 0 && v !== null, v, secs: r.secs, out: r.out };
}
const url = (rel) => JSON.stringify(new URL(rel, `file://${REPO}/`).href);

/* A temporary worktree of this commit whose gate code differs from its base by one comment, so the gate reads the
   projects: the offline Figma gate reads them only where the drawing code moved, the reading gate where its readers did. */
let movedTree = null;
function movedDir() {
  if (movedTree) return movedTree;
  const sha = git(REPO, 'rev-parse', 'HEAD');
  const quiet = console.error; console.error = () => {};
  let t; try { t = temp(REPO, sha); } finally { console.error = quiet; }
  moved.push(t);
  // (projects.cjs too: the browser read's code holds it, so the reading gate judges the projects then: 2026-12-14, a change
  // to projects.cjs alone turned the gate red over one project's unreadable routing)
  for (const f of ['tools/component-contract/offline-figma.mjs', 'tools/component-contract/eval.mjs', 'tools/snapshot/projects.cjs']) fs.appendFileSync(path.join(t.dir, f), '\n// the separation map: a stand-in change to this gate\'s code\n');
  return (movedTree = t.dir);
}

/* …and one whose drawing code is broken: drawLibrary throws for every library, so the offline step must still refuse the
   land, its stand-ins' broken data aside (the review of PS2's first cut, High: a skip must never pass a broken change). */
function brokenDir() {
  const sha = git(REPO, 'rev-parse', 'HEAD');
  const quiet = console.error; console.error = () => {};
  let t; try { t = temp(REPO, sha); } finally { console.error = quiet; }
  moved.push(t);
  const f = path.join(t.dir, 'tools/component-contract/offline-figma.mjs'), src = fs.readFileSync(f, 'utf8');
  const head = 'export async function drawLibrary(label, { only = null, toFigma = null } = {}) {';
  if (!src.includes(head)) throw new Error('the separation map: drawLibrary\'s head moved; update brokenDir');
  fs.writeFileSync(f, src.replace(head, head + " throw new Error('the separation map: a stand-in break in the drawing code');"));
  return t.dir;
}

/* …and one whose projects.cjs cannot read one project's layout that its base reads: a red of this change's alone, which the
   reading gate must still refuse, the stand-ins' own unreadable data aside (PS2 review, 2026-12-15: the map's row for the
   gate had turned from "red: blocks" to "skip", and nothing showed a head-only red still blocked). */
function headUnreadDir() {
  const sha = git(REPO, 'rev-parse', 'HEAD');
  const quiet = console.error; console.error = () => {};
  let t; try { t = temp(REPO, sha); } finally { console.error = quiet; }
  moved.push(t);
  const f = path.join(t.dir, 'tools/snapshot/projects.cjs'), src = fs.readFileSync(f, 'utf8');
  const head = /^function layout\(projectsDir, label\) \{\n/m;
  if (!head.test(src)) throw new Error('the separation map: layout\'s head moved; update headUnreadDir');
  fs.writeFileSync(f, src.replace(head, (m) => `${m}  if (label === 'redlog') return { error: 'the separation map: this change reads no layout for it' };\n`));
  return t.dir;
}

/* Where a path is: its file and the line a pattern first matches, read now, so the map never names a moved line. */
function at(rel, re) {
  const src = fs.readFileSync(path.join(REPO, rel), 'utf8'), m = re.exec(src);
  return `${rel.startsWith('bin/') ? rel : path.basename(rel)}:${m ? src.slice(0, m.index).split('\n').length : '?'}`;
}
/* The map: one row per path. `blocks` is what each does today, asserted without --map. */
const PATHS = [
  { where: at('bin/check', /^s_services\(\) \{/m), step: 's_services', reads: 'audit folders; process table', via: 'projects.cjs + ps', standin: 'unread',
    blocks: false, how: 'warned',
    run: async () => {
      // (the process table stood in: a service serving the stand-in's audit folder, judged as the step judges it)
      const s = await snippet(`import { claims, judge } from ${url('tools/figma-audit/check-services.mjs')};
        const { wanted, broken } = claims(); const r = judge([{ data: ${JSON.stringify(path.join(home('unread'), 'audit'))}, port: 1 }], wanted, null, broken);
        console.log(JSON.stringify({ bad: r.bad.length, warned: r.warned.length }));`);
      return { ran: s.ran, blocks: Boolean(s.v && s.v.bad), how: s.v && s.v.warned ? 'warned' : 'not judged', secs: s.secs, out: s.out };
    } },
  { where: at('bin/check', /^s_breaking_rows\(\) \{/m), step: 's_breaking_rows', reads: 'change log, audit records', via: 'projects.cjs', standin: 'redlog', blocks: false, how: 'warned',
    run: () => step('s_breaking_rows') },
  { where: at('bin/check', /^s_parity_pages\(\) \{/m), step: 's_parity_pages', reads: 'built Parity pages', via: 'projects.cjs', standin: 'redlog', blocks: false, how: 'warned',
    run: () => step('s_parity_pages') },
  { where: at('bin/check', /^s_stamps\(\) \{/m), step: 's_stamps', reads: 'change log', via: 'projects.cjs', standin: 'redlog', blocks: false, how: 'warned',
    run: () => step('s_stamps') },
  { where: at('bin/check', /^s_twins\(\) \{/m), step: 's_twins', reads: 'project repos\' code', via: 'projects.cjs', standin: 'gonerepo', blocks: false,
    run: () => step('s_twins') },
  // (a label that is a common word: the names scan finds it in the toolkit's own files. It still blocks, as the rule must
  // for a real name; such a label is refused where a project is made, projects.cjs create, so none reaches a land)
  { where: at('bin/check', /^s_no_project_named\(\) \{/m), step: 's_no_project_named', reads: 'labels, keys, origins', via: 'projects.cjs names', standin: 'unread', blocks: true, how: 'red: blocks', guarded: 'refused at create',
    run: () => step('s_no_project_named') },
  { where: at('bin/check', /^s_structure\(\) \{/m), step: 's_structure', reads: 'layout, built site', via: 'projects.cjs', standin: 'unread', blocks: false, project: true,
    run: () => step('s_structure', ['unread', home('unread')]) },
  { where: at('bin/check', /^s_mcp\(\) \{/m), step: 's_mcp', reads: 'layout, built site', via: 'projects.cjs', standin: 'unread', blocks: false, project: true,
    run: () => step('s_mcp', ['unread', home('unread')]) },
  { where: at('bin/check', /^s_specs\(\) \{/m), step: 's_specs', reads: 'stored specs', via: 'projects.cjs stores', standin: 'redlog', blocks: false, project: true,
    run: () => step('s_specs', ['redlog', path.join(home('redlog'), 'snapshot', 'components')]) },
  { where: at('bin/check', /^s_rebuild\(\) \{/m), step: 's_rebuild', reads: 'stored contracts', via: 'projects.cjs stores', standin: 'redlog', blocks: false, project: true,
    run: () => step('s_rebuild', ['redlog', path.join(home('redlog'), 'snapshot', 'components')]) },
  { where: at('bin/check', /^s_editor\(\) \{/m), step: 's_editor', reads: 'layout, library', via: 'projects.cjs', standin: 'unread', blocks: false, project: true,
    run: () => step('s_editor', ['unread']) },
  // (the lists exit 0 on any project data: an unreadable project is a line, never a failed list, so the step is not listed)
  { where: at('bin/check', /^s_project_list\(\) \{/m), step: 's_project_list', reads: 'homes and stores lists', via: 'projects.cjs', standin: 'all three', blocks: false, how: 'not listed',
    run: async () => {
      const r = await run('sh', [path.join(REPO, 'bin', 'check'), '--list']);
      return { ran: r.code === 0, blocks: /\ts_project_list\b/.test(r.out), how: /\ts_project_list\b/.test(r.out) ? 'listed: blocks' : 'not listed', secs: r.secs, out: r.out };
    } },
  { where: at('bin/check', /^s_offline_figma\(\) \{/m), step: 's_offline_figma', reads: 'draw sets, specs, roots file', via: 'projects.cjs + roots file', standin: 'unread, redlog', blocks: false, how: 'skip',
    run: () => step('s_offline_figma', [], { tree: movedDir() }) },
  { where: at('bin/check', /^s_reading_gate\(\) \{/m), step: 's_reading_gate', reads: 'accepted readings', via: 'projects.cjs privateRoots', standin: 'unread, redlog', blocks: false, how: 'skip',
    run: () => step('s_reading_gate', [], { tree: movedDir() }) },
  { where: at('bin/check', /^s_stale_accepted\(\) \{/m), step: 's_stale_accepted', reads: 'accepted browser readings', via: 'projects.cjs privateRoots', standin: 'unread', blocks: false,
    run: () => step('s_stale_accepted') },
  { where: at('bin/check', /^tools\/toolkit-check\/test-review-run\.mjs /m), step: 'test-review-run', reads: 'project names', via: 'projects.cjs names', standin: 'all three', blocks: false,
    run: async () => { const r = await run(process.execPath, [path.join(REPO, 'tools', 'toolkit-check', 'test-review-run.mjs')]); return { ran: r.code !== null, blocks: r.code !== 0, how: r.code === 0 ? 'ok' : 'red: blocks', secs: r.secs, out: r.out }; } },
  // bin/land: what a kept red is matched by, the re-derive after the push, and the dashboards healed before queuing
  { where: at('tools/shared/land.mjs', /^export function outsidePrint\(/m), step: 'outsidePrint', reads: 'projects\' commits, status', via: 'projects.cjs + roots file', standin: 'all three', blocks: false, how: 'printed',
    run: async () => { const s = await snippet(`import { outsidePrint } from ${url('tools/shared/land.mjs')}; console.log(JSON.stringify(outsidePrint()));`);
      return { ran: s.ran, blocks: false, how: typeof s.v === 'string' ? 'printed' : 'no print', secs: s.secs, out: s.out }; } },
  { where: at('tools/shared/land-projects.mjs', /^export async function rederive\(/m), step: 'rederive', reads: 'stores; writes, pushes', via: 'projects.cjs stores', standin: 'redlog', blocks: false, how: 'none re-derived: no answer',
    run: async () => {
      // (its two reads, as it makes them: the store list, then check-specs over every store against the base)
      const base = ['origin/main', 'main'].map((m) => { try { return git(REPO, 'merge-base', 'HEAD', m); } catch { return ''; } }).find(Boolean) || 'HEAD';
      const l = await run(process.execPath, [path.join(REPO, 'tools', 'snapshot', 'projects.cjs'), 'stores']);
      const stores = l.out.split('\n').filter(Boolean).map((x) => x.split('\t')[1]).filter((x) => path.isAbsolute(x) && fs.existsSync(x));
      const c = await run(process.execPath, [path.join(REPO, 'tools', 'snapshot', 'check-specs.cjs'), ...stores, '--against', base, '--contracts', '--json']);
      // (one store's contract that does not parse crashes the check, and rederive says "the check gave no answer" and
      // re-derives no project's)
      let parsed = false; try { JSON.parse(c.out); parsed = true; } catch { /* said as "the check gave no answer" */ }
      return { ran: l.code === 0 && c.code !== null, blocks: false, how: parsed ? 'said' : 'none re-derived: no answer', secs: l.secs + c.secs, out: l.out + c.out };
    } },
  { where: at('tools/shared/land.mjs', /^function healServices\(/m), step: 'healServices', reads: 'audit folders; process table', via: 'projects.cjs + ps', standin: 'unread', blocks: false, how: 'not healed',
    run: async () => {
      const s = await snippet(`import { claims } from ${url('tools/figma-audit/check-services.mjs')}; const { wanted, broken } = claims();
        console.log(JSON.stringify({ wanted: [...wanted.values()], broken: [...broken.values()].map((b) => b.label) }));`);
      return { ran: s.ran, blocks: false, how: s.v && s.v.broken.includes('unread') && !s.v.wanted.includes('unread') ? 'not healed' : 'healed', secs: s.secs, out: s.out };
    } },
];

/* PS2's exit (--live): what a land judges, read from the steps bin/check lists and runs. The stand-ins unread and redlog
   again as round-trip's reference copies (one repo of their own, registered), the live projects root holding all three
   a sentinel: each context document there unreadable, so a step that reads one fails loud (EACCES), and none may name
   the live root at all. Measured: the per-project step lines reading a live checkout, and the labels judged in two
   roots, both 0; each step that reads projects run against the frozen root, none naming the live root. */
if (LIVE) {
  const COPIES = path.join(tmp, 'copies'), JUDGED_DIR = path.join(tmp, 'judged');
  for (const label of ['unread', 'redlog']) for (const [f, body] of Object.entries(STANDINS[label])) write(path.join(COPIES, label, 'figma-design-system', f), body);
  git(COPIES, 'init', '-q', '-b', 'main'); git(COPIES, '-c', 'user.email=t@t', '-c', 'user.name=t', 'add', '-A'); git(COPIES, '-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qm', 'copies');
  const copiesAt = git(COPIES, 'rev-parse', 'HEAD');
  fs.writeFileSync(ROOTS, `${COPIES}\n`);
  for (const label of Object.keys(STANDINS)) fs.chmodSync(path.join(home(label), 'design-system-context.md'), 0);
  process.on('exit', () => { for (const label of Object.keys(STANDINS)) try { fs.chmodSync(path.join(home(label), 'design-system-context.md'), 0o644); } catch { /* gone */ } });
  const LENV = { ...ENV, TOOLKIT_JUDGED_DIR: JUDGED_DIR, TOOLKIT_FREEZE_OWNER: String(process.pid) };
  let k = 0;
  const ok = (name, cond, why = '') => { k++; assert.ok(cond, `${name}${why ? `\n${why}` : ''}`); console.log('ok', name); };
  // (bin/check --list names the steps and freezes nothing: a land or a full run freezes, never a listing)
  const bare = await run('sh', [path.join(REPO, 'bin', 'check'), '--list'], { env: LENV });
  const bareLines = bare.out.split('\n').map((l) => l.split('\t')).filter((c) => c.length > 1);
  ok('bin/check --list freezes nothing, its per-project steps given a placeholder root', bare.code === 0 && !fs.existsSync(JUDGED_DIR) && bareLines.some((c) => c[1] === 's_specs' && c[c.length - 1] === '<frozen at run>'), `${fs.existsSync(JUDGED_DIR) ? fs.readdirSync(JUDGED_DIR).join(' ') : 'none'}\n${bare.out.split('\n').slice(-10).join('\n')}`);
  // (frozen as bin/land freezes it, then named to the listing, TOOLKIT_JUDGED_ROOT)
  const frozen = await run(process.execPath, [path.join(REPO, 'tools', 'shared', 'trial.cjs'), 'freeze'], { env: LENV });
  const J = frozen.out.trim().split('\n').pop();
  const listed = await run('sh', [path.join(REPO, 'bin', 'check'), '--list'], { env: { ...LENV, TOOLKIT_JUDGED_ROOT: J } });
  const lines = listed.out.split('\n').map((l) => l.split('\t')).filter((c) => c.length > 1);
  const PER = ['s_structure', 's_mcp', 's_specs', 's_rebuild', 's_editor'], GATES = ['s_offline_figma', 's_reading_gate', 's_stale_accepted'];
  const per = lines.filter((c) => PER.includes(c[1])), gates = lines.filter((c) => GATES.includes(c[1]));
  const liveAt = (x) => x.includes(ROOT) || x.includes(COPIES);
  const liveLines = per.filter((c) => c.slice(2).some(liveAt) || c[c.length - 1] !== J);
  const twice = PER.flatMap((fn) => { const ls = per.filter((c) => c[1] === fn).map((c) => c[2]); return ls.filter((l, i) => ls.indexOf(l) !== i); });
  // (a label in the copies and the live root alike: judged once, in the frozen copy)
  console.log(`per-project step lines reading a live checkout: ${liveLines.length} of ${per.length}; labels judged twice: ${new Set(twice).size}`);
  ok('the copies froze, and bin/check --list ran over the frozen root', frozen.code === 0 && listed.code === 0 && path.isAbsolute(J) && J.startsWith(JUDGED_DIR), `${frozen.out}\n${listed.out.split('\n').slice(-20).join('\n')}`);
  ok('its line names the copies\' commit', frozen.out.includes(`reference copies judged at ${copiesAt.slice(0, 8)}`), frozen.out);
  ok('every per-project step reads the frozen root: 0 lines name a live checkout', per.length > 0 && liveLines.length === 0, liveLines.map((c) => c.join(' ')).join('\n'));
  ok('each label once: the copies\' two, never the label only the live root holds', twice.length === 0 && [...new Set(per.map((c) => c[2]))].sort().join() === 'redlog,unread', per.map((c) => c.slice(1, 3).join(' ')).join('\n'));
  ok('the three gates are given the same frozen root', GATES.every((fn) => gates.some((c) => c[1] === fn && c[2] === J)), gates.map((c) => c.join(' ')).join('\n'));
  // (the system MCP runs on every copy, its site built from the frozen copy: a copy holds no built site, and a step run only
  // where one was built ran on none at a land)
  ok('the system MCP is listed for every judged copy, never dropped for want of a built site', ['redlog', 'unread'].every((l) => per.some((c) => c[1] === 's_mcp' && c[2] === l)), per.filter((c) => c[1] === 's_mcp').map((c) => c.join(' ')).join('\n'));
  // (what the land judges is a step of its own: ok over the two copies; a skip where none is frozen; red, naming every
  // step left unrun, where the freeze failed: never a green that judged nothing)
  const judged = lines.filter((c) => c[1] === 's_judged_copies');
  ok('what the land judges is one step, given the frozen root', judged.length === 1 && judged[0][2] === J, judged.map((c) => c.join(' ')).join('\n'));
  const jOk = await step('s_judged_copies', judged[0].slice(2));
  ok('…ok over the frozen copies, naming their commit', jOk.how === 'ok' && jOk.out.includes(copiesAt.slice(0, 8)), jOk.out);
  const noneRoots = path.join(tmp, 'no-copies-roots'); fs.writeFileSync(noneRoots, '');
  const none = await run(process.execPath, [path.join(REPO, 'tools', 'shared', 'trial.cjs'), 'freeze'], { env: { ...LENV, TOOLKIT_ROUND_TRIP_ROOTS: noneRoots } });
  const jNone = await step('s_judged_copies', [none.out.trim().split('\n').pop()]);
  ok('…a skip, said why, where no reference copy is registered: never a silent green', jNone.how === 'skip' && /no reference copy is judged/.test(jNone.out), `${none.out}\n${jNone.out}`);
  const jFailed = await step('s_judged_copies', ['', 'git could not be run']);
  ok('…red where the freeze failed, naming why and every step it leaves unrun', jFailed.blocks && /could not be frozen \(git could not be run\)/.test(jFailed.out) && ['page structure', 'system MCP', 'stored specs', 'contracts rebuild', 'contract editor', 'offline', 'readings'].every((w) => jFailed.out.includes(w)) && !/projects\.cjs homes/.test(jFailed.out), jFailed.out);
  // (each step run as the land runs it: the gates in a tree whose gate code moved, so they read the projects)
  for (const c of [...per, ...gates]) {
    const got = await step(c[1], c.slice(2), { tree: GATES.includes(c[1]) ? movedDir() : REPO });
    const read = /EACCES|permission denied/i.test(got.out) || got.out.includes(ROOT) || got.out.includes(COPIES);
    ok(`${c[1]} ${c[2] === J ? '' : `${c[2]} `}ran on the frozen root and read nothing live (${got.how}, ${got.secs.toFixed(1)} s)`, got.ran && !read, got.out.split('\n').slice(-25).join('\n'));
    // (redlog's site does not build: the system MCP says so as a skip, the page structure step judging the build's red)
    if (c[1] === 's_mcp' && c[2] === 'redlog') ok('s_mcp builds the copy\'s site, and one that does not build is a skip naming why, never a second red', got.how === 'skip' && /its site does not build/.test(got.out), got.out.split('\n').slice(-25).join('\n'));
  }
  console.log(`${k} passed`);
  process.exit(0);
}

/* PS5's exit (--privacy): a private copy's label never in a trailer a toolkit tool writes for a public commit, under any
   root. Three roots of stand-ins, each library one drawable component with accepted Figma and self readings: the
   projects root (private), a registered root with no public mark holding its libraries in one repo (round-trip-products'
   shape) and a registered public root. A temporary worktree of this commit whose drawing moves every component it
   draws (compareLibrary reports each one moved), and whose self legs' code moved (a comment), so both gates read every
   project and the offline one suggests its Figma-shape trailer for each library. Run as a land runs them, over the
   live roots and over a frozen root (trial.cjs freeze, its roots file the public roots alone). Measured: the private
   labels in a trailer line, the freeze's line or the reading gate's output, 0; the public label in its trailer, by name. */
if (PRIVACY) {
  const PROD = path.join(tmp, 'products'), PUB = path.join(tmp, 'public-libs'), JUDGED_DIR = path.join(tmp, 'judged');
  const HOME_L = 'privhomezq', PROD_L = 'privprodzq', OPEN_L = 'pubopenzq';
  const library = (dir, label) => {
    const h = path.join(dir, label, 'figma-design-system');
    write(path.join(h, 'design-system-context.md'), `# ${label}\n`);
    write(path.join(dir, label, 'snapshot.config.json'), JSON.stringify({ toolkit: REPO, project: label }));
    write(path.join(h, 'snapshot', 'tokens.json'), JSON.stringify({ collections: {}, textStyles: [], effects: [] }));
    write(path.join(h, 'snapshot', 'index.json'), JSON.stringify({ components: { rule: { name: 'Rule', page: 'Rules' } } }));
    write(path.join(h, 'snapshot', 'components', 'rule', 'figma.json'), JSON.stringify({ name: 'Rule', id: '1:1', page: 'Rules', props: {}, key: 'a'.repeat(40),
      default: { name: 'Rule', type: 'COMPONENT', w: 120, h: 20, layout: 'VERTICAL', pad: [0, 0, 0, 8], gap: 4, wrap: false, align: 'CENTER/MIN', sizing: 'FIXED/HUG', children: [
        { name: 'Divider', type: 'LINE', w: 112, h: 0, x: 8, y: 0, index: 0, sizing: 'FILL/FIXED', strokes: ['#cccccc'], strokeSides: [1, 1, 1, 1], strokeAlign: 'CENTER' }] }, variants: [] }));
    write(path.join(h, 'round-trip', 'panel.json'), JSON.stringify({ components: ['rule'] }));
    write(path.join(h, 'round-trip', 'accepted.json'), JSON.stringify({ figma: { rule: 0 }, self: { rule: { rows: 1 } } }));
  };
  const commit = (dir) => { git(dir, 'init', '-q', '-b', 'main'); git(dir, '-c', 'user.email=t@t', '-c', 'user.name=t', 'add', '-A'); git(dir, '-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qm', 'stand-in'); };
  library(ROOT, HOME_L); commit(path.join(ROOT, HOME_L));
  library(PROD, PROD_L); commit(PROD);
  library(PUB, OPEN_L); write(path.join(PUB, '.round-trip-public'), ''); commit(PUB);
  fs.writeFileSync(ROOTS, `${PROD}\n${PUB}\n`);
  const PRIVATE = [HOME_L, PROD_L, ...Object.keys(STANDINS)];
  process.env.TOOLKIT_ALIAS_KEY_FILE = ENV.TOOLKIT_ALIAS_KEY_FILE;
  const { aliasOf } = req('../shared/privacy.cjs');
  // (the worktree whose drawing moves every component, and whose self legs' code moved)
  const sha = git(REPO, 'rev-parse', 'HEAD');
  const quiet = console.error; console.error = () => {};
  let t; try { t = temp(REPO, sha); } finally { console.error = quiet; }
  moved.push(t);
  const of = path.join(t.dir, 'tools/component-contract/offline-figma.mjs'), src = fs.readFileSync(of, 'utf8');
  const head = 'export function compareLibrary(base, now) {\n  const changed = {};\n';
  if (!src.includes(head)) throw new Error('the separation map: compareLibrary\'s head moved; update --privacy');
  fs.writeFileSync(of, src.replace(head, `${head}  for (const f of Object.keys(now)) if (f in base) changed[f] = [{ at: '', field: 'the separation map: a stand-in move', was: 0, now: 1 }];\n`));
  fs.appendFileSync(path.join(t.dir, 'tools/component-contract/eval.mjs'), '\n// the separation map: a stand-in change to the self legs\' code\n');
  const PENV = { ...ENV, TOOLKIT_JUDGED_DIR: JUDGED_DIR, TOOLKIT_FREEZE_OWNER: String(process.pid) };
  const gate = (file, env) => run(process.execPath, [path.join(t.dir, 'tools', 'component-contract', file), '--check-registered'], { cwd: t.dir, env });
  let k = 0;
  const ok = (name, cond, why = '') => { k++; assert.ok(cond, `${name}${why ? `\n${why}` : ''}`); console.log('ok', name); };
  const TRAILER = /\b(Figma-shape|Reading|Reading-cause): /;
  const named = (text) => PRIVATE.filter((l) => new RegExp(`(^|[^A-Za-z0-9_-])${l}($|[^A-Za-z0-9_-])`).test(text));
  const trailers = (out) => out.split('\n').filter((l) => TRAILER.test(l));
  // (as a land runs the gates over the live roots: the projects root and each registered one)
  const live = await gate('offline-figma.mjs', PENV);
  const liveT = trailers(live.out);
  ok(`the offline Figma gate over the live roots suggests a trailer for each library, the public one by its label (${live.secs.toFixed(1)} s)`, liveT.some((l) => l.includes(`Figma-shape: ${OPEN_L}/rule: <why>`)) && liveT.some((l) => l.includes(`${aliasOf(HOME_L)}/rule`)) && liveT.some((l) => l.includes(`${aliasOf(PROD_L)}/rule`)), live.out.split('\n').slice(-30).join('\n'));
  ok('…each private one, under the projects root and under a registered root with no public mark, by its alias: no private label in any trailer line', named(liveT.join('\n')).length === 0, liveT.filter((l) => named(l).length).join('\n'));
  const reading = await gate('reading-gate.mjs', PENV);
  ok(`the reading gate over the live roots names no private label in any line, a trailer or not (${reading.secs.toFixed(1)} s)`, reading.code !== null && named(reading.out).length === 0 && new RegExp(aliasOf(HOME_L)).test(reading.out), reading.out.split('\n').slice(-30).join('\n'));
  // (as a land runs them over the frozen root: the products root's copy frozen, the public root read where it is)
  const frozen = await run(process.execPath, [path.join(REPO, 'tools', 'shared', 'trial.cjs'), 'freeze'], { env: PENV });
  const J = frozen.out.trim().split('\n').pop(), FENV = { ...PENV, TOOLKIT_PROJECTS_ROOT: J, TOOLKIT_ROUND_TRIP_ROOTS: `${J}.roots` };
  ok('the freeze takes the products root\'s copy, and its land line names no label', frozen.code === 0 && fs.existsSync(path.join(J, PROD_L)) && named(frozen.out.split('\n').slice(0, -1).join('\n')).length === 0 && /accepted readings kept in 1 home/.test(frozen.out), frozen.out);
  // (review 2026-12-16: an https origin that cannot be reached: git's line carries its URL, and the URL the label; the
  // freeze says origin was not read, every word of git's that names the project masked)
  git(PROD, 'remote', 'add', 'origin', `https://${PROD_L}.invalid/owner/${PROD_L}.git`);
  const unreached = await run(process.execPath, [path.join(REPO, 'tools', 'shared', 'trial.cjs'), 'freeze'], { env: PENV });
  git(PROD, 'remote', 'remove', 'origin');
  ok('an https origin that cannot be reached: the freeze\'s line says origin was not read, naming no label', unreached.code === 0 && /origin not read/.test(unreached.out) && named(unreached.out.split('\n').slice(0, -1).join('\n')).length === 0, unreached.out);
  const fz = await gate('offline-figma.mjs', FENV), fzT = trailers(fz.out);
  ok(`over the frozen root, the frozen private copy's trailer by its alias, the public library's by its label, no private label in any (${fz.secs.toFixed(1)} s)`, fzT.some((l) => l.includes(`${aliasOf(PROD_L)}/rule`)) && fzT.some((l) => l.includes(`Figma-shape: ${OPEN_L}/rule: <why>`)) && named(fzT.join('\n')).length === 0, fz.out.split('\n').slice(-30).join('\n'));
  const fr = await gate('reading-gate.mjs', FENV);
  ok(`…and the reading gate there names no private label (${fr.secs.toFixed(1)} s)`, fr.code !== null && named(fr.out).length === 0 && new RegExp(aliasOf(PROD_L)).test(fr.out), fr.out.split('\n').slice(-30).join('\n'));
  const lines = [...liveT, ...fzT, ...trailers(reading.out), ...trailers(fr.out)];
  console.log(`private labels in a suggested trailer line: ${lines.filter((l) => named(l).length).length} of ${lines.length}`);
  console.log(`${k} passed`);
  process.exit(0);
}

const rows = [];
for (const p of PATHS) {
  let r;
  try { r = await p.run(); } catch (e) { r = { ran: false, blocks: null, how: `crashed: ${e.message.split('\n')[0]}`, secs: 0, out: String(e.stack) }; }
  rows.push({ ...p, got: r });
}

/* The belief tested: the reaches a copy root (TOOLKIT_PROJECTS_ROOT alone) does not cover, each probed. */
const P = req('../snapshot/projects.cjs');
const live = [];
{ // the process table: each dashboard's --data, a live folder whatever the root (services.mjs running)
  const s = await snippet(`import { running } from ${url('tools/figma-audit/services.mjs')}; console.log(JSON.stringify(running().filter((r) => !r.test && !r.transient && r.data && !r.data.startsWith(${JSON.stringify(ROOT)})).length));`);
  live.push({ reach: 'the process table', paths: 's_services, healServices', probe: s.ran ? `${s.v} service(s) here serve a folder outside the root` : 'did not run', ok: s.ran });
}
{ // privateRoots: the default root stays in for any root outside the temp folder (a copy root beside the projects)
  const s = await run(process.execPath, ['-e', `const P = require(${JSON.stringify(path.join(REPO, 'tools', 'snapshot', 'projects.cjs'))}); console.log(JSON.stringify(P.privateRoots().includes(P.defaultRoot())))`],
    { env: { ...ENV, TOOLKIT_PROJECTS_ROOT: path.join(path.dirname(P.defaultRoot()), 'separation-copy-root-not-there') } });
  const kept = s.out.trim() === 'true';
  live.push({ reach: 'privateRoots() keeps the default root', paths: 's_no_project_named, s_reading_gate, s_stale_accepted', probe: s.code === 0 ? (kept ? 'yes, under a root outside the temp folder' : 'no') : `probe failed (exit ${s.code})`, failed: s.code !== 0, kept });
}
{ // the roots file: ~/.toolkit/round-trip-roots unless TOOLKIT_ROUND_TRIP_ROOTS names another
  const s = await run(process.execPath, ['-e', `console.log(require(${JSON.stringify(path.join(REPO, 'tools', 'snapshot', 'projects.cjs'))}).rootsFile())`], { env: { ...ENV, TOOLKIT_ROUND_TRIP_ROOTS: '' } });
  live.push({ reach: 'the round-trip roots file', paths: 's_offline_figma, s_reading_gate, outsidePrint', probe: s.code !== 0 ? `probe failed (exit ${s.code})` : s.out.trim().startsWith(os.homedir()) ? 'the home folder\'s, unless moved' : s.out.trim(), failed: s.code !== 0 });
}
{ // trial.cjs roots(): the default root always, for judgedAt, offDefault and copy (judged-run, offline Figma, reading gate)
  const src = fs.readFileSync(path.join(REPO, 'tools', 'shared', 'trial.cjs'), 'utf8');
  const always = /const all = \[DEFAULT_ROOT, \.\.\.env, \.\.\.listed\]/.test(src);
  live.push({ reach: 'trial.cjs roots() keeps the default root', paths: 's_structure, s_mcp, s_editor (judged-run), s_offline_figma, s_reading_gate', probe: always ? 'yes, in its code' : 'no: its line moved, read trial.cjs roots() again', failed: !always, kept: always });
}
{ // the re-derive pushes to each store repo's own remote: a copy's remote is its original's unless the copy drops it
  const where = at('tools/shared/land-projects.mjs', /remoteGit\(at, \['push'/);
  live.push({ reach: 'rederive pushes to the store\'s remote', paths: 'rederive', probe: where.endsWith(':?') ? 'not found: land-projects.mjs\'s push moved, read it again' : `writes and pushes, as ${where} does`, failed: where.endsWith(':?') });
}

if (MAP) {
  const cols = ['path', 'step', 'reads', 'resolved via', 'stand-in', 'blocks today', 'seconds'];
  const data = rows.map((r) => [r.where, r.step, r.reads, r.via, r.standin, r.got.ran ? (r.got.blocks ? `yes (${r.got.how})` : `no (${r.got.how})`) : `did not run (${r.got.how})`, r.got.secs.toFixed(1)]);
  const w = cols.map((c, i) => Math.max(c.length, ...data.map((d) => d[i].length)));
  const line = (cells) => `| ${cells.map((c, i) => c.padEnd(w[i])).join(' | ')} |`;
  console.log(line(cols)); console.log(`|${w.map((x) => '-'.repeat(x + 2)).join('|')}|`);
  for (const d of data) console.log(line(d));
  const ran = rows.filter((r) => r.got.ran).length;
  const open = rows.filter((r) => r.got.ran && r.got.blocks && !r.guarded), held = rows.filter((r) => r.got.blocks && r.guarded);
  console.log(`\n${ran} of ${rows.length} paths ran against a stand-in; ${open.length} block today: ${open.map((r) => r.step).join(', ') || 'none'}${held.length ? `; ${held.length} guarded where the state is made: ${held.map((r) => `${r.step} (${r.guarded})`).join(', ')}` : ''}`);
  console.log('\nReaches a copy root alone does not cover:');
  for (const l of live) console.log(`- ${l.reach} (${l.paths}): ${l.probe}`);
  for (const r of rows.filter((x) => !x.got.ran)) console.log(`\n${r.step} did not run:\n${r.got.out.split('\n').slice(-12).join('\n')}`);
  // (passes only when every path ran, none blocks today unguarded and every live probe answered: ran alone passed a
  // map that still listed blocks, S28's review, 2026-12-16)
  const failed = live.filter((l) => l.failed);
  if (open.length || failed.length) console.log(`\nnot separated: ${[...open.map((r) => `${r.step} blocks today`), ...failed.map((l) => `${l.reach}: ${l.probe}`)].join('; ')}`);
  process.exit(ran === rows.length && !open.length && !failed.length ? 0 : 1);
}

let k = 0;
const ok = (name, cond, why = '') => { k++; assert.ok(cond, `${name}${why ? `\n${why}` : ''}`); console.log('ok', name); };
{
  const got = await step('s_offline_figma', [], { tree: brokenDir() });
  ok('s_offline_figma: a change that cannot draw is still refused, whatever the projects\' data', got.blocks && /this change cannot draw it/.test(got.out), got.out.split('\n').slice(-12).join('\n'));
}
{
  const got = await step('s_reading_gate', [], { tree: headUnreadDir() });
  ok('s_reading_gate: a layout only this change cannot read is still refused (red: blocks), whatever the other stand-in\'s data', got.blocks && got.how === 'red: blocks' && /this change cannot read its layout/.test(got.out), got.out.split('\n').slice(-12).join('\n'));
}
// (the guard a blocking path names holds: the stand-in's label is refused where a project is made)
{
  const P = req('../snapshot/projects.cjs');
  const got = P.create('unread', { library: 'ZqZqZqZqZq99', id: 'guard-1', toolkit: REPO });
  ok('s_no_project_named: its stand-in\'s label is refused where a project is made', /a word the toolkit's own files use/.test(got.error || ''), JSON.stringify(got));
}
// (an archived project, snapshot-standard 18, is read by no per-project step: its site, its system MCP and its editor say
// "not applicable: archived", never built, judged or skipped; review of the archived phase, 2026-12-16)
{
  const AR = path.join(tmp, 'archived-root'), label = 'shelved';
  write(path.join(AR, label, 'figma-design-system', 'design-system-context.md'), `# ${label}\n\n\`\`\`json project\n{ "name": "Shelved", "phase": "archived" }\n\`\`\`\n\n${routing({ files: LIB })}`);
  write(path.join(AR, label, 'figma-design-system', 'snapshot', 'components', 'button', 'figma.json'), JSON.stringify({ name: 'Button', type: 'COMPONENT_SET', variants: [{ name: 'Size=md', type: 'COMPONENT' }] }));
  // (and one whose routing names a code repo that is gone: archived is read before the layout's error, never a red)
  write(path.join(AR, 'shelvedgone', 'figma-design-system', 'design-system-context.md'), `# shelvedgone\n\n\`\`\`json project\n{ "name": "Gone", "phase": "archived" }\n\`\`\`\n\n${routing({ repo: path.join(AR, 'shelvedgone-code'), files: LIB })}`);
  const stores = await run(process.execPath, [path.join(REPO, 'tools', 'snapshot', 'projects.cjs'), 'stores'], { env: { ...ENV, TOOLKIT_PROJECTS_ROOT: AR } });
  ok('projects.cjs stores lists an archived project as a note, its layout\'s error unread', /^shelvedgone\tarchived \(its context document's phase\)/m.test(stores.out) && /^shelved\tarchived/m.test(stores.out), stores.out);
  for (const [fn, label] of [['s_structure', 'shelved'], ['s_mcp', 'shelved'], ['s_editor', 'shelved'], ['s_structure', 'shelvedgone'], ['s_mcp', 'shelvedgone']]) {
    const st = path.join(tmp, 'state', `archived-${fn}-${label}`);
    const r = await run('sh', [path.join(REPO, 'bin', 'check'), '--step', fn, label, ...(fn === 's_editor' ? [] : [path.join(AR, label, 'figma-design-system')]), AR], { env: { ...ENV, TOOLKIT_PROJECTS_ROOT: AR, TOOLKIT_CHECK_STATE: st } });
    ok(`${fn}: an archived project${label === 'shelvedgone' ? ' whose layout does not read' : ''} is not applicable, said, nothing built or judged`, /not applicable: archived/.test(r.out) && !read(`${st}.failed`) && !read(`${st}.skipped`), r.out.split('\n').slice(-12).join('\n'));
  }
}
for (const r of rows) {
  const tail = r.got.out.split('\n').slice(-15).join('\n');
  ok(`${r.step}: its stand-in ran (${r.got.secs.toFixed(1)} s)`, r.got.ran, tail);
  ok(`${r.step}: a broken stand-in ${r.blocks ? 'blocks' : 'does not block'} a land today`, r.got.blocks === r.blocks, `${r.got.how}\n${tail}`);
  if (r.how) ok(`${r.step}: ${r.how}`, r.got.how === r.how, `${r.got.how}\n${tail}`);
  // a per-project step's red goes through project_bad: judged against main, never a plain red
  if (r.project) ok(`${r.step}: its red is judged against main (project_bad)`, /project_bad|warned|judged/.test(r.got.how), `${r.got.how}\n${tail}`);
}
for (const l of live) ok(`a reach outside a copy root probed: ${l.reach}`, !l.failed, l.probe);
ok('privateRoots keeps the default root under a copy root outside the temp folder', live[1].kept === true, live[1].probe);
console.log(`${k} passed`);
