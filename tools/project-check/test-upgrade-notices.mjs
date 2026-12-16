#!/usr/bin/env node
/* Tests for upgrade-notices.mjs (PS4): a stand-in toolkit whose green tags turn a stand-in project's copies red, then
   green again; each project copy judged at the newest tag, a red one filed one upgrade notice (bin/report's store), a
   second run filing none, a pin past PIN_WEEKS nagged once, and no project file written.
   Run: node tools/project-check/test-upgrade-notices.mjs */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { git, standInToolkit } from './stand-in-toolkit.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), REAL = path.resolve(HERE, '../..');
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'notices-')));
let passed = 0;
const ok = (name, cond, got) => { assert.ok(cond, `${name}${got === undefined ? '' : `\n  got: ${JSON.stringify(got, null, 1).slice(0, 3000)}`}`); passed++; };
try {
  const LOG = path.join(tmp, 'judged.log'), state = path.join(tmp, 'state'), projects = path.join(tmp, 'projects'), judged = path.join(tmp, 'judged');
  const { tk, put, commit, green } = standInToolkit(tmp, REAL, ['tools/project-check/pin.mjs', 'tools/project-check/upgrade-notices.mjs', 'tools/shared/repo-config.cjs', 'tools/shared/worktree.mjs', 'tools/claude-hooks/reports.mjs', 'tools/claude-hooks/state-dir.mjs']);
  // the project's gate: red where the toolkit's VERSION says so; it logs the copy it read, the commit it ran at and the
  // copy's own `state` file, so the test sees which copy was judged at which tag
  put('tools/project-check/check.mjs', `import fs from 'node:fs';\nimport path from 'node:path';\nimport { handOff } from './pin.mjs';\nconst repo = path.resolve(process.argv[process.argv.indexOf('--repo') + 1]);\nawait handOff(repo, 'tools/project-check/check.mjs');\nconst v = fs.readFileSync(new URL('../../VERSION', import.meta.url), 'utf8').trim();\nlet s = ''; try { s = fs.readFileSync(path.join(repo, 'state'), 'utf8').trim(); } catch { /* no state file: s stays empty */ }\nfs.appendFileSync(process.env.LOG, JSON.stringify({ repo, root: process.env.TOOLKIT_PROJECTS_ROOT, v, s }) + '\\n');\nif (v.endsWith('red')) { console.log('RED a gate the toolkit changed'); process.exit(1); }\nconsole.log('ok');\n`);
  // projects.cjs: homes and stores, of the projects root or, --judged, of the reference copies' root (STANDIN_JUDGED)
  put('tools/snapshot/projects.cjs', `const fs = require('fs'), path = require('path');\nconst root = process.argv[3] === '--judged' ? process.env.STANDIN_JUDGED : process.env.TOOLKIT_PROJECTS_ROOT;\nfor (const p of fs.readdirSync(root).sort()) { const home = path.join(root, p, 'figma-design-system'); if (!fs.existsSync(home)) continue; console.log(p + '\\t' + (process.argv[2] === 'stores' ? path.join(home, 'snapshot', 'components') : home)); }\n`);
  // trial.cjs freeze <base>: the reference copies at their commits into a root of their own (here, a plain copy)
  put('tools/shared/trial.cjs', `const fs = require('fs'), os = require('os'), path = require('path');\nif (process.argv[2] === 'freeze') { const root = path.join(fs.mkdtempSync(path.join(process.env.TMPROOT, 'frozen-' + process.env.TOOLKIT_FREEZE_OWNER + '-')), 'copies'); fs.cpSync(process.env.STANDIN_JUDGED, root, { recursive: true }); fs.appendFileSync(process.env.LOG, JSON.stringify({ froze: process.argv[3] }) + '\\n'); console.log(root); }\nif (process.argv[2] === 'release') for (const f of fs.readdirSync(process.env.TMPROOT)) if (f.startsWith('frozen-' + process.argv[3] + '-')) fs.rmSync(path.join(process.env.TMPROOT, f), { recursive: true, force: true });\n`);
  // check-specs.cjs --rederive-at <base> <store>…: a copy's contracts re-derived at the commit it is judged at
  put('tools/snapshot/check-specs.cjs', `const fs = require('fs');\nif (process.argv[2] === '--rederive-at') { fs.appendFileSync(process.env.LOG, JSON.stringify({ rederived: process.argv[3], stores: process.argv.slice(4) }) + '\\n'); console.log(JSON.stringify({ written: [] })); }\n`);
  put('VERSION', 'A green\n');
  const A = commit('A: green');

  // projects: alpha has a reference copy (and a live checkout the run must not judge); beta has none but a store and a
  // project-green tag on its origin, and is pinned at A; gamma has neither a copy nor a stored component
  const project = (root, name, { pin, store = true } = {}) => {
    const repo = path.join(root, name), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
    fs.mkdirSync(comps, { recursive: true });
    fs.writeFileSync(path.join(repo, 'figma-design-system', 'context.md'), `# ${name}\n`);
    if (store) { fs.mkdirSync(path.join(comps, 'button')); fs.writeFileSync(path.join(comps, 'button', 'contract.json'), '{}\n'); }
    fs.writeFileSync(path.join(repo, 'snapshot.config.json'), JSON.stringify({ project: name, ...(pin ? { toolkitPin: pin } : {}) }, null, 2) + '\n');
    fs.writeFileSync(path.join(repo, 'state'), 'tagged\n');
    execFileSync('git', ['init', '-q', '-b', 'main', repo]); git(repo, 'add', '-A'); git(repo, 'commit', '-qm', 'start');
    return repo;
  };
  fs.mkdirSync(projects); fs.mkdirSync(judged);
  project(judged, 'alpha'); project(projects, 'alpha');
  const beta = project(projects, 'beta', { pin: A }), gamma = project(projects, 'gamma', { store: false });
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', path.join(tmp, 'beta.git')]);
  git(beta, 'remote', 'add', 'origin', path.join(tmp, 'beta.git')); git(beta, 'push', '-q', 'origin', 'main');
  git(beta, 'tag', 'project-green/2026-12-01'); git(beta, 'push', '-q', 'origin', 'refs/tags/project-green/2026-12-01');
  // (beta's later work, never pushed green: the copy is the tag's, never the checkout's)
  fs.writeFileSync(path.join(beta, 'state'), 'live\n'); git(beta, 'commit', '-qam', 'not green yet');
  const betaHead = git(beta, 'rev-parse', 'HEAD');
  fs.mkdirSync(path.join(tmp, 'frozen'));

  const env = { ...process.env, TOOLKIT_STATE_DIR: state, TOOLKIT_PINS: path.join(tmp, 'pins'), TOOLKIT_PROJECTS_ROOT: projects, STANDIN_JUDGED: judged, TMPROOT: path.join(tmp, 'frozen'), LOG, TOOLKIT_REPORTS_FETCH: 'off', TOOLKIT_UPGRADE_TMP: path.join(tmp, 'copies') };
  fs.mkdirSync(env.TOOLKIT_UPGRADE_TMP);
  const run = (...a) => spawnSync(process.execPath, [path.join(tk, 'tools/project-check/upgrade-notices.mjs'), ...a], { encoding: 'utf8', env });
  const events = () => { try { return fs.readFileSync(path.join(state, 'reports.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)); } catch { return []; } };
  const opened = (project) => events().filter((e) => e.kind === 'open' && e.project === project);
  const notes = (id) => events().filter((e) => e.kind === 'triage' && e.id === id).map((e) => e.note);
  const judgedLog = () => (fs.existsSync(LOG) ? fs.readFileSync(LOG, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);

  green(A, 'green/20261001T000000Z');
  const first = run();
  ok('a green tag files nothing: every copy green at it', first.status === 0 && events().length === 0 && /alpha: green at green\/20261001T000000Z/.test(first.stdout) && /beta: green at green\/20261001T000000Z/.test(first.stdout), first);
  ok('…gamma, with no reference copy and nothing stored, is not judged, said', /gamma: no reference copy and no stored component: not judged/.test(first.stdout) && !judgedLog().some((j) => j.repo && j.repo.includes('gamma')), first.stdout);
  ok('…only copies are judged, never a live checkout, each under its copy\'s root', judgedLog().filter((j) => j.repo).every((j) => !j.repo.startsWith(projects) && !j.repo.startsWith(judged) && j.repo.startsWith(j.root)), judgedLog());
  ok('…beta\'s copy is its project-green tag\'s, never its later commit, re-derived at the tag it is judged at', judgedLog().some((j) => j.repo && j.repo.endsWith('/beta') && j.s === 'tagged') && !judgedLog().some((j) => j.s === 'live') && judgedLog().some((j) => j.rederived === A), judgedLog());

  put('VERSION', 'B red\n');
  const B = commit('B: a change that turns the projects red');
  green(B, 'green/20261201T000001Z');
  const dry = run('--dry-run');
  ok('--dry-run files nothing, saying what it would file', dry.status === 0 && events().length === 0 && /would file/.test(dry.stdout), dry);
  const second = run();
  const alphaN = opened('alpha'), betaN = opened('beta');
  const betaRed = betaN.filter((e) => /upgrade notice/.test(notes(e.id).join(' ')));
  ok('a tag that turns a copy red files exactly one upgrade notice to that project', second.status === 0 && alphaN.length === 1 && betaRed.length === 1 && /red at green\/20261201T000001Z/.test(notes(betaRed[0].id)[0]), { out: second.stdout, err: second.stderr, ev: events() });
  ok('…beta\'s copy judged at the tag (its pin set to the tag in the copy) and at its own pin, green there', judgedLog().some((j) => j.repo && j.repo.endsWith('/beta') && j.v === 'B red') && /green at its pin/.test(notes(betaRed[0].id)[0]), { log: judgedLog(), notes: notes(betaRed[0].id) });
  ok('…routed to the project as a ruling for it: its session start lists it, and closing it is the project\'s confirm', events().filter((e) => e.kind === 'triage' && e.id === betaRed[0].id).every((e) => e.class === 'ruling'));
  const nags = () => opened('beta').filter((e) => /pin nag/.test(notes(e.id).join(' ')));
  ok('a pin more than PIN_WEEKS behind the newest green tag is nagged', nags().length === 1 && /pinned at .* weeks behind/.test(notes(nags()[0].id)[0]), events());

  const before = events().length;
  const third = run();
  ok('a second run at the same tag files nothing and adds nothing', third.status === 0 && events().length === before, { out: third.stdout, ev: events().slice(before) });

  put('VERSION', 'C still red\n');
  const C = commit('C: still red');
  green(C, 'green/20261202T000000Z');
  const fourth = run();
  ok('a later tag still red adds to the open notice, never a new one', fourth.status === 0 && opened('beta').length === 2 && opened('alpha').length === 1 && /still red at green\/20261202T000000Z/.test(notes(betaRed[0].id).pop()), { out: fourth.stdout, notes: notes(betaRed[0].id) });
  ok('…and the nag, its pin unmoved, is not said again', nags().length === 1 && notes(nags()[0].id).length === 1, events());

  put('VERSION', 'D green\n');
  const D = commit('D: green again');
  green(D, 'green/20261203T000000Z');
  const fifth = run();
  ok('a tag that turns it green again says so on the notice, leaving it open for the project to close', fifth.status === 0 && opened('beta').length === 2 && /green again at green\/20261203T000000Z/.test(notes(betaRed[0].id).pop()) && /green again/.test(notes(alphaN[0].id).pop()), { out: fifth.stdout, notes: notes(betaRed[0].id) });
  const after = events().length;
  ok('…said once', run().status === 0 && events().length === after, events().slice(after));

  ok('no project file is written: beta\'s checkout as it was, its pin A, gamma and the reference copy untouched', git(beta, 'rev-parse', 'HEAD') === betaHead && git(beta, 'status', '--porcelain') === '' && JSON.parse(fs.readFileSync(path.join(beta, 'snapshot.config.json'), 'utf8')).toolkitPin === A && git(gamma, 'status', '--porcelain') === '' && git(path.join(judged, 'alpha'), 'status', '--porcelain') === '');
  ok('every frozen root and every copy the run took is removed once it is done', fs.readdirSync(path.join(tmp, 'frozen')).length === 0 && fs.readdirSync(env.TOOLKIT_UPGRADE_TMP).length === 0, [fs.readdirSync(path.join(tmp, 'frozen')), fs.readdirSync(env.TOOLKIT_UPGRADE_TMP)]);
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(`${passed} passed`);
