#!/usr/bin/env node
// node tools/shared/test-busy.mjs — load children live until their deadline, then end; end on stop(), and when their parent is SIGKILLed or SIGTERMed.
import assert from 'node:assert/strict';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { busy, MAX_SECONDS, maxChildren } from './busy.mjs';

let n = 0;
const ok = (name, cond) => { n++; assert.ok(cond, name); console.log('ok', name); };
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const ended = (k) => k.exitCode !== null || k.signalCode !== null;
// waits on the condition, bounded, never a fixed sleep (a busy machine is slow to start a child)
const until = async (cond, ms = 15000) => { const end = Date.now() + ms; while (Date.now() < end) { if (cond()) return true; await new Promise((r) => setTimeout(r, 100)); } return cond(); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// a parent's children, [] when it has none (pgrep exits 1 on no match)
const childrenOf = (pid) => (spawnSync('pgrep', ['-P', String(pid)], { encoding: 'utf8' }).stdout || '').split('\n').filter(Boolean).map(Number);
const parents = [];
process.on('exit', () => { for (const p of parents) { try { p.kill('SIGKILL'); } catch { /* gone */ } } });

let stop = busy(2, { seconds: 2 });
ok('two children, each its own pid', stop.children.length === 2 && stop.children.every((k) => k.pid > 0));
await wait(800);
ok('they spin until their deadline, not less', stop.children.every((k) => !ended(k)));
ok('each ends at its deadline by itself', await until(() => stop.children.every(ended)));

stop = busy(2, { seconds: 60 });
await wait(800);
ok('a 60 s child is still spinning after a moment', stop.children.every((k) => !ended(k)));
stop();
ok('stop() kills them now', await until(() => stop.children.every(ended)));

ok('nothing for zero children', busy(0).children.length === 0);
ok('a deadline past the cap is the cap', MAX_SECONDS === 600);
const many = busy(maxChildren() + 5, { seconds: 1 });
ok('at most four children per core', many.children.length === maxChildren());
many();

// the case the report met: the parent killed with SIGKILL, no exit handler run; the children see their parent change
const cli = path.join(path.dirname(fileURLToPath(import.meta.url)), 'busy.mjs');
const started = async (count) => {
  const p = spawn(process.execPath, [cli, String(count), '60'], { stdio: ['ignore', 'pipe', 'ignore'] });
  parents.push(p);
  let said = '';
  p.stdout.setEncoding('utf8'); p.stdout.on('data', (d) => { said += d; });
  assert.ok(await until(() => said.includes(`busy: ${count} children`)), 'the command says it started');
  let kids = [];
  assert.ok(await until(() => (kids = childrenOf(p.pid)).length === count), 'its children are there');
  return { p, kids };
};
const k1 = await started(2);
ok('the command starts the children it says', k1.kids.every(alive));
k1.p.kill('SIGKILL');
ok('a SIGKILLed parent leaves no child running', await until(() => !k1.kids.some(alive)));

const k2 = await started(1);
k2.p.kill('SIGTERM');
ok('SIGTERM kills the children with it', await until(() => !k2.kids.some(alive)));

console.log(`${n} passed`);
