/*
 * Every project's dashboard, on demand (server.mjs --all). The Desktop Bridge plugin dials only 9223–9232, and a
 * dashboard held each project's port from login: with three console MCPs a run's drawing found one port free at
 * most (2026-12-09). So a dashboard starts when it is opened, through the front door on 127.0.0.1:9220, outside
 * that range, or when a tool needs it (services.mjs ensureServiceFor), and stops itself once idle (server.mjs
 * --idle-exit). A project whose block says `publish` stays on: it builds and publishes its site when its inputs
 * change, which nothing would do while it was stopped.
 *
 *   http://127.0.0.1:9220/               the projects, each a link to open
 *   http://127.0.0.1:9220/open/<label>   started if stopped, then sent to its Audits page
 *   POST /start/<label>                  started if stopped; answers { port }
 */
import http from 'node:http';

export const FRONT = 9220;
export const IDLE_MS = 10 * 60000;

// whether the dashboard `child` answers on `port`: its /health says its pid, so another process holding the port is not it
export function answers(port, pid, { within = 30000, every = 300, exited = () => null } = {}) {
  const t0 = Date.now();
  const ask = () => new Promise((ok) => {
    const req = http.get({ host: '127.0.0.1', port, path: '/health', timeout: 2000 }, (res) => {
      let t = ''; res.setEncoding('utf8'); res.on('data', (c) => { t += c; }); res.on('end', () => { try { ok(JSON.parse(t).pid === pid); } catch { ok(false); } });
    });
    req.on('timeout', () => req.destroy()); req.on('error', () => ok(false));
  });
  return new Promise((ok, fail) => {
    const look = async () => {
      if (await ask()) return ok(port);
      const code = exited();
      if (code != null) return fail(new Error(`the dashboard on port ${port} exited (${code}) before it answered: is the port another process's? (lsof -nP -iTCP:${port} -sTCP:LISTEN)`));
      if (Date.now() - t0 >= within) return fail(new Error(`the dashboard on port ${port} did not answer in ${within / 1000} s`));
      setTimeout(look, every);
    };
    look();
  });
}

// `discover()`: [{ label, data, port, publish }]; `fork(project, extraArgs)`: a child process with an IPC channel
export function onDemand({ discover, fork, front = FRONT, idle = IDLE_MS, every = 60000, pause = 5000, ready = answers,
  log = console.log, err = console.error }) {
  let projects = discover();
  const live = new Map(); // label → { child, up }
  const kids = new Set();
  let stopping = false;
  const start = (p) => {
    if (live.has(p.label)) return live.get(p.label).up;
    const always = !!p.publish;
    const child = fork(p, always ? [] : ['--idle-exit', String(idle)]);
    let code = null, idled = false;
    const entry = { child };
    live.set(p.label, entry); kids.add(child);
    child.on('error', (e) => err(`dashboard ${p.label}: ${e.message}`));
    child.on('message', (m) => { if (m && m.idleExit) idled = true; });
    child.on('exit', (c, signal) => {
      code = c ?? signal; kids.delete(child);
      if (live.get(p.label) === entry) live.delete(p.label);
      if (stopping) return;
      if (idled) return log(`dashboard ${p.label} idle: stopped, port ${p.port} free`);
      // always on: back after a pause; on demand: only a restart onto changed files (exit 0) comes back, a clash or a
      // crash waits for the next open, which says why
      if (!always && c !== 0) return err(`dashboard ${p.label} on ${p.port} exited (${code}); it starts again when opened`);
      err(`dashboard ${p.label} on ${p.port} exited (${code}); starting it again in ${pause / 1000} s`);
      setTimeout(() => { const q = projects.find((x) => x.label === p.label); if (q && !stopping && !live.has(q.label)) start(q).catch((e) => err(e.message)); }, pause);
    });
    entry.up = ready(p.port, child.pid, { exited: () => code });
    entry.up.catch(() => {}); // said to whoever asked
    return entry.up;
  };
  const startAlways = () => { for (const p of projects) if (p.publish && !live.has(p.label)) start(p).catch((e) => err(e.message)); };
  startAlways();
  const look = setInterval(() => { projects = discover(); startAlways(); }, every);
  if (look.unref) look.unref();

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const send = (res, status, body, type = 'application/json') => { res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(type === 'application/json' ? JSON.stringify(body) : body); };
  const server = http.createServer(async (req, res) => {
    // only requests addressed to this machine: a site rebinding its name to 127.0.0.1 sends its own Host
    const host = req.headers.host || '';
    if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host)) return send(res, 421, { error: 'wrong_host' });
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/') {
      projects = discover();
      const rows = projects.map((p) => `<li><a href="/open/${encodeURIComponent(p.label)}">${esc(p.label)}</a> · ${p.port}${live.has(p.label) ? ' · running' : ''}</li>`).join('');
      return send(res, 200, `<!doctype html><meta charset="utf-8"><title>Dashboards</title><ul>${rows}</ul>`, 'text/html; charset=utf-8');
    }
    const m = url.pathname.match(/^\/(open|start)\/([^/]+)\/?$/);
    if (!m) return send(res, 404, { error: 'not_found' });
    if (m[1] === 'start' && req.method !== 'POST') return send(res, 405, { error: 'POST only' });
    // a start from a page on another site is refused (a plain link to /open is not: it only starts a dashboard)
    if (m[1] === 'start' && req.headers.origin && req.headers.origin !== `http://${host}`) return send(res, 403, { error: 'cross_origin' });
    let label; try { label = decodeURIComponent(m[2]); } catch { return send(res, 400, { error: 'bad label' }); }
    projects = discover();
    const p = projects.find((x) => x.label === label);
    if (!p) return send(res, 404, { error: `no project ${label} with a port in its project block` });
    try {
      const port = await start(p);
      if (m[1] === 'start') return send(res, 200, { port });
      res.writeHead(302, { Location: `http://127.0.0.1:${port}/audits/` }); return res.end();
    } catch (e) { return send(res, 502, { error: e.message }); }
  });
  server.on('error', (e) => {
    err(`dashboards front door on ${front}: ${e.message}${e.code === 'EADDRINUSE' ? '; trying again in 30 s' : ''}`);
    if (e.code === 'EADDRINUSE' && !stopping) setTimeout(() => { if (!stopping) server.listen(front, '127.0.0.1'); }, 30000).unref();
  });
  server.listen(front, '127.0.0.1', () => log(`dashboards     http://127.0.0.1:${front}/ (each started when opened, stopped when idle)`));

  return {
    kids, server, live,
    start: (label) => { const p = (projects = discover()).find((x) => x.label === label); return p ? start(p) : Promise.reject(new Error(`no project ${label}`)); },
    stop() { stopping = true; clearInterval(look); server.close(); for (const c of kids) c.kill(); },
  };
}
