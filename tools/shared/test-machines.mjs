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
  at(b.repo)('remote', 'set-url', 'origin', b.origin);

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

{ // no toolkit path pushes a wip branch or advises one (PS6): every text file under bin/ and tools/, tests aside, read
  // for a wip branch's name being made (wip/<name>, wip/${…}) or a push naming refs/heads/wip/
  const hits = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const f = path.join(d, e.name);
      if (e.isDirectory()) { if (!['node_modules', 'tests', 'fixtures', '.git'].includes(e.name)) walk(f); continue; }
      if (/^test-|\.test\.|\.spec\./.test(e.name) || !/\.(mjs|cjs|js|sh|md|json)$|^[^.]+$/.test(e.name)) continue;
      let text; try { text = fs.readFileSync(f, 'utf8'); } catch { continue; }
      if (text.includes('\0')) continue;
      text.split('\n').forEach((l, i) => { if (/\bwip\/(\$\{|<)/.test(l) || /\bpush\b.*\brefs\/heads\/wip\//.test(l)) hits.push(`${path.relative(TOOLKIT, f)}:${i + 1}`); });
    }
  };
  walk(path.join(TOOLKIT, 'bin')); walk(path.join(TOOLKIT, 'tools'));
  ok(hits.length === 0, `no toolkit path pushes refs/heads/wip/ or advises it: ${hits.join(', ')}`);
}
console.log(`test-machines: ${n}/${n} passed`);
