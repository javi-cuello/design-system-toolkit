#!/usr/bin/env node
// node tools/parity/test-watch.mjs — the code audit's watcher re-runs on what the audit builds from and
// nothing else: a change to the code or the mappings starts one run, a change during a run queues exactly one
// more, and the audit's own output (storybook-static, a build, installed packages) starts none — else the audit
// would loop on what it writes. Over a temp folder, with a stand-in for external.mjs that counts its runs, and a
// stand-in for fs.watch that hands the watcher each event: FSEvents under load stalls a minute and merges events
// (2026-12-02), so a real write cannot say when, or whether, a run starts. The delay, the queue and the child are real.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'parity-watch-'));
// removed however the run ends, a failed check included; the watcher and its run stopped first
let stop = () => {};
process.on('exit', () => { stop(); fs.rmSync(tmp, { recursive: true, force: true }); });
process.env.TOOLKIT_PROJECTS_ROOT = path.join(tmp, 'projects'); // projects-path: a fixture tree, no real project
const { watchCodeAudit, IGNORED } = await import('./watch.mjs');

let n = 0;
const ok = (name, cond) => { n++; assert.ok(cond, name); console.log('ok', name); };

ok('the audit\'s own output and installed packages are ignored',
  ['storybook-static/index.html', 'src/storybook-static/a.js', 'node_modules/x/y.js', 'dist/a.css', '.turbo/log', '.cache/x'].every((f) => IGNORED.test(f)));
ok('what the audit builds from is not', ['src/button.tsx', 'stories/static.js', 'distance/a.js', 'my-dist/a.js'].every((f) => !IGNORED.test(f)));

// a project home with a mappings file, and a code repo with a component folder and a Storybook input
const label = 'p';
const home = path.join(process.env.TOOLKIT_PROJECTS_ROOT, label, 'figma-design-system');
fs.mkdirSync(path.join(home, 'parity'), { recursive: true });
const mapFile = path.join(home, 'parity', 'components.json');
fs.writeFileSync(mapFile, '{}');
const repo = path.join(tmp, 'repo');
for (const d of ['src', 'src/storybook-static', 'src/node_modules', 'stories']) fs.mkdirSync(path.join(repo, d), { recursive: true });
const context = { libraries: { k: { code: { repo, components: 'src', parity: { mappings: { components: { json: 'parity/components.json' } }, host: { build: { inputs: ['stories'] } } } } } } };

// the stand-in: one line per run, then holds the run open for HOLD ms
const runs = path.join(tmp, 'runs.log');
const fake = path.join(tmp, 'fake-external.mjs');
fs.writeFileSync(fake, `import fs from 'node:fs'; fs.appendFileSync(${JSON.stringify(runs)}, process.argv.slice(2).join(' ') + '\\n'); setTimeout(() => console.log('measured'), Number(process.env.HOLD || 0));`);
const count = () => (fs.existsSync(runs) ? fs.readFileSync(runs, 'utf8').trim().split('\n').filter(Boolean).length : 0);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const logs = [];
const until = async (cond, ms = 30000) => { const t = Date.now(); while (!cond() && Date.now() - t < ms) await wait(25); return cond(); };

// fs.watch's stand-in: each watcher made, its folder, options and listener; fire() is an event for a name in it
const made = [];
const watch = (dir, opts, fn) => { const w = { dir, recursive: Boolean(opts && opts.recursive), fn: fn || opts, closed: false, on() {}, close() { w.closed = true; } }; made.push(w); return w; };
const fire = (dir, name) => { const ws = made.filter((w) => w.dir === dir && !w.closed); assert.ok(ws.length, `a watcher on ${dir}`); for (const w of ws) w.fn('rename', name); };

ok('no mappings file: nothing is watched', watchCodeAudit(label, { libraries: { k: { code: { repo, parity: { mappings: { components: { json: 'parity/none.json' } } } } } } }, () => {}) === null);
ok('no library with code.parity: nothing is watched', watchCodeAudit(label, { libraries: {} }, () => {}) === null);

process.env.HOLD = '0';
const DELAY = 300;
const w = watchCodeAudit(label, context, (l) => logs.push(l), { delay: DELAY, script: fake, watch });
stop = w.close;
const src = path.join(repo, 'src'), stories = path.join(repo, 'stories'), parity = path.join(home, 'parity');
ok('it watches the component folder and the Storybook inputs, recursively', w.watching.includes(src) && w.watching.includes(stories)
  && made.some((m) => m.dir === src && m.recursive) && made.some((m) => m.dir === stories && m.recursive));
ok('it runs once at start, for its project', await until(() => count() === 1 && logs.length === 1) && fs.readFileSync(runs, 'utf8').trim() === `--project ${label}`);
ok('a finished run logs the audit\'s last line', /^measured \(\d+s\)$/.test(logs[0]));

// none: nothing that would start a run can begin after this long: the delay, and a child's start, which on a loaded
// machine takes seconds; a run is counted only once its child writes, so a short window would let a wrong run pass
const none = async () => { const before = count(); await wait(DELAY + 8000); return count() === before; };
// one: a run began, ended, and no second followed it
const one = async (base) => (await until(() => count() > base && logs.length >= count())) && (await none()) && count() === base + 1;

fire(src, 'storybook-static/iframe.html');
fire(src, 'node_modules/pkg.js');
ok('a write into storybook-static or node_modules starts no run', await none());
fire(parity, 'other.json');
ok('another file beside the mappings starts no run', await none());
fire(src, 'src');
ok('the watched folder\'s own late event starts no run', await none());

let base = count();
fire(src, 'button.tsx');
fire(src, 'card.tsx');
ok('changes to the code within the delay start one run', await one(base));

base = count();
fire(stories, 'button.stories.js');
ok('a change to a Storybook input starts a run', await one(base));

base = count();
fire(parity, 'components.json');
ok('a change to the mappings starts a run', await one(base));

// a run held open: two calls during it queue one more, never two
process.env.HOLD = '3000'; // (long enough that both calls land inside the run on a loaded machine)
base = count();
const L = logs.length;
w.run();
ok('a held run starts', await until(() => count() === base + 1));
w.run(); w.run();
await until(() => logs.length >= L + 2);
ok('calls during a run queue exactly one more', (await none()) && count() === base + 2 && logs.length === L + 2);

// closed while a change waits out its delay: that change starts nothing, and every watcher is closed
process.env.HOLD = '0';
base = count();
fire(src, 'button.tsx');
w.close();
ok('closed, a waiting change starts nothing and every watcher is closed', (await none()) && count() === base && made.filter((m) => !m.closed).length === 0);

console.log(`${n}/${n} passed`);
