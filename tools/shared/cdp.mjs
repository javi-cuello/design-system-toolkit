/*
 * tools/shared/cdp.mjs — the Chrome DevTools client, part of the design-to-code parity
 * engine (README.md here; the method is skills/design-code-parity).
 *
 * The Chrome DevTools Protocol, as a parity loop needs it and no more.
 *
 * A project's parity run, its screenshotter and its interaction gate drive the
 * same headless browser, and one project had carried a copy of this in each:
 * find a page, open a socket, number a request and match its reply. Two of
 * the three copies were the naive one, and the naive one is what cost a week
 * of "RED with no verdict": nothing listened for the socket closing, so a
 * browser that went away mid-run left every reply pending, node found an
 * empty event loop and printed "Detected unsettled top-level await". There is
 * one implementation now, and it is the hardened one.
 *
 * Every function takes the DevTools HTTP endpoint it should talk to, because
 * each script holds its own port and a second worktree moves them again.
 * Plain node 22+ (global fetch and WebSocket), no dependency.
 */
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { endBrowser, reapChromes } from './chromes.mjs';
import { endsWithMe } from './owned-run.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/* The machine's faults with Chrome, by code: the installed one gave no version (`unread`), or one went away or never
   opened (`gone`). The code leads the message, as the system's own do (EMFILE), so a reader in another process has it too
   (reading-gate.mjs unopened). A command with no reply on an open connection is no such fault: the page may be looping. */
export const CHROME_FAULTS = { unread: 'ECHROMEUNREAD', gone: 'ECHROMEGONE' };
const chromeFault = (code, said) => Object.assign(new Error(`${code}: ${said}`), { code });
const chromeGone = (said) => chromeFault(CHROME_FAULTS.gone, said);
/* No wait on the browser is without a ceiling: a request to its DevTools endpoint fails after 90 s, as a command does. */
const ask = async (url, timeout = 90_000) => {
  try { return await fetch(url, { signal: AbortSignal.timeout(timeout) }); } catch (e) { throw chromeGone(`the browser's DevTools endpoint did not answer: ${e.cause?.message || e.message}`); }
};
/* `p`, or a refusal when the socket closes or 90 s pass first (`end`: the caller's own, shared by its waits). */
const orClosed = (ws, p, what, timeout = 90_000, end = Date.now() + timeout) => { let timer; return Promise.race([p, new Promise((_, rej) => {
  ws.addEventListener('close', () => rej(chromeGone(`the browser closed the DevTools connection before it had ${what}`)));
  timer = setTimeout(() => { rej(chromeGone(`the browser has not ${what} in ${timeout / 1000}s: it has stopped answering`)); ws.close(); }, Math.max(1, end - Date.now()));
})]).finally(() => clearTimeout(timer)); };

/*
 * What a headless browser needs to measure the same thing every time: no
 * scrollbar taking 15px out of the layout, colours in sRGB rather than the
 * display's profile, and no timer or renderer throttled for being in the
 * background. These are the rendering half of what puppeteer passed by
 * default, kept so that a project moving off it measured the same: one did,
 * screens byte-identical, 2026-10-01.
 */
const FLAGS = ['--headless=new', '--disable-gpu', '--no-first-run', '--hide-scrollbars', '--mute-audio',
  '--force-color-profile=srgb', '--disable-background-timer-throttling',
  '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding',
  // a mouse, whatever the machine has: with none (a Linux runner), `@media (hover: hover)` is false and no hover rule is
  // measured (2026-12-26: four suites green on a Mac, red in CI). Blink's own numbers: hover 2, a fine pointer 4
  // the light scheme (Blink's 1), whatever the machine's appearance: one that turns dark in the evening gave a page whose
  // reader stated none another reading than by day (2026-12-28). Set here and not on the page, where media() for another
  // feature would take it away; a reader that wants dark says it with media()
  // (browser-fact:scheme-is-the-machines-unless-stated)
  '--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4,preferredColorScheme=1'];

/*
 * Start a headless browser and return its DevTools `endpoint` and `close`.
 *
 * The port is the one the browser itself wrote into its own profile
 * (`DevToolsActivePort`), never "whatever answers on the port": a browser a
 * previous run left behind answered that question once and was measured as a
 * stale page. Port 0, the default, lets the system pick, so two runs cannot
 * collide. The profile is a temporary directory this process removes, and the
 * browser is killed when the process exits however it exits, a signal included
 * and close() still at work (only a SIGKILL leaves both to the next launch's
 * reaper) — a profile left
 * to the browser lands in $TMPDIR and a killed one never cleans it. The wait
 * is bounded: a browser that never opens DevTools fails the call, by name.
 */
/**
 * Where Chrome is: `$CHROME` when set, else the first of the usual places on
 * macOS and Linux that exists. The one answer, so no caller spells a path.
 */
export function findChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  const home = process.env.HOME || '';
  const known = [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    `${home}/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`,
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  ];
  return known.find((c) => existsSync(c)) || known[0];
}

/* The Chrome findChrome finds, as it says its version ('' where there is none), and its major (null where none): what a
   reading is taken under, so one taken under another major is said stale (Chrome 158 read flex-start as flow-start). One
   that gives none within the first of `waits`, too slow, failing or silent, is asked again for the next: a loaded machine
   is not another Chrome. Asked once, a reading kept under '' was made twice, and every reading of a library was said stale (2026-12-22). */
export const VERSION_WAITS = [10_000, 60_000];
export function chromeVersion(chrome = findChrome(), ...waits) {
  for (const timeout of waits.length ? waits : VERSION_WAITS) try { const said = execFileSync(chrome, ['--version'], { encoding: 'utf8', timeout }); if (/\d+\./.test(said)) return said; } catch { /* asked again, or none */ }
  return '';
}
/* What a reader throws where no Chrome gave its version, too slow, broken or not there: the machine's to answer for, never
   the project's data. */
export const chromeUnread = () => chromeFault(CHROME_FAULTS.unread, 'the installed Chrome\'s version could not be read');
export function chromeMajor(version = chromeVersion()) { const m = /(\d+)\./.exec(version); return m ? +m[1] : null; }
/* The installed Chrome's major, null where there is none. `ask` is chromeVersion's stand-in in a test. */
export const installedChrome = (ask = chromeVersion) => chromeMajor(ask());

/* A launch whose DevTools did not open in time is tried once more, in a fresh profile, and said: under load a first
   try can miss its 30 s while a second opens (2026-12-17: three browser readings of one land read "not measured", the
   gate red, the land run again, 15–35 min). One that cannot start or that exits is not tried again: a second fails alike. */
export async function launch(opts = {}) {
  try { return await launchOnce(opts); } catch (e) {
    if (!e.timedOut || opts.profile) throw e;
    console.error(`cdp: ${e.message}: launching once more`);
    try { return await launchOnce(opts); } catch (e2) { e2.message = e2.timedOut ? `${e2.message} (twice: a second launch timed out too)` : `${e2.message} (the second launch, after the first timed out)`; throw e2; }
  }
}
async function launchOnce({ chrome = findChrome(), port = 0, profile, args = [], timeout = 30_000 }) {
  // a browser an earlier run left (killed, crashed) goes before another is added: one ps (leftovers.mjs)
  try { const { reaped } = reapChromes(); if (reaped.length) console.error(`cdp: reaped ${reaped.length} headless Chrome(s) an earlier run left: ${reaped.join(', ')}`); } catch { /* a cleanup, never the launch's failure */ }
  const dir = profile || mkdtempSync(join(tmpdir(), 'parity-chrome-'));
  const file = join(dir, 'DevToolsActivePort');
  rmSync(file, { force: true });
  let child;
  // what ends with the process must be synchronous, so the kill and the removal are too
  const letGo = endsWithMe(() => {
    try { child?.kill('SIGKILL'); } catch { /* already gone */ }
    // its helpers go too, or the profile they still write outlives its removal; one gone already (close()) asks nothing
    if (!profile && existsSync(dir)) endBrowser(dir);
    if (!profile) try { rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); } catch { /* the OS clears tmp */ }
  });
  // (its temp files go in its profile, removed with it: in the system's temp folder they outlived every run, some 26,000 a
  // day, report 8b4ad556. On macOS Chrome reads MAC_CHROMIUM_TMPDIR and never TMPDIR: base/files/file_util_apple.mm)
  child = spawn(chrome, [...FLAGS, `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, ...args, 'about:blank'], { stdio: 'ignore', env: { ...process.env, TMPDIR: dir, MAC_CHROMIUM_TMPDIR: dir } });
  let failed = null;
  child.once('error', (e) => { failed = e.message; });
  const gone = new Promise((r) => child.once('exit', () => { failed ||= 'it exited before it opened DevTools'; r(); }));
  // (it lets go only once done: a caller that exits without awaiting it, or a signal meanwhile, left the profile whole, and
  // no process named it for the reaper: with a signal's own, some 750 folders a day, report d5cee41a)
  const close = async () => {
    if (child.exitCode === null && child.signalCode === null) { child.kill(); let cap; await Promise.race([gone, new Promise((r) => { cap = setTimeout(r, 5000); })]); clearTimeout(cap); }
    try { child.kill('SIGKILL'); } catch { /* already gone */ }
    // its helpers can outlive it by a moment and write the profile meanwhile (seen on Linux CI, and on a loaded Mac
    // after a removal had already succeeded: bin/land, 2026-11-23), so it is removed until it is seen gone twice, 100 ms
    // apart; one still there after three seconds is said, not left silently
    if (!profile) {
      let away = 0;
      // (looked at before each removal, so a rewrite between two looks is seen, not erased unnoticed)
      for (let i = 0; i < 30 && away < 2; i++) {
        if (existsSync(dir)) { away = 0; try { rmSync(dir, { recursive: true, force: true }); } catch { /* busy: again */ } } else away++;
        if (away < 2) await sleep(100);
      }
      if (away < 2) console.error(`cdp: the browser profile ${dir} was not confirmed gone after three seconds of removing it; the OS clears tmp`);
    }
    letGo();
  };
  for (const end = Date.now() + timeout; Date.now() < end; await sleep(100)) {
    if (failed) break;
    const at = existsSync(file) && readFileSync(file, 'utf8').split('\n')[0];
    if (!at) continue;
    const endpoint = `http://127.0.0.1:${at}`;
    // (`profile` is the folder it runs in: a caller's own, or the temporary one close() removes)
    if (await ask(`${endpoint}/json/version`, Math.max(1, end - Date.now())).then((r) => r.ok, () => false)) return { endpoint, close, profile: dir };
  }
  const why = failed || `DevTools did not open in ${timeout / 1000}s`, timedOut = !failed; // (read before close(), whose kill sets failed)
  await close();
  // the one fix said with the failure: where the browser is, when it is not where the toolkit looks
  const hint = existsSync(chrome) ? '' : `; install Google Chrome, or set CHROME to a Chrome or Chromium binary (CHROME=/path/to/chrome)`;
  throw Object.assign(chromeGone(`no browser from ${chrome}: ${why}${hint}`), { timedOut });
}

/*
 * A page target that is still there a moment later.
 *
 * `/json/version` answers as soon as the DevTools HTTP endpoint is up, which is
 * before the browser has settled: the `about:blank` target it lists at that
 * moment can be replaced a few hundred milliseconds later. Attaching to one
 * that is about to go is how a run died at its first measurement, and it is
 * intermittent because it is a race — the same run passed on a retry, which is
 * what kept it looking like flakiness rather than a bug.
 */
export async function pageTarget(cdp, tries = 30, timeout = 90_000) {
  let last = null;
  // (one ceiling for the whole loop: a browser that never answers took 90 s a try, 45 minutes)
  for (let i = 0, end = Date.now() + timeout; i < tries && Date.now() < end; i++) {
    /* The whole fetch, not only the parse: a browser that is not up yet
       rejects the fetch, and a catch on `.json()` alone let that reject the
       run with a stack instead of the message below. */
    const list = await ask(`${cdp}/json/list`, Math.max(1, end - Date.now())).then((r) => r.json()).catch(() => []);
    const page = list.find((t) => t.type === 'page');
    if (page && last && page.id === last) return page;
    last = page ? page.id : null;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw chromeGone(`no page target settled on ${cdp} — is the browser up?`);
}

/*
 * A fresh WINDOW of the one browser, for a worker of its own.
 *
 * Not a tab: headless Chrome backgrounds every tab but a window's active one,
 * and a backgrounded tab never runs requestAnimationFrame — so a settle step
 * waits on a frame that never comes, four workers each answer "got no reply
 * in 90s", and the run sits still for a quarter of an hour. A window of its
 * own is active, so it paints. Opened through the browser-level DevTools
 * socket, which is the only place Target.createTarget takes `newWindow`; the
 * target it returns is attached to directly, so the settling race
 * `pageTarget` guards against does not apply.
 */
/* A browser that goes away while the window is asked for fails the call: nothing listened for the close here, the one wait
   with no ceiling found on the path of a reader that sat 48 minutes on a measuring slot after its Chrome was killed (report aa1e3809). */
// (`alone`: in a browser context of its own, so it shares no localStorage or cookie with another window's page of the same origin)
export async function newPage(cdp, { timeout = 90_000, alone = false } = {}) {
  const end = Date.now() + timeout; // one for every wait below: each its own took a slow browser past three times it
  const { webSocketDebuggerUrl } = await (await ask(`${cdp}/json/version`, timeout)).json();
  const ws = new WebSocket(webSocketDebuggerUrl);
  await orClosed(ws, new Promise((res) => ws.addEventListener('open', res)), 'opened it', timeout, end);
  const asked = (id, method, params) => {
    const reply = new Promise((res, rej) => {
      ws.addEventListener('message', (e) => {
        const m = JSON.parse(e.data);
        if (m.id !== id) return;
        if (m.error) rej(new Error(JSON.stringify(m.error))); else res(m.result);
      });
    });
    ws.send(JSON.stringify({ id, method, params }));
    return orClosed(ws, reply, 'opened a window', timeout, end);
  };
  const { browserContextId } = alone ? await asked(2, 'Target.createBrowserContext', {}) : {};
  const { targetId } = await asked(1, 'Target.createTarget', { url: 'about:blank', newWindow: true, browserContextId });
  ws.close();
  for (let i = 0; i < 50 && Date.now() < end; i++) {
    const list = await ask(`${cdp}/json/list`, Math.max(1, end - Date.now())).then((r) => r.json()).catch(() => []);
    const page = list.find((t) => t.id === targetId);
    if (page) return page;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw chromeGone(`the window ${targetId} never appeared on ${cdp}`);
}

/**
 * Attach to a page target and return the handful of things a gate does with
 * it: `send`, `evaluate`, `force`, `on` for an event, the browser's own
 * complaints in `trouble`, `close`, and `dead` once the connection has gone.
 */
export async function attach(page) {
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0; const waiting = new Map();
  /*
   * A closed socket must FAIL the run, not end it.
   *
   * Nothing used to listen for `close` or `error`, so a browser that went away
   * mid-run left every pending reply pending: node found an empty event loop,
   * printed "Detected unsettled top-level await" and exited — a RED that named
   * no component, no variant and no property, three times in one afternoon.
   * Rejecting what is waiting turns the same event into one line that says
   * which browser died and when.
   */
  let dead = null;
  const bury = (why) => {
    if (dead) return;
    dead = chromeGone(why);
    for (const [, w] of waiting) w.rej(dead);
    waiting.clear();
  };
  // (its connection closed, what forceState held on it goes with it: HELD below)
  ws.addEventListener('close', () => { HELD.delete(page.id); bury('the browser closed the DevTools connection mid-run'); });
  ws.addEventListener('error', () => bury('the DevTools connection failed mid-run'));
  /* What the browser said went wrong since the last navigation — a request
     that failed, an exception, a console error — so a page that never rendered
     can say why instead of leaving it to be guessed. */
  const trouble = [];
  /* Who else wants an event: `on(method, fn)` returns the call that stops it. */
  const listeners = new Set();
  const on = (method, fn) => {
    const l = { method, fn };
    listeners.add(l);
    return () => listeners.delete(l);
  };
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (m.method) for (const l of listeners) if (l.method === m.method) l.fn(m.params);
    if (m.id && waiting.has(m.id)) {
      const w = waiting.get(m.id);
      waiting.delete(m.id);
      if (m.error) w.rej(new Error(JSON.stringify(m.error))); else w.res(m.result);
    }
    if (m.method === 'Network.loadingFailed') trouble.push(`request failed: ${m.params.errorText} ${m.params.type} ${m.params.blockedReason || ''}`.trim());
    // each with the script it came from, when the browser names one, so a reader can tell the page's own from a widget's
    const from = (url) => (url ? ` (from ${url})` : '');
    if (m.method === 'Runtime.exceptionThrown') { const d = m.params.exceptionDetails; trouble.push(`exception: ${(d.exception?.description || d.text || '').split('\n')[0].slice(0, 200)}${from(d.url || d.stackTrace?.callFrames?.[0]?.url)}`); }
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') trouble.push(`console.error: ${m.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 200)}${from(m.params.stackTrace?.callFrames?.[0]?.url)}`);
  });
  await orClosed(ws, new Promise((res) => ws.addEventListener('open', res)), 'opened it');
  /* And a reply that never comes is the same silence by another route. Ninety
     seconds is longer than any single render here and shorter than a person's
     patience with a run that has already stopped doing anything. */
  const send = (method, params = {}) => new Promise((res, rej) => {
    if (dead) { rej(dead); return; }
    const n = ++id;
    const timer = setTimeout(() => {
      if (!waiting.has(n)) return;
      waiting.delete(n);
      rej(new Error(`${method} got no reply in 90s — the browser has stopped answering`));
    }, 90_000);
    waiting.set(n, { res: (v) => { clearTimeout(timer); res(v); }, rej: (e) => { clearTimeout(timer); rej(e); } });
    ws.send(JSON.stringify({ id: n, method, params }));
  });
  await send('Page.enable'); await send('Runtime.enable'); await send('DOM.enable'); await send('CSS.enable');
  /*
   * The cache stays ON. It used to be disabled — a rebuilt stylesheet behind a
   * cached one once reported the PREVIOUS build's values against the current
   * spec — but a gate gives the browser a fresh profile every run, so nothing
   * from an earlier build can be in it, and with it off every one of the
   * thousand-odd navigations re-fetched the whole preview bundle: the run
   * spent more time downloading than measuring, and the load is what made
   * the first static server reset connections.
   */
  await send('Network.enable');
  /* An exception in the page is the caller's failure, not an undefined to read
     around: the carousel step clicked `.pop()` of an empty list for a day after
     a redraw moved the pager, and the TypeError went unnoticed. */
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' ' + (r.exceptionDetails.exception?.description || ''));
    return r.result.value;
  };
  return { id: page.id, send, evaluate, on, trouble, close: () => ws.close(), get dead() { return dead; } };
}

/*
 * Go to a URL and wait until the page reaches `until`, one of Chrome's own
 * lifecycle names: 'load' (the default), 'DOMContentLoaded', or 'networkIdle'
 * — no request in flight for half a second, which is what a page that fills
 * itself in after load needs. Matched on the navigation's own loader, so an
 * event left over from the previous page cannot answer for this one. What the
 * browser complained of is cleared first: `trouble` is about this page. One
 * that does not get there says which requests it still waits for, so the one
 * log there is tells a server that never answered from a page that hangs.
 */
export async function navigate(tab, url, { until = 'load', timeout = 30_000, html } = {}) {
  await tab.send('Page.setLifecycleEventsEnabled', { enabled: true });
  tab.trouble.length = 0;
  /* `html` answers the request for `url` itself, so a composed document is
     loaded at a real site's own address: its stylesheets, fonts and images
     resolve over http exactly as the site's pages do. One project wrote its
     page to a file and rewrote every font URL to file:// instead. */
  let serving = null;
  if (html !== undefined) {
    await tab.send('Fetch.enable', { patterns: [{ urlPattern: url.replace(/[*?\\]/g, '\\$&'), requestStage: 'Request' }] });
    serving = tab.on('Fetch.requestPaused', (p) => {
      tab.send('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'text/html; charset=utf-8' }], body: Buffer.from(html).toString('base64') }).catch(() => {});
    });
  }
  const reached = new Set();
  let want = null, frame = null, done;
  const there = new Promise((r) => { done = r; });
  const off = tab.on('Page.lifecycleEvent', (p) => {
    if (p.name !== until) return;
    reached.add(p.loaderId);
    if (p.loaderId === want) done();
  });
  const asked = new Map(), ended = (p) => asked.delete(p.requestId);
  const offs = [tab.on('Network.requestWillBeSent', (p) => asked.set(p.requestId, p)), tab.on('Network.loadingFinished', ended), tab.on('Network.loadingFailed', ended)];
  // (this page's and its frames', each frame loaded under its own id: one the page before it sent last is left out)
  const waits = () => { const open = [...asked.values()].filter((p) => !want || p.loaderId === want || p.frameId !== frame).map((p) => p.request.url.slice(0, 200)); return open.length ? `still waiting for ${open.slice(0, 5).join(', ')}${open.length > 5 ? ` and ${open.length - 5} more` : ''}` : 'no request of it is still open'; };
  try {
    // (the browser answers this once the page itself has begun to arrive, so a server that says nothing ends here)
    const r = await tab.send('Page.navigate', { url }).catch((e) => { throw tab.dead || new Error(`${url}: ${e.message}: ${waits()}`, { cause: e }); });
    if (r.errorText) throw new Error(`${url}: ${r.errorText}`);
    if (!r.loaderId || reached.has(r.loaderId)) return;
    want = r.loaderId; frame = r.frameId;
    let timer;
    await Promise.race([there, new Promise((_, rej) => { timer = setTimeout(() => rej(new Error(`${url} did not reach ${until} in ${timeout / 1000}s: ${waits()}`)), timeout); })])
      .finally(() => clearTimeout(timer));
  } finally {
    off();
    for (const stop of offs) stop();
    if (serving) { serving(); await tab.send('Fetch.disable').catch(() => {}); }
  }
}

/*
 * Hold pseudo-classes for a measurement, the way Selectors 4 says a pointer or
 * focus holds them: `hover` and `active` match the element AND its ancestors,
 * so a `.card:hover .title` rule fires; `focus` (or `focus-visible`) puts
 * `:focus` and `:focus-visible` on the element and `:focus-within` on its
 * ancestors. `targets` is `[{ selector, pseudo, within? }]`: every element
 * `selector` matches inside `within` (the document by default), and its
 * ancestors up to `within`, so one section of a batched page never hovers its
 * neighbours; `toHost` stops them at the element's own custom element (it
 * included; none where it has none), `alone` holds none. Forcing the one node, which is what a DevTools toggle does,
 * left every rule keyed on an ancestor unfired.
 *
 * All targets in one call: the document is fetched once, and fetching it again
 * resets the node ids the browser holds a forced state against, which dropped
 * every state but the last on a page of many sections.
 * A target marked `optional` that matches nothing is passed over (a placed
 * part a combination does not draw) and named in the answer's `missed`, so a
 * caller can tell one that matched at no render; any other throws.
 * Each target's states are forced before the next target is looked up, so a
 * later selector keyed on an earlier one's state (`.card:hover > .copy`)
 * finds the element that state shows: looked up all first, it found the one
 * shown at rest, and forced the state on an element the page hid.
 */
export async function forceState(tab, targets) {
  await releaseStates(tab);
  await tab.send('DOM.getDocument', { depth: 0 });
  const nodes = async (objectId) => {
    const { result } = await tab.send('Runtime.getProperties', { objectId, ownProperties: true });
    return Promise.all(result.filter((x) => /^\d+$/.test(x.name)).map(async (x) => (await tab.send('DOM.requestNode', { objectId: x.value.objectId })).nodeId));
  };
  const held = new Map(), missed = [];
  // (a node whose set grew is forced again before the next target is looked up)
  const grew = new Set();
  const hold = (nodeId, classes) => { const was = held.get(nodeId) || [], now = [...new Set([...was, ...classes])]; if (now.length !== was.length) { held.set(nodeId, now); grew.add(nodeId); } };
  // (a throw lets go of what it forced first)
  try { for (const { selector, pseudo, within = null, optional = false, alone = false, toHost = false, plain = false } of targets) {
    const focus = /^focus/.test(pseudo);
    const { result } = await tab.send('Runtime.evaluate', {
      expression: `(() => {
        const scope = ${within ? `document.querySelector(${JSON.stringify(within)})` : 'document'};
        const hit = scope ? [...scope.querySelectorAll(${JSON.stringify(selector)})] : [];
        const stop = ${within ? 'scope' : 'null'};
        const above = new Set();
        for (const el of hit) {
          // (toHost: up to the element's own custom element, it included; none where the element is one, or has none.
          // Its own is one with another custom element above it, its holder: the only one above is the holder itself)
          const chain = [];
          let host = !${toHost};
          if (!(${toHost} && el.localName.includes('-'))) for (let n = el.parentElement; n && n !== stop; n = n.parentElement) {
            chain.push(n);
            if (${toHost} && n.localName.includes('-')) {
              for (let m = n.parentElement; m && m !== stop; m = m.parentElement) if (m.localName.includes('-')) { host = true; break; }
              break;
            }
          }
          if (host) chain.forEach((n) => above.add(n));
        }
        return [hit, [...above]];
      })()`,
    });
    const { result: pair } = await tab.send('Runtime.getProperties', { objectId: result.objectId, ownProperties: true });
    const [hit, above] = await Promise.all(['0', '1'].map((i) => nodes(pair.find((x) => x.name === i).value.objectId)));
    if (!hit.length && optional) { missed.push(selector); await tab.send('Runtime.releaseObject', { objectId: result.objectId }).catch(() => {}); continue; }
    if (!hit.length) throw new Error(`state selector matched no element: ${selector}${within ? ` in ${within}` : ''}`);
    // (`alone`: the element by itself, none of the states real hover or focus would give the ones around it; `toHost`:
    // those around it up to its own custom element's host, the nearest one with a hyphen in its tag that has another
    // above it, it included, and none above that: a placed component's inner element, its own sheet keyed on its host's
    // state, never its holder's; one whose only custom element above is its holder, alone)
    if (!alone) for (const n of above) hold(n, [focus ? 'focus-within' : pseudo]);
    // (`plain`: focus a pointer gives, which `:focus-visible` does not match; a component that draws the two apart)
    for (const n of hit) hold(n, !focus ? [pseudo] : plain ? ['focus'] : ['focus', 'focus-visible']);
    await tab.send('Runtime.releaseObject', { objectId: result.objectId }).catch(() => {});
    // (each recorded before it is forced, so a throw between the two leaves nothing held unrecorded)
    for (const n of grew) {
      if (!HELD.has(heldKey(tab))) HELD.set(heldKey(tab), new Map());
      HELD.get(heldKey(tab)).set((await tab.send('DOM.describeNode', { nodeId: n })).node.backendNodeId, held.get(n));
      await tab.send('CSS.forcePseudoState', { nodeId: n, forcedPseudoClasses: held.get(n) });
    }
    grew.clear();
  } } catch (e) { await releaseStates(tab).catch(() => {}); throw e; }
  return { missed };
}

/* What forceState holds on each tab, by backend node id (which a refetch of the document leaves as it is). Keyed by
   the tab's target id, not its object, so a wrapper of the tab (the read cache hands each question its own) releases
   what another forced. */
const HELD = new Map();
const heldKey = (tab) => tab.id ?? tab; // (a stand-in tab with no id keyed by itself)

/* Lets go of every state forceState holds on the tab, each element restyled unforced. Fetching the document again is
   no release: it drops the states from the browser's record, so the page stops matching them, but leaves a style
   already drawn from one on its element until something restyles it, and clearing a state the record no longer holds
   restyles nothing (seen in Chrome 2026-11-29); so each is forced again and then cleared. A node gone from the page
   holds nothing. Tested by test-cdp.mjs. */
export async function releaseStates(tab) {
  const held = HELD.get(heldKey(tab));
  HELD.delete(heldKey(tab));
  if (!held || !held.size) return;
  await tab.send('DOM.getDocument', { depth: 0 }); // (node ids are pushed only once the document is requested)
  const { nodeIds } = await tab.send('DOM.pushNodesByBackendIdsToFrontend', { backendNodeIds: [...held.keys()] });
  for (const [i, classes] of [...held.values()].entries()) {
    if (!nodeIds[i]) continue;
    await tab.send('CSS.forcePseudoState', { nodeId: nodeIds[i], forcedPseudoClasses: classes });
    await tab.send('CSS.forcePseudoState', { nodeId: nodeIds[i], forcedPseudoClasses: [] });
  }
}

/* The page's size in CSS pixels, at scale 1 — as narrow as a phone frame,
   which a real window here would not open. */
export async function viewport(tab, width, height) {
  await tab.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
}

/* Media features as the page should see them: `{ 'prefers-color-scheme': 'dark' }`, in place of those set before. One not
   named is the browser's own, whose colour scheme launch() makes light. */
export async function media(tab, features) {
  await tab.send('Emulation.setEmulatedMedia', { features: Object.entries(features).map(([name, value]) => ({ name, value })) });
}

/*
 * A PNG, base64. With a clip, the clip in page coordinates, rounded to whole
 * pixels and taken beyond the viewport if it reaches past it; without one, the
 * viewport as it stands.
 */
export async function screenshot(tab, clip) {
  const round = clip && { x: Math.round(clip.x), y: Math.round(clip.y) };
  const { data } = await tab.send('Page.captureScreenshot', clip
    ? { format: 'png', clip: { ...round, width: Math.round(clip.width + clip.x - round.x), height: Math.round(clip.height + clip.y - round.y), scale: 1 }, captureBeyondViewport: true }
    : { format: 'png', captureBeyondViewport: false });
  return data;
}

/* Run a function in the page with JSON arguments and return what it returns:
   the function travels as its source, so it can use nothing from the caller
   but the arguments. */
export async function call(tab, fn, ...args) {
  return tab.evaluate(`(${fn})(...${JSON.stringify(args)})`);
}

/* Evaluate `expression` every `every` ms until it is truthy, and return it.
   Bounded: a page that never gets there rejects, saying what it waited for. */
export async function waitFor(tab, expression, { timeout = 30_000, every = 100 } = {}) {
  for (const end = Date.now() + timeout; ; await sleep(every)) {
    const v = await tab.evaluate(expression);
    if (v) return v;
    if (Date.now() >= end) throw new Error(`waited ${timeout / 1000}s for ${expression}`);
  }
}

/*
 * Windows, opened once and reused: opening one costs about 300ms and reusing
 * it nothing, and a navigation replaces the document outright, so a released
 * window carries nothing forward but the font cache. A window is only fit to
 * reuse if its last render finished: one that timed out or threw is still
 * running whatever hung it, so the caller `discard`s it rather than `release`s
 * it, and pooling it would carry that into somebody else's measurement.
 * `acquire` marks what it hands out with `reused`.
 */
/* `env` pins what the host would otherwise decide for the machine
   (code-standard 35): the time zone and the locale every window renders in,
   set once on each new window. A colour scheme is a tier, set per render by
   whoever opens the page, light where nobody does (FLAGS). */
export function pool(endpoint, env = {}) {
  const free = [];
  return {
    async acquire() {
      while (free.length) {
        const tab = free.pop();
        if (!tab.dead) return Object.assign(tab, { reused: true });
      }
      const tab = await attach(await newPage(endpoint));
      if (env.timezone) await tab.send('Emulation.setTimezoneOverride', { timezoneId: env.timezone });
      // (the locale override is ICU's, Intl and dates; navigator.language and Accept-Language stay the machine's
      // unless the user agent override says them too, with the browser's own user agent)
      if (env.locale) {
        await tab.send('Emulation.setLocaleOverride', { locale: env.locale });
        await tab.send('Emulation.setUserAgentOverride', { userAgent: await tab.evaluate('navigator.userAgent'), acceptLanguage: env.locale });
      }
      return Object.assign(tab, { reused: false });
    },
    release(tab) { if (tab && !tab.dead) free.push(tab); },
    async discard(tab) {
      if (!tab) return;
      tab.close();
      await ask(`${endpoint}/json/close/${tab.id}`).catch(() => {});
    },
  };
}

/*
 * Wait until what a screenshot of rows `top` to `top + height` will contain
 * has painted. A measurement is settled on window load, which is enough for
 * geometry and not for pixels, so a loaded machine photographs a half-painted
 * page and a pixel comparison reports a race as a difference. Two traps, both
 * hit: requestAnimationFrame never fires in a background tab (an 8s step
 * became 184s), and decode() on a loading="lazy" image that never entered the
 * viewport never settles at all. So no rAF; only the images inside the clip,
 * and only those that began loading (waiting on all of them cost 40s of a 16s
 * step and moved nothing the camera sees); and a cap on fonts and on images,
 * so this can never be what hangs a run. A shot that cannot settle is still
 * worth taking, so this never throws.
 */
export async function paintReady(tab, top, height) {
  const settle = async (top, h) => {
    const cap = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(r, ms))]);
    await cap(document.fonts.ready, 2000);
    const inShot = [...document.images].filter((i) => {
      const r = i.getBoundingClientRect();
      const y = r.top + window.scrollY;
      return r.width > 0 && y < top + h && y + r.height > top;
    });
    await cap(Promise.all(inShot.map(async (i) => {
      if (!i.currentSrc) return;
      if (!i.complete) await new Promise((r) => { i.addEventListener('load', r, { once: true }); i.addEventListener('error', r, { once: true }); });
      if (i.decode) await i.decode().catch(() => {});
    })), 5000);
  };
  await call(tab, settle, top, height).catch(() => {});
}
