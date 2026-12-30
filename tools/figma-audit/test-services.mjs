// node tools/figma-audit/test-services.mjs — the bridge's guards in the one client (services.mjs), against fake
// services and a lock folder of the test's own: one call at a time per file, across processes and within one, a ping
// beside a held call; a call allowed past LONG_MS refused unless it says why, and one that ran past it said; a long job
// in batches taken up from its state file after the plugin dropped, never retried in a loop; and no service started
// while a running one holds the file. The Desktop Bridge dropped many times on 2026-12-12 over all three.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { figmaExec, figmaBatches, connectedService, ensureServiceFor, LONG_MS, letGo } from './services.mjs';
import { freePort } from '../shared/free-port.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const SERVER = path.join(HERE, 'server.mjs');
let n = 0;
const ok = (name, cond, why = '') => { n++; assert.ok(cond, `${name}${why ? `\n${why}` : ''}`); console.log('ok', name); };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'test-services-'));
const lockDir = path.join(dir, 'locks');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// a fake service: answers /checkout as this checkout's, and /exec after `delay` ms, counting the calls in flight
function fake({ delay = 600 } = {}) {
  const s = { now: 0, most: 0, execs: [], requests: [], delay };
  s.server = http.createServer((req, res) => {
    let body = ''; req.on('data', (c) => { body += c; });
    req.on('end', async () => {
      s.requests.push(req.url);
      if (req.url === '/checkout') return res.end(JSON.stringify({ root: ROOT, data: null }));
      if (req.url !== '/exec') { res.statusCode = 404; return res.end('{}'); }
      const j = JSON.parse(body);
      s.now++; s.most = Math.max(s.most, s.now); s.execs.push({ code: j.code, at: Date.now(), does: j.does, asked: j.asked, leaves: j.leaves });
      await wait(j.timeout <= 10000 ? 50 : s.delay);
      s.now--;
      res.end(JSON.stringify({ ok: true, result: { success: true, result: j.code } }));
    });
  });
  return new Promise((r) => s.server.listen(0, '127.0.0.1', () => { s.port = s.server.address().port; r(s); }));
}

try {
  // 1. one call at a time per file, within one process: the second runs once the first has answered
  {
    const f = await fake();
    const svc = { port: f.port };
    const both = await Promise.all([figmaExec(svc, 'FILE-A', 'one', 20000, { lockDir, say: () => {} }), figmaExec(svc, 'FILE-A', 'two', 20000, { lockDir, say: () => {} })]);
    ok('two calls to one file from one process run one after the other', f.most === 1 && both.join() === 'one,two', `most in flight ${f.most}`);
    // what a call says it does, and who asked for a write, reach the service as the caller gave them (draw-target.mjs sendRefusal)
    await figmaExec(svc, 'FILE-A', 'says', 5000, { lockDir, say: () => {}, does: 'writes', asked: 'the person', leaves: 'a page' });
    ok('what a call does is sent as its caller said, and nothing is said for one that did not', f.execs.at(-1).does === 'writes' && f.execs.at(-1).asked === 'the person' && f.execs.at(-1).leaves === 'a page' && f.execs[0].does === undefined && f.execs[0].asked === undefined, JSON.stringify(f.execs));
    f.most = 0;
    await Promise.all([figmaExec(svc, 'FILE-A', 'three', 20000, { lockDir, say: () => {} }), figmaExec(svc, 'FILE-B', 'four', 20000, { lockDir, say: () => {} })]);
    ok('calls to two files run side by side', f.most === 2, `most in flight ${f.most}`);
    f.most = 0;
    // a ping (PING_MS or less) is never held up behind the call it keeps alive (to-figma drawRun's HEARD)
    f.delay = 5000; // (held long enough that a slow machine's ping still answers inside it)
    const held = figmaExec(svc, 'FILE-A', 'held', 20000, { lockDir, say: () => {} });
    // (the ping is sent once the held call is in flight, not after a guessed wait: 150 ms was too short on a slow runner)
    for (const end = Date.now() + 10000; f.now < 1 && Date.now() < end;) await wait(10);
    ok('…the held call is in flight before the ping is sent', f.now === 1, `in flight ${f.now}`);
    // (it answered while the held call was still in flight: ended before it, by order rather than by a clock)
    await figmaExec(svc, 'FILE-A', 'ping', 5000, { lockDir, say: () => {} });
    const beside = f.now === 1;
    await held; f.delay = 600;
    ok('a ping runs beside a held call to the same file', beside && f.most === 2, `held still in flight at the ping's answer: ${beside}, most ${f.most}`);
    f.server.close();
  }

  // 2. one call at a time per file, across processes: a second process waits and says once whom for
  {
    const f = await fake({ delay: 1500 });
    const svc = { port: f.port };
    const first = figmaExec(svc, 'FILE-X', 'first', 20000, { lockDir, say: () => {}, who: 'the first caller' });
    for (let i = 0; i < 50 && !f.execs.length; i++) await wait(50);
    const code = `const { figmaExec } = await import(${JSON.stringify(path.join(HERE, 'services.mjs'))}); console.log('result ' + await figmaExec({ port: ${f.port} }, 'FILE-X', 'second', 20000, { lockDir: ${JSON.stringify(lockDir)}, say: (m) => console.log(m), who: 'the second caller' }));`;
    const child = spawn(process.execPath, ['--input-type=module', '-e', code], { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = ''; child.stdout.on('data', (d) => { out += d; }); child.stderr.on('data', (d) => { out += d; });
    const rc = await new Promise((r) => child.on('close', r));
    await first;
    const waits = out.split('\n').filter((l) => /waiting for/.test(l));
    ok('a second process\'s call to the same file waits for the first, never sent beside it', rc === 0 && f.most === 1 && /result second/.test(out) && f.execs[1].at - f.execs[0].at >= 1400, `rc ${rc}, most ${f.most}\n${out}`);
    ok('…saying once whom it waits for', waits.length === 1 && /the first caller/.test(waits[0]), out);
    // released however the call ends: a call that throws lets the file go
    f.server.close();
    const gone = { port: f.port };
    await figmaExec(gone, 'FILE-X', 'x', 20000, { lockDir, within: 0, say: () => {} }).catch(() => {});
    const g = await fake();
    const t = Date.now(); await figmaExec({ port: g.port }, 'FILE-X', 'after', 20000, { lockDir, say: () => {} });
    ok('a call that threw let its file\'s lock go', Date.now() - t < 1500, `${Date.now() - t} ms`);
    g.server.close();
  }

  // 3. long calls are explicit
  {
    const f = await fake({ delay: 50 });
    const svc = { port: f.port };
    const refused = await figmaExec(svc, 'FILE-L', 'big', 600000, { lockDir, say: () => {}, who: 'a tool' }).then(() => null, (e) => e.message);
    ok('a call allowed past LONG_MS is refused without `long`, before anything is sent', refused && /over the 120 s budget/.test(refused) && /a tool/.test(refused) && !f.execs.length, refused);
    ok('…and let through with its reason', (await figmaExec(svc, 'FILE-L', 'big', 600000, { lockDir, say: () => {}, long: 'a test' })) === 'big');
    const said = []; let t = 0;
    await figmaExec(svc, 'FILE-L', 'slow', 30000, { lockDir, say: (m) => said.push(m), who: 'a slow tool', now: () => (t += 70000) });
    ok('a call that ran past LONG_MS is said once, naming its caller', said.length === 1 && /a slow tool/.test(said[0]) && /over the 120 s budget/.test(said[0]), JSON.stringify(said));
    ok('the budget is two minutes', LONG_MS === 120000);
    f.server.close();
  }

  // 4. a long job in batches: stopped where the plugin dropped, taken up there from its state file
  {
    const state = path.join(dir, 'batches', 'state.json');
    const items = Array.from({ length: 10 }, (_, i) => i + 1);
    const sent = [];
    const dropping = async (svc, key, code) => { sent.push(code); if (sent.length === 3) throw new Error('wrong_file_not_open'); return JSON.parse(code).map((x) => x * 10); };
    let saved = 0;
    const err = await figmaBatches({ port: 1 }, 'FILE-S', { items, size: 3, code: (b) => JSON.stringify(b), state, say: () => {}, fresh: async () => { saved++; }, exec: dropping }).then(() => null, (e) => e);
    ok('a batch that fails stops the run, says where and to resume with the same command', err && /batch 3 of 4/.test(err.message) && /resume with the same command/.test(err.message) && /Desktop Bridge dropped/.test(err.message), err && err.message);
    ok('…never trying it again in a loop', sent.length === 3, `${sent.length} calls`);
    ok('…its progress kept in the state file', JSON.parse(fs.readFileSync(state, 'utf8')).results.length === 2);
    const again = [];
    const r = await figmaBatches({ port: 1 }, 'FILE-S', { items, size: 3, code: (b) => JSON.stringify(b), state, say: () => {}, fresh: async () => { saved++; }, exec: async (s, k, code, per) => { again.push({ code, per }); return JSON.parse(code).map((x) => x * 10); } });
    ok('a call before the first batch is made once: never again by the run that takes it up', saved === 1, String(saved));
    await figmaBatches({ port: 1 }, 'FILE-S', { items: [], size: 3, code: (b) => JSON.stringify(b), state: path.join(dir, 'none.json'), say: () => {}, fresh: async () => { saved++; }, exec: async () => 0 });
    ok('…nor by a run with nothing to do', saved === 1, String(saved));
    ok('run again, it takes up at the batch that failed', again.map((x) => x.code).join('|') === '[7,8,9]|[10]', JSON.stringify(again));
    ok('…returns every batch\'s result in order, and removes its state file', JSON.stringify(r.flat()) === JSON.stringify(items.map((x) => x * 10)) && !fs.existsSync(state), JSON.stringify(r));
    ok('…each batch allowed a time under the budget', again.every((x) => x.per <= LONG_MS));
    const fresh = [];
    fs.mkdirSync(path.dirname(state), { recursive: true }); fs.writeFileSync(state, JSON.stringify({ id: 'another', results: [1, 2, 3] }));
    await figmaBatches({ port: 1 }, 'FILE-S', { items, size: 3, code: (b) => JSON.stringify(b), state, say: () => {}, exec: async (s, k, code) => { fresh.push(code); return 0; } });
    ok('a state file written for another list starts at the first batch', fresh.length === 4);
    // the state's id holds the code: a resume with changed code starts again, said
    const heard = [];
    fs.writeFileSync(state, JSON.stringify({ id: 'x', results: [] }));
    await figmaBatches({ port: 1 }, 'FILE-S', { items, size: 3, code: (b) => JSON.stringify(b), state, say: () => {}, exec: async () => { throw new Error('wrong_file_not_open'); } }).catch(() => {});
    const swapped = [];
    await figmaBatches({ port: 1 }, 'FILE-S', { items, size: 3, code: (b) => `v2 ${JSON.stringify(b)}`, state, say: (m) => heard.push(m), exec: async (s, k, code) => { swapped.push(code); return 0; } });
    ok('a resume with changed code starts at the first batch, said', swapped.length === 4 && heard.some((m) => /another list/.test(m)), JSON.stringify(heard));
    // a state file that cannot be read is said and refused, never taken as none
    fs.writeFileSync(state, '{not json');
    const torn = [];
    const corrupt = await figmaBatches({ port: 1 }, 'FILE-S', { items, size: 3, code: (b) => JSON.stringify(b), state, say: () => {}, exec: async (s, k, code) => { torn.push(code); return 0; } }).then(() => null, (e) => e.message);
    ok('a corrupt state file is refused, saying so, nothing run', corrupt && /not a state file/.test(corrupt) && !torn.length && fs.readFileSync(state, 'utf8') === '{not json', corrupt);
    fs.rmSync(state);
    // a save that fails beside a failed call keeps the call's error
    const blocked = path.join(dir, 'a-file'); fs.writeFileSync(blocked, '');
    const both = await figmaBatches({ port: 1 }, 'FILE-S', { items, size: 3, code: (b) => JSON.stringify(b), state: path.join(blocked, 'state.json'), say: () => {}, exec: async () => { throw new Error('wrong_file_not_open'); } }).then(() => null, (e) => e.message);
    ok('a state file that cannot be written keeps the call\'s own error, and says so', both && /wrong_file_not_open/.test(both) && /could not be written/.test(both), both);
    ok('a batch allowed past the budget is refused', await figmaBatches({ port: 1 }, 'F', { items, size: 3, code: String, state, per: 300000, exec: async () => 0 }).then(() => false, (e) => /over the 120 s budget/.test(e.message)));
  }

  // 5. no service started while a running one holds the file
  {
    const holds = (keys) => async () => ({ files: keys.map((fileKey) => ({ fileKey })) });
    const onDemand = { pid: 1, port: 9301, data: '/elsewhere/audit', server: SERVER, onDemand: true };
    const always = { pid: 2, port: 9302, data: '/another/audit', server: SERVER };
    ok('a dashboard started on demand that holds the file is borrowed', (await connectedService(['F'], { list: () => [onDemand], status: holds(['F']) })) === onDemand);
    ok('…after an always-on one holding it too', (await connectedService(['F'], { list: () => [onDemand, always], status: holds(['F']) })) === always);
    const runs = { pid: 4, port: 9304, data: '/runs/audit', server: SERVER, transient: true };
    ok('a run\'s own service that holds the file is borrowed too (a dashboard started beside it the open plugin would not dial)', (await connectedService(['F'], { list: () => [runs], status: holds(['F']) })) === runs);
    ok('…after one started on demand', (await connectedService(['F'], { list: () => [runs, onDemand], status: holds(['F']) })) === onDemand);
    // ensureServiceFor, asked to borrow: nothing serves the project's folder, a running service holds the file
    const front = { asked: [] };
    front.server = http.createServer((req, res) => { front.asked.push(req.url); res.end(JSON.stringify(req.url === '/checkout' ? { root: ROOT } : { port: 9303 })); });
    await new Promise((r) => front.server.listen(0, '127.0.0.1', r));
    front.port = front.server.address().port;
    const auditDir = path.join(dir, 'project', 'audit');
    const projects = () => ({ homes: () => [{ name: 'p' }], layout: () => ({ audit: auditDir }) });
    const said = [];
    const got = await ensureServiceFor(auditDir, { fileKey: 'F', borrow: true, front: front.server.address().port, env: {}, within: 0, projects, list: () => [onDemand], say: (m) => said.push(m),
      connected: (keys) => connectedService(keys, { list: () => [onDemand], status: holds(['F']) }) }).catch((e) => e);
    ok('a tool that only runs code in the file borrows the connected service, and starts none', got && got.port === 9301 && got.borrowed && !front.asked.some((u) => u.startsWith('/start')), `${got && got.message || JSON.stringify(got)} asked ${front.asked}`);
    ok('…saying why', said.length === 1 && /would not dial/.test(said[0]), JSON.stringify(said));
    // a project pointed at a worktree (TOOLKIT_WORKTREE: its layout the worktree's) is started for its main home's folder,
    // the one the dashboard the front door starts serves (probe.mjs serviceOf asks for it; report ff6f737e)
    const mainHome = path.join(dir, 'main', 'figma-design-system'), mainAudit = path.join(mainHome, 'audit');
    const fromWorktree = await ensureServiceFor(mainAudit, { fileKey: 'F', borrow: true, front: front.server.address().port, env: {}, within: 0, root: ROOT, say: () => {},
      projects: () => ({ homes: () => [{ name: 'p', home: mainHome }], layout: () => ({ audit: path.join(dir, 'worktree', 'figma-design-system', 'audit') }) }),
      list: () => (front.asked.some((u) => u.startsWith('/start')) ? [{ pid: 3, port: '9303', data: mainAudit, server: SERVER }] : []), connected: async () => null }).catch((e) => e);
    ok('a project pointed at a worktree: its dashboard started by its main home, and found', fromWorktree && fromWorktree.port === '9303', fromWorktree && fromWorktree.message);
    await new Promise((r) => front.server.close(r));
    // nothing answers at the front door: the fix named is this machine's own, launchd being macOS's alone
    const toldOn = (platform) => ensureServiceFor(auditDir, { front: front.port, env: {}, projects, platform, list: () => [onDemand], say: (m) => said.push(m) }).then(() => '', (e) => e.message);
    const [mac, linux] = [await toldOn('darwin'), await toldOn('linux')];
    ok('with the dashboards service down, launchctl is named on macOS alone, and elsewhere the command that starts it by hand', /launchctl bootstrap /.test(mac) && !/launchctl|Library/.test(linux) && /node tools\/service\/supervisor\.mjs/.test(linux), JSON.stringify({ mac, linux }));
  }
  // 6. a borrowed dashboard started on demand is kept alive while the run lives: a gap between its calls longer than
  // its idle wait (IDLE_MS, here 1.5 s) no longer stops it under the run's pinned port
  {
    const port = await freePort(), data = path.join(dir, 'idle', 'audit');
    fs.mkdirSync(data, { recursive: true }); fs.mkdirSync(path.join(dir, 'idle', 'projects'));
    const real = spawn(process.execPath, [SERVER, '--data', data, '--port', String(port), '--key-file', path.join(dir, 'no-key'), '--openai-key-file', path.join(dir, 'no-key'), '--idle-exit', '1500'],
      { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, FIGMA_TOKEN: '', FIGMA_TOKEN_FILE: path.join(dir, 'no-figma-token'), ANTHROPIC_API_KEY: '', OPENAI_API_KEY: '', FIGMA_AUDIT_TEST_PORT: '1', TOOLKIT_PROJECTS_ROOT: path.join(dir, 'idle', 'projects') } });
    let log = ''; real.stdout.on('data', (c) => { log += c; }); real.stderr.on('data', (c) => { log += c; });
    try {
      for (let i = 0; i < 200 && !/figma audit\s+http/.test(log) && real.exitCode === null; i++) await wait(100);
      const svc = { pid: real.pid, port: String(port), data, server: SERVER, onDemand: true };
      const got = await connectedService(['F'], { list: () => [svc], status: async () => ({ files: [{ fileKey: 'F' }] }), alive: 400 });
      await wait(4000);
      ok('a borrowed on-demand dashboard outlives a gap between calls longer than its idle wait', got === svc && real.exitCode === null, `exit ${real.exitCode}\n${log.slice(-300)}`);
      letGo(svc);
      for (let i = 0; i < 60 && real.exitCode === null; i++) await wait(100);
      ok('…and, let go at the run\'s end, stops once idle as ever', real.exitCode !== null, log.slice(-300));
    } finally { if (real.exitCode === null) real.kill(); }
  }
  console.log(`test-services: ${n} passed`);
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
