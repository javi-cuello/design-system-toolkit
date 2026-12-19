#!/usr/bin/env node
// bin/land and a derive change, end to end with the real wiring: a scratch toolkit holding this tree's tools, standards,
// bin/check-lib.sh and bin/check, whose full run is bin/check's own stored-specs step (its s_specs body, run as
// bin/check runs it, over the projects it lists), and two fixture projects with their own repos and remotes: one in
// the canonical layout, one whose snapshot.config.json moves its components folder. The branch moves derive.cjs; its
// land's check is green with the projects' contracts as main's derive made them, and after the push each project's
// contracts are re-derived where its layout keeps them and committed alone, pushed to a real bare remote
// (2026-12-01: projects re-derived by hand and pushed ahead of their land turned every other land red; a second review
// found the tests stubbing the step, the stores' place and the push, and three wiring bugs passing under them).
// test-land.mjs case (v) walks each refusal with stand-ins; this one proves the real pieces meet.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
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
delete process.env.TOOLKIT_LOCK_HELD; delete process.env.TOOLKIT_CHECK_FRESH; delete process.env.TOOLKIT_JUDGED_ROOT;
process.env.TOOLKIT_STATE_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'land-contracts-state-')); // a failed land's event stays here (events.mjs)
process.env.GIT_AUTHOR_NAME = process.env.GIT_COMMITTER_NAME = 't';
process.env.GIT_AUTHOR_EMAIL = process.env.GIT_COMMITTER_EMAIL = 't@t';
const { land } = await import('./land.mjs');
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
  const lay = (repo, label, key, moved) => {
    const home = path.join(repo, 'figma-design-system');
    fs.mkdirSync(home, { recursive: true });
    const routing = { ...(moved && { repo }), files: { library: { key, id: key, roles: ['components', 'tokens'] } } };
    fs.writeFileSync(path.join(home, 'design-system-context.md'), `# ${label}\n\n\`\`\`json snapshot-routing\n${JSON.stringify(routing, null, 2)}\n\`\`\`\n\n\`\`\`json audit-settings\n${JSON.stringify({ libraries: { [key]: {} } }, null, 2)}\n\`\`\`\n`);
    if (moved) fs.writeFileSync(path.join(repo, 'snapshot.config.json'), JSON.stringify({ toolkit: main, project: label, paths: { components: moved } }, null, 2));
    const comps = moved ? path.join(repo, moved) : path.join(home, 'snapshot', 'components');
    fs.mkdirSync(path.join(comps, 'button'), { recursive: true });
    fs.writeFileSync(path.join(comps, 'button', 'figma.json'), JSON.stringify(compact(button), null, 2));
    writeIn(path.dirname(repo), comps);
    assert.ok(fs.existsSync(path.join(comps, 'button', 'contract.json')), `${label}: main's write.cjs wrote its contract`);
    return comps;
  };
  // a project: its repo and bare remote, and its reference copy, committed in RT's one repo (as round-trip's are)
  const project = (label, key, { moved = null } = {}) => {
    const repo = path.join(tmp, 'projects', label), origin = path.join(tmp, `${label}.git`);
    const comps = lay(repo, label, key, moved), copy = lay(path.join(RT, label), label, key, moved);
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

  // the branch: derive gives every contract a field it did not have
  const wt = path.join(main, '.claude', 'worktrees', 'moved');
  git(main, 'worktree', 'add', '-q', '-b', 'worktree-moved', wt, 'origin/main');
  fs.appendFileSync(path.join(wt, 'tools', 'component-contract', 'derive.cjs'), '\n{ const d0 = module.exports.derive; module.exports.derive = (...a) => ({ ...d0(...a), movedByTheChange: true }); }\n');
  git(wt, 'commit', '-qam', 'derive: a field every contract carries', '-m', 'Figma-facts: none — a test fixture, no Figma mechanic\nBrowser-facts: none — a test fixture, no browser mechanic');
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
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log('test-land-contracts: passed');
