#!/usr/bin/env node
// node tools/snapshot/test-mcp-bridge.mjs — a run of mcp.mjs through the Desktop Bridge: its calls in order, the service it
// goes through and the file it claims (the code it sends and the payload read back are test-mcp.mjs's)
import { FORGET, bridged, CLEANUP, holdersCode, readSettled, onInterrupt, serviceForRun, claimFile, CLAIM, BEAT, RELEASE, HOLDS, REMOTE_CALL } from './mcp.mjs';
import { plan, kept } from './fixtures/mcp-plan.mjs';
import { gives, always } from '../shared/fixtures/answers.mjs';
import { ok, passed } from '../component-contract/fixtures/cases.mjs';

// 2026-11-30: the run in parts through the Desktop Bridge: the plan, then each call of it in order, each holder kept
// for the REST read; a call that leaves no holder, or fails, removes the temporary page and stops the run
{
  const plan = [{ index: 0, name: 'Page', sets: [{ id: '1:1', walks: 3 }] }, { index: 1, name: 'Other', sets: [{ id: '2:1', walks: 498 }] }];
  const ran = [];
  const polled = (code) => /getSharedPluginData\("toolkit\.snapshot", 'run'\)|'run'\) ===/.test(code) && !/^globalThis/.test(code);
  // (a store call's kept part answers as the plugin's does, no holder, and is no call of the run's order: the walk is
  // past the cap, 2026-12-11)
  const exec = (fail) => async (code, what) => { if (polled(code)) return []; if (kept(what)) return { kept: what }; ran.push(what); if (code === CLEANUP) return { removed: 1 }; if (/componentSets/.test(code) && what === 'the plan') return plan; if (fail && ran.length === fail) throw new Error('bridge gave up'); return { holder: `H${ran.length}` }; };
  { // the walk of what the components bind, stopped for its time, is made again at once until it finishes; a store
    // call's kept parts leave no holder (48e118c8, 98baaee8)
    const said = [];
    let left = 2;
    await bridged(async (code, what) => { if (polled(code)) return []; said.push(what); if (what === 'the plan') return plan; if (/^what the components bind/.test(what)) return left ? { handed: 1, more: true, at: 3 - left--, of: 3 } : { handed: 2 }; return { holder: 'H' }; }, {}, { run: 'RB' });
    ok('bridged: a walk of what the components bind stopped for its time is made again, saying where it takes up, until it finishes, then the tokens call', said.filter((w) => !/kept for the last/.test(w)).slice(0, 5).join(' | ') === 'the plan | what the components bind | what the components bind, from component 2 of 3 | what the components bind, from component 3 of 3 | tokens', said.join(' | '));
    const kept = [];
    await bridged(async (code, what) => { if (polled(code)) return []; kept.push(what); if (what === 'the plan') return plan; if (/kept for the last/.test(what)) return { kept: '1 of 2' }; return /bind/.test(what) ? { handed: 0 } : { holder: 'H' }; }, { iconPages: `^(${Array.from({ length: 400 }, (_, i) => `Icons ${i}`).join('|')})$` }, { run: 'RK' });
    ok('…and a store call in parts is made part by part, the kept ones leaving no holder', kept.filter((w) => /storing the walk/.test(w)).length >= 2, kept.join(' | '));
  }
  { // review: a bound call that made no progress (its handover lost) leaves the tokens call to walk for itself, never
    // stops the run; a store call's kept part that times out fails at once, never waited on for a holder it never writes
    const said = [];
    await bridged(async (code, what) => { if (polled(code)) return []; said.push(what); if (what === 'the plan') return plan; if (/^what the components bind/.test(what)) return { handed: 1, more: true, at: 1, of: 3 }; return { holder: 'H' }; }, {}, { run: 'RN' });
    ok('bridged: a walk of what the components bind that takes up nowhere further is left, and the tokens call follows', said.filter((w) => /bind/.test(w)).length === 2 && said.includes('tokens'), said.join(' | '));
    const waits = [];
    const big = { iconPages: `^(${Array.from({ length: 400 }, (_, i) => `Icons ${i}`).join('|')})$` };
    const e = await bridged(async (code, what) => { if (polled(code)) { waits.push(what); return []; } if (what === 'the plan') return plan; if (/kept for the last/.test(what)) throw new Error('plugin_timeout'); return /bind/.test(what) ? { handed: 0 } : code === CLEANUP ? {} : { holder: 'H' }; }, big, { run: 'RT', sleep: async () => {}, every: 1, within: 10 }).then(() => null, (x) => x);
    ok('…and a store call\'s kept part that times out fails at once, with no wait for a holder', e && /plugin_timeout/.test(e.message) && !waits.length, `${e && e.message}; ${waits.join(' | ')}`);
  }
  const holders = await bridged(exec(0));
  ok('bridged: the plan, then the walk handed over, the tokens call and each part in order, their holders returned (none for the walk) and the page left for the read',
    JSON.stringify(holders) === JSON.stringify(['H3', 'H4', 'H5', 'H6']) && ran[0] === 'the plan' && ran[1] === 'what the components bind' && ran[2] === 'tokens' && ran[5] === REMOTE_CALL && ran.length === 6 && !ran.includes('cleanup'));
  ran.length = 0;
  const failed = await bridged(exec(3)).then(() => null, (e) => e);
  ok('…a call that fails removes the temporary page and stops the run, saying why', failed && /bridge gave up/.test(failed.message) && ran.at(-1) === 'cleanup' && ran.length === 4);
  ran.length = 0;
  const empty = await bridged(async (code, what) => { if (polled(code)) return []; if (kept(what)) return { kept: what }; ran.push(what); return code === CLEANUP ? {} : what === 'the plan' ? plan : {}; }).then(() => null, (e) => e);
  ok('…and so does one that leaves no holder', empty && /left no holder/.test(empty.message) && ran.at(-1) === 'cleanup');
  ran.length = 0;
  const outlasted = await bridged(async (code, what) => { if (polled(code)) return []; if (kept(what)) return { kept: what }; ran.push(what); if (what === 'what the components bind') throw new Error('plugin_timeout'); return what === 'the plan' ? plan : code === CLEANUP ? {} : { holder: `H${ran.length}` }; });
  ok('…a walk handed over that outlasts the bridge is passed: the tokens call walks for itself, nothing waits for a holder', JSON.stringify(outlasted) === JSON.stringify(['H3', 'H4', 'H5', 'H6']) && ran[2] === 'tokens' && !ran.includes('cleanup'), JSON.stringify(ran));
  // each call says its run and its name to the holder it writes (on the global: a part runs the stored walk as a new
  // Function), and the holder the walk writes takes it
  { const sent = []; await bridged(async (code, what) => { if (!kept(what)) sent.push(code); return what === 'the plan' ? plan : { holder: 'H' }; }, {}, { run: 'R1' });
    ok('…each call is told its run and name, and the holder code stamps them', sent[2].startsWith('globalThis.__RUN = "R1 tokens";') && sent.slice(1).every((c) => c.startsWith('globalThis.__RUN = "R1 ')) && /setSharedPluginData\('toolkit\.snapshot', 'run', __tag\)/.test(sent[2]) && /\} finally \{ delete globalThis\.__RUN; \}$/.test(sent[2])
      // (the tag taken as the call begins, before the walk, wherever a holder is written (a later part runs the stored
      // walk): a straggler from a run given up on stamps its own)
      && sent.slice(1).filter((c) => c.includes('__holder')).length === 2 && sent.slice(1).filter((c) => c.includes('__holder')).every((c) => { const at = c.indexOf("const __tag = typeof globalThis.__RUN"); return at > 0 && at < c.indexOf('figma.skipInvisibleInstanceChildren') && !/setSharedPluginData\([^)]*globalThis\.__RUN/.test(c); })
      && holdersCode('R1 tokens').includes('"R1 tokens"'), sent.map((c) => c.slice(0, 40)));
    // (each call, wrapped to clear the tag after, still parses as the body the bridge runs)
    const AsyncFunction = (async () => {}).constructor;
    ok('…and each wrapped call still parses', sent.slice(1).every((c) => { try { new AsyncFunction(c); return true; } catch (e) { console.error(e.message); return false; } })); }
  // a part that timed out (the bridge's plugin_timeout, or the plugin's own "timed out") may still be writing: its
  // holder waited for by its run and name, each read short, the wait bounded by the clock; else the page kept
  const slow = (lands, why = 'plugin_timeout: the code may still be running') => { const seen = []; let polls = 0; return { seen, exec: async (code, what, timeout) => { seen.push([what, timeout]);
    if (polled(code)) return ++polls >= lands && code.includes('"R tokens"') ? ['LATE'] : [];
    if (code === CLEANUP) return {}; if (what === 'the plan') return plan; if (what === 'tokens') throw new Error(why); return { holder: `H${seen.length}` }; } }; };
  let clock = 0; const naps = [], sleep = async (ms) => { naps.push(ms); clock += ms; }, now = () => clock;
  const waited = slow(3), got = await bridged(waited.exec, {}, { run: 'R', within: 60000, every: 15000, poll: 20000, sleep, now });
  ok('…a part that outlasts the bridge is waited for, its holder found by its run and name, each read short',
    got[0] === 'LATE' && got.length === 4 && naps.length === 2 && !waited.seen.some(([w]) => w === 'cleanup') && waited.seen.filter(([w]) => /waiting/.test(w)).every(([, t]) => t === 20000), JSON.stringify({ got, naps, seen: waited.seen }));
  const own = slow(1, 'Execution timed out after 600000ms'), mine = await bridged(own.exec, {}, { run: 'R', sleep, now });
  ok('…the plugin\'s own time-out too', mine[0] === 'LATE');
  clock = 0; naps.length = 0;
  // (a read that hangs to its own timeout still ends the wait on the clock)
  const never = slow(99), slowExec = async (code, what, t) => { if (polled(code)) clock += 20000; return never.exec(code, what, t); };
  const lost = await bridged(slowExec, {}, { run: 'R', within: 60000, every: 15000, sleep, now }).then(() => null, (e) => e);
  ok('…one that never leaves one keeps the page within the time, saying how to remove it', lost && lost.kept && /mcp\.mjs cleanup/.test(lost.message) && !never.seen.some(([w]) => w === 'cleanup') && clock <= 60000 + 20000, JSON.stringify({ clock, m: lost && lost.message }));
  // the REST read right after the last part: Figma's copy may lag the bridge's writes
  let tries = 0; naps.length = 0;
  const settled = await readSettled(async () => { if (++tries < 3) throw new Error('1:2 is not in the file: run the script again'); return 'payload'; }, { within: 120000, every: 5000, sleep });
  ok('readSettled: a holder not yet in Figma\'s copy is read again, longer each time', settled === 'payload' && naps.join() === '5000,10000');
  naps.length = 0;
  const gave = await readSettled(async () => { throw new Error('1:2 is not in the file'); }, { within: 120000, every: 5000, sleep }).then(() => null, (e) => e);
  const other = await readSettled(async () => { throw new Error('Figma answered 403'); }, { sleep: async () => { throw new Error('slept'); } }).then(() => null, (e) => e);
  ok('…until the whole time is spent, and any other failure at once', gave && /not in the file/.test(gave.message) && naps.reduce((a, b) => a + b, 0) === 120000 && other && /403/.test(other.message), naps);
  // Ctrl-C: the page removed, then the exit
  { const hooks = {}, events = []; const proc = { on: (e, f) => { hooks[e] = f; }, off: (e) => { delete hooks[e]; }, exit: (c) => events.push(`exit ${c}`) };
    const off = onInterrupt(async () => { events.push('cleanup'); }, proc);
    await hooks.SIGINT();
    ok('onInterrupt: Ctrl-C removes the temporary page, then exits', events.join() === 'cleanup,exit 130');
    off(); ok('…and is removed once the run is done', !hooks.SIGINT); }
}
{ // serviceForRun: the library's own service if one runs, else one started for the run, its file waited for
  const fake = () => { const ev = []; return { ev, start: async () => { ev.push('start'); return { port: 9229, data: '/tmp/x', stop: async () => ev.push('stop') }; } }; };
  const own = { port: 9225, data: '/p/audit' };
  let f = fake(), r = await serviceForRun({ find: () => own, start: f.start, files: gives([]), fileKey: 'K' });
  await r.stop();
  ok('serviceForRun: the library\'s own service is used, nothing started or stopped', r.svc === own && f.ev.length === 0);
  f = fake(); let polls = 0;
  r = await serviceForRun({ find: always(null), start: f.start, files: async () => (++polls >= 3 ? ['K'] : []), fileKey: 'K', sleep: async () => {} });
  ok('…none running: one started, its port and folder handed on, once the file connects', f.ev.join() === 'start' && r.svc.port === 9229 && r.svc.data === '/tmp/x' && polls === 3);
  await r.stop(); ok('…and stopped by the run', f.ev.join() === 'start,stop');
  f = fake(); let t = 0, err = null;
  try { await serviceForRun({ find: always(null), start: f.start, files: gives([]), fileKey: 'K', wait: 3, now: () => t++, sleep: async () => {} }); } catch (e) { err = e; }
  ok('…a file that never connects: the started service stopped once, the error naming the file', err && /K did not connect/.test(err.message) && f.ev.join() === 'start,stop');
  err = null;
  try { await serviceForRun({ find: always(null), start: async () => { throw new Error('no free port'); }, files: gives([]), fileKey: 'K' }); } catch (e) { err = e; }
  ok('…a service that cannot start: said, nothing to stop', err && /none could be started for the run: no free port/.test(err.message));
  f = fake(); const near = { port: 9225, data: '/other/audit' };
  r = await serviceForRun({ find: always(null), connected: async () => near, start: f.start, files: gives([]), fileKey: 'K' });
  ok('…none of its own but one the file is connected to: that one, nothing started (the plugin never dials a new one)', r.svc === near && f.ev.length === 0);
  // (a worktree's run: the library's service runs the main checkout, supervised, which every call would refuse)
  f = fake(); const main = { port: 9232, data: '/p/audit', server: '/main/tools/figma-audit/server.mjs' }; let said = null;
  r = await serviceForRun({ find: always(main), ours: (s) => s !== main, start: f.start, files: async () => ['K'], fileKey: 'K', say: (port, other) => { said = [port, other]; } });
  ok('…the library\'s service another checkout runs: passed over, left running, one started beside it and named', r.svc.port === 9229 && f.ev.join() === 'start' && said[0] === 9229 && said[1] === main);
  await r.stop(); ok('…and only the started one stopped', f.ev.join() === 'start,stop');
  f = fake(); said = null; const dialled = { port: 9226, data: '/q/audit' };
  r = await serviceForRun({ find: always(main), ours: async (s) => s !== main, connected: async () => dialled, start: f.start, files: gives([]), fileKey: 'K', say: (...a) => { said = a; } });
  ok('…passed over, with one of ours the file is already connected to: that one used, nothing started, both said', r.svc === dialled && f.ev.length === 0 && said[0] === null && said[1] === main && said[2] === dialled);
  const { ours } = await import('../figma-audit/services.mjs');
  const HERE_SERVER = new URL('../figma-audit/server.mjs', import.meta.url).pathname;
  const http = await import('node:http');
  // (a service the listing cannot name the script of, asked which checkout it runs, as call() asks)
  const elsewhere = http.createServer((q, res) => res.end(JSON.stringify({ root: '/main', data: '/p/audit' })));
  await new Promise((ok2) => elsewhere.listen(0, '127.0.0.1', ok2));
  const unnamed = await ours({ port: elsewhere.address().port, data: '/p/audit' });
  elsewhere.close();
  ok('ours: a service of this checkout\'s script; never another checkout\'s; one the listing cannot name asked, and another checkout\'s answer is not ours', (await ours({ server: HERE_SERVER })) && !(await ours({ server: '/main/tools/figma-audit/server.mjs' })) && unnamed === false);
}
{ // connectedService: a running service of this checkout every file is connected to, a run's own last
  const { connectedService } = await import('../figma-audit/services.mjs');
  const SERVER = new URL('../figma-audit/server.mjs', import.meta.url).pathname;
  const list = () => [
    { port: 1, data: '/a', server: SERVER, transient: true },
    { port: 2, data: '/b', server: '/elsewhere/server.mjs' },
    { port: 3, data: '/c', server: SERVER },
    { port: 4, data: '/d', server: SERVER },
    { port: 5, data: '/e', server: SERVER, test: true },
  ];
  const files = { 1: ['K', 'L'], 2: ['K', 'L'], 3: ['K'], 4: ['K', 'L'], 5: ['K', 'Z'] };
  const status = async (s) => ({ files: files[s.port].map((fileKey) => ({ fileKey })) });
  ok('connectedService: the first of this checkout\'s services holding every file, a run\'s own after it, never another checkout\'s', (await connectedService(['K', 'L'], { list, status })).port === 4);
  ok('…a run\'s own (transient) holding the files, and no other: borrowed', (await connectedService(['K', 'L'], { list: () => list().filter((x) => x.port !== 4), status })).port === 1);
  ok('…none holding them all, a test\'s own service never counted: null', (await connectedService(['K', 'Z'], { list, status })) === null);
  const slow = async (x) => { if (x.port === 3) throw new Error('refused'); await new Promise((r) => setTimeout(r, x.port === 4 ? 40 : 0)); return { files: ['K', 'L'].map((fileKey) => ({ fileKey })) }; };
  const list2 = () => [...list().slice(0, 4), { port: 6, data: '/f', server: SERVER }];
  ok('…asked all at once, the first in list order holding every file wins, never the first to answer; one refusing skipped', (await connectedService(['K', 'L'], { list: list2, status: slow })).port === 4);
  const { statusOf } = await import('../figma-audit/services.mjs');
  const http = await import('node:http');
  const mute = http.createServer(() => {}); await new Promise((ok2) => mute.listen(0, '127.0.0.1', ok2));
  let said = null; const t0 = Date.now();
  try { await Promise.race([statusOf({ port: mute.address().port }, { timeout: 200 }), new Promise((_, no) => setTimeout(() => no(new Error('hung')), 2000).unref())]); } catch (e) { said = e.message; }
  mute.close();
  ok('statusOf with a timeout gives up on a service that takes the connection and never answers', /no answer/.test(said || '') && Date.now() - t0 < 2000);
}
{ // a --cloud run's kept parts and answers are cleared at its end, nothing else of the namespace
  const pd = { 'part abc': 'code', 'answer r1 0': 'x', 'to-figma-running': '1' };
  new Function('figma', FORGET)({ root: { getSharedPluginDataKeys: () => Object.keys(pd), setSharedPluginData: (ns, k, v) => { pd[k] = v; } } });
  ok('FORGET clears the cloud\'s kept parts and answers in the run\'s file, and nothing else (review 2026-12-07)', pd['part abc'] === '' && pd['answer r1 0'] === '' && pd['to-figma-running'] === '1');
}
{ // claimFile: one run at a time in a file, on the drawing's own marker
  const pd = {}; const figma = { root: { getSharedPluginData: (ns, k) => pd[k] || '', setSharedPluginData: (ns, k, v) => { pd[k] = v; } } };
  const run = (code) => new Function('figma', code)(figma);
  const exec = async (code) => run(code);
  const release = await claimFile(exec, { token: 111, every: 1e9 });
  ok('claimFile: a free file is claimed under the run\'s token, beat at once', pd['to-figma-running'] === '111' && +pd['to-figma-beat'] > 0);
  let said = null; try { await claimFile(exec, { token: 222, every: 1e9 }); } catch (e) { said = e.message; }
  ok('…a second run while the first beats is refused, said to wait', /still running in this file.*wait for it/.test(said || '') && pd['to-figma-running'] === '111');
  pd['to-figma-beat'] = '1'; run(BEAT(222));
  ok('…another run\'s beat changes nothing', pd['to-figma-beat'] === '1');
  run(BEAT(111)); ok('…the holder\'s beat counts', +pd['to-figma-beat'] > 1);
  let threw = null; try { run(HOLDS(222)); } catch (e) { threw = e.message; }
  ok('…a part of a run that lost the file stops before writing', /took this file/.test(threw || ''));
  { // a part beats as it starts, and sets no timer: a timer inside a cloud call broke it (2026-12-07)
    let timers = 0; const was = globalThis.setInterval; globalThis.setInterval = () => { timers++; return 7; };
    try { pd['to-figma-beat'] = '1'; run(HOLDS(111)); } finally { globalThis.setInterval = was; }
    ok('…a part of the holder beats as it starts, and sets no timer inside the call', +pd['to-figma-beat'] > 1 && timers === 0 && !('__BEAT' in globalThis));
  }
  { // the claim lapses after LAPSE, longer than a cloud call can run (about 200 s): a run silent through one call keeps the file
    const { LAPSE } = await import('../component-contract/cloud-draw.mjs');
    pd['to-figma-running'] = '111'; pd['to-figma-beat'] = String(Date.now() - 210000);
    let kept = null; try { await claimFile(exec, { token: 333, every: 1e9 }); } catch (e) { kept = e.message; }
    ok('…a run silent through a call of 210 s still holds the file', LAPSE > 200000 && /still running/.test(kept || '') && pd['to-figma-running'] === '111');
    pd['to-figma-beat'] = String(Date.now() - LAPSE - 1000); const r3 = await claimFile(exec, { token: 333, every: 1e9 }); await r3();
    ok('…and past the lapse the file is taken', pd['to-figma-running'] === '' || pd['to-figma-running'] === '333');
    pd['to-figma-running'] = '111'; pd['to-figma-beat'] = String(Date.now());
  }
  { // a run's own clearing (`forget`) runs as it lets the file go, while it still holds it; a claim refused clears nothing
    const order = []; const ex2 = async (code, what) => { order.push(what); return run(code); };
    pd['to-figma-running'] = ''; const r6 = await claimFile(ex2, { token: 666, every: 1e9, forget: 'return 1;' }); await r6();
    ok('claimFile: forget runs at release, before the file is let go (review round 2)', order.join() === 'the file,forget,release', order);
    pd['to-figma-running'] = String(Date.now()); pd['to-figma-beat'] = String(Date.now()); order.length = 0;
    try { await claimFile(ex2, { token: 667, every: 1e9, forget: 'return 1;' }); } catch { /* refused */ }
    ok('…and a claim refused runs no forget', order.join() === 'the file', order); pd['to-figma-running'] = '';
  }
  { // one beat at a time: behind a slow call the ticks are skipped, never queued
    let beats = 0, free; const slow = async (code) => { if (code === BEAT(555)) { beats++; await new Promise((ok2) => { free = ok2; }); return 1; } return run(code); };
    pd['to-figma-running'] = ''; const r5 = await claimFile(slow, { token: 555, every: 20 });
    await new Promise((ok2) => setTimeout(ok2, 150));
    ok('claimFile: behind a beat that has not answered, the ticks are skipped, never queued (40 deep behind a cloud part, review 2026-12-07)', beats === 1, beats);
    free(); await new Promise((ok2) => setTimeout(ok2, 60)); const after = beats; free && free(); await r5();
    ok('…and beats again once it answers', after >= 2, after);
  }
  await release();
  ok('…released, the file is free again', pd['to-figma-running'] === '');
  pd['to-figma-running'] = String(Date.now() - 300000); pd['to-figma-beat'] = String(Date.now() - 300000);
  const r2 = await claimFile(exec, { token: 333, every: 1e9 });
  ok('…a run silent past the lapse is taken as stalled and the file claimed', pd['to-figma-running'] === '333');
  pd['to-figma-running'] = '999'; await r2();
  ok('…a release never clears a newer run\'s claim', pd['to-figma-running'] === '999');
  pd['to-figma-running'] = String(Date.now()); pd['to-figma-beat'] = String(Date.now());
  ok('…the drawing\'s own marker, set by a drawing, refuses a snapshot', (run(CLAIM(444)) || {}).refused !== undefined && run(RELEASE(444)) === 1);
  { // a drawing by code from before the move to shared plugin data holds the file under the private keys: still held
    const priv = { 'to-figma-running': String(Date.now()), 'to-figma-beat': String(Date.now()) };
    const old = { root: { ...figma.root, getPluginData: (k) => priv[k] || '' } };
    pd['to-figma-running'] = '';
    ok('…a drawing that holds the file under the old private keys refuses a snapshot too', (new Function('figma', CLAIM(555))(old) || {}).refused !== undefined && pd['to-figma-running'] === '');
    const cloud = { root: { ...figma.root, getPluginData: () => { throw new Error('figma.getPluginData is not supported in this host runtime'); } } };
    ok('…and where private plugin data is refused (the cloud), the claim is taken on the shared keys', (new Function('figma', CLAIM(556))(cloud) || {}).ok === true && pd['to-figma-running'] === '556');
    pd['to-figma-running'] = String(Date.now()); pd['to-figma-beat'] = String(Date.now());
  }
  // the drawing reads the same keys and the same lapse (to-figma's BEFORE): a rename there fails here
  const { BEFORE } = await import('../component-contract/to-figma.mjs');
  const before = BEFORE('X');
  ok('…to-figma\'s own claim reads the same marker, beat and lapse', before.includes("getSharedPluginData(\"toolkit.roundtrip\", 'to-figma-running')") && before.includes("getSharedPluginData(\"toolkit.roundtrip\", 'to-figma-beat')") && before.includes('< 240000') && CLAIM(1).includes('< 240000'));
  // the beat fires while held and never after release
  pd['to-figma-running'] = ''; const calls = [];
  const rel = await claimFile(async (code) => { calls.push(code); return run(code); }, { token: 555, every: 10 });
  await new Promise((r) => setTimeout(r, 150)); await rel(); const n0 = calls.length;
  await new Promise((r) => setTimeout(r, 40));
  ok('…the beat runs while held and stops at release', calls.filter((c) => c === BEAT(555)).length >= 2 && calls.length === n0 && rel.token === 555);
  // bridged puts the guard first in every part
  const sent = [];
  await bridged(async (code, what) => { sent.push(code); if (what === 'the plan') return plan; return { holder: '1:1' }; }, {}, { guard: '/*G*/' });
  ok('bridged: each part begins with the guard it is given', sent.length > 2 && sent.slice(1).every((c) => c.startsWith('/*G*/')));
}
passed();
