#!/usr/bin/env node
// node tools/toolkit-check/test-pre-push-names.mjs — the toolkit's git hooks on commit messages. The push hook refuses a commit whose message names a
// project, and lets a clean one, a deleted branch and a machine with no projects through. Its message
// scan runs alone: the hook cut before its bin/check, on a stub project and a throwaway repo. The commit hook
// (.githooks/commit-msg) asks the same scans of the commit being made, and the branch's (.githooks/reference-transaction) how many a branch holds.
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const tmp = mkdtempSync(join(tmpdir(), 'pre-push-names-'));
let n = 0;
// (the registered roots, a test's own: none unless a case writes them, never this machine's)
delete process.env.CHECK_SAVING; // (the pre-push hook sets it on a branch's push; each case that wants it says so)
process.env.TOOLKIT_ROUND_TRIP_ROOTS = join(tmp, 'no-roots-file');
process.env.TOOLKIT_UNCLAIMED = join(tmp, 'unclaimed'); // (projects.cjs's unclaimed snapshots, never the home folder's)
const ok = (name, cond, why = '') => { n++; assert.ok(cond, `${name}${why ? `\n${why}` : ''}`); console.log('ok  ' + name); };
try {
  const home = join(tmp, 'projects', 'acme-web', 'figma-design-system');
  mkdirSync(home, { recursive: true });
  writeFileSync(join(home, 'design-system-context.md'), '# x\n\n```json project\n{ "name": "Acme web" }\n```\n');
  // the hook up to its bin/check, in a repo that links the toolkit's tools
  const repo = join(tmp, 'repo');
  mkdirSync(join(repo, '.githooks'), { recursive: true });
  const hook = readFileSync(join(ROOT, '.githooks', 'pre-push'), 'utf8');
  assert.ok(hook.includes('\nLOG='), 'the hook still runs bin/check from its LOG line');
  writeFileSync(join(repo, '.githooks', 'pre-push'), hook.slice(0, hook.indexOf('\nLOG=')) + '\nexit 0\n');
  symlinkSync(join(ROOT, 'tools'), join(repo, 'tools'));
  const git = (...a) => execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8' }).trim();
  git('init', '-q'); git('config', 'user.email', 't@example.com'); git('config', 'user.name', 't');
  git('commit', '-q', '--allow-empty', '-m', 'first');
  const base = git('rev-parse', 'HEAD');
  git('commit', '-q', '--allow-empty', '-m', 'parity: fix\n\nFound on acmeweb\'s settings page.');
  const named = git('rev-parse', 'HEAD');
  git('commit', '-q', '--allow-empty', '-m', 'parity: a clean one');
  const clean = git('rev-parse', 'HEAD');
  const push = (lsha, rsha, env = {}) => spawnSync('sh', [join(repo, '.githooks', 'pre-push')], { cwd: repo, encoding: 'utf8',
    input: `refs/heads/main ${lsha} refs/heads/main ${rsha}\n`, env: { ...process.env, TOOLKIT_PROJECTS_ROOT: join(tmp, 'projects'), ...env } });
  const zero = '0'.repeat(40);
  let r = push(named, base);
  ok('a message naming a project in its body, written without its separator, is refused with its commit', r.status === 1 && /name a project/.test(r.stdout) && r.stdout.includes(named.slice(0, 7) + ' parity: fix'), r.stdout + r.stderr);
  r = push(clean, named);
  ok('a clean message passes', r.status === 0, r.stdout + r.stderr);
  // a door/ branch takes the quick check alone, the door running the whole one on it joined onto main (plan wow, W1.2):
  // its messages are read as any branch's (the whole hook, its check a line that prints what it would check)
  const CHECK = 'node "$REPO/tools/shared/check-cache.mjs" --commit "$REPO" "$TIP" $QUICK', full = join(repo, '.githooks', 'pre-push-full');
  assert.ok(hook.includes(CHECK), 'the hook checks each tip with check-cache.mjs');
  writeFileSync(full, hook.replace(CHECK, 'echo "checked $TIP $QUICK"; [ "$TIP" != "${PLANT_RED:-}" ]'));
  const toRef = (lsha, rsha, ref, env = {}) => spawnSync('sh', [full], { cwd: repo, encoding: 'utf8', input: `refs/heads/x ${lsha} ${ref} ${rsha}\n`, env: { ...process.env, TOOLKIT_PROJECTS_ROOT: join(tmp, 'projects'), ...env } });
  r = toRef(clean, named, 'refs/heads/door/x');
  ok('a push to a door/ branch takes the quick check alone', r.status === 0 && new RegExp(`^checked ${clean} --quick$`, 'm').test(r.stdout), r.stdout + r.stderr);
  r = toRef(clean, named, 'refs/heads/door/x', { PLANT_RED: clean });
  ok('…and a red quick check refuses it', r.status === 1 && /bin\/check --quick failed on/.test(r.stdout), r.stdout + r.stderr);
  r = toRef(named, base, 'refs/heads/door/x');
  ok('…and its messages are still read', r.status === 1 && /name a project/.test(r.stdout), r.stdout + r.stderr);
  r = toRef(clean, named, 'refs/heads/other');
  ok('…while any other branch takes the whole check', r.status === 0 && new RegExp(`^checked ${clean} $`, 'm').test(r.stdout), r.stdout + r.stderr);
  // a tag on a commit origin's main holds sends nothing new; any other tip is checked whole, a tag's too
  const whole = (sha) => new RegExp(`^checked ${sha} $`, 'm'), TAG = 'refs/tags/green/20270101T000000Z';
  git('commit', '-q', '--allow-empty', '-m', 'parity: one main lacks');
  const beyond = git('rev-parse', 'HEAD');
  r = toRef(clean, named, TAG);
  ok('a tag is checked whole where this clone knows no origin/main', r.status === 0 && whole(clean).test(r.stdout), r.stdout + r.stderr);
  git('update-ref', 'refs/remotes/origin/main', clean);
  r = toRef(clean, zero, TAG, { PLANT_RED: clean });
  ok('a tag on a commit origin\'s main holds is not checked again', r.status === 0 && !/checked/.test(r.stdout), r.stdout + r.stderr);
  r = toRef(beyond, zero, TAG, { PLANT_RED: beyond });
  ok('…a tag on a commit main lacks is, and a red refuses it', r.status === 1 && whole(beyond).test(r.stdout), r.stdout + r.stderr);
  r = toRef(clean, beyond, 'refs/heads/main');
  ok('…and so is a branch put back to a commit main holds', r.status === 0 && whole(clean).test(r.stdout), r.stdout + r.stderr);
  r = spawnSync('sh', [full], { cwd: repo, encoding: 'utf8', input: `refs/tags/t ${clean} ${TAG} ${zero}\nrefs/heads/x ${beyond} refs/heads/other ${clean}\n`, env: { ...process.env, TOOLKIT_PROJECTS_ROOT: join(tmp, 'projects') } });
  ok('…and the branch pushed beside such a tag', r.status === 0 && whole(beyond).test(r.stdout) && !whole(clean).test(r.stdout), r.stdout + r.stderr);
  git('tag', '-a', '-m', 'noted', 'noted', clean); git('tag', '-a', '-m', 'noted', 'noted-beyond', beyond);
  r = toRef(git('rev-parse', 'noted'), zero, TAG, { PLANT_RED: git('rev-parse', 'noted') });
  ok('an annotated tag is judged by the commit it names', r.status === 0 && !/checked/.test(r.stdout) && whole(git('rev-parse', 'noted-beyond')).test(toRef(git('rev-parse', 'noted-beyond'), zero, TAG).stdout), r.stdout + r.stderr);
  r = toRef(clean, zero, 'refs/heads/refs/tags/x');
  ok('…and a branch whose name only looks like a tag\'s is checked', r.status === 0 && whole(clean).test(r.stdout), r.stdout + r.stderr);
  git('update-ref', '-d', 'refs/remotes/origin/main');
  // the hook reads the trailers too (messages-check.sh, the one entry): a glued trailer block is refused
  git('commit', '-q', '--allow-empty', '-m', 'glued\n\n- a change\nToolkit: tools/x.mjs');
  const gluedPush = git('rev-parse', 'HEAD');
  r = push(gluedPush, clean);
  ok('the hook refuses a commit whose trailer git does not read, with its advice', r.status === 1 && r.stdout.includes(`${gluedPush.slice(0, 7)} Toolkit: a trailer git does not read`), r.stdout + r.stderr);
  git('reset', '-q', '--hard', clean);
  // …and a toolkit interface file's commit names the knowledge pages it followed (knowledge-unread.mjs, 2026-12-13)
  mkdirSync(join(repo, 'plugins', 'x'), { recursive: true });
  writeFileSync(join(repo, 'plugins', 'x', 'ui.html'), '<p>x</p>\n');
  git('add', 'plugins/x/ui.html'); git('commit', '-q', '-m', 'a panel\n\nToolkit: none — a test fixture only');
  const panel = git('rev-parse', 'HEAD');
  r = push(panel, clean);
  ok('the hook refuses a toolkit interface commit with no Knowledge: trailer', r.status === 1 && /do not name the knowledge pages/.test(r.stdout) && r.stdout.includes(panel.slice(0, 10)), r.stdout + r.stderr);
  git('commit', '-q', '--amend', '-m', 'a panel\n\nToolkit: none — a test fixture only\nKnowledge: knowledge/ui/design/visual.md');
  r = push(git('rev-parse', 'HEAD'), clean);
  ok('…and passes one that names its page', r.status === 0, r.stdout + r.stderr);
  // a branch begun before the scan landed (its base on origin/main lacks knowledge-unread.mjs) is warned, not refused
  git('commit', '-q', '--amend', '-m', 'a panel\n\nToolkit: none — a test fixture only');
  git('update-ref', 'refs/remotes/origin/main', clean);
  r = push(git('rev-parse', 'HEAD'), clean);
  ok('…a branch begun before the scan landed is warned, with how to name pages from now on', r.status === 0 && /began before the toolkit's Knowledge: scan landed[\s\S]*from now on/.test(r.stderr), r.stdout + r.stderr);
  git('update-ref', '-d', 'refs/remotes/origin/main');
  git('reset', '-q', '--hard', clean);
  { // .githooks/commit-msg asks the same scans of the commit being made, from the index git makes it from (report 1440b76f)
    const cm = join(tmp, 'cm'), W = 'tools/snapshot/spec.cjs', P = 'tools/shared/plain.mjs';
    const put = (rel, text) => { mkdirSync(join(cm, rel, '..'), { recursive: true }); writeFileSync(join(cm, rel), text); };
    mkdirSync(cm);
    const env = { ...process.env, TOOLKIT_PROJECTS_ROOT: join(tmp, 'projects') };
    const cg = (...a) => execFileSync('git', ['-C', cm, ...a], { encoding: 'utf8', env, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
    const commit = (m, ...a) => { const before = cg('rev-parse', 'HEAD'), c = spawnSync('git', ['-C', cm, 'commit', '-q', '-F', '-', ...a], { encoding: 'utf8', input: m, env }); return { made: cg('rev-parse', 'HEAD') !== before, said: c.stderr + c.stdout }; };
    // a commit from before the hook, or from a clone without it: what the case asks is what the hook says of it afterwards,
    // so it is made with the hook not asked, here and nowhere else in this suite
    const unasked = (m) => cg('commit', '-q', '--no-verify', '-a', '-m', m);
    cg('init', '-q', '-b', 'main'); cg('config', 'user.email', 't@example.com'); cg('config', 'user.name', 't');
    put('tools/toolkit-check/messages-check.sh', `#!/bin/sh\nexec sh '${join(ROOT, 'tools/toolkit-check/messages-check.sh')}' "$@"\n`);
    // (what the scans look for as their own start: a commit made before they landed is let through)
    for (const f of ['facts-unread.mjs', 'knowledge-unread.mjs', 'trailers-unread.mjs']) put(`tools/toolkit-check/${f}`, '//\n');
    put(W, '1\n'); put(P, '1\n'); cg('add', '.'); cg('commit', '-q', '-m', 'start');
    cg('config', 'core.hooksPath', join(ROOT, '.githooks'));
    put(W, '2\n'); put(P, '2\n'); cg('add', '.');
    let c = commit('a change\n', '--', P);
    ok('commit-msg: a commit of one path is judged by that path, not by what else is staged', c.made, c.said);
    c = commit('a change\n');
    ok('…a file resting on Figma with no Figma-facts: trailer is not committed, by the trailer it lacks', !c.made && /not committed[\s\S]*Figma-facts/.test(c.said), c.said);
    c = commit('a change\n\nFigma-facts: none — a rename only\n');
    ok('…and with it is', c.made, c.said);
    put(W, '3\n');
    c = commit('a change\n', '-a');
    ok('…-a is judged by what it takes', !c.made && /Figma-facts/.test(c.said), c.said);
    cg('checkout', '-q', '--', '.'); cg('mv', W, 'tools/moved.mjs');
    c = commit('a move\n');
    ok('…a file moved away is judged as the land judges it, by its old path', !c.made && /Figma-facts/.test(c.said), c.said);
    cg('reset', '-q', '--hard'); put(P, '4\n');
    c = commit("found on acmeweb's page\n", '-a');
    ok('…a message naming a project is not committed', !c.made && /name a project/.test(c.said), c.said);
    // the message is read as git will keep it
    cg('reset', '-q', '--hard'); put(W, '4\n');
    c = commit('#12 a fix\n\nFigma-facts: none — a rename only\n', '-a');
    ok('…a subject starting with # and given by hand is kept, so its trailer is read', c.made, c.said);
    const typed = (text, ...a) => { const ed = join(tmp, 'ed.sh'); writeFileSync(ed, `#!/bin/sh\n{ printf '%s\\n' '${text}'; cat "$1"; } > "$1.n" && mv "$1.n" "$1"\n`, { mode: 0o755 });
      const before = cg('rev-parse', 'HEAD'), e = spawnSync('git', ['-C', cm, 'commit', ...a], { encoding: 'utf8', env: { ...env, GIT_EDITOR: `sh '${ed}'` } }); return { made: cg('rev-parse', 'HEAD') !== before, said: e.stderr + e.stdout }; };
    put(W, 'acmeweb\n');
    c = typed('a fix\n\nFigma-facts: none — a rename only', '-a', '-v');
    ok('…typed in an editor over the diff commit -v shows, its comments and diff are not the message', c.made, c.said);
    put(W, '4b\n'); c = typed('a fix', '-a');
    ok('…and one typed without its trailer is refused', !c.made && /Figma-facts/.test(c.said), c.said);
    c = commit('fixup! a fix\n', '-a');
    ok('…a fixup is judged once folded', c.made, c.said);
    put(W, '4\n'); put(P, '4c\n'); unasked('made without'); cg('checkout', '-q', 'HEAD~1', '--', W);
    c = commit('a move back\n', '--amend');
    ok('…an amend that takes the file out again is judged by what is left', c.made, c.said);
    // in a linked worktree git points every git at the toolkit: a project's own remote is still its own
    const linked = join(tmp, 'linked'); cg('worktree', 'add', '-q', linked, '-b', 'linked');
    writeFileSync(join(linked, P), 'x\n'); cg('remote', 'add', 'origin', 'https://github.com/toolmaker/sparekit.git');
    c = spawnSync('git', ['-C', linked, 'commit', '-q', '-a', '-F', '-'], { encoding: 'utf8', input: 'a sparekit fix\n', env });
    ok('…in a linked worktree a project is never named by the toolkit\'s own remote', c.status === 0, c.stderr + c.stdout);
    cg('remote', 'remove', 'origin'); cg('worktree', 'remove', '--force', linked);
    // a commit made before is replayed as it is: the land judges it
    cg('reset', '-q', '--hard'); cg('checkout', '-q', '-b', 'side'); put(W, '5\n'); unasked('made before');
    const side = cg('rev-parse', 'HEAD');
    cg('checkout', '-q', 'main'); put(P, '5\n'); cg('commit', '-q', '-a', '-m', 'main moves');
    cg('cherry-pick', side); ok('…a cherry-pick is let through', cg('log', '-1', '--format=%s') === 'made before');
    cg('reset', '-q', '--hard', 'HEAD~1'); cg('merge', '-q', '--no-edit', 'side'); ok('…a merge is let through', cg('log', '-1', '--format=%P').includes(' '));
    cg('reset', '-q', '--hard', 'HEAD~1'); cg('rebase', '-q', 'side'); cg('checkout', '-q', 'side'); cg('rebase', '-q', '--force-rebase', 'main~1~1'); ok('…and a rebase', cg('log', '--format=%s').includes('made before'));
    // …with a conflict mended by hand too, where git asks the hook
    cg('checkout', '-q', '-f', 'main'); cg('checkout', '-q', '-b', 'theirs'); put(W, 'theirs\n'); unasked('theirs');
    cg('checkout', '-q', 'main'); put(W, 'ours\n'); unasked('ours');
    for (const [what, verb] of [['cherry-pick', ['cherry-pick', 'theirs']], ['merge', ['merge', 'theirs']], ['revert', ['revert', '--no-edit', 'theirs']], ['rebase', ['rebase', 'theirs']]]) {
      const start = cg('rev-parse', 'HEAD'), v = spawnSync('git', ['-C', cm, ...verb], { encoding: 'utf8', env });
      assert.ok(v.status !== 0 && /^(UU|DU|UD|AA)/m.test(cg('status', '--porcelain')), `${what} meets a conflict: ${v.stderr}${v.stdout}`);
      put(W, `mended ${what}\n`); cg('add', '-A');
      c = commit('made before\n'); ok(`…a ${what} whose conflict was mended is let through`, c.made, c.said);
      spawnSync('git', ['-C', cm, what, '--quit'], { env }); cg('checkout', '-q', '-f', 'main'); if (what !== 'rebase') cg('reset', '-q', '--hard', start);
    }
    { // a branch holds at most UNLANDED_MAX commits main lacks, a stack counted whole; what mends one it has goes on
      const { UNLANDED_MAX: MAX } = await import('../shared/worktree.mjs');
      cg('checkout', '-q', '-f', 'main'); cg('update-ref', 'refs/remotes/origin/main', 'main');
      const add = (n, m) => { put(`w/${n}`, `${n}\n`); cg('add', '.'); return commit(`${m || `piece ${n}`}\n`); };
      cg('checkout', '-q', '-b', 'first'); const half = MAX >> 1;
      let all = true; for (let i = 0; i < half; i++) all = add(`a${i}`).made && all;
      cg('checkout', '-q', '-b', 'second'); for (let i = half; i < MAX; i++) all = add(`a${i}`).made && all;
      ok('a branch at the limit was let through to it', all);
      c = add('over'); ok('…the next commit is refused, the branch it stands on counted, with the ways out', !c.made && c.said.includes(`would hold ${MAX + 1} commits main lacks, over ${MAX}`) && /bin\/land[\s\S]*--fixup/.test(c.said), c.said);
      c = commit('fixup! piece a0\n'); ok('…a fixup of a commit it has goes on', c.made, c.said);
      cg('rebase', '-q', '--autosquash', 'origin/main'); ok('…and folds in, the count unmoved', cg('rev-list', '--count', 'origin/main..HEAD') === String(MAX));
      { // what is asked is where the branch goes, not how the command was written: an amend adds none, whatever date it gives
        const full = cg('rev-parse', 'HEAD'), still = () => cg('rev-list', '--count', 'origin/main..HEAD') === String(MAX), back = () => cg('reset', '-q', '--hard', full);
        c = commit('piece reworded\n', '--amend'); ok('…an amend of its last commit is made, the count unmoved', c.made && still(), c.said);
        const by = (...a) => { const before = cg('rev-parse', 'HEAD'), r = spawnSync('git', ['-C', cm, ...a], { encoding: 'utf8', env: { ...env, GIT_EDITOR: 'true' } }); return { made: cg('rev-parse', 'HEAD') !== before, said: r.stderr }; };
        cg('config', 'alias.redo', 'commit --amend'); put('w/more', 'more\n'); cg('add', '.');
        for (const a of [['redo'], ['commit', '-q', '--amend', '--no-edit', '--reset-author'], ['commit', '-q', '--amend', '-m', 'piece dated', '--date=2020-01-01T00:00:00Z']]) { c = by(...a); ok(`…so is one by ${a.join(' ')}`, c.made && still(), c.said); }
        const adds = (name, ...a) => { const r = by(...a); ok(`…${name} is refused, the branch left where it was`, !r.made && r.said.includes(`would hold ${MAX + 1} commits`), r.said); };
        put('w/new', 'new\n'); cg('add', '.');
        adds('a new commit that takes the last one\'s message and date', 'commit', '-q', '-C', 'HEAD');
        adds('one that takes its date and says --amend in its message', 'commit', '-q', '-m', 'say --amend here', `--date=@${cg('log', '-1', '--format=%ad', '--date=raw')}`);
        back(); cg('checkout', '-q', '--detach'); put('w/new', 'new\n'); cg('add', '.'); ok('…on no branch it is made', by('commit', '-q', '-m', 'piece apart').made); const apart = cg('rev-parse', 'HEAD');
        const named = spawnSync('git', ['-C', cm, 'branch', 'pile', apart], { encoding: 'utf8', env }); ok('…and a branch is not made of it', named.status !== 0 && named.stderr.includes(`would hold ${MAX + 1}`), named.stderr);
        cg('update-ref', 'refs/remotes/origin/theirs-full', apart); const fetched = spawnSync('git', ['-C', cm, 'branch', 'fetched', 'refs/remotes/origin/theirs-full'], { encoding: 'utf8', env }); ok('…one made where a fetched branch stands is', fetched.status === 0, fetched.stderr);
        if (fetched.status === 0) cg('branch', '-D', 'fetched'); cg('update-ref', '-d', 'refs/remotes/origin/theirs-full');
        const loud = spawnSync('git', ['-C', cm, 'branch', 'pile', apart], { encoding: 'utf8', env: { ...env, MAX: '999' } }); ok('…and a MAX left in the shell moves no limit', loud.status !== 0 && loud.stderr.includes(`over ${MAX}`), loud.stderr);
        if (loud.status === 0) cg('branch', '-D', 'pile');
        cg('checkout', '-q', 'second'); back();
        for (const [name, ...a] of [['a fast-forward to it', 'merge', '-q', '--ff-only', apart], ['a reset forward to it', 'reset', '-q', '--hard', apart], ['a cherry-pick of it', 'cherry-pick', apart]]) { adds(name, ...a); spawnSync('git', ['-C', cm, 'cherry-pick', '--quit'], { env }); back(); }
        // (what a remote holds is taken up by a branch that stands here too, and nothing of this machine's with it)
        cg('update-ref', 'refs/remotes/origin/theirs-full', apart); c = by('merge', '-q', '--ff-only', 'origin/theirs-full'); ok('…a fast-forward to a fetched branch over the limit is made', c.made, c.said);
        put('w/past', 'past\n'); cg('add', '.'); c = by('commit', '-q', '-m', 'past it'); ok('…and a commit on top of it is refused', !c.made && c.said.includes(`would hold ${MAX + 2}`), c.said);
        back(); cg('update-ref', '-d', 'refs/remotes/origin/theirs-full');
        cg('branch', 'copy'); cg('branch', '-m', 'copy', 'renamed'); cg('branch', '-D', 'renamed'); ok('…a branch made where a full one stands, renamed and deleted, adds none', true);
        // one over the limit from before the hook: mended, copied and cut back, never grown
        cg('-c', 'core.hooksPath=/dev/null', 'merge', '-q', '--ff-only', apart); ok('…one over it already is amended', by('commit', '-q', '--amend', '-m', 'over, reworded').made);
        cg('branch', 'over'); cg('branch', '-D', 'over'); put('w/next', 'next\n'); cg('add', '.');
        const grown = by('commit', '-q', '-m', 'grown'); ok('…and not grown', !grown.made && grown.said.includes(`would hold ${MAX + 2}`), grown.said); back();
      }
      cg('checkout', '-q', '-b', 'third', 'origin/main'); c = add('b0'); ok('…a branch of its own from main is free', c.made, c.said);
      const joins = (...a) => spawnSync('git', ['-C', cm, 'merge', '-q', '--no-edit', ...a], { encoding: 'utf8', env });
      let m = joins('second'); ok('…a merge that brings a branch over the limit is refused', m.status !== 0 && m.stderr.includes(`would hold ${MAX + 1} commits`), m.stderr); cg('merge', '--abort');
      cg('checkout', '-q', '--detach'); m = joins('second'); ok('…on no branch, where bin/land joins them, it is not', m.status === 0, m.stderr);
      // main moves: joining it in adds nothing of the branch's own
      cg('checkout', '-q', '-B', 'moved', 'origin/main'); add('m0'); cg('update-ref', 'refs/remotes/origin/main', 'moved');
      cg('checkout', '-q', 'second'); m = joins('origin/main'); ok('…a full branch still takes main in', m.status === 0, m.stderr);
      c = commit('main joined in\n', '--amend'); ok('…and that merge is reworded', c.made, c.said); cg('reset', '-q', '--hard', 'HEAD@{1}');
      // its commits on main under new shas, as bin/land leaves them: they count for nothing
      cg('checkout', '-q', 'moved'); cg('cherry-pick', ...cg('rev-list', '--reverse', '--no-merges', 'moved..second').split('\n')); cg('update-ref', 'refs/remotes/origin/main', 'moved');
      cg('checkout', '-q', 'second'); c = add('after'); ok('…once they landed under new shas, the next commit is made', c.made, c.said);
      cg('reset', '-q', '--hard', 'HEAD~1'); cg('merge', '-q', '--no-edit', 'origin/main'); c = add('after'); ok('…and with main merged in after they landed', c.made, c.said);
      // a subject that is no UTF-8 is counted like any other
      cg('checkout', '-q', '-B', 'bytes', 'origin/main'); for (let i = 0; i < MAX; i++) { put(`w/z${i}`, 'z'); cg('add', '.'); const r = spawnSync('git', ['-C', cm, 'commit', '-q', '-F', '-'], { input: Buffer.from([0x7a, 0xff, 0x30 + i, 0x0a]), env }); assert.equal(r.status, 0, String(r.stderr)); }
      c = add('over2'); ok('…a subject that is no UTF-8 hides nothing', !c.made && c.said.includes(`would hold ${MAX + 1}`), c.said);
      cg('reset', '-q', '--hard', 'origin/main'); add('k'); commit('fixup! piece k\n'); cg('commit', '-q', '--allow-empty', '-m', 'fixup! piece k');
      const lands = (more) => spawnSync('sh', [join(ROOT, 'tools/toolkit-check/messages-check.sh'), 'origin/main..HEAD'], { cwd: cm, encoding: 'utf8', env: { ...env, ...more } });
      ok('a fixup not folded does not land', lands({}).status === 1 && /to be folded before they land[\s\S]*fixup! piece k/.test(lands({}).stdout), lands({}).stdout);
      ok('…and is kept on a branch', lands({ CHECK_SAVING: '1' }).status === 0, lands({ CHECK_SAVING: '1' }).stdout);
      // the paused old tool: its code changes only for a reason the commit gives
      const old = (file, msg) => { cg('reset', '-q', '--hard', 'origin/main'); put(file, '// x\n'); cg('add', '.'); cg('-c', 'core.hooksPath=/dev/null', 'commit', '-q', '-m', `${msg}\n\nKnowledge: none — a stand-in\nFigma-facts: none — a stand-in\nBrowser-facts: none — a stand-in`.replace(/\n\n(Old-tool: .*)\n\n/, '\n\n$1\n')); return lands({}).stdout; };
      const C = 'tools/component-contract/', said = /change the paused old tool and give no reason[^\n]*\n  [0-9a-f]+ one$/m;
      ok('a change to the paused old tool with no reason does not land, nor one with a word for it', said.test(old(`${C}x.mjs`, 'one')) && said.test(old(`${C}x.cjs`, 'one')) && said.test(old(`${C}x.mjs`, 'one\n\nOld-tool: upkeep')), lands({}).stdout);
      ok('…one that says why does, and so do its words and its neighbours', !/paused old tool/.test(old(`${C}x.mjs`, 'one\n\nOld-tool: a landing went\tred')) && !/paused old tool/.test(old(`${C}x.md`, 'one')) && !/paused old tool/.test(old('tools/shared/x.mjs', 'one')), lands({}).stdout);
      cg('update-ref', '-d', 'refs/remotes/origin/main'); cg('checkout', '-q', '-f', 'main');
    }
    { // a repo with no commit yet has nothing to be read against, and a tree with no scan nothing to ask
      const first = join(tmp, 'first'); mkdirSync(join(first, 'tools/toolkit-check'), { recursive: true });
      writeFileSync(join(first, 'tools/toolkit-check/messages-check.sh'), '#!/bin/sh\nexit 1\n');
      const sh = (line) => spawnSync('sh', ['-c', line], { cwd: first, encoding: 'utf8', env });
      const f = sh(`git init -q && git config user.email t@example.com && git config user.name t && git config core.hooksPath '${join(ROOT, '.githooks')}' && git add . && git commit -q -m first`);
      ok('…a first commit is made', f.status === 0 && !f.stderr, f.stderr + f.stdout);
      const g = sh('git rm -q -r tools && echo 1 > a && git add a && git commit -q -m none');
      ok('…and one in a tree that holds no scan', g.status === 0 && !g.stderr, g.stderr);
    }
    // a tree with no scan of its own, or one that cannot run, never stops a commit: the land still reads it
    put('tools/toolkit-check/messages-check.sh', '#!/bin/sh\necho broken >&2\nexit 2\n'); put(W, '6\n');
    c = commit('a change\n', '-a');
    ok('…a scan that cannot run is said and the commit made', c.made && /commit-msg: broken/.test(c.said), c.said);
  }
  { // trailers-unread.mjs compares by key and value: the forms git reads pass, a body line starting with a key is refused
    const tr = join(tmp, 'tr'); mkdirSync(tr);
    const tg = (...a) => execFileSync('git', ['-C', tr, ...a], { encoding: 'utf8' }).trim();
    tg('init', '-q'); tg('config', 'user.email', 't@example.com'); tg('config', 'user.name', 't'); tg('commit', '-q', '--allow-empty', '-m', 'base');
    const at = tg('rev-parse', 'HEAD');
    const scan = (range) => spawnSync(process.execPath, [join(ROOT, 'tools/toolkit-check/trailers-unread.mjs'), range], { cwd: tr, encoding: 'utf8' });
    for (const [what, m] of [['no space after the colon', 'a\n\nbody\n\nToolkit:x'], ['a doubled space', 'b\n\nbody\n\nToolkit:  x  y'], ['a folded Co-Authored-By', 'c\n\nbody\n\nCo-Authored-By: A\n  <a@b.c>'], ['an empty value', 'g\n\nbody\n\nKnowledge:\nToolkit: x']]) {
      tg('commit', '-q', '--allow-empty', '-m', m);
      const x = scan(`${at}..HEAD`);
      ok(`trailers-unread: a trailer git reads with ${what} passes`, x.status === 0 && x.stdout === '', x.stdout + x.stderr);
    }
    tg('commit', '-q', '--allow-empty', '-m', 'd\n\na paragraph that wraps and\nReport: then goes on\n\nToolkit: none');
    const wrapped = tg('rev-parse', '--short', 'HEAD'), x = scan(`${at}..HEAD`);
    ok('trailers-unread: a wrapped body line starting with a key is refused, with the body line\'s advice', x.status === 0 && x.stdout.trim() === `${wrapped} Report: a body line starting with "Report:" — reword it, or move it into the trailer block`, x.stdout + x.stderr);
    tg('commit', '-q', '--allow-empty', '-m', 'h\n\nToolkit: x\n\nmore body\n\nToolkit: x');
    const twice = tg('rev-parse', '--short', 'HEAD'), y = scan('HEAD~1..HEAD');
    ok('trailers-unread: a body line repeating a trailer git reads is still refused, read by its place', y.status === 0 && y.stdout.trim() === `${twice} Toolkit: a body line starting with "Toolkit:" — reword it, or move it into the trailer block`, y.stdout + y.stderr);
    tg('commit', '-q', '--allow-empty', '-m', 'i\n\n- a change\ntoolkit: x');
    const lower = tg('rev-parse', '--short', 'HEAD'), z = scan('HEAD~1..HEAD');
    ok('trailers-unread: a key in lower case is a key: glued, it is refused', z.status === 0 && z.stdout.trim().startsWith(`${lower} toolkit: a trailer git does not read`), z.stdout + z.stderr);
    const bad = scan('nosuch..HEAD');
    ok('trailers-unread: a range it cannot read exits 2, saying why', bad.status === 2 && /could not be listed/.test(bad.stderr), bad.stdout + bad.stderr);
  }
  // the scan itself, as bin/check, the hook and bin/land run it: the files' own matcher
  const scanned = (...range) => spawnSync('sh', [join(ROOT, 'tools/toolkit-check/messages-named.sh'), ...range], { cwd: repo, encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: join(tmp, 'projects') } });
  r = scanned(`${base}..${clean}`);
  ok('messages-named.sh: a range whose message carries a registered label is refused, its commit printed', r.status === 0 && r.stdout.trim() === `${named.slice(0, 7)} parity: fix`, r.stdout + r.stderr);
  r = scanned(`${named}..${clean}`);
  ok('…a range with none prints nothing', r.status === 0 && r.stdout === '', r.stdout + r.stderr);
  r = scanned('nosuchref..HEAD');
  ok('…and a range it cannot list is a failure, never a clean range', r.status === 1 && /could not be listed/.test(r.stderr), r.stdout + r.stderr);
  {
    // a message is read with the files' matcher: every form of a label is refused, a hyphenated prefix or suffix too
    const at = git('rev-parse', 'HEAD'), forms = ['acme_web', 'AcmeWeb', 'acme web', 'acme-web-ds', 'my-acme-web', 'useAcmeWebTheme'], hits = [];
    for (const f of forms) {
      git('commit', '-q', '--allow-empty', '-m', `docs: a fix\n\nSeen in ${f}.`);
      hits.push(scanned(`${at}..HEAD`).stdout.trim() !== '');
      git('reset', '-q', '--hard', at);
    }
    ok(`messages-named.sh refuses every form of a label, as the files' scan does: ${forms.join(', ')}`, hits.every(Boolean), JSON.stringify(hits));
    // a private label under a registered root not marked public is refused; marked public, it is the root's to name
    const reg = join(tmp, 'reg'), other = join(reg, 'zeta-lab', 'figma-design-system'), rf = join(tmp, 'roots-file');
    mkdirSync(other, { recursive: true }); writeFileSync(join(other, 'design-system-context.md'), '# x\n'); writeFileSync(rf, `${reg}\n`);
    git('commit', '-q', '--allow-empty', '-m', 'docs: a fix\n\nFigma-shape: zeta-lab/chip: a reason');
    const onReg = (env) => spawnSync('sh', [join(ROOT, 'tools/toolkit-check/messages-named.sh'), `${at}..HEAD`], { cwd: repo, encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: join(tmp, 'projects'), TOOLKIT_ROUND_TRIP_ROOTS: rf, ...env } });
    const priv = onReg().stdout.trim() !== '';
    writeFileSync(join(reg, '.round-trip-public'), '');
    const pub = onReg().stdout.trim() === '';
    git('reset', '-q', '--hard', at);
    ok('…a label under a registered root not marked public is refused in a message; marked public, that root\'s labels are its own to name', priv && pub, JSON.stringify({ priv, pub }));
    // the default projects root's labels stay refused with TOOLKIT_PROJECTS_ROOT on a public root (here a sandbox made to
    // look like a real one: the temp folder moved away from it); its labels read at run time, never written here
    const probe = `const p = require(${JSON.stringify(join(ROOT, 'tools/snapshot/projects.cjs'))}); console.log(JSON.stringify({ roots: p.privateRoots(), def: p.defaultRoot(), labels: p.homes(p.defaultRoot()).map((h) => h.name) }));`;
    const asReal = { ...process.env, TOOLKIT_PROJECTS_ROOT: reg, TOOLKIT_ROUND_TRIP_ROOTS: rf, TMPDIR: join(tmp, 'elsewhere') };
    mkdirSync(join(tmp, 'elsewhere'), { recursive: true });
    const seen = JSON.parse(spawnSync(process.execPath, ['-e', probe], { encoding: 'utf8', env: asReal }).stdout);
    const regex = spawnSync('sh', [join(ROOT, 'tools/toolkit-check/project-names.sh')], { encoding: 'utf8', env: asReal }).stdout.trim();
    ok('…and with TOOLKIT_PROJECTS_ROOT on a public root, the default projects root stays private: its labels refused', seen.roots.includes(seen.def) && !seen.roots.includes(reg) && (seen.labels.length === 0 || new RegExp(regex, 'i').test(seen.labels[0])), JSON.stringify({ roots: seen.roots, n: seen.labels.length }));
  }
  {
    // bin/check's prelude reads the messages before its cache: a trailer-only commit naming a project is refused even
    // where the tree's green is cached (the stand-in cache answers green for any tree, as a cached run does)
    const ck = join(tmp, 'ck');
    mkdirSync(join(ck, 'bin'), { recursive: true }); mkdirSync(join(ck, 'tools', 'shared'), { recursive: true });
    writeFileSync(join(ck, 'bin', 'check'), readFileSync(join(ROOT, 'bin', 'check'), 'utf8'), { mode: 0o755 });
    symlinkSync(join(ROOT, 'tools', 'toolkit-check'), join(ck, 'tools', 'toolkit-check'));
    symlinkSync(join(ROOT, 'tools', 'snapshot'), join(ck, 'tools', 'snapshot'));
    writeFileSync(join(ck, 'tools', 'shared', 'check-cache.mjs'), "console.log('this clean tree was checked before; that run\\'s result follows'); console.log('green (quick)');\n");
    const cg = (...a) => execFileSync('git', ['-C', ck, ...a], { encoding: 'utf8' }).trim();
    cg('init', '-q'); cg('config', 'user.email', 't@example.com'); cg('config', 'user.name', 't');
    writeFileSync(join(ck, '.gitignore'), 'bin/\ntools/\n'); cg('add', '.gitignore'); cg('commit', '-q', '-m', 'first');
    const run = (env = {}) => spawnSync(join(ck, 'bin', 'check'), ['--quick'], { cwd: ck, encoding: 'utf8', env: { ...process.env, TOOLKIT_LOCK_HELD: '', TOOLKIT_PROJECTS_ROOT: join(tmp, 'projects'), ...env } });
    r = run();
    ok('bin/check: with projects and no origin/main, it says so and fails, never skipping the messages', r.status === 1 && /origin\/main does not resolve/.test(r.stdout), r.stdout + r.stderr);
    cg('update-ref', 'refs/remotes/origin/main', 'HEAD');
    cg('commit', '-q', '--allow-empty', '-m', 'a clean one');
    r = run();
    ok('…a clean range reaches the cached green', r.status === 0 && /green \(quick\)/.test(r.stdout), r.stdout + r.stderr);
    // (a trailer block glued to the body, which git reads as body: refused, its commit and key named; one set apart passes)
    cg('commit', '-q', '--allow-empty', '-m', 'glued\n\n- a change\nToolkit: tools/x.mjs');
    const glued = cg('rev-parse', '--short', 'HEAD');
    r = run();
    ok('bin/check: a trailer git does not read (no blank line before it) is refused, its commit and key named', r.status === 1 && r.stdout.includes(`${glued} Toolkit`), r.stdout + r.stderr);
    cg('commit', '-q', '--amend', '--allow-empty', '-m', 'set apart\n\n- a change\n\nToolkit: tools/x.mjs');
    r = run();
    ok('…the same trailer set apart by a blank line reaches the cached green', r.status === 0 && /green \(quick\)/.test(r.stdout), r.stdout + r.stderr);
    cg('commit', '-q', '--allow-empty', '-m', 'trailers\n\nFigma-shape: acme-web/chip: a reason');
    r = run();
    ok('…a trailer-only commit naming a project is refused before the cached green is reached', r.status === 1 && /name a project/.test(r.stdout) && !/green/.test(r.stdout), r.stdout + r.stderr);
    mkdirSync(join(tmp, 'empty'), { recursive: true });
    r = run({ TOOLKIT_PROJECTS_ROOT: join(tmp, 'empty') });
    ok('…and a machine with no projects (CI) has nothing to read', r.status === 0, r.stdout + r.stderr);
    // bin/land reads them too, before its check and push
    const { messagesIn } = await import(join(ROOT, 'tools/shared/land.mjs'));
    const was = process.env.TOOLKIT_PROJECTS_ROOT; process.env.TOOLKIT_PROJECTS_ROOT = join(tmp, 'projects');
    const said = messagesIn(ck, 'origin/main..HEAD'), none = messagesIn(ck, 'origin/main..HEAD~1'), broken = messagesIn(ck, 'nosuch..HEAD');
    if (was === undefined) delete process.env.TOOLKIT_PROJECTS_ROOT; else process.env.TOOLKIT_PROJECTS_ROOT = was;
    ok('bin/land (messagesIn): the commit naming a project refuses the land, a clean range passes, a range it cannot read refuses', /name a project/.test(said || '') && (said.match(/reword them/g) || []).length === 1 && none === null && /could not be read/.test(broken || ''), JSON.stringify([said, none, broken]));
  }
  r = push(clean, 'f'.repeat(40));
  ok('a remote commit this clone never fetched reads every commit no remote has, never none', r.status === 1 && r.stdout.includes(named.slice(0, 7) + ' parity: fix'), r.stdout + r.stderr);
  r = push(zero, named);
  ok('a deleted branch sends nothing to read', r.status === 0, r.stdout + r.stderr);
  r = push(named, zero);
  ok('a new branch is read back to what no remote has', r.status === 1 && r.stdout.includes(named.slice(0, 7) + ' parity: fix'), r.stdout + r.stderr);
  // a remote that already has the naming commit: a new branch from it reads only what comes after
  execFileSync('git', ['init', '-q', '--bare', join(tmp, 'remote.git')]);
  git('remote', 'add', 'origin', join(tmp, 'remote.git'));
  git('push', '-q', 'origin', `${named}:refs/heads/old`);
  git('fetch', '-q', 'origin');
  r = push(clean, zero);
  ok('a new branch is not refused for what a remote already has', r.status === 0, r.stdout + r.stderr);
  mkdirSync(join(tmp, 'empty'), { recursive: true });
  r = push(named, base, { TOOLKIT_PROJECTS_ROOT: join(tmp, 'empty') });
  ok('a projects root with no projects (CI\'s) has no names to refuse', r.status === 0, r.stdout + r.stderr);
  r = push(clean, named, { TOOLKIT_PROJECTS_ROOT: join(tmp, 'none') });
  ok('a projects root that is not there refuses the push, never reads as no projects, the reason in its refusal line', r.status === 1 && /^pre-push: push refused, the commits being pushed could not be read: .*project names/m.test(r.stdout), r.stdout + r.stderr);
  // the script itself, as bin/check reads it
  const names = (dir) => spawnSync('sh', [join(ROOT, 'tools/toolkit-check/project-names.sh')], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: dir } });
  r = names(join(tmp, 'none'));
  ok('project-names.sh exits 1 on a missing root, naming it', r.status === 1 && r.stderr.includes(join(tmp, 'none')) && r.stdout === '', r.stdout + r.stderr);
  r = names(join(tmp, 'empty'));
  ok('…and prints nothing, exiting 0, on an empty one', r.status === 0 && r.stdout.trim() === '', r.stdout + r.stderr);
  r = names(join(tmp, 'projects'));
  ok('…and the project\'s name, separator optional, where there is one', r.status === 0 && r.stdout.trim() === '(acmeweb)|\\b(acme[-_. ]web)\\b', r.stdout + r.stderr);
  // a long name inside an identifier, in any case; a three-letter one only as a word
  const two = join(tmp, 'two');
  for (const [dir, name] of [['acme-web', 'Acme web'], ['kit', 'Kit']]) {
    mkdirSync(join(two, dir, 'figma-design-system'), { recursive: true });
    writeFileSync(join(two, dir, 'figma-design-system', 'design-system-context.md'), `# x\n\n\`\`\`json project\n{ "name": "${name}" }\n\`\`\`\n`);
  }
  r = names(two);
  const re = new RegExp(r.stdout.trim().replace(/\\b/g, '\\b'), 'i');
  ok('…a name of five letters or more matches inside an identifier, a shorter one only as a word', r.status === 0 && r.stdout.trim() === '(acmeweb)|\\b(acme[-_. ]web|kit)\\b'
    && ['useAcmeWebTheme', 'acmeweb_tokens.json', 'myacmeweb', 'the Acme web page', 'acme-web', 'the kit', 'KIT-2'].every((t) => re.test(t))
    && !['toolkit', 'kitchen', 'a kitbash', 'it reads acme web-ish'.replace('acme web', 'xacme web')].some((t) => re.test(t)), r.stdout + r.stderr);
  git('commit', '-q', '--allow-empty', '-m', 'parity: a fix\n\nThe theme hook useAcmeWebTheme drifted.');
  const inside = git('rev-parse', 'HEAD');
  r = push(inside, clean);
  ok('the push refuses a message naming a project inside an identifier', r.status === 1 && r.stdout.includes(inside.slice(0, 7)), r.stdout + r.stderr);
  git('commit', '-q', '--allow-empty', '-m', 'toolkit: a kitbash of the toolkit');
  const short = git('rev-parse', 'HEAD');
  r = push(short, inside, { TOOLKIT_PROJECTS_ROOT: two });
  ok('…and passes a three-letter label inside other words', r.status === 0, r.stdout + r.stderr);
  // personal-info.mjs, as bin/check's step runs it: a repo whose maintainer and remote are stand-ins
  const pi = join(tmp, 'pi');
  mkdirSync(join(pi, 'notes'), { recursive: true });
  const pgit = (...a) => execFileSync('git', ['-C', pi, ...a], { encoding: 'utf8' }).trim();
  pgit('init', '-q'); pgit('config', 'user.email', 'ada@example.com'); pgit('config', 'user.name', 'Ada Lovelace'); pgit('remote', 'add', 'origin', 'https://github.com/ada-love/kit.git');
  const scan = (body, file = 'notes/a b.md') => {
    writeFileSync(join(pi, file), body + '\n'); pgit('add', '-A');
    const res = spawnSync('node', [join(ROOT, 'tools/toolkit-check/personal-info.mjs')], { cwd: pi, encoding: 'utf8' });
    rmSync(join(pi, file)); pgit('add', '-A');
    return res;
  };
  // built at run time, so the scan of this repo does not find its own fixtures
  const AT = '@';
  r = scan(`Write to jo.smith${AT}acme.io for access.`);
  ok('an email address is refused, in a file whose name has a space', r.status === 1 && r.stdout.includes('notes/a b.md:1: an email address (jo.smith' + AT + 'acme.io)'), r.stdout + r.stderr);
  r = scan(`Co-Authored-By: Claude <noreply${AT}anthropic.com>; reach jo${AT}example.com or a${AT}b.example.org; icon${AT}2x.png; git${AT}github.com:a/b.git`);
  ok('…but not the commit trailer\'s noreply, an example.com/.org/.net placeholder, an @2x asset or a git@ remote', r.status === 0, r.stdout + r.stderr);
  const U = '/' + 'Users/';
  r = scan(`The snapshot sat in ${U}jsmith/Projects/x and ${U.toLowerCase()}kim/x.`);
  ok('a /Users/<name>/ home path is refused, in either case', r.status === 1 && /a home path \(\/Users\/jsmith\/\)/.test(r.stdout) && /\/users\/kim\//.test(r.stdout), r.stdout + r.stderr);
  r = scan(`Fixtures: ${U}u/p, ${U}me/notes.md, ${U}first.last/Projects; https://medium.com/users/ben/x`);
  ok('…but not a fixture\'s placeholder home or a URL path that happens to say /users/', r.status === 0, r.stdout + r.stderr);
  r = scan('Ruled by Lovelace on 3 October.');
  ok('the maintainer\'s name, read from git config, is refused by any word of it', r.status === 1 && /maintainer's name \(Lovelace\)/.test(r.stdout), r.stdout + r.stderr);
  r = scan('Asked by ádá, accents and case aside.');
  ok('…accents and case ignored', r.status === 1, r.stdout + r.stderr);
  r = scan('© 2026 Ada Lovelace. See https://github.com/ada-love/kit/blob/main/README.md');
  ok('…but not in the author\'s notice or the repo\'s own address', r.status === 0, r.stdout + r.stderr);
  r = scan(`© 2026 Ada Lovelace, ada${AT}acme.io`);
  ok('…though an email on the notice\'s line is still refused', r.status === 1 && /an email address/.test(r.stdout) && !/maintainer/.test(r.stdout), r.stdout + r.stderr);
  r = scan('Copyright Ada Lovelace', 'LICENSE');
  ok('…nor in LICENSE', r.status === 0, r.stdout + r.stderr);
  pgit('config', 'user.email', 'check@localhost'); pgit('config', 'user.name', 'check');
  r = scan('Run the check.');
  ok('…nor a machine\'s placeholder name (CI\'s "check", its address @localhost)', r.status === 0, r.stdout + r.stderr);
  pgit('config', 'user.name', '');
  r = scan('Ruled by Lovelace.');
  ok('with no user.name the name is not looked for, and a notice says so', r.status === 0 && /no git user\.name/.test(r.stderr), r.stdout + r.stderr);
} finally { rmSync(tmp, { recursive: true, force: true }); }
console.log(`${n}/${n} passed`);
