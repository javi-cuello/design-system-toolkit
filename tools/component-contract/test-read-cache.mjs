#!/usr/bin/env node
// tools/component-contract/read-cache.mjs: the self reading's page answers, kept by what the page and the question are.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { recorder as realRecorder, pageKey, pageCodeFiles, cacheOff, cacheVerify, prune, pruneDaily, readAround } from './read-cache.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url));
import { authoredWidth } from '../parity/external.mjs';
import { importClosure } from '../shared/import-closure.mjs';

// the page's state as a fake tab has it (`state`: its digest, and whether it changed since the last reading), read as
// read-cache's pageReads reads a real one; a tab with none is a page whose state never changes
const look = (t) => { const s = t.state || { d: 'page', changed: false }, got = [s.d, s.changed]; s.changed = false; return got; };
const fakeReads = { read: async (t) => look(t), around: async (t, expr) => { const a = look(t), r = await t.evaluate(expr); return { a, r, b: look(t) }; } };
const recorder = (o) => realRecorder({ reads: fakeReads, verify: false, ...o });
let n = 0;
const ok = (name, cond, said) => { n++; assert.ok(cond, said === undefined ? name : `${name}: ${said}`); console.log('ok', name); };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'read-cache-'));

// a fake page: evaluate answers by the expression, counting each launch and each question asked of it
const page = () => {
  const p = { launched: 0, asked: [], rendered: [] };
  p.live = async () => { p.launched++; return { evaluate: async (expr) => { p.asked.push(expr); return { echo: expr.length, at: p.rendered.at(-1) } } }; };
  return p;
};
const walker = (sel) => document.querySelector(sel);
const exprOf = (fn, ...args) => `(${fn})(...${JSON.stringify(args)})`;
// one combination: rendered, then walked, then a question that follows the walk
const run = async (p, key, fn = walker, { args = ['#a'] } = {}) => {
  const rec = recorder({ key, dir, live: p.live });
  await rec.reset('combo-1', async () => { p.rendered.push('combo-1'); });
  const raw = await rec.step('eval', exprOf(fn, ...args), (t) => t.evaluate(exprOf(fn, ...args)));
  const after = await rec.step('eval', exprOf(() => 1), (t) => t.evaluate(exprOf(() => 1)));
  await rec.close();
  return { raw, after, stats: rec.stats };
};

{
  const first = page(), cold = await run(first, 'k1');
  ok('a cold cache asks the page: Chrome launched once, the render replayed before the first question', first.launched === 1 && first.rendered.length === 1 && first.asked.length === 2 && cold.stats.misses === 1);
  const again = page(), warm = await run(again, 'k1');
  ok('the same page and the same questions are answered from the cache: no Chrome, no render, the same answers', again.launched === 0 && again.rendered.length === 0 && JSON.stringify(warm) .includes('"hits":2') && JSON.stringify(warm.raw) === JSON.stringify(cold.raw) && JSON.stringify(warm.after) === JSON.stringify(cold.after));
  const walked = page(); await run(walked, 'k1', (sel) => document.querySelectorAll(sel));
  ok('a change to the walker\'s source misses: the page is launched and rendered again', walked.launched === 1 && walked.rendered.length === 1);
  const otherArgs = page(); await run(otherArgs, 'k1', walker, { args: ['#b'] });
  ok('a change to the walk\'s arguments misses', otherArgs.launched === 1);
  const otherPage = page(); await run(otherPage, 'k2');
  ok('another page (its key) misses', otherPage.launched === 1);
  // a question after a changed one: the chain misses it, the page's state as it was asked finds it
  ok('a question after a changed walker, of a page the walker left as it found it, is found by the page\'s state: only the walker asked', walked.asked.length === 1 && walked.asked[0].includes('querySelectorAll'));
  // (a walker that leaves the page otherwise: what follows it is asked)
  const stamping = () => { const p = page(), live = p.live; p.live = async () => { const t = await live(), ev = t.evaluate; t.state = { d: 'page', changed: false }; t.evaluate = async (e) => { if (e.includes('getElementById')) Object.assign(t.state, { d: 'stamped', changed: true }); return ev(e); }; return t; }; return p; };
  const chain = stamping(); await run(chain, 'k1', (sel) => document.getElementById(sel));
  ok('a question after a changed walker that changed the page is asked of the page, though its own text is unchanged', chain.asked.length === 2);
  const kept = stamping(); await run(kept, 'k1', (sel) => document.getElementById(sel));
  ok('and both are kept after', kept.launched === 0);
}

// an answer the cache handed out is a copy: the reader's edits to it never reach the cache
{
  const p = page(), rec = recorder({ key: 'k3', dir, live: p.live });
  await rec.reset('c', async () => {});
  const got = await rec.step('eval', 'x', async () => ({ list: [1] }));
  got.list.push(2);
  await rec.close();
  const q = page(), rec2 = recorder({ key: 'k3', dir, live: q.live });
  await rec2.reset('c', async () => {});
  ok('an answer is kept as the page gave it, not as the reader edited it', JSON.stringify(await rec2.step('eval', 'x', async () => null)) === '{"list":[1]}' && q.launched === 0);
  // (a kept answer handed out as rebuilt, not copied again: the reader's edits to a hit, a pooled part's too, reach
  // neither the next hit nor the replay a miss after it holds the page to)
  const pool = (o) => Array.isArray(o.cssProperties), answer = () => ({ a: { cssProperties: [1] }, list: [1] }), own = fs.mkdtempSync(path.join(os.tmpdir(), 'read-cache-'));
  const seed = recorder({ key: 'k3p', dir: own, live: page().live, pool });
  await seed.reset('c', async () => {}); for (const q of ['x', 'x']) await seed.step('eval', q, async () => answer()); await seed.close();
  let launched = 0;
  const rec3 = recorder({ key: 'k3p', dir: own, live: async () => { launched++; return { evaluate: async (e) => (e === 'x' ? answer() : 'z') }; }, pool });
  await rec3.reset('c', async () => {});
  const hit = await rec3.step('eval', 'x', (t) => t.evaluate('x')); hit.list.push(2); hit.a.cssProperties.push(2);
  const hit2 = await rec3.step('eval', 'x', (t) => t.evaluate('x')); const kept = JSON.stringify(hit2); hit2.list.push(3);
  ok('…and a hit the reader edits, a pooled part of it too, reaches neither the next hit nor the replay a miss after it holds the page to',
    launched === 0 && kept === JSON.stringify(answer()) && (await rec3.step('eval', 'z', (t) => t.evaluate('z'))) === 'z' && launched === 1);
  await rec3.close(); fs.rmSync(own, { recursive: true, force: true });
}

// a part every combination shares (the tokens' :root rule, inherited by every element) is kept once, by its content
{
  const big = { cssProperties: Array.from({ length: 2000 }, (_, i) => ({ name: `--t-${i}`, value: `${i}px` })) };
  const pool = (o) => Array.isArray(o.cssProperties);
  for (const label of ['a', 'b', 'c']) {
    const rec = recorder({ key: 'k6', dir, live: page().live, pool });
    await rec.reset(label, async () => {});
    await rec.step('levels', 'x', async () => ({ levels: [[big, { cssProperties: [{ name: 'width', value: label }] }]] }));
    await rec.close();
  }
  const files = fs.readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.gz')).map((f) => path.join(dir, f));
  const pooled = files.filter((f) => f.includes(`${path.sep}pool${path.sep}`));
  const rec = recorder({ key: 'k6', dir, live: page().live, pool });
  await rec.reset('b', async () => {});
  const got = await rec.step('levels', 'x', async () => null);
  ok('a pooled part is written once and given back whole', pooled.length === 4 && JSON.stringify(got.levels[0][0]) === JSON.stringify(big) && got.levels[0][1].cssProperties[0].value === 'b');
}

// a replay that disagrees with the cache stops the reading (a stale answer is a wrong measure), and drops the scope
{
  const seed = recorder({ key: 'k4', dir, live: page().live });
  await seed.reset('c', async () => {});
  await seed.step('eval', 'one', async () => 1);
  await seed.close();
  const rec = recorder({ key: 'k4', dir, live: page().live });
  await rec.reset('c', async () => {});
  await rec.step('eval', 'one', async () => 2);
  let threw = null; try { await rec.step('eval', 'two', async () => 3); } catch (e) { threw = e.message; }
  ok('a cached answer the page no longer gives, found on a replay, stops the reading', /disagrees/.test(threw || ''));
  let launched = 0;
  const after = recorder({ key: 'k4', dir, live: async () => { launched++; return { evaluate: async () => 1 }; } });
  await after.reset('c', async () => {}); await after.step('eval', 'one', (t) => t.evaluate('one'));
  ok('and the scope it was found in is dropped, so the next reading asks the page', launched === 1);
}

// a send the cache cannot key (node ids) takes the scope live and keeps nothing after it
{
  const p = page(), live = p.live;
  p.live = async () => { const t = await live(); t.send = async () => ({}); return t; };
  const rec = recorder({ key: 'k5', dir, live: p.live });
  await rec.reset('c', async () => { p.rendered.push('c'); });
  await rec.send('DOM.getDocument', {});
  await rec.step('eval', 'q', (t) => t.evaluate('q'));
  await rec.close();
  const q = page(); const rec2 = recorder({ key: 'k5', dir, live: q.live });
  await rec2.reset('c', async () => {});
  await rec2.step('eval', 'q', (t) => t.evaluate('q'));
  ok('a send goes to the page and nothing after it is kept', p.rendered.length === 1 && q.launched === 1);
}

// the page's key: its served files, Chrome, the system and the node code that drives the page; never the
// reader's interpretation (derive.cjs), so a change to how a reading is interpreted keeps every answer
{
  const base = { files: { 'index.html': 'a' }, chrome: 140, system: 'darwin 1', code: 'c' };
  ok('the page key moves with each of its inputs', ['files', 'chrome', 'system', 'code'].every((k) => pageKey({ ...base, [k]: k === 'files' ? { 'index.html': 'b' } : 'x' }) !== pageKey(base)) && pageKey(base) === pageKey({ ...base }));
  const files = pageCodeFiles().map((f) => path.basename(f));
  ok('the node code in the page key is the code that drives Chrome (cdp.mjs), not the reader\'s interpretation (derive.cjs, from-code.mjs)', files.includes('cdp.mjs') && !files.includes('derive.cjs') && !files.includes('from-code.mjs'));
  ok('and the code every render runs beside it: its settle (hosts.mjs: fonts, pictures, a quiet DOM, animations run out) and the page served and its faces checked (served.mjs), each whole', files.includes('hosts.mjs') && files.includes('served.mjs'));
  // (report 23c3d2bb: site.mjs was keyed whole, so a change to how its served files are built (a face's stylesheet read, a
  // component drawn), already keyed by those files' bytes, read every component of every project cold: 5 material3
  // components 46 s warm, 301 s after a comment changed in it)
  ok('never the code that only builds the files served (site.mjs, to-code.mjs, to-markup.mjs): the files themselves are in the key', !files.includes('site.mjs') && !files.includes('to-code.mjs') && !files.includes('to-markup.mjs'));
  const closure = importClosure(['cdp.mjs', 'hosts.mjs', 'served.mjs'].map((b) => pageCodeFiles().find((f) => path.basename(f) === b)));
  // (and the self drawings, kept by site.mjs's closure (GENERATOR), never redrawn for a change to how a page is served or
  // its faces read: before-site's 301 s was mostly every component drawn again, the read cache's own misses near 40 s)
  const drawing = importClosure([path.join(HERE, 'site.mjs')]).map((f) => path.basename(f));
  ok('the self drawings\' key (site.mjs and what it imports) holds neither the page\'s code (served.mjs) nor how the faces are read (faces.mjs)', drawing.includes('to-code.mjs') && !drawing.includes('served.mjs') && !drawing.includes('faces.mjs'));
  ok('and every file that code imports, followed (shared/import-closure.mjs), so a helper it takes from another file moves the key too', closure.length > 3 && closure.join() === [...pageCodeFiles()].sort().join() && files.includes('chromes.mjs'));
}

// the matched styles a read asks of an element come through the cache where one is given, never from the tab
{
  const tab = { send: async () => { throw new Error('asked Chrome'); } };
  const levels = [[{ cssProperties: [{ name: 'width', value: '12px' }] }]];
  const cache = Object.assign(new Map(), { through: async () => ({ levels }) });
  ok('a cache with `through` answers the matched styles, and Chrome is not asked', (await authoredWidth(tab, '#x', 'width', { cache })) === 12);
}

// growth: a combination not read for 14 days is removed, and a pooled part no kept combination names; a hit keeps it
{
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'read-cache-prune-')), pool = (o) => Array.isArray(o.cssProperties);
  const keep = async (label, v) => { const rec = recorder({ key: 'p', dir: d, live: page().live, pool }); await rec.reset(label, async () => {}); await rec.step('levels', 'x', async () => ({ levels: [[{ cssProperties: [{ name: 'w', value: v }] }]] })); await rec.close(); };
  await keep('old', 'o'); await keep('read', 'r'); await keep('new', 'n');
  const gz = () => fs.readdirSync(d, { recursive: true }).filter((f) => f.endsWith('.gz'));
  const day = 864e5, past = new Date(Date.now() - 20 * day);
  for (const f of gz()) fs.utimesSync(path.join(d, f), past, past);
  // 'read' is read (a hit touches it), 'new' is written again: both stay
  const rec = recorder({ key: 'p', dir: d, live: page().live, pool }); await rec.reset('read', async () => {}); await rec.step('levels', 'x', async () => null); await rec.close();
  await keep('new', 'n2');
  const before = gz().length, gone = prune({ dir: d });
  const left = gz(), scopes = left.filter((f) => !f.includes('pool')), pools = left.filter((f) => f.includes('pool'));
  ok('a prune removes what was not read for 14 days, says how much, and keeps a pooled part a kept combination names', gone.files === before - left.length && gone.files > 0 && gone.bytes > 0 && scopes.length === 2 && pools.length === 2);
  const again = recorder({ key: 'p', dir: d, live: page().live, pool }); await again.reset('read', async () => {});
  ok('and a kept combination still answers whole', (await again.step('levels', 'x', async () => null)).levels[0][0].cssProperties[0].value === 'r');
  // (2026-12-03: the daily prune ran inside each reading and stamped its day only at its end; on a 10 GB cache it ran
  // past every reading's limit, so every reading began one, and none ended)
  // (the prune the block's first recorder started, on a fresh cache, let finish)
  for (let i = 0; i < 100 && fs.existsSync(path.join(d, 'pruning')); i++) await new Promise((r) => setTimeout(r, 100));
  for (const f of gz()) fs.utimesSync(path.join(d, f), past, past);
  fs.utimesSync(path.join(d, 'pruned'), past, past);
  const first = recorder({ key: 'p', dir: d, live: page().live, pool }), second = recorder({ key: 'p', dir: d, live: page().live, pool });
  ok('the day\'s prune is claimed by the first reading and run beside it, never in its time; the next reading starts none', first.stats.pruned && first.stats.pruned.background > 0 && gz().length > 0 && second.stats.pruned === null && Date.now() - fs.statSync(path.join(d, 'pruned')).mtimeMs < 60e3, JSON.stringify([first.stats.pruned, second.stats.pruned]));
  for (let i = 0; i < 100 && (gz().length || fs.existsSync(path.join(d, 'pruning'))); i++) await new Promise((r) => setTimeout(r, 100));
  ok('…and the prune it started removes what was not read, then lets its claim go', gz().length === 0 && !fs.existsSync(path.join(d, 'pruning')), gz());
  fs.writeFileSync(path.join(d, 'pruning'), ''); fs.utimesSync(path.join(d, 'pruning'), past, past); fs.utimesSync(path.join(d, 'pruned'), past, past);
  ok('…a claim a dead prune left over a day ago is taken over', recorder({ key: 'p', dir: d, live: page().live, pool }).stats.pruned !== null);
  for (let i = 0; i < 100 && fs.existsSync(path.join(d, 'pruning')); i++) await new Promise((r) => setTimeout(r, 100));
  // (the prune now runs beside readings: a pooled part a reading reuses must read as new to it)
  await keep('p1', 'shared');
  const parts = () => fs.readdirSync(path.join(d, 'pool'), { recursive: true }).filter((f) => f.endsWith('.gz')).map((f) => path.join(d, 'pool', f));
  for (const f of parts()) fs.utimesSync(f, past, past);
  await keep('p2', 'shared');
  ok('a pooled part a reading reuses is touched, so a prune beside it keeps it', parts().length === 1 && Date.now() - fs.statSync(parts()[0]).mtimeMs < 60e3);
  // (only the claim's taker lets it go: a prune whose claim was taken over never drops the new taker's)
  fs.writeFileSync(path.join(d, 'pruning'), 'another');
  spawnSync(process.execPath, [path.join(HERE, 'read-cache.mjs'), '--prune', d, 'mine']);
  ok('a prune ending lets go of its own claim only, never one another took over', fs.readFileSync(path.join(d, 'pruning'), 'utf8') === 'another');
  fs.utimesSync(path.join(d, 'pruning'), past, past); fs.utimesSync(path.join(d, 'pruned'), past, past);
  const { EventEmitter } = await import('node:events');
  const broken = () => Object.assign(new EventEmitter(), { pid: undefined, unref() { setImmediate(() => this.emit('error', new Error('no node'))); } });
  ok('a stale claim taken over holds the new taker\'s token', pruneDaily(d, { start: broken }) !== null && fs.readFileSync(path.join(d, 'pruning'), 'utf8') !== 'another');
  await new Promise((r) => setImmediate(r));
  ok('…and a prune that never started gives the day back: the stamp as it was, the claim let go', Date.now() - fs.statSync(path.join(d, 'pruned')).mtimeMs > 864e5 && !fs.existsSync(path.join(d, 'pruning')));
  fs.rmSync(d, { recursive: true, force: true });
}

// the key: the locale and time zone the page is pinned to, and a served face by its bytes
{
  const base = { files: { a: 'a', 'fonts/f.woff2': Buffer.from([1, 2, 3]) }, chrome: 150, system: 's', code: 'k', env: '{"locale":"en-US"}' };
  ok('the page key moves with the locale and time zone pinned', pageKey({ ...base, env: '{"locale":"nl-NL"}' }) !== pageKey(base));
  ok('the page key moves with a served face\'s bytes, and holds while they do', pageKey({ ...base, files: { ...base.files, 'fonts/f.woff2': Buffer.from([1, 2, 4]) } }) !== pageKey(base)
    && pageKey({ ...base, files: { ...base.files, 'fonts/f.woff2': Buffer.from([1, 2, 3]) } }) === pageKey(base));
}

// questions asked side by side (a reading's corners, Promise.all) go to the page one after another, in the order asked:
// two that missed together each replayed the combination, the second walk finding the first's stamps on the page, and
// "the page's answer disagrees" dropped the combination and stopped the reading (reproduced on a real slider, 2026-11-24)
{
  const p = { launched: 0, stamped: false, renders: 0 };
  p.live = async () => { p.launched++; return { evaluate: async (expr) => { await new Promise((r) => setImmediate(r)); if (expr === 'walk') { const was = p.stamped; p.stamped = true; return was; } return expr; } }; };
  const render = async () => { p.renders++; await new Promise((r) => setImmediate(r)); p.stamped = false; };
  const combo = async (a, b) => {
    const rec = recorder({ key: 'side-by-side', dir, live: p.live });
    await rec.reset('c', render);
    const walked = await rec.step('eval', 'walk', (t) => t.evaluate('walk'));
    const both = await Promise.all([a, b].map((q) => rec.step('eval', q, (t) => t.evaluate(q))));
    await rec.close();
    return [walked, ...both];
  };
  const first = await combo('a', 'b');
  const again = await combo('a2', 'b2').catch((e) => e);
  ok('two questions that miss side by side replay the combination once, and the walk agrees with its kept answer',
    !(again instanceof Error) && JSON.stringify(first) === '[false,"a","b"]' && JSON.stringify(again) === '[false,"a2","b2"]' && p.renders === 2);
  const third = await combo('a3', 'b3');
  const order = [];
  const rec = recorder({ key: 'side-by-side-order', dir, live: async () => ({ evaluate: async (e) => { order.push(`ask ${e}`); await new Promise((r) => setTimeout(r, e === 'slow' ? 20 : 0)); order.push(`got ${e}`); return e; } }) });
  await rec.reset('c', async () => {});
  await Promise.all(['slow', 'fast'].map((q) => rec.step('eval', q, (t) => t.evaluate(q))));
  ok('…and each is put to the page only once the one asked before it is answered', order.join() === 'ask slow,got slow,ask fast,got fast' && third[0] === false);
}

// kept by the page's state (2026-12-18: a walker's source in the chain missed every matched-rules question after it, 440
// of a reading's 729 page-seconds): a page whose state the test sets, its matched rules asked by a send as fetchLevels does
{
  const statePage = () => {
    const p = { launched: 0, asked: [], sent: 0, d: 'page' };
    p.live = async () => { p.launched++; const t = { state: { d: p.d, changed: true } };
      t.evaluate = async (e) => { p.asked.push(e); if (e.startsWith('mutate')) Object.assign(t.state, { d: e, changed: true }); if (e.startsWith('touch')) t.state.changed = true; return `answer to ${e}`; };
      t.send = async () => { p.sent++; return { levels: `of ${t.state.d}` }; };
      return t; };
    return p;
  };
  const combo = async (p, key, walk, { label = 'c', after = [], verify = false } = {}) => {
    const rec = recorder({ key, dir, live: p.live, verify });
    await rec.reset(label, async () => {});
    const got = [await rec.step('eval', walk, (t) => t.evaluate(walk))];
    for (const q of after) got.push(q.startsWith('levels') ? await rec.step('levels', q, (t) => t.send('CSS.getMatchedStylesForNode', {})) : await rec.step('eval', q, (t) => t.evaluate(q)));
    await rec.close();
    return { got, stats: rec.stats };
  };
  const qs = ['levels #a', 'levels #b', 'last'];
  const cold = statePage(); const c0 = await combo(cold, 'st1', 'walk A', { after: qs });
  const warm = statePage(); const w = await combo(warm, 'st1', 'walk B', { after: qs });
  ok('a walker-only change: the walker asked, the matched rules after it found by the page\'s state, never sent, the same answers',
    warm.launched === 1 && warm.sent === 0 && warm.asked.join() === 'walk B' && w.stats.byState === 3 && JSON.stringify(w.got.slice(1)) === JSON.stringify(c0.got.slice(1)), JSON.stringify([warm, w.stats]));
  for (const [walk, verify] of [['walk F', false], ['walk G', true]]) {
    const counted = statePage(), r = { n: 0 }, rec = recorder({ key: 'st1', dir, live: counted.live, verify, reads: { ...fakeReads, read: async (t) => { r.n++; return fakeReads.read(t); } } });
    await rec.reset('c', async () => {}); await rec.step('eval', walk, (t) => t.evaluate(walk));
    for (const q of qs) await (q.startsWith('levels') ? rec.step('levels', q, (t) => t.send('CSS.getMatchedStylesForNode', {})) : rec.step('eval', q, (t) => t.evaluate(q)));
    await rec.close();
    ok(`…a run of answers kept by state shares the one reading taken before it, nothing asked of the page between them (one more read before the walker)${verify ? ', verified as given' : ''}`, (verify ? rec.stats.verified : rec.stats.byState) === 3 && r.n === 2, JSON.stringify([rec.stats, r])); }
  const again = statePage(); const a = await combo(again, 'st1', 'walk B', { after: qs });
  ok('…and the chain keeps the new walker\'s answers whole after: no Chrome', again.launched === 0 && a.stats.hits === 4);
  const changed = statePage(); changed.d = 'other DOM'; await combo(changed, 'st1', 'walk C', { after: qs });
  ok('a page whose DOM or CSS differs (another digest) misses: the matched rules are asked', changed.sent === 2 && changed.asked.includes('last'), JSON.stringify(changed));
  const moved = statePage(); await combo(moved, 'st1', 'mutate walk', { after: qs });
  ok('a walker that changes the page: what follows it is asked of the page as the walker left it', moved.sent === 2);
  // (a question that changes the page is never kept by its state: skipped, the page would not be where its answer left it)
  const t1 = statePage(); await combo(t1, 'st2', 'walk A', { after: ['touch it', 'last'] });
  const t2 = statePage(); await combo(t2, 'st2', 'walk B', { after: ['touch it', 'last'] });
  ok('a question seen to change the page is not kept by the state it was asked in: asked again; what follows it is keyed by the state it left', t2.asked.join() === 'walk B,touch it', JSON.stringify(t2.asked));
  // (a question asked by a raw send waits for the next reading: at the combination's end, one is taken)
  const e1 = statePage(); await combo(e1, 'st3', 'walk A', { after: ['levels'] });
  const e2 = statePage(); await combo(e2, 'st3', 'walk B', { after: ['levels'] });
  ok('a send-asked question last in its combination is kept by state once a reading at the end says nothing changed', e2.sent === 0);
  // verify: a hit by state asks the page and holds it to the kept answer
  const v1 = statePage(); const v = await combo(v1, 'st1', 'walk D', { after: qs, verify: true });
  ok('verify asks the page at each hit by state and passes where it agrees', v1.sent === 2 && v.stats.verified === 3 && v.stats.byState === 0);
  const liar = statePage(), live0 = liar.live; liar.live = async () => { const t = await live0(); t.send = async () => ({ levels: 'drifted' }); return t; };
  const lied = await combo(liar, 'st1', 'walk E', { after: qs, verify: true }).catch((e) => e);
  ok('…and stops the reading where the page answers otherwise, naming the difference, the combination dropped', lied instanceof Error && /verify.*disagrees.*levels/.test(lied.message) && /drifted/.test(lied.message), String(lied));
  const after = statePage(); await combo(after, 'st1', 'walk E', { after: qs });
  ok('…so the next reading asks the page', after.sent === 2);
  // a send the cache cannot key: nothing after it kept by state either
  const s1 = statePage(); { const rec = recorder({ key: 'st4', dir, live: s1.live }); await rec.reset('c', async () => {}); await rec.step('eval', 'walk A', (t) => t.evaluate('walk A')); await rec.send('DOM.getDocument', {}); await rec.step('eval', 'last', (t) => t.evaluate('last')); await rec.close(); }
  const s2 = statePage(); { const rec = recorder({ key: 'st4', dir, live: s2.live }); await rec.reset('c', async () => {}); await rec.step('eval', 'walk B', (t) => t.evaluate('walk B')); await rec.step('eval', 'last', (t) => t.evaluate('last')); await rec.close(); }
  ok('after a raw send nothing is kept by state', s2.asked.includes('last'));
  // (review of 2026-12-18) a change between two questions no question made (a timer, an event a frame late): the page is
  // read again before an answer kept by state is given
  const late = statePage(), l0 = late.live; let lateTab;
  late.live = async () => { lateTab = await l0(); return lateTab; };
  { const rec = recorder({ key: 'st5', dir, live: late.live }); await rec.reset('c', async () => {}); await rec.step('eval', 'walk A', (t) => t.evaluate('walk A')); await rec.step('eval', 'ask', (t) => t.evaluate('ask'));
    Object.assign(lateTab.state, { d: 'moved by a timer', changed: true });
    await rec.step('eval', 'other', (t) => t.evaluate('other')); await rec.close(); }
  const late2 = statePage(), m0 = late2.live; let tab2;
  late2.live = async () => { tab2 = await m0(); return tab2; };
  { const rec = recorder({ key: 'st5', dir, live: late2.live }); await rec.reset('c', async () => {}); await rec.step('eval', 'walk B', (t) => t.evaluate('walk B'));
    Object.assign(tab2.state, { d: 'moved by a timer', changed: true });
    await rec.step('eval', 'ask', (t) => t.evaluate('ask')); await rec.close(); }
  ok('a change since the last reading no question made is read before an answer kept by state is given: asked of the page as it stands', late2.asked.join() === 'walk B,ask', JSON.stringify(late2.asked));
  // a CDP method that may change what no reading sees, sent inside a question (a forced pseudo-class): that question and
  // all after it kept by the chain alone
  const forced = (p) => async (rec) => { await rec.step('eval', p, (t) => t.evaluate(p)); await rec.step('drawn-as', 'x', (t) => t.send('CSS.forcePseudoState', {})); await rec.step('eval', 'last', (t) => t.evaluate('last')); };
  for (const [i, w] of [[1, 'walk A'], [2, 'walk B']]) { const fp = statePage(); const rec = recorder({ key: 'st6', dir, live: fp.live }); await rec.reset('c', async () => {}); await forced(w)(rec); await rec.close(); if (i === 2) ok('a forced pseudo-class sent inside a question: neither it nor what follows it is found by state', fp.sent === 1 && fp.asked.includes('last'), JSON.stringify(fp)); }
  // verify: a question kept as one that leaves the page as it found it, now changing it, stops the reading
  const v2 = statePage(), v20 = v2.live; v2.live = async () => { const t = await v20(); const ev = t.evaluate; t.evaluate = async (e) => { if (e === 'last') t.state.changed = true; return ev(e); }; return t; };
  const vd = await combo(v2, 'st1', 'walk F', { after: qs, verify: true }).catch((e) => e);
  ok('verify stops the reading where a question kept by state now changes the page', vd instanceof Error && /verify.*changed the page/.test(vd.message), String(vd));
  ok('TOOLKIT_READ_CACHE=verify turns verify on', (process.env.TOOLKIT_READ_CACHE = 'verify', cacheVerify() && !cacheOff()) && (delete process.env.TOOLKIT_READ_CACHE, !cacheVerify()));
  ok('a question read around keeps its own text whole, as the page runs a script', readAround('a; "b\'"').includes(JSON.stringify('a; "b\'"')));
}

// the page's state in a real Chrome: the digest holds while nothing moves and moves with the DOM, a stylesheet's rules, the
// scroll and an open shadow root; a change undone gives the same digest back
{
  const { findChrome, launch, newPage, attach, navigate } = await import('../shared/cdp.mjs');
  const { pageReads } = await import('./read-cache.mjs');
  if (!fs.existsSync(findChrome())) ok('Chrome is here to read the page\'s state in (none found: install Chrome, the one browser these tests use)', false);
  else {
    const browser = await launch({});
    try {
      const tab = await attach(await newPage(browser.endpoint));
      await navigate(tab, 'http://127.0.0.1/', { html: '<style>#a{color:red}</style><div id=a style="height:2000px">x</div><div id=h></div><script>document.getElementById("h").attachShadow({mode:"open"}).innerHTML="<b>s</b>"</script>' });
      const read = () => pageReads.read(tab), at = async (expr) => { await tab.evaluate(expr); return read(); };
      const [d0] = await read(), [d1, moved1] = await read();
      ok('a page left alone reads the same digest, unchanged, and a digest is a SHA-256, never the page\'s text', d1 === d0 && !moved1 && /^[0-9a-f]{64}$/.test(d0), d0.slice(0, 80));
      const [dom] = await at('document.getElementById("a").textContent = "y"'), [back, movedBack] = await at('document.getElementById("a").textContent = "x"');
      ok('a DOM change moves the digest, and undone gives it back', dom !== d0 && back === d0 && movedBack);
      const [rule] = await at('document.styleSheets[0].insertRule("b{color:green}")');
      const [scroll] = await at('scrollTo(0, 50)'), [shadow] = await at('document.getElementById("h").shadowRoot.firstChild.textContent = "t"');
      ok('a stylesheet\'s rules, the scroll and an open shadow root each move the digest', new Set([d0, rule, scroll, shadow]).size === 4);
      // (the same page served at another port, as each run serves it, reads the same digest)
      const html = await tab.evaluate('document.documentElement.outerHTML');
      const at2 = async (url) => { await navigate(tab, url, { html }); await tab.evaluate('scrollTo(0, 50); 0'); await new Promise((r) => setTimeout(r, 50)); return (await read())[0]; };
      ok('the same page served at another port reads the same digest', await at2('http://127.0.0.1:8001/') === await at2('http://127.0.0.1:8002/'));
      await navigate(tab, 'http://127.0.0.1/', { html }); await tab.evaluate('scrollTo(0, 50); 0'); const [shadow2] = await read();
      const around = await pageReads.around(tab, 'document.getElementById("a").textContent');
      ok('a question read around answers as asked, the page unchanged before and after it', around.r === 'x' && around.a[0] === shadow2 && around.b[0] === shadow2 && !around.b[1]);
      const nothing = await pageReads.around(tab, 'void 0'), thrown = await pageReads.around(tab, 'throw new Error("boom")').then(() => null, (e) => e);
      // (review of 2026-12-18) an endless animation holds the digest; a picture loading late is seen as a change
      await tab.evaluate('document.head.insertAdjacentHTML("beforeend", "<style>@keyframes spin{to{rotate:1turn}} #h{animation:spin 1s linear infinite}</style>")');
      await new Promise((r) => setTimeout(r, 120)); const [spin] = await read(); await new Promise((r) => setTimeout(r, 120));
      const [spin2, spun] = await read();
      ok('an endless animation running holds the digest', spin2 === spin && !spun);
      await tab.evaluate('new Promise((r) => { const i = new Image(); i.onerror = i.onload = () => setTimeout(r, 50); document.body.append(i); i.src = "data:image/gif;base64,R0lGODlhAQABAAAAACw="; window.__img = i; })');
      // (an element's load never reaches the window: its path stops at the document; dispatched here so no mutation says it)
      await tab.evaluate('window.__pic = document.createElement("img"); document.body.append(window.__pic); 0');
      await read(); await tab.evaluate('window.__pic.dispatchEvent(new Event("load")); 0');
      const [, loaded] = await read();
      ok('a picture that loads after a reading is seen as a change at the next', loaded);
      ok('…an undefined answer stays undefined, and a throw is thrown', !('r' in nothing) && thrown instanceof Error && /boom/.test(thrown.message));
    } finally { await browser.close(); }
  }
}

ok('TOOLKIT_READ_CACHE=off turns it off', (process.env.TOOLKIT_READ_CACHE = 'off', cacheOff()) && (delete process.env.TOOLKIT_READ_CACHE, !cacheOff()));

fs.rmSync(dir, { recursive: true, force: true });
console.log(`${n} passed`);
