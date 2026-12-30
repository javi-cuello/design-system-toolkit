#!/usr/bin/env node
// tools/toolkit-check/review.md, point 12: a local server serves only this machine's own requests. Every HTTP server
// the toolkit ships checks the request's Host against this machine's own names (a page elsewhere that points its
// name here, DNS rebinding, reads nothing), and the cloud broker, whose turns run code in a Figma session, refuses
// any browser request, `Origin: null` included. The review of 2026-12-09 found the broker acting on a POST from any
// page and serveSite answering any Host; nothing listed the servers, so a new one was never asked.
// Run: node tools/toolkit-check/test-local-servers.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { stripComments } from '../shared/strip.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

// 1. every HTTP server outside a test names the request's Host
const files = execFileSync('git', ['-C', REPO, 'ls-files', 'tools', 'bin', 'plugins', 'skills'], { encoding: 'utf8' }).split('\n')
  .filter((f) => /\.(mjs|cjs|js)$/.test(f) && !/(^|\/)test-[^/]*$|\/tests?\/|\/fixtures\/|node_modules\/|\/vendor\//.test(f));
assert.ok(files.length > 200, `read only ${files.length} code files; the probe is wrong, not the repo`);
const servers = files.filter((f) => {
  const code = fs.readFileSync(path.join(REPO, f), 'utf8');
  const usesHttp = /from ['"](node:)?https?['"]|require\(['"](node:)?https?['"]\)/.test(code);
  return usesHttp && /(^|[^.\w])createServer\(|\bhttps?\.createServer\(/.test(code);
});
assert.ok(servers.length >= 6, `found only ${servers.length} HTTP servers (${servers.join(', ')}); the probe is wrong, not the repo`);
const unguarded = servers.filter((f) => !/headers\.host\b/.test(stripComments(f, fs.readFileSync(path.join(REPO, f), 'utf8'))));
assert.deepEqual(unguarded, [], `${unguarded.join(', ')} serves HTTP without checking the request's Host against this machine's own names`);

// 2. the cloud broker, run: a browser's request or a foreign Host makes no turn
const { serveBroker } = await import('../component-contract/cloud-draw.mjs');
const turns = [];
const s = { turn: async (calls) => { turns.push(calls); return { ok: true }; }, close() {} };
let broker;
const port = await new Promise((ok) => { broker = serveBroker({ s, say: (l) => ok(Number(l.split(' ')[1])) }); });
const ask = (headers, method = 'POST', p = '/turn') => new Promise((ok, no) => {
  const body = JSON.stringify({ calls: [{ code: 'figma.root.remove()' }], fileKey: 'k' });
  const q = http.request({ host: '127.0.0.1', port, path: p, method, headers: { 'content-type': 'text/plain', ...headers } }, (r) => { r.resume(); r.on('end', () => ok(r.statusCode)); });
  q.on('error', no); q.end(method === 'POST' ? body : undefined);
});
try {
  assert.equal(await ask({ origin: 'null' }), 403, 'a POST with Origin: null is refused');
  assert.equal(await ask({ origin: 'https://example.com' }), 403, 'a POST from another page is refused');
  assert.equal(await ask({ host: 'rebound.example:80' }), 421, 'a foreign Host is refused');
  assert.equal(await ask({}, 'PUT'), 404, 'only POST /turn makes a turn');
  assert.equal(turns.length, 0, 'no refused request made a turn');
  assert.equal(await ask({}), 200, "the broker's own client, which sends no Origin, is answered");
  assert.equal(turns.length, 1, 'and its turn is made: the probe can see a turn');
} finally { broker.close(); }

// 3. a path that does not decode is a bad request, and the server answers the next one: parity's serve.mjs and
// serveSite each threw on `/%` inside the handler, which ends the process (review of 2026-12-10)
const get = (base, p) => new Promise((ok, no) => { const u = new URL(base); http.get({ host: u.hostname, port: u.port, path: p }, (r) => { r.resume(); r.on('end', () => ok(r.statusCode)); }).on('error', no); });
const { serve } = await import('../parity/serve.mjs');
const { serveSite } = await import('../component-contract/served.mjs');
const os = await import('node:os');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'local-servers-')); fs.writeFileSync(path.join(dir, 'index.html'), 'x');
const parity = await serve(dir), site = await serveSite({ 'index.html': 'x' });
try {
  for (const [name, base] of [['parity serve.mjs', parity.base], ['serveSite', site.url]]) {
    assert.equal(await get(base, '/%'), 400, `${name}: a path that does not decode is a bad request`);
    assert.equal(await get(base, '/'), 200, `${name}: and it still answers after it`);
  }
} finally { await site.close(); await parity.close(); fs.rmSync(dir, { recursive: true, force: true }); }
console.log(`ok ${servers.length} HTTP servers each check the Host; the cloud broker refuses a browser's request; a bad path is a 400`);
