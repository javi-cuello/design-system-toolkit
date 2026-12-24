#!/usr/bin/env node
// node tools/shared/test-free-port.mjs — a port held on any one interface is not free, and the list is read in order.
import assert from 'node:assert/strict';
import net from 'node:net';
import { freePort, isFree, onFreePort } from './free-port.mjs';

let n = 0;
const ok = (name, cond) => { n++; assert.ok(cond, name); console.log('ok', name); };
const hold = (port, host) => new Promise((done, fail) => { const s = net.createServer(); s.once('error', fail); s.listen(host ? { port, host } : { port }, () => done(s)); });

const p = await freePort();
ok('with no list, a port the system picks, free', p > 0 && (await isFree(p)));
for (const host of [undefined, '127.0.0.1', '::1']) {
  let s;
  try { s = await hold(p, host); } catch (e) { if (host === '::1') { console.log('skip: no ::1 here, so a port held there only is not tried'); continue; } throw e; }
  ok(`a port held on ${host || 'every interface'} is not free`, !(await isFree(p)));
  await new Promise((r) => s.close(r));
}
const q = await freePort();
const s = await hold(q, '127.0.0.1');
// the free one is picked while q is held, so it is never q, and just before the probe, so a parallel test is unlikely to take it (CI, 2026-11-12: a p picked earlier failed)
const r = await freePort();
const sr = await hold(r, '127.0.0.1');
const t = await freePort();
await new Promise((done) => sr.close(done));
ok('the first free port of the list, held ones passed over', (await freePort([q, r, t])) === r);
ok('none of the list free: 0', (await freePort([q])) === 0);
await new Promise((r) => s.close(r));

// a port taken between the probe and the bind: the next is tried; any other failure is thrown
const a = await freePort();
const sa = await hold(a, '127.0.0.1');
const b = await freePort(); // picked while a is held, so never a
await new Promise((done) => sa.close(done));
const tried = [];
const got = await onFreePort([a, b], async (port) => { tried.push(port); if (port === a) throw new Error(`listen EADDRINUSE: address already in use :::${port}`); return 'up'; });
ok('a refusal for the port in use moves to the next', got && got.port === b && got.value === 'up' && tried.join() === `${a},${b}`);
ok('no port that would do: null', (await onFreePort([a], async () => { throw new Error('Port 1 is already in use'); })) === null);
let thrown = null;
try { await onFreePort([a, b], async () => { throw new Error('the service never started'); }); } catch (e) { thrown = e; }
ok('any other failure is thrown, never retried', thrown && /never started/.test(thrown.message));
// and it is the one probe: a server made with no handler, outside a test, is a port probe written again, bound on one
// interface only (the review of 2026-12-09 found skill-evals' run.mjs and project-check's check.mjs each with its own)
{
  const { execFileSync } = await import('node:child_process');
  const fs = await import('node:fs');
  const path = await import('node:path');
  const REPO = path.resolve(path.dirname((await import('node:url')).fileURLToPath(import.meta.url)), '../..');
  const every = execFileSync('git', ['-C', REPO, 'ls-files', 'tools', 'bin', 'skills', 'plugins'], { encoding: 'utf8' }).split('\n').filter((f) => /\.(mjs|cjs|js)$/.test(f));
  const code = every.filter((f) => !/(^|\/)test-[^/]*$|\/tests?\/|node_modules\/|\/vendor\//.test(f) && f !== 'tools/shared/free-port.mjs');
  ok(`the repo's code is read (${code.length} files)`, code.length > 200);
  const probes = code.filter((f) => /\bnet\.createServer\(\s*\)/.test(fs.readFileSync(path.join(REPO, f), 'utf8')));
  ok(`no port probe but this one: ${probes.join(', ') || 'none'} (import freePort from tools/shared/free-port.mjs)`, probes.length === 0);
  // a port picked at random is free by luck: two suites side by side drew the same one, and a land was lost to it (2026-12-25)
  const drawn = every.filter((f) => !/node_modules\/|\/vendor\//.test(f) && /\bport\b.*Math\.random\(\)|\d{4,5} \+ Math\.floor\(Math\.random\(\)/i.test(fs.readFileSync(path.join(REPO, f), 'utf8')));
  ok(`no port drawn at random: ${drawn.join(', ') || 'none'} (freePort() asks the system for one)`, drawn.length === 0);
}
console.log(`${n}/${n} passed`);
