// The state two machines share (state.mjs, bin/state): two machines in a temp folder, one bare remote.
// Run: node tools/claude-hooks/test-state.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const STATE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'state.mjs');
const TMP = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'state-test-')));
let n = 0;
const ok = (name, cond, detail = '') => { n++; assert.ok(cond, `${name}${detail ? `\n  ${detail}` : ''}`); console.log('ok', name); };
const sh = (cwd, ...args) => { const r = spawnSync('git', args, { cwd, encoding: 'utf8' }); if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`); return r.stdout.trim(); };
const ident = (dir) => { sh(dir, 'config', 'user.email', 't@t'); sh(dir, 'config', 'user.name', 't'); };

// the remote, and one project with a remote of its own
const remote = path.join(TMP, 'state.git'); fs.mkdirSync(remote); sh(remote, 'init', '-q', '--bare');
const alphaRemote = path.join(TMP, 'alpha.git'); fs.mkdirSync(alphaRemote); sh(alphaRemote, 'init', '-q', '--bare');

// a machine: its own projects folder, ~/.claude and toolkit state, all under the temp folder
const machine = (name) => {
  const home = path.join(TMP, name);
  const m = { home, projects: path.join(home, 'Projects'), claude: path.join(home, '.claude'), state: path.join(home, '.claude', 'toolkit-state') };
  for (const d of [m.projects, m.state]) fs.mkdirSync(d, { recursive: true });
  m.env = { ...process.env, TOOLKIT_PROJECTS_ROOT: m.projects, TOOLKIT_SHARED_REPO: path.join(m.projects, 'toolkit-state'), TOOLKIT_TRANSCRIPTS: path.join(m.claude, 'projects'), TOOLKIT_STATE_DIR: m.state, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' };
  m.run = (...args) => spawnSync(process.execPath, [STATE, ...args], { env: m.env, encoding: 'utf8' });
  m.mem = (label) => path.join(m.claude, 'projects', path.join(m.projects, label).replace(/[^a-zA-Z0-9]/g, '-'), 'memory');
  m.log = () => path.join(m.state, 'reports.jsonl');
  return m;
};

const A = machine('mini'), B = machine('laptop');

// machine A has a project, its memory and a reports log, from before the shared state
const alpha = path.join(A.projects, 'alpha'); fs.mkdirSync(alpha); sh(alpha, 'init', '-q'); ident(alpha);
fs.writeFileSync(path.join(alpha, 'x'), 'x'); sh(alpha, 'add', '-A'); sh(alpha, 'commit', '-qm', 'x'); sh(alpha, 'remote', 'add', 'origin', alphaRemote); sh(alpha, 'push', '-q', 'origin', 'HEAD');
fs.mkdirSync(A.mem('alpha'), { recursive: true }); fs.writeFileSync(path.join(A.mem('alpha'), 'MEMORY.md'), '- [Note](note.md) — a note\n'); fs.writeFileSync(path.join(A.mem('alpha'), 'note.md'), 'from the mini\n'); fs.mkdirSync(path.join(A.mem('alpha'), 'sub')); fs.writeFileSync(path.join(A.mem('alpha'), 'sub', 'deep.md'), 'deep\n');
fs.writeFileSync(A.log(), '{"kind":"open","id":"a1","at":1}\n{"kind":"claim","id":"a1","at":2}\n');

let r = A.run('init', remote);
ok('init on the first machine moves the log and the memory into the repo and links them back', r.status === 0 && fs.lstatSync(A.log()).isSymbolicLink() && fs.lstatSync(A.mem('alpha')).isSymbolicLink() && fs.readFileSync(A.log(), 'utf8').includes('"a1"'), r.stdout + r.stderr);
ok('the repo lists the project and its remote, and merges the log by union', fs.readFileSync(path.join(A.env.TOOLKIT_SHARED_REPO, 'projects.tsv'), 'utf8') === `alpha\t${alphaRemote}\n` && fs.readFileSync(path.join(A.env.TOOLKIT_SHARED_REPO, '.gitattributes'), 'utf8').includes('reports.jsonl merge=union'));

// machine B, new: it gets the state, clones the projects, and reads the mini's memory through its own path
fs.writeFileSync(B.log(), '{"kind":"open","id":"b0","at":0}\n');
r = B.run('init', remote);
ok('init on a second machine joins its own log lines to the shared ones', r.status === 0 && ['"a1"', '"b0"'].every((s) => fs.readFileSync(B.log(), 'utf8').includes(s)), r.stdout + r.stderr);
r = B.run('clone');
ok('clone clones every listed project this machine lacks', r.status === 0 && fs.existsSync(path.join(B.projects, 'alpha', 'x')), r.stdout + r.stderr);
B.run('link');
ok('then link gives the cloned project its memory, under this machine\'s own path, subfolders and all', fs.lstatSync(B.mem('alpha')).isSymbolicLink() && fs.readFileSync(path.join(B.mem('alpha'), 'note.md'), 'utf8') === 'from the mini\n' && fs.readFileSync(path.join(B.mem('alpha'), 'sub', 'deep.md'), 'utf8') === 'deep\n');
ok('link again changes nothing', B.run('link').stdout.trim() === '');
ok('clone again clones nothing', B.run('clone').stdout.trim() === 'every listed project is here');

// both machines append to the log and sync: both converge, every line kept
B.run('sync'); A.run('sync');
fs.appendFileSync(A.log(), '{"kind":"release","id":"a1","at":5}\n'); fs.appendFileSync(B.log(), '{"kind":"open","id":"b2","at":4}\n');
A.run('sync'); r = B.run('sync'); A.run('sync');
const lines = (m) => fs.readFileSync(m.log(), 'utf8').split('\n').filter(Boolean).sort();
ok('lines appended on both machines merge without a conflict, and both converge', r.status === 0 && JSON.stringify(lines(A)) === JSON.stringify(lines(B)) && lines(A).length === 5, `${r.stdout}${r.stderr}\nA ${lines(A).length} B ${lines(B).length}`);

// a stop with nothing changed does no network
// a report the other machine opened after this one's last sync: bin/report syncs once on a miss, never "no report"
// (2026-12-09: a session on the mini could not find one the laptop had opened an hour before)
const REPORTS = path.join(path.dirname(STATE), 'reports.mjs');
fs.appendFileSync(B.log(), '{"kind":"open","id":"b3","at":6}\n'); B.run('sync');
r = spawnSync(process.execPath, [REPORTS, 'close', 'b3', '--why', 'test'], { env: A.env, encoding: 'utf8' });
ok('bin/report finds a report the other machine opened since the last sync, syncing once', r.status === 0 && /b3 closed/.test(r.stdout) && /not on this machine yet; the shared state: synced/.test(r.stderr), r.stdout + r.stderr);
r = spawnSync(process.execPath, [REPORTS, 'close', 'zz', '--why', 'test'], { env: A.env, encoding: 'utf8' });
ok('(negative) an id no machine has is still "no report", after the one sync', r.status === 1 && /no report zz/.test(r.stderr), r.stdout + r.stderr);
A.run('sync'); B.run('sync');
ok('--if-changed with nothing changed says so and does nothing', A.run('sync', '--if-changed').stdout.trim() === 'nothing to sync');

// a note changed on both machines: the sync stops, says which, and leaves no rebase half done
fs.writeFileSync(path.join(A.mem('alpha'), 'note.md'), 'the mini says\n'); A.run('sync');
fs.writeFileSync(path.join(B.mem('alpha'), 'note.md'), 'the laptop says\n'); r = B.run('sync');
ok('a markdown note changed on both machines stops the sync, names the file, and is never merged by union', r.status === 1 && /note\.md changed on both machines/.test(r.stdout) && !fs.existsSync(path.join(B.env.TOOLKIT_SHARED_REPO, '.git', 'rebase-merge')) && fs.readFileSync(path.join(B.mem('alpha'), 'note.md'), 'utf8') === 'the laptop says\n', r.stdout + r.stderr);
ok('and the stop is kept for the next session start to say', JSON.parse(fs.readFileSync(path.join(B.state, 'state-sync.json'), 'utf8')).ok === false);
const SB = B.env.TOOLKIT_SHARED_REPO;
ok('and this machine\'s commit is kept, unpushed, its working tree clean of any merge', Number(sh(SB, 'rev-list', '--count', 'origin/' + sh(SB, 'rev-parse', '--abbrev-ref', 'HEAD') + '..HEAD')) >= 1 && !fs.existsSync(path.join(SB, '.git', 'MERGE_HEAD')) && !sh(SB, 'status', '--porcelain'));

// a memory file that differs before the first link is never overwritten
const C = machine('third'); fs.mkdirSync(path.join(C.projects, 'alpha')); sh(path.join(C.projects, 'alpha'), 'init', '-q');
fs.mkdirSync(C.mem('alpha'), { recursive: true }); fs.writeFileSync(path.join(C.mem('alpha'), 'note.md'), 'a third version\n'); fs.writeFileSync(path.join(C.mem('alpha'), 'MEMORY.md'), 'the third index\n'); fs.writeFileSync(path.join(C.mem('alpha'), 'own.md'), 'only here\n');
r = C.run('init', remote);
ok('(negative) a memory file that differs from the repo\'s is not linked, and is said', !fs.lstatSync(C.mem('alpha')).isSymbolicLink() && fs.readFileSync(path.join(C.mem('alpha'), 'note.md'), 'utf8') === 'a third version\n' && /alpha: memory not linked, .*note\.md.* differ/.test(r.stdout) && fs.readdirSync(C.mem('alpha')).sort().join() === 'MEMORY.md,note.md,own.md' && !fs.existsSync(path.join(C.env.TOOLKIT_SHARED_REPO, 'memory', 'alpha', 'own.md')), r.stdout + r.stderr);

// a remote that cannot be reached is said, never "synced"; what waits to be pushed is still seen at a stop
const away = path.join(TMP, 'away.git'); fs.renameSync(remote, away);
fs.appendFileSync(A.log(), '{"kind":"open","id":"a9","at":9}\n');
r = A.run('sync');
ok('an unreachable remote fails the sync and says so, kept for the next start', r.status === 1 && /could not reach the remote/.test(r.stdout) && JSON.parse(fs.readFileSync(path.join(A.state, 'state-sync.json'), 'utf8')).ok === false, r.stdout + r.stderr);
ok('--if-changed still syncs a commit the remote lacks', A.run('sync', '--if-changed').stdout.trim() !== 'nothing to sync');
fs.renameSync(away, remote);
ok('and once the remote is back, the line goes out', A.run('sync').status === 0 && Number(sh(A.env.TOOLKIT_SHARED_REPO, 'rev-list', '--count', 'origin/' + sh(A.env.TOOLKIT_SHARED_REPO, 'rev-parse', '--abbrev-ref', 'HEAD') + '..HEAD')) === 0);

// a sync another process holds is left alone, its result not overwritten
const lock = path.join(A.env.TOOLKIT_SHARED_REPO, '.git', 'toolkit-sync.lock'); fs.mkdirSync(lock); fs.writeFileSync(path.join(lock, 'pid'), String(process.pid));
const before = fs.readFileSync(path.join(A.state, 'state-sync.json'), 'utf8');
r = A.run('sync');
ok('a sync held by a live process is not run twice, and the last result stays', /another sync is running/.test(r.stdout) && fs.readFileSync(path.join(A.state, 'state-sync.json'), 'utf8') === before);
fs.writeFileSync(path.join(lock, 'pid'), '999999');
ok('a lock whose process is gone is taken over', A.run('sync').stdout.trim() === 'synced' && !fs.existsSync(lock));

// a file whose last commit names its hand is that hand's to commit (report 1f0ab622)
{ const SA = A.env.TOOLKIT_SHARED_REPO, plan = path.join(SA, 'plans', 'a [b].md'), free = path.join(SA, 'plans', 'free.md'), subject = (f) => sh(SA, 'log', '-1', '--format=%s', '--', `:(literal)${f}`);
  fs.mkdirSync(path.dirname(plan), { recursive: true }); fs.writeFileSync(plan, 'one\n'); fs.writeFileSync(free, 'one\n');
  sh(SA, 'add', '-A'); sh(SA, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'the plan\n\nHand: the lead', '--', ':(literal)plans/a [b].md'); A.run('sync');
  fs.writeFileSync(plan, 'two\n'); fs.writeFileSync(free, 'two\n'); sh(SA, 'add', '-A'); r = A.run('sync');
  ok('a change to a file whose last commit names its hand is left, staged or not, and said; the rest is synced', r.status === 0 && subject('plans/a [b].md') === 'the plan' && /^state: /.test(subject('plans/free.md')) && sh(SA, 'status', '--porcelain') === 'M "plans/a [b].md"' && /^synced; left for the hand .*plans\/a \[b\]\.md$/m.test(r.stdout), `${r.stdout}${r.stderr}\n${sh(SA, 'status', '--porcelain')}`);
  ok('…and it is kept for the next session start to say', /a \[b\]\.md/.test(JSON.parse(fs.readFileSync(path.join(A.state, 'state-sync.json'), 'utf8')).left));
  ok('…and with that alone changed nothing is committed', /left for the hand/.test(A.run('sync', '--if-changed').stdout) && subject('plans/a [b].md') === 'the plan' && fs.readFileSync(plan, 'utf8') === 'two\n');
  sh(SA, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'the plan again\n\nHand: the lead', '--', ':(literal)plans/a [b].md'); r = A.run('sync', '--if-changed');
  ok('…and once its hand commits it, it goes out', r.stdout.trim() === 'synced' && !sh(SA, 'status', '--porcelain') && sh(SA, 'rev-list', '--count', '@{u}..HEAD') === '0', r.stdout + r.stderr);
  // renamed by git or by hand, or removed: left whole
  const st = () => sh(SA, 'status', '--porcelain'), clean = () => { sh(SA, 'reset', '-q', '--hard'); sh(SA, 'clean', '-qfd'); }, moved = path.join(SA, 'plans', ' moved.md');
  for (const [how, go] of [['git mv', () => sh(SA, 'mv', 'plans/a [b].md', 'plans/ moved.md')], ['a rename by hand', () => fs.renameSync(plan, moved)], ['a removal', () => fs.rmSync(plan)], ['a move, all of it rewritten,', () => { fs.rmSync(plan); fs.writeFileSync(moved, 'nothing of it\n'); }], ['a folder in place', () => { fs.rmSync(plan); fs.mkdirSync(plan); fs.writeFileSync(path.join(plan, 'x.md'), 'x\n'); }]]) {
    go(); fs.appendFileSync(free, `${how}\n`); const was = sh(SA, 'rev-parse', 'HEAD'); r = A.run('sync');
    ok(`…${how} of it is left, and the rest synced`, r.status === 0 && sh(SA, 'diff', '--name-only', was, 'HEAD') === 'plans/free.md' && /a \[b\]\.md/.test(r.stdout) && st() !== '', `${r.stdout}${r.stderr}\n${st()}`); clean(); }
  // the other machine changed it too: a clean merge keeps its hand, and a change waiting here says what it holds up
  const as = (dir, who) => sh(dir, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qam', `the plan by ${who}\n\nHand: ${who}`), E = machine('fifth'), ten = (a, b) => `${a}\n${'line\n'.repeat(10)}${b}\n`;
  fs.writeFileSync(plan, ten(1, 1)); as(SA, 'the lead'); A.run('sync'); E.run('init', remote); const SE = E.env.TOOLKIT_SHARED_REPO, planE = path.join(SE, 'plans', 'a [b].md');
  fs.writeFileSync(planE, ten(1, 2)); as(SE, 'the lead'); E.run('sync'); fs.writeFileSync(plan, ten(2, 1)); as(SA, 'the lead'); A.run('sync');
  ok('(the two were merged)', /^state: merge/.test(sh(SA, 'log', '-1', '--format=%s')) && fs.readFileSync(plan, 'utf8') === ten(2, 2));
  fs.writeFileSync(plan, ten(3, 2)); r = A.run('sync'); ok('…a merge does not take its hand away', /left for the hand/.test(r.stdout) && st() === 'M "plans/a [b].md"', `${r.stdout}\n${st()}`);
  E.run('sync'); fs.writeFileSync(planE, ten(2, 4)); as(SE, 'the lead'); fs.writeFileSync(path.join(SE, 'plans', 'other.md'), 'x\n'); E.run('sync'); r = A.run('sync');
  ok('…changed on the other machine too, the sync says whose commit its work waits for, never "synced"', r.status === 1 && /stays out until plans\/a \[b\]\.md/.test(r.stdout) && fs.readFileSync(plan, 'utf8') === ten(3, 2), r.stdout + r.stderr);
  // git cannot say whose it is: nothing goes in
  { const at = path.join(TMP, 'no-log'), real = spawnSync('sh', ['-c', 'command -v git'], { encoding: 'utf8' }).stdout.trim(), head = sh(SA, 'rev-parse', 'HEAD'); fs.mkdirSync(at); fs.writeFileSync(path.join(at, 'git'), `#!/bin/sh\ncase " $* " in *" log "*) echo broken >&2; exit 1;; esac\nexec '${real}' "$@"\n`, { mode: 0o755 });
    const x = spawnSync(process.execPath, [STATE, 'sync'], { env: { ...A.env, PATH: `${at}:${process.env.PATH}` }, encoding: 'utf8' }); ok('…a git that cannot say whose a file is stops the sync', x.status === 1 && /could not be read, nothing was committed: broken/.test(x.stdout) && sh(SA, 'rev-parse', 'HEAD') === head, `${x.stdout}${x.stderr}`); }
  // removed here by hand while the other machine changed it: never brought back in silence
  fs.rmSync(plan); r = A.run('sync'); ok('…removed here and changed there, it is not brought back, and it is said', r.status === 1 && !fs.existsSync(plan) && /stays out until/.test(r.stdout), r.stdout + r.stderr); fs.writeFileSync(plan, ten(3, 2));
  as(SA, 'the lead'); r = A.run('sync'); ok('…and once committed both come together', r.status === 0 && fs.readFileSync(plan, 'utf8') === ten(3, 4) && fs.existsSync(path.join(SA, 'plans', 'other.md')) && !st(), r.stdout + r.stderr);
  // a new file waiting beside a removed plan, where the other machine has a folder of that name; and a plan removed on both
  fs.rmSync(plan); fs.writeFileSync(path.join(SA, 'plans', 'e'), 'x\n'); E.run('sync'); fs.mkdirSync(path.join(SE, 'plans', 'e')); fs.writeFileSync(path.join(SE, 'plans', 'e', 'x'), 'x\n'); E.run('sync');
  r = A.run('sync'); ok('…a file left in the way of the other machine\'s work is said, never "synced"', r.status === 1 && /could not move this copy forward \(.*plans\/e/.test(r.stdout), r.stdout + r.stderr); fs.rmSync(path.join(SA, 'plans', 'e'));
  fs.rmSync(planE); as(SE, 'the lead'); E.run('sync'); r = A.run('sync'); ok('…one removed on both machines holds nothing up', r.status === 0 && !st() && fs.existsSync(path.join(SA, 'plans', 'e', 'x')), `${r.stdout}${r.stderr}\n${st()}`);
  // what main's own staging clears stays cleared: a change staged and undone, a file ignored but tracked, a folder replaced by a file
  const other = path.join(SE, 'plans', 'free.md'), sent = (name) => { const x = A.run('sync'); ok(`…${name} does not hold a sync up`, x.status === 0 && /^synced/.test(x.stdout) && !st() && sh(SA, 'rev-list', '--count', 'HEAD..@{u}') === '0', `${x.stdout}${x.stderr}\n${st()}`); };
  const was = fs.readFileSync(free, 'utf8'); E.run('sync'); fs.writeFileSync(other, 'from there\n'); E.run('sync'); fs.writeFileSync(free, 'staged\n'); sh(SA, 'add', '-A'); fs.writeFileSync(free, was); sent('a change staged and then undone');
  fs.writeFileSync(path.join(SA, '.gitignore'), 'free.md\n'); fs.writeFileSync(free, 'ignored, tracked\n'); sent('a tracked file that is ignored');
  fs.mkdirSync(path.join(SA, 'plans', 'd')); fs.writeFileSync(path.join(SA, 'plans', 'd', 'x'), 'x\n'); A.run('sync'); fs.rmSync(path.join(SA, 'plans', 'd'), { recursive: true }); fs.writeFileSync(path.join(SA, 'plans', 'd'), 'x\n'); sent('a folder replaced by a file');
  // (git's list of them is over 1 MB, what a call holds unless told)
  const lots = path.join(SA, 'plans', 'n'.repeat(200)); fs.mkdirSync(lots); for (let i = 0; i < 2600; i++) fs.writeFileSync(path.join(lots, `${'m'.repeat(200)}${i}`), ''); sent('a list of new files over 1 MB'); }

// a memory link someone pointed elsewhere is said, never replaced; a project's row is never rewritten
const D = machine('fourth'); fs.mkdirSync(path.join(D.projects, 'alpha')); sh(path.join(D.projects, 'alpha'), 'init', '-q'); sh(path.join(D.projects, 'alpha'), 'remote', 'add', 'origin', 'git@elsewhere:alpha.git');
fs.mkdirSync(path.dirname(D.mem('alpha')), { recursive: true }); fs.mkdirSync(path.join(TMP, 'mine')); fs.symlinkSync(path.join(TMP, 'mine'), D.mem('alpha'));
r = D.run('init', remote);
ok('a memory link pointing elsewhere is said and left', /alpha: memory is a link elsewhere/.test(r.stdout) && fs.readlinkSync(D.mem('alpha')) === path.join(TMP, 'mine'), r.stdout + r.stderr);
ok('a project another machine listed keeps its row, whatever this one calls its remote', fs.readFileSync(path.join(D.env.TOOLKIT_SHARED_REPO, 'projects.tsv'), 'utf8') === `alpha\t${alphaRemote}\n`);

// a clone git stops with no output of its own still says why (a 240 MB project, cut off at the old 60 s limit, said "()")
const E = machine('fifth'); const ES = E.env.TOOLKIT_SHARED_REPO; fs.mkdirSync(ES, { recursive: true }); sh(ES, 'init', '-q');
fs.writeFileSync(path.join(ES, 'projects.tsv'), 'gone\tfile:///nowhere.git\n');
const realGit = spawnSync('sh', ['-c', 'command -v git'], { encoding: 'utf8' }).stdout.trim();
const bin = path.join(TMP, 'fakebin'); fs.mkdirSync(bin);
fs.writeFileSync(path.join(bin, 'git'), `#!/bin/sh\n[ "$1" = clone ] && kill -TERM $$\nexec ${realGit} "$@"\n`, { mode: 0o755 });
r = spawnSync(process.execPath, [STATE, 'clone'], { env: { ...E.env, PATH: `${bin}:${process.env.PATH}` }, encoding: 'utf8' });
ok('a clone stopped without a word says what stopped it', /gone: not cloned \(stopped by SIGTERM\)/.test(r.stdout), r.stdout + r.stderr);

fs.rmSync(TMP, { recursive: true, force: true });
console.log(`${n}/${n} passed`);
