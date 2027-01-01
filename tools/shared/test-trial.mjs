#!/usr/bin/env node
// The project-write guard (trial.cjs): from a toolkit checkout whose code is not main's (HEAD off its upstream, no
// upstream, or tracked edits under tools/), a command that writes refuses a real project (one a registered project's
// layout names, under the default root beside the toolkit or a registered root, never their temp/) and writes nothing;
// the same command writes a copy (trial.cjs copy), the real one with TOOLKIT_WRITE_PROJECT=1, or its own repo under
// TOOLKIT_WRITE_REPO; a read-only mode still runs; main's code writes (bin/land's re-derive). The contract editor
// answers a request's own refusal before the guard's. A scratch toolkit holding this tree's tools, its own bare
// remote, and throwaway project repos beside it.
// 2026-12-02: a draw run from a branch not yet landed wrote into a project's repo and every other land went red.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { notBuilt } from './built.mjs';
import { freePort } from './free-port.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), TOP = path.join(HERE, '..', '..');
const mk = (p) => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), p)));
const tmp = mk('test-trial-'), other = mk('test-trial-outside-'), reg = mk('test-trial-registered-');
// (the scratch toolkit's default projects root is tmp itself, the folder beside it: no TOOLKIT_PROJECTS_ROOT; the
// registered roots are this test's own file, empty unless a case fills it)
const roots = path.join(tmp, 'roots');
fs.writeFileSync(roots, '');
const env = { ...process.env, TOOLKIT_LOCK_DIR: path.join(tmp, 'lock'), TOOLKIT_ROUND_TRIP_ROOTS: roots, GIT_AUTHOR_NAME: 't', GIT_COMMITTER_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_EMAIL: 't@t' };
for (const k of ['TOOLKIT_WRITE_PROJECT', 'TOOLKIT_WRITE_REPO', 'TOOLKIT_PROJECTS_ROOT', 'TOOLKIT_WORKTREE']) delete env[k];
const git = (dir, ...a) => execFileSync('git', ['-C', dir, ...a], { encoding: 'utf8', env, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
let n = 0;
const ok = (what, cond, detail) => { assert.ok(cond, `${what}${detail === undefined ? '' : `\n${typeof detail === 'string' ? detail : JSON.stringify(detail, null, 1)}`}`); n++; };
const servers = [];
try {
  // the scratch toolkit, on its remote's main
  const remote = path.join(tmp, 'toolkit.git'), tk = path.join(tmp, 'toolkit');
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', remote]);
  execFileSync('git', ['clone', '-q', remote, tk], { stdio: 'ignore' });
  for (const d of ['tools', 'standards', 'knowledge', 'plugins/design-system-snapshot']) fs.cpSync(path.join(TOP, d), path.join(tk, d), { recursive: true, filter: (s) => notBuilt(s) && !/[\\/](\.git|tests)$/.test(s) });
  git(tk, 'add', '.'); git(tk, 'commit', '-qm', 'base'); git(tk, 'push', '-q', 'origin', 'main');

  const req = createRequire(path.join(tk, 'tools', 'snapshot', 'x.cjs'));
  const { compact } = req('./spec.cjs');
  const ctx = (label, routing, settings = {}, preface = '') => `# ${label}\n\n${preface}\`\`\`json snapshot-routing\n${JSON.stringify(routing, null, 2)}\n\`\`\`\n\n\`\`\`json audit-settings\n${JSON.stringify(settings, null, 2)}\n\`\`\`\n`;
  const key = 'AbCdEfGhIjKl0123', lib = { library: { key, id: key, roles: ['components', 'tokens'] } };
  const button = { name: 'Button', type: 'COMPONENT_SET', componentPropertyDefinitions: { Size: { type: 'VARIANT', defaultValue: 'md', variantOptions: ['md', 'lg'] } },
    variants: ['md', 'lg'].map((s, i) => ({ name: `Size=${s}`, type: 'COMPONENT', layoutMode: 'HORIZONTAL', paddingLeft: 12 + 4 * i, paddingRight: 12 + 4 * i, children: [{ name: 'Label', type: 'TEXT', characters: 'Label' }] })) };
  const compsOf = (r) => path.join(r, 'figma-design-system', 'snapshot', 'components');
  // a throwaway project in its own repo: a context document and one stored spec, nothing derived
  const project = (at, label, { routing = { files: lib }, settings = { libraries: { [key]: {} } }, init = true, preface = '' } = {}) => {
    const repo = path.join(at, label), home = path.join(repo, 'figma-design-system');
    fs.mkdirSync(path.join(compsOf(repo), 'button'), { recursive: true });
    fs.writeFileSync(path.join(home, 'design-system-context.md'), ctx(label, routing, settings, preface));
    fs.writeFileSync(path.join(compsOf(repo), 'button', 'figma.json'), JSON.stringify(compact(button), null, 2));
    if (init) { git(at, 'init', '-q', '-b', 'main', label); git(repo, 'add', '.'); git(repo, 'commit', '-qm', 'start'); }
    return { repo, home };
  };
  const { repo, home } = project(tmp, 'px');
  // one whose repo builds its tokens (snapshot.config.json names paths.styles; its snapshot beside it)
  const pt = project(tmp, 'pt', { routing: { repo: path.join(tmp, 'pt'), files: { library: { key: 'TtTtTtTtTt12', id: 'TtTtTtTtTt12', roles: ['tokens'] } } }, init: false });
  fs.writeFileSync(path.join(pt.repo, 'snapshot.config.json'), JSON.stringify({ toolkit: '~/x', project: 'pt', paths: { styles: 'styles' } }));
  fs.writeFileSync(path.join(pt.repo, 'tokens.json'), JSON.stringify({ collections: {} }));
  git(tmp, 'init', '-q', '-b', 'main', 'pt'); git(pt.repo, 'add', '.'); git(pt.repo, 'commit', '-qm', 'start');
  const label = 'px';

  const cc = path.join(tk, 'tools', 'component-contract'), trialCjs = path.join(tk, 'tools', 'shared', 'trial.cjs');
  const node = (args, extra = {}) => spawnSync(process.execPath, args, { encoding: 'utf8', env: { ...env, ...extra } });
  const writeContracts = (r = repo, extra) => node([path.join(cc, 'write.cjs'), compsOf(r)], extra);
  const makePanel = (extra) => node([path.join(cc, 'eval.mjs'), '--project', label, '--make-panel', '1'], extra);
  const report = (extra) => node([path.join(cc, 'eval.mjs'), '--project', label], extra);
  // the guard asked directly, of a path: the refusal's first line, or 'null'
  const asked = (p, extra) => { const r = node(['-e', `const w = require(${JSON.stringify(trialCjs)}).projectWriteRefusal(${JSON.stringify(p)}); console.log(w ? w.split('\\n')[0] : 'null')`], extra); return r.stdout.trim() || r.stderr; };
  const status = (r = repo) => git(r, 'status', '--porcelain', '--untracked-files=all');
  const said = (r) => `${r.status}\n${r.stdout}${r.stderr}`;
  const refused = (r) => r.status === 2 && /^refused: .*a real project/m.test(r.stderr) && /trial\.cjs copy/.test(r.stderr) && /TOOLKIT_WRITE_PROJECT=1/.test(r.stderr);

  // a branch not on origin/main: every write into a real project refuses and the project stays as it was
  git(tk, 'checkout', '-q', '-b', 'trial-x'); fs.writeFileSync(path.join(tk, 'NEW'), '1'); git(tk, 'add', 'NEW'); git(tk, 'commit', '-qm', 'not landed');
  const w = writeContracts();
  ok('branch, real project: write.cjs refuses, naming the copy and the override', refused(w), said(w));
  const p = makePanel();
  ok('branch, real project: eval.mjs --make-panel refuses', refused(p), said(p));
  const r = report();
  ok('branch, real project: a read-only mode (eval.mjs\'s report) runs, never refused', r.status !== 2 && !/refused:/.test(r.stderr), said(r));
  ok('branch, real project: the project\'s git status is empty after them all', status() === '', status());

  // the snapshot's own writers: deliver.cjs (not --pinned) and unpack.mjs into a project's store
  const payload = path.join(tmp, 'payload.json'); fs.writeFileSync(payload, '{}');
  const dl = node([path.join(tk, 'tools', 'snapshot', 'deliver.cjs'), label, 'library', payload]);
  ok('branch, real project: deliver.cjs refuses a delivery', refused(dl), said(dl));
  const dp = node([path.join(tk, 'tools', 'snapshot', 'deliver.cjs'), label, '--pinned']);
  ok('branch, real project: deliver.cjs --pinned only reads, never refused', !/refused: .*a real project/.test(dp.stderr), said(dp));
  const up = node([path.join(tk, 'tools', 'snapshot', 'unpack.mjs'), payload, path.join(home, 'snapshot')]);
  ok('branch, real project: unpack.mjs into its store refuses, as from-snapshot.mjs does', refused(up), said(up));
  ok('…and the project is untouched', status() === '', status());
  // in process, as the router and mcp.mjs call it: deliver() and repin() answer the refusal, never exit, and write nothing
  const inproc = node(['-e', `const P = require(${JSON.stringify(path.join(tk, 'tools', 'snapshot', 'projects.cjs'))}), D = require(${JSON.stringify(path.join(tk, 'tools', 'snapshot', 'deliver.cjs'))});
    const p = P.projects().list.find((x) => x.name === 'px');
    (async () => { const d = await D.deliver(p, 'library', {}, { say: () => {}, under: () => {} }); const r = await D.repin(p); console.log(JSON.stringify({ d, r })); })();`], { FIGMA_TOKEN: 'stub' });
  const got = (() => { try { return JSON.parse(inproc.stdout.trim().split('\n').pop()); } catch { return null; } })();
  ok('branch, real project: deliver() called in process answers { result: refused, why } and writes nothing', inproc.status === 0 && got && got.d.result === 'refused' && /^refused: .*a real project/.test(got.d.why) && status() === '', said(inproc));
  ok('branch, real project: repin() with a Figma token answers refused and writes nothing', got && got.r === 'refused' && status() === '', said(inproc));
  // unpack(), writeDtcg() and tokenBuild() called in process: each its own refusal, nothing written
  const fns = node(['--input-type=module', '-e', `const U = await import(${JSON.stringify(path.join(tk, 'tools', 'snapshot', 'unpack.mjs'))}), F = await import(${JSON.stringify(path.join(tk, 'tools', 'tokens', 'from-snapshot.mjs'))}), B = await import(${JSON.stringify(path.join(tk, 'tools', 'tokens', 'build.mjs'))});
    const u = U.unpack({ kind: 'library', tokens: {} }, ${JSON.stringify(path.join(home, 'snapshot'))});
    let w = null; try { F.writeDtcg({ collections: {} }, ${JSON.stringify(path.join(home, 'dtcg'))}); } catch (e) { w = e.refused ? e.message : 'threw ' + e.message; }
    const b = await B.tokenBuild(${JSON.stringify(path.join(tmp, 'pt'))});
    console.log(JSON.stringify({ u: u.refused || null, w, b: b.code === 2 ? b.err.join(' ') : 'code ' + b.code + ' ' + b.err.join(' ') }));`]);
  const fn = (() => { try { return JSON.parse(fns.stdout.trim().split('\n').pop()); } catch { return null; } })();
  ok('branch, real project: unpack() in process answers its refusal, nothing written', fn && /^refused: .*a real project/.test(fn.u) && status() === '', said(fns));
  ok('branch, real project: writeDtcg() in process throws its refusal, nothing written', fn && /^refused: .*a real project/.test(fn.w) && status() === '', said(fns));
  ok('branch, real project: tokenBuild() in process answers its refusal (code 2), nothing written', fn && /^refused: .*a real project/.test(fn.b) && status(path.join(tmp, 'pt')) === '', said(fns));
  // mcp.mjs collect: asked before Figma is read, exit 2
  const mc = node([path.join(tk, 'tools', 'snapshot', 'mcp.mjs'), 'collect', label, '1:1'], { FIGMA_TOKEN: 'stub' });
  ok('branch, real project: mcp.mjs collect refuses before reading Figma, exit 2', refused(mc) && status() === '', said(mc));
  // the router: a snapshot posted to a real project is answered 409, nothing written
  // (a project of its own, the one claiming this file: the others here share one library key)
  const pw = project(tmp, 'pw', { routing: { files: { library: { key: 'WwWwWwWwWw12', id: 'WwWwWwWwWw12', roles: ['components', 'tokens'] } } } });
  const pairing = path.join(tmp, 'pairing'); fs.writeFileSync(pairing, 'trial-pairing-code-0123\n', { mode: 0o600 });
  const port = await freePort();
  const router = spawn(process.execPath, [path.join(tk, 'tools', 'snapshot', 'router.mjs'), '--port', String(port)], { stdio: ['ignore', 'pipe', 'pipe'], env: { ...env, SNAPSHOT_QUIET: '1', TOOLKIT_UNCLAIMED: path.join(tmp, 'unclaimed'), TOOLKIT_PAIRING: pairing } });
  servers.push(router);
  await new Promise((done, fail) => { let b = ''; router.stdout.on('data', (c) => { b += c; if (b.includes('In Figma')) done(); }); router.on('exit', () => fail(new Error(`the router exited: ${b}`))); setTimeout(() => fail(new Error(`the router never started: ${b}`)), 15000); });
  const posted = await fetch(`http://127.0.0.1:${port}/library?code=trial-pairing-code-0123`, { method: 'POST', body: JSON.stringify({ tokens: { _meta: { file: 'UI library', fileId: 'WwWwWwWwWw12', fileKey: 'WwWwWwWwWw12' }, collections: {}, textStyles: [], paintStyles: [], effects: [] }, components: [], icons: [], iconSets: [] }) });
  const answer = await posted.text();
  ok('branch, real project: the router answers a snapshot 409 with the refusal, nothing written', posted.status === 409 && /refused: .*a real project/.test(answer) && status(pw.repo) === '', `${posted.status} ${answer}`);
  router.kill();
  // a routed repo whose snapshot.config.json is not there yet: the layout cannot be read, the routing still names it
  const nocfg = path.join(other, 'nocfg');
  fs.mkdirSync(nocfg);
  project(tmp, 'pq', { routing: { repo: nocfg, files: { library: { key: 'QqQqQqQqQq12', id: 'QqQqQqQqQq12', roles: ['components'] } } } });
  ok('a routed repo with no snapshot.config.json yet is still the project\'s', /^refused: .* is in pq, a real project/.test(asked(path.join(nocfg, 'x.css'))), asked(path.join(nocfg, 'x.css')));
  // the list of projects is read again at once when a project is added under a root, never a minute late
  const memo = node(['-e', `const fs = require('fs'), T = require(${JSON.stringify(trialCjs)}), at = ${JSON.stringify(path.join(tmp, 'pm', 'figma-design-system', 'x.json'))};
    const before = T.projectWriteRefusal(at);
    fs.mkdirSync(${JSON.stringify(path.join(tmp, 'pm', 'figma-design-system'))}, { recursive: true });
    fs.writeFileSync(${JSON.stringify(path.join(tmp, 'pm', 'figma-design-system', 'design-system-context.md'))}, ${JSON.stringify(ctx('pm', { files: { library: { key: 'MmMmMmMmMm12', id: 'MmMmMmMmMm12', roles: ['components'] } } }))});
    console.log(JSON.stringify([before, T.projectWriteRefusal(at) ? 'refused' : null]));`]);
  ok('a project added under a root is guarded at once, in the same process', memo.stdout.trim() === '[null,"refused"]', said(memo));

  // a path not there yet, spelt in another case, on a case-blind disk: still the project's
  const upper = path.join(path.dirname(tmp), path.basename(tmp).toUpperCase());
  if (fs.existsSync(upper)) ok('a path not there yet in another case is the project\'s (the nearest folder there read in its own case)', /^refused:/.test(asked(path.join(upper, 'PX', 'figma-design-system', 'new', 'x.json'))), asked(path.join(upper, 'PX', 'figma-design-system', 'new', 'x.json')));
  else console.log('skip: the disk is case-sensitive, no other spelling to try');

  // a project whose code repo is routed outside the projects root: that repo is the project's too
  const code = path.join(other, 'code');
  fs.mkdirSync(path.join(code, 'src'), { recursive: true });
  fs.writeFileSync(path.join(code, 'snapshot.config.json'), JSON.stringify({ toolkit: tk, project: 'pc', paths: { components: 'design/components' } }, null, 2));
  fs.mkdirSync(path.join(code, 'design', 'components', 'button'), { recursive: true });
  fs.writeFileSync(path.join(code, 'design', 'components', 'button', 'figma.json'), JSON.stringify(compact(button), null, 2));
  git(other, 'init', '-q', '-b', 'main', 'code'); git(code, 'add', '.'); git(code, 'commit', '-qm', 'start');
  const pc = project(tmp, 'pc', { routing: { repo: code, files: lib }, settings: { libraries: { [key]: {} } }, preface: 'An example, before the routing:\n\n```json\n{ "repo": "kept" }\n```\n\n' });
  ok('a code repo routed outside the projects root is a real project\'s', /^refused: .* is in pc, a real project/.test(asked(path.join(code, 'src', 'new.css'))), asked(path.join(code, 'src', 'new.css')));
  ok('a folder beside it that no project names is not', asked(path.join(other, 'elsewhere', 'x')) === 'null');
  // a registered root's projects are real; its temp/ is not
  project(reg, 'pr');
  fs.writeFileSync(roots, `${reg}\n`);
  ok('a project under a registered root is real', /^refused: .* is in pr, a real project/.test(asked(path.join(reg, 'pr', 'figma-design-system', 'x.json'))), asked(path.join(reg, 'pr', 'figma-design-system', 'x.json')));
  ok('…and nothing under its temp/ is', asked(path.join(reg, 'temp', 'pr', 'x.json')) === 'null');
  // a round-trip library kept in <default root>/temp/ and registered: real, wherever it sits
  const rtRoot = path.join(tmp, 'temp', 'round-trip-lib');
  project(rtRoot, 'rl');
  fs.writeFileSync(roots, `${reg}\n${rtRoot}\n`);
  const inRt = path.join(rtRoot, 'rl', 'figma-design-system', 'x.json');
  ok('a registered root under <default root>/temp/ is real: refused off main', /^refused: .* is in rl, a real project/.test(asked(inRt)), asked(inRt));
  ok('…but nothing among the trial copies is, registered or not', asked(path.join(tmp, 'temp', 'trial', 'x', 'rl', 'x.json')) === 'null');
  fs.writeFileSync(roots, '');
  // the root TOOLKIT_PROJECTS_ROOT names is real, unless it is a temp one (the machine's, or <default root>/temp)
  const fakeTmp = path.join(tmp, 'fake-tmp'); fs.mkdirSync(fakeTmp);
  const inReg = path.join(reg, 'pr', 'figma-design-system', 'x.json');
  ok('the root TOOLKIT_PROJECTS_ROOT names is a real one', /^refused: .* is in pr/.test(asked(inReg, { TOOLKIT_PROJECTS_ROOT: reg, TMPDIR: fakeTmp })), asked(inReg, { TOOLKIT_PROJECTS_ROOT: reg, TMPDIR: fakeTmp }));
  ok('…unless it is in the machine\'s temp folder (a test\'s)', asked(inReg, { TOOLKIT_PROJECTS_ROOT: reg }) === 'null');
  // a project whose layout cannot be read (its routed repo has no snapshot.config.json) is refused, never skipped
  const bl = node([path.join(cc, 'official.mjs'), '--project', 'pq', '--switch', 'contract']);
  ok('a label whose layout cannot be read, under a real root, is refused, not skipped', refused(bl) && status(path.join(tmp, 'pq')) === '', said(bl));
  // init on a repo under a real root that no project routes to yet: about to be a project, so refused
  const fresh0 = path.join(tmp, 'newrepo'); fs.mkdirSync(fresh0); git(fresh0, 'init', '-q', '-b', 'main');
  const ni = node([path.join(tk, 'tools', 'project-check', 'init.mjs'), '--repo', fresh0, '--project', 'newrepo']);
  ok('init on a repo under a real root, registered by none yet, is refused', ni.status === 2 && /^refused:/m.test(ni.stderr) && fs.readdirSync(fresh0).join() === '.git', said(ni));
  // init on a repo outside every root, for a real project: its context document is the project's, so refused
  const outside = path.join(other, 'outrepo'); fs.mkdirSync(outside); git(outside, 'init', '-q', '-b', 'main');
  const pxDoc = fs.readFileSync(path.join(home, 'design-system-context.md'), 'utf8');
  const no = node([path.join(tk, 'tools', 'project-check', 'init.mjs'), '--repo', outside, '--project', 'px']);
  ok('init on a repo outside every root, for a real project, is refused: its context document untouched', no.status === 2 && /^refused: .* is in px/m.test(no.stderr) && fs.readFileSync(path.join(home, 'design-system-context.md'), 'utf8') === pxDoc && fs.readdirSync(outside).join() === '.git', said(no));
  // a context document's routing changed in the same process: read again at once
  const moved = path.join(other, 'moved'); fs.mkdirSync(moved);
  const dm = node(['-e', `const fs = require('fs'), T = require(${JSON.stringify(trialCjs)}), at = ${JSON.stringify(path.join(moved, 'x.css'))};
    const before = T.projectWriteRefusal(at);
    const doc = ${JSON.stringify(path.join(tmp, 'pq', 'figma-design-system', 'design-system-context.md'))};
    fs.writeFileSync(doc, fs.readFileSync(doc, 'utf8').replace(${JSON.stringify(JSON.stringify(nocfg))}, ${JSON.stringify(JSON.stringify(moved))}));
    const t = new Date(Date.now() + 5000); fs.utimesSync(doc, t, t);
    console.log(JSON.stringify([before, T.projectWriteRefusal(at) ? 'refused' : null]));`]);
  ok('a project\'s routing moved in its context document is guarded at once, in the same process', dm.stdout.trim() === '[null,"refused"]', said(dm));

  // a project's own check writes inside its repo whatever the branch, and nowhere else (TOOLKIT_WRITE_REPO)
  ok('TOOLKIT_WRITE_REPO lets that repo through', asked(path.join(repo, 'figma-design-system', 'x.json'), { TOOLKIT_WRITE_REPO: repo }) === 'null');
  ok('…and no other project', /^refused:/.test(asked(path.join(code, 'src', 'x.css'), { TOOLKIT_WRITE_REPO: repo })));

  // the copy: every repo the project's paths lie in, its routing pointed at the copy, and only the routing block's repo
  // (beside it, a copy of a branch since deleted, a hand-named copy with no mark, and one of a branch still live: S62)
  const trialDir = path.join(tmp, 'temp', 'trial'), mk2 = (n, b) => { fs.mkdirSync(path.join(trialDir, n), { recursive: true }); if (b) { const ls = b.trim().split('\n'); fs.writeFileSync(path.join(trialDir, n, '.trial-branch'), ls.map((l) => `${l.split('\t')[0]}\n`).join('')); if (b.includes('\t')) fs.writeFileSync(path.join(trialDir, n, '.trial-clones'), b); } };
  const mine = fs.realpathSync(spawnSync('git', ['-C', path.dirname(trialCjs), 'rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8' }).stdout.trim()), beside = path.join(fs.realpathSync(tmp), 'another-clone', '.git');
  fs.mkdirSync(path.dirname(beside)); git(path.dirname(beside), 'init', '-q', '-b', 'its-branch'); git(path.dirname(beside), 'commit', '-q', '--allow-empty', '-m', 'x');
  mk2('worktree-gone', `worktree-gone\t${mine}\n`); mk2('hand-named'); mk2('main', `main\t${mine}\n`); mk2('shared', `gone-a\t${mine}\nmain\t${mine}\n`); mk2('HEAD');
  mk2('anothers', `its-branch\t${beside}\n`); mk2('both', `gone-a\t${mine}\nits-branch\t${beside}\n`); mk2('older', 'gone-b\n');
  mk2('over-in-both', `gone-a\t${mine}\ngone-a\t${beside}\n`); mk2('no-clone', `gone-a\t${beside}-deleted\n`);
  const c = node([trialCjs, 'copy', 'pc']);
  const root = (c.stdout.match(/^TOOLKIT_PROJECTS_ROOT=(.*)$/m) || [])[1];
  ok('copy: one another clone made or shares, or whose clone is not said, is kept: its branch is not this clone\'s to call gone (report 8e1aea7c)', ['anothers', 'both', 'older'].every((d) => fs.existsSync(path.join(trialDir, d))), fs.readdirSync(trialDir));
  ok('copy: one whose branches are gone, each from its own clone, is removed; one whose clone does not answer is kept', !fs.existsSync(path.join(trialDir, 'over-in-both')) && fs.existsSync(path.join(trialDir, 'no-clone')), fs.readdirSync(trialDir));
  ok('copy: a marked copy whose branch is gone is removed; an unmarked one and a live branch\'s are kept', c.status === 0 && !fs.existsSync(path.join(trialDir, 'worktree-gone')) && fs.existsSync(path.join(trialDir, 'hand-named')) && fs.existsSync(path.join(trialDir, 'main')), fs.readdirSync(trialDir));
  ok('copy: a copy two branches wrote is kept while either lives; a detached HEAD\'s, unmarked, is kept', fs.existsSync(path.join(trialDir, 'shared')) && fs.existsSync(path.join(trialDir, 'HEAD')), fs.readdirSync(trialDir));
  ok('copy: a branch\'s copy is marked with its branch, and its clone beside it, once however often it copies', root && [0, 1].every(() => node([trialCjs, 'copy', 'pc']).status === 0) && fs.readFileSync(path.join(root, '.trial-branch'), 'utf8') === 'trial-x\n' && fs.readFileSync(path.join(root, '.trial-clones'), 'utf8') === `trial-x\t${mine}\n`, said(c));
  { let from = null; try { from = JSON.parse(fs.readFileSync(path.join(root, '.trial-sources.json'), 'utf8')).pc; } catch { /* none written */ }
    ok('copy: the projects root each label was copied from is recorded beside the mark (bin/train ready holds the copy to it)', !!from && from !== root && fs.existsSync(path.join(from, 'pc', 'figma-design-system')), String(from)); }
  const copied = root && fs.readFileSync(path.join(root, 'pc', 'figma-design-system', 'design-system-context.md'), 'utf8');
  // (its packages, git-ignored in every project: a token build in the copy resolves them, report d9b57725)
  { const pn = project(tmp, 'pn', { routing: { files: lib } }), pack = (at) => { fs.mkdirSync(path.join(at, 'node_modules', 'some-pack'), { recursive: true }); fs.writeFileSync(path.join(at, 'node_modules', 'some-pack', 'index.js'), 'module.exports = 1;\n'); };
    fs.mkdirSync(path.join(pn.repo, 'app')); fs.mkdirSync(path.join(pn.repo, 'bare'));
    fs.writeFileSync(path.join(pn.repo, '.gitignore'), 'node_modules/\n');
    for (const d of ['', 'app', 'bare']) fs.writeFileSync(path.join(pn.repo, d, 'package.json'), '{}');
    git(pn.repo, 'add', '.'); git(pn.repo, 'commit', '-qm', 'packages'); pack(pn.repo); pack(path.join(pn.repo, 'app'));
    // (a workspace's own package, linked from node_modules as a package manager links it)
    fs.symlinkSync(path.join('..', 'app'), path.join(pn.repo, 'node_modules', 'the-app'));
    const twice = [node([trialCjs, 'copy', 'pn']), node([trialCjs, 'copy', 'pn'])], at = (d) => path.join(root, 'pn', d, 'package.json');
    const finds = (d) => { try { return createRequire(at(d))('some-pack') === 1; } catch { return false; } };
    ok('copy: a package its source has installed resolves in the copy, a workspace\'s own too, and one with none gets none',
      twice.every((r) => r.status === 0) && finds('') && finds('app') && !fs.existsSync(path.join(root, 'pn', 'bare', 'node_modules')), twice.map(said).join('\n'));
    const mine = path.join(root, 'pn', 'node_modules'), its = path.join(pn.repo, 'node_modules', 'some-pack', 'index.js');
    fs.writeFileSync(path.join(mine, 'some-pack', 'index.js'), 'module.exports = 2;\n'); fs.writeFileSync(path.join(mine, 'added'), '');
    ok('copy: what a trial writes in its packages never reaches the source\'s, and a workspace link names the copy\'s own package',
      fs.readFileSync(its, 'utf8') === 'module.exports = 1;\n' && !fs.existsSync(path.join(pn.repo, 'node_modules', 'added')) && fs.realpathSync(path.join(mine, 'the-app')) === fs.realpathSync(path.join(root, 'pn', 'app')), fs.realpathSync(path.join(mine, 'the-app')));
    const into = path.join(tmp, 'judged-pn');
    const j = spawnSync(process.execPath, ['-e', `require(${JSON.stringify(trialCjs)}).copy('pn', { into: ${JSON.stringify(into)}, judged: true })`], { cwd: tk, env: { ...process.env, TOOLKIT_PROJECTS_ROOT: tmp }, encoding: 'utf8' });
    ok('copy: a judged copy holds tracked files alone, no packages', j.status === 0 && fs.existsSync(path.join(into, 'pn', 'package.json')) && !fs.existsSync(path.join(into, 'pn', 'node_modules')), said(j)); }
  ok('copy: the project goes under temp/trial/<branch>/, the root to run under is printed', c.status === 0 && root === path.join(tmp, 'temp', 'trial', 'trial-x'), said(c));
  ok('copy: its routed code repo is copied too, and the routing names the copy', fs.existsSync(path.join(root, '_repos', 'pc', 'code', 'design', 'components', 'button', 'figma.json')) && copied.includes(JSON.stringify(path.join(root, '_repos', 'pc', 'code'))), copied);
  ok('copy: a "repo" outside the snapshot-routing block is left as it was', copied.includes('{ "repo": "kept" }'), copied);
  // (pc's components live in its routed repo: write.cjs is pointed at that repo's copy)
  const tc = node([path.join(cc, 'write.cjs'), path.join(root, '_repos', 'pc', 'code', 'design', 'components')], { TOOLKIT_PROJECTS_ROOT: root });
  ok('branch, the copy: write.cjs writes it, its routed repo\'s copy included', tc.status === 0 && fs.existsSync(path.join(root, '_repos', 'pc', 'code', 'design', 'components', 'button', 'contract.json')), said(tc));
  const code2 = path.join(reg, 'code');
  fs.mkdirSync(code2); fs.writeFileSync(path.join(code2, 'snapshot.config.json'), JSON.stringify({ toolkit: tk, project: 'pd' }));
  git(reg, 'init', '-q', '-b', 'main', 'code'); git(code2, 'add', '.'); git(code2, 'commit', '-qm', 'start');
  project(tmp, 'pd', { routing: { repo: code2, files: { library: { key: 'DdDdDdDdDd12', id: 'DdDdDdDdDd12', roles: ['components'] } } } });
  const cd = node([trialCjs, 'copy', 'pd']);
  ok('copy: two projects\' outside repos of one name land apart, neither over the other', cd.status === 0 && fs.existsSync(path.join(root, '_repos', 'pd', 'code', 'snapshot.config.json')) && fs.existsSync(path.join(root, '_repos', 'pc', 'code', 'design', 'components', 'button', 'contract.json')), said(cd));
  // a code repo routed nested (code.repo), the project's own folder: pointed at its copy, never the real checkout (e1ed79e5)
  const pe = project(tmp, 'pe', { routing: { code: { repo: path.join(tmp, 'pe') }, files: lib } });
  const ce = node([trialCjs, 'copy', 'pe']);
  const peDoc = ce.status === 0 && fs.readFileSync(path.join(root, 'pe', 'figma-design-system', 'design-system-context.md'), 'utf8');
  // a repo written with ~ (as projects.cjs reads it) is pointed at its copy too: a land's reading gate read a project's
  // "~/Projects/…" as the real checkout once only absolute paths were rewritten (2026-12-09)
  const homeTmp = fs.mkdtempSync(path.join(os.homedir(), '.trial-tilde-'));
  try {
    const pg = project(homeTmp, 'pg', { routing: { repo: '~/' + path.relative(os.homedir(), path.join(homeTmp, 'pg')), files: lib } });
    fs.writeFileSync(path.join(pg.repo, 'snapshot.config.json'), JSON.stringify({ toolkit: '~/x', project: 'pg', paths: {} }));
    git(pg.repo, 'add', '.'); git(pg.repo, 'commit', '-qm', 'config');
    const cg = node([trialCjs, 'copy', 'pg'], { TOOLKIT_PROJECTS_ROOT: homeTmp });
    const gDest = (/copied pg's tracked files to (.+)/.exec(cg.stdout || '') || [])[1];
    const gDoc = gDest ? fs.readFileSync(path.join(gDest, 'figma-design-system', 'design-system-context.md'), 'utf8') : '';
    ok('copy: a repo written with ~ is pointed at the copy too', cg.status === 0 && !/"repo":\s*"~/.test(gDoc) && gDoc.includes(JSON.stringify(gDest)), said(cg) + gDoc);
  } finally { fs.rmSync(homeTmp, { recursive: true, force: true }); }
  ok('copy: a nested code.repo is pointed at the copy, never left at the real checkout', !!peDoc && peDoc.includes(JSON.stringify(path.join(root, 'pe'))) && !peDoc.includes(JSON.stringify(pe.repo)), said(ce) + (peDoc || ''));
  ok('branch, the copy: the real projects are untouched', status() === '' && status(pc.repo) === '' && status(code) === '', status(code));
  // libraries kept side by side in one repo (a round-trip root): a copy into a folder named (`into`, the reading gate's)
  // takes the project's own folder, not its neighbours'
  const shared = path.join(tmp, 'shared-libs'); fs.mkdirSync(shared);
  for (const l of ['la', 'lb']) project(shared, l, { init: false });
  // (a file list over 1 MB, a library's: spawnSync's default cut it without a word, report 9dbd955b)
  const deep = path.join(shared, 'la', 'previews', 'p'.repeat(200)); fs.mkdirSync(deep, { recursive: true });
  for (let i = 0; i < 3200; i++) fs.writeFileSync(path.join(deep, `${String(i).padStart(5, '0')}${'n'.repeat(150)}.png`), '');
  fs.writeFileSync(path.join(shared, 'la', 'zz-last.json'), '{}');
  git(tmp, 'init', '-q', '-b', 'main', 'shared-libs'); git(shared, 'add', '.'); git(shared, 'commit', '-qm', 'start');
  // (its packages are the larger repo's, installed at its top)
  fs.mkdirSync(path.join(shared, 'node_modules', 'top-pack'), { recursive: true }); fs.writeFileSync(path.join(shared, 'node_modules', 'top-pack', 'index.js'), 'module.exports = 3;\n');
  const into = fs.mkdtempSync(path.join(os.tmpdir(), 'trial-into-'));
  mk2('gone-into', 'gone-z');
  const ci = node(['-e', `console.log(JSON.stringify(require(${JSON.stringify(trialCjs)}).copy('la', { into: ${JSON.stringify(into)} })))`], { TOOLKIT_PROJECTS_ROOT: shared });
  ok('copy into a folder named: no mark written, no sweep run', ci.status === 0 && fs.existsSync(path.join(trialDir, 'gone-into')) && !fs.existsSync(path.join(into, '.trial-branch')), fs.readdirSync(trialDir));
  ok('copy into a folder named: a project inside a larger repo lands as itself there, its neighbours left out', ci.status === 0 && JSON.parse(ci.stdout).root === into && fs.existsSync(path.join(into, 'la', 'figma-design-system', 'design-system-context.md')) && fs.readdirSync(into).join() === 'la', said(ci) + fs.readdirSync(into).join());
  ok('copy: a project inside a larger repo gets the packages installed at that repo\'s top', fs.existsSync(path.join(into, 'la', 'node_modules', 'top-pack', 'index.js')), said(ci));
  ok('copy: a file list past 1 MB is taken whole, its last file too', ci.status === 0 && fs.existsSync(path.join(into, 'la', 'zz-last.json')) && fs.readdirSync(path.join(into, 'la', 'previews', 'p'.repeat(200))).length === 3200, said(ci));
  fs.rmSync(into, { recursive: true, force: true });
  // routed to its own folder, with a "repo" in an example above the routing block: only the routing's is pointed at the copy
  const ex = 'An example, before the routing:\n\n```json\n{ "repo": "kept" }\n```\n\n';
  const ps = project(tmp, 'ps', { routing: { repo: path.join(tmp, 'ps'), files: lib }, preface: ex, init: false });
  fs.writeFileSync(path.join(ps.repo, 'snapshot.config.json'), JSON.stringify({ toolkit: tk, project: 'ps' }, null, 2));
  git(tmp, 'init', '-q', '-b', 'main', 'ps'); git(ps.repo, 'add', '.'); git(ps.repo, 'commit', '-qm', 'start');
  const cs = node([trialCjs, 'copy', 'ps']);
  const sdoc = cs.status === 0 && fs.readFileSync(path.join(root, 'ps', 'figma-design-system', 'design-system-context.md'), 'utf8');
  ok('copy: only the snapshot-routing block\'s "repo" is rewritten, never one above it', sdoc && sdoc.includes('{ "repo": "kept" }') && sdoc.includes(JSON.stringify(path.join(root, 'ps'))), sdoc || said(cs));
  // a home that is its own repo, which its folder's repo does not track
  const pn = project(tmp, 'pn', { init: false });
  git(pn.repo, 'init', '-q', '-b', 'main'); fs.writeFileSync(path.join(pn.repo, '.gitignore'), 'figma-design-system/\n'); fs.writeFileSync(path.join(pn.repo, 'README'), 'x');
  git(pn.repo, 'add', '.'); git(pn.repo, 'commit', '-qm', 'outer');
  git(pn.home, 'init', '-q', '-b', 'main'); git(pn.home, 'add', '.'); git(pn.home, 'commit', '-qm', 'home');
  const cn = node([trialCjs, 'copy', 'pn']);
  ok('copy: a home that is its own repo is copied with its own tracked files', cn.status === 0 && fs.existsSync(path.join(root, 'pn', 'figma-design-system', 'design-system-context.md')) && fs.existsSync(path.join(root, 'pn', 'README')), said(cn));
  // a home whose files no repo tracks: the copy would have no context document, so it refuses
  const pu = project(tmp, 'pu', { init: false });
  git(pu.repo, 'init', '-q', '-b', 'main'); fs.writeFileSync(path.join(pu.repo, '.gitignore'), 'figma-design-system/\n'); git(pu.repo, 'add', '.gitignore'); git(pu.repo, 'commit', '-qm', 'outer');
  const cu = node([trialCjs, 'copy', 'pu']);
  ok('copy: one whose context document no repo tracks refuses, saying so', cu.status === 2 && /holds no context document/.test(cu.stderr), said(cu));

  // the state a land judges (judged: true, the land's gates): a checkout a session left on a side branch is judged at its
  // default branch's tip, never the side branch; the project's own work on its default branch, committed or not, as it
  // stands. 2026-12-11: one project left on a local branch refused every toolkit land for 2.5 h.
  {
    const judgedAll = mk('trial-judged-');
    const judgedCopy = (label, envMore = {}) => {
      const to = fs.mkdtempSync(path.join(judgedAll, 'c-'));
      const r = node(['-e', `const c = require(${JSON.stringify(trialCjs)}).copy(${JSON.stringify(label)}, { into: ${JSON.stringify(to)}, judged: true }); console.log(JSON.stringify(c.judged || null))`], { TOOLKIT_PROJECTS_ROOT: shared, ...envMore });
      const read = (f) => { try { return fs.readFileSync(path.join(to, label, f), 'utf8'); } catch { return null; } };
      return { r, to, read, judged: r.status === 0 ? JSON.parse(r.stdout.trim().split('\n').pop()) : undefined };
    };
    const judgedRead = (f) => node(['-e', `const b = require(${JSON.stringify(trialCjs)}).judgedRead(${JSON.stringify(f)}); console.log(JSON.stringify(b === null ? null : b.toString()))`]);
    git(shared, 'checkout', '-q', '-b', 'local/redraw');
    fs.writeFileSync(path.join(shared, 'la', 'zz-last.json'), '{"side":1}'); fs.writeFileSync(path.join(shared, 'la', 'side-only.json'), '{}');
    git(shared, 'add', '.'); git(shared, 'commit', '-qm', 'WIP, not for push');
    const side = judgedCopy('la');
    ok('judged copy: a checkout on a side branch is taken at its default branch\'s tip, the side branch\'s files left out', side.r.status === 0 && side.read('zz-last.json') === '{}' && side.read('side-only.json') === null && side.read('figma-design-system/design-system-context.md') !== null, said(side.r));
    ok('…and it says which branch it judged and which it left', Array.isArray(side.judged) && side.judged.length === 1 && side.judged[0].def === 'main' && side.judged[0].head === 'local/redraw' && /^[0-9a-f]{40}$/.test(side.judged[0].sha), side.judged);
    ok('…its neighbours left out as from the working tree', fs.readdirSync(side.to).join() === 'la', fs.readdirSync(side.to).join());
    ok('…and the checkout is left as it was: still on its side branch, nothing written', git(shared, 'symbolic-ref', '--short', 'HEAD') === 'local/redraw' && git(shared, 'status', '--porcelain') === '');
    // judged-run: a check's command over the project as judged, TOOLKIT_PROJECTS_ROOT at the copy, the branch said (report c9464d93)
    const runner = path.join(TOP, 'tools', 'shared', 'judged-run.mjs');
    const readZz = ['-e', "console.log(require('fs').readFileSync(require('path').join(process.env.TOOLKIT_PROJECTS_ROOT, 'la', 'zz-last.json'), 'utf8'))"];
    const jr = node([runner, 'la', '--', process.execPath, ...readZz], { TOOLKIT_PROJECTS_ROOT: shared });
    ok('judged-run: off its default branch, the command reads the default branch\'s file, the branch said', jr.status === 0 && /judged at its default branch main/.test(jr.stdout) && jr.stdout.trim().split('\n').pop() === '{}', said(jr));
    const jrSite = node([runner, 'la', '--site', '/live/site', '--', process.execPath, '-e', 'console.log(process.argv[1])', '{site}'], { TOOLKIT_PROJECTS_ROOT: shared });
    // (the toy project has no site to build: the build is tried from the copy, and its failure said, never the live site read)
    ok('…and with --site a build is tried from the copy, never the live site read (the toy project builds none)', jrSite.status === 1 && /its site does not build from the judged copy/.test(jrSite.stdout) && !/\/live\/site/.test(jrSite.stdout), said(jrSite));
    const trialCopy = node(['-e', `const to = require('fs').mkdtempSync(require('path').join(require('os').tmpdir(), 'trial-own-')); require(${JSON.stringify(trialCjs)}).copy('la', { into: to }); console.log(require('fs').readFileSync(require('path').join(to, 'la', 'zz-last.json'), 'utf8'))`], { TOOLKIT_PROJECTS_ROOT: shared });
    ok('a trial\'s own copy (not judged) still takes the working tree, its side branch included', trialCopy.status === 0 && trialCopy.stdout.trim() === '{"side":1}', said(trialCopy));
    ok('judgedRead: a file as the land judges it, its default branch\'s on a side branch', JSON.parse(judgedRead(path.join(shared, 'la', 'zz-last.json')).stdout) === '{}');
    ok('…and null for one the default branch does not hold', JSON.parse(judgedRead(path.join(shared, 'la', 'side-only.json')).stdout) === null);
    git(shared, 'checkout', '-q', '--detach');
    const detached = judgedCopy('la');
    ok('judged copy: a detached HEAD is off its default branch too', detached.r.status === 0 && detached.read('zz-last.json') === '{}' && detached.judged && detached.judged[0].head === 'a detached HEAD', said(detached.r));
    git(shared, 'checkout', '-q', 'main');
    fs.writeFileSync(path.join(shared, 'la', 'main-new.json'), '{}'); git(shared, 'add', 'la/main-new.json'); git(shared, 'commit', '-qm', 'unpushed on main');
    fs.writeFileSync(path.join(shared, 'la', 'zz-last.json'), '{"uncommitted":1}');
    const own = judgedCopy('la');
    ok('judged copy: on its default branch the project is judged as it stands, unpushed and uncommitted work included', own.r.status === 0 && own.read('zz-last.json') === '{"uncommitted":1}' && own.read('main-new.json') === '{}' && own.judged.length === 0, said(own.r));
    ok('judgedRead: on its default branch, the working tree\'s bytes', JSON.parse(judgedRead(path.join(shared, 'la', 'zz-last.json')).stdout) === '{"uncommitted":1}');
    const jrOwn = node([runner, 'la', '--site', '/live/site', '--', process.execPath, '-e', "console.log(process.env.TOOLKIT_PROJECTS_ROOT + ' ' + process.argv[1])", '{site}'], { TOOLKIT_PROJECTS_ROOT: shared });
    ok('judged-run: on its default branch, the command as given: the projects in place, the live site', jrOwn.status === 0 && jrOwn.stdout.trim() === `${shared} /live/site`, said(jrOwn));
    git(shared, 'checkout', '-q', '--', 'la/zz-last.json');
    git(shared, 'checkout', '-q', '--detach'); fs.writeFileSync(path.join(shared, 'la', 'zz-last.json'), '{"at the tip":1}');
    const atTip = judgedCopy('la');
    ok('…and a detached HEAD at the tip itself is the default branch\'s state: judged as it stands', atTip.r.status === 0 && atTip.read('zz-last.json') === '{"at the tip":1}' && atTip.judged.length === 0, said(atTip.r));
    git(shared, 'checkout', '-q', '--', 'la/zz-last.json'); git(shared, 'checkout', '-q', 'main');
    // (a project over several repos: its routed code repo off its default branch, its home on it)
    const offOf = () => node(['-e', `console.log(JSON.stringify(require(${JSON.stringify(trialCjs)}).offDefault('pc').map((j) => [j.top, j.head])))`]);
    ok('offDefault: a project whose repos are all on their default branch has none', offOf().stdout.trim() === '[]', said(offOf()));
    git(code, 'checkout', '-q', '-b', 'local/code');
    const codeOff = offOf();
    ok('offDefault: its routed code repo left on a side branch is named, though its home is on its own', codeOff.stdout.trim() === JSON.stringify([[fs.realpathSync(code), 'local/code']]), said(codeOff));
    git(code, 'checkout', '-q', '-'); git(code, 'branch', '-q', '-D', 'local/code');
    fs.rmSync(judgedAll, { recursive: true, force: true });
  }

  // the override writes the real project on purpose, and says the guard is off
  const wf = writeContracts(repo, { TOOLKIT_WRITE_PROJECT: '1' });
  ok('TOOLKIT_WRITE_PROJECT=1: write.cjs writes the real project from a branch, saying once that the guard is off', wf.status === 0 && fs.existsSync(path.join(compsOf(repo), 'button', 'contract.json')) && (wf.stderr.match(/the project-write guard is off/g) || []).length === 1, said(wf));
  git(repo, 'clean', '-qfdx');
  // …but never a copy made by hand (report 3ebe0805: an eval ran with the override against an rsync copy): under a
  // projects root that is no real one, or among the trial copies, only a copy trial.cjs copy marked is written
  // (the machine's temp folder moved aside: this test's scratch folders lie in it, and a hand copy there passes)
  fs.mkdirSync(fakeTmp, { recursive: true });
  const handOf = (at) => { fs.cpSync(repo, path.join(at, 'px'), { recursive: true }); return path.join(at, 'px'); };
  const handRefused = (r) => r.status === 2 && /^refused: TOOLKIT_WRITE_PROJECT=1 writes the real project or a copy trial\.cjs copy made/m.test(r.stderr) && /make the copy with trial\.cjs copy/.test(r.stderr);
  for (const [what, at] of [['a copy made by hand beside the projects', path.join(tmp, 'temp', 'hand')], ['one rsynced among the trial copies', path.join(tmp, 'temp', 'trial', 'hand-rsync')]]) {
    const hr = writeContracts(handOf(at), { TOOLKIT_WRITE_PROJECT: '1', TOOLKIT_PROJECTS_ROOT: at, TMPDIR: fakeTmp });
    ok(`TOOLKIT_WRITE_PROJECT=1: ${what} is refused, naming trial.cjs copy, and nothing is written`, handRefused(hr) && !fs.existsSync(path.join(compsOf(path.join(at, 'px')), 'button', 'contract.json')), said(hr));
  }
  const made = path.join(tmp, 'temp', 'made');
  const madeC = node(['-e', `require(${JSON.stringify(trialCjs)}).copy('px', { into: ${JSON.stringify(made)} })`], { TMPDIR: fakeTmp });
  const madeW = writeContracts(path.join(made, 'px'), { TOOLKIT_WRITE_PROJECT: '1', TOOLKIT_PROJECTS_ROOT: made, TMPDIR: fakeTmp });
  ok('TOOLKIT_WRITE_PROJECT=1: a copy trial.cjs copy made there (its .trial-copy) is written', madeC.status === 0 && madeW.status === 0 && fs.existsSync(path.join(compsOf(path.join(made, 'px')), 'button', 'contract.json')), said(madeC) + said(madeW));
  // (which specs a trial holds otherwise than its original, through a trial of a trial too: report 1a74bc64)
  const apartOf = (at) => { const r = node(['-e', `console.log(JSON.stringify(require(${JSON.stringify(trialCjs)}).specsApart(${JSON.stringify(compsOf(at))}, ['button', 'gone'])))`], { TMPDIR: fakeTmp }); return r.status === 0 ? JSON.parse(r.stdout) : said(r); };
  const same = apartOf(path.join(made, 'px')), again = path.join(tmp, 'temp', 'made-again');
  const spec = path.join(compsOf(path.join(made, 'px')), 'button', 'figma.json'), was = fs.readFileSync(spec, 'utf8');
  fs.writeFileSync(spec, was + '\n');
  const retaken = apartOf(path.join(made, 'px'));
  // (copied with git's own list of files, so the copy is made a repo first, as a trial's source must be)
  spawnSync('git', ['-C', path.join(made, 'px'), 'init', '-q']); spawnSync('git', ['-C', path.join(made, 'px'), 'add', '.']);
  const againC = node(['-e', `require(${JSON.stringify(trialCjs)}).copy('px', { into: ${JSON.stringify(again)} })`], { TOOLKIT_PROJECTS_ROOT: made, TMPDIR: fakeTmp });
  const leg = (flag, ...names) => node([path.join(cc, 'eval.mjs'), '--project', 'px', flag, ...names], { TOOLKIT_WRITE_PROJECT: '1', TOOLKIT_PROJECTS_ROOT: made, TMPDIR: fakeTmp, TOOLKIT_LOCK_DIR: path.join(tmp, 'lock-apart') });
  // (and a component that places the retaken one, its own spec in neither copy)
  const holder = path.join(compsOf(path.join(made, 'px')), 'holder'); fs.mkdirSync(holder);
  fs.writeFileSync(path.join(holder, 'contract.json'), JSON.stringify({ contract: 1, component: 'Holder', figma: { name: 'Holder' }, props: {}, anatomy: { root: { kind: 'container' }, act: { kind: 'instance', component: 'Button', parent: 'root', order: 0 } }, variants: [] }));
  const lines = [leg('--self', 'button'), leg('--self', 'holder'), leg('--self'), leg('--second', 'button'), leg('--refresh', 'button')];
  // (a spec only the original holds is no reading of this copy's, and one that is there and does not read is not called different)
  const alone = path.join(compsOf(repo), 'alone'); fs.mkdirSync(alone); fs.writeFileSync(path.join(alone, 'figma.json'), '{}');
  const lineAlone = leg('--self'); fs.renameSync(alone, path.join(compsOf(repo), 'gone'));
  const oneSide = apartOf(path.join(made, 'px')); fs.rmSync(path.join(compsOf(repo), 'gone'), { recursive: true });
  fs.rmSync(spec); fs.mkdirSync(spec);
  const unread = apartOf(path.join(made, 'px'));
  fs.rmdirSync(spec); fs.writeFileSync(spec, was + '\n');
  fs.rmSync(holder, { recursive: true });
  fs.renameSync(path.join(made, 'px'), path.join(made, 'px-swept'));
  const chained = apartOf(path.join(again, 'px')); // (the copy between them gone)
  fs.renameSync(path.join(made, 'px-swept'), path.join(made, 'px'));
  fs.writeFileSync(spec, was);
  ok('specsApart: a fresh copy holds its original\'s specs, one retaken since is named, and a copy of that copy is held to the first original', same && same.apart.length === 0 && retaken.apart.join() === 'button' && againC.status === 0 && chained.apart.join() === 'button' && fs.realpathSync(chained.from) === fs.realpathSync(compsOf(repo)), JSON.stringify({ same, retaken, chained }) + said(againC));
  ok('eval.mjs --self in a trial names the spec that differs from the original\'s: asked for, placed by the one asked for, with none named, by --second and by --refresh, and none this copy lacks', [...lines, lineAlone].every((r) => /^warning: 1 stored figma\.json, among .*: button$/m.test(r.stdout)), [...lines, lineAlone].map(said).join('\n'));
  ok('specsApart: a named component only one of the two holds a spec of is named', oneSide.apart && oneSide.apart.join() === 'button,gone', JSON.stringify(oneSide));
  ok('specsApart: a spec that is there and does not read is not called different', unread.apart && unread.apart.length === 0, JSON.stringify(unread));
  ok('specsApart: the original itself is no trial copy, nor is a project with no store', apartOf(repo) === null && node(['-e', `process.exit(require(${JSON.stringify(trialCjs)}).specsApart(undefined, []) === null ? 0 : 1)`]).status === 0);
  // (a copy cp'd into the marked root beside it, and a cp -r of the whole copy, which carries its mark: report 3ebe0805's
  // review, both written before the mark named its root and the folders copy() made)
  fs.cpSync(repo, path.join(made, 'foo-copy'), { recursive: true });
  const intoW = writeContracts(path.join(made, 'foo-copy'), { TOOLKIT_WRITE_PROJECT: '1', TOOLKIT_PROJECTS_ROOT: made, TMPDIR: fakeTmp });
  ok('TOOLKIT_WRITE_PROJECT=1: a hand copy dropped into a marked copy root is refused', handRefused(intoW) && !fs.existsSync(path.join(compsOf(path.join(made, 'foo-copy')), 'button', 'contract.json')), said(intoW));
  const madeCp = path.join(tmp, 'temp', 'made-cp'); fs.cpSync(made, madeCp, { recursive: true });
  const cpW = writeContracts(path.join(madeCp, 'px'), { TOOLKIT_WRITE_PROJECT: '1', TOOLKIT_PROJECTS_ROOT: madeCp, TMPDIR: fakeTmp });
  ok('TOOLKIT_WRITE_PROJECT=1: a cp -r of a trial.cjs copy, its mark carried, is refused', fs.existsSync(path.join(madeCp, '.trial-copy')) && handRefused(cpW) && !/without TOOLKIT_WRITE_PROJECT/.test(cpW.stderr), said(cpW));
  // (the branch's copy made again with the temp folder aside, so it carries its mark: one made in the temp folder has none)
  const bc = node([trialCjs, 'copy', 'pc'], { TMPDIR: fakeTmp });
  const bw = node([path.join(cc, 'write.cjs'), path.join(root, '_repos', 'pc', 'code', 'design', 'components')], { TOOLKIT_WRITE_PROJECT: '1', TOOLKIT_PROJECTS_ROOT: root, TMPDIR: fakeTmp });
  ok('TOOLKIT_WRITE_PROJECT=1: a branch\'s trial copy (its .trial-copy, its routed repo listed) is written', bc.status === 0 && bw.status === 0 && fs.readFileSync(path.join(root, '.trial-copy'), 'utf8').split('\n').includes(path.join('_repos', 'pc', 'code')), said(bc) + said(bw));
  // with TOOLKIT_PROJECTS_ROOT unset, or the default root named: a hand copy beside the real projects
  // (~/Projects/x-copy/px), as a path-taking tool asks the guard of it, is refused; a registered root's project is written
  const xCopy = path.join(tmp, 'x-copy'); fs.cpSync(repo, path.join(xCopy, 'px'), { recursive: true });
  const xAt = path.join(compsOf(path.join(xCopy, 'px')), 'button', 'contract.json');
  for (const [what, extra] of [['unset', {}], ['the default root', { TOOLKIT_PROJECTS_ROOT: tmp }]]) {
    const xa = asked(xAt, { TOOLKIT_WRITE_PROJECT: '1', TMPDIR: fakeTmp, ...extra });
    ok(`TOOLKIT_WRITE_PROJECT=1, TOOLKIT_PROJECTS_ROOT ${what}: a hand copy beside the projects is refused`, /^refused: TOOLKIT_WRITE_PROJECT=1 writes the real project or a copy trial\.cjs copy made/.test(xa), xa);
  }
  fs.writeFileSync(roots, `${rtRoot}\n`);
  const rtw = writeContracts(path.join(rtRoot, 'rl'), { TOOLKIT_WRITE_PROJECT: '1', TOOLKIT_PROJECTS_ROOT: rtRoot, TMPDIR: fakeTmp });
  fs.writeFileSync(roots, '');
  ok('TOOLKIT_WRITE_PROJECT=1: a registered root\'s project is written', rtw.status === 0 && fs.existsSync(path.join(compsOf(path.join(rtRoot, 'rl')), 'button', 'contract.json')), said(rtw));
  git(path.join(rtRoot, 'rl'), 'clean', '-qfdx');
  const rw = writeContracts(repo, { TOOLKIT_WRITE_PROJECT: '1', TMPDIR: fakeTmp });
  ok('TOOLKIT_WRITE_PROJECT=1: the real project is still written as before, the machine\'s temp folder aside', rw.status === 0 && fs.existsSync(path.join(compsOf(repo), 'button', 'contract.json')), said(rw));
  git(repo, 'clean', '-qfdx');

  // the contract editor on a branch: a request refused for its own reason says that reason, and only a write is refused
  const KEY = 'a'.repeat(40);
  const chip = (d) => ({ contract: 1, component: 'Chip', figma: { name: 'Chip', key: KEY, id: '1:1' }, props: { size: { type: 'enum', values: ['sm', 'md'], default: d } }, anatomy: { root: { kind: 'container' } }, variants: [] });
  const ac = project(tmp, 'acme', { routing: { files: { library: [{ key: 'KEYA', id: 'IDA', roles: ['components', 'tokens'] }] } }, settings: { libraries: { KEYA: { source: 'contract' } } }, init: false });
  fs.mkdirSync(path.join(ac.home, 'snapshot', 'components', 'chip'), { recursive: true }); fs.mkdirSync(path.join(ac.home, 'contracts'));
  fs.writeFileSync(path.join(ac.home, 'snapshot', 'components', 'chip', 'contract.json'), JSON.stringify(chip('md')));
  const official = path.join(ac.home, 'contracts', `${KEY}.json`);
  fs.writeFileSync(official, JSON.stringify(chip('sm')));
  // one that takes Figma as its source, for the switch
  const acf = project(tmp, 'acf', { routing: { files: { library: [{ key: 'KEYF', id: 'IDF', roles: ['components', 'tokens'] }] } }, settings: { libraries: { KEYF: {} } }, init: false });
  fs.mkdirSync(path.join(acf.home, 'snapshot', 'components', 'chip'), { recursive: true });
  fs.writeFileSync(path.join(acf.home, 'snapshot', 'components', 'chip', 'contract.json'), JSON.stringify(chip('md')));
  // and one Figma no longer has, redrawn there under a new key with the same name
  const GONE = 'b'.repeat(40);
  fs.writeFileSync(path.join(ac.home, 'contracts', `${GONE}.json`), JSON.stringify({ ...chip('md'), component: 'Gone', figma: { name: 'Gone', key: GONE, id: '2:2' } }));
  fs.mkdirSync(path.join(ac.home, 'snapshot', 'components', 'gone'));
  fs.writeFileSync(path.join(ac.home, 'snapshot', 'components', 'gone', 'contract.json'), JSON.stringify({ ...chip('md'), component: 'Gone', figma: { name: 'Gone', key: 'c'.repeat(40), id: '3:3' } }));
  const server = spawn(process.execPath, [path.join(tk, 'tools', 'contract-editor', 'serve.mjs'), '--port', '0', '--project', 'acme'], { stdio: ['ignore', 'pipe', 'pipe'], env });
  servers.push(server);
  const url = await new Promise((res, rej) => { server.stdout.on('data', (d) => { const m = String(d).match(/http:\/\/localhost:\d+/); if (m) res(m[0]); }); server.on('exit', () => rej(new Error('the editor stopped'))); });
  const sync = async (body) => { const x = await fetch(url + '/sync', { method: 'POST', headers: { origin: url }, body: JSON.stringify({ label: 'acme', ...body }) }); return { status: x.status, ...(await x.json()) }; };
  const stale = await sync({ action: 'save-official', base: chip('md'), contract: chip('md') });
  ok('editor, branch: a draft from a contract that changed since is refused for that, not by the guard', stale.status === 409 && /has changed since this draft was made/.test(stale.output) && !/refused:/.test(stale.output), stale);
  // (bin/check's s_editor on every land: its patch-figma expects this refusal, from a .land worktree not yet on origin/main)
  const patch = await sync({ action: 'patch-figma', confirm: true, base: chip('md'), contract: chip('md') });
  ok('editor, branch: an update to Figma from a draft the library changed since is refused for that, not by the guard', patch.status === 409 && /has changed in the library since this draft was made/.test(patch.output), patch);
  const save = await sync({ action: 'save-official', base: chip('sm'), contract: { ...chip('sm'), props: { size: { type: 'enum', values: ['sm', 'md', 'lg'], default: 'sm' } } } });
  ok('editor, branch: a save that would write is refused by the guard, and nothing is written', save.status === 409 && /^refused: .*a real project/.test(save.output) && JSON.parse(fs.readFileSync(official, 'utf8')).props.size.values.length === 2, save);
  const take = await sync({ action: 'take-figma', component: 'Chip', key: KEY });
  ok('editor, branch: taking Figma\'s version is refused by the guard, nothing written', take.status === 409 && /^refused:/.test(take.output) && JSON.parse(fs.readFileSync(official, 'utf8')).props.size.default === 'sm', take);
  const drop = await sync({ action: 'drop-official', component: 'Gone', key: GONE });
  ok('editor, branch: dropping an official contract is refused by the guard, the file kept', drop.status === 409 && /^refused:/.test(drop.output) && fs.existsSync(path.join(ac.home, 'contracts', `${GONE}.json`)), drop);
  const back = await sync({ action: 'settings', source: 'figma' });
  ok('editor, branch: settings refused for their own reason first (Figma\'s reading differs), not by the guard', back.status === 409 && /Figma's reading differs/.test(back.output) && !/refused:/.test(back.output), back);
  const scratch = await sync({ action: 'settings', scratch: 'abcdefghij12' });
  ok('editor, branch: a setting that writes is refused by the guard, the context document kept', scratch.status === 409 && /^refused:/.test(scratch.output) && !/abcdefghij12/.test(fs.readFileSync(path.join(ac.home, 'design-system-context.md'), 'utf8')), scratch);
  const plan = await sync({ action: 'connect-repo', repo: nocfg });
  const conn = await sync({ action: 'connect-repo', repo: nocfg, confirm: true });
  ok('editor, branch: connecting a repo is planned (dry), and refused by the guard when confirmed, nothing written', plan.status !== 409 && conn.status === 409 && /^refused:/.test(conn.output) && !fs.existsSync(path.join(nocfg, 'snapshot.config.json')), [plan, conn]);
  server.kill();
  // made from an editor started on none: its own checks first, then the guard, and no home made
  const s2 = spawn(process.execPath, [path.join(tk, 'tools', 'contract-editor', 'serve.mjs'), '--port', '0'], { stdio: ['ignore', 'pipe', 'pipe'], env });
  servers.push(s2);
  const url2 = await new Promise((res, rej) => { s2.stdout.on('data', (d) => { const m = String(d).match(/http:\/\/localhost:\d+/); if (m) res(m[0]); }); s2.on('exit', () => rej(new Error('the editor stopped'))); });
  const make = async (body) => { const x = await fetch(url2 + '/sync', { method: 'POST', headers: { origin: url2 }, body: JSON.stringify({ action: 'create', label: '', ...body }) }); return { status: x.status, ...(await x.json()) }; };
  const s3 = spawn(process.execPath, [path.join(tk, 'tools', 'contract-editor', 'serve.mjs'), '--port', '0', '--project', 'acf'], { stdio: ['ignore', 'pipe', 'pipe'], env });
  servers.push(s3);
  const url3 = await new Promise((res, rej) => { s3.stdout.on('data', (d) => { const m = String(d).match(/http:\/\/localhost:\d+/); if (m) res(m[0]); }); s3.on('exit', () => rej(new Error('the editor stopped'))); });
  const sw = await fetch(url3 + '/sync', { method: 'POST', headers: { origin: url3 }, body: JSON.stringify({ action: 'settings', label: 'acf', source: 'contract' }) }).then(async (x) => ({ status: x.status, ...(await x.json()) }));
  s3.kill();
  ok('editor, branch: switching the source to the contract is refused by switchTo\'s guard, nothing written', sw.status === 409 && !sw.asks && /^refused:/.test(sw.output) && !fs.existsSync(path.join(acf.home, 'contracts')) && !/"source"/.test(fs.readFileSync(path.join(acf.home, 'design-system-context.md'), 'utf8')), sw);
  const badKey = await make({ project: 'fresh', library: 'no' });
  ok('editor, branch: a new project with a bad file key is refused for that, not by the guard', badKey.status === 400 && /not a Figma file key/.test(badKey.output), badKey);
  const fresh = await make({ project: 'fresh', library: 'FfFfFfFfFf12' });
  ok('editor, branch: a new project is refused by the guard, and no home is made', fresh.status === 409 && /^refused:/.test(fresh.output) && !fs.existsSync(path.join(tmp, 'fresh')), fresh);
  s2.kill();

  // a branch pushed to its own remote branch, with no origin/main to hold it to: still refused
  git(tk, 'push', '-q', '-u', 'origin', 'trial-x');
  git(tk, 'update-ref', '-d', 'refs/remotes/origin/main');
  const wu = writeContracts();
  ok('a branch\'s own remote (@{u}) is never main: refused', wu.status === 2 && /has no main to hold it to/.test(wu.stderr) && status() === '', said(wu));
  git(tk, 'fetch', '-q', 'origin');
  // no upstream at all: refused too, never written
  git(tk, 'remote', 'remove', 'origin');
  const wn = writeContracts();
  ok('no origin/main nor origin/HEAD: write.cjs refuses, saying so', wn.status === 2 && /has no main to hold it to/.test(wn.stderr) && status() === '', said(wn));
  git(tk, 'remote', 'add', 'origin', remote); git(tk, 'fetch', '-q', 'origin');

  // a checkout one commit behind main, main having changed tools/: old code, refused, saying how to catch up
  const behind = path.join(tmp, 'toolkit-behind');
  git(tk, 'worktree', 'add', '-q', '--detach', behind, 'origin/main');
  git(tk, 'checkout', '-q', 'main'); git(tk, 'pull', '-q', '--ff-only', 'origin', 'main');
  fs.appendFileSync(path.join(cc, 'derive.cjs'), '\n// a later main\n'); git(tk, 'commit', '-qam', 'main moves tools/'); git(tk, 'push', '-q', 'origin', 'main');
  const wb = node([path.join(behind, 'tools', 'component-contract', 'write.cjs'), compsOf(repo)]);
  ok('a worktree behind main with tools/ changed since: refused, saying to rebase on main', wb.status === 2 && /is behind origin\/main in what the writers read .*git rebase origin\/main/.test(wb.stderr) && status() === '', said(wb));
  // a project's pinned toolkit (project-check/pin.mjs): a clone at the commit behind main, marked toolkit.pin, stands
  // as committed; an edit in what the writers read, or a marker that is not its HEAD, does not
  const old = git(behind, 'rev-parse', 'HEAD');
  const pinned = path.join(tmp, 'toolkit-pinned');
  execFileSync('git', ['clone', '-q', '--no-checkout', tk, pinned], { env }); git(pinned, 'checkout', '-q', '--detach', old); git(pinned, 'config', 'toolkit.pin', old);
  const wo = node([path.join(pinned, 'tools', 'component-contract', 'write.cjs'), compsOf(repo)]);
  ok('a pinned copy writes no project that does not pin it', wo.status === 2 && /pinned copy .* writes only a project that pins it/.test(wo.stderr) && status() === '', said(wo));
  fs.writeFileSync(path.join(repo, 'snapshot.config.json'), JSON.stringify({ toolkitPin: old }) + '\n'); git(repo, 'add', '.'); git(repo, 'commit', '-qm', 'pin the toolkit');
  const wp = node([path.join(pinned, 'tools', 'component-contract', 'write.cjs'), compsOf(repo)]);
  ok('…and writes the project that pins it, behind main by design: a clean copy at its own pin stands', wp.status === 0, said(wp));
  git(repo, 'clean', '-qfdx');
  fs.appendFileSync(path.join(pinned, 'tools', 'component-contract', 'derive.cjs'), '\n// edited in the copy\n');
  const wpe = node([path.join(pinned, 'tools', 'component-contract', 'write.cjs'), compsOf(repo)]);
  ok('…but not with an edit in what the writers read: refused, saying it is not its pin as committed', wpe.status === 2 && /is not its pin .* as committed/.test(wpe.stderr) && status() === '', said(wpe));
  git(repo, 'rm', '-q', 'snapshot.config.json'); git(repo, 'commit', '-qm', 'unpin');
  git(behind, 'merge', '-q', '--ff-only', 'origin/main');
  const wf2 = node([path.join(behind, 'tools', 'component-contract', 'write.cjs'), compsOf(repo)]);
  ok('…and once fast-forwarded, it writes', wf2.status === 0 && fs.existsSync(path.join(compsOf(repo), 'button', 'contract.json')), said(wf2));
  git(repo, 'clean', '-qfdx');
  // main moves only standards/, which the derive reads (check-specs.cjs --inputs): the main checkout, not pulled, is
  // behind in what the writers read, and told to pull
  const settingsFile = path.join(behind, 'standards', 'audit-settings.json');
  fs.writeFileSync(settingsFile, JSON.stringify(JSON.parse(fs.readFileSync(settingsFile, 'utf8')), null, 4) + '\n');
  git(behind, 'commit', '-qam', 'main moves standards/'); git(behind, 'push', '-q', 'origin', 'HEAD:refs/heads/main');
  const ws = writeContracts();
  ok('a main checkout behind main in standards/ only: refused, saying to pull', ws.status === 2 && /is behind origin\/main in what the writers read .*git pull --ff-only/.test(ws.stderr) && status() === '', said(ws));
  git(tk, 'pull', '-q', '--ff-only', 'origin', 'main');
  // a run found on main, main moving on mid-run (another land's push): the code it loaded stays main's, so it writes on;
  // an edit to what it reads still refuses (2026-12-10: a draw refused one component half-way through for main moving)
  { const script = `const t = require(${JSON.stringify(path.join(tk, 'tools', 'shared', 'trial.cjs'))}); const { execFileSync } = require('node:child_process');
      const fresh = () => { globalThis.__toolkitTrialStanding.at = 0; return t.standing(); };
      const a = fresh().on;
      const f = ${JSON.stringify(settingsFile)}; require('node:fs').appendFileSync(f, ' ');
      execFileSync('git', ['-C', ${JSON.stringify(behind)}, 'commit', '-qam', 'main moves on mid-run']); execFileSync('git', ['-C', ${JSON.stringify(behind)}, 'push', '-q', 'origin', 'HEAD:refs/heads/main']);
      const b = fresh();
      // (a process the run starts, as eval.mjs starts from-code.mjs for each component, holds the run's grace too)
      const child = JSON.parse(execFileSync(process.execPath, ['-e', 'process.stdout.write(JSON.stringify(require(' + JSON.stringify(${JSON.stringify(path.join(tk, 'tools', 'shared', 'trial.cjs'))}) + ').standing()))'], { encoding: 'utf8' }));
      const w = ${JSON.stringify(path.join(cc, 'write.cjs'))}; require('node:fs').appendFileSync(w, '\\n');
      const c = fresh().on;
      execFileSync('git', ['-C', ${JSON.stringify(tk)}, 'checkout', '-q', '--', 'tools']);
      console.log(JSON.stringify({ a, b: b.on, moved: !!b.mainMoved, child: child.on && !!child.mainMoved, c }));`;
    const r = spawnSync(process.execPath, ['-e', script], { encoding: 'utf8' });
    let got = null; try { got = JSON.parse(r.stdout.trim().split('\n').pop()); } catch { /* said below */ }
    ok('a run found on main stays on when main moves on mid-run, a process it starts with it, and an edit to what it reads still refuses', got && got.a && got.b && got.moved && got.child && got.c === false, r.stdout + r.stderr);
    git(tk, 'pull', '-q', '--ff-only', 'origin', 'main'); }
  // the grace is one run's: a long-running server (the router, the contract editor) calls newRun() as each delivery
  // starts, so a delivery after main moved on is refused, never written by code days behind main (2026-12-10)
  { const script = `const t = require(${JSON.stringify(trialCjs)}); const { execFileSync } = require('node:child_process');
      const at = ${JSON.stringify(compsOf(repo))};
      const fresh = () => { globalThis.__toolkitTrialStanding.at = 0; return t.standing(); };
      const a = fresh().on;
      require('node:fs').appendFileSync(${JSON.stringify(settingsFile)}, ' ');
      execFileSync('git', ['-C', ${JSON.stringify(behind)}, 'commit', '-qam', 'main moves on between deliveries']); execFileSync('git', ['-C', ${JSON.stringify(behind)}, 'push', '-q', 'origin', 'HEAD:refs/heads/main']);
      fresh(); const kept = t.projectWriteRefusal(at);
      t.newRun(); const next = t.projectWriteRefusal(at);
      const child = JSON.parse(execFileSync(process.execPath, ['-e', 'process.stdout.write(JSON.stringify(require(' + JSON.stringify(${JSON.stringify(trialCjs)}) + ').standing()))'], { encoding: 'utf8' }));
      console.log(JSON.stringify({ a, kept, next: next && next.split('\\n')[0], child: child.on }));`;
    const r = spawnSync(process.execPath, ['-e', script], { encoding: 'utf8', env });
    let got = null; try { got = JSON.parse(r.stdout.trim().split('\n').pop()); } catch { /* said below */ }
    ok('a delivery after newRun(), with main moved on, is refused, and a process it starts: the grace never outlives its run', got && got.a && got.kept === null && /is behind origin\/main/.test(got.next || '') && got.child === false, r.stdout + r.stderr);
    git(tk, 'pull', '-q', '--ff-only', 'origin', 'main'); }
  git(tk, 'worktree', 'remove', '--force', behind);
  // HEAD on origin/main (bin/land's re-derive runs after its push, from the clean tree it pushed): written as before
  git(tk, 'checkout', '-q', 'main');
  // …but not with an uncommitted edit under tools/: the code that would write is not main's
  fs.appendFileSync(path.join(cc, 'write.cjs'), '\n');
  const we = writeContracts();
  ok('on main with tools/ edited and not committed: refused', we.status === 2 && /uncommitted changes in what the writers read/.test(we.stderr) && status() === '', said(we));
  git(tk, 'checkout', '-q', '--', 'tools');
  fs.writeFileSync(path.join(cc, 'new-writer.mjs'), '');
  const wt = writeContracts();
  ok('on main with a new file under tools/ not committed: refused', wt.status === 2 && /uncommitted changes in what the writers read/.test(wt.stderr) && status() === '', said(wt));
  fs.rmSync(path.join(cc, 'new-writer.mjs'));
  // bin/land: a detached integration worktree commits the branch's work and pushes it as main, then re-derives from there
  const land = path.join(tmp, 'toolkit-land');
  git(tk, 'worktree', 'add', '-q', '--detach', land, 'main');
  fs.writeFileSync(path.join(land, 'LANDED'), '1'); git(land, 'add', 'LANDED'); git(land, 'commit', '-qm', 'landed');
  const lw = path.join(land, 'tools', 'component-contract', 'write.cjs');
  const before = node([lw, compsOf(repo)]);
  ok('the land\'s worktree before its push: refused', before.status === 2 && status() === '', said(before));
  git(land, 'push', '-q', 'origin', `${git(land, 'rev-parse', 'HEAD')}:refs/heads/main`);
  const after = node([lw, compsOf(repo)]);
  ok('the land\'s re-derive after its push: write.cjs writes the real project', after.status === 0 && fs.existsSync(path.join(compsOf(repo), 'button', 'contract.json')), said(after));
  git(repo, 'clean', '-qfdx');
  git(tk, 'worktree', 'remove', '--force', land);
  git(tk, 'pull', '-q', '--ff-only', 'origin', 'main');
  const wm = writeContracts(), pm = makePanel();
  ok('on origin/main: write.cjs and --make-panel write the real project', wm.status === 0 && pm.status === 0 && fs.existsSync(path.join(compsOf(repo), 'button', 'contract.json')) && fs.existsSync(path.join(home, 'round-trip', 'panel.json')), said(wm) + said(pm));

  // a trial copy's root never registers for the land's offline gate: <default root>/temp is temp, as the machine's is
  const t = node(['--input-type=module', '-e', `const m = await import(${JSON.stringify(path.join(cc, 'offline-figma.mjs'))}); console.log([m.underTemp(${JSON.stringify(path.join(tmp, 'temp', 'trial', 'x'))}), m.underTemp(${JSON.stringify(path.join(tmp, 'fake-tmp'))}), m.underTemp('/a-projects-root/px'), m.underTemp(${JSON.stringify(path.join(tmp, 'temp', 'round-trip-lib'))})].join())`], { TMPDIR: path.join(tmp, 'fake-tmp') });
  ok('offline-figma: a trial copy and the machine\'s temp folder never register; a root elsewhere, or a round-trip library in <default root>/temp/, does', t.stdout.trim() === 'true,true,false,false', said(t));
  // (review of 2026-12-25: git not started threw a TypeError and git killed read as "judge the checkout")
  const ends = (end) => JSON.parse(node(['-e', `const cp = require('child_process'); cp.spawnSync = () => (${end}); const T = require(${JSON.stringify(fileURLToPath(new URL('./trial.cjs', import.meta.url)))}); console.log(JSON.stringify(['judgedAt', 'committedAt'].map((f) => { try { return T[f]('.'); } catch (e) { return [e.message, 'status' in e]; } })))`]).stdout);
  const shot = ends("{ status: null, signal: 'SIGKILL', stdout: '' }"), none = ends("{ status: null, error: new Error('spawnSync git EMFILE') }");
  ok('git killed or not started, asked for the state a project is judged at, throws that fault; its own no is null', shot.every((x) => /git was killed \(SIGKILL\)/.test(x?.[0]) && x[1]) && none.every((x) => /EMFILE/.test(x?.[0]) && x[1]) && ends("{ status: 128, stdout: '' }").every((x) => x === null), { shot, none });
  { // the scratch a read of origin is given goes with the process, whichever signal ends it, and the process ends by it
    const root = path.join(tmp, 'signals'), home = path.join(root, 'p', 'figma-design-system'); fs.mkdirSync(home, { recursive: true });
    fs.writeFileSync(path.join(home, 'design-system-context.md'), '# p\n'); git(path.join(root, 'p'), 'init', '-q', '-b', 'main'); git(path.join(root, 'p'), 'add', '.'); git(path.join(root, 'p'), 'commit', '-qm', 'p');
    const judged = path.join(tmp, 'judged-signals'), at = JSON.stringify(fileURLToPath(new URL('.', import.meta.url)));
    const run = (sig) => spawnSync(process.execPath, ['-e', `const { createRequire } = require('module'), r = createRequire(${at} + 'x.cjs'); const p = r.resolve('./green-tags.cjs');
      require.cache[p] = { id: p, filename: p, loaded: true, exports: { ...r(p), onOrigin: (top, how, { scratch }) => { console.log(scratch()); process.kill(process.pid, '${sig}'); setInterval(() => {}, 1000); return null; } } };
      r('./trial.cjs').copy('p', { into: ${JSON.stringify(path.join(tmp, 'signal-copy'))}, judged: true, committed: true });`], { encoding: 'utf8', timeout: 20000, env: { ...env, TOOLKIT_PROJECTS_ROOT: root, TOOLKIT_JUDGED_DIR: judged, TOOLKIT_ORIGIN_READS: '' } });
    const ended = ['SIGTERM', 'SIGINT', 'SIGHUP'].map((sig) => { const r = run(sig); return [r.signal, /run-\d+-origin-/.test(r.stdout), fs.existsSync(judged) ? fs.readdirSync(judged).length : r.stderr]; });
    ok('a stopped read of origin leaves no scratch, whichever of the three signals ends it', JSON.stringify(ended) === JSON.stringify(['SIGTERM', 'SIGINT', 'SIGHUP'].map((s) => [s, true, 0])), JSON.stringify(ended));
  }
  // the base a freeze judges from is the run's own (gate-base.mjs checkBase): a TOOLKIT_CHECK_BASE that is not a commit
  // judges nothing, so the freeze and its key fail, never a freeze over the merge base instead
  const noBase = spawnSync(process.execPath, [path.join(tk, 'tools', 'shared', 'trial.cjs'), 'key'], { cwd: tk, encoding: 'utf8', env: { ...env, TOOLKIT_CHECK_BASE: 'no-such-commit' } });
  ok('a freeze\'s key under a TOOLKIT_CHECK_BASE that is not a commit fails, said', noBase.status === 2 && /not a commit/.test(noBase.stderr), noBase);
  console.log(`test-trial: ${n} passed`);
} finally {
  for (const s of servers) s.kill();
  for (const d of [tmp, other, reg]) fs.rmSync(d, { recursive: true, force: true });
}
