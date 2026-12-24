/*
 * Every project's dashboard, on demand (server.mjs --all). The Desktop Bridge plugin dials only 9223–9232, and a
 * dashboard held each project's port from login: with three console MCPs a run's drawing found one port free at
 * most (2026-12-09). So a dashboard starts when it is opened, through the front door on 127.0.0.1:9220, outside
 * that range, or when a tool needs it (services.mjs ensureServiceFor), and stops itself once idle (server.mjs
 * --idle-exit). A project whose block says `publish` stays on: it builds and publishes its site when its inputs
 * change, which nothing would do while it was stopped.
 *
 *   http://<label>.localhost:9220/       the project's site at an address that never moves: relayed to its dashboard
 *                                        wherever it runs, started if stopped (macOS, browsers and node resolve
 *                                        *.localhost to this machine; each project is its own origin)
 *   http://<label>.localhost:9220/_restart  a button that restarts its dashboard (a POST here: onto the files on disk),
 *                                        then its site; refused while it has work in progress, unless ?now
 *   http://127.0.0.1:9220/               the projects, each a link to its address
 *   http://127.0.0.1:9220/open/<label>   started if stopped, then sent to its Audits page, or with ?to=<page> to that
 *                                        page of its site (?to= alone: the site's home)
 *   POST /start/<label>                  started if stopped; answers { port }
 *   /reopen/<port>                       the project whose own port that is (the system MCP's way back, by DOCS_URL)
 *   /checkout                            which checkout's dashboards these are
 */
import http from 'node:http';
import { pipeline } from 'node:stream';
import { isFree } from '../shared/free-port.mjs';

// chosen 2026-12-09: the front door just below the Desktop Bridge's 9223–9232, so it never takes a bridge port, and
// ten idle minutes, long enough to read a page without its dashboard going
export const FRONT = 9220;
export const IDLE_MS = 10 * 60000;
// the exit code of a dashboard that stopped because it was idle (server.mjs --idle-exit): not a crash, not a restart (0)
export const IDLE_CODE = 75;

/* Whether the dashboard `pid` answers on `port`, on 127.0.0.1 and on [::1]: its /health says its pid, so another
   process holding the port is not it. The Desktop Bridge dials `localhost`, [::1] first, and a console MCP started while
   the dashboard was stopped may hold [::1] on its port (REFERENCE.md, the port): the plugin would reach the MCP, and
   every call through the dashboard time out, so that is a refusal naming it. A machine with no IPv6 loopback answers
   nothing there, and is taken on 127.0.0.1 alone once `v6grace` has passed. */
export function answers(port, pid, { within = 30000, every = 300, v6grace = 3000, v6 = true, exited = () => null } = {}) {
  const t0 = Date.now();
  let v4at = null;
  // the pid answering, 'other' for a process that is not a dashboard, or null for none
  const ask = (host) => new Promise((ok) => {
    const req = http.get({ host, port, path: '/health', timeout: 2000 }, (res) => {
      let t = ''; res.setEncoding('utf8'); res.on('data', (c) => { t += c; }); res.on('end', () => { try { ok(JSON.parse(t).pid ?? 'other'); } catch { ok('other'); } });
    });
    req.on('timeout', () => req.destroy()); req.on('error', () => ok(null));
  });
  return new Promise((ok, fail) => {
    const look = async () => {
      if ((await ask('127.0.0.1')) === pid) {
        v4at ??= Date.now();
        if (!v6) return ok(port);
        const six = await ask('::1');
        if (six === pid) return ok(port);
        if (six != null) return fail(new Error(`[::1]:${port} is held by another process, which the Desktop Bridge dials first (a console MCP?): end it, or move this project's port (lsof -nP -iTCP@[::1]:${port} -sTCP:LISTEN)`));
        if (Date.now() - v4at >= v6grace) return ok(port);
      }
      const code = exited();
      if (code != null) return fail(new Error(`the dashboard on port ${port} exited (${code}) before it answered: is the port another process's? (lsof -nP -iTCP:${port} -sTCP:LISTEN)`));
      if (Date.now() - t0 >= within) return fail(new Error(`the dashboard on port ${port} did not answer in ${within / 1000} s`));
      setTimeout(look, every);
    };
    look();
  });
}

// a label that can be a host name: letters, digits and inner hyphens, at most 63, never an IDN's xn-- (RFC 1123, 5890)
export const HOSTNAME = /^(?!xn--)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
// the header the relay says the project in; a dashboard that is another project's refuses the request (server.mjs)
export const LABEL_HEADER = 'x-dashboard-label';
export const RANGE = Array.from({ length: 10 }, (_, i) => 9223 + i);

/* `discover()`: [{ label, data, port, publish }]; `fork(project, extraArgs)`: a child process with an IPC channel.
   An on-demand dashboard takes its own port when that is free on every loopback, else one no project names: a stopped
   dashboard's port is anyone's (a console MCP takes the first free [::1] in the range, a drawing run's service the
   first unclaimed), and holding it for the dashboard would hold it from them. Never another project's, so a port that
   is a project's is that project's whenever anything of the dashboards' answers there. An always-on one takes its own
   alone. A project already served by a service this did not start (one started by hand, or another checkout's) is
   sent to that, never given a second writer on its records (`serving(data)` → { port } or null). `free`, `range` and
   `serving` are the tests'. */
/* What the service on `port` says to /alive about `label`: 'ours', 'other' (it names another project), 'gone' (nothing
   listens), or 'unsure' (it answers without a label, older code, or not within `timeout`): only 'gone' and 'other' let
   a second service start for the project's records. */
export const answersFor = (port, label, { timeout = 5000 } = {}) => new Promise((ok) => {
  const req = http.get({ host: '127.0.0.1', port, path: '/alive', timeout, headers: { Origin: `http://127.0.0.1:${port}` } }, (res) => {
    let t = ''; res.setEncoding('utf8'); res.on('data', (c) => { t += c; }); res.on('end', () => { let j = null; try { j = JSON.parse(t); } catch { /* not JSON */ } ok(!j || !j.label ? 'unsure' : j.label === label ? 'ours' : 'other'); });
  });
  req.on('timeout', () => { req.destroy(); ok('unsure'); }); req.on('error', (e) => ok(e.code === 'ECONNREFUSED' ? 'gone' : 'unsure'));
});

export function onDemand({ discover, fork, root = null, front = FRONT, idle = IDLE_MS, every = 60000, pause = 5000, ready = answers,
  range = RANGE, free = isFree, serving = () => null, isOurs = answersFor, tries = 3, log = console.log, err = console.error }) {
  let projects = discover();
  const live = new Map(); // label → { child, port, up, going, failed, trying, gone, code }
  const kids = new Set();
  const adopted = new Map(); // label → { port, at }: a service it did not start, found answering for the project
  let stopping = false;
  const portsFor = async (p) => {
    if (p.publish) return [p.port];
    const named = new Map(projects.map((x) => [x.port, x]));
    const taken = new Set([...live.values()].map((e) => e.port));
    const order = [...new Set([p.port, ...range.filter((n) => !named.has(n))])];
    const out = [];
    for (const n of order) if (n && !taken.has(n) && (await free(n))) out.push(n);
    return out;
  };
  // one try on one port: resolves with the port once the child answers there; the start's loop reads why it did not
  const launch = (p, port, entry) => {
    const always = !!p.publish;
    const child = fork({ ...p, port }, always ? [] : ['--idle-exit', String(idle)]);
    let gone;
    Object.assign(entry, { child, port, code: null, going: false, gone: new Promise((r) => { gone = r; }) });
    kids.add(child);
    child.on('error', (e) => err(`dashboard ${p.label}: ${e.message}`));
    child.on('message', (m) => { if (m && m.idleExit) entry.going = true; });
    child.on('exit', (c, signal) => {
      entry.code = c ?? signal; kids.delete(child); gone();
      // a try let go, or one still being tried: the start's loop goes on to the next port
      if (entry.child !== child || entry.trying) return;
      if (live.get(p.label) === entry) live.delete(p.label);
      if (stopping) return;
      if (c === IDLE_CODE) return log(`dashboard ${p.label} idle: stopped, port ${port} free`);
      // always on: back after a pause; on demand: only a restart onto changed files (exit 0) comes back, a crash
      // waits for the next open, which says why
      if (!always && c !== 0) return err(`dashboard ${p.label} on ${port} exited (${entry.code}); it starts again when opened`);
      err(`dashboard ${p.label} on ${port} exited (${entry.code}); starting it again in ${pause / 1000} s`);
      setTimeout(() => { const q = projects.find((x) => x.label === p.label); if (q && !stopping && !live.has(q.label)) start(q).catch((e) => err(e.message)); }, pause);
    });
    // (an always-on one is not held to [::1]: it serves 127.0.0.1 and takes [::1] back itself once free, server.mjs)
    entry.ask = () => ready(port, child.pid, { exited: () => entry.code, v6: !always });
    return entry.ask();
  };
  const start = (p) => {
    const was = live.get(p.label);
    if (was) {
      // stopping because idle: started again once it has gone, never handed out dying
      if (was.going) return was.gone.then(() => start(p));
      // it did not answer in time but still runs: asked again, not refused from memory
      if (was.failed) {
        was.failed = false; was.up = was.ask();
        // ([::1] another's by now: stopped, and the next start tries another port)
        // (let go first, so its exit is not said as a crash)
        was.up.catch((e) => { was.failed = true; if (/\[::1\]/.test(e.message) && was.code == null) { const c = was.child; was.child = null; live.delete(p.label); c.kill(); } });
      }
      return was.up;
    }
    // (a service adopted a moment ago is taken again without the listing: a page's every asset asks, through the relay)
    // (never one whose port a dashboard of the front door's own has since taken)
    const kept = adopted.get(p.label);
    if (kept && Date.now() - kept.at < 30000 && ![...live.values()].some((e) => e.port === kept.port)) return Promise.resolve(kept.port);
    adopted.delete(p.label);
    let other = null; try { other = serving(p.data); } catch { /* no listing: started as if none */ }
    // adopted only once it answers for this project (a process the listing still shows may be dying, or run old code)
    if (other && other.port) return isOurs(Number(other.port), p.label).then((said) => {
      if (said === 'ours') { adopted.set(p.label, { port: Number(other.port), at: Date.now() }); return Number(other.port); }
      if (said === 'unsure') throw new Error(`a service${other.pid ? ` (pid ${other.pid})` : ''} serves ${p.label}'s records on port ${other.port} and does not say it is ${p.label}'s (older code, or busy): open it there, or stop it and open this again`);
      return startNew(p);
    });
    return startNew(p);
  };
  const startNew = (p) => {
    if (live.has(p.label)) return start(p);
    const entry = { trying: true, failed: false, going: false, port: null, gone: Promise.resolve() };
    live.set(p.label, entry);
    entry.up = (async () => {
      const lost = [];
      try {
        for (const port of (await portsFor(p)).slice(0, tries)) {
          try { return await launch(p, port, entry); } catch (e) {
            lost.push(e.message);
            // alive and not answering yet (a slow start): kept, and asked again at the next start
            if (entry.code == null && !/\[::1\]/.test(e.message)) { entry.failed = true; throw e; }
            // [::1] another's (the plugin would reach that, not this): stopped, and the next port tried
            if (entry.code == null) { entry.child.kill(); await entry.gone; }
          }
        }
        if (live.get(p.label) === entry) live.delete(p.label);
        throw new Error(`${lost.length ? `${lost.join('; ')}; ` : ''}no port ${p.publish ? `${p.port} (its own, as it publishes)` : `of ${range[0]}–${range.at(-1)}`} free for ${p.label}'s dashboard: a console MCP per Claude session and a drawing run's service hold them`);
      } finally { entry.trying = false; }
    })();
    entry.up.catch(() => {}); // said to whoever asked
    return entry.up;
  };
  const startAlways = () => { for (const p of projects) if (p.publish && !live.has(p.label)) start(p).catch((e) => err(e.message)); };
  startAlways();
  const look = setInterval(() => { projects = discover(); startAlways(); }, every);
  if (look.unref) look.unref();

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const send = (res, status, body, type = 'application/json') => { res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(type === 'application/json' ? JSON.stringify(body) : body); };
  // a project's address: its label as a host name under .localhost, or null where the label cannot be one
  const addressOf = (label, host) => (HOSTNAME.test(label) ? `http://${label}.localhost:${(host.match(/:(\d+)$/) || [])[1] || front}` : null);
  /* The project's site relayed: every request to http://<label>.localhost:<front>/ goes to its dashboard, started if it is
     stopped, as if made there (its Host and Origin the dashboard's own, so its own checks hold), and a redirect it answers
     comes back under the address. The origin check is made here instead: a request another site made is refused but
     for a navigation (a link to the page); its fetches and posts never reach the dashboard. */
  const relay = async (req, res, label, host) => {
    const self = `http://${host}`;
    if (req.headers.origin && req.headers.origin !== self) return send(res, 403, { error: 'cross_origin' });
    if (req.headers['sec-fetch-site'] === 'cross-site' && req.headers['sec-fetch-mode'] !== 'navigate') return send(res, 403, { error: 'cross_site' });
    let p = projects.find((x) => x.label === label);
    if (!p) p = (projects = discover()).find((x) => x.label === label);
    if (!p) return send(res, 404, { error: `no project ${label} with a port in its project block` });
    if (req.url === '/_restart' || req.url.startsWith('/_restart?')) return restart(req, res, p, self);
    let port; try { port = await start(p); } catch (e) { return send(res, 502, { error: e.message }); }
    const target = `http://127.0.0.1:${port}`;
    // (the project it is meant for, said: a dashboard that is another's refuses it, server.mjs, so a port that changed
    // hands between the look and the request never acts on another project's records)
    const headers = { ...hopless(req.headers), host: `127.0.0.1:${port}`, [LABEL_HEADER]: p.label };
    if (headers.origin) headers.origin = target;
    if (headers.referer) headers.referer = headers.referer.split(self).join(target);
    // (no pooled socket: one the dashboard closed a moment ago, or one to a port whose dashboard stopped, fails a post)
    const up = http.request({ host: '127.0.0.1', port, method: req.method, path: req.url, headers, agent: false }, (r) => {
      const h = hopless(r.headers);
      if (h.location) h.location = h.location.split(target).join(self).split(`http://localhost:${port}`).join(self).split(`http://[::1]:${port}`).join(self);
      res.writeHead(r.statusCode, h);
      // a dashboard that ends mid-answer (a crash, a restart) ends the page's request too, never leaves it hanging
      pipeline(r, res, (e) => { if (e) res.destroy(); });
    });
    up.on('error', (e) => {
      adopted.delete(p.label);
      if (!res.headersSent) send(res, 502, { error: `${label}'s dashboard on port ${port}: ${e.message}` }); else res.destroy();
    });
    // a page that goes away, or a body cut off, ends the request to the dashboard
    res.on('close', () => { if (!res.writableFinished) up.destroy(); });
    req.on('aborted', () => up.destroy());
    req.pipe(up);
  };
  /* A dashboard restarted by a POST to its address: stopped and started again (on the files on disk), then the page sent
     to its site. Opened, the address gives the button that posts, so a page load or a prefetch never restarts one. Only one the front door started: another was started elsewhere, and is restarted there. One with work in
     progress (an audit's plugin call, a build) is refused, saying so, unless the address says ?now. Never from another
     site, not even by a link. */
  const page = (res, title, body) => send(res, 200, `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title><main><h1>${esc(title)}</h1>${body}</main></html>`, 'text/html; charset=utf-8');
  // one restart at a time per project: a second asked meanwhile (a double click) waits for the first and shares its end
  const restarting = new Map(); // label → Promise of { status, error } or null
  const restart = async (req, res, p, self) => {
    if (req.headers['sec-fetch-site'] === 'cross-site') return send(res, 403, { error: 'cross_site' });
    if (req.method !== 'POST') return page(res, `Restart ${p.label}`, `<form method="post"><button>Restart ${esc(p.label)}</button></form>`);
    const now = /[?&]now(=|&|$)/.test(req.url);
    if (!restarting.has(p.label)) restarting.set(p.label, restartOnce(p, self, now).finally(() => restarting.delete(p.label)));
    const refused = await restarting.get(p.label);
    if (refused) return send(res, refused.status, { error: refused.error });
    res.writeHead(302, { Location: `${self}/` }); return res.end();
  };
  // what busy says: true, false, or null where it did not answer in time (a blocked loop mid-audit is not idle)
  const busyOf = (port) => new Promise((ok) => {
    const q = http.get({ host: '127.0.0.1', port, path: '/alive', timeout: 3000, headers: { Origin: `http://127.0.0.1:${port}` } }, (r) => { let t = ''; r.on('data', (c) => { t += c; }); r.on('end', () => { try { ok(!!JSON.parse(t).busy); } catch { ok(false); } }); });
    q.on('timeout', () => { q.destroy(); ok(null); }); q.on('error', (e) => ok(e.code === 'ECONNREFUSED' ? false : null));
  });
  const restartOnce = async (p, self, now) => {
    const kept = adopted.get(p.label);
    if (!live.get(p.label) && kept && Date.now() - kept.at < 30000) return { status: 409, error: `${p.label}'s dashboard was not started by the front door: restart it where it was started` };
    const e = live.get(p.label);
    if (e && e.child && e.port && !e.trying && !e.going) {
      const busy = await busyOf(e.port);
      if (busy !== false && !now) return { status: 409, error: `${p.label}'s dashboard ${busy ? 'has work in progress (an audit or a build)' : 'did not say in time whether it is busy'}: wait for it, or restart it anyway at ${self}/_restart?now` };
      // looked at again after the wait: it may have stopped, or been replaced, meanwhile; only the one asked about is stopped
      const c = e.child;
      if (live.get(p.label) === e && c && !e.trying && !e.going) {
        // let go first, so its exit is neither said as a crash nor brought back by the exit handler
        e.child = null; live.delete(p.label);
        c.kill();
        await new Promise((r) => (c.exitCode !== null || c.signalCode !== null ? r() : c.once('exit', r)));
        log(`dashboard ${p.label} restarted from its address`);
      }
    }
    try { await start(p); } catch (err2) { return { status: 502, error: err2.message }; }
    return null;
  };
  // the headers that belong to one connection, never passed on (RFC 9110 §7.6.1), with any the Connection header names
  const HOP = ['connection', 'keep-alive', 'proxy-connection', 'te', 'trailer', 'transfer-encoding', 'upgrade'];
  const hopless = (h) => { const named = String(h.connection || '').toLowerCase().split(',').map((x) => x.trim()); const out = {}; for (const [k, v] of Object.entries(h)) if (!HOP.includes(k) && !named.includes(k)) out[k] = v; return out; };
  const handle = async (req, res) => {
    // only requests addressed to this machine: a site rebinding its name to 127.0.0.1 sends its own Host
    const host = (req.headers.host || '').toLowerCase();
    const sub = host.match(/^([a-z0-9-]+)\.localhost(?::\d+)?$/);
    if (sub && !HOSTNAME.test(sub[1])) return send(res, 421, { error: 'wrong_host' });
    if (sub) return relay(req, res, sub[1], host);
    if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host)) return send(res, 421, { error: 'wrong_host' });
    const url = new URL(req.url, 'http://localhost');
    // which checkout's dashboards these are: a tool in another checkout (a worktree) asks before starting one it would refuse
    if (url.pathname === '/checkout') return send(res, 200, { root });
    if (url.pathname === '/') {
      projects = discover();
      const state = (e) => (!e ? '' : e.going ? ' · stopping' : e.trying ? ' · starting' : e.failed ? ' · not answering' : ` · running on ${e.port}`);
      // each restart link says whose (a list of bare "restart" links reads as one to a screen reader), and the page has
      // a language, a heading and a line for no projects (review of 2026-12-10: none of them)
      const restartOf = (p) => (live.get(p.label) && addressOf(p.label, host) ? ` · <a href="${esc(`${addressOf(p.label, host)}/_restart`)}" aria-label="restart ${esc(p.label)}">restart</a>` : '');
      const rows = projects.map((p) => `<li><a href="${esc(addressOf(p.label, host) ? `${addressOf(p.label, host)}/` : `/open/${encodeURIComponent(p.label)}`)}">${esc(p.label)}</a> · ${p.port}${state(live.get(p.label))}${restartOf(p)}</li>`).join('');
      const body = rows ? `<ul>${rows}</ul>` : '<p>No project has a dashboard: a project is served once its context document gives it a <code>port</code>.</p>';
      return page(res, 'Dashboards', body);
    }
    // the system MCP, its dashboard gone, comes back here by DOCS_URL's port: the project whose own port it is
    const again = url.pathname.match(/^\/reopen\/(\d+)$/);
    if (again) {
      projects = discover();
      const n = Number(again[1]);
      const label = ([...live].find(([, e]) => e.port === n) || [])[0] || (projects.find((p) => p.port === n) || {}).label;
      res.writeHead(302, { Location: label ? `/open/${encodeURIComponent(label)}` : '/' }); return res.end();
    }
    const m = url.pathname.match(/^\/(open|start)\/([^/]+)\/?$/);
    if (!m) return send(res, 404, { error: 'not_found' });
    if (m[1] === 'start' && req.method !== 'POST') return send(res, 405, { error: 'POST only' });
    // a start from a page on another site is refused; so is an /open a browser says another site made (an image's
    // address), which would hold a port for nothing; one typed, bookmarked or linked from this machine's pages is not
    if (m[1] === 'start' && req.headers.origin && req.headers.origin !== `http://${host}`) return send(res, 403, { error: 'cross_origin' });
    if (req.headers['sec-fetch-site'] === 'cross-site') return send(res, 403, { error: 'cross_site' });
    let label; try { label = decodeURIComponent(m[2]); } catch { return send(res, 400, { error: 'bad label' }); }
    projects = discover();
    const p = projects.find((x) => x.label === label);
    if (!p) return send(res, 404, { error: `no project ${label} with a port in its project block` });
    try {
      const port = await start(p);
      if (m[1] === 'start') return send(res, 200, { port });
      // `to`: a page of its site to land on (a component's, from the contract editor), a relative path only
      const to = url.searchParams.get('to');
      // (a path of its site, with its query: never another host, never up out of the site)
      const page = to === null ? 'audits/' : /^([\w\-%][\w\-./%]*)?(\?[\w\-=&.%+,:]*)?$/.test(to) && !to.includes('..') && !/%2e|%2f|%5c/i.test(to) ? to : 'audits/';
      // (to its address, which stays put; a label that cannot be a host name, to its port)
      res.writeHead(302, { Location: `${addressOf(p.label, host) || `http://127.0.0.1:${port}`}/${page}` }); return res.end();
    } catch (e) { return send(res, 502, { error: e.message }); }
  };
  const server = http.createServer(handle);
  // (as the dashboards: a body as slow as it is; a long answer, a 9-minute drawing, was never cut here)
  server.requestTimeout = 0;
  // and [::1]: <label>.localhost may resolve there first (9220 is outside the range a console MCP takes)
  const server6 = http.createServer(handle);
  server6.requestTimeout = 0;
  server6.on('error', (e) => err(`dashboards front door on [::1]:${front}: ${e.message}; 127.0.0.1 only`));
  server.on('error', (e) => {
    err(`dashboards front door on ${front}: ${e.message}${e.code === 'EADDRINUSE' ? '; trying again in 30 s' : ''}`);
    if (e.code === 'EADDRINUSE' && !stopping) setTimeout(() => { if (!stopping) server.listen(front, '127.0.0.1'); }, 30000).unref();
  });
  server.listen(front, '127.0.0.1', () => { if (!stopping) server6.listen(front, '::1'); log(`dashboards     http://127.0.0.1:${front}/, each project at http://<label>.localhost:${front}/ (started when opened, stopped when idle)`); });

  return {
    kids, server, live,
    start: (label) => { const p = (projects = discover()).find((x) => x.label === label); return p ? start(p) : Promise.reject(new Error(`no project ${label}`)); },
    stop() { stopping = true; clearInterval(look); server.close(); server6.close(); for (const c of kids) c.kill(); },
  };
}
