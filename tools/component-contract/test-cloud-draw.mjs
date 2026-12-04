#!/usr/bin/env node
// cloud-draw.mjs, offline: the parts and calls, their caps, the hash that refuses a copy not exact, the answers read,
// and the runner's handling of a lapsed sign-in, a mistyped call and a part the file no longer keeps.
import assert from 'node:assert/strict';
import { parts, callsFor, codeHash, answerOf, streamOf, cloudExec, CAP, NS, INLINE } from './cloud-draw.mjs';

let passed = 0;
const ok = (name, cond, detail) => { assert.ok(cond, `${name}${detail === undefined ? '' : `\n${JSON.stringify(detail).slice(0, 600)}`}`); passed++; console.log(`ok ${name}`); };

// a stand-in for the file: the document's shared plugin data, as the calls use it
const fakeFile = () => {
  const d = {};
  return { d, root: { getSharedPluginData: (ns, k) => d[`${ns} ${k}`] || '', setSharedPluginData: (ns, k, v) => { if (v) d[`${ns} ${k}`] = v; else delete d[`${ns} ${k}`]; }, getSharedPluginDataKeys: (ns) => Object.keys(d).filter((k) => k.startsWith(`${ns} `)).map((k) => k.slice(ns.length + 1)) } };
};
const Async = Object.getPrototypeOf(async () => {}).constructor;
const inFile = async (file, code) => { const saved = globalThis.figma; globalThis.figma = file; try { return JSON.stringify(await new Async(code)()); } finally { globalThis.figma = saved; } };

// a code like a drawing's: a head of its own, then a long run every drawing shares
const shared = Array.from({ length: 3000 }, (_, i) => `const v${i} = (x) => x + ${i}; // ${'pad '.repeat(i % 7)}`).join('\n') + '\n';
const codeOf = (name, extra = '') => `const NAME = ${JSON.stringify(name)};${extra}\n${shared}return { name: NAME, sum: v1(1) + v2999(1) };`;
const a = codeOf('Chip'), b = codeOf('Badge', ' const P = ' + JSON.stringify({ big: 'x'.repeat(3000) }) + ';');

ok('the parts join back into the code', parts(a).join('') === a && parts(b).join('') === b);
{
  const pa = new Set(parts(a).map(codeHash)), pb = parts(b).map(codeHash);
  ok('two codes that share a run of lines cut it the same way: all but their first parts are the same', pb.filter((h) => !pa.has(h)).length <= 2, pb.filter((h) => !pa.has(h)).length);
}
{
  const first = callsFor(a), kept = new Set(first.flatMap((c) => c.keeps));
  ok('every call holds under the cap', first.every((c) => c.code.length <= CAP + 2000) && first.length > 1, first.map((c) => c.code.length));
  const second = callsFor(b, new Set([...kept, ...parts(a).map(codeHash)]));
  ok('…and a code whose shared parts the file keeps is one small call', second.length === 1 && second[0].code.length < 12000, second.map((c) => c.code.length));
}
{ // run in the stand-in: kept once, then the run call joins them, holds each to its hash, runs it, answers inline
  const file = fakeFile();
  const calls = callsFor(a, new Set(), 'r1');
  const answers = [];
  for (const c of calls) answers.push(answerOf(await inFile(file, c.code)));
  ok('the calls keep their parts in the file, and the last runs the code joined', JSON.stringify(answers.at(-1)) === JSON.stringify({ value: { name: 'Chip', sum: 3002 } }) && Object.keys(file.d).filter((k) => k.startsWith(`${NS} part `)).length === calls.slice(0, -1).flatMap((c) => c.keeps).length, answers);
  // a copy with one character changed is refused in Figma, never run
  const ran = [];
  globalThis.__ran = ran;
  const c2 = callsFor(`globalThis.__ran.push(1);\n${a}`, new Set(Object.keys(file.d).map((k) => k.split(' part ')[1]).filter(Boolean)), 'r2');
  const last = c2.at(-1).code, at = last.indexOf('globalThis.__ran.push(1)');
  const mistyped = last.slice(0, at) + 'globalThis.__ran.push(2)' + last.slice(at + 24);
  let said = null; try { answerOf(await inFile(file, mistyped)); } catch (e) { said = e; }
  ok('a call whose code was not copied exactly is refused before anything runs', said && said.mistyped && /not copied exactly/.test(said.message) && !ran.length, said && said.message);
  ok('…and the same call copied exactly runs', JSON.stringify(answerOf(await inFile(file, last))) === JSON.stringify({ value: { name: 'Chip', sum: 3002 } }) && ran.length === 1);
  delete globalThis.__ran;
  // a kept part the file lost is named, so the runner keeps it again
  const lost = Object.keys(file.d).find((k) => k.includes(' part '));
  delete file.d[lost];
  let miss = null; try { answerOf(await inFile(file, callsFor(a, new Set(Object.keys(file.d).map((k) => k.split(' part ')[1]).filter(Boolean)).add(lost.split(' part ')[1]), 'r3').at(-1).code)); } catch (e) { miss = e; }
  ok('a part the file no longer keeps is named, never run without', miss && miss.missing === lost.split(' part ')[1]);
  // a large answer is kept in the file, in entries, for REST; a throw is the code's own message
  const big = answerOf(await inFile(file, callsFor(`return 'y'.repeat(${INLINE * 3});`, new Set(), 'r4').at(-1).code));
  ok('an answer past INLINE is kept in the file under the run\'s name, in entries', big.stored && big.stored.run === 'r4' && file.d[`${NS} answer r4 0`] && JSON.parse(Array.from({ length: big.stored.n }, (_, i) => file.d[`${NS} answer r4 ${i}`]).join('')).length === INLINE * 3, big);
  let threw = null; try { answerOf(await inFile(file, callsFor("throw new Error('refused: the page holds something');", new Set(), 'r5').at(-1).code)); } catch (e) { threw = e.message; }
  ok('…a code that throws is thrown here with its message, and the last run\'s kept answer is cleared', threw === 'refused: the page holds something' && !file.d[`${NS} answer r4 0`]);
  // code holding a comment's end (a regex, a string) is carried whole
  const ender = "const s = '/* a */'; const r = /x*/; return s + r.source;";
  ok('code that holds a comment\'s end is cut around it and carried whole', JSON.stringify(answerOf(await inFile(file, callsFor(ender, new Set(), 'r6').at(-1).code))) === JSON.stringify({ value: '/* a */x*' }));
}
{ // the stream a session prints, read
  const lines = [
    { type: 'system', subtype: 'init', mcp_servers: [{ name: 'plugin:figma:figma', status: 'connected' }], tools: ['mcp__plugin_figma_figma__use_figma', 'mcp__plugin_figma_figma__whoami'] },
    { type: 'assistant', message: { content: [{ type: 'tool_use', id: 't1', name: 'mcp__plugin_figma_figma__use_figma', input: { code: 'C1' } }] } },
    { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 't1', content: [{ type: 'text', text: '{"__cloud":"inline","value":"1"}' }] }] } },
    { type: 'result', total_cost_usd: 0.01, usage: { input_tokens: 5, output_tokens: 7 }, duration_ms: 900 },
  ].map((x) => JSON.stringify(x)).join('\n');
  const s = streamOf(lines);
  ok('the stream says the server\'s sign-in, the code sent, the tool\'s result and the cost', s.server === 'connected' && s.sent[0] === 'C1' && s.results[0] === '{"__cloud":"inline","value":"1"}' && s.cost === 0.01 && s.tools.length === 2);
}
{ // the runner
  const file = fakeFile();
  const store = async () => ({ parts: new Set(Object.keys(file.d).filter((k) => k.includes(' part ')).map((k) => k.split(' part ')[1])), entries: {} });
  const honest = async (calls) => ({ server: 'connected', tools: ['mcp__plugin_figma_figma__use_figma', 'mcp__plugin_figma_figma__whoami'], sent: calls.map((c) => c.code), results: await Promise.all(calls.map((c) => inFile(file, c.code))), cost: 0.001, usage: { input_tokens: 1, output_tokens: 1 } });
  let sessions = 0, others = null;
  const exec = cloudExec('K', 't', { run: async (calls, k, o) => { sessions++; others = o.others; return honest(calls); }, read: store });
  ok('cloudExec runs the code and gives its answer, keeping the parts once', JSON.stringify(await exec(a)) === JSON.stringify({ name: 'Chip', sum: 3002 }) && sessions === 1 && exec.cloud === true);
  await exec(b);
  ok('…a second code sends only its own parts, the server\'s other tools left out of the session', sessions === 2 && JSON.stringify(others) === '["mcp__plugin_figma_figma__whoami"]');
  // a copy the agent mistyped is made again
  let n = 0;
  const flaky = cloudExec('K', 't', { read: store, run: async (calls) => { n++; if (n > 1) return honest(calls); const bad = calls.map((c, i) => (i === calls.length - 1 ? { code: c.code.replace('"Flaky"', '"Flakz"') } : c)); return honest(bad); } });
  ok('a call the agent did not copy exactly is made again', JSON.stringify(await flaky(codeOf('Flaky'))) === JSON.stringify({ name: 'Flaky', sum: 3002 }) && n === 2, n);
  let said = null;
  try { await cloudExec('K', 't', { read: store, run: async () => ({ server: 'needs-auth', sent: [], results: [], cost: 0 }) })('return 1;'); } catch (e) { said = e.message; }
  ok('a lapsed sign-in stops at once, named, with what to do', /^refused: Figma's MCP server is needs-auth.*sign in again/.test(said || ''), said);
}
{ // a drawing in the cloud whose font the cloud lacks: its reason, from the drawing's own refused loads
  const { cloudFontsAbsent } = await import('./to-figma.mjs');
  const said = cloudFontsAbsent(['font of Brand Sans Semi Bold (The font "Brand Sans Semi Bold" could not be loaded. The font family "Brand Sans" does not exist.\n\nSome available fonts:\n- ABeeZee (Italic, Regular))', 'font of Brand Sans Semi Bold (The font "Brand Sans Semi Bold" could not be loaded.)', 'font of Inter Regular (no answer)', 'Label (a font of its words did not load: not set)']);
  ok('a font the cloud lacks is named once, from the drawing\'s refused loads; one left unanswered is not that', JSON.stringify(said) === '["Brand Sans Semi Bold"]', said);
}
console.log(`${passed}/${passed} passed`);
