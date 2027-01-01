#!/usr/bin/env node
// bin/land and a derive change, end to end with the real wiring: a scratch toolkit holding this tree's tools, standards,
// bin/check-lib.sh and bin/check, whose full run is bin/check's own stored-specs step (its s_specs body, run as
// bin/check runs it, over the projects it lists), and two fixture projects with their own repos and remotes: one in
// the canonical layout, one whose snapshot.config.json moves its components folder. The branch moves derive.cjs; its
// land's check is green with the projects' contracts as main's derive made them, and after the push each project's
// contracts are re-derived where its layout keeps them and committed alone, pushed to a real bare remote
// (2026-12-01: projects re-derived by hand and pushed ahead of their land turned every other land red; a second review
// found the tests stubbing the step, the stores' place and the push, and three wiring bugs passing under them).
// A project behind its remote, diverged from it, or whose remote does not answer; its own builds, passing, failing and
// over uncommitted work; a person who saves or switches branch during one; a hook that refuses; and the trailers its hooks
// want are walked in the same land, each a project (report 4e500279). Last, a land killed during a build, and the next.
// test-land-projects.mjs walks each refusal with stand-ins; this one proves the real pieces meet.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { notBuilt } from './built.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), TOP = path.join(HERE, '..', '..');
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-land-contracts-')));
process.env.TOOLKIT_LOCK_DIR = path.join(tmp, 'lock');
process.env.TOOLKIT_LOCK_SLOTS = '1';
process.env.TOOLKIT_CHECK_SPECS_CACHE = path.join(tmp, 'cache');
process.env.TOOLKIT_PROJECTS_ROOT = path.join(tmp, 'projects');
// a land's check judges round-trip's reference copies alone, frozen (project-separation PS2): the copies are this test's
// own registered private root, frozen into its own folder, never the machine's roots file or temp folder
const RT = path.join(tmp, 'rt');
process.env.TOOLKIT_ROUND_TRIP_ROOTS = path.join(tmp, 'round-trip-roots');
fs.writeFileSync(process.env.TOOLKIT_ROUND_TRIP_ROOTS, `${RT}\n`);
process.env.TOOLKIT_JUDGED_DIR = path.join(tmp, 'judged');
process.env.TOOLKIT_PLANS_DIR = path.join(tmp, 'plans'); // (no real plan's list left for later is printed: state-dir.mjs laterList)
delete process.env.TOOLKIT_LOCK_HELD; delete process.env.TOOLKIT_CHECK_FRESH; delete process.env.TOOLKIT_JUDGED_ROOT;
process.env.TOOLKIT_STATE_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'land-contracts-state-')); // a failed land's event stays here (events.mjs)
// bin/train, which a land calls to stop measures and, green, to start them in the background: a stub that writes nothing, as this suite's folders go when it ends
process.env.TOOLKIT_TRAIN_MJS = path.join(tmp, 'train-stub.mjs'); fs.writeFileSync(process.env.TOOLKIT_TRAIN_MJS, '');
process.env.GIT_AUTHOR_NAME = process.env.GIT_COMMITTER_NAME = 't';
process.env.GIT_AUTHOR_EMAIL = process.env.GIT_COMMITTER_EMAIL = 't@t';
const { land } = await import('./land.mjs'), { TEMP_STALE_MS } = await import('./worktree.mjs');
const git = (dir, ...a) => execFileSync('git', ['-C', dir, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const quiet = async (f) => { const log = console.log; const out = []; console.log = (l) => out.push(l); try { return { code: await f(), out: out.join('\n') }; } finally { console.log = log; } };
try {
  // the scratch toolkit: this tree's tools, standards and check helpers; its bin/check runs, for a full run, the real
  // s_specs body over each project with a canonical store, as bin/check's step list does, and fails as bin/check does
  const remote = path.join(tmp, 'toolkit.git'), main = path.join(tmp, 'toolkit');
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', remote]);
  execFileSync('git', ['clone', '-q', remote, main], { stdio: 'ignore' });
  for (const d of ['tools', 'standards']) fs.cpSync(path.join(TOP, d), path.join(main, d), { recursive: true, filter: (s) => notBuilt(s) && !/[\\/]\.git$/.test(s) });
  fs.mkdirSync(path.join(main, 'bin'));
  fs.copyFileSync(path.join(TOP, 'bin', 'check-lib.sh'), path.join(main, 'bin', 'check-lib.sh'));
  fs.copyFileSync(path.join(TOP, 'bin', 'check'), path.join(main, 'bin', 'check.real'));
  const real = fs.readFileSync(path.join(TOP, 'bin', 'check'), 'utf8');
  const at = real.indexOf('s_specs() {'), sSpecs = real.slice(at, real.indexOf('\n}\n', at) + 3);
  fs.writeFileSync(path.join(main, 'bin', 'check'), `#!/bin/sh
cd "$(dirname "$0")/.."
case " $* " in *" --quick "*) echo "green (quick)"; exit 0;; esac
. bin/check-lib.sh
FAIL=0
${sSpecs}
TAB=$(printf '\\t')
# the stored-specs steps as the real bin/check lists them (its --list, run from a copy beside this one), over the root a
# full run freezes, or the one a land froze and names (a listing alone freezes nothing)
J=\${TOOLKIT_JUDGED_ROOT:-\$(node tools/shared/trial.cjs freeze 2>/dev/null)}
LIST=$(TOOLKIT_JUDGED_ROOT="$J" sh bin/check.real --list | grep "\${TAB}s_specs\${TAB}")
while IFS="$TAB" read -r shares fn label store judged; do [ -n "$fn" ] && s_specs "$label" "$store" "$judged"; done <<EOF
$LIST
EOF
[ "$FAIL" = "0" ] && echo green || echo "== 1 FAILED (stored specs)"
exit $FAIL
`, { mode: 0o755 });
  fs.writeFileSync(path.join(main, '.gitignore'), '.claude/\n');
  git(main, 'add', '.'); git(main, 'commit', '-qm', 'base'); git(main, 'push', '-q', 'origin', 'main');

  const req = createRequire(path.join(main, 'tools', 'snapshot', 'x.cjs'));
  const { compact } = req('./spec.cjs');
  const node = (name, type, props = {}, children) => ({ name, type, ...props, ...(children ? { children } : {}) });
  const button = { name: 'Button', type: 'COMPONENT_SET', componentPropertyDefinitions: { Size: { type: 'VARIANT', defaultValue: 'md', variantOptions: ['md', 'lg'] } },
    variants: ['md', 'lg'].map((s, i) => node(`Size=${s}`, 'COMPONENT', { layoutMode: 'HORIZONTAL', paddingLeft: 12 + 4 * i, paddingRight: 12 + 4 * i }, [node('Label', 'TEXT', { characters: 'Label' })])) };
  // a project's folder: its context document's routing (naming the repo when it moves its store), a button spec and the
  // contract main's derive writes of it; laid out once as the live project, once as its reference copy in RT
  // main's write.cjs over a store, under the projects root that holds it (a copy's is RT)
  const writeIn = (root, comps) => execFileSync(process.execPath, [path.join(main, 'tools', 'component-contract', 'write.cjs'), comps], { stdio: 'ignore', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: root } });
  const lay = (repo, label, key, moved, config = {}) => {
    const home = path.join(repo, 'figma-design-system');
    fs.mkdirSync(home, { recursive: true });
    const routing = { ...(moved && { repo }), files: { library: { key, id: key, roles: ['components', 'tokens'] } } };
    fs.writeFileSync(path.join(home, 'design-system-context.md'), `# ${label}\n\n\`\`\`json snapshot-routing\n${JSON.stringify(routing, null, 2)}\n\`\`\`\n\n\`\`\`json audit-settings\n${JSON.stringify({ libraries: { [key]: {} } }, null, 2)}\n\`\`\`\n`);
    if (moved) fs.writeFileSync(path.join(repo, 'snapshot.config.json'), JSON.stringify({ toolkit: main, project: label, paths: { components: moved }, ...config }, null, 2));
    const comps = moved ? path.join(repo, moved) : path.join(home, 'snapshot', 'components');
    fs.mkdirSync(path.join(comps, 'button'), { recursive: true });
    fs.writeFileSync(path.join(comps, 'button', 'figma.json'), JSON.stringify(compact(button), null, 2));
    writeIn(path.dirname(repo), comps);
    assert.ok(fs.existsSync(path.join(comps, 'button', 'contract.json')), `${label}: main's write.cjs wrote its contract`);
    return comps;
  };
  // a project: its repo and bare remote, and its reference copy, committed in RT's one repo (as round-trip's are); one
  // with `files` (path → text, a script where it is in bin/) is live alone, no copy of it judged
  const project = (label, key, { moved = null, files = null, config } = {}) => {
    const repo = path.join(tmp, 'projects', label), origin = path.join(tmp, `${label}.git`);
    const comps = lay(repo, label, key, moved, config), copy = files ? null : lay(path.join(RT, label), label, key, moved);
    for (const [f, text] of Object.entries(files || {})) { fs.mkdirSync(path.dirname(path.join(repo, f)), { recursive: true }); fs.writeFileSync(path.join(repo, f), text, { mode: f.startsWith('bin/') ? 0o755 : 0o644 }); }
    execFileSync('git', ['init', '-q', '--bare', '-b', 'main', origin]);
    git(repo, 'init', '-q', '-b', 'main'); git(repo, 'remote', 'add', 'origin', origin);
    git(repo, 'add', '.'); git(repo, 'commit', '-qm', 'start'); git(repo, 'push', '-q', '-u', 'origin', 'main');
    return { repo, origin, comps, copy, rel: path.relative(repo, path.join(comps, 'button', 'contract.json')) };
  };
  git(tmp, 'init', '-q', '-b', 'main', RT);
  const canonical = project('px', 'AbCdEfGhIjKl0123'), moved = project('pm', 'ZyXwVuTsRq987654', { moved: 'src/ds' });
  // (a copy is read at its commit, never its uncommitted edits: each change to RT is committed)
  const commitRt = (m) => { git(RT, 'add', '-A'); git(RT, 'commit', '-qm', m); };
  commitRt('reference copies');
  assert.equal(moved.rel, 'src/ds/button/contract.json');

  // a commit pushed to a project's remote from elsewhere, which its own checkout has not seen
  const elsewhere = (p, file, text) => {
    const there = path.join(tmp, `there-${path.basename(p.repo)}`);
    execFileSync('git', ['clone', '-q', p.origin, there], { stdio: 'ignore' });
    fs.writeFileSync(path.join(there, file), text); git(there, 'add', file); git(there, 'commit', '-qm', `${file} from elsewhere`); git(there, 'push', '-q', 'origin', 'main');
    return git(there, 'rev-parse', 'HEAD');
  };
  // a build as the projects' own are: it finds the toolkit by the config's `toolkit`, and says in its sheet which derive
  // that toolkit holds and which contract it read
  const BUILD = `#!/bin/sh
set -e
cd "$(dirname "$0")/.."
TOOLKIT="$(node -e "console.log(require('./snapshot.config.json').toolkit)")"
{ grep -c movedByTheChange "$TOOLKIT/tools/component-contract/derive.cjs" || true; grep -c movedByTheChange src/ds/button/contract.json || true; } > sheet.css
`;
  const styles = { label: 'styles', run: 'bin/styles', required: true }, builds = (...library) => ({ after: { library } });
  const live = (label, n, files, config) => project(label, `LiVeLiVeLiVe${n}`, { moved: 'src/ds', files: { 'sheet.css': '0\n0\n', 'notes.txt': 'notes\n', ...files }, config });
  // the checkout a person works in
  const theirsAt = (label) => path.join(tmp, 'projects', label);
  const edit = (p, text) => fs.writeFileSync(path.join(theirsAt(path.basename(p.repo)), 'notes.txt'), text);
  const stateOf = (p) => ({ head: git(p.repo, 'rev-parse', 'HEAD'), status: git(p.repo, 'status', '--porcelain'), files: [p.rel, 'sheet.css', 'notes.txt'].map((f) => fs.readFileSync(path.join(p.repo, f), 'utf8')) });
  const hook = (p, name, body) => { const f = path.join(p.repo, '.git', 'hooks', name); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, `#!/bin/sh\n${body}\n`, { mode: 0o755 }); return f; };
  // behind its remote; behind it with uncommitted work the pull would write over; diverged from it by a commit of
  // another session; its remote gone
  const behind = live('la', '1001'), theirs = elsewhere(behind, 'more.txt', 'more\n');
  const blocked = live('lb', '1002'); elsewhere(blocked, 'notes.txt', 'theirs\n'); edit(blocked, 'mine\n');
  // its checkout behind a commit that moves its store and says so: written where that branch has it
  const shifted = live('lr', '1019'), away = path.join(tmp, 'there-lr');
  execFileSync('git', ['clone', '-q', shifted.origin, away], { stdio: 'ignore' });
  git(away, 'mv', 'src/ds', 'src/kit'); { const f = path.join(away, 'snapshot.config.json'); fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('src/ds', 'src/kit')); }
  git(away, 'commit', '-qam', 'the store moved'); git(away, 'push', '-q', 'origin', 'main');
  const diverged = live('lc', '1003'); elsewhere(diverged, 'more.txt', 'more\n'); edit(diverged, 'session\n'); git(diverged.repo, 'commit', '-qam', 'a session at work');
  const gone = live('ld', '1004'); git(gone.repo, 'remote', 'set-head', 'origin', '--auto'); fs.renameSync(gone.origin, `${gone.origin}.away`);
  // a tracked sheet built, an untracked file and an ignored one beside it, an uncommitted note left alone, and the trailer a
  // hook demands; its installed packages are a copy, which the build writes in, with no link by full path out of it
  const PACKAGES = { '.gitignore': 'node_modules/\n*.bin\n', 'package.json': '{}\n', 'node_modules/dep/v': 'installed\n' };
  const builder = live('le', '1005', { ...PACKAGES, 'bin/styles': `${BUILD}grep -q installed node_modules/dep/v\ntest ! -e node_modules/linked\necho built > node_modules/dep/v\necho made > out.bin\n` }, { ...builds(styles), commitTrailers: { Board: 'none — remade by the toolkit' } });
  fs.symlinkSync(builder.repo, path.join(builder.repo, 'node_modules', 'linked'));
  hook(builder, 'commit-msg', 'grep -q "^Board: none" "$1" || { echo "no Board: trailer" >&2; exit 1; }');
  edit(builder, 'mine\n');
  // a required build that fails once it has written, an ignored file too; one not required, which fails beside one that does not
  const failing = live('lf', '1006', { ...PACKAGES, 'bin/styles': `${BUILD}echo made > new.txt\necho half > out.bin\necho broken > notes.txt\necho first\necho "no such token"\nexit 3\n` }, builds(styles));
  edit(failing, 'mine\n');
  // a build that names its output by what is in it: the old name goes, the new one is not tracked
  const renames = live('lx', '1020', { 'bin/styles': '#!/bin/sh\nrm -f sheet.css\necho made > sheet.2.css\n' }, builds(styles));
  const lenient = live('lg', '1007', { 'bin/styles': BUILD, 'bin/extra': '#!/bin/sh\necho half > sheet.css\necho half > notes.txt\necho "extra is broken"\nexit 1\n' }, builds(styles, { label: 'extra', run: 'bin/extra' }));
  // a build that writes a file its person has changed; a push refused; trailers the land refuses; a toolkit by a relative path
  const over = live('lh', '1008', { 'bin/styles': `${BUILD}echo built > notes.txt\n` }, builds(styles)); edit(over, 'mine\n');
  const denied = live('li', '1009', { 'bin/styles': BUILD }, builds(styles)); hook(denied, 'pre-push', 'echo "not today" >&2; exit 1');
  const misnamed = live('lj', '1010', {}, { commitTrailers: { Toolkit: 'none' } });
  const relative = live('ll', '1012', { 'bin/styles': BUILD }, { ...builds(styles), toolkit: '../../toolkit' });
  // a person at work while the build runs (the build does it, in their checkout): a file saved, with a build that passes and
  // one that fails; a branch switched and committed to; a commit on main itself. And a commit its hook refuses
  const saved = live('lm', '1013', { 'bin/styles': `${BUILD}echo saved > "${theirsAt('lm')}/notes.txt"\n` }, builds(styles));
  const savedRed = live('ln', '1014', { 'bin/styles': `${BUILD}echo saved > "${theirsAt('ln')}/notes.txt"\nexit 1\n` }, builds(styles));
  const switched = live('lo', '1015', { 'bin/styles': `${BUILD}cd "${theirsAt('lo')}"\ngit checkout -q -b feature\necho feature > notes.txt\ngit commit -qam "a feature"\n` }, builds(styles));
  const during = live('lq', '1018', { 'bin/styles': `${BUILD}cd "${theirsAt('lq')}"\necho committed > notes.txt\ngit commit -qam "a session at work"\n` }, builds(styles));
  const hooked = live('lp', '1016', { 'bin/styles': BUILD }, builds(styles)); hook(hooked, 'commit-msg', 'echo "no such rule" >&2; exit 1');
  // one whose build waits where the test asks it to, for the land killed at the end
  const hold = path.join(tmp, 'hold'), building = path.join(tmp, 'building');
  const waits = live('lz', '1017', { 'bin/styles': `${BUILD}if [ -e "${hold}" ]; then ps -o pgid= $$ > "${building}.tmp"; mv "${building}.tmp" "${building}"; sleep 600; fi\n` }, builds(styles));
  // a toolkit elsewhere, which does not hold the landed commit
  const old = path.join(tmp, 'toolkit-old'); execFileSync('git', ['clone', '-q', remote, old], { stdio: 'ignore' });
  const elder = live('lk', '1011', { 'bin/styles': BUILD }, { ...builds(styles), toolkit: old });
  const untouched = Object.entries({ lb: blocked, lc: diverged, ld: gone, lf: failing, lh: over, li: denied, lj: misnamed, lk: elder, ll: relative, lp: hooked }).map(([label, p]) => ({ label, p, was: stateOf(p) }));

  // the branch: derive gives every contract a field it did not have
  const wt = path.join(main, '.claude', 'worktrees', 'moved');
  git(main, 'worktree', 'add', '-q', '-b', 'worktree-moved', wt, 'origin/main');
  fs.appendFileSync(path.join(wt, 'tools', 'component-contract', 'derive.cjs'), '\n{ const d0 = module.exports.derive; module.exports.derive = (...a) => ({ ...d0(...a), movedByTheChange: true }); }\n');
  git(wt, 'commit', '-qam', 'derive: a field every contract carries', '-m', 'Figma-facts: none — a test fixture, no Figma mechanic\nBrowser-facts: none — a test fixture, no browser mechanic\nOld-tool: a test fixture, the tool itself unchanged');
  const r = await quiet(() => land(wt));
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /landed worktree-moved/, r.out);
  for (const [label, p] of [['px', canonical], ['pm', moved]]) {
    assert.equal(git(p.origin, 'log', '-1', '--format=%s', 'main'), 'Contracts re-derived after derive: a field every contract carries', `${label}: ${r.out}`);
    assert.match(git(p.origin, 'log', '-1', '--format=%b', 'main'), /^Toolkit: tools\/component-contract\/derive\.cjs$/m);
    assert.deepEqual(git(p.origin, 'show', '--name-only', '--format=', 'main').split('\n'), [p.rel], label);
    assert.equal(JSON.parse(git(p.origin, 'show', `main:${p.rel}`)).movedByTheChange, true, label);
    assert.match(r.out, new RegExp(`${label}: button re-derived, committed and pushed`), r.out);
  }
  // where nothing may be written, nothing is: the commit, the tree and every file as they were
  for (const { label, p, was } of untouched) assert.deepEqual(stateOf(p), was, `${label}: ${r.out}`);
  const files = (p) => git(p.origin, 'show', '--name-only', '--format=', 'main').split('\n').sort();
  const body = (p) => git(p.origin, 'log', '-1', '--format=%B', 'main');
  // behind: brought up to its remote, the re-derive committed on what was there
  assert.match(r.out, /la: button re-derived, committed and pushed/, r.out);
  assert.equal(git(behind.origin, 'rev-parse', 'main~1'), theirs, r.out);
  assert.deepEqual(files(behind), [behind.rel]);
  assert.doesNotMatch(body(behind), /Built:|Knowledge:/);
  assert.deepEqual(files(shifted), ['src/kit/button/contract.json'], `a store its branch moved is re-derived where the branch has it, its checkout behind: ${r.out}`);
  // each checkout that could not follow, and the step that settles it: the re-derive is on its remote all the same
  assert.match(r.out, new RegExp(`lb: button re-derived, committed and pushed; its checkout stays where it was \\(.*notes\\.txt.*\\): commit or drop the uncommitted changes, then git -C ${blocked.repo} pull --ff-only origin main`), r.out);
  // one whose own main holds commits its remote does not, before its build or made during it: nothing is pushed over them
  assert.match(r.out, new RegExp(`lc: its main holds 1 commit\\(s\\) origin does not: button not re-derived, nothing committed; once its session has pushed them \\(git -C ${diverged.repo} pull --rebase origin main && git -C ${diverged.repo} push origin main\\): node `), r.out);
  assert.equal(git(diverged.origin, 'log', '-1', '--format=%s', 'main'), 'more.txt from elsewhere', 'nothing pushed over a session commit');
  assert.match(r.out, new RegExp(`lq: its main holds 1 commit\\(s\\) origin does not: button not re-derived, nothing committed; once its session has pushed them \\(git -C ${during.repo} push origin main\\): node `), r.out);
  assert.match(r.out, new RegExp(`ld: origin could not be fetched \\(.*\\), so what it holds is not known: not re-derived, nothing written: git -C ${gone.repo} fetch origin, then: node `), r.out);
  assert.match(r.out, /lj: snapshot\.config\.json: commitTrailers names "Toolkit", which the land writes itself: not re-derived, nothing written/, r.out);
  assert.match(r.out, new RegExp(`lk: its builds run the toolkit at ${old}, which does not hold [0-9a-f]{10}, landed now \\(git -C ${old} pull --ff-only\\): not re-derived, nothing written; once it is right: node .* && cd ${elder.repo} && bin/styles`), r.out);
  assert.match(r.out, /ll: snapshot\.config\.json: its builds need "toolkit" as ~\/ or a full path, not "\.\.\/\.\.\/toolkit": not re-derived, nothing written/, r.out);
  // the sheet built from the re-derived contract by the landed toolkit, in the same commit, its trailers one block
  assert.equal(git(builder.origin, 'show', 'main:sheet.css'), '1\n1', r.out);
  assert.deepEqual(files(builder), ['sheet.css', builder.rel]);
  assert.match(body(builder), /\n\nToolkit: tools\/component-contract\/derive\.cjs\nBoard: none — remade by the toolkit\nKnowledge: none — .*$/);
  assert.match(r.out, /le: out\.bin written, ignored in its repo: not committed, nor in its checkout; to have them there: node /, r.out);
  assert.equal(git(builder.repo, 'status', '--porcelain'), 'M notes.txt', 'the uncommitted note stays its session\'s');
  assert.equal(git(builder.repo, 'rev-parse', 'HEAD'), git(builder.origin, 'rev-parse', 'main'), 'the checkout followed');
  assert.equal(fs.readFileSync(path.join(builder.repo, 'node_modules', 'dep', 'v'), 'utf8'), 'installed\n', 'a build writes in a copy of the packages');
  // a build that fails: a required one leaves nothing of itself or the contracts, another only what it wrote
  assert.match(r.out, /lf: its required build "styles" failed \(no such token\): button not re-derived, nothing committed; once it passes: node /, r.out);
  assert.ok(!fs.existsSync(path.join(failing.repo, 'out.bin')), 'an ignored file a failed build wrote is not left');
  assert.match(r.out, /lx: its builds write sheet\.2\.css, new to the repo: button not re-derived, nothing committed; to add what is new, in its own session: node /, r.out);
  assert.equal(git(renames.origin, 'show', 'main:sheet.css'), '0\n0', 'the old one is not taken away alone');
  assert.match(r.out, /lg: its build "extra" failed \(extra is broken\): what it wrote is dropped, the rest goes on/, r.out);
  assert.deepEqual(files(lenient), ['sheet.css', lenient.rel], r.out);
  assert.equal(git(lenient.origin, 'show', 'main:sheet.css'), '1\n1', r.out);
  assert.equal(git(lenient.repo, 'status', '--porcelain'), '', r.out);
  assert.match(r.out, /lh: button re-derived, committed and pushed; its checkout stays where it was \(.*notes\.txt.*\)/, r.out);
  // a commit or a push refused: nothing kept
  assert.match(r.out, /li: the push was refused \(.*not today.*\): button not re-derived, nothing committed; node /, r.out);
  assert.match(r.out, /lp: its commit was refused \(.*no such rule.*\): button not re-derived, nothing committed; node /, r.out);
  for (const p of [failing, denied, misnamed, elder, relative, hooked, savedRed, during]) assert.equal(git(p.origin, 'rev-list', '--count', 'main'), '1', `${p.repo}: ${r.out}`);
  // a save during the build stays the person's, uncommitted, whether the build passes or fails
  for (const p of [saved, savedRed]) assert.deepEqual({ status: git(p.repo, 'status', '--porcelain'), notes: stateOf(p).files[2] }, { status: 'M notes.txt', notes: 'saved\n' }, r.out);
  assert.deepEqual(files(saved), ['sheet.css', saved.rel]);
  // a branch switched during the build keeps its commit: main gets the re-derive alone
  assert.deepEqual(files(switched), ['sheet.css', switched.rel], r.out);
  assert.equal(git(switched.origin, 'rev-list', '--count', 'main'), '2', r.out);
  assert.equal(git(switched.repo, 'log', '-1', '--format=%D %s'), 'HEAD -> feature a feature');
  assert.match(r.out, new RegExp(`lo: button re-derived, committed and pushed; its checkout stays where it was \\(main is not checked out\\): git -C ${switched.repo} fetch origin main:main`), r.out);
  const trees = (p) => git(p.repo, 'worktree', 'list', '--porcelain').split('\n').filter((l) => l.startsWith('worktree ')).map((l) => l.slice(9));
  for (const p of [behind, failing, denied, hooked, switched]) assert.equal(trees(p).length, 1, 'no worktree is left');
  // and the check on main now holds the projects' contracts to main's derive: green with nothing to re-derive
  const after = execFileSync(process.execPath, [path.join(main, 'tools', 'snapshot', 'check-specs.cjs'), canonical.comps, moved.comps, '--against', git(remote, 'rev-parse', 'main'), '--json'], { encoding: 'utf8', cwd: main });
  for (const c of [canonical.comps, moved.comps]) { const x = JSON.parse(after)[c]; assert.ok(x.bad.length === 0 && x.rederive.length === 0, after); }
  // the next land, with no hand step: the reference copies still hold the old derive's contracts, and RT is never written
  // (its copies are round-trip's); the land's frozen copy is re-derived under its base's derive, as the live projects
  // were after the push, so it judges them green (PS2: before, every land after a derive change was red on them)
  const rtAt = git(RT, 'rev-parse', 'HEAD'), rtBody = fs.readFileSync(path.join(canonical.copy, 'button', 'contract.json'), 'utf8');
  const wt2 = path.join(main, '.claude', 'worktrees', 'next');
  git(main, 'worktree', 'add', '-q', '-b', 'worktree-next', wt2, 'origin/main');
  fs.writeFileSync(path.join(wt2, 'notes.txt'), 'a change no derive reads\n');
  git(wt2, 'add', 'notes.txt'); git(wt2, 'commit', '-qm', 'notes');
  const r2 = await quiet(() => land(wt2));
  assert.equal(r2.code, 0, r2.out);
  assert.match(r2.out, /landed worktree-next/, r2.out);
  assert.match(r2.out, /reference copies judged at [0-9a-f]{8} \(no project-green tag: its commit, 0 day\(s\) old\); 2 contract\(s\) re-derived under the base's derive/, r2.out);
  assert.equal(git(RT, 'rev-parse', 'HEAD'), rtAt, 'the land committed nothing to the reference copies');
  assert.equal(git(RT, 'status', '--porcelain'), '', 'the land wrote nothing into the reference copies');
  assert.equal(fs.readFileSync(path.join(canonical.copy, 'button', 'contract.json'), 'utf8'), rtBody);
  assert.ok(!JSON.parse(rtBody).movedByTheChange, 'the copy still holds the old derive\'s contract');
  // the real step on main, green
  const step = execFileSync(path.join(main, 'bin', 'check'), [], { encoding: 'utf8', env: { ...process.env, TOOLKIT_LOCK_HELD: '1' } });
  assert.match(step, /stored specs: px\s+ok/, step);
  assert.match(step, /stored specs: pm\s+ok/, `the moved store is a step of its own: ${step}`);
  // and a moved store gone red is red at the check (round 3: it landed green, the step list reading <home>/snapshot):
  // a spec that does not read, since a copy's contracts are re-derived from its specs at every freeze
  const pmCopy = path.join(RT, 'pm'); // (the reference copy, as project() made it: what a land judges)
  fs.writeFileSync(path.join(pmCopy, path.dirname(moved.rel), 'figma.json'), '{"hand":\n');
  commitRt('pm: a spec that does not read');
  let red = ''; try { execFileSync(path.join(main, 'bin', 'check'), [], { encoding: 'utf8', env: { ...process.env, TOOLKIT_LOCK_HELD: '1' } }); } catch (e) { red = String(e.stdout); }
  assert.match(red, /stored specs: pm\s+FAIL/, red);
  assert.match(step, /^green$/m, step);
  git(RT, 'reset', '-q', '--hard', 'HEAD~1');
  // a project whose layout cannot be read is a red step of its own, and one with no store yet a skip inside its step,
  // said once (round 4: both dropped out of the step list, said only on stderr, so a malformed routing went green)
  for (const [label, doc] of [['pb', '# pb\n\n```json snapshot-routing\n{ not json\n```\n'], ['pg', '# pg\n']]) {
    const h = path.join(RT, label, 'figma-design-system');
    fs.mkdirSync(h, { recursive: true }); fs.writeFileSync(path.join(h, 'design-system-context.md'), doc);
  }
  commitRt('pb and pg');
  // a missing store is a skip on a machine, and a failure in CI (check-lib.sh skip): both are run, whichever this runs under
  const local = { ...process.env, TOOLKIT_LOCK_HELD: '1' }; delete local.CI;
  const inCi = spawnSync(path.join(main, 'bin', 'check'), [], { encoding: 'utf8', env: { ...local, CI: 'true' } });
  assert.match(inCi.stdout, /stored specs: pg\s+FAIL/, inCi.stdout);
  assert.match(inCi.stdout, /pg: no store at .*\(a skip is a failure in CI/, inCi.stdout);
  const listed = spawnSync(path.join(main, 'bin', 'check'), [], { encoding: 'utf8', env: local });
  assert.equal(listed.status, 1, listed.stdout + listed.stderr);
  assert.match(listed.stdout, /stored specs: pb\s+FAIL/, listed.stdout);
  assert.match(listed.stdout, /stored specs: pb: layout not read: /, listed.stdout);
  assert.match(listed.stdout, /stored specs: pg\s+skip/, listed.stdout);
  assert.equal((listed.stdout.match(/pg: no store at .*snapshot\/components/g) || []).length, 1, listed.stdout);
  assert.match(listed.stdout, /stored specs: pm\s+ok/, listed.stdout);
  assert.doesNotMatch(listed.stderr, /no store|layout/, listed.stderr);
  // a store reached through a link is its project's: the settings it derives under are found
  const link = path.join(tmp, 'px-link');
  fs.symlinkSync(canonical.comps, link);
  assert.ok(req('./projects.cjs').storeLibraries(link), 'storeLibraries matches a store by its real path');
  // …but a project whose own path is the store wins over one listed earlier that reaches it through a link
  { const repo = path.join(tmp, 'projects', 'pa'), home = path.join(repo, 'figma-design-system');
    fs.mkdirSync(home, { recursive: true });
    fs.writeFileSync(path.join(home, 'design-system-context.md'), `# pa\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: { key: 'PaPaPaPaPaPa0000', id: 'PaPaPaPaPaPa0000', roles: ['components'] } } })}\n\`\`\`\n`);
    fs.writeFileSync(path.join(repo, 'snapshot.config.json'), JSON.stringify({ toolkit: main, project: 'pa', paths: { components: 'ds' } }));
    fs.symlinkSync(canonical.comps, path.join(repo, 'ds'));
    const of = req('./projects.cjs').storeLibraries(canonical.comps);
    assert.ok(of && of.doc === path.join(tmp, 'projects', 'px', 'figma-design-system', 'design-system-context.md'), `the exact path's project: ${of && of.doc}`); }
  git(RT, 'reset', '-q', '--hard', 'HEAD~1'); // (pb and pg, which a land's check is red on)
  // a land killed during a build: the checkout as it was, and the worktree it left swept by a later land
  const was = stateOf(waits), wt3 = path.join(main, '.claude', 'worktrees', 'killed'), had = git(waits.origin, 'rev-parse', 'main');
  git(main, 'worktree', 'add', '-q', '-b', 'worktree-killed', wt3, 'origin/main');
  fs.appendFileSync(path.join(wt3, 'tools', 'component-contract', 'derive.cjs'), '\n{ const d1 = module.exports.derive; module.exports.derive = (...a) => ({ ...d1(...a), movedAgain: true }); }\n');
  git(wt3, 'commit', '-qam', 'derive: another field', '-m', 'Figma-facts: none — a test fixture, no Figma mechanic\nBrowser-facts: none — a test fixture, no browser mechanic\nOld-tool: a test fixture, the tool itself unchanged');
  fs.writeFileSync(hold, '');
  const killed = spawn(process.execPath, ['--input-type=module', '-e', `const { land } = await import(${JSON.stringify(path.join(HERE, 'land.mjs'))}); process.exit(await land(${JSON.stringify(wt3)}));`], { stdio: ['ignore', 'pipe', 'pipe'] });
  let killedOut = ''; for (const o of [killed.stdout, killed.stderr]) o.on('data', (d) => { killedOut += d; });
  const ended = new Promise((done) => killed.on('close', done));
  while (!fs.existsSync(building) && killed.exitCode === null) await new Promise((done) => setTimeout(done, 50));
  assert.ok(fs.existsSync(building), killedOut);
  // (by a signal it can end on: the build, in a group of its own, ends with it)
  const group = Number(fs.readFileSync(building, 'utf8')), dead = () => { try { process.kill(-group, 0); return false; } catch { return true; } };
  killed.kill('SIGTERM'); await new Promise((done) => (killed.exitCode ?? killed.signalCode) !== null ? done() : killed.on('exit', done));
  for (const t = Date.now(); !dead() && Date.now() - t < 3000;) await new Promise((done) => setTimeout(done, 50));
  const ran = !dead(); if (ran) process.kill(-group, 'SIGKILL'); await ended;
  assert.ok(!ran, `a build running after the push ends with a land ended by SIGTERM: ${killedOut}`);
  fs.rmSync(hold);
  assert.deepEqual(stateOf(waits), was, 'a land killed during a build wrote nothing in the checkout');
  assert.equal(git(waits.origin, 'rev-parse', 'main'), had);
  const [, left] = trees(waits); assert.ok(left, 'the killed land left its worktree');
  // (aged past the bound a sweep keeps a worktree for: its name carries when it was made)
  git(waits.repo, 'worktree', 'move', left, left.replace(/\d+$/, (at) => at - TEMP_STALE_MS - 1000));
  const wt4 = path.join(main, '.claude', 'worktrees', 'after');
  git(main, 'worktree', 'add', '-q', '-b', 'worktree-after', wt4, 'origin/main');
  fs.writeFileSync(path.join(wt4, 'after.txt'), 'after\n'); git(wt4, 'add', 'after.txt'); git(wt4, 'commit', '-qm', 'after');
  const r4 = await quiet(() => land(wt4));
  assert.equal(r4.code, 0, r4.out);
  assert.equal(trees(waits).length, 1, 'the next land swept it');
  assert.deepEqual(stateOf(waits), was, r4.out);
} finally { for (const d of [tmp, process.env.TOOLKIT_STATE_DIR]) fs.rmSync(d, { recursive: true, force: true }); }
console.log('test-land-contracts: passed');
