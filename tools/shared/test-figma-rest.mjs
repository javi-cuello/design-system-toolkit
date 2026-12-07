// node tools/shared/test-figma-rest.mjs — the one rule for a Figma REST call rate-limited (429).
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { limited, pause } = createRequire(import.meta.url)('./figma-rest.cjs');

let n = 0;
const ok = (name, cond) => { n++; assert.ok(cond, name); console.log('ok', name); };
const res = (status, h = {}) => { const r = { status, headers: { get: (k) => h[k] ?? null }, cancelled: 0 }; r.body = { cancel: async () => { r.cancelled++; } }; return r; };
const naps = []; const sleep = async (ms) => { naps.push(ms); };

{ // waited out by its Retry-After, until answered
  let left = 2, sent = 0; const seen = [];
  const r = await limited(async () => { sent++; const x = left-- > 0 ? res(429, { 'retry-after': '30' }) : res(200); seen.push(x); return x; }, { sleep, spread: () => 0 });
  ok('a 429 asking 30 s is sent again after it, until answered', r.status === 200 && sent === 3 && naps.join() === '30500,30500');
  ok("…each 429's unread body cancelled", seen.slice(0, 2).every((x) => x.cancelled === 1) && seen[2].cancelled === 0);
}
{ // exhausted: the first send and three more, then the error
  naps.length = 0; let sent = 0; const seen = [];
  const e = await limited(async () => { sent++; const x = res(429, { 'retry-after': '1' }); seen.push(x); return x; }, { sleep, spread: () => 0, what: '1:2' }).catch((x) => x);
  ok('three retries at most: four sends, three waits', sent === 4 && naps.length === 3);
  ok('…then thrown, naming what it read, every body cancelled', /^Figma answered 429 reading 1:2: rate limited; still after 3 waits/.test(e.message) && e.status === 429 && seen.every((x) => x.cancelled === 1));
}
{ // what Retry-After says
  naps.length = 0;
  const zero = await limited((() => { let i = 0; return async () => (i++ ? res(200) : res(429, { 'retry-after': '0' })); })(), { sleep, spread: () => 0 });
  ok('Retry-After 0: sent again after half a second', zero.status === 200 && naps.join() === '500');
  ok('…" 7 " trimmed and read', pause(res(429, { 'retry-after': ' 7 ' })) === 7500);
  for (const v of ['-5', '0x10', 'Wed, 21 Oct 2026 07:28:00 GMT', '1.5', '1e2']) {
    naps.length = 0; let sent = 0; const x = res(429, { 'retry-after': v });
    const e = await limited(async () => { sent++; return x; }, { sleep, spread: () => 0 }).catch((y) => y);
    ok(`Retry-After ${JSON.stringify(v)}: unreadable, thrown at once, never waited`, e.message.endsWith(`an unreadable Retry-After (${v})`) && sent === 1 && !naps.length && x.cancelled === 1);
  }
  const none = await limited(async () => res(429), { sleep, spread: () => 0 }).catch((e) => e.message);
  ok('none: says so', /Figma gave no Retry-After$/.test(none));
  naps.length = 0;
  const long = await limited(async () => res(429, { 'retry-after': '396749', 'x-figma-rate-limit-type': 'low' }), { sleep, spread: () => 0 }).catch((e) => e.message);
  ok('one asking days is not waited, and says how long and which limit', /110 h .*low limit/.test(long) && !naps.length);
  ok('…`longest` moves that line', pause(res(429, { 'retry-after': '300' }), { longest: 600 }) === 300500 && pause(res(429, { 'retry-after': '300' })) instanceof Error);
}
{ // anything else as it is
  const forbidden = res(403);
  // 2026-12-07: four drawings refused together all asked again in the same second
  { const naps = []; let i = 0; await limited(async () => (i++ < 5 ? res(429, { 'retry-after': '1' }) : res(200)), { sleep: async (ms) => naps.push(ms), tries: 9 });
    ok('each wait spread by up to three seconds past its Retry-After, never less', naps.every((n) => n >= 1500 && n < 4500) && new Set(naps).size > 1, naps.join()); }
  ok('any other answer returned as it is, its body unread', (await limited(async () => forbidden, { sleep })) === forbidden && forbidden.cancelled === 0);
  ok('a 429 with no body to cancel is fine', /no Retry-After/.test(await limited(async () => ({ status: 429, headers: { get: () => null } }), { sleep }).catch((e) => e.message)));
}
console.log(`${n} passed`);
