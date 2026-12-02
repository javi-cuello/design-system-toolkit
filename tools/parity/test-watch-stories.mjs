#!/usr/bin/env node
// node tools/parity/test-watch-stories.mjs — a project's own Storybook, the one its docs serve, rebuilds
// when a build input changes and for nothing else: a change in an input starts one build, a write into the
// Storybook folder itself (the build's own output) starts none, and a project that states no build is not
// watched. One project's docs served a Storybook seven weeks behind its code (2026-11-11). Over a temp
// project, with a stand-in for the build that counts its runs and one for fs.watch that hands the watcher each
// event (FSEvents under load stalls a minute and merges events, 2026-12-02); buildStories' reuse is test-session's.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'parity-stories-'));
let stop = () => {};
process.on('exit', () => { stop(); fs.rmSync(tmp, { recursive: true, force: true }); });
process.env.TOOLKIT_PROJECTS_ROOT = path.join(tmp, 'projects'); // projects-path: a fixture tree, no real project
const { watchStories, selfEvent } = await import('./watch.mjs');

let n = 0;
const ok = (name, cond) => { n++; assert.ok(cond, name); console.log('ok', name); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const repo = path.join(tmp, 'repo');
for (const d of ['src', 'storybook-static', 'node_modules']) fs.mkdirSync(path.join(repo, d), { recursive: true });
const home = path.join(process.env.TOOLKIT_PROJECTS_ROOT, 'p', 'figma-design-system');
fs.mkdirSync(home, { recursive: true });
const block = (tag, v) => '```json ' + tag + '\n' + JSON.stringify(v, null, 2) + '\n```\n';
fs.writeFileSync(path.join(home, 'design-system-context.md'), '# P\n\n' + block('snapshot-routing', { repo, files: { library: { key: 'PKEY00000000000', id: 'fp', roles: ['components', 'tokens'] } } }));
const config = (build) => fs.writeFileSync(path.join(repo, 'snapshot.config.json'), JSON.stringify({ toolkit: path.resolve('../..'), project: 'p', paths: { storybook: { dir: 'storybook-static' } }, parity: { host: { kind: 'storybook', ...(build && { build }) } } }));

config(null);
ok('a project that states no story build is not watched', watchStories('p', () => {}) === null);

config({ run: 'true {out}', inputs: ['src', 'storybook-static'] });
const runs = path.join(tmp, 'runs.log');
const fake = path.join(tmp, 'fake-build.mjs');
fs.writeFileSync(fake, `import fs from 'node:fs'; fs.appendFileSync(${JSON.stringify(runs)}, process.argv.slice(2).join(' ') + '\\n'); console.log('built');`);
const count = () => (fs.existsSync(runs) ? fs.readFileSync(runs, 'utf8').trim().split('\n').filter(Boolean).length : 0);
const until = async (f, ms = 15000) => // (a loaded machine, a full bin/check beside it, takes seconds to start a child)
  { const t = Date.now(); while (Date.now() - t < ms) { if (f()) return true; await wait(50); } return f(); };

// fs.watch's stand-in: each watcher made, its folder and listener; fire() is an event for a name in it
const made = [];
const watch = (dir, opts, fn) => { const m = { dir, recursive: Boolean(opts && opts.recursive), fn: fn || opts, closed: false, on() {}, close() { m.closed = true; } }; made.push(m); return m; };
const fire = (dir, name) => { const ws = made.filter((m) => m.dir === dir && !m.closed); assert.ok(ws.length, `a watcher on ${dir}`); for (const m of ws) m.fn('rename', name); };
const DELAY = 300;
// (the delay and a child's start on a loaded machine: a run counts only once its child writes)
const none = async () => { const before = count(); await wait(DELAY + 8000); return count() === before; };

const w = watchStories('p', () => {}, { delay: DELAY, script: fake, watch });
stop = () => w && w.close();
ok('a project with a story build and a Storybook folder is watched, and built once at start', Boolean(w) && await until(() => count() === 1));
ok('the build is asked for this project\'s stories', fs.readFileSync(runs, 'utf8').includes('--stories p'));
ok('every input is watched recursively, so a nested file is seen', made.length > 0 && made.every((m) => m.recursive));

const src = path.join(repo, 'src'), out = path.join(repo, 'storybook-static');
let base = count();
fire(out, 'index.json');
fire(src, 'node_modules/x.js');
fire(src, 'src');
ok('a write into the Storybook folder or node_modules, or the folder\'s own event, starts no build', await none());

fire(src, 'button.tsx');
fire(src, 'card.tsx');
ok('changes to an input within the delay start one build', await until(() => count() === base + 1) && (await none()) && count() === base + 1);

base = count();
fire(src, 'button.tsx');
w.close();
ok('closed, a waiting change starts nothing', (await none()) && count() === base && made.every((m) => m.closed));
// the watched folder's own event, as FSEvents names it, starts nothing; a real child of that name does
ok('the watched folder\'s own event is told from a child of its name', selfEvent(path.join(repo, 'src'), 'src') && !selfEvent(path.join(repo, 'src'), 'button.tsx')
  && (fs.mkdirSync(path.join(repo, 'src', 'src')), !selfEvent(path.join(repo, 'src'), 'src')));
// …named by the folder's real name, as FSEvents names it: an input that is a link reports its target's name
fs.mkdirSync(path.join(repo, 'target')); fs.symlinkSync(path.join(repo, 'target'), path.join(repo, 'alias'));
ok('a linked input\'s own event is named by its target', selfEvent(path.join(repo, 'alias'), 'target') && !selfEvent(path.join(repo, 'alias'), 'alias'));
// …and a folder removed under its watcher answers without throwing; an event naming the removed folder itself is
// dropped, as its watcher has ended
ok('a removed folder\'s event is read without a throw', (() => { const gone = path.join(tmp, 'gone'); fs.mkdirSync(gone); fs.rmSync(gone, { recursive: true }); return selfEvent(gone, 'gone') === true; })());
console.log(`${n}/${n} passed`);
