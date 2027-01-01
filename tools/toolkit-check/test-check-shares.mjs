// bin/check's step list says what each step shares (Chrome, launchd, the home folder, the repo's tree, the lock's
// folder), and the scheduler keeps steps that share a thing apart. A step that uses one without saying so would run
// beside another that uses it: this reads every step's code, the files it imports and the scripts it starts by path,
// and fails each use its declaration lacks, and each declaration naming no step. Grep-level: a use found where none
// happens is marked on its line with `not-shared: <why>`, and the line is not read.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { launched, needs, uses, unmarkedCiSkips, unknownMacSteps } from './shares.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
// what a step declares covers a need: the same tag, or alone; home:? (a home path the grep cannot read) only alone
const covered = (need, shares) => shares.includes('alone') || (need !== 'home:?' && shares.includes(need));

// The detector on its own: each use it is for is found, a marked line is not read, and a temp folder is not the tree.
assert.deepEqual(uses('x.mjs', "import { attach } from './cdp.mjs';"), [], 'importing cdp.mjs is not a launch'); // not-shared: a fixture
assert.deepEqual(uses('x.mjs', "import { launch } from '../shared/cdp.mjs';\nconst b = await launch({});"), ['chrome'], 'a launch through cdp.mjs is Chrome'); // not-shared: a fixture
assert.deepEqual(uses('x.mjs', "console.log('run launchctl kickstart -k gui/1/x')"), [], 'a message naming launchctl is not a call'); // not-shared: a fixture
assert.deepEqual(uses('x.mjs', "execFileSync('launchctl', ['list'])"), ['launchd'], 'launchctl is launchd'); // not-shared: a fixture
assert.deepEqual(uses('x.sh', 'launchctl bootout "gui/$(id -u)/x"'), ['launchd unless PATH'], "a shell's launchctl is the one on PATH"); // not-shared: a fixture
assert.deepEqual(uses('x.mjs', "fs.writeFileSync(path.join(os.homedir(), '.x'), '')"), ['home:x unless HOME'], 'a write beside the home folder is home:<its folder>'); // not-shared: a fixture
assert.deepEqual(uses('x.mjs', "const d = path.join(os.homedir(), 'Downloads');\nfs.mkdirSync(d);"), ['home:downloads unless HOME'], 'a write to a name set from the home folder is home'); // not-shared: a fixture
assert.deepEqual(uses('x.mjs', "const F = process.env.TOOLKIT_X || path.join(os.homedir(), '.toolkit', 'x');\nfs.mkdirSync(F);"), ['home:toolkit unless TOOLKIT_X'], 'a home folder a variable moves is needed unless the start sets it'); // not-shared: a fixture
assert.deepEqual(uses('x.mjs', "const s = `fs.appendFileSync(path.join(process.env.HOME, 'x'), '')`;\nconst g = \"execFileSync('git', ['commit'])\";", { entry: true }), [], "another program's source in a string is not this one's write"); // not-shared: a fixture
for (const [how, src] of Object.entries({ // not-shared: fixtures, a program given to node to run
  'on its line': "spawnSync('node', ['-e', `fs.writeFileSync(process.env.HOME + '/x', '')`]);", // not-shared: a fixture
  'over lines': "spawnSync('node', ['--input-type=module', '-e', `\nfs.writeFileSync(process.env.HOME + '/x', '');\n`]);", // not-shared: a fixture
  'in one command': "execSync(`node -e \"fs.writeFileSync(process.env.HOME + '/x', '')\"`);", // not-shared: a fixture
  'in a command a helper runs': "build({ run: `node -e \"fs.writeFileSync(process.env.HOME + '/x', '')\" {out}` });", // not-shared: a fixture
  'with --eval=': "spawnSync('node', [`--eval=fs.writeFileSync(process.env.HOME + '/x', '')`]);", // not-shared: a fixture
  'with --print': "spawnSync('node', ['--print', `fs.writeFileSync(process.env.HOME + '/x', '')`]);", // not-shared: a fixture
  'as a worker': "new Worker(`fs.writeFileSync(process.env.HOME + '/x', '')`, { eval: true });", // not-shared: a fixture
  'by a helper': "run('node', ['-e', `fs.writeFileSync(process.env.HOME + '/x', '')`]);", // not-shared: a fixture
  'in a list set before': "const args = ['-e'];\nargs.push(`fs.writeFileSync(process.env.HOME + '/x', '')`);\nspawnSync('node', args);", // not-shared: a fixture
  'on stdin': "spawnSync('node', ['-'], { input: `fs.writeFileSync(process.env.HOME + '/x', '')` });", // not-shared: a fixture
  'as an import': "import('data:text/javascript,' + `fs.writeFileSync(process.env.HOME + '/x', '')`);", // not-shared: a fixture
  'by eval': "eval(`fs.writeFileSync(process.env.HOME + '/x', '')`);", // not-shared: a fixture
  'as a Function': "new Function(`fs.writeFileSync(process.env.HOME + '/x', '')`)();", // not-shared: a fixture
  'by vm': "vm.runInThisContext(`fs.writeFileSync(process.env.HOME + '/x', '')`);", // not-shared: a fixture
  'by an async Function': "new AsyncFunction(`fs.writeFileSync(process.env.HOME + '/x', '')`)();", // not-shared: a fixture
  'by the global eval': "(0, eval)(`fs.writeFileSync(process.env.HOME + '/x', '')`);", // not-shared: a fixture
  'as a module compiled': "m._compile(`fs.writeFileSync(process.env.HOME + '/x', '')`, 'x');", // not-shared: a fixture
  'written to its stdin': "c.stdin.end(`fs.writeFileSync(process.env.HOME + '/x', '')`);", // not-shared: a fixture
  'as an application import': "import('data:application/javascript,' + `fs.writeFileSync(process.env.HOME + '/x', '')`);", // not-shared: a fixture
  'in a here document': "execSync(`node <<E\nfs.writeFileSync(process.env.HOME + '/x', '')\nE`);", // not-shared: a fixture
  'under a name': "const P = `fs.writeFileSync(process.env.HOME + '/x', '')`;\nspawnSync('node', ['-e', P]);", // not-shared: a fixture
})) assert.deepEqual(uses('x.mjs', src), ['home:x unless HOME'], `a program given to node ${how} runs, and its write counts`);
assert.deepEqual(uses('x.mjs', "const t = `a // not-shared: a mark\nb`;\nfs.writeFileSync(path.join(os.homedir(), '.x'), '');"), ['home:x unless HOME'], 'a marked line that opens a template hides nothing after it'); // not-shared: a fixture
assert.deepEqual(uses('x.mjs', "const t = `a // not-shared: a mark\nb`;\n// execFileSync('launchctl', ['list'])"), [], 'nor makes code of a comment after it'); // not-shared: a fixture
assert.deepEqual(uses('x.mjs', "fs.writeFileSync(path.join(os.tmpdir(), 'a'), ''); fs.writeFileSync(path.join(os.homedir(), '.x'), '');"), ['home:x unless HOME'], 'two writes on one line are judged apart'); // not-shared: a fixture
assert.deepEqual(uses('x.mjs', 'run("node", ["-e", "execFileSync(\\"git\\", [\\"commit\\"])"]);', { entry: true }), ['tree'], 'a program whose quotes are escaped is read as it runs'); // not-shared: a fixture
assert.deepEqual(uses('x.mjs', "if (a) /`/.test(b);\nfs.writeFileSync(path.join(os.homedir(), '.x'), '');"), ['home:x unless HOME'], 'nor does a quote in a regex after a condition'); // not-shared: a fixture
assert.deepEqual(uses('x.py', "a // 2; os.mkdir(p)", { entry: true }), ['tree'], 'a Python file is not read as a script of node'); // not-shared: a fixture
assert.deepEqual(uses('x.mjs', "const s = 'a; b'; fs.writeFileSync(path.join(os.homedir(), '.x'), `${s}`);"), ['home:x unless HOME'], 'a call after a string on its line is still read'); // not-shared: a fixture
assert.deepEqual(uses('x.mjs', "const h = homedir();\nfs.writeFileSync(h, '');"), ['home:? unless HOME'], 'a home path the grep cannot read is home:?'); // not-shared: a fixture
assert.deepEqual(uses('x.mjs', "import { hold } from '../shared/lock.mjs';\nawait hold('x');"), ['lockdir unless TOOLKIT_LOCK_DIR'], 'the measuring lock is the lock folder'); // not-shared: a fixture
// a library's lock folder is seen where its import takes it, never where only a function of it would (2026-12-30: own-lock.mjs, which the six from-code suites import, took it unseen)
assert.deepEqual(uses('f.mjs', "import { lockDir } from '../shared/lock.mjs';\nassert.ok(lockDir());", { whole: false }), ['lockdir unless TOOLKIT_LOCK_DIR'], 'a library whose import takes the lock folder needs it'); // not-shared: a fixture
assert.deepEqual(uses('f.mjs', "import { lockDir } from '../shared/lock.mjs';\nexport function at() { return lockDir(); }\nexport const of = () => lockDir();", { whole: false }), [], 'a library that only defines what takes it does not'); // not-shared: a fixture
assert.deepEqual(uses('x.mjs', "import { hold } from './lock.mjs';\nhold(LOCK);"), [], "another folder's lock.mjs is not the measuring lock"); // not-shared: a fixture
assert.deepEqual(uses('t.mjs', "const page = `<b>${x}</b>`;", { entry: true }), [], 'markup in a string is not a shell redirect'); // not-shared: a fixture
assert.deepEqual(uses('x.mjs', "const h = path.relative(os.homedir(), out);\nconsole.log(h);\nfs.writeFileSync(out, '');"), [], 'a home path only printed is not home'); // not-shared: a fixture
assert.deepEqual(uses('x.mjs', "fs.writeFileSync(path.join(os.homedir(), '.x'), '') // not-shared: a fixture"), [], 'a marked line is not read'); // not-shared: a fixture
assert.deepEqual(uses('x.mjs', "// launchctl in a comment"), [], 'a comment is not code'); // not-shared: a fixture
assert.deepEqual(uses('t.mjs', "fs.writeFileSync('out.json', '')", { entry: true }), ['tree'], 'a step writing with no temp folder writes the tree'); // not-shared: a fixture
assert.deepEqual(uses('t.mjs', "const d = fs.mkdtempSync(path.join(os.tmpdir(), 'x'));\nconst f = path.join(d, 'a');\nfs.writeFileSync(f, '')", { entry: true }), [], 'a temp folder, through the names set from it, is not the tree'); // not-shared: a fixture
assert.deepEqual(uses('t.mjs', "const d = fs.mkdtempSync(path.join(os.tmpdir(), 'x'));\nfs.writeFileSync(d + '/a', '');\nfs.writeFileSync(path.join(REPO, 'x'), '')", { entry: true }), ['tree'], 'one temp folder excuses only the writes into it'); // not-shared: a fixture
assert.deepEqual(uses('t.mjs', "let d = null;\nd = fs.mkdtempSync('x');\nfs.writeFileSync(path.join(d, 'a'), '')", { entry: true }), [], 'a name set later to a temp folder is temp'); // not-shared: a fixture
assert.deepEqual(uses('t.mjs', "function repo() {\n  const d = fs.mkdtempSync('x');\n  return d;\n}\nconst r = repo();\nfs.rmSync(r);", { entry: true }), [], 'a function that makes a temp folder returns one'); // not-shared: a fixture
assert.deepEqual(uses('t.mjs', "const d = fs.mkdtempSync('x');\nconst { put, git } = scratchRepo(d);\ngit('init');", { entry: true }), [], 'a git taken off a repo made in a temp folder works there'); // not-shared: a fixture
assert.deepEqual(uses('t.mjs', "const d = fs.mkdtempSync('x');\nconst { put, git } = scratchRepo(REPO);\ngit('init');", { entry: true }), ['tree'], '…and one taken off the real repo writes it'); // not-shared: a fixture
assert.deepEqual(uses('t.mjs', "const steps = fs.mkdtempSync('x');\nspawn('node', [R], { env: { STEP_DIR: steps } });\nfs.writeFileSync(process.env.STEP_DIR + '/a', '');", { entry: true }), [], "an environment key set to a temp folder is one"); // not-shared: a fixture
assert.deepEqual(uses('t.mjs', "const seen = path.join(os.tmpdir(), `x-rules-${id}`);\nconst rules = path.join(os.homedir(), '.claude');\nfs.writeFileSync(seen, '');", {}), [], 'a temp path whose text holds a home name is temp'); // not-shared: a fixture
assert.deepEqual(uses('t.mjs', "const f = path.join(os.homedir(), '.key');\nconst text = readIf(f);\nfs.writeFileSync(out, text);", {}), [], 'what a call returns from a home path is not the path'); // not-shared: a fixture
assert.deepEqual(uses('t.mjs', "const set = execFileSync('git', ['-C', repo, 'config', 'core.hooksPath']);\ngit(repo, ['worktree', 'list', '--porcelain']);\ngit(repo, ['stash', 'list']);", { entry: true }), [], 'git reading its config, worktrees or stashes is no write'); // not-shared: a fixture
assert.deepEqual(uses('t.mjs', "git(repo, ['config', 'core.hooksPath', '.githooks']);", { entry: true }), ['tree'], 'git setting its config is a write'); // not-shared: a fixture
assert.deepEqual(uses('bin/check', 'X=$(git -C "$REPO" config --bool core.x)', { entry: true }), [], "a shell's git config read is no write"); // not-shared: a fixture
assert.deepEqual(uses('t.mjs', "git(repo, ['worktree', 'remove', p]);", { entry: true }), ['tree'], 'git removing a worktree of the repo is a write to it'); // not-shared: a fixture
assert.deepEqual(uses('bin/check', 'SP=$(mktemp -d)\nOUT=$(git clone -q "file://$REPO" "$SP/t" \\\n  && cp "$REPO/x" x)\nrm -rf "$SP"', { entry: true }), [], 'a shell statement working in a temp folder is not the tree'); // not-shared: a fixture
assert.deepEqual(uses('bin/check', 'git -C "$REPO" worktree prune', { entry: true }), ['tree'], "a shell's git prune is a write"); // not-shared: a fixture
const fx = fs.mkdtempSync(path.join(os.tmpdir(), 'shares-'));
fs.writeFileSync(path.join(fx, 'a.mjs'), "const B = join(HERE, 'b.mjs');\nspawn('node', [join(HERE, 'sub', 'c.mjs')]);\nspawnSync('node', [B]);\nconst data = readFileSync(join(HERE, 'sub', 'c.mjs'));\n");
fs.writeFileSync(path.join(fx, 'b.mjs'), '');
fs.mkdirSync(path.join(fx, 'sub')); fs.writeFileSync(path.join(fx, 'sub', 'c.mjs'), '');
const fxa = fs.readFileSync(path.join(fx, 'a.mjs'), 'utf8');
assert.deepEqual(launched(path.join(fx, 'a.mjs'), fxa, fx).map((f) => path.relative(fx, f)).sort(), ['b.mjs', path.join('sub', 'c.mjs')], 'a script started by a joined path, or by a name set to one, is found');
assert.deepEqual(launched(path.join(fx, 'a.mjs'), "const data = readFileSync(join(HERE, 'b.mjs'));\nspawn('ls');", fx), [], 'a script read as data is not started');
assert.deepEqual(launched(path.join(fx, 'a.mjs'), fxa), [], 'a path outside the repo is not followed');
fs.rmSync(fx, { recursive: true, force: true });

// The real list: every step's uses are declared.
const src = fs.readFileSync(path.join(REPO, 'bin/check'), 'utf8');
const body = (fn) => { const m = src.match(new RegExp(`^${fn}\\(\\) \\{\\n([\\s\\S]*?)^\\}`, 'm')); assert.ok(m, `bin/check defines ${fn}`); return m[1]; };
const list = execFileSync(path.join(REPO, 'bin/check'), ['--list'], { cwd: REPO, encoding: 'utf8', env: { ...process.env, TOOLKIT_LOCK_HELD: '1' } })
  .trim().split('\n').map((l) => { const [shares, fn, ...args] = l.split('\t'); return { shares: shares === '-' ? [] : shares.split(','), fn, args }; });
assert.ok(list.length > 100, `bin/check --list lists its steps (${list.length})`);
// …and no step's git takes the repo's index.lock to refresh the index: each call is asked through a git of the test's own, first on PATH
{ const at = fs.mkdtempSync(path.join(os.tmpdir(), 'check-git-')), said = path.join(at, 'said');
  fs.writeFileSync(path.join(at, 'git'), `#!/bin/sh\necho "locks=\${GIT_OPTIONAL_LOCKS-}" >> '${said}'\nPATH="\${PATH#*:}" exec git "$@"\n`, { mode: 0o755 });
  const env = { ...process.env, PATH: `${at}:${process.env.PATH}`, TOOLKIT_CHECK_STATE: path.join(at, 'state') }; delete env.GIT_OPTIONAL_LOCKS;
  execFileSync(path.join(REPO, 'bin/check'), ['--step', 's_uncommitted'], { cwd: REPO, encoding: 'utf8', env });
  const calls = fs.readFileSync(said, 'utf8').trim().split('\n'); fs.rmSync(at, { recursive: true, force: true });
  assert.deepEqual([...new Set(calls)], ['locks=0'], 'every git a step of bin/check starts has its optional locks off'); }
const misses = [];
for (const s of list) {
  const label = s.fn === 's_suite' ? s.args[0] : `${s.fn}${s.args[0] ? ' ' + s.args[0] : ''}`;
  let entries, own;
  if (s.fn === 's_suite') { entries = [path.join(REPO, s.args[0])]; own = null; }
  else {
    own = body(s.fn);
    entries = [...own.matchAll(/(?:node|python3|sh|\.\/|cp "\$REPO\/)\s*((?:tools|standards|bin|skills|plugins)\/[\w./-]+|install\.sh)/g)].map((m) => path.join(REPO, m[1])).filter((f) => fs.existsSync(f));
  }
  const need = new Map();
  // the step's own code: its bin/check body, and its entry files, whose writes outside a temp folder are the tree's
  if (own) for (const u of uses('bin/check', own, { entry: true })) if (!need.has(u.split(' unless ')[0])) need.set(u.split(' unless ')[0], `bin/check ${s.fn}()`);
  // a body that moves into a temp clone (cd "$SP/t") runs its entries there: their writes land in the clone
  const inClone = own && [...own.matchAll(/\bcd\s+"\$(\w+)/g)].some(([, v]) => new RegExp(`\\b${v}=\\$\\(mktemp`).test(own));
  needs(entries, { own: own || '', tree: !inClone, need });
  for (const [t, where] of need) if (!covered(t, s.shares)) misses.push(`${label}: uses ${t} (${where}) but declares ${s.shares.join(',') || '-'}`);
}
assert.deepEqual(misses, [], `every step declares what it uses:\n${misses.join('\n')}`);

// The suites' table names only suites that exist.
const table = src.match(/^SUITE_SHARES='\n([\s\S]*?)^'/m);
assert.ok(table, 'bin/check holds SUITE_SHARES');
const suites = new Set(list.filter((s) => s.fn === 's_suite').map((s) => s.args[0]));
const stale = table[1].trim().split('\n').filter((l) => !l.startsWith('#')).map((l) => l.split(/\s+/)[0]).filter((p) => !suites.has(p));
assert.deepEqual(stale, [], 'no line in SUITE_SHARES names a suite that is gone');
// …and every suite has a line: one with none runs alone, and an alone step is a barrier (nothing listed after it
// starts before it ends, and it starts only once every running step ends), so a 1 s suite waited out the land's
// longest step. 2026-12-04: eight such suites held three lands to 828-1090 s; declared, the same steps took 513-602 s
// (check-parallel's own rule over those lands' step times). A suite that needs to run alone says `alone`.
const lined = new Set(table[1].trim().split('\n').filter((l) => !l.startsWith('#')).map((l) => l.split(/\s+/)[0]));
const quick = ((src.match(/^QUICK_SUITES="([^"]+)"/m) || [])[1] || '').split(' ').filter(Boolean);
assert.ok(quick.includes('tools/toolkit-check/test-constants.mjs'), 'bin/check\'s QUICK_SUITES are read, the scan of bare numbers among them');
for (const q of quick) assert.equal(list.filter((s) => s.fn === 's_suite' && s.args[0] === q).length, 1, `${q} runs once in the full check`);
// a suite that asks git for a tree's files (ls-files, grep) can go red on any change, so --quick runs it, before a land
// is queued; one too slow for that is named here with its time. A suite that walks the folders itself is not seen here
const SLOW = { 'tools/shared/test-machines.mjs': 'about 3 s', 'tools/figma-audit/test-probe.mjs': 'about 25 s', 'plugins/design-system-snapshot/tests/test-walk.mjs': 'about 7 s' };
const judgesRepo = (code) => /\(\s*['"]git['"],\s*\[[^\]]*['"](?:ls-files|grep)['"]/.test(code);
assert.ok(judgesRepo(fs.readFileSync(path.join(REPO, 'tools/toolkit-check/test-constants.mjs'), 'utf8')), 'the scan sees a suite that lists the repo');
assert.ok(judgesRepo('execFileSync("git", ["ls-files", ...g], { cwd: root })'), '…in either quotes, the folder given by cwd');
for (const p of Object.keys(SLOW)) assert.ok(suites.has(p) && judgesRepo(fs.readFileSync(path.join(REPO, p), 'utf8')), `${p} in SLOW is a suite that lists the repo`);
const late = [...suites].filter((p) => !quick.includes(p) && !SLOW[p] && judgesRepo(fs.readFileSync(path.join(REPO, p), 'utf8')));
assert.deepEqual(late, [], `every suite that judges the whole repo is in bin/check's QUICK_SUITES, or in SLOW with its time:\n${late.join('\n')}`);
const unlined = [...suites].filter((p) => !lined.has(p) && !quick.includes(p));
assert.deepEqual(unlined, [], `every suite has a line in SUITE_SHARES (\`alone\` where it must run alone):\n${unlined.join('\n')}`);

// Declared by hand, past what the grep reads: the editor test on a project can reach a sync, which writes that
// project's official contracts (serve.mjs), so it never runs beside the steps reading that project's home.
for (const e of list.filter((x) => x.fn === 's_editor')) for (const r of list.filter((x) => (x.fn === 's_specs' || x.fn === 's_mcp') && x.args[0] === e.args[0]))
  assert.ok(e.shares.includes(`project:${e.args[0]}`) && r.shares.includes(`project:${e.args[0]}`), `s_editor ${e.args[0]} and ${r.fn} share project:${e.args[0]}`);
// Declared by hand, past what the grep reads: test-serve starts the editor with the real HOME (only the router and
// the stranger get another), and the editor's project list sweeps the kept snapshots under ~/.toolkit.
assert.ok(list.find((x) => x.args[0] === 'tools/contract-editor/test-serve.mjs').shares.includes('home:toolkit'), 'test-serve declares the home folder it shares');

// A step that skips itself in CI runs only on the Mac: it carries bin/check's `mac` mark (MAC_STEPS), so bin/after-main
// runs it on main once the door merged a piece; unmarked, nothing would (plan wow, W1.9).
assert.deepEqual(unmarkedCiSkips(src), [], 'every step that skips itself in CI carries the mac mark (bin/check MAC_STEPS)');
assert.deepEqual(unknownMacSteps(src), [], 'every mac mark names a step bin/check defines');

// PS2's exit runs at every land: test-separation --live, a suite step of its own with its argument, its shares the suite's.
const sep = list.find((x) => x.fn === 's_suite' && x.args[0] === 'tools/toolkit-check/test-separation.mjs' && x.args[1] === '--live');
assert.ok(sep, 'bin/check lists test-separation.mjs --live');
assert.deepEqual(sep.shares, list.find((x) => x.fn === 's_suite' && x.args[0] === 'tools/toolkit-check/test-separation.mjs' && x.args.length === 1).shares, '…sharing what test-separation.mjs declares');
// PS5's exit runs at every land beside it: test-separation --privacy, the same way.
const priv = list.find((x) => x.fn === 's_suite' && x.args[0] === 'tools/toolkit-check/test-separation.mjs' && x.args[1] === '--privacy');
assert.ok(priv, 'bin/check lists test-separation.mjs --privacy');
assert.deepEqual(priv.shares, sep.shares, '…sharing what test-separation.mjs declares');

console.log(`ok check shares: ${list.length} steps, every use declared`);
