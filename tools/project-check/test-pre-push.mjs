#!/usr/bin/env node
// tools/project-check/pre-push.mjs over a throwaway repo: it checks only the commit
// checked out with nothing beside it, and caches only what it checked.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HOOK = path.join(path.dirname(fileURLToPath(import.meta.url)), 'pre-push.mjs');
let n = 0;
const ok = (name, cond, got) => { n++; assert.ok(cond, got === undefined ? name : `${name}\n  got: ${JSON.stringify(got).slice(0, 2000)}`); console.log('ok', name); };
const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'prepush-'));
const g = (...a) => execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const write = (f, s) => { fs.mkdirSync(path.dirname(path.join(repo, f)), { recursive: true }); fs.writeFileSync(path.join(repo, f), s); };
const commit = (msg) => { g('add', '-A'); g('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '-m', msg); return g('rev-parse', 'HEAD'); };
g('init', '-q');
write('snapshot.config.json', JSON.stringify({ check: { exempt: ['content/'] } }));
write('bin/check', '#!/bin/sh\necho checked >> "$(dirname "$0")/../.git/ran"\nexit 0\n'); fs.chmodSync(path.join(repo, 'bin/check'), 0o755);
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
write('content/post.txt', 'content is not code');
r = push(a);
ok('HEAD with nothing beside it but content is checked and cached', r.status === 0 && ran() === 1 && fs.existsSync(path.join(repo, '.git/last-check-green')));
r = push(a);
ok('the same tree again is not re-checked', r.status === 0 && ran() === 1 && /already passed/.test(r.stdout));
write('site/c.php', 'c'); const c = commit('c');
g('-c', 'user.name=t', '-c', 'user.email=t@t', 'tag', '-a', 'v1', '-m', 'release');
r = spawnSync('node', [HOOK, repo], { input: `refs/tags/v1 ${g('rev-parse', 'v1')} refs/tags/v1 ${'0'.repeat(40)}\n`, encoding: 'utf8' });
ok('an annotated tag on HEAD is checked as the commit it points at', r.status === 0 && ran() === 2 && c === g('rev-parse', 'HEAD'));
// report 08622fea: with the check red, work goes to a wip branch unchecked; main and other branches stay refused
write('bin/check', '#!/bin/sh\necho checked >> "$(dirname "$0")/../.git/ran"\nexit 1\n'); write('site/d.php', 'd'); const d = commit('d, check red');
const before = ran();
r = spawnSync('node', [HOOK, repo], { input: `refs/heads/main ${d} refs/heads/wip/laptop ${'0'.repeat(40)}\n`, encoding: 'utf8' });
ok('a push to wip/* passes unchecked while the check is red', r.status === 0 && ran() === before && /wip branch/.test(r.stdout));
r = spawnSync('node', [HOOK, repo], { input: `refs/heads/main ${d} refs/heads/main ${c}\n`, encoding: 'utf8' });
ok('the same commit pushed to main is checked and refused', r.status === 1 && ran() === before + 1);
r = spawnSync('node', [HOOK, repo], { input: `refs/heads/main ${d} refs/heads/feature-wip ${'0'.repeat(40)}\n`, encoding: 'utf8' });
ok('a branch merely containing "wip" is checked', r.status === 1 && ran() === before + 2);
fs.rmSync(repo, { recursive: true, force: true });

// PS5: a green push of the default branch tags its commit project-green/<UTC time> on origin, pushed with the push (real
// pushes through the hook, as a project's shim runs it); a red push, a wip/* push or another branch tags nothing
{
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'prepush-green-'))), p = path.join(tmp, 'p'), origin = path.join(tmp, 'origin.git');
  const pg = (...a) => execFileSync('git', ['-C', p, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const put = (f, s, mode) => { fs.mkdirSync(path.dirname(path.join(p, f)), { recursive: true }); fs.writeFileSync(path.join(p, f), s); if (mode) fs.chmodSync(path.join(p, f), mode); };
  const pushOf = (...a) => spawnSync('git', ['-C', p, 'push', '-q', 'origin', ...a], { encoding: 'utf8' });
  const tags = () => execFileSync('git', ['-C', origin, 'for-each-ref', '--format=%(refname:strip=2) %(*objectname)%(objectname)', 'refs/tags/'], { encoding: 'utf8' }).split('\n').filter(Boolean).map((l) => l.split(' '));
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', origin]);
  execFileSync('git', ['init', '-q', '-b', 'main', p]);
  pg('remote', 'add', 'origin', origin); pg('config', 'core.hooksPath', '.githooks');
  put('snapshot.config.json', JSON.stringify({ check: { exempt: ['content/'] } }));
  put('bin/check', '#!/bin/sh\nexit 0\n', 0o755);
  put('.githooks/pre-push', `#!/bin/sh\nexec node ${JSON.stringify(HOOK)} "$(git rev-parse --show-toplevel)"\n`, 0o755);
  put('site/a.php', 'a'); pg('add', '-A'); pg('commit', '-qm', 'a');
  const a1 = pg('rev-parse', 'HEAD');
  let pr = pushOf('main');
  const t1 = tags();
  ok('a green push of main leaves one project-green/<UTC time> tag on origin, on the commit pushed', pr.status === 0 && t1.length === 1 && /^project-green\/\d{8}T\d{6}Z$/.test(t1[0][0]) && t1[0][1] === a1, { pr, t1 });
  put('bin/check', '#!/bin/sh\nexit 1\n', 0o755); put('site/b.php', 'b'); pg('add', '-A'); pg('commit', '-qm', 'b, red');
  pr = pushOf('main');
  ok('a red push is refused and tags nothing', pr.status !== 0 && tags().length === 1, { pr, tags: tags() });
  pr = pushOf('HEAD:refs/heads/wip/laptop');
  ok('a wip/* push passes unchecked and tags nothing', pr.status === 0 && tags().length === 1, { pr, tags: tags() });
  put('bin/check', '#!/bin/sh\nexit 0\n', 0o755); pg('add', '-A'); pg('commit', '-qm', 'green again');
  pr = pushOf('HEAD:refs/heads/feature');
  ok('a green push of another branch tags nothing: a copy is taken from the default branch alone', pr.status === 0 && tags().length === 1, { pr, tags: tags() });
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.log(`${n}/${n} passed`);
