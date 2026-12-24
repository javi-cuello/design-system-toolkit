#!/usr/bin/env node
// node tools/docs-site/test-agent-copy.mjs — what a build writes for agents (agent-copy.mjs), over a made-up site and
// throwaway git repos: the project's commit and the data's hash in api/index.json, and each page's Markdown. No Astro:
// test-empty-build.mjs holds the same over a real build (2026-12-24, reports 6479b01f and 9611eb7b).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

let n = 0;
const ok = (name, cond, why = '') => { n++; assert.ok(cond, `${name}${why ? `\n${why}` : ''}`); console.log(`ok ${name}`); };
const HERE = path.dirname(fileURLToPath(import.meta.url)), FIXTURE = path.join(HERE, '../system-mcp/fixtures/site');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-copy-'));
process.on('exit', () => fs.rmSync(root, { recursive: true, force: true }));
const repo = path.join(root, 'repo'), git = (...a) => spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: repo, encoding: 'utf8' }).stdout.trim();
let made = 0;
const page = (title, head, main) => `<!doctype html><html><head><title>${title}</title>${head}</head><body><nav>Menu</nav><main>${main}</main></body></html>`;
const twin = (href) => `<link rel="alternate" type="text/markdown" href="${href}">`;
// a built site: the fixture's api/, two pages that link their Markdown and one drawn by script that does not
const site = (change = {}) => {
  const at = path.join(root, `site-${made++}`);
  fs.cpSync(path.join(FIXTURE, 'api'), path.join(at, 'api'), { recursive: true });
  for (const [f, v] of Object.entries(change)) fs.writeFileSync(path.join(at, 'api', f), v);
  for (const d of ['components/button', 'changes', 'audits']) fs.mkdirSync(path.join(at, d), { recursive: true });
  fs.writeFileSync(path.join(at, 'llms.txt'), '# P\n\n- [Button](/components/button/index.md): starts an action\n');
  fs.writeFileSync(path.join(at, 'components/button/index.html'), page('Button', twin('/components/button/index.md'), '<h1>Button</h1><p>Go to <a href="/changes/">Changes</a>.</p>'));
  fs.writeFileSync(path.join(at, 'changes/index.html'), page('Changes [all]', twin('/changes/index.md'), '<h1>Changes</h1>'));
  fs.writeFileSync(path.join(at, 'audits/index.html'), page('Audits', '', '<h1>Audits</h1><p>Loading</p>'));
  return at;
};

// (read here, so a tree without the module fails at the case, not at the import)
const copy = await import('./agent-copy.mjs').catch((e) => { if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e; return null; });
const build = (change, from) => { const at = site(change); copy.writeAgentCopy(at, from); return { at, snapshot: JSON.parse(fs.readFileSync(path.join(at, 'api/index.json'), 'utf8')).snapshot }; };
fs.mkdirSync(repo);
const outside = copy && copy.builtFrom(repo);
git('init', '-q');
const unborn = copy && copy.builtFrom(repo), PATH = process.env.PATH;
process.env.PATH = root;
const noGit = copy && copy.builtFrom(repo);
process.env.PATH = PATH;
fs.writeFileSync(path.join(repo, 'a'), '1'); git('add', 'a'); git('commit', '-qm', 'x');
const sha = git('rev-parse', '--short', 'HEAD'), first = copy && build({}, copy.builtFrom(repo));
ok('the data names the project commit it was built from', first && first.snapshot.commit === sha && first.snapshot.tree === `at ${sha}`, JSON.stringify(first));
fs.writeFileSync(path.join(repo, 'a'), '2');
const dirty = copy.builtFrom(repo);
// (a person's own git settings and a hook's variables: neither may change what is read)
git('checkout', '-q', 'a'); git('config', 'status.showUntrackedFiles', 'no'); fs.writeFileSync(path.join(repo, 'new'), '1');
const hidden = copy.builtFrom(repo);
process.env.GIT_DIR = path.join(root, 'elsewhere');
const hooked = copy.builtFrom(repo);
delete process.env.GIT_DIR; fs.rmSync(path.join(repo, 'new'));
ok('a new file counts as a change whatever git is set to hide, and a hook\'s GIT_DIR names no other repo', [hidden, hooked].every((x) => x.commit === null && x.tree === `at ${sha} with uncommitted changes`), JSON.stringify([hidden, hooked]));
// (a damaged index: the head answers, the status does not)
fs.writeFileSync(path.join(repo, '.git/index'), 'x');
const unread = copy.builtFrom(repo);
ok('a status git could not give is said, never read as changes', unread.commit === null && unread.tree === `at ${sha}, its changes not read`, JSON.stringify(unread));
ok('a changed tree and a folder in no repo give no commit, and say which', dirty.commit === null && dirty.tree === `at ${sha} with uncommitted changes` && outside.commit === null && outside.tree === 'in no git repo', JSON.stringify([dirty, outside]));

ok('a repo with no commit yet and a git that is not there read as a commit not read, never as no repo', [unborn, noGit].every((r) => r.commit === null && r.tree === 'commit not read'), JSON.stringify([unborn, noGit]));

const again = build({}, dirty), read = (f) => fs.readFileSync(path.join(FIXTURE, 'api', f), 'utf8');
const { snapshot, ...rest } = JSON.parse(read('index.json'));
ok('the same data gives the same hash, whatever commit or day it was read at', /^[0-9a-f]{64}$/.test(first.snapshot.hash) && again.snapshot.hash === first.snapshot.hash
  && build({ 'index.json': JSON.stringify({ ...rest, snapshot: { ...snapshot, at: '2020-01-01' } }) }, dirty).snapshot.hash === first.snapshot.hash);
const turned = (v) => (Array.isArray(v) ? v.map(turned) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).reverse().map(([k, x]) => [k, turned(x)])) : v);
ok('the same data with its keys in another order gives the same hash', build({ 'tokens.json': JSON.stringify(turned(JSON.parse(read('tokens.json')))) }, dirty).snapshot.hash === first.snapshot.hash);
const moved = [{ 'changes.json': '[]' }, { 'components/new.json': '{}' }, { 'index.json': JSON.stringify({ ...rest, snapshot, textStyles: 9 }) }].map((c) => build(c, dirty).snapshot.hash);
ok('a changed file, a new one or a changed index moves it', new Set([first.snapshot.hash, ...moved]).size === 4);
ok('the committed fixture carries the hash its own files give', snapshot.hash === copy.apiHash(path.join(FIXTURE, 'api')), copy.apiHash(path.join(FIXTURE, 'api')));

const text = (f) => fs.readFileSync(path.join(first.at, f), 'utf8');
ok('a page that links its Markdown gets it, its text and links kept', text('components/button/index.md') === '# Button\nGo to [Changes](/changes/).\n', text('components/button/index.md'));
ok('a page drawn by script gets none', !fs.existsSync(path.join(first.at, 'audits/index.md')));
ok('llms.txt gains the pages it does not link, once each', text('llms.txt') === '# P\n\n- [Button](/components/button/index.md): starts an action\n\n## Other pages\n\n- [Changes \\[all\\]](/changes/index.md)\n', text('llms.txt'));
console.log(`${n}/${n} passed`);
