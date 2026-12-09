#!/usr/bin/env node
/*
 * The dashboards on demand (dashboards.mjs) with stand-in dashboards: only a publishing project starts at load; the
 * front door starts one when it is opened or asked for, once, and sends the page to it; one that idles stops and is not
 * started again; a clash on its port is said; a request for another host, an unknown project or a start from another
 * site is refused. Then the real server.mjs given --idle-exit says so to its parent and exits.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { onDemand } from './dashboards.mjs';
import { ensureServiceFor } from './services.mjs';
import { freePort } from '../shared/free-port.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
let n = 0;
const ok = (name, cond, why = '') => { n++; assert.ok(cond, `${name}${why ? `\n${why}` : ''}`); console.log('ok', name); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dashboards-'));
const kids = new Set();
process.on('exit', () => { for (const k of kids) k.kill(); fs.rmSync(dir, { recursive: true, force: true }); });

// a stand-in dashboard: /health with its pid on its port; given --idle-exit, says so and exits after that long
const FAKE = path.join(dir, 'fake.mjs');
fs.writeFileSync(FAKE, `
import http from 'node:http';
const a = process.argv.slice(2), port = Number(a[a.indexOf('--port') + 1]), idle = a.includes('--idle-exit') ? Number(a[a.indexOf('--idle-exit') + 1]) : 0;
const s = http.createServer((q, r) => { r.end(JSON.stringify({ status: 'ok', pid: process.pid })); });
s.on('error', () => process.exit(1));
s.listen(port, '127.0.0.1');
if (idle) setTimeout(() => process.send({ idleExit: true }, () => process.exit(0)), idle);
`);

const [front, pa, pb, pc] = [await freePort(), await freePort(), await freePort(), await freePort()];
const projects = [
  { label: 'pub', data: path.join(dir, 'pub'), port: pa, publish: true },
  { label: 'quiet', data: path.join(dir, 'quiet'), port: pb },
  { label: 'held', data: path.join(dir, 'held'), port: pc },
];
const forks = [];
const svc = onDemand({
  discover: () => projects, front, idle: 1500, pause: 200, log: () => {}, err: () => {},
  fork: (p, extra) => { forks.push([p.label, ...extra]); const c = fork(FAKE, ['--port', String(p.port), ...extra], { stdio: 'ignore' }); kids.add(c); return c; },
});
await new Promise((r) => (svc.server.listening ? r() : svc.server.once('listening', r)));

const ask = (method, p, { host = `127.0.0.1:${front}`, origin } = {}) => new Promise((ok2, fail) => {
  const req = http.request({ host: '127.0.0.1', port: front, method, path: p, headers: { host, ...(origin && { origin }) } }, (res) => {
    let t = ''; res.on('data', (c) => { t += c; }); res.on('end', () => { let j = null; try { j = JSON.parse(t); } catch {} ok2({ code: res.statusCode, j, t, headers: res.headers }); });
  });
  req.on('error', fail); req.end();
});

ok('at load, only the publishing project starts, with no idle stop', forks.length === 1 && forks[0].join(' ') === 'pub', JSON.stringify(forks));

let r = await ask('POST', '/start/quiet');
ok('a start answers the port once the dashboard answers', r.code === 200 && r.j.port === pb, r.t);
ok('a project started on demand is given the idle stop', forks.some((f) => f[0] === 'quiet' && f[1] === '--idle-exit' && f[2] === '1500'), JSON.stringify(forks));
r = await ask('GET', '/open/quiet');
ok('opening a running one sends the page to its Audits page without starting another', r.code === 302 && r.headers.location === `http://127.0.0.1:${pb}/audits/` && forks.filter((f) => f[0] === 'quiet').length === 1, `${r.code} ${r.headers.location} ${JSON.stringify(forks)}`);
r = await ask('GET', '/');
ok('the front page lists each project and says which run', /quiet<\/a> · \d+ · running/.test(r.t) && /held<\/a> · \d+<\/li>/.test(r.t), r.t);

await sleep(2500);
ok('an idle dashboard stops and is not started again', !svc.live.has('quiet') && forks.filter((f) => f[0] === 'quiet').length === 1, JSON.stringify([...svc.live.keys()]));
ok('the publishing one stays on', svc.live.has('pub'));
r = await ask('POST', '/start/quiet');
ok('opened again, it starts again', r.code === 200 && r.j.port === pb && forks.filter((f) => f[0] === 'quiet').length === 2, r.t);

// its port held by another process (a run's drawing service): said, and not retried behind the asker's back
const other = http.createServer((q, res) => res.end('{"pid":1}'));
await new Promise((res) => other.listen(pc, '127.0.0.1', res));
r = await ask('POST', '/start/held');
ok('a port held by another process is said, naming it', r.code === 502 && /exited \(1\)[^]*lsof -nP -iTCP:\d+/.test(r.j.error), r.t);
const before = forks.length;
await sleep(500);
ok('a dashboard started on demand that failed is not restarted', forks.length === before && !svc.live.has('held'));
other.close();

ok('another host is refused', (await ask('GET', '/open/quiet', { host: 'evil.example' })).code === 421);
ok('an unknown project is refused by name', ((x) => x.code === 404 && /no project nope/.test(x.j.error))(await ask('POST', '/start/nope')));
ok('a start from another site is refused', (await ask('POST', '/start/quiet', { origin: 'http://evil.example' })).code === 403);
ok('a start is POST only', (await ask('GET', '/start/quiet')).code === 405);

// a tool's ensureServiceFor: a stopped project's dashboard asked of the front door by its label, then found as ever
const quietData = projects[1].data;
let listed = false;
const listing = () => (listed ? [{ pid: 1, data: quietData, port: String(pb), server: null }] : []);
const contract = { homes: () => projects.map((p) => ({ name: p.label })), layout: (_, name) => ({ audit: projects.find((p) => p.label === name).data }) };
const got = await ensureServiceFor(quietData, { front, projects: () => contract, list: () => { const l = listing(); listed = svc.live.has('quiet'); return l; } });
ok('ensureServiceFor starts a stopped dashboard and returns it', got && got.port === String(pb) && svc.live.has('quiet'), JSON.stringify(got));
await assert.rejects(ensureServiceFor(path.join(dir, 'none'), { front, projects: () => contract, list: () => [] }), /no project keeps its records/);
ok('ensureServiceFor refuses a folder no project keeps its records in', true);
svc.stop();
await assert.rejects(ensureServiceFor(quietData, { front, projects: () => contract, list: () => [] }), /dashboards service .* is not running/);
ok('with the front door down, ensureServiceFor says how to start it', true);

// the real service: --idle-exit says so to its parent, then exits 0
const port = await freePort();
fs.mkdirSync(path.join(dir, 'audit')); fs.mkdirSync(path.join(dir, 'projects'));
const real = fork(path.join(HERE, 'server.mjs'), ['--data', path.join(dir, 'audit'), '--port', String(port), '--key-file', path.join(dir, 'no-key'), '--openai-key-file', path.join(dir, 'no-key'), '--idle-exit', '1500'],
  { stdio: ['ignore', 'pipe', 'pipe', 'ipc'], env: { ...process.env, FIGMA_TOKEN: '', FIGMA_TOKEN_FILE: path.join(dir, 'no-figma-token'), ANTHROPIC_API_KEY: '', OPENAI_API_KEY: '', FIGMA_AUDIT_TEST_PORT: '1', TOOLKIT_PROJECTS_ROOT: path.join(dir, 'projects') } });
kids.add(real);
let said = false, log = '';
real.on('message', (m) => { if (m && m.idleExit) said = true; });
real.stdout.on('data', (c) => { log += c; }); real.stderr.on('data', (c) => { log += c; });
const code = await Promise.race([new Promise((res) => real.on('exit', (c) => res(c))), sleep(60000).then(() => 'timeout')]);
ok('server.mjs --idle-exit tells its parent, then exits 0', said && code === 0 && /idle \d+ min: stopping/.test(log), `${code} ${said}\n${log}`);

console.log(`${n} passed`);
process.exit(0);
