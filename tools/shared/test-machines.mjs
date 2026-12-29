#!/usr/bin/env node
// node tools/shared/test-machines.mjs — `bin/status --machines` over stand-in project repos, each a clone of a bare
// origin under a temporary projects root: origin's wip/* branches holding commits its main lacks are listed, by the
// project's alias (the root is private), a merged one is not, a tip this clone lacks is fetched without moving a ref,
// an origin that cannot be read is said; and no toolkit path pushes a wip branch or advises one.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const { maskWhy } = createRequire(import.meta.url)('./privacy.cjs');

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TOOLKIT = path.resolve(HERE, '../..');
const top = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-machines-')));
const root = path.join(top, 'projects');
const gitEnv = { ...process.env, GIT_AUTHOR_NAME: 'x', GIT_AUTHOR_EMAIL: 'x@x', GIT_COMMITTER_NAME: 'x', GIT_COMMITTER_EMAIL: 'x@x' };
const at = (d) => (...a) => execFileSync('git', ['-C', d, ...a], { encoding: 'utf8', env: gitEnv, stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const env = { ...process.env, TOOLKIT_PROJECTS_ROOT: root, TOOLKIT_STATE_DIR: path.join(top, 'state'), TOOLKIT_ALIAS_KEY_FILE: path.join(top, 'alias-key'), TOOLKIT_ROUND_TRIP_ROOTS: path.join(top, 'roots'), TOOLKIT_ORIGIN_TIMEOUT_MS: '20000' };
fs.mkdirSync(env.TOOLKIT_STATE_DIR, { recursive: true });
let n = 0;
const ok = (c, name, show) => { assert.ok(c, `${name}${show === undefined ? '' : `\n${JSON.stringify(show, null, 1)}`}`); n++; };
const machines = () => spawnSync('node', [path.join(HERE, 'status.mjs'), '--machines'], { encoding: 'utf8', env });

/* A project: a bare origin, a clone of it as the project's repo with its home folder, main pushed. */
function project(label) {
  const origin = path.join(top, `${label}.git`), repo = path.join(root, label);
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', origin]);
  execFileSync('git', ['clone', '-q', origin, repo], { stdio: 'ignore' });
  at(repo)('checkout', '-q', '-B', 'main');
  fs.mkdirSync(path.join(repo, 'figma-design-system'), { recursive: true });
  fs.writeFileSync(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# ${label}\n\n\`\`\`json snapshot-routing\n{ "repo": "${repo}", "files": { "library": { "key": "${label === 'lib-alpha' ? 'AaAaAaAaAa12' : 'BbBbBbBbBb12'}", "roles": ["components"] } } }\n\`\`\`\n`);
  at(repo)('add', '-A'); at(repo)('commit', '-q', '-m', 'one'); at(repo)('push', '-q', '-u', 'origin', 'main');
  return { origin, repo };
}

try {
  const a = project('lib-alpha'), b = project('lib-beta');
  let r = machines();
  ok(r.status === 0 && /none — no wip branch on 2 project origin\(s\) read/.test(r.stdout), 'no wip branch on either origin: exit 0, said as none, the origins read counted', r);

  // another machine's park: two commits on origin's wip/laptop that main lacks, pushed from a second clone, so this
  // clone has never seen them
  const other = path.join(top, 'other');
  execFileSync('git', ['clone', '-q', a.origin, other], { stdio: 'ignore' });
  const change = (d, f, m) => { fs.writeFileSync(path.join(d, f), m); at(d)('add', f); at(d)('commit', '-q', '-m', m); };
  change(other, 'two.txt', 'two'); change(other, 'three.txt', 'three');
  at(other)('push', '-q', 'origin', 'HEAD:refs/heads/wip/laptop');
  // one already merged: its commit is main's own
  at(b.repo)('push', '-q', 'origin', 'HEAD:refs/heads/wip/merged');
  const tracked = at(a.repo)('for-each-ref', 'refs/remotes/');
  r = machines();
  ok(r.status === 1, 'a wip branch holding commits origin\'s main lacks: exit 1', r);
  ok(/wip\/laptop: 2 commit\(s\) origin's main lacks/.test(r.stdout), 'the branch is named with the commits main lacks, its tip fetched from origin', r.stdout);
  ok(!/wip\/merged/.test(r.stdout), 'a wip branch whose commits main holds is not listed', r.stdout);
  ok(/1 wip branch\(es\)/.test(r.stdout), 'the closing line counts the branches', r.stdout);
  ok(!/lib-alpha|lib-beta/.test(r.stdout + r.stderr) && /p-[0-9a-f]{8} wip\/laptop/.test(r.stdout), 'a private project is named by its alias, never its label', r.stdout);
  ok(at(a.repo)('for-each-ref', 'refs/remotes/') === tracked && !fs.existsSync(path.join(a.repo, '.git', 'FETCH_HEAD')), 'reading origin moves no ref of the clone and writes no FETCH_HEAD');

  // squashed into main, the branch left on origin: main holds its changes, so it is not listed
  at(other)('fetch', '-q'); at(other)('checkout', '-q', '-B', 'main', 'origin/main'); at(other)('merge', '-q', '--squash', 'origin/wip/laptop');
  at(other)('commit', '-q', '-m', 'squashed'); at(other)('push', '-q', 'origin', 'main');
  r = machines();
  ok(r.status === 0 && /none/.test(r.stdout), 'a wip branch squashed into main is no longer listed: exit 0', r);

  // an origin that cannot be read is said, never a clean result
  at(b.repo)('remote', 'set-url', 'origin', path.join(top, 'gone.git'));
  r = machines();
  ok(r.status === 2 && /origin not read/.test(r.stdout) && /p-[0-9a-f]{8}/.test(r.stdout) && !/lib-beta/.test(r.stdout + r.stderr), 'an unreadable origin is said by alias, exit 2 when nothing else is found', r);
  // an https origin's error line carries its URL, so the project's label: never said (fails fast on a closed port)
  at(b.repo)('remote', 'set-url', 'origin', 'https://127.0.0.1:1/owner/lib-beta.git');
  r = machines();
  ok(r.status === 2 && /p-[0-9a-f]{8}: origin not read \(/.test(r.stdout) && !/lib-beta|127\.0\.0\.1|https?:/.test(r.stdout + r.stderr), 'an unreadable https origin is said without its URL, so without the label in it', r);
  ok(maskWhy("remote: Permission to owner/lib-beta.git denied to x.", '/p/lib-beta', 'git@host:owner/lib-beta.git') === 'remote: Permission to <origin> denied to x.'
    && maskWhy("fatal: unable to access 'https://h.example/o/lib-beta.git/': Could not resolve host: h.example", '/p/lib-beta', 'https://h.example/o/lib-beta.git') === "fatal: unable to access '<origin>': Could not resolve host: <origin>"
    && maskWhy("fatal: '/p/x/lib-beta.git' does not appear to be a git repository", '/p/lib-beta', '/p/x/lib-beta.git') === "fatal: '<origin>' does not appear to be a git repository"
    && !/lib-beta/.test(maskWhy('ERROR: Repository lib-beta not found', '/p/lib-beta', 'ssh://h/lib-beta')), 'every URL, scp address, path, .git name and the repo\'s own name in an error line is <origin>');
  // a repo with no origin is no origin read: counted apart
  at(b.repo)('remote', 'remove', 'origin');
  r = machines();
  ok(r.status === 0 && /none — no wip branch on 1 project origin\(s\) read, 1 with no origin/.test(r.stdout), 'a repo with no origin is counted apart, never as read', r);
  at(b.repo)('remote', 'add', 'origin', b.origin);

  // a public root names its projects by label
  fs.writeFileSync(path.join(root, '.round-trip-public'), '');
  fs.writeFileSync(env.TOOLKIT_ROUND_TRIP_ROOTS, `${root}\n`);
  at(other)('push', '-q', 'origin', 'HEAD~1:refs/heads/wip/mini');
  change(other, 'four.txt', 'four'); at(other)('push', '-q', 'origin', 'HEAD:refs/heads/wip/mini2');
  r = machines();
  ok(r.status === 1 && /^lib-alpha wip\/mini2: 1 commit\(s\)/m.test(r.stdout) && !/wip\/mini:/.test(r.stdout), 'a public root\'s project is named by its label; a branch at an older main commit is not listed', r.stdout);
} finally {
  fs.rmSync(top, { recursive: true, force: true });
}

{ // no toolkit path pushes a wip branch or advises one (PS6): every tracked text file, tests and history aside, read
  // for a wip branch's name being made (wip/<name>, wip/${…}) or a push naming one (refs/heads/wip/, HEAD:wip/x; `wip/*`, the pattern
  // the push hook's prose names, aside)
  const hits = [];
  const files = execFileSync('git', ['-C', TOOLKIT, 'ls-files', '-z'], { encoding: 'utf8', maxBuffer: 64 << 20 }).split('\0').filter(Boolean)
    .filter((f) => !/(^|\/)(tests?|fixtures|node_modules|changelog)\//.test(f) && !/(^|\/)(test-[^/]*|[^/]*\.(test|spec)\.[^/]*|CHANGELOG\.md)$/.test(f));
  for (const f of files) {
    let text; try { text = fs.readFileSync(path.join(TOOLKIT, f), 'utf8'); } catch { continue; }
    if (text.includes('\0')) continue;
    text.split('\n').forEach((l, i) => { if (/\bwip\/(\$\{|<)/.test(l) || /\bpush\b.*\bwip\/(?!\*)/.test(l)) hits.push(`${f}:${i + 1}`); });
  }
  ok(files.length > 100 && hits.length === 0, `no toolkit path pushes a wip branch or advises one: ${hits.join(', ')}`);
}
{
  // the alias key made by two at once: the first is stopped between making its file and writing it, and the second asks then
  const key = path.join(top, 'at-once', 'alias-key'), says = `console.log(require(${JSON.stringify(path.join(HERE, 'privacy.cjs'))}).aliasOf('p'))`, e = { ...process.env, TOOLKIT_ALIAS_KEY_FILE: key };
  const first = spawnSync('node', ['-e', `const fs = require('fs'), write = fs.writeFileSync, { spawnSync } = require('child_process');
    fs.writeFileSync = (f, text, o) => { fs.closeSync(fs.openSync(f, o.flag, o.mode)); const r = spawnSync('node', ['-e', ${JSON.stringify(says)}], { encoding: 'utf8' }); console.log((r.stdout || r.stderr).trim()); write(f, text); };
    ${says}`], { encoding: 'utf8', env: e });
  const said = first.stdout.trim().split('\n');
  ok(first.status === 0 && said.length === 2 && /^p-[0-9a-f]{8}$/.test(said[0]) && said[0] === said[1] && fs.readdirSync(path.dirname(key)).length === 1, 'two that make the alias key at once use one key, and neither reads it half made', first);
}
console.log(`test-machines: ${n}/${n} passed`);
