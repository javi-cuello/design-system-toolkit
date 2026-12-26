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
import { onDemand, answers } from './dashboards.mjs';
import { ensureServiceFor, parse, connectedService } from './services.mjs';
import { freePort, isFree } from '../shared/free-port.mjs';
import net from 'node:net';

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
const slow = Number(process.env.FAKE_SLOW || 0), born = Date.now();
const h = (q, r) => {
  if (Date.now() - born < slow) { q.socket.destroy(); return; }
  if (q.url === '/alive') return r.end(JSON.stringify({ ok: true, busy: process.env.FAKE_BUSY === '1' }));
  if (q.url === '/echo') return r.end(JSON.stringify({ host: q.headers.host, origin: q.headers.origin || null, method: q.method, label: q.headers['x-dashboard-label'] || null, connection: q.headers['proxy-connection'] || null }));
  // half an answer, then gone (a crash mid-answer)
  if (q.url === '/half') { r.writeHead(200, { 'Content-Type': 'text/plain' }); r.write('half'); return setTimeout(() => process.exit(3), 100); }
  if (q.url === '/redir') { r.writeHead(302, { Location: 'http://127.0.0.1:' + port + '/x' }); return r.end(); }
  r.end(JSON.stringify({ status: 'ok', pid: process.pid }));
};
const s = http.createServer(h), s6 = http.createServer(h);
s.on('error', () => process.exit(1)); s6.on('error', () => {});
s.listen(port, '127.0.0.1', () => s6.listen(port, '::1'));
// says it is going, then lingers a moment before its idle exit, as the real one may
if (idle) setTimeout(() => process.send({ idleExit: true }, () => setTimeout(() => process.exit(75), 800)), idle + slow);
`);

// a service started by hand for byhand, answering /alive for it; and a listed one that answers for nothing (dying)
const hand = http.createServer((q, res) => res.end(q.url === '/alive' ? '{"label":"byhand"}' : '{}'));
await new Promise((r) => hand.listen(0, '127.0.0.1', r));
const handPort = hand.address().port; let deadPort = await freePort();
const older = http.createServer((q, res) => res.end('{"ok":true}'));
await new Promise((r) => older.listen(0, '127.0.0.1', r));
const olderPort = older.address().port;
// one that takes the connection and never answers (busy): timed out as unsure, never given a second writer
const hung = http.createServer(() => {});
await new Promise((r) => hung.listen(0, '127.0.0.1', r));
const hungPort = hung.address().port;
process.on('exit', () => hung.close());
process.on('exit', () => older.close());
process.on('exit', () => hand.close());
// spares s1, s2, s4, s5, each port distinct and none the test's own servers hold: a port freePort found is closed again,
// so a later draw or a server on port 0 could take it, and the [::1] case once found no spare left on CI (report e043bacd)
const ports = [];
while (ports.length < 11) { const n = await freePort(); if (!ports.includes(n) && ![handPort, olderPort, hungPort].includes(n)) ports.push(n); }
const [front, pa, pb, pc, pd, pe, s1, s2, s3, s4, s5] = ports;
const until = async (cond, ms = 10000) => { for (const end = Date.now() + ms; !cond() && Date.now() < end;) await sleep(50); return cond(); };
// a machine with no IPv6 loopback (a CI container): the [::1] cases cannot be made there, and are said to be skipped
const has6 = await new Promise((res) => { const t = net.createServer(); t.once('error', () => res(false)); t.listen(0, '::1', () => t.close(() => res(true))); });
const projects = [
  { label: 'pub', data: path.join(dir, 'pub'), port: pa, publish: true },
  { label: 'quiet', data: path.join(dir, 'quiet'), port: pb },
  { label: 'held', data: path.join(dir, 'held'), port: pc },
  { label: 'six', data: path.join(dir, 'six'), port: pd },
  { label: 'slow', data: path.join(dir, 'slow'), port: pe, slow: 1500 },
  { label: 'byhand', data: path.join(dir, 'byhand'), port: s3 },
  { label: 'stale', data: path.join(dir, 'stale'), port: s3 },
  { label: 'older', data: path.join(dir, 'older'), port: s3 },
  { label: 'hung', data: path.join(dir, 'hung'), port: s3 },
  { label: 'busy', data: path.join(dir, 'busy'), port: s3, busy: true },
];
const forks = [], asked = [];
// (`liar`: a port said free though it is not, as one taken between the look and the bind is)
let liar = null;
const svc = onDemand({
  discover: () => projects, front, idle: 1500, pause: 200, log: () => {}, err: () => {}, root: '/the/main/checkout',
  range: [pa, pb, pc, pd, pe, s1, s2, s3, s4, s5], free: async (n) => n === liar || isFree(n),
  serving: (d) => (d === path.join(dir, 'byhand') ? { port: String(handPort) } : d === path.join(dir, 'stale') ? { port: String(deadPort) } : d === path.join(dir, 'older') ? { port: String(olderPort), pid: 4242 } : d === path.join(dir, 'hung') ? { port: String(hungPort), pid: 4343 } : null),
  ready: (port, pid, o) => { asked.push([port, o.v6]); return answers(port, pid, { ...o, within: 1000, v6grace: 300 }); },
  fork: (p, extra) => { forks.push([p.label, p.port, ...extra]); const c = fork(FAKE, ['--port', String(p.port), ...extra], { stdio: 'ignore', env: { ...process.env, FAKE_SLOW: String(p.slow || 0), FAKE_BUSY: p.busy ? '1' : '0' } }); kids.add(c); return c; },
});
await new Promise((r) => (svc.server.listening ? r() : svc.server.once('listening', r)));
const forksOf = (label) => forks.filter((f) => f[0] === label);

const ask = (method, p, { host = `127.0.0.1:${front}`, origin, site, mode } = {}) => new Promise((ok2, fail) => {
  const req = http.request({ host: '127.0.0.1', port: front, method, path: p, headers: { host, ...(origin && { origin }), ...(site && { 'sec-fetch-site': site }), ...(mode && { 'sec-fetch-mode': mode }) } }, (res) => {
    let t = ''; res.on('data', (c) => { t += c; }); res.on('end', () => { let j = null; try { j = JSON.parse(t); } catch { /* not JSON: j stays null, the body is in t */ } ok2({ code: res.statusCode, j, t, headers: res.headers }); });
  });
  req.on('error', fail); req.end();
});

ok('at load, only the publishing project starts, on its own port, with no idle stop', forks.length === 1 && forks[0].join(' ') === `pub ${pa}`, JSON.stringify(forks));
await until(() => asked.length);
ok('the publishing one is not held to [::1] (it takes [::1] back itself)', asked[0][0] === pa && asked[0][1] === false, JSON.stringify(asked));

let r = await ask('POST', '/start/quiet');
ok('a start answers its own port once the dashboard answers', r.code === 200 && r.j.port === pb, r.t);
ok('a project started on demand is given the idle stop', forksOf('quiet').some((f) => f[2] === '--idle-exit' && f[3] === '1500'), JSON.stringify(forks));
r = await ask('GET', '/open/quiet');
ok('opening a running one sends the page to its Audits page, at its address, without starting another', r.code === 302 && r.headers.location === `http://quiet.localhost:${front}/audits/` && forksOf('quiet').length === 1, `${r.code} ${r.headers.location} ${JSON.stringify(forks)}`);
r = await ask('GET', '/');
ok('the front page lists each project and says which run, and where', new RegExp(`quiet</a> · \\d+ · running on ${pb}`).test(r.t) && /held<\/a> · \d+<\/li>/.test(r.t), r.t);
r = await ask('GET', `/reopen/${pb}`);
ok('a page whose dashboard stopped comes back by its port to its project', r.code === 302 && r.headers.location === '/open/quiet', r.headers.location);
ok('a port no project or dashboard has goes to the list', (await ask('GET', '/reopen/1')).headers.location === '/');

// asked while it says it is going: the start waits for that exit and starts it again, never hands out the dying one
ok('the dashboard says it is going', await until(() => svc.live.get('quiet') && svc.live.get('quiet').going));
const dying = svc.live.get('quiet').child.pid;
r = await ask('POST', '/start/quiet');
ok('a start while it is going waits, then starts a new one', r.code === 200 && svc.live.get('quiet') && svc.live.get('quiet').child.pid !== dying && forksOf('quiet').length === 2, `${r.t} ${JSON.stringify(forks)}`);
ok('an idle dashboard stops (its own exit code) and is not started again', await until(() => !svc.live.has('quiet')) && (await sleep(400), forksOf('quiet').length === 2 && !svc.live.has('quiet')), JSON.stringify([...svc.live.keys()]));
ok('the publishing one stays on', svc.live.has('pub'));
r = await ask('POST', '/start/quiet');
ok('opened again, it starts again', r.code === 200 && r.j.port === pb && forksOf('quiet').length === 3, r.t);

// its own port held by another process (a drawing run's service): it starts on a port no project names
const other = http.createServer((q, res) => res.end('{"pid":1}'));
// (held by another process is what this case needs: a test running beside this one that took the port meanwhile holds it
// just as well, so EADDRINUSE is that, never a crash; CI 2026-12-12)
const held = (srv, port, host) => new Promise((res, rej) => { srv.once('error', (e) => (e.code === 'EADDRINUSE' ? res() : rej(e))); srv.listen(port, host, res); });
await held(other, pc, '127.0.0.1');
r = await ask('POST', '/start/held');
ok('its own port held, it starts on a port no project names, never another project\'s, and the page is sent there', r.code === 200 && [s1, s2, s4, s5].includes(r.j.port) && forksOf('held').length === 1, `${r.t} ${JSON.stringify(forks)}`);
r = await ask('GET', `/reopen/${svc.live.get('held').port}`);
ok('a page on the port it moved to comes back to it', r.headers.location === '/open/held', r.headers.location);
other.close();

if (has6) {
  // [::1] taken between the look and the bind (a console MCP): that try is stopped, and the next port taken
  const mcp = http.createServer((q, res) => res.end('{"status":"ok"}'));
  await held(mcp, pd, '::1');
  // a spare held's dashboard did not take, taken meanwhile by a test beside this one: another spare is still found
  const thief = http.createServer(), taken = [s1, s2, s4, s5].find((n) => n !== svc.live.get('held')?.port);
  await held(thief, taken, '127.0.0.1');
  liar = pd;
  r = await ask('POST', '/start/six');
  const six = forksOf('six');
  ok('[::1] another\'s on the port tried: that dashboard stopped, and the next port taken', r.code === 200 && r.j.port !== pd && six.length === 2 && six[0][1] === pd, `${r.t} ${JSON.stringify(six)}`);
  liar = null;
  mcp.close(); thief.close();
} else console.log('skipped: the [::1] case (no IPv6 loopback here)');

// one that answers only after the wait: the failure is not kept, the next start asks again and finds it up
r = await ask('POST', '/start/slow');
ok('a dashboard slower than the wait is said to have not answered', r.code === 502 && /did not answer/.test(r.j.error), r.t);
r = await ask('GET', '/');
ok('the front page says it is not answering, not running', /slow<\/a> · \d+ · not answering/.test(r.t), r.t);
await sleep(800);
r = await ask('POST', '/start/slow');
ok('the next start asks again rather than repeat the failure, and starts no second one', r.code === 200 && r.j.port === pe && forksOf('slow').length === 1, r.t);

r = await ask('POST', '/start/byhand');
ok('a project already served by a service this did not start, answering for it, is sent to it, no second writer started', r.code === 200 && r.j.port === handPort && !forksOf('byhand').length, r.t);
// (the dead port checked still free just before: picked at the start, another process on a busy runner can take it
// meanwhile, and its answer reads as unsure, the flake met on CI, 2026-12-13)
while (!(await isFree(deadPort))) deadPort = await freePort();
r = await ask('POST', '/start/stale');
ok('one listed that does not answer for the project (dying, old code) is passed over, and the project started', r.code === 200 && r.j.port !== deadPort && forksOf('stale').length === 1, r.t);
r = await ask('POST', '/start/older');
ok('one that answers without saying whose it is (older code, busy) is refused naming it, not given a second writer', r.code === 502 && /pid 4242\) serves older's records/.test(r.j.error) && !forksOf('older').length, r.t);
r = await ask('POST', '/start/hung');
ok('one that never answers in time is refused naming it, not given a second writer', r.code === 502 && /pid 4343\) serves hung's records/.test(r.j.error) && !forksOf('hung').length, r.t);
r = await ask('GET', '/open/quiet?to=' + encodeURIComponent('audits/?lib=ABC'));
ok('an /open keeps the page\'s query', /\/audits\/\?lib=ABC$/.test(r.headers.location || ''), r.headers.location);
r = await ask('GET', '/open/quiet?to=' + encodeURIComponent('components/a%20b/?lib=A,B+C'));
ok('an /open keeps an escaped path and a query with + , :', /\/components\/a%20b\/\?lib=A,B\+C$/.test(r.headers.location || ''), r.headers.location);
r = await ask('GET', '/open/quiet?to=' + encodeURIComponent('%2e%2e/x'));
ok('an escaped way up out of the site lands on the Audits page', /:\d+\/audits\/$/.test(r.headers.location || ''), r.headers.location);
r = await ask('GET', '/open/quiet?to=');
ok('an /open with an empty page lands on the site\'s home', /:\d+\/$/.test(r.headers.location || ''), r.headers.location);
r = await ask('GET', '/open/quiet?to=components/button/');
ok('an /open with a page of the site lands on it', /\/components\/button\/$/.test(r.headers.location || ''), r.headers.location);
r = await ask('GET', '/open/quiet?to=//evil.example/x');
ok('an /open with anything but a relative path lands on the Audits page', /:\d+\/audits\/$/.test(r.headers.location || ''), r.headers.location);
// the project's address: its site relayed to its dashboard, wherever it runs, started if stopped
const via = (method, p, { label = 'quiet', origin, site, mode } = {}) => ask(method, p, { host: `${label}.localhost:${front}`, origin, site, mode });
ok('quiet idles out before the relay case', await until(() => !svc.live.has('quiet')));
const qf = forksOf('quiet').length;
r = await via('GET', '/echo');
ok('its address starts a stopped dashboard and relays to it, as if asked there, saying which project it is meant for', r.code === 200 && r.j.host === `127.0.0.1:${svc.live.get('quiet').port}` && r.j.label === 'quiet' && forksOf('quiet').length === qf + 1, r.t);
r = await new Promise((ok2) => { const q = http.request({ host: '127.0.0.1', port: front, path: '/echo', headers: { host: `quiet.localhost:${front}`, connection: 'proxy-connection', 'proxy-connection': 'x' } }, (res) => { let t = ''; res.on('data', (c) => { t += c; }); res.on('end', () => ok2(JSON.parse(t))); }); q.end(); });
ok('a header for one connection only is not passed on', r.connection === null, JSON.stringify(r));
r = await via('POST', '/echo', { origin: `http://quiet.localhost:${front}` });
ok('a post from its own origin is relayed with the dashboard\'s own origin', r.code === 200 && r.j.method === 'POST' && r.j.origin === `http://127.0.0.1:${svc.live.get('quiet').port}`, r.t);
r = await via('POST', '/echo', { origin: 'http://evil.example' });
ok('a post from another site is refused before it reaches the dashboard', r.code === 403);
r = await via('POST', '/echo', { origin: `http://held.localhost:${front}` });
ok('a post from another project\'s address is refused too (each project its own origin)', r.code === 403);
r = await via('GET', '/echo', { site: 'cross-site', mode: 'cors' });
ok('a fetch another site made is refused', r.code === 403);
r = await via('GET', '/echo', { site: 'cross-site', mode: 'navigate' });
ok('a link from another site to the page is let through', r.code === 200);
r = await via('GET', '/redir');
ok('a redirect the dashboard answers comes back under the address', r.code === 302 && r.headers.location === `http://quiet.localhost:${front}/x`, r.headers.location);
// a dashboard that ends mid-answer ends the page's request too, never leaves it hanging
const ended = await new Promise((ok2) => {
  const q = http.request({ host: '127.0.0.1', port: front, path: '/half', headers: { host: `quiet.localhost:${front}` } }, (res) => { res.on('data', () => {}); res.on('end', () => ok2('end')); res.on('error', () => ok2('error')); res.on('aborted', () => ok2('aborted')); });
  q.on('error', () => ok2('error')); q.end(); setTimeout(() => ok2('hung'), 5000);
});
ok('a dashboard gone mid-answer ends the relayed answer', ended !== 'hung', ended);
await until(() => !svc.live.has('quiet'));
r = await via('GET', '/echo', { label: 'nope' });
ok('an address no project has is refused by name', r.code === 404 && /no project nope/.test(r.j.error));
// a restart from the address: stopped, started again, the page sent to its site
await via('GET', '/echo');
const before1 = svc.live.get('quiet').child.pid, qr = forksOf('quiet').length;
r = await via('POST', '/_restart');
ok('its address restarts the dashboard and sends the page to its site', r.code === 302 && r.headers.location === `http://quiet.localhost:${front}/` && svc.live.get('quiet') && svc.live.get('quiet').child.pid !== before1 && forksOf('quiet').length === qr + 1, `${r.code} ${r.t} ${JSON.stringify(forksOf('quiet'))}`);
ok('the dashboard it stopped is not brought back as well', (await sleep(500), forksOf('quiet').length === qr + 1));
// opening the address changes nothing: it gives a button, whose post is the restart
const opened = svc.live.get('quiet').child.pid;
r = await via('GET', '/_restart');
ok('opening the restart address restarts nothing and gives a button that posts to it', r.code === 200 && /<form method="post"><button>Restart quiet<\/button><\/form>/.test(r.t) && svc.live.get('quiet').child.pid === opened, `${r.code} ${r.t}`);
r = await via('POST', '/_restart', { origin: `http://held.localhost:${front}` });
ok('a restart posted from another origin is refused', r.code === 403 && svc.live.get('quiet').child.pid === opened, `${r.code} ${r.t}`);
// two asked at once (a double click): one restart, both sent to the site
const qd = forksOf('quiet').length;
const [d1, d2] = await Promise.all([via('POST', '/_restart'), via('POST', '/_restart')]);
ok('two restarts asked at once make one, and both are sent to the site', d1.code === 302 && d2.code === 302 && forksOf('quiet').length === qd + 1, `${d1.code} ${d2.code} ${JSON.stringify(forksOf('quiet'))}`);
// the always-on one: restarted once, never brought back a second time by its exit
const pf = forksOf('pub').length;
r = await via('POST', '/_restart', { label: 'pub' });
ok('an always-on dashboard restarted is started once', r.code === 302 && (await sleep(600), forksOf('pub').length === pf + 1), `${r.code} ${JSON.stringify(forksOf('pub'))}`);
r = await via('POST', '/_restart', { site: 'cross-site', mode: 'navigate' });
ok('a restart another site asks, even by a link, is refused', r.code === 403);
await via('GET', '/echo', { label: 'busy' });
const bpid = svc.live.get('busy').child.pid;
r = await via('POST', '/_restart', { label: 'busy' });
ok('one with work in progress is not restarted, and the page says how to anyway', r.code === 409 && /work in progress[^]*_restart\?now/.test(r.j.error) && svc.live.get('busy').child.pid === bpid, r.t);
r = await via('POST', '/_restart?now', { label: 'busy' });
ok('?now restarts it anyway', r.code === 302 && svc.live.get('busy').child.pid !== bpid, r.t);
await via('GET', '/echo', { label: 'byhand' });
r = await via('POST', '/_restart', { label: 'byhand' });
ok('one the front door did not start is not restarted from here, and says where', r.code === 409 && /not started by the front door/.test(r.j.error), r.t);
// an adopted service that goes away: its address is not left pointing at it
await new Promise((r2) => hand.close(r2));
r = await via('GET', '/echo', { label: 'byhand' });
r = await via('GET', '/echo', { label: 'byhand' });
ok('an adopted service gone, the next request through its address starts the project\'s own', r.code === 200 && forksOf('byhand').length === 1, `${r.code} ${r.t} ${JSON.stringify(forksOf('byhand'))}`);
ok('a host name no label can be is refused', (await ask('GET', '/', { host: `Bad_Label.localhost:${front}` })).code === 421 && (await ask('GET', '/', { host: `xn--abc.localhost:${front}` })).code === 421);
await via('GET', '/echo');
r = await ask('GET', '/');
ok('the front page offers a restart for each running one', r.t.includes(`href="http://quiet.localhost:${front}/_restart"`), r.t);
ok('the front page links each project to its address', r.t.includes(`href="http://quiet.localhost:${front}/"`), r.t);
ok('the front page has a language, a heading, and each restart link names its project', /<html lang="en">/.test(r.t) && /<h1>Dashboards<\/h1>/.test(r.t) && r.t.includes('aria-label="restart quiet"') && !/_restart"(?! aria-label="restart )/.test(r.t), r.t);
ok('another host is refused', (await ask('GET', '/open/quiet', { host: 'evil.example' })).code === 421);
ok('an unknown project is refused by name', ((x) => x.code === 404 && /no project nope/.test(x.j.error))(await ask('POST', '/start/nope')));
ok('a start from another site is refused', (await ask('POST', '/start/quiet', { origin: 'http://evil.example' })).code === 403);
ok('a start is POST only', (await ask('GET', '/start/quiet')).code === 405);
ok('an /open another site made is refused', (await ask('GET', '/open/quiet', { site: 'cross-site' })).code === 403);
ok('the front door says which checkout it runs', ((x) => x.j && x.j.root === '/the/main/checkout')(await ask('GET', '/checkout')));

// a tool's ensureServiceFor: a stopped project's dashboard asked of the front door by its label, then found as ever
const quietData = projects[1].data;
const contract = { homes: () => projects.map((p) => ({ name: p.label })), layout: (_, name) => ({ audit: projects.find((p) => p.label === name).data }) };
const listing = () => { const e = svc.live.get('quiet'); return e && !e.trying && !e.going ? [{ pid: e.child.pid, data: quietData, port: String(e.port), server: null }] : []; };
const env = {};
const q0 = forksOf('quiet').length;
await assert.rejects(ensureServiceFor(quietData, { front, env, root: '/another/checkout', projects: () => contract, list: () => [] }), /runs the toolkit at \/the\/main\/checkout, not this checkout/);
ok('ensureServiceFor from another checkout starts nothing it would refuse, and says so', forksOf('quiet').length === q0);
await assert.rejects(ensureServiceFor(quietData, { front, env: { TOOLKIT_PROJECTS_ROOT: '/a/trial' }, root: '/the/main/checkout', projects: () => contract, list: () => [] }), /under TOOLKIT_PROJECTS_ROOT the dashboards service starts none/);
ok('ensureServiceFor under a trial root starts nothing (the same label there is the real project), and says so', forksOf('quiet').length === q0);
ok('quiet idles out before the next case', await until(() => !svc.live.has('quiet')));
const got = await ensureServiceFor(quietData, { front, env, within: 0, root: '/the/main/checkout', projects: () => contract, list: listing });
ok('ensureServiceFor starts a stopped dashboard, once, and returns it', got && got.port === String(pb) && forksOf('quiet').length === q0 + 1, `${JSON.stringify(got)} ${JSON.stringify(forksOf('quiet'))}`);
const again = await ensureServiceFor(quietData, { front, env, within: 0, root: '/the/main/checkout', projects: () => contract, list: listing });
ok('a running one is found, and started no second time', again && again.port === String(pb) && forksOf('quiet').length === q0 + 1);
await assert.rejects(ensureServiceFor(path.join(dir, 'none'), { front, env, projects: () => contract, list: () => [] }), /no project keeps its records/);
ok('ensureServiceFor refuses a folder no project keeps its records in', true);
svc.stop();
await assert.rejects(ensureServiceFor(quietData, { front, env, projects: () => contract, list: () => [] }), /dashboards service is not running/);
ok('with the front door down, ensureServiceFor says how to start it', true);

// no port free at all: refused, saying who holds them
const front2 = await freePort();
const none = onDemand({ discover: () => [projects[1]], front: front2, range: [pb], free: async () => false, fork: () => { throw new Error('forked'); }, log: () => {}, err: () => {} });
await new Promise((r) => (none.server.listening ? r() : none.server.once('listening', r)));
r = await new Promise((ok2) => http.request({ host: '127.0.0.1', port: front2, method: 'POST', path: '/start/quiet' }, (res) => { let t = ''; res.on('data', (c) => { t += c; }); res.on('end', () => ok2({ code: res.statusCode, t })); }).end());
ok('no port free: refused, naming who holds them, nothing forked', r.code === 502 && /no port of \d+–\d+ free for quiet's dashboard/.test(r.t), r.t);
none.stop();

// a dashboard started on demand is known by its --idle-exit
const line = `  4242 Wed Dec  9 10:00:00 2026 node ${path.join(HERE, 'server.mjs')} --data /p/a/audit --port 9225 --idle-exit 600000`;
const seen = parse(line, { tmp: dir });
ok('the process listing marks a dashboard started on demand', seen.length === 1 && seen[0].onDemand === true, JSON.stringify(seen));
// (borrowed when it holds the file, after any always-on one: passed over, a run started a service the open plugin never
// dialled, 2026-12-12; test-services.mjs holds the order)
ok('a run borrows one that holds the file', (await connectedService(['F'], { list: () => seen, status: async () => ({ files: [{ fileKey: 'F' }] }) })) === seen[0]);
ok('an always-on one is borrowed too', !!(await connectedService(['F'], { list: () => seen.map((x) => ({ ...x, onDemand: undefined })), status: async () => ({ files: [{ fileKey: 'F' }] }) })));

// the real service: --idle-exit says so to its parent, then exits with the idle code (75)
const port = await freePort();
fs.mkdirSync(path.join(dir, 'audit')); fs.mkdirSync(path.join(dir, 'projects'));
const real = fork(path.join(HERE, 'server.mjs'), ['--data', path.join(dir, 'audit'), '--port', String(port), '--key-file', path.join(dir, 'no-key'), '--openai-key-file', path.join(dir, 'no-key'), '--idle-exit', '1500'],
  { stdio: ['ignore', 'pipe', 'pipe', 'ipc'], env: { ...process.env, FIGMA_TOKEN: '', FIGMA_TOKEN_FILE: path.join(dir, 'no-figma-token'), ANTHROPIC_API_KEY: '', OPENAI_API_KEY: '', FIGMA_AUDIT_TEST_PORT: '1', TOOLKIT_PROJECTS_ROOT: path.join(dir, 'projects') } });
kids.add(real);
let said = false, log = '';
real.on('message', (m) => { if (m && m.idleExit) said = true; });
real.stdout.on('data', (c) => { log += c; }); real.stderr.on('data', (c) => { log += c; });
// a request the relay meant for another project is refused, never acted on these records
await until(() => /figma audit\s+http/.test(log) || real.exitCode !== null, 20000);
const wrong = await new Promise((ok2) => { const q = http.request({ host: '127.0.0.1', port, path: '/alive', headers: { host: `127.0.0.1:${port}`, origin: `http://127.0.0.1:${port}`, 'x-dashboard-label': 'another' } }, (res) => { let t = ''; res.on('data', (c) => { t += c; }); res.on('end', () => ok2({ code: res.statusCode, t })); }); q.on('error', (e) => ok2({ code: 0, t: e.message })); q.end(); });
ok('the dashboard refuses a request meant for another project', wrong.code === 421 && /wrong_project/.test(wrong.t), JSON.stringify(wrong));
const code = await Promise.race([new Promise((res) => real.on('exit', (c) => res(c))), sleep(60000).then(() => 'timeout')]);
ok('server.mjs --idle-exit tells its parent, then exits with the idle code', said && code === 75 && /idle \d+ min: stopping/.test(log), `${code} ${said}\n${log}`);

// a dashboard stopped by a signal ends through its exit (so its docs build is stopped with it), with the signal's code
{
  for (const [sig, want] of [['SIGTERM', 143], ['SIGHUP', 129]]) {
  const port2 = await freePort();
  const d2 = fork(path.join(HERE, 'server.mjs'), ['--data', path.join(dir, 'audit'), '--port', String(port2), '--key-file', path.join(dir, 'no-key'), '--openai-key-file', path.join(dir, 'no-key')],
    { stdio: ['ignore', 'pipe', 'pipe', 'ipc'], env: { ...process.env, FIGMA_TOKEN: '', FIGMA_TOKEN_FILE: path.join(dir, 'no-figma-token'), ANTHROPIC_API_KEY: '', OPENAI_API_KEY: '', FIGMA_AUDIT_TEST_PORT: '1', TOOLKIT_PROJECTS_ROOT: path.join(dir, 'projects') } });
  kids.add(d2);
  let out = ''; d2.stdout.on('data', (c) => { out += c; }); d2.stderr.on('data', (c) => { out += c; });
  await until(() => /figma audit\s+http/.test(out), 20000);
  d2.kill(sig);
  const c2 = await Promise.race([new Promise((r2) => d2.on('exit', (c) => r2(c))), sleep(10000).then(() => 'timeout')]);
  ok(`a dashboard sent ${sig} ends through its exit, code ${want}`, c2 === want, `${c2}\n${out}`);
  }
}
console.log(`${n} passed`);
process.exit(0);
