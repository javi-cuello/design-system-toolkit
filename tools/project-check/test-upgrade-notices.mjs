#!/usr/bin/env node
/* Tests for upgrade-notices.mjs (PS4): a stand-in toolkit whose green tags turn a stand-in project's copies red, then
   green again; each project copy judged at the newest tag, a red one filed one upgrade notice (bin/report's store), a
   second run filing none, a red one naming the sheets and new settings, a pin past PIN_WEEKS nagged once, nothing filed again once confirmed, a project red at its own
   pin's tag left alone, a gate that cannot run not judged, two runs at once filing once, an unresolvable pin not nagged,
   the pinned copies pruned (an archived project's pin kept), a project judged at its pin building only its own copy
   there, a pin said caught up and later behind said again, and no project file written.
   Run: node tools/project-check/test-upgrade-notices.mjs */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { git, standInToolkit } from './stand-in-toolkit.mjs';
import { sheetsIn, OWED } from './upgrade-notices.mjs';
const store = createRequire(import.meta.url)('../snapshot/store.cjs');

const HERE = path.dirname(fileURLToPath(import.meta.url)), REAL = path.resolve(HERE, '../..');
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'notices-')));
let passed = 0;
const ok = (name, cond, got) => { assert.ok(cond, `${name}${got === undefined ? '' : `\n  got: ${JSON.stringify(got, null, 1).slice(0, 3000)}`}`); passed++; };
try {
  const LOG = path.join(tmp, 'judged.log'), state = path.join(tmp, 'state'), projects = path.join(tmp, 'projects'), judged = path.join(tmp, 'judged');
  // (named from the call, not destructured: check-shares follows a name set from tmp, so the stand-in's writes read as temp)
  const st = standInToolkit(tmp, REAL, ['tools/project-check/pin.mjs', 'tools/project-check/upgrade-notices.mjs', 'tools/shared/green-tags.cjs', 'tools/shared/quiet-git.cjs', 'tools/shared/toolkit-pin.cjs', 'tools/shared/privacy.cjs', 'tools/shared/repo-config.cjs', 'tools/shared/worktree.mjs', 'tools/claude-hooks/reports.mjs', 'tools/claude-hooks/state-dir.mjs']);
  const tk = st.tk, put = st.put, commit = st.commit, green = st.green;
  // the project's gate: red where the toolkit's VERSION says so; it logs the copy it read, the commit it ran at and the
  // copy's own `state` file, so the test sees which copy was judged at which tag. Up to C it is an older toolkit's, whose
  // hook gate and commit gates are red in every copy
  put('tools/project-check/check.mjs', `import fs from 'node:fs';\nimport path from 'node:path';\nimport { handOff } from './pin.mjs';\nconst repo = path.resolve(process.argv[process.argv.indexOf('--repo') + 1]);\nawait handOff(repo, 'tools/project-check/check.mjs');\nconst v = fs.readFileSync(new URL('../../VERSION', import.meta.url), 'utf8').trim();\nlet s = ''; try { s = fs.readFileSync(path.join(repo, 'state'), 'utf8').trim(); } catch { /* no state file: s stays empty */ }\nfs.appendFileSync(process.env.LOG, JSON.stringify({ repo, root: process.env.TOOLKIT_PROJECTS_ROOT, v, s, copy: process.env.TOOLKIT_JUDGED_COPY }) + '\\n');\nif (v.endsWith('broken')) { console.error('the gate could not run'); process.exit(2); }\nconst old = 'ABC'.includes(v[0]), red = v.endsWith('red');\nif (old) { console.log('no loose end added on this branch     RED — not run: no upstream branch to count commits from; supply it'); console.log('a push runs this check     RED (0s) — no hook'); }\nif (red) { console.log('sheets     RED (0s)'); console.log('  to-code: ' + fs.readFileSync(new URL('../../SHEETS', import.meta.url), 'utf8').trim()); }\nconst n = (old ? 2 : 0) + (red ? 1 : 0);\nconsole.log('toolkit gates: ' + (n ? n + ' RED' : 'green'));\nprocess.exit(n ? 1 : 0);\n`);
  // projects.cjs: homes and stores, of the projects root or, --judged, of the reference copies' root (STANDIN_JUDGED);
  // required, its context document's name and a project's phase, as its project block states it
  put('tools/snapshot/projects.cjs', `const fs = require('fs'), path = require('path');\nconst CONTEXT = 'design-system-context.md';\nconst project = (doc) => { try { const m = fs.readFileSync(doc, 'utf8').match(/"phase": "(\\w+)"/); return { phase: m ? m[1] : 'design' }; } catch { return { error: 'cannot read ' + doc }; } };\nconst archivedHome = (home) => project(path.join(home, CONTEXT)).phase === 'archived';\nmodule.exports = { CONTEXT, project, archivedHome };\nif (require.main === module) { const root = process.argv[3] === '--judged' ? process.env.STANDIN_JUDGED : process.env.TOOLKIT_PROJECTS_ROOT;\nfor (const p of fs.readdirSync(root).sort()) { const home = path.join(root, p, 'figma-design-system'); if (!fs.existsSync(home)) continue; console.log(p + '\\t' + (process.argv[2] === 'stores' ? path.join(home, 'snapshot', 'components') : home)); } }\n`);
  // trial.cjs freeze <base>: the reference copies into a root of their own, one new repo with one commit made now, as the
  // real freeze leaves it, each project's own commit in its account alone (metaOf)
  put('tools/shared/trial.cjs', `const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');\nconst g = (d, ...a) => execFileSync('git', ['-C', d, '-c', 'user.name=t', '-c', 'user.email=t@localhost', ...a], { encoding: 'utf8' }).trim();\nmodule.exports = { metaOf: (root) => JSON.parse(fs.readFileSync(path.join(root, '.git', 'toolkit-frozen.json'), 'utf8')) };\nif (process.argv[2] === 'freeze') { const root = path.join(fs.mkdtempSync(path.join(process.env.TMPROOT, 'frozen-' + process.env.TOOLKIT_FREEZE_OWNER + '-')), 'copies'); fs.cpSync(process.env.STANDIN_JUDGED, root, { recursive: true }); const commits = fs.readdirSync(root).map((label) => ({ label, sha: g(path.join(root, label), 'rev-parse', 'HEAD'), tag: process.env.STANDIN_TAG || null, time: process.env.STANDIN_TAG ? null : Number(g(path.join(root, label), 'show', '-s', '--format=%ct', 'HEAD')) * 1000 })); for (const c of commits) fs.rmSync(path.join(root, c.label, '.git'), { recursive: true }); g(root, 'init', '-q', '-b', 'main'); g(root, 'add', '-A', '-f'); g(root, 'commit', '-qm', 'frozen reference copies'); fs.writeFileSync(path.join(root, '.git', 'toolkit-frozen.json'), JSON.stringify({ commits })); fs.appendFileSync(process.env.LOG, JSON.stringify({ froze: process.argv[3] }) + '\\n'); console.log(root); }\nif (process.argv[2] === 'release') for (const f of fs.readdirSync(process.env.TMPROOT)) if (f.startsWith('frozen-' + process.argv[3] + '-')) fs.rmSync(path.join(process.env.TMPROOT, f), { recursive: true, force: true });\n`); // not-shared: a stand-in script's text, run only in the temp toolkit's copy
  // check-specs.cjs --rederive-at <base> <store>…: a copy's contracts re-derived at the commit it is judged at
  put('tools/snapshot/check-specs.cjs', `const fs = require('fs');\nif (process.argv[2] === '--rederive-at') { fs.appendFileSync(process.env.LOG, JSON.stringify({ rederived: process.argv[3], stores: process.argv.slice(4) }) + '\\n'); console.log(JSON.stringify({ written: [] })); }\n`);
  // the sheets a red gate says it would write otherwise, in to-code.mjs --check's words, and the settings a project may state
  const settings = (...names) => put('standards/audit-settings.json', JSON.stringify({ 'audit-keys': { components: Object.fromEntries(names.map((n) => [n, 'what it sets'])), derived: Object.fromEntries(names.map((n) => [`${n}Worked`, 'worked out from it'])) } }));
  put('SHEETS', ''); settings('rootHeight');
  put('VERSION', 'A green\n');
  // (dated a minute back, with the projects below: git dates a commit by the second, and what comes after them is later)
  process.env.GIT_COMMITTER_DATE = `${Math.floor(Date.now() / 1000) - 60} +0000`;
  const A = commit('A: green');

  // projects: alpha has a reference copy (and a live checkout the run must not judge); beta has none but a store and a
  // project-green tag on its origin, and is pinned at A; gamma has neither a copy nor a stored component
  // (root by its name under tmp, so check-shares reads the writes below as the temp folder's)
  const project = (root, name, { pin, store = true, phase } = {}) => {
    const repo = path.join(tmp, root, name), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
    fs.mkdirSync(comps, { recursive: true });
    fs.writeFileSync(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# ${name}\n${phase ? `\n\`\`\`json project\n{ "name": "${name}", "phase": "${phase}" }\n\`\`\`\n` : ''}`);
    if (store) { fs.mkdirSync(path.join(comps, 'button')); fs.writeFileSync(path.join(comps, 'button', 'contract.json'), '{}\n'); }
    fs.writeFileSync(path.join(repo, 'snapshot.config.json'), JSON.stringify({ project: name, ...(pin ? { toolkitPin: pin } : {}) }, null, 2) + '\n');
    fs.writeFileSync(path.join(repo, 'state'), 'tagged\n');
    execFileSync('git', ['init', '-q', '-b', 'main', repo]); git(repo, 'add', '-A'); git(repo, 'commit', '-qm', 'start');
    return repo;
  };
  fs.mkdirSync(projects); fs.mkdirSync(judged);
  project('judged', 'alpha'); project('projects', 'alpha');
  const beta = project('projects', 'beta', { pin: A }), gamma = project('projects', 'gamma', { store: false });
  // omega is archived (snapshot-standard 18): stored, pinned at A and tagged green on its origin, yet never judged nor nagged
  const omega = project('projects', 'omega', { pin: A, phase: 'archived' });
  // (and a reference copy of it, archived too: judged by no gate either, review of the archived phase, 2026-12-16)
  project('judged', 'omega', { phase: 'archived' });
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', path.join(tmp, 'omega.git')]);
  git(omega, 'remote', 'add', 'origin', path.join(tmp, 'omega.git')); git(omega, 'push', '-q', 'origin', 'main');
  git(omega, 'tag', 'project-green/20261201T000000Z'); git(omega, 'push', '-q', 'origin', 'refs/tags/project-green/20261201T000000Z');
  // sigma's context document routes a library to a repo outside its own: its copy cannot stand in for it (the document
  // read by its real name, design-system-context.md: under `context.md` it was never read, so never refused)
  const sigma = project('projects', 'sigma');
  fs.appendFileSync(path.join(sigma, 'figma-design-system', 'design-system-context.md'), `\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo: path.join(tmp, 'elsewhere'), files: {} })}\n\`\`\`\n`);
  git(sigma, 'commit', '-qam', 'routing');
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', path.join(tmp, 'sigma.git')]);
  git(sigma, 'remote', 'add', 'origin', path.join(tmp, 'sigma.git')); git(sigma, 'push', '-q', 'origin', 'main');
  git(sigma, 'tag', 'project-green/20261201T000000Z'); git(sigma, 'push', '-q', 'origin', 'refs/tags/project-green/20261201T000000Z');
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', path.join(tmp, 'beta.git')]);
  git(beta, 'remote', 'add', 'origin', path.join(tmp, 'beta.git')); git(beta, 'push', '-q', 'origin', 'main');
  git(beta, 'tag', 'project-green/20261201T000000Z'); git(beta, 'push', '-q', 'origin', 'refs/tags/project-green/20261201T000000Z');
  // (beta's later work, never pushed green: the copy is the tag's, never the checkout's)
  fs.writeFileSync(path.join(beta, 'state'), 'live\n'); git(beta, 'commit', '-qam', 'not green yet');
  const betaHead = git(beta, 'rev-parse', 'HEAD');
  // (a name of another form on it, pushed by hand, sorting after the real one: never read as a project-green tag)
  git(beta, 'push', '-q', 'origin', `${betaHead}:refs/tags/project-green/zz-by-hand`);
  // (and a newer tag of the right form on that commit, which origin's main never reached: a refused push leaves one)
  git(beta, 'push', '-q', 'origin', `${betaHead}:refs/tags/project-green/20261202T000000Z`);
  fs.mkdirSync(path.join(tmp, 'frozen'));
  delete process.env.GIT_COMMITTER_DATE;

  const env = { ...process.env, TOOLKIT_STATE_DIR: state, TOOLKIT_PINS: path.join(tmp, 'pins'), TOOLKIT_PROJECTS_ROOT: projects, STANDIN_JUDGED: judged, TMPROOT: path.join(tmp, 'frozen'), LOG, TOOLKIT_REPORTS_FETCH: 'off', TOOLKIT_UPGRADE_TMP: path.join(tmp, 'copies') };
  fs.mkdirSync(env.TOOLKIT_UPGRADE_TMP);
  const run = (...a) => spawnSync(process.execPath, [path.join(tk, 'tools/project-check/upgrade-notices.mjs'), ...a], { encoding: 'utf8', env });
  const events = () => { try { return fs.readFileSync(path.join(state, 'reports.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)); } catch { return []; } };
  const opened = (project) => events().filter((e) => e.kind === 'open' && e.project === project);
  // (a notice's first note is in its open event, open's triage; each later one a triage event)
  const notes = (id) => events().filter((e) => e.id === id && (e.kind === 'triage' || (e.kind === 'open' && e.triage))).map((e) => (e.kind === 'open' ? e.triage.note : e.note));
  const confirmAll = (project) => { for (const e of opened(project)) fs.appendFileSync(path.join(state, 'reports.jsonl'), JSON.stringify({ at: Date.now(), kind: 'confirm', id: e.id, project }) + '\n'); };
  const judgedLog = () => (fs.existsSync(LOG) ? fs.readFileSync(LOG, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);

  green(A, 'green/20261001T000000Z');
  const first = run();
  ok('a green tag files nothing: every copy green at it', first.status === 0 && events().length === 0 && /alpha: green at green\/20261001T000000Z/.test(first.stdout) && /beta: green at green\/20261001T000000Z/.test(first.stdout), first);
  ok('…sigma, routed to a repo outside its own, is not judged, said', /sigma: its routing names a repo outside its own/.test(first.stdout) && !judgedLog().some((j) => j.repo && j.repo.endsWith('/sigma')), first.stdout);
  ok('…gamma, with no reference copy and nothing stored, is not judged, said', /gamma: no reference copy and no stored component: not judged/.test(first.stdout) && !judgedLog().some((j) => j.repo && j.repo.includes('gamma')), first.stdout);
  ok('…only copies are judged, never a live checkout, each under its copy\'s root', judgedLog().filter((j) => j.repo).every((j) => !j.repo.startsWith(projects) && !j.repo.startsWith(judged) && j.repo.startsWith(j.root)), judgedLog());
  ok('…every copy judged as a copy (TOOLKIT_JUDGED_COPY: its hook gate not applicable, check.mjs)', judgedLog().filter((j) => j.repo).every((j) => j.copy === '1'), judgedLog());
  ok('…beta\'s copy is its project-green tag\'s, never its later commit, a hand-named tag nor a tag off origin\'s main on it, re-derived at the tag it is judged at', judgedLog().some((j) => j.repo && j.repo.endsWith('/beta') && j.s === 'tagged') && !judgedLog().some((j) => j.s === 'live') && judgedLog().some((j) => j.rederived === A), judgedLog());

  put('VERSION', 'B red\n');
  put('SHEETS', [...['a', 'b', 'c', 'd', 'e'].map((n) => `${n}.css differs from what the contract generates`), 'f.css was generated and its component is deleted from the library: to-code removes it'].join('; ') + ' (code-standard rule 23)\n');
  settings('rootHeight', 'rootWidth');
  const B = commit('B: a change that turns the projects red');
  green(B, 'green/20261201T000001Z');
  const dry = run('--dry-run');
  ok('--dry-run files nothing, saying what it would file', dry.status === 0 && events().length === 0 && /would file/.test(dry.stdout), dry);
  const tagged = spawnSync(process.execPath, [path.join(tk, 'tools/project-check/upgrade-notices.mjs'), '--dry-run'], { encoding: 'utf8', env: { ...env, STANDIN_TAG: 'project-green/20991231T000000Z' } });
  ok('…a copy taken at a green tag is measured from that tag\'s day', /alpha: would file: .*no setting is new since 2099-12-31/.test(tagged.stdout), tagged);
  const logAtB = judgedLog().length, trace = path.join(tmp, 'git-trace.log');
  const second = spawnSync(process.execPath, [path.join(tk, 'tools/project-check/upgrade-notices.mjs')], { encoding: 'utf8', env: { ...env, GIT_TRACE: trace } });
  const sigmaClones = fs.readFileSync(trace, 'utf8').split('\n').filter((l) => / clone .*sigma\.git/.test(l)).length;
  // (a pin's base is built for the one project judged at it: no reference copy frozen there, no other project cloned;
  // GIT_TRACE counts the clones of sigma's origin, which the second run takes once, for the new tag)
  ok('…beta judged at its own pin builds beta\'s copy there alone: nothing frozen at A for alpha, unpinned, sigma cloned once', sigmaClones === 1 && !judgedLog().slice(logAtB).some((j) => j.froze === A) && judgedLog().slice(logAtB).some((j) => j.rederived === A), judgedLog().slice(logAtB));
  const alphaN = opened('alpha'), betaN = opened('beta');
  const betaRed = betaN.filter((e) => /upgrade notice/.test(notes(e.id).join(' ')));
  ok('a tag that turns a copy red files exactly one upgrade notice to that project', second.status === 0 && alphaN.length === 1 && betaRed.length === 1 && /red at green\/20261201T000001Z/.test(notes(betaRed[0].id)[0]), { out: second.stdout, err: second.stderr, ev: events() });
  ok('…beta\'s copy judged at the tag (its pin set to the tag in the copy) and at its own pin, green there', judgedLog().some((j) => j.repo && j.repo.endsWith('/beta') && j.v === 'B red') && /green at its pin/.test(notes(betaRed[0].id)[0]), { log: judgedLog(), notes: notes(betaRed[0].id) });
  const sheets = (since) => new RegExp(`: 6 generated sheets would change or go \\(a\\.css, b\\.css, c\\.css, d\\.css, e\\.css and 1 more\\), and the settings new since ${since} that may keep them: components\\.rootWidth$`);
  ok('a notice names the sheets the tag would change and the settings new since the pin, or since the commit judged of a project with none',
    sheets(`its pin ${A.slice(0, 10)}`).test(notes(betaRed[0].id)[0]) && sheets('\\d{4}-\\d\\d-\\d\\d, the day the commit judged was made or tagged green').test(notes(alphaN[0].id)[0]), [notes(betaRed[0].id), notes(alphaN[0].id)]);
  ok('a project pinned at a toolkit whose gate still counts a copy\'s commits is judged on its own gates: its notice filed, those reds left out of it',
    !/no upstream|a push runs/.test(betaRed[0].actual) && /sheets +RED/.test(betaRed[0].actual), betaRed[0]);
  ok('…routed to the project as a ruling for it in its open event, one append: its session start lists it, and closing it is the project\'s confirm', events().filter((e) => e.id === betaRed[0].id).length === 1 && opened('beta').every((e) => e.triage && e.triage.class === 'ruling'), events());
  const nags = () => opened('beta').filter((e) => /pin nag/.test(notes(e.id).join(' ')));
  ok('an archived project is said and never judged, its red tag filing it no notice and its old pin no nag', opened('omega').length === 0 && /omega: archived \(its context document's phase\): not judged, its pin not nagged/.test(second.stdout) && !judgedLog().some((j) => j.repo && j.repo.endsWith('/omega')), { out: second.stdout, ev: opened('omega') });
  ok('a pin more than PIN_WEEKS behind the newest green tag is nagged', nags().length === 1 && /pinned at .* weeks behind/.test(notes(nags()[0].id)[0]), events());

  const before = events().length;
  const third = run();
  ok('a second run at the same tag files nothing and adds nothing', third.status === 0 && events().length === before, { out: third.stdout, ev: events().slice(before) });

  // (the sheets move, then move back: each time said, whatever an earlier tag's note named)
  const sheetsAtB = fs.readFileSync(path.join(tk, 'SHEETS'), 'utf8');
  for (const [i, s, names] of [[2, 'z.css has no contract\n', /still red at .*: 1 generated sheet would change or go \(z\.css\)/], [3, '', /still red at .*: no generated sheet would change now$/], [4, 'z.css has no contract\n', /still red at .*: 1 generated sheet would change or go \(z\.css\)/], [5, sheetsAtB, /still red at .*: 6 generated sheets would change or go/]]) {
    put('VERSION', `B${i} red\n`); put('SHEETS', s); green(commit(`B${i}: other sheets`), `green/20261201T0${i}0000Z`);
    const r = run();
    ok(`a later tag that moves other sheets, or none, says so (${i})`, r.status === 0 && names.test(notes(betaRed[0].id).pop().split('; ').pop()), notes(betaRed[0].id));
  }

  put('VERSION', 'C still red\n');
  const C = commit('C: still red');
  green(C, 'green/20261202T000000Z');
  const fourth = run();
  ok('a later tag still red adds to the open notice, never a new one', fourth.status === 0 && opened('beta').length === 2 && opened('alpha').length === 1 && /still red at green\/20261202T000000Z/.test(notes(betaRed[0].id).pop()), { out: fourth.stdout, notes: notes(betaRed[0].id) });
  ok('…the sheets it named already not said again', !/generated sheet/.test(notes(betaRed[0].id).pop().split('; ').pop()), notes(betaRed[0].id));
  ok('…and the nag, its pin unmoved, is not said again', nags().length === 1 && notes(nags()[0].id).length === 1, events());

  put('VERSION', 'D green\n');
  const D = commit('D: green again');
  green(D, 'green/20261203T000000Z');
  const fifth = run();
  ok('a tag that turns it green again says so on the notice, leaving it open for the project to close', fifth.status === 0 && opened('beta').length === 2 && /green again at green\/20261203T000000Z/.test(notes(betaRed[0].id).pop()) && /green again/.test(notes(alphaN[0].id).pop()), { out: fifth.stdout, notes: notes(betaRed[0].id) });
  const after = events().length;
  ok('…said once', run().status === 0 && events().length === after, events().slice(after));
  put('VERSION', 'D again red\n');
  green(commit('D: red again'), 'green/20261203T120000Z');
  const redAgain = run();
  ok('…and red again after that green, the sheets that move are named again', redAgain.status === 0 && /^red again at green\/20261203T120000Z .*: 6 generated sheets would change or go/.test(notes(betaRed[0].id).pop().split('; ').pop()), { out: redAgain.stdout, notes: notes(betaRed[0].id) });

  // the project confirms each: a later run at the same tag files nothing again, the nag of an unmoved pin included
  confirmAll('alpha'); confirmAll('beta');
  const confirmed = events().length, sixth = run();
  ok('once the project confirms, a run at the same tag files nothing: no nag again for a pin already nagged', sixth.status === 0 && events().length === confirmed, { out: sixth.stdout, ev: events().slice(confirmed) });

  // E red: delta is pinned at E itself (its project-green tag says so) and red there: its own red, nothing filed
  put('VERSION', 'E red\n'); put('SHEETS', '');
  const E = commit('E: red again');
  green(E, 'green/20261204T000000Z');
  const delta = project('projects', 'delta', { pin: E });
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', path.join(tmp, 'delta.git')]);
  git(delta, 'remote', 'add', 'origin', path.join(tmp, 'delta.git')); git(delta, 'push', '-q', 'origin', 'main');
  git(delta, 'tag', 'project-green/20261204T000000Z'); git(delta, 'push', '-q', 'origin', 'refs/tags/project-green/20261204T000000Z');
  const seventh = run();
  ok('a project pinned at the newest tag and red there is its own red: said, nothing filed', seventh.status === 0 && opened('delta').length === 0 && /delta: red at green\/20261204T000000Z, the toolkit it pins: the project's own red, no notice/.test(seventh.stdout), { out: seventh.stdout, err: seventh.stderr });
  const eNotices = opened('beta').filter((e) => notes(e.id).some((n) => n.includes('green/20261204T000000Z')));
  ok('…beta, its last notice confirmed, gets a new one for E', eNotices.length === 1, events());
  ok('…naming no sheet where none would change', !/generated sheet/.test(notes(eNotices[0].id).join()), notes(eNotices[0].id));
  confirmAll('beta'); confirmAll('alpha');
  const atE = events().length, eighth = run();
  ok('a notice the project confirmed is never filed again for the same tag', eighth.status === 0 && events().length === atE, { out: eighth.stdout, ev: events().slice(atE) });

  // F: a gate that cannot run (exit 2: a hand-off refused, a crash) is not judged, never red
  put('VERSION', 'F broken\n');
  const F = commit('F: a gate that cannot run');
  green(F, 'green/20261205T000000Z');
  const atF = events().length, ninth = run();
  ok('a gate that exits other than 0 or 1 is not judged: said, nothing filed', ninth.status === 0 && events().length === atF && /beta: its gate at .* exited 2 .*not judged/.test(ninth.stdout) && /alpha: its gate at .* exited 2 .*not judged/.test(ninth.stdout), { out: ninth.stdout, ev: events().slice(atF) });

  // G red, two runs at once: the run's filing is under a lock, so the second sees the first's notice. The lock held
  // here first: neither files while it is held; released, one notice each, never two
  put('VERSION', 'G red\n');
  const G = commit('G: red, judged by two runs at once');
  green(G, 'green/20261206T000000Z');
  const lock = path.join(state, 'upgrade-notices.lock');
  fs.mkdirSync(lock); fs.writeFileSync(path.join(lock, 'pid'), String(process.pid));
  const atG = events().length, judgedG = () => judgedLog().filter((j) => j.v === 'G red' && j.repo && j.repo.endsWith('/alpha')).length;
  const go = () => new Promise((res) => { const c = spawn(process.execPath, [path.join(tk, 'tools/project-check/upgrade-notices.mjs')], { env }); let out = ''; c.stdout.on('data', (d) => { out += d; }); c.stderr.on('data', (d) => { out += d; }); c.on('exit', (code) => res({ code, out })); });
  const both = Promise.all([go(), go()]);
  const until = Date.now() + 60000;
  while (judgedG() < 2 && Date.now() < until) await new Promise((r) => setTimeout(r, 100));
  await new Promise((r) => setTimeout(r, 1500));
  ok('…while the lock is held, neither run files', judgedG() === 2 && events().length === atG, { judged: judgedG(), ev: events().slice(atG) });
  fs.rmSync(lock, { recursive: true, force: true });
  const ran = await both;
  const gNotices = (p) => opened(p).filter((e) => notes(e.id).some((n) => n.includes('green/20261206T000000Z')));
  ok('…released, the two runs file one notice per project, never two', ran.every((r) => r.code === 0) && gNotices('alpha').length === 1 && gNotices('beta').length === 1, { ran, ev: events().slice(atG) });

  // an unresolvable pin: its nag never reads "caught up" (weeks NaN)
  const nagged = nags()[0];
  const cfg = path.join(beta, 'snapshot.config.json'), was = fs.readFileSync(cfg, 'utf8');
  fs.writeFileSync(cfg, JSON.stringify({ project: 'beta', toolkitPin: 'f'.repeat(40) }, null, 2) + '\n');
  fs.appendFileSync(path.join(state, 'reports.jsonl'), JSON.stringify({ at: Date.now(), kind: 'reopen', id: nagged.id, project: 'beta' }) + '\n');
  fs.appendFileSync(path.join(state, 'reports.jsonl'), JSON.stringify({ at: Date.now(), kind: 'triage', id: nagged.id, class: 'ruling', note: notes(nagged.id).pop() }) + '\n');
  const atN = events().length, tenth = run();
  ok('a pin no commit here names is said and not nagged: never "caught up"', tenth.status === 0 && !events().slice(atN).some((e) => /caught up/.test(e.note || '')) && /beta: added to .*: its pin ffffffffff is no commit here: not nagged/.test(tenth.stdout), { out: tenth.stdout, ev: events().slice(atN) });
  // (S28's review: the open nag was left naming the pin it was filed for)
  ok('…said on the open nag, once', notes(nagged.id).pop().split('; ').pop() === 'its pin ffffffffff is no commit here: not nagged' && (() => { const n = events().length; return run().status === 0 && events().length === n; })(), notes(nagged.id));
  fs.writeFileSync(cfg, was);

  // the pinned copies: only the newest tag's and each project's pin are kept
  const pinsLeft = fs.readdirSync(env.TOOLKIT_PINS).filter((n) => /^[0-9a-f]{40}$/.test(n)).sort();
  ok('after a run, the pinned copies kept are the newest tag\'s and each project\'s pin, the rest pruned', JSON.stringify(pinsLeft) === JSON.stringify([A, E, G].sort()), { pinsLeft, A, E, G });

  ok('no project file is written: beta\'s checkout as it was, its pin A, gamma and the reference copy untouched', git(beta, 'rev-parse', 'HEAD') === betaHead && git(beta, 'status', '--porcelain') === '' && JSON.parse(fs.readFileSync(path.join(beta, 'snapshot.config.json'), 'utf8')).toolkitPin === A && git(gamma, 'status', '--porcelain') === '' && git(path.join(judged, 'alpha'), 'status', '--porcelain') === '');
  ok('every frozen root and every copy the run took is removed once it is done', fs.readdirSync(path.join(tmp, 'frozen')).length === 0 && fs.readdirSync(env.TOOLKIT_UPGRADE_TMP).length === 0, [fs.readdirSync(path.join(tmp, 'frozen')), fs.readdirSync(env.TOOLKIT_UPGRADE_TMP)]);
  // (an open nag naming the pin is said again when the pin's standing changes, caught up or behind)
  {
    fs.writeFileSync(cfg, JSON.stringify({ project: 'beta', toolkitPin: G }, null, 2) + '\n');
    // (a nag's note grows by '; ': its last part is what the run said last)
    const lastSaid = () => notes(nagged.id).pop().split('; ').pop();
    const caught = run();
    ok('a nagged pin moved to the newest tag: the open nag says caught up', caught.status === 0 && /^caught up: pinned at /.test(lastSaid()) && lastSaid().includes(G.slice(0, 10)), { out: caught.stdout, notes: notes(nagged.id) });
    put('VERSION', 'H green\n');
    const H = commit('H: green, eight weeks on');
    green(H, 'green/20270201T000000Z');
    const behindAgain = run();
    ok('…that same pin, fallen PIN_WEEKS behind a later tag, is said on the nag again', behindAgain.status === 0 && /^now pinned at .* weeks behind the newest green tag green\/20270201T000000Z/.test(lastSaid()) && lastSaid().includes(G.slice(0, 10)), { out: behindAgain.stdout, notes: notes(nagged.id) });
    const again = events().length;
    ok('…and said once', run().status === 0 && events().length === again, events().slice(again));
    // an archived project still pins: the gates on its commits still run there (snapshot-standard 18), so its pinned
    // copy is kept, never pruned as unused
    fs.writeFileSync(cfg, was);
    const ocfg = path.join(omega, 'snapshot.config.json'), owas = fs.readFileSync(ocfg, 'utf8');
    fs.writeFileSync(ocfg, JSON.stringify({ project: 'omega', toolkitPin: G }, null, 2) + '\n');
    const kept = run();
    fs.writeFileSync(ocfg, owas);
    ok('an archived project\'s pinned copy is kept: the gates on its commits still hand off to it', kept.status === 0 && fs.existsSync(path.join(env.TOOLKIT_PINS, G)) && !/pinned copy .* pruned/.test(kept.stdout.split('\n').filter((l) => l.includes(G.slice(0, 10))).join('\n')), { out: kept.stdout, pins: fs.readdirSync(env.TOOLKIT_PINS) });
    // (S28's review: a pin set but not a full commit returned before the open nag was read, leaving it naming the old pin)
    fs.writeFileSync(cfg, JSON.stringify({ project: 'beta', toolkitPin: G.slice(0, 8) }, null, 2) + '\n');
    const shortPin = run();
    ok('…and a pin set but not a full commit is said on the open nag, not nagged', shortPin.status === 0 && lastSaid() === `pins toolkit "${G.slice(0, 8)}", not a full commit: not nagged`, { out: shortPin.stdout, notes: notes(nagged.id) });
    fs.writeFileSync(cfg, was);
  }
  // (S28's review: a pin that is not a full commit, refused by the project's own gate, was judged here as a commit)
  {
    const cfgD = path.join(delta, 'snapshot.config.json');
    fs.writeFileSync(cfgD, JSON.stringify({ project: 'delta', toolkitPin: E.slice(0, 8) }, null, 2) + '\n');
    git(delta, 'commit', '-qam', 'a short pin'); git(delta, 'push', '-q', 'origin', 'main');
    git(delta, 'tag', 'project-green/20261207T000000Z'); git(delta, 'push', '-q', 'origin', 'refs/tags/project-green/20261207T000000Z');
    const atS = judgedLog().length, short = run();
    ok('a pin that is not a full commit is said and not judged, nor nagged', short.status === 0 && new RegExp(`delta: pins toolkit "${E.slice(0, 8)}", not a full commit: not judged`).test(short.stdout) && /delta: (added to \S+: )?pins toolkit "[0-9a-f]{8}", not a full commit: not nagged/.test(short.stdout) && !judgedLog().slice(atS).some((j) => j.repo && j.repo.endsWith('/delta')), { out: short.stdout, err: short.stderr, log: judgedLog().slice(atS) });
  }
  // (the reds an old toolkit's gate holds in a copy, in check.mjs's own words: its run over a repo with no upstream and no hook)
  {
    const bare = path.join(tmp, 'no-upstream');
    execFileSync('git', ['init', '-q', bare]); fs.writeFileSync(path.join(bare, 'snapshot.config.json'), '{}');
    const reds = spawnSync(process.execPath, [path.join(REAL, 'tools/project-check/check.mjs'), '--repo', bare, '--plan'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_JUDGED_COPY: '' } }).stdout.split('\n').filter((l) => OWED.test(l));
    ok('the reds left out are those the real gate says of a repo with no upstream and no hook', reds.length === 4 && reds.some((l) => l.startsWith('a push runs this check')), reds);
  }
  // the words are to-code's: read off a real run of its --check, over a made-up library that changed since its sheets were
  // generated, one sheet edited, one component gone, one sheet with no contract and one written by hand
  {
    const lib = path.join(tmp, 'real-sheets'), sheet = (n) => path.join(lib, 'styles', `${n}.css`);
    const paths = { components: 'components', componentStyles: 'styles' };
    fs.mkdirSync(lib);
    fs.writeFileSync(path.join(lib, 'snapshot.config.json'), JSON.stringify({ paths, framework: 'react', styles: { naming: { kind: 'class', prefix: 'ds-', part: '__' } } }));
    const deliver = (...names) => store.writeLibrary({ icons: [], tokens: { _meta: { file: 'Made-up kit', fileKey: 'f1' }, collections: {}, textStyles: [], paintStyles: [], effects: [] },
      components: names.map((name, i) => ({ name, id: `${i + 1}:1`, key: `key-${name}`, page: name, props: { Size: ['Small'] }, variants: [{ name: 'Size=Small', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', align: 'MIN/MIN', children: [{ name: 'Label', type: 'TEXT', text: 'Label', fills: ['Ink'], sizing: 'HUG/HUG' }] }] })) }, store.paths(lib, paths), { ids: ['f1'], files: [['f1']] });
    const toCode = (...a) => spawnSync(process.execPath, [path.join(REAL, 'tools/component-contract/to-code.mjs'), '--repo', lib, ...a], { encoding: 'utf8' });
    deliver('Tag', 'Chip', 'Badge', 'Card'); const wrote = toCode();
    fs.appendFileSync(sheet('tag'), '/* moved */\n'); fs.copyFileSync(sheet('card'), sheet('stray'));
    fs.writeFileSync(sheet('badge'), '.badge { color: red }\n');
    // (code beside a gone component's spec keeps its folder, so the store still says where it went)
    for (const n of ['chip', 'badge']) fs.writeFileSync(path.join(lib, 'components', n, 'own.test.tsx'), '// written by hand\n');
    deliver('Tag', 'Card'); const real = toCode('--check');
    ok('the sheets a notice names are those a real to-code --check says it would write otherwise or remove, a hand-written one left out',
      wrote.status === 0 && real.status === 1 && /badge\.css is hand-written/.test(real.stderr) && JSON.stringify(sheetsIn(real.stderr).sort()) === JSON.stringify(['chip.css', 'stray.css', 'tag.css']), { wrote: wrote.stderr, err: real.stderr });
  }
  // (review 2026-12-16: the scheduled run's fetch of the toolkit's origin never prompts and is bounded, its process group
  // killed past the bound: a hung ssh (an expired token, a passphrase) held the run without end)
  {
    const fake = path.join(tmp, 'hang-ssh'), spid = path.join(tmp, 'hang.pid'), was = git(tk, 'remote', 'get-url', 'origin');
    fs.writeFileSync(fake, `#!/bin/sh\nsleep 30 & echo $! > '${spid}'\nwait\n`, { mode: 0o755 });
    git(tk, 'remote', 'set-url', 'origin', 'ssh://fakehost/toolkit.git');
    const t0 = Date.now(), hung = spawnSync(process.execPath, [path.join(tk, 'tools/project-check/upgrade-notices.mjs')], { encoding: 'utf8', env: { ...env, GIT_SSH_COMMAND: fake, TOOLKIT_ORIGIN_TIMEOUT_MS: '1500', TOOLKIT_FETCH_TIMEOUT_MS: '1500' }, timeout: 25000 });
    git(tk, 'remote', 'set-url', 'origin', was);
    const sleeper = fs.existsSync(spid) ? +fs.readFileSync(spid, 'utf8') : 0, alive = (q) => { try { process.kill(q, 0); return true; } catch { return false; } };
    // (a SIGKILLed child stays listed until the system collects it, a moment longer on a busy machine: still red if it stays)
    const took = Date.now() - t0; for (let i = 0; i < 100 && sleeper && alive(sleeper); i++) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20);
    ok('a toolkit origin that hangs: the run stops past its bounds, says origin could not be asked, ssh\'s child stopped too', hung.status === 2 && /could not be asked/.test(hung.stderr) && took < 15000 && sleeper > 0 && !alive(sleeper), { status: hung.status, stderr: hung.stderr, ms: Date.now() - t0, sleeper, alive: sleeper > 0 && alive(sleeper) });
  }
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(`${passed} passed`);
