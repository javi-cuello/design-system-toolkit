#!/usr/bin/env node
// tools/project-check/pre-push.mjs over a throwaway repo: it checks only the commit
// checked out with nothing beside it, and caches only what it checked.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HOOK = path.join(path.dirname(fileURLToPath(import.meta.url)), 'pre-push.mjs');
let n = 0;
const ok = (name, cond, got) => { n++; assert.ok(cond, got === undefined ? name : `${name}\n  got: ${JSON.stringify(got).slice(0, 2000)}`); console.log('ok', name); };
const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'prepush-'));
const g = (...a) => execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const write = (f, s) => { fs.mkdirSync(path.dirname(path.join(repo, f)), { recursive: true }); fs.writeFileSync(path.join(repo, f), s); };
const commit = (msg) => { g('add', '-A'); g('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '-m', msg); return g('rev-parse', 'HEAD'); };
g('init', '-q');
write('snapshot.config.json', JSON.stringify({ check: { exempt: ['content/', 'año/'] } }));
write('bin/check', '#!/bin/sh\necho checked >> "$(dirname "$0")/../.git/ran"\nexit 0\n'); fs.chmodSync(path.join(repo, 'bin/check'), 0o755);
write('content/first.txt', 'x'); // (git names an untracked folder alone, and each file in a folder it tracks)
const base = commit('start');
write('site/a.php', 'a'); const a = commit('a');
const push = (sha) => spawnSync('node', [HOOK, repo], { input: `refs/heads/main ${sha} refs/heads/main ${base}\n`, encoding: 'utf8' });
const ran = () => (fs.existsSync(path.join(repo, '.git/ran')) ? fs.readFileSync(path.join(repo, '.git/ran'), 'utf8').split('\n').filter(Boolean).length : 0);

g('checkout', '-q', base);
let r = push(a);
ok('a push of a commit that is not HEAD is refused, unchecked and uncached', r.status === 1 && /HEAD is/.test(r.stdout) && ran() === 0 && !fs.existsSync(path.join(repo, '.git/last-check-green')));
g('checkout', '-q', a);
write('site/b.php', 'loose');
r = push(a);
ok('a push over an untracked or changed file is refused', r.status === 1 && /untracked/.test(r.stdout) && ran() === 0);
fs.rmSync(path.join(repo, 'site/b.php'));
write('content/el año nuevo.txt', 'content is not code'); g('mv', 'content/first.txt', 'content/moved.txt');
r = push(a);
ok('content whose name has a space or a letter outside ASCII is content still, never a loose file, and so is content renamed', r.status === 0 && ran() === 1, r.stdout);
g('mv', 'content/moved.txt', 'content/first.txt'); fs.rmSync(path.join(repo, '.git/last-check-green')); fs.rmSync(path.join(repo, '.git/ran'));
write('content/post.txt', 'content is not code');
r = push(a);
ok('HEAD with nothing beside it but content is checked and cached', r.status === 0 && ran() === 1 && fs.existsSync(path.join(repo, '.git/last-check-green')));
r = push(a);
ok('the same tree again is not re-checked', r.status === 0 && ran() === 1 && /already passed/.test(r.stdout));
write('año/b.txt', 'b'); const b = commit('b: an exempt folder with a letter outside ASCII');
r = spawnSync('node', [HOOK, repo], { input: `refs/heads/main ${b} refs/heads/main ${a}\n`, encoding: 'utf8' });
ok('a push of an exempt folder alone, a letter outside ASCII in its name, has nothing to check', r.status === 0 && !/already passed/.test(r.stdout) && ran() === 1, r.stdout);
r = push(b);
ok('…and the code beside it is still the code that passed', r.status === 0 && ran() === 1 && /already passed/.test(r.stdout), r.stdout);
write('site/c.php', 'c'); const c = commit('c');
g('-c', 'user.name=t', '-c', 'user.email=t@t', 'tag', '-a', 'v1', '-m', 'release');
r = spawnSync('node', [HOOK, repo], { input: `refs/tags/v1 ${g('rev-parse', 'v1')} refs/tags/v1 ${'0'.repeat(40)}\n`, encoding: 'utf8' });
ok('an annotated tag on HEAD is checked as the commit it points at', r.status === 0 && ran() === 2 && c === g('rev-parse', 'HEAD'));
// PS6: no branch is storage any more: with the check red, a push to wip/* is checked and refused like main's
write('bin/check', '#!/bin/sh\necho checked >> "$(dirname "$0")/../.git/ran"\nexit 1\n'); write('site/d.php', 'd'); const d = commit('d, check red');
const before = ran();
r = spawnSync('node', [HOOK, repo], { input: `refs/heads/main ${d} refs/heads/wip/laptop ${'0'.repeat(40)}\n`, encoding: 'utf8' });
ok('a push to wip/* is checked like any branch, and refused while the check is red', r.status === 1 && ran() === before + 1 && !/wip branch/.test(r.stdout));
r = spawnSync('node', [HOOK, repo], { input: `refs/heads/main ${d} refs/heads/main ${c}\n`, encoding: 'utf8' });
ok('the same commit pushed to main is checked and refused', r.status === 1 && ran() === before + 2);
// a shortcut a message admits is saved on a branch and refused on the default one, though the branch's check left the code green
write('bin/check', '#!/bin/sh\necho "saving=$CHECK_SAVING" >> "$(dirname "$0")/../.git/ran"\nexit 0\n'); write('site/e.php', 'e');
process.env.GIT_AUTHOR_DATE = '2026-12-26T10:00:00Z'; // (after the day the kind is refused from)
const left = commit('e: the rows\n\nUnfinished: the cells are not written.');
delete process.env.GIT_AUTHOR_DATE;
const send = (ref, from) => spawnSync('node', [HOOK, repo], { input: `refs/heads/main ${left} refs/heads/${ref} ${from}\n`, encoding: 'utf8', env: { ...process.env, CHECK_SAVING: '' } });
r = send('work', d);
ok('a push to a branch saves a commit whose message admits a shortcut', r.status === 0 && /saving=1\n$/.test(fs.readFileSync(path.join(repo, '.git/ran'), 'utf8')), r.stdout + r.stderr);
r = send('main', d);
ok('the default branch refuses it, the same code checked green before', r.status === 1 && /shortcut: [0-9a-f]{8} message line 3/.test(r.stdout) && /bin\/report open/.test(r.stdout), r.stdout + r.stderr);
fs.rmSync(repo, { recursive: true, force: true });


// PS5: a green push of the default branch is tagged project-green/<UTC time>, locally and on origin, once origin's default
// branch has it: the reference-transaction hook (tag-green.mjs) does it when the push moves refs/remotes/origin/<default>,
// never on a dry run, a refused push or a push to another remote (real pushes through both shims, as a project's run)
{
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'prepush-green-'))), p = path.join(tmp, 'p'), origin = path.join(tmp, 'origin.git'), other = path.join(tmp, 'other.git');
  const { RT_FILTER } = createRequire(import.meta.url)('../shared/green-tags.cjs');
  const TAG_HOOK = path.join(path.dirname(HOOK), 'tag-green.mjs');
  const pg = (...a) => execFileSync('git', ['-C', p, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const put = (f, s, mode) => { fs.mkdirSync(path.dirname(path.join(p, f)), { recursive: true }); fs.writeFileSync(path.join(p, f), s); if (mode) fs.chmodSync(path.join(p, f), mode); };
  const pushOf = (...a) => spawnSync('git', ['-C', p, 'push', '-q', ...a], { encoding: 'utf8', env: { ...process.env, TOOLKIT_TAG_PUSH_TIMEOUT_MS: '1500' } });
  const tagsIn = (dir) => execFileSync('git', ['-C', dir, 'for-each-ref', '--format=%(refname:strip=2) %(*objectname)%(objectname)', 'refs/tags/'], { encoding: 'utf8' }).split('\n').filter(Boolean).map((l) => l.split(' '));
  const tags = () => tagsIn(origin);
  const said = (r) => `${r.stdout}${r.stderr}`;
  const commitAll = (m) => { pg('add', '-A'); pg('commit', '-qm', m); return pg('rev-parse', 'HEAD'); };
  for (const b of [origin, other]) execFileSync('git', ['init', '-q', '--bare', '-b', 'main', b]);
  // (origin refuses a push while `refuse` is there, and holds a tag push past the timeout while `slow` is: a pre-receive hook)
  fs.writeFileSync(path.join(origin, 'hooks', 'pre-receive'), `#!/bin/sh\nd="$(cd "$(dirname "$0")/.." && pwd)"\n[ -f "$d/refuse" ] && { echo refused >&2; exit 1; }\nif [ -f "$d/slow" ] && grep -q refs/tags/; then sleep 6; exit 1; fi\nexit 0\n`, { mode: 0o755 });
  execFileSync('git', ['init', '-q', '-b', 'main', p]);
  pg('remote', 'add', 'origin', origin); pg('remote', 'add', 'other', other); pg('config', 'core.hooksPath', '.githooks');
  put('snapshot.config.json', JSON.stringify({ check: { exempt: ['content/'] } }));
  put('bin/check', '#!/bin/sh\nexit 0\n', 0o755);
  put('.githooks/pre-push', `#!/bin/sh\nexec node ${JSON.stringify(HOOK)} "$(git rev-parse --show-toplevel)"\n`, 0o755);
  put('.githooks/reference-transaction', `#!/bin/sh\n${RT_FILTER}exec node ${JSON.stringify(TAG_HOOK)} "$(git rev-parse --show-toplevel)"\n`, 0o755);
  put('site/a.php', 'a');
  const a1 = commitAll('a');
  let pr = pushOf('--dry-run', 'origin', 'main');
  ok('a dry run of a green main push tags nothing, on origin or here', pr.status === 0 && tags().length === 0 && tagsIn(p).length === 0, { pr, tags: tags() });
  pr = pushOf('origin', 'main');
  const t1 = tags();
  ok('a green push of main leaves one project-green/<UTC time> tag on origin, on the commit pushed', pr.status === 0 && t1.length === 1 && /^project-green\/\d{8}T\d{6}Z$/.test(t1[0][0]) && t1[0][1] === a1, { pr, t1 });
  ok('…and the same tag here, so a freeze of this clone takes it without a fetch', JSON.stringify(tagsIn(p)) === JSON.stringify(t1), tagsIn(p));
  put('bin/check', '#!/bin/sh\nexit 1\n', 0o755); put('site/b.php', 'b'); commitAll('b, red');
  pr = pushOf('origin', 'main');
  ok('a red push is refused and tags nothing', pr.status !== 0 && tags().length === 1, { pr, tags: tags() });
  pr = pushOf('origin', 'HEAD:refs/heads/wip/laptop');
  ok('a red push to wip/* is refused as any branch\'s and tags nothing', pr.status !== 0 && tags().length === 1, { pr, tags: tags() });
  put('bin/check', '#!/bin/sh\nexit 0\n', 0o755); const c2 = commitAll('green again');
  pr = pushOf('origin', 'HEAD:refs/heads/feature');
  ok('a green push of another branch tags nothing: a copy is taken from the default branch alone', pr.status === 0 && tags().length === 1, { pr, tags: tags() });
  pr = pushOf('other', 'main');
  ok('a green main push to another remote tags nothing: origin\'s default branch does not have it', pr.status === 0 && tags().length === 1 && tagsIn(p).length === 1, { pr, tags: tagsIn(p) });
  fs.writeFileSync(path.join(origin, 'refuse'), '');
  pr = pushOf('origin', 'main');
  ok('a green main push origin refuses tags nothing, on origin or here', pr.status !== 0 && tags().length === 1 && tagsIn(p).length === 1, { pr, tags: tagsIn(p) });
  fs.rmSync(path.join(origin, 'refuse'));
  pr = pushOf('origin', 'main');
  ok('…pushed again and taken, it is tagged', pr.status === 0 && tags().length === 2 && tags().some((t) => t[1] === c2), { pr, tags: tags() });
  put('content/post.txt', 'content only'); const c3 = commitAll('content');
  pr = pushOf('origin', 'main');
  ok('a main push changing only exempt paths is tagged: nothing gated changed', pr.status === 0 && tags().length === 3 && tags().some((t) => t[1] === c3), { pr, tags: tags() });
  fs.writeFileSync(path.join(origin, 'slow'), ''); put('site/d.php', 'd'); const c4 = commitAll('d');
  const t0 = Date.now();
  pr = pushOf('origin', 'main');
  ok('a tag push past its time is stopped and said, the push itself standing, the tag kept here', pr.status === 0 && Date.now() - t0 < 5000 && /timed out/.test(said(pr)) && tagsIn(p).some((t) => t[1] === c4), { pr, ms: Date.now() - t0, tags: tagsIn(p) });
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.log(`${n}/${n} passed`);
