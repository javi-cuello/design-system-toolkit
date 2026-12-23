#!/usr/bin/env node
// tools/component-contract/lend.mjs: the keys the cloud lends a Desktop Bridge drawing, kept per file and checked alive,
// and the names of the keys a contract prefers, kept per library. Offline: the bridge and the cloud are stand-ins.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { lend, namesOf, aliveCode, lentFile, namesFile, LENT_DAYS, NAMES_MS } from './lend.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lend-'));
process.env.TOOLKIT_LENT_DIR = dir;
let n = 0;
const ok = (c, msg, got) => { assert.ok(c, `${msg}${got === undefined ? '' : `: ${JSON.stringify(got)}`}`); n++; };
const DAY = 24 * 3600 * 1000, NOW = 1_800_000_000_000;
const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;

// a file the bridge reads by id: nodes, styles and variables, each with its key; `silent` makes it throw
const file = (held) => {
  const by = (id) => held[id] || null, seen = [];
  const figma = { getNodeByIdAsync: async (id) => by(id), getStyleByIdAsync: async (id) => by(id), variables: { getVariableByIdAsync: async (id) => by(id) } };
  const exec = async (code) => { seen.push(code); if (file.silent) throw new Error('no answer'); return new AsyncFunction('figma', code)(figma); };
  return { exec, seen };
};
const cloudOf = (answer) => { const asked = []; return { asked, cloud: async (code) => { const L = JSON.parse(code.match(/^const [LK] = (.*?); const out/)[1]); asked.push(L); return typeof answer === 'function' ? answer(L) : answer; } }; };
// (the cache of the file `into`, written into the temp folder lentFile reads under TOOLKIT_LENT_DIR)
const put = (into, j) => fs.writeFileSync(path.join(dir, `${into}.json`), JSON.stringify(j));
const read = (at) => JSON.parse(fs.readFileSync(at, 'utf8'));

// aliveCode: a node, a style and a variable held under their key pass; a node gone, or one whose key is another's, does not
{ const f = file({ '1:1': { key: 'A' }, 'S:2': { key: 'B' }, 'V:3': { key: 'C' }, '1:4': { key: 'OTHER' } });
  const alive = await f.exec(aliveCode([['A', { id: '1:1' }], ['B', { id: 'S:2', style: true }], ['C', { id: 'V:3', variable: true }], ['D', { id: '1:4' }], ['E', { id: '9:9' }]]));
  ok(JSON.stringify(alive) === '["A","B","C"]', 'aliveCode: a node, style and variable of their key pass; another key\'s node or one gone does not', alive); }

// an import that answers leaves no deadline running in Figma behind it (each held the file's plugin 20 s, 2026-12-23)
{ const { lendCode, nameCode } = await import('./lend.mjs'), node = { id: '1:1', key: 'A', name: 'A' };
  const got = async () => node, figma = { importComponentSetByKeyAsync: got, importComponentByKeyAsync: got, importStyleByKeyAsync: got, variables: { importVariableByKeyAsync: got } };
  const timers = () => process.getActiveResourcesInfo().filter((r) => r === 'Timeout').length, before = timers();
  await new AsyncFunction('figma', lendCode([{ key: 'A' }, { key: 'B', style: true }, { key: 'C', variable: true }]))(figma);
  await new AsyncFunction('figma', nameCode(['A']))(figma);
  ok(timers() === before, 'lendCode and nameCode: an answered import drops its deadline', timers() - before); }

// aliveCode past its run's deadline (globalThis.__toolkitDeadline, figma-audit server.mjs): a lookup that never answers
// ends the code 5 s before it, answering null (the file silent: every kept id checked as it is taken), so its run never
// outlasts its call in Figma and holds the file (report d4c0f1e1)
{ const figma = { getNodeByIdAsync: () => new Promise(() => {}) };
  globalThis.__toolkitDeadline = Date.now() + 5300;
  const t0 = Date.now();
  let got; try { got = await new AsyncFunction('figma', aliveCode([['A', { id: '1:1' }]]))(figma); } finally { delete globalThis.__toolkitDeadline; }
  ok(got === null && Date.now() - t0 < 2000, 'aliveCode: a lookup that never answers ends by the deadline, answering null', got); }

// a kept id the file still holds is taken without asking; one whose node is another key's, or gone, is lent again
{ const at = lentFile('F1');
  put('F1', { A: { id: '1:1', at: NOW - DAY }, B: { id: '1:2', at: NOW - DAY }, C: { id: '1:3', at: NOW - DAY } });
  const f = file({ '1:1': { key: 'A' }, '1:2': { key: 'WRONG' }, '7:2': { key: 'B' }, '7:3': { key: 'C' } });
  const c = cloudOf({ B: { id: '7:2' }, C: { id: '7:3' } });
  const r = await lend([{ key: 'A' }, { key: 'B' }, { key: 'C' }], { at, exec: f.exec, cloud: c.cloud, now: NOW, sleep: async () => {} });
  ok(JSON.stringify(c.asked) === '[[{"key":"B"},{"key":"C"}]]' && r.asked === 2, 'a stale kept id (another key\'s node, a node gone) is lent again; a live one is not asked', c.asked);
  ok(JSON.stringify(r.lent) === '{"A":{"id":"1:1"},"B":{"id":"7:2"},"C":{"id":"7:3"}}' && !r.missing.length, 'the drawing is given each id, without its date', r.lent);
  ok(read(at).B.id === '7:2' && read(at).A.at === NOW, 'the cache keeps the new ids, and the date a kept one was last found alive', read(at)); }

// the alive check unanswered: every kept entry is kept, and said; nothing is asked again of the cloud
{ const at = lentFile('F2');
  put('F2', { A: { id: '1:1', at: NOW - DAY } });
  const f = file({}); file.silent = true;
  const c = cloudOf({});
  const r = await lend([{ key: 'A' }], { at, exec: f.exec, cloud: c.cloud, now: NOW, sleep: async () => {} });
  file.silent = false;
  ok(r.lent.A && r.lent.A.id === '1:1' && !c.asked.length && read(at).A && /did not answer which of 1 id\(s\) lent before/.test(r.said.join()), 'the alive check unanswered keeps every kept entry, and says so', r); }

// an entry unused for LENT_DAYS is dropped from the cache unread, and lent again when wanted
{ const at = lentFile('F3');
  put('F3', { A: { id: '1:1', at: NOW - LENT_DAYS * DAY - 1 }, Z: { id: '1:9', at: NOW - LENT_DAYS * DAY - 1 } });
  const f = file({ '1:1': { key: 'A' } }), c = cloudOf({ A: { id: '1:1' } });
  await lend([{ key: 'A' }], { at, exec: f.exec, cloud: c.cloud, now: NOW, sleep: async () => {} });
  ok(c.asked.length === 1 && !('Z' in read(at)) && read(at).A.at === NOW, `an entry older than ${LENT_DAYS} days is dropped, and one wanted lent again`, read(at)); }

// a fresh id is taken once the desktop app's copy holds it, asked again until it does; one it never holds is missing,
// never given to the drawing (whose own import of it may never answer) and never kept
{ const at = lentFile('F4');
  const held = {}, f = file(held);
  const c = cloudOf({ A: { id: '1:1' }, B: { id: '1:2' } });
  let polls = 0;
  const sleep = async () => { polls++; if (polls === 2) held['1:1'] = { key: 'A' }; };
  const r = await lend([{ key: 'A' }, { key: 'B' }], { at, exec: f.exec, cloud: c.cloud, now: NOW, tries: 4, sleep });
  ok(JSON.stringify(r.lent) === '{"A":{"id":"1:1"}}' && JSON.stringify(r.missing) === '["B"]', 'a fresh id is given once the copy holds it; one it never holds is missing, not given', r);
  ok(polls === 3 && !('B' in read(at)) && read(at).A, 'asked again `tries` times in all, and a missing one never kept', { polls, kept: read(at) }); }

// (report 59780263) the copy that never answers which it holds is not a copy that lacks them: the last check's error is
// given as `unread`, for the refusal to say why, never "not yet in the Figma app's copy" (a service of another checkout
// refused every check, and the drawing said the five keys had not arrived)
{ const at = lentFile('F4u');
  const f = file({}), c = cloudOf({ A: { id: '1:1' } });
  file.silent = true;
  const r = await lend([{ key: 'A' }], { at, exec: f.exec, cloud: c.cloud, now: NOW, tries: 2, sleep: async () => {} }).finally(() => { file.silent = false; });
  ok(JSON.stringify(r.missing) === '["A"]' && r.unread === 'no answer', 'a copy that answered no check: its keys missing, and why given as unread', r);
  const held = {}, g = file(held), d = cloudOf({ A: { id: '1:1' } });
  const s = await lend([{ key: 'A' }], { at: lentFile('F4v'), exec: g.exec, cloud: d.cloud, now: NOW, tries: 2, sleep: async () => {} });
  ok(JSON.stringify(s.missing) === '["A"]' && !s.unread, 'a copy that answered and lacks them: no unread', s); }

// (2026-12-15) an id lent before the library's last version (`since`) is lent again and said, never taken: the file keeps
// the copy it imported until it accepts the update, and a page header placed the Button lent before the publish, its 36
// against the library's 32. One lent since is taken; one from a cache that kept no lentAt counts as before it
{ const at = lentFile('F5'), PUB = NOW - DAY;
  put('F5', { A: { id: '1:1', at: NOW - 1000, lentAt: PUB - 1000 }, B: { id: '1:2', at: NOW - 1000, lentAt: PUB + 1000 }, C: { id: '1:3', at: NOW - 1000 } });
  const f = file({ '1:1': { key: 'A' }, '1:2': { key: 'B' }, '1:3': { key: 'C' }, '9:1': { key: 'A' }, '9:3': { key: 'C' } });
  const c = cloudOf({ A: { id: '9:1' }, C: { id: '9:3' } });
  const r = await lend([{ key: 'A' }, { key: 'B' }, { key: 'C' }], { at, exec: f.exec, cloud: c.cloud, since: PUB, now: NOW, sleep: async () => {} });
  ok(JSON.stringify(c.asked) === '[[{"key":"A"},{"key":"C"}]]' && r.lent.A.id === '9:1' && r.lent.B.id === '1:2' && r.lent.C.id === '9:3', 'an id lent before the library\'s version is lent again, never taken; one lent since is taken', { asked: c.asked, lent: r.lent });
  ok(r.said.some((x) => /^2 id\(s\) lent before the library's version of .* lent again/.test(x)) && read(at).A.lentAt === NOW && read(at).B.lentAt === PUB + 1000 && !('lentAt' in r.lent.A), '…said, the new id kept with when it was lent, never given to the drawing', { said: r.said, kept: read(at) });
  const none = await lend([{ key: 'B' }], { at, exec: f.exec, cloud: cloudOf({}).cloud, now: NOW, sleep: async () => {} });
  ok(none.lent.B.id === '1:2' && !none.said.length, '…no version given: every live id taken, as before', none); }

// (2026-12-15 review) an id taken as lent before is checked against the snapshot's publish alone: said with its date, as a
// library published after the snapshot is not seen. And `since` per key (to-figma lentSince), each its own library's
// version: one lent between two libraries' publishes is lent again against the later one's alone
{ const at = lentFile('F7'), P1 = NOW - 3 * DAY, P2 = NOW - DAY;
  put('F7', { A: { id: '1:1', at: NOW - 1000, lentAt: NOW - 2 * DAY }, B: { id: '1:2', at: NOW - 1000, lentAt: NOW - 2 * DAY } });
  const f = file({ '1:1': { key: 'A' }, '1:2': { key: 'B' }, '9:2': { key: 'B' } });
  const c = cloudOf({ B: { id: '9:2' } });
  const r = await lend([{ key: 'A' }, { key: 'B' }], { at, exec: f.exec, cloud: c.cloud, since: (k) => (k === 'A' ? P1 : P2), now: NOW, sleep: async () => {} });
  ok(JSON.stringify(c.asked) === '[[{"key":"B"}]]' && r.lent.A.id === '1:1' && r.lent.B.id === '9:2', 'since per key: an id lent after its own library\'s version is taken, one lent before its own (another library\'s later) is lent again', { asked: c.asked, lent: r.lent });
  ok(r.said.some((x) => x === `1 id(s) lent before taken, checked against the snapshot's publish of ${new Date(P1).toISOString()}; retake the snapshot to check a later one`)
    && r.said.some((x) => x.startsWith(`1 id(s) lent before the library's version of ${new Date(P2).toISOString()} lent again`)), '…the one taken said with the publish it was checked against, and to retake for a later one', r.said); }

// the cloud refusing: nothing lent, said, and the drawing imports them itself
{ const at = lentFile('F5'), f = file({});
  const r = await lend([{ key: 'A' }], { at, exec: f.exec, cloud: async () => { throw new Error('refused: no token\nmore'); }, now: NOW, sleep: async () => {} });
  ok(!Object.keys(r.lent).length && !r.missing.length && /the cloud did not answer: refused: no token; those imported here/.test(r.said.join()), 'the cloud refusing lends nothing, and says so on one line', r); }

// names, per library: a found name kept for NAMES_MS, a key with no component (null) given this run but never kept
{ const at = namesFile('LIB');
  ok(at !== namesFile('OTHER') && /names-LIB\.json$/.test(at), 'the names are kept per library', at);
  const c = cloudOf((K) => Object.fromEntries(K.map((k) => [k, k === 'gone' ? null : k === 'quiet' ? undefined : `Name ${k}`]).filter(([, v]) => v !== undefined)));
  const first = await namesOf(['a', 'gone', 'quiet'], { at, cloud: c.cloud, now: NOW });
  ok(JSON.stringify(first) === '{"a":"Name a","gone":null}' && JSON.stringify(read(at)) === JSON.stringify({ a: { name: 'Name a', at: NOW } }), 'a name kept; a key with no component given as null but never kept; one unsettled left for the walk', { first, kept: read(at) });
  const second = await namesOf(['a', 'gone'], { at, cloud: c.cloud, now: NOW + 1000 });
  ok(JSON.stringify(c.asked[1]) === '["gone"]' && second.a === 'Name a' && second.gone === null, 'next run: the kept name taken, the null asked again', c.asked);
  const later = await namesOf(['a'], { at, cloud: c.cloud, now: NOW + NAMES_MS });
  ok(JSON.stringify(c.asked[2]) === '["a"]' && later.a === 'Name a' && read(at).a.at === NOW + NAMES_MS, 'a name older than NAMES_MS is asked again, so a renamed component is named anew', c.asked);
  ok(JSON.stringify(await namesOf([], { at, cloud: async () => { throw new Error('never'); } })) === '{}', 'no keys, no ask'); }

fs.rmSync(dir, { recursive: true, force: true });
console.log(`${n} passed`);
