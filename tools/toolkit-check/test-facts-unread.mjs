#!/usr/bin/env node
// tools/toolkit-check/facts-unread.mjs: a land's commit touching a file that rests on Figma or the browser names the
// facts it relied on or added (Figma-facts:, Browser-facts:), each one in the store at that commit; a commit adding a
// probe adds its fact; a commit authored before the scan landed passes (toolkit-standard §D 14).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SCAN = fileURLToPath(new URL('./facts-unread.mjs', import.meta.url));
const MESSAGES = fileURLToPath(new URL('./messages-check.sh', import.meta.url));
const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'facts-unread-')));
let n = 0;
const ok = (name, cond, why = '') => { n++; assert.ok(cond, `${name}${why ? `\n${why}` : ''}`); console.log('ok', name); };
const STORE = 'tools/component-contract/figma-facts.json', BSTORE = 'tools/component-contract/browser-facts.json';
const MARK = 'tools/toolkit-check/facts-unread.mjs';

function repoAt(name) {
  const repo = path.join(dir, name);
  fs.mkdirSync(repo);
  const git = (env, ...a) => execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8', env: { ...process.env, ...env } }).trim();
  git({}, 'init', '-q'); git({}, 'config', 'user.email', 't@example.com'); git({}, 'config', 'user.name', 't');
  const put = (rel, text) => { fs.mkdirSync(path.dirname(path.join(repo, rel)), { recursive: true }); fs.writeFileSync(path.join(repo, rel), text); };
  const store = (rel, ids) => put(rel, JSON.stringify({ about: 'x', facts: ids.map((f) => ({ ...(typeof f === 'string' ? { id: f } : f), fact: 'x', status: 'checked', source: 'x', on: '2026-12-18' })) }, null, 2) + '\n');
  // one commit of the given files, authored and committed at `at` unless `authored` says otherwise
  const commit = (msg, files, at = '2026-12-18T12:00:00Z', authored = at) => {
    for (const [rel, text] of Object.entries(files)) typeof text === 'function' ? text() : put(rel, text);
    git({}, 'add', '-A');
    git({ GIT_AUTHOR_DATE: authored, GIT_COMMITTER_DATE: at }, 'commit', '-q', '--allow-empty', '-m', msg);
    return git({}, 'rev-parse', 'HEAD');
  };
  const scan = (range) => spawnSync('node', [SCAN, range], { cwd: repo, encoding: 'utf8' });
  return { repo, git, store, commit, scan };
}

const r = repoAt('tk');
const base = r.commit('base', { [STORE]: () => r.store(STORE, ['alpha', 'beta']), [BSTORE]: () => r.store(BSTORE, ['snap']) }, '2026-12-17T08:00:00Z');
r.commit('the scan lands\n\nFigma-facts: none — the stores only', { [MARK]: '// the scan\n' }, '2026-12-18T10:00:00Z');
const landed = r.git({}, 'rev-parse', 'HEAD');
// authored the day before the scan landed, replayed after it (as bin/land's cherry-pick does): let through
const old = r.commit('an older front', { 'tools/component-contract/to-figma.mjs': 'export const a = 1;\n' }, '2026-12-18T11:00:00Z', '2026-12-17T09:00:00Z');
let out = r.scan(`${landed}..HEAD`);
ok('a commit authored before the scan landed passes, though committed after it', out.status === 0 && out.stdout === '', out.stdout + out.stderr);
const bare = r.commit('a drawing change', { 'tools/component-contract/to-figma.mjs': 'export const a = 2;\n' });
out = r.scan(`${old}..HEAD`);
ok('a commit touching a Figma-facing file with no Figma-facts: trailer is refused', out.status === 0 && out.stdout.includes(bare.slice(0, 10)) && /Figma-facts:/.test(out.stdout), out.stdout + out.stderr);
r.git({}, 'reset', '-q', '--hard', old);
r.commit('a drawing change\n\nFigma-facts: alpha, beta', { 'tools/component-contract/to-figma.mjs': 'export const a = 3;\n' });
ok('…one naming facts the store holds passes', r.scan(`${old}..HEAD`).stdout === '');
r.git({}, 'reset', '-q', '--hard', old);
r.commit('a drawing change\n\nFigma-facts: none — a rename only', { 'tools/component-contract/to-figma.mjs': 'export const a = 4;\n' });
ok('…as does "none — <why>"', r.scan(`${old}..HEAD`).stdout === '');
r.git({}, 'reset', '-q', '--hard', old);
const ghost = r.commit('a drawing change\n\nFigma-facts: alpha, omega', { 'tools/component-contract/to-figma.mjs': 'export const a = 5;\n' });
out = r.scan(`${old}..HEAD`);
ok('a fact the store does not hold at that commit is refused, by its id', out.stdout.includes(ghost.slice(0, 10)) && /omega/.test(out.stdout) && !/alpha/.test(out.stdout), out.stdout);
r.git({}, 'reset', '-q', '--hard', old);
const script = r.commit('a new reader', { 'skills/x/scripts/walk.js': 'await figma.getNodeByIdAsync(id);\n' });
ok('a script found by its content (a Plugin API call) is held too', r.scan(`${old}..HEAD`).stdout.includes(script.slice(0, 10)));
r.git({}, 'reset', '-q', '--hard', old);
const code = r.commit('a sheet change\n\nFigma-facts: alpha', { 'tools/component-contract/to-code.mjs': 'export const b = 1;\n' });
out = r.scan(`${old}..HEAD`);
ok('a browser-facing file asks for Browser-facts:, and a Figma-facts: trailer does not stand in for it', out.stdout.includes(code.slice(0, 10)) && /Browser-facts:/.test(out.stdout), out.stdout);
r.git({}, 'reset', '-q', '--hard', old);
const probe = r.commit('a probe\n\nFigma-facts: alpha', { 'tools/component-contract/probes/gamma.mjs': 'export default 1;\n' });
out = r.scan(`${old}..HEAD`);
ok('a commit adding a probe that no fact in the store names (its probe field) is refused', out.stdout.includes(probe.slice(0, 10)) && /gamma/.test(out.stdout), out.stdout);
r.git({}, 'reset', '-q', '--hard', old);
r.commit('a probe\n\nFigma-facts: gamma', { 'tools/component-contract/probes/gamma.mjs': 'export default 1;\n', [STORE]: () => r.store(STORE, ['alpha', 'beta', { id: 'gamma', probe: 'tools/component-contract/probes/gamma.mjs' }]) });
ok('…and passes with the fact naming it added in the same commit', r.scan(`${old}..HEAD`).stdout === '');
r.git({}, 'reset', '-q', '--hard', old);
r.commit('the fact first\n\nFigma-facts: gamma', { [STORE]: () => r.store(STORE, ['alpha', 'beta', { id: 'gamma', probe: 'tools/component-contract/probes/gamma.mjs' }]) });
const later = r.commit('its probe later\n\nFigma-facts: gamma', { 'tools/component-contract/probes/gamma.mjs': 'export default 1;\n', [STORE]: () => r.store(STORE, ['alpha', 'beta', { id: 'gamma', probe: 'tools/component-contract/probes/gamma.mjs' }, 'delta']) });
out = r.scan(`${old}..HEAD`);
ok('…but not where its fact was in the store already, another fact added beside it (review, 2026-12-18)', out.stdout.includes(later.slice(0, 10)) && /already/.test(out.stdout), out.stdout);
r.git({}, 'reset', '-q', '--hard', old);
const bareNone = r.commit('a drawing change\n\nFigma-facts: none', { 'tools/component-contract/to-figma.mjs': 'export const a = 7;\n' });
ok('a bare none, with no why, is refused', r.scan(`${old}..HEAD`).stdout.includes(bareNone.slice(0, 10)));
r.git({}, 'reset', '-q', '--hard', old);
r.commit('tests only', { 'tools/component-contract/test-to-figma.mjs': 'figma.currentPage\n' });
ok('a commit touching only tests asks nothing', r.scan(`${old}..HEAD`).stdout === '');
r.git({}, 'reset', '-q', '--hard', old);
const noTrail = r.commit('a drawing change', { 'tools/component-contract/to-figma.mjs': 'export const a = 6;\n' });
out = spawnSync('sh', [MESSAGES, `${old}..HEAD`], { cwd: r.repo, encoding: 'utf8' });
ok('messages-check.sh runs the scan, under its own heading', out.status === 1 && /rest on how Figma or the browser works/.test(out.stdout) && out.stdout.includes(noTrail.slice(0, 10)), out.stdout + out.stderr);
// a history the scan never landed in: every commit predates it
const q = repoAt('pre');
q.commit('base', {});
q.commit('a drawing change', { 'tools/component-contract/to-figma.mjs': 'x\n' });
ok('a history without the scan holds nothing', q.scan('HEAD~1..HEAD').stdout === '');
ok('a range that cannot be read exits 2, saying why', r.scan('nosuch..HEAD').status === 2);
void base;
fs.rmSync(dir, { recursive: true, force: true });
console.log(`${n}/${n} passed`);
