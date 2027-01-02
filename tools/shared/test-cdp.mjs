#!/usr/bin/env node
// node tools/shared/test-cdp.mjs — from the toolkit root. Launches headless Chrome
// ($CHROME, else the macOS default install) and skips, saying so, without one.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, pageTarget, newPage, attach, navigate, viewport, media, screenshot, call, waitFor, pool, paintReady, findChrome, chromeVersion, VERSION_WAITS, forceState, releaseStates, CHROME_FAULTS } from './cdp.mjs';

// launch() reaps first: a "toolkit Chrome" whose parent is gone (here node run under the name chrome, orphaned by its shell) is
// killed and its profile removed before another browser is added. Before the Chrome skip: it needs no Chrome.
{
  const dir = mkdtempSync(join(tmpdir(), 'parity-chrome-'));
  const bin = mkdtempSync(join(tmpdir(), 'reap-bin-')); symlinkSync(process.execPath, join(bin, 'chrome'));
  const pid = +spawnSync('sh', ['-c', `"${join(bin, 'chrome')}" -e "setTimeout(()=>{},60000)" -- --user-data-dir=${dir} >/dev/null 2>&1 & echo $!`], { encoding: 'utf8' }).stdout.trim();
  const alive = () => { try { process.kill(pid, 0); return true; } catch { return false; } };
  await new Promise((r) => setTimeout(r, 300));
  await launch({ chrome: join(tmpdir(), 'no-such-chrome'), timeout: 500 }).catch(() => {});
  await new Promise((r) => setTimeout(r, 200));
  const was = alive(); if (was) process.kill(pid, 'SIGKILL');
  rmSync(bin, { recursive: true, force: true });
  assert.ok(!was && !existsSync(dir), 'launch() reaps an orphaned toolkit Chrome and its profile first');
  console.log('ok launch() reaps an orphaned toolkit Chrome first');
}

// however the run ends, its browser and the browser's profile end with it: on the "exit" of a run that does not await close(),
// and on a signal, at which Node runs no "exit". A stand-in browser, so it needs no Chrome.
{
  const bin = mkdtempSync(join(tmpdir(), 'ends-bin-')), chrome = join(bin, 'chrome');
  writeFileSync(chrome, `#!/usr/bin/env node
const at = process.argv.find((a) => a.startsWith('--user-data-dir=')).slice(16), fs = require('node:fs');
// (its helper: named as Chrome's are, and writing in the profile for two seconds, whoever else is gone)
if (process.argv.some((a) => a.startsWith('--type='))) { for (const end = Date.now() + 2000; Date.now() < end;) try { fs.mkdirSync(at + '/Default', { recursive: true }); fs.writeFileSync(at + '/Default/f', 'x'); } catch { /* removed meanwhile */ } process.exit(); }
if (process.env.HELPER) require('node:child_process').spawn(process.execPath, [__filename, '--type=renderer', '--user-data-dir=' + at], { stdio: 'ignore' });
const s = require('node:http').createServer((q, r) => r.end('{}')).listen(0, '127.0.0.1', () => require('node:fs').writeFileSync(at + '/DevToolsActivePort', s.address().port + '\\n'));
`, { mode: 0o755 });
  const ends = (how, env = {}) => new Promise((done) => {
    const c = spawn(process.execPath, ['--input-type=module', '-e', `import { launch } from ${JSON.stringify(new URL('./cdp.mjs', import.meta.url).href)}; const b = await launch({ chrome: ${JSON.stringify(chrome)} }); console.log(b.profile); ${how.startsWith('SIG') ? 'setInterval(() => {}, 1000)' : how};`], { stdio: ['ignore', 'pipe', 'ignore'], env: { ...process.env, ...env } });
    let said = ''; c.stdout.on('data', (d) => { said += d; if (how.startsWith('SIG') && said.includes('\n')) c.kill(how); });
    c.on('exit', (code, sig) => done({ how, code, sig, dir: said.trim(), left: !said.trim() || existsSync(said.trim()) }));
  });
  const runs = await Promise.all(['b.close(); process.exit(3)', 'process.exit(3)', 'SIGTERM', 'SIGINT', 'SIGHUP'].map(ends));
  // (a helper that goes on writing once its browser is killed: looked at again after the moment it would take to write)
  const helped = await Promise.all(['process.exit(3)', 'SIGTERM'].map((how) => ends(how, { HELPER: '1' })));
  await new Promise((r) => setTimeout(r, 300));
  const HELPED = 'a browser\'s helpers end with it, so none writes its profile back';
  assert.deepEqual(helped.filter((r) => !r.dir || existsSync(r.dir)), [], HELPED); console.log(`ok ${HELPED}`);
  // three browsers in one run, one of them closed, and the run's own work on SIGINT, which asks its browser again
  const own = await new Promise((done) => {
    const c = spawn(process.execPath, ['--input-type=module', '-e', `import { launch } from ${JSON.stringify(new URL('./cdp.mjs', import.meta.url).href)};
      const all = []; for (let i = 0; i < 3; i++) all.push(await launch({ chrome: ${JSON.stringify(chrome)} }));
      await all[0].close();
      process.on('SIGINT', async () => { console.log('heard'); await new Promise((r) => setTimeout(r, 200)); console.log(await fetch(all[1].endpoint).then(() => 'its browser answers', () => 'its browser is gone')); process.exit(7); });
      console.log(all.map((b) => b.profile).join(' ')); setInterval(() => {}, 1000);`], { stdio: ['ignore', 'pipe', 'ignore'] });
    let said = '', sent = false; c.stdout.on('data', (d) => { said += d; if (!sent && said.includes('\n')) { sent = true; c.kill('SIGINT'); } });
    c.on('exit', (code) => { const [dirs, ...heard] = said.trim().split('\n'); done({ code, heard, left: dirs.split(' ').filter((d) => existsSync(d)).length, of: dirs.split(' ').length }); });
  });
  rmSync(bin, { recursive: true, force: true });
  assert.deepEqual(own, { code: 7, heard: ['heard', 'its browser answers'], left: 0, of: 3 }, 'a run that hears the signal itself does its own work once, its browser still there, and every browser goes as it exits');
  console.log('ok a run that hears the signal itself does its own work once, its browser still there, and every browser goes as it exits');
  assert.deepEqual(runs.filter((r) => r.left || (r.how.startsWith('SIG') ? r.sig !== r.how : r.code !== 3)), [], 'a browser profile goes with the run that made it, close() not awaited or the run ended by a signal, and the run still ends as it did');
  console.log('ok a browser profile goes with the run that made it, close() not awaited or the run ended by a signal, and the run still ends as it did');
}

const CHROME = findChrome();
if (!existsSync(CHROME)) {
  console.log(`skip: no Chrome at ${CHROME} — set CHROME to run tools/shared/test-cdp.mjs`);
  process.exit(77); // a skip: bin/check says "skip", never "ok"
}

let n = 0;
const ok = (name, cond) => { n++; assert.ok(cond, name); console.log('ok', name); };
// A broken driver hangs rather than failing, so every wait here is bounded.
const within = (ms, p, what) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(`${what}: no answer in ${ms}ms`)), ms))]);
const failure = (p) => p.then(() => null, (e) => e);

// No browser where it looks: the failure says the fix, never a bare ENOENT.
const lost = await failure(launch({ chrome: join(tmpdir(), 'no-such-chrome'), timeout: 2000 }));
ok('a browser that is not there is said with its fix: install Chrome, or set CHROME', !!lost && /CHROME=/.test(lost.message));

// Pages that take their time: /slow answers after 700ms; /hang starts an
// image and never finishes it.
const PAGES = {
  '/img': '<img src="/slow"><p>x</p>',
  '/late': '<script>addEventListener("load", () => fetch("/slow").then(() => { window.done = true; }))</script>',
  '/shot': '<body style="margin:0;background:rgb(255,0,0)"><div style="height:3000px"></div>',
  '/paint': '<body style="margin:0"><img src="/slow?a" width="10" height="10"><div style="height:3000px"></div><img src="/hang" width="10" height="10">',
  '/hang-in-shot': '<body style="margin:0"><img src="/hang" width="10" height="10">',
  '/focus': '<div style="height:3000px"></div><h2 tabindex="-1" autofocus>x</h2>',
};
const PNG1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const server = createServer((req, res) => {
  const path = req.url.split('?')[0];
  if (path === '/hang') { res.writeHead(200, { 'content-type': 'image/png' }); res.write(PNG1.subarray(0, 20)); return; }
  if (path === '/slow') { res.writeHead(200, { 'content-type': 'image/png' }); setTimeout(() => res.end(PNG1), 700); return; }
  res.writeHead(PAGES[path] ? 200 : 404, { 'content-type': 'text/html' });
  res.end(`<!doctype html>${PAGES[path] || ''}`);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const SITE = `http://127.0.0.1:${server.address().port}`;
const pngSize = (b64) => { const b = Buffer.from(b64, 'base64'); return b.toString('ascii', 1, 4) === 'PNG' && [b.readUInt32BE(16), b.readUInt32BE(20)]; };

const browser = await within(30_000, launch({ chrome: CHROME }), 'launch');
const CDP = browser.endpoint;
// the profile launch made, as it says; found by the port its DevToolsActivePort names, another run's leftover folder
// on a reused port matched, and was not this browser's to remove (bin/land under load, 2026-11-23)
const PROFILE = browser.profile;
const named = (() => { try { return readFileSync(join(PROFILE, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch { return null; } })();
ok('the profile launch names is the one this browser runs in', named === new URL(CDP).port);
try {
  ok('launch returns the endpoint of a browser that answers', /^http:\/\/127\.0\.0\.1:\d+$/.test(CDP)
    && (await fetch(`${CDP}/json/version`)).ok);
  ok('launch keeps the browser in a profile of its own: a fresh temporary folder', typeof PROFILE === 'string' && PROFILE.startsWith(join(tmpdir(), 'parity-chrome-')));
  ok('the browser\'s own temp files are in its profile, gone with it, never in the system\'s temp folder', readdirSync(PROFILE).some((f) => /^\.?(com\.google\.Chrome|org\.chromium)/.test(f)));
  const nothing = await within(2000, failure(launch({ chrome: '/no/such/browser', timeout: 5000 })), 'launch of nothing');
  ok('launch of a browser that cannot start rejects at once, naming it', nothing instanceof Error && /\/no\/such\/browser/.test(nothing.message));
  const muteDir = mkdtempSync(join(tmpdir(), 'test-cdp-'));
  const mute = join(muteDir, 'mute');
  writeFileSync(mute, '#!/bin/sh\nexec sleep 30\n', { mode: 0o755 });
  const t = Date.now(), err = console.error, said = [];
  console.error = (l) => said.push(String(l));
  let silent; try { silent = await within(8000, failure(launch({ chrome: mute, timeout: 1000 })), 'launch of a silent browser'); } finally { console.error = err; }
  // a caller's own profile is never tried again: launch does not own it to clear
  const own = mkdtempSync(join(tmpdir(), 'test-cdp-own-')), saidOwn = [], t2 = Date.now();
  console.error = (l) => saidOwn.push(String(l));
  let ownErr; try { ownErr = await within(5000, failure(launch({ chrome: mute, profile: own, timeout: 1000 })), 'launch in a caller profile'); } finally { console.error = err; }
  rmSync(own, { recursive: true, force: true });
  ok('launch in a profile the caller owns gives up at its first timeout, not tried again', ownErr instanceof Error && /did not open in 1s$/.test(ownErr.message)
    && !saidOwn.some((l) => /launching once more/.test(l)) && Date.now() - t2 < 4000);
  rmSync(muteDir, { recursive: true, force: true });
  // (tried once more, said, then given up at its second timeout: under load a first launch can miss while a second opens)
  ok('launch of a browser that never opens DevTools tries once more, says so, and gives up at its second timeout', silent instanceof Error
    && /did not open in 1s \(twice: a second launch timed out too\)/.test(silent.message) && said.some((l) => /did not open in 1s: launching once more/.test(l)) && Date.now() - t < 6000);
  const orphan = spawnSync(process.execPath, ['--input-type=module', '-e',
    `import { launch } from ${JSON.stringify(new URL('./cdp.mjs', import.meta.url).href)}; const b = await launch({ chrome: ${JSON.stringify(CHROME)} }); console.log(b.endpoint); process.exit(0);`], { encoding: 'utf8', timeout: 30_000 });
  const left = orphan.stdout.trim();
  ok('a process that exits without close takes its browser with it', /^http/.test(left) && await fetch(`${left}/json/version`).then(() => false, () => true));

  // close's wait for the browser to go must not keep the process alive after it went: a timer left set cost every reading 5 s
  const closer = spawnSync(process.execPath, ['--input-type=module', '-e',
    `import { launch } from ${JSON.stringify(new URL('./cdp.mjs', import.meta.url).href)}; const b = await launch({ chrome: ${JSON.stringify(CHROME)} }); await b.close(); console.log(Date.now());`], { encoding: 'utf8', timeout: 30_000 });
  const linger = Date.now() - Number(closer.stdout.trim());
  ok(`a process that closes its browser exits at once, not after close's 5 s cap (${linger} ms after close)`, closer.status === 0 && linger < 2500);

  const page = await within(15_000, pageTarget(CDP), 'pageTarget');
  const tab = await within(10_000, attach(page), 'attach');
  ok('attach opens a session on a settled page target', typeof tab.send === 'function' && tab.dead === null && tab.id === page.id);

  ok('evaluate returns the value, promises awaited', await within(5000, tab.evaluate('Promise.resolve(40 + 2)'), 'evaluate') === 42);

  const thrown = await within(5000, tab.evaluate('[].pop().x'), 'evaluate a throw').then(() => null, (e) => e);
  ok('an exception in the page rejects evaluate with what the page threw', thrown instanceof Error && /TypeError/.test(thrown.message));

  ok('call runs a function in the page with JSON arguments', await within(5000, call(tab, (a, b) => a.x + b.length, { x: 40 }, 'ab'), 'call') === 42);

  const heard = [];
  const off = tab.on('Page.lifecycleEvent', (p) => heard.push(p.name));
  await within(10_000, navigate(tab, `${SITE}/shot`), 'navigate for on');
  off();
  const count = heard.length;
  await within(10_000, navigate(tab, `${SITE}/shot`), 'navigate after off');
  ok('on hears an event, and the call it returns stops it', heard.includes('load') && heard.length === count);

  await within(10_000, navigate(tab, `${SITE}/img`, { until: 'DOMContentLoaded' }), 'navigate DOMContentLoaded');
  const early = await tab.evaluate('document.readyState !== "complete" && !!document.querySelector("p")');
  await within(10_000, navigate(tab, `${SITE}/img`), 'navigate load');
  ok('navigate waits for DOMContentLoaded or, by default, load', early && await tab.evaluate('document.readyState') === 'complete');

  // a forced state's optional target that matches nothing is passed over and named; any other throws
  const skipped = await within(5000, forceState(tab, [{ selector: 'p', pseudo: 'hover' }, { selector: '#no-such', pseudo: 'hover', optional: true }]), 'forceState optional');
  const unforced = await within(5000, forceState(tab, [{ selector: '#no-such', pseudo: 'hover' }]).then(() => null, (e) => e), 'forceState refused');
  ok('forceState passes over an optional target that matches nothing, naming it, and throws on any other', JSON.stringify(skipped.missed) === '["#no-such"]'
    && /matched no element: #no-such/.test(String(unforced && unforced.message)));

  // a later target's selector sees the states the earlier ones forced: a copy shown only under its holder's hover is the
  // one forced, never the one the page hides then
  await tab.evaluate(`document.body.insertAdjacentHTML('beforeend', '<style>#fh > i { display: none } #fh:not(:hover) > i.r, #fh:hover > i.h { display: inline }</style><div id="fh"><i class="r">r</i><i class="h">h</i></div>')`);
  await within(5000, forceState(tab, [{ selector: '#fh', pseudo: 'hover' }, { selector: '#fh:not(:hover) > i.r, #fh:hover > i.h', pseudo: 'focus' }]), 'forceState chained');
  ok('forceState looks each target up after the ones before it are forced', await tab.evaluate(`document.querySelector('#fh:hover > i.h:focus-visible') !== null && document.querySelector('i.r:focus-visible') === null`));

  // `alone`: the element forced by itself, never the ones around it
  await within(5000, forceState(tab, [{ selector: '#fh > i.r', pseudo: 'hover', alone: true }]), 'forceState alone');
  ok('forceState alone forces the element and none around it', await tab.evaluate(`document.querySelector('#fh > i.r:hover') !== null && document.querySelector('#fh:hover') === null`));
  // `toHost`: the element and those around it up to its own custom element's host, none above it
  await tab.evaluate(`document.body.insertAdjacentHTML('beforeend', '<div id="th"><x-holder><x-host><b><i id="thi">i</i></b></x-host></x-holder></div>')`);
  await within(5000, forceState(tab, [{ selector: '#thi', pseudo: 'hover', toHost: true }]), 'forceState toHost');
  ok('forceState toHost forces the element and those around it up to its custom element\'s host, never its holder', await tab.evaluate(`document.querySelector('#th x-host:hover > b:hover > #thi:hover') !== null && document.querySelector('#th:hover, #th x-holder:hover') === null`));
  // (review of 614517aa: an element with no host of its own, set straight in its holder's custom element, forces itself
  // alone: the nearest custom element above it is its holder, which forcing it alone never did)
  await tab.evaluate(`document.body.insertAdjacentHTML('beforeend', '<div id="tp"><x-holder><b><i id="tpi">i</i></b></x-holder></div>')`);
  await within(5000, forceState(tab, [{ selector: '#tpi', pseudo: 'hover', toHost: true }]), 'forceState toHost, holder only');
  ok('…and one whose only custom element above is its holder, the element alone, never the holder', await tab.evaluate(`document.querySelector('#tpi:hover') !== null && document.querySelector('#tp x-holder:hover, #tp b:hover, #tp:hover') === null`));
  await tab.evaluate(`document.body.insertAdjacentHTML('beforeend', '<div id="tn"><b><i id="tni">i</i></b></div>')`);
  await within(5000, forceState(tab, [{ selector: '#tni', pseudo: 'hover', toHost: true }]), 'forceState toHost, no host');
  ok('…and with no custom element above it, the element alone, never the page around it', await tab.evaluate(`document.querySelector('#tni:hover') !== null && document.querySelector('#tn b:hover, #tn:hover') === null`));
  await tab.send('DOM.getDocument', { depth: 0 });

  // an entry's ::placeholder rules, read by parity's fetchLevels, keep their states: a :hover one counts on the hovered
  // render only, since a page query sees the state forced through Chrome (report a2c20c1c)
  { const { fetchLevels } = await import('../parity/external.mjs');
    await tab.evaluate(`document.body.insertAdjacentHTML('beforeend', '<style>#ph::placeholder { color: rgb(0, 0, 0) } #ph:hover::placeholder { color: rgb(255, 0, 0) }</style><input id="ph" placeholder="p">')`);
    const sels = async () => ((await fetchLevels(tab, '#ph')).placeholder || [[]])[0].map((x) => x.selector).join(' | ');
    const rest = await sels();
    await within(5000, forceState(tab, [{ selector: '#ph', pseudo: 'hover', alone: true }]), 'forceState placeholder');
    const hovered = await sels();
    await within(5000, releaseStates(tab), 'releaseStates placeholder');
    ok('a :hover ::placeholder rule is read on the hovered render, never the resting one', rest === '#ph::placeholder' && /#ph:hover::placeholder/.test(hovered)); }

  // a target that matches nothing lets go of the ones forced before it, before it throws
  await within(5000, forceState(tab, [{ selector: '#fh', pseudo: 'active' }, { selector: '#no-such', pseudo: 'hover' }]).catch(() => {}), 'forceState thrown');
  ok('forceState lets go of what it forced when a later target throws', await tab.evaluate(`document.querySelector('#fh:active') === null`));
  // what letting go by fetching the document again does not do: restyle what was drawn while forced
  await tab.evaluate(`document.body.insertAdjacentHTML('beforeend', '<style>#fs { color: rgb(0, 0, 0) } #fs:hover { color: rgb(255, 0, 0) }</style><b id="fs">s</b>')`);
  await within(5000, forceState(tab, [{ selector: '#fs', pseudo: 'hover', alone: true }]), 'forceState stale');
  const drawn = await tab.evaluate("getComputedStyle(document.querySelector('#fs')).color");
  await tab.send('DOM.getDocument', { depth: 0 });
  const stale = await tab.evaluate(`[document.querySelector('#fs:hover') === null, getComputedStyle(document.querySelector('#fs')).color]`);
  ok('a state let go by fetching the document again no longer matches, but a style drawn from it stays until restyled', drawn === 'rgb(255, 0, 0)' && stale[0] && stale[1] === 'rgb(255, 0, 0)');
  // releaseStates lets go for real: a rule keyed on an ancestor outside the stage, forced and drawn, computes unforced,
  // released at once or after the document was fetched again
  await tab.evaluate(`document.body.insertAdjacentHTML('beforeend', '<style>#ro #rt { color: rgb(0, 0, 0) } #ro:hover #rt { color: rgb(255, 0, 0) }</style><div id="ro"><main id="rs"><b id="rt">t</b></main></div>')`);
  const colour = () => tab.evaluate(`getComputedStyle(document.querySelector('#rt')).color`);
  const released = [];
  // (and through two wrappers of one tab, as the read cache hands each question its own)
  for (const [refetch, wrap] of [[false, (t) => t], [true, (t) => t], [false, (t) => Object.create(t)]]) {
    await within(5000, forceState(wrap(tab), [{ selector: '#rt', pseudo: 'hover' }]), 'forceState to release');
    const forced = await colour();
    if (refetch) await tab.send('DOM.getDocument', { depth: 0 });
    await within(5000, releaseStates(wrap(tab)), 'releaseStates');
    released.push([forced, await colour(), await tab.evaluate(`document.querySelector('#ro:hover') === null`)]);
  }
  ok('releaseStates lets go of what forceState held: an ancestor\'s rule computes unforced, released at once, after a refetch, or through another wrapper of the tab', released.every(([f, c, gone]) => f === 'rgb(255, 0, 0)' && c === 'rgb(0, 0, 0)' && gone), JSON.stringify(released));

  await within(5000, forceState(tab, [{ selector: '#rt', pseudo: 'hover' }]), 'forceState before navigating');
  await within(10_000, navigate(tab, `${SITE}/late`), 'navigate load, late fetch');
  const atLoad = await tab.evaluate('window.done === true');
  ok('releaseStates after the page that held the states is gone has nothing to let go, and says nothing', (await within(5000, releaseStates(tab).then(() => 'ok', (e) => e.message), 'releaseStates after navigating')) === 'ok');
  await within(10_000, navigate(tab, `${SITE}/late`, { until: 'networkIdle' }), 'navigate networkIdle');
  ok('navigate to networkIdle waits for what the page fetches after load', !atLoad && await tab.evaluate('window.done === true'));

  tab.trouble.push('left over');
  {
    // each page is answered at once, and so is its first script; what it asks for next, or its frame, never is, nor is /never itself
    const PAGE = { '/': '<script src="/came.js"></script><script src="/never"></script>', '/framed': '<iframe src="/never"></iframe>' };
    const held = createServer((q, s) => { if (q.url === '/never') return; s.setHeader('content-type', PAGE[q.url] ? 'text/html' : 'text/javascript'); s.end(PAGE[q.url] ? `<!doctype html>${PAGE[q.url]}` : ''); });
    await new Promise((r) => held.listen(0, '127.0.0.1', r)); const at = `http://127.0.0.1:${held.address().port}`, never = `still waiting for ${at}/never`;
    const late = await within(10_000, failure(navigate(tab, `${at}/`, { timeout: 1500 })), 'navigate to a page one script of which never comes');
    const framed = await within(10_000, failure(navigate(tab, `${at}/framed`, { timeout: 1500 })), 'navigate to a page whose frame never comes');
    // (send()'s own 90 s, short here: the command is sent, and its reply given up)
    const short = { ...tab, send: (m, p) => (m === 'Page.navigate' ? Promise.race([tab.send(m, p), new Promise((_, no) => setTimeout(() => no(new Error(`${m} got no reply`)), 1500))]) : tab.send(m, p)) };
    const silent = await within(10_000, failure(navigate(short, `${at}/never`)), 'navigate to a page that never comes');
    held.closeAllConnections(); held.close(); // (the browser takes no next page while it waits for one)
    const still = await within(10_000, failure(navigate(tab, `${SITE}/shot`, { until: 'no such moment', timeout: 1500 })), 'navigate to a moment that never comes');
    ok('a page that does not load in time says the requests it still waits for, its own, a frame\'s or the page itself, and none where none is open', late?.message === `${at}/ did not reach load in 1.5s: ${never}` && framed?.message === `${at}/framed did not reach load in 1.5s: ${never}`
      && silent?.message === `${at}/never: Page.navigate got no reply: ${never}` && / in 1\.5s: no request of it is still open$/.test(still?.message));
  }
  const refused = await within(10_000, failure(navigate(tab, 'http://127.0.0.1:1/')), 'navigate refused');
  ok('navigate rejects a page that cannot load, and clears trouble first', refused instanceof Error && /ERR_/.test(refused.message) && !tab.trouble.includes('left over'));

  await viewport(tab, 375, 500);
  ok('viewport sets the page size in CSS pixels', JSON.stringify(await tab.evaluate('[innerWidth, innerHeight, devicePixelRatio]')) === '[375,500,1]');

  await media(tab, { 'prefers-color-scheme': 'dark' });
  const dark = await tab.evaluate('matchMedia("(prefers-color-scheme: dark)").matches');
  await media(tab, { 'prefers-color-scheme': 'light' });
  ok('media sets what a media query answers', dark && await tab.evaluate('matchMedia("(prefers-color-scheme: light)").matches'));
  ok('the browser has a mouse on every machine, so a hover rule is measured', await tab.evaluate('["(hover: hover)", "(any-hover: hover)", "(pointer: fine)"].every((q) => matchMedia(q).matches)'));

  { // (2026-12-28: a page whose reader stated no scheme took the machine's, dark every evening, and its reading moved with the hour)
    const night = await launch({ chrome: CHROME, args: ['--force-dark-mode'] });
    try {
      const nt = await attach(await newPage(night.endpoint)), scheme = () => nt.evaluate('matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"'), read = [];
      await within(10_000, navigate(nt, `${SITE}/shot`), 'navigate on a dark machine');
      read.push(await scheme());
      for (const f of [{ 'forced-colors': 'active' }, { 'prefers-reduced-motion': 'reduce' }, { 'prefers-color-scheme': 'dark' }, {}]) { await media(nt, f); read.push(await scheme()); }
      ok('a page on a machine in dark mode is light, other media features set or none, unless its reader says dark', read.join() === 'light,light,light,dark,light', read.join());
    } finally { await night.close(); }
  }

  await within(10_000, navigate(tab, `${SITE}/shot`), 'navigate shot');
  ok('screenshot without a clip is the viewport', JSON.stringify(pngSize(await screenshot(tab))) === '[375,500]');
  ok('screenshot of a clip is the clip, rounded, beyond the viewport too',
    JSON.stringify(pngSize(await screenshot(tab, { x: 0.4, y: 2000, width: 9.8, height: 7 }))) === '[10,7]');

  await tab.evaluate('setTimeout(() => { window.ready = "yes"; }, 300); 1');
  ok('waitFor returns the expression once it is truthy', await within(5000, waitFor(tab, 'window.ready'), 'waitFor') === 'yes');
  const late = await within(5000, failure(waitFor(tab, 'window.never', { timeout: 300 })), 'waitFor timeout');
  ok('waitFor gives up at its timeout, naming what it waited for', late instanceof Error && /window\.never/.test(late.message));

  const win = await within(10_000, newPage(CDP), 'newPage');
  const other = await within(10_000, attach(win), 'attach a window');
  ok('newPage opens a window of its own, attachable', win.id !== page.id && await other.evaluate('1') === 1);
  other.close();

  // a browser that goes away, or stops answering, while a window is asked for fails the call (report aa1e3809: a reader
  // whose Chrome was killed then waited 48 minutes): a stand-in that shakes hands, then closes on the first command or
  // says nothing, and one that never shakes hands
  for (const [how, said] of [['close', /closed the DevTools connection before it had opened a window/], ['mute', /has not opened a window in 0\.4s/], ['deaf', /has not opened it in 0\.4s/]]) {
    const held = new Set();
    const fake = createServer((q, s) => s.end(JSON.stringify({ webSocketDebuggerUrl: `ws://127.0.0.1:${fake.address().port}/x` })));
    fake.on('upgrade', (q, sock) => {
      held.add(sock); sock.on('error', () => {});
      if (how === 'deaf') return;
      sock.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${createHash('sha1').update(`${q.headers['sec-websocket-key']}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64')}\r\n\r\n`);
      sock.on('data', () => { if (how === 'close') sock.destroy(); });
    });
    await new Promise((r) => fake.listen(0, '127.0.0.1', r));
    const e = await failure(within(5000, newPage(`http://127.0.0.1:${fake.address().port}`, { timeout: how === 'close' ? 4000 : 400 }), 'newPage hung'));
    ok(`newPage fails when the browser goes: ${how}`, e instanceof Error && said.test(e.message) && e.code === CHROME_FAULTS.gone);
    for (const s of held) s.destroy(); fake.close();
  }

  { // a browser gone half-way through a command: its kind in the error and leading its message, for a reader in another process
    const b = await launch({ chrome: CHROME }), t = await attach(await pageTarget(b.endpoint)), asked = failure(within(20000, t.evaluate('new Promise(() => {})'), 'the command hung'));
    await b.close();
    const e = await asked;
    ok('a command whose browser goes away fails as the machine\'s fault, by its code', e.code === CHROME_FAULTS.gone && e.message.startsWith(`${CHROME_FAULTS.gone}: the `));
  }

  { // the wait for a target has one ceiling, not one a try (the review of aa1e3809: 30 tries of 90 s each)
    const mute = createServer(() => {}); await new Promise((r) => mute.listen(0, '127.0.0.1', r));
    const e = await failure(within(3000, pageTarget(`http://127.0.0.1:${mute.address().port}`, 30, 400), 'pageTarget hung'));
    ok('pageTarget gives up once, on a browser that never answers', e instanceof Error && /no page target settled/.test(e.message));
    mute.closeAllConnections(); mute.close();
    const half = createServer((q, s) => { if (q.url === '/json/version') s.end(JSON.stringify({ webSocketDebuggerUrl: `ws://127.0.0.1:${half.address().port}/x` })); });
    const socks = new Set(); half.on('upgrade', (q, sock) => {
      socks.add(sock); sock.on('error', () => {});
      sock.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${createHash('sha1').update(`${q.headers['sec-websocket-key']}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64')}\r\n\r\n`);
      const body = Buffer.from(JSON.stringify({ id: 1, result: { targetId: 't' } })); sock.once('data', () => sock.write(Buffer.concat([Buffer.from([0x81, body.length]), body])));
    });
    await new Promise((r) => half.listen(0, '127.0.0.1', r));
    const e2 = await failure(within(3000, newPage(`http://127.0.0.1:${half.address().port}`, { timeout: 400 }), 'newPage hung'));
    ok('newPage gives up once, on a window never listed', e2 instanceof Error && /the window t never appeared/.test(e2.message));
    for (const s of socks) s.destroy(); half.closeAllConnections(); half.close();
  }

  { // newPage's waits share one ceiling: a browser 300 ms slow at each step is refused at 400 ms, never opened at 1.2 s
    const slow = createServer((q, s) => setTimeout(() => s.end(q.url === '/json/version' ? JSON.stringify({ webSocketDebuggerUrl: `ws://127.0.0.1:${slow.address().port}/x` }) : '[{"id":"t"}]'), 300));
    const socks = new Set(); slow.on('upgrade', (q, sock) => {
      socks.add(sock); sock.on('error', () => {});
      setTimeout(() => sock.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${createHash('sha1').update(`${q.headers['sec-websocket-key']}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64')}\r\n\r\n`), 300);
      const body = Buffer.from(JSON.stringify({ id: 1, result: { targetId: 't' } })); sock.once('data', () => setTimeout(() => sock.write(Buffer.concat([Buffer.from([0x81, body.length]), body])), 300));
    });
    await new Promise((r) => slow.listen(0, '127.0.0.1', r));
    const e = await failure(within(5000, newPage(`http://127.0.0.1:${slow.address().port}`, { timeout: 400 }), 'newPage hung'));
    ok('newPage gives its waits one ceiling, not one each', e instanceof Error && !/newPage hung/.test(e.message));
    for (const s of socks) s.destroy(); slow.closeAllConnections(); slow.close();
    // launch's probe of a DevTools that never answers ends with the launch's own limit
    const deaf = createServer(() => {}); await new Promise((r) => deaf.listen(0, '127.0.0.1', r));
    const dir = mkdtempSync(join(tmpdir(), 'test-cdp-')), own = join(dir, 'own'), sh = join(dir, 'chrome');
    writeFileSync(sh, `#!/bin/sh\nmkdir -p "${own}"\necho ${deaf.address().port} > "${own}/DevToolsActivePort"\nexec sleep 30\n`, { mode: 0o755 });
    const e2 = await failure(within(8000, launch({ chrome: sh, profile: own, timeout: 1000 }), 'launch hung'));
    ok('launch gives its probe the time left, not 90 s', e2 instanceof Error && /did not open in 1s/.test(e2.message));
    deaf.closeAllConnections(); deaf.close(); rmSync(dir, { recursive: true, force: true });
  }

  const tabs = pool(CDP);
  const a = await within(10_000, tabs.acquire(), 'acquire');
  const b = await within(10_000, tabs.acquire(), 'acquire a second');
  ok('acquire opens a new window when none is free', a.id !== b.id && !a.reused && !b.reused);
  // code-standard 35: the time zone and the locale are the check's, never the machine's
  const pinned = pool(CDP, { timezone: 'Pacific/Auckland', locale: 'fr-FR' });
  const p = await within(10_000, pinned.acquire(), 'acquire a pinned window');
  const opts = JSON.parse(await p.evaluate('JSON.stringify(Intl.DateTimeFormat().resolvedOptions())'));
  ok('a pool pins the time zone and the locale on every window it opens', opts.timeZone === 'Pacific/Auckland' && /^fr/.test(opts.locale));
  await pinned.discard(p);
  // a window, not a background tab: a background tab never runs a rendering
  // update, so autofocus never happens there and a page measures unfocused
  await within(10_000, navigate(a, `${SITE}/focus`), 'navigate focus');
  ok('an acquired window renders: autofocus has run', await within(5000, waitFor(a, 'document.activeElement.tagName === "H2"', { timeout: 2000 }).catch(() => false), 'autofocus') === true);
  tabs.release(a);
  const again = await within(10_000, tabs.acquire(), 'acquire again');
  ok('a released window is handed out again, marked reused', again === a && again.reused);
  await within(10_000, tabs.discard(b), 'discard');
  // the browser closes a target after it answers (seen on Linux CI), so the list is read until it catches up
  let listed = [];
  for (let t = 0; t < 30; t++) { listed = await (await fetch(`${CDP}/json/list`)).json(); if (!listed.some((x) => x.id === b.id)) break; await new Promise((r) => setTimeout(r, 100)); }
  ok('discard closes the window', !listed.some((t) => t.id === b.id));
  const c = await within(10_000, tabs.acquire(), 'acquire a third');
  tabs.release(c);
  c.close();
  await within(5000, (async () => { while (!c.dead) await new Promise((r) => setTimeout(r, 20)); })(), 'the window to die');
  const fresh = await within(10_000, tabs.acquire(), 'acquire after a death');
  ok('a window that died in the pool is never handed out again', fresh !== c && !fresh.reused);

  await viewport(fresh, 200, 100);
  await within(10_000, navigate(fresh, `${SITE}/paint`, { until: 'DOMContentLoaded' }), 'navigate paint');
  await within(5000, waitFor(fresh, '[...document.images].every((i) => i.currentSrc)'), 'the images to start');
  const t0 = Date.now();
  await within(10_000, paintReady(fresh, 0, 100), 'paintReady');
  ok('paintReady waits for the images inside the clip and not those below it',
    await fresh.evaluate('document.images[0].complete') && Date.now() - t0 < 4000);
  await within(10_000, navigate(fresh, `${SITE}/hang-in-shot`, { until: 'DOMContentLoaded' }), 'navigate hang');
  await within(5000, waitFor(fresh, 'document.images[0].currentSrc'), 'the hanging image to start');
  const t1 = Date.now();
  await within(10_000, paintReady(fresh, 0, 100), 'paintReady on a hanging image');
  ok('paintReady gives up on an image that never arrives, at its cap', Date.now() - t1 >= 4500);

  const pending = tab.evaluate('new Promise(() => {})');
  tab.close();
  const why = await within(5000, pending, 'a pending call after close').then(() => null, (e) => e);
  ok('close rejects a call still waiting, and the session says it is dead',
    why instanceof Error && /closed the DevTools connection/.test(why.message) && tab.dead === why);
  const after = await within(2000, tab.send('Runtime.evaluate', { expression: '1' }), 'a call after close').then(() => null, (e) => e);
  ok('a call made after close rejects at once', after === why);
} finally {
  await browser.close();
  server.close();
}
const gone = await fetch(`${CDP}/json/version`).then(() => false, () => true);
// two checks, not one: a failure under load (bin/land, 2026-11-23) did not say which
const stays = existsSync(PROFILE);
ok(`close stops the browser${stays ? ' (and its profile stayed too)' : ''}`, gone);
ok('close removes its profile', !stays);
{ const dir = mkdtempSync(join(tmpdir(), 'late-chrome-')), late = join(dir, 'chrome'), chrome = (says) => writeFileSync(late, `#!/bin/sh\n${says}\n`, { mode: 0o755 });
  // (it answers after 3 s: never within the first wait, and on the slowest machine within the second)
  chrome('sleep 3; echo Chrome 99.0');
  const first = chromeVersion(late, 1000), second = chromeVersion(late, 1000, 120_000);
  chrome(`printf x >> ${dir}/asked; exit 1`); const broken = chromeVersion(late, 120_000, 120_000), asks = readFileSync(join(dir, 'asked'), 'utf8');
  const after = (miss) => { rmSync(join(dir, 'once'), { force: true }); chrome(`[ -e ${dir}/once ] || { : > ${dir}/once; ${miss}; }; echo Chrome 98.0`); return chromeVersion(late).trim(); };
  const again = [after('exit 1'), after('exit 0')];
  rmSync(dir, { recursive: true, force: true });
  ok('a Chrome too slow to say its version, failing or silent at first, is asked once more, for a minute; one that never gives it is not asked a third time', first === '' && second.trim() === 'Chrome 99.0' && broken === '' && asks === 'xx' && again.every((v) => v === 'Chrome 98.0') && VERSION_WAITS.join() === '10000,60000'); }
console.log(`\n${n} passed`);
process.exit(0);
