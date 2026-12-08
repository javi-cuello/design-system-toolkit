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
fs.mkdirSync(A.mem('alpha'), { recursive: true }); fs.writeFileSync(path.join(A.mem('alpha'), 'MEMORY.md'), '- [Note](note.md) — a note\n'); fs.writeFileSync(path.join(A.mem('alpha'), 'note.md'), 'from the mini\n');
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
ok('then link gives the cloned project its memory, under this machine\'s own path', fs.lstatSync(B.mem('alpha')).isSymbolicLink() && fs.readFileSync(path.join(B.mem('alpha'), 'note.md'), 'utf8') === 'from the mini\n');
ok('clone again clones nothing', B.run('clone').stdout.trim() === 'every listed project is here');

// both machines append to the log and sync: both converge, every line kept
B.run('sync'); A.run('sync');
fs.appendFileSync(A.log(), '{"kind":"release","id":"a1","at":5}\n'); fs.appendFileSync(B.log(), '{"kind":"open","id":"b2","at":4}\n');
A.run('sync'); r = B.run('sync'); A.run('sync');
const lines = (m) => fs.readFileSync(m.log(), 'utf8').split('\n').filter(Boolean).sort();
ok('lines appended on both machines merge without a conflict, and both converge', r.status === 0 && JSON.stringify(lines(A)) === JSON.stringify(lines(B)) && lines(A).length === 5, `${r.stdout}${r.stderr}\nA ${lines(A).length} B ${lines(B).length}`);

// a stop with nothing changed does no network
ok('--if-changed with nothing changed says so and does nothing', A.run('sync', '--if-changed').stdout.trim() === 'nothing to sync');

// a note changed on both machines: the sync stops, says which, and leaves no rebase half done
fs.writeFileSync(path.join(A.mem('alpha'), 'note.md'), 'the mini says\n'); A.run('sync');
fs.writeFileSync(path.join(B.mem('alpha'), 'note.md'), 'the laptop says\n'); r = B.run('sync');
ok('a markdown note changed on both machines stops the sync, names the file, and is never merged by union', r.status === 1 && /note\.md changed on both machines/.test(r.stdout) && !fs.existsSync(path.join(B.env.TOOLKIT_SHARED_REPO, '.git', 'rebase-merge')) && fs.readFileSync(path.join(B.mem('alpha'), 'note.md'), 'utf8') === 'the laptop says\n', r.stdout + r.stderr);
ok('and the stop is kept for the next session start to say', JSON.parse(fs.readFileSync(path.join(B.state, 'state-sync.json'), 'utf8')).ok === false);

// a memory file that differs before the first link is never overwritten
const C = machine('third'); fs.mkdirSync(path.join(C.projects, 'alpha')); sh(path.join(C.projects, 'alpha'), 'init', '-q');
fs.mkdirSync(C.mem('alpha'), { recursive: true }); fs.writeFileSync(path.join(C.mem('alpha'), 'note.md'), 'a third version\n');
r = C.run('init', remote);
ok('(negative) a memory file that differs from the repo\'s is not linked, and is said', !fs.lstatSync(C.mem('alpha')).isSymbolicLink() && fs.readFileSync(path.join(C.mem('alpha'), 'note.md'), 'utf8') === 'a third version\n' && /alpha: memory not linked, note\.md differ/.test(r.stdout), r.stdout + r.stderr);

fs.rmSync(TMP, { recursive: true, force: true });
console.log(`${n}/${n} passed`);
