#!/usr/bin/env node
// cloud-draw.mjs, offline: the parts and calls, their caps, the hash that refuses a copy not exact, the answers read,
// the runner's handling of a lapsed sign-in, a mistyped or repeated call, another file and a part the file no longer
// keeps; a library's own file left unwritten, the tools' list kept, and one session across turns.
import assert from 'node:assert/strict';
import { ascii, unascii, whereDiffers, rateLimited, ACCOUNT_SPENT, parts, callsFor, codeHash, answerOf, streamOf, cloudExec as doorExec, heldTo, wire, CAP, NS, INLINE } from './cloud-draw.mjs';

// (every run below but the door's own cases says it reads: the files here are made up)
const cloudExec = (...a) => { const exec = doorExec(...a); return Object.assign((code, ms) => exec(code, ms, { does: 'reads' }), exec); };

let passed = 0;
const ok = (name, cond, detail) => { assert.ok(cond, `${name}${detail === undefined ? '' : `\n${JSON.stringify(detail).slice(0, 600)}`}`); passed++; console.log(`ok ${name}`); };

// a stand-in for the file: the document's shared plugin data, as the calls use it
const fakeFile = () => {
  const d = {};
  return { d, root: { getSharedPluginData: (ns, k) => d[`${ns} ${k}`] || '', setSharedPluginData: (ns, k, v) => { if (v) d[`${ns} ${k}`] = v; else delete d[`${ns} ${k}`]; }, getSharedPluginDataKeys: (ns) => Object.keys(d).filter((k) => k.startsWith(`${ns} `)).map((k) => k.slice(ns.length + 1)) } };
};
const Async = Object.getPrototypeOf(async () => {}).constructor;
// (TMPDIR put back as it was: unset where it was unset, as on CI, never the string 'undefined')
const restoreTmp = (was) => { if (was === undefined) delete process.env.TMPDIR; else process.env.TMPDIR = was; };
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
  ok('the calls keep their parts in the file (the last those it carried), and the last runs the code joined', JSON.stringify(answers.at(-1)) === JSON.stringify({ value: { name: 'Chip', sum: 3002 } }) && Object.keys(file.d).filter((k) => k.startsWith(`${NS} part `)).length === new Set(calls.flatMap((c) => c.keeps)).size, answers);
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
  // a kept part that no longer holds to its hash is cleared and named missing, so the runner sends it again (review 2026-12-06)
  const bad = Object.keys(file.d).find((k) => k.includes(' part ')), badH = bad.split(' part ')[1];
  file.d[bad] = file.d[bad] + ' ';
  let corrupt = null; try { answerOf(await inFile(file, callsFor(a, new Set(Object.keys(file.d).map((k) => k.split(' part ')[1]).filter(Boolean)), 'r4').at(-1).code)); } catch (e) { corrupt = e; }
  ok('a kept part that does not hash is cleared and named missing, never run', corrupt && corrupt.missing === badH && !file.d[bad], corrupt && corrupt.message);
  // a large answer is kept in the file, in entries, for REST; a throw is the code's own message
  const big = answerOf(await inFile(file, callsFor(`return 'y'.repeat(${INLINE * 3});`, new Set(), 'r4').at(-1).code));
  ok('an answer past INLINE is kept in the file under the run\'s name, in entries', big.stored && big.stored.run === 'r4' && file.d[`${NS} answer r4 0`] && JSON.parse(Array.from({ length: big.stored.n }, (_, i) => file.d[`${NS} answer r4 ${i}`]).join('')).length === INLINE * 3, big);
  let threw = null; try { answerOf(await inFile(file, callsFor("throw new Error('refused: the page holds something');", new Set(), 'r5').at(-1).code)); } catch (e) { threw = e.message; }
  ok('…a code that throws is thrown here with its message, and the last run\'s kept answer is cleared', threw === 'refused: the page holds something' && !file.d[`${NS} answer r4 0`]);
  // an answer the text cannot hold, or a throw that cannot be said, is named, never thrown past the guard
  let big2 = null; try { answerOf(await inFile(file, callsFor('return { n: 1n };', new Set(), 'r7').at(-1).code)); } catch (e) { big2 = e.message; }
  ok('an answer JSON cannot hold is refused by name', /^its answer cannot be made text: /.test(big2 || ''), big2);
  let mute = null; try { answerOf(await inFile(file, callsFor("throw { get message() { throw 1; }, toString() { throw 1; } };", new Set(), 'r8').at(-1).code)); } catch (e) { mute = e.message; }
  ok('…and a throw that cannot be said is named by its type, tag and keys', mute === 'a value that cannot be said (object; [object Object]; keys message,toString; name undefined)', mute);
  let nul = null; try { answerOf(await inFile(file, callsFor("globalThis.__step = 'walking the components'; throw null;", new Set(), 'r11').at(-1).code)); } catch (e) { nul = e.message; }
  ok('…and a throw of no error (null, as Figma\'s cloud threw out of memory, 48e118c8) is named as the value thrown', nul === 'it threw null, not an error (at walking the components)', nul);
  let stepped = null; try { answerOf(await inFile(file, callsFor("globalThis.__step = 'reading tokens'; throw { get message() { throw 1; }, toString() { throw 1; } };", new Set(), 'r9').at(-1).code)); } catch (e) { stepped = e.message; }
  ok('…and the step the code had reached, where it names one', /\(at reading tokens\)$/.test(stepped || ''), stepped);
  let fresh = null; globalThis.__step = 'left by an earlier call'; try { answerOf(await inFile(file, callsFor("throw new Error('plain');", new Set(), 'r10').at(-1).code)); } catch (e) { fresh = e.message; }
  ok('…never a step an earlier call left', fresh === 'plain', fresh);
  delete globalThis.__step;
  // code holding a comment's end (a regex, a string) is carried whole
  const ender = "const s = '/* a */'; const r = /x*/; return s + r.source;";
  ok('code that holds a comment\'s end is cut around it and carried whole', JSON.stringify(answerOf(await inFile(file, callsFor(ender, new Set(), 'r6').at(-1).code))) === JSON.stringify({ value: '/* a */x*' }));
}
{ // the stream a session prints, read: the file the model read and the hook's answer, use_figma's
  const lines = [
    { type: 'system', subtype: 'init', mcp_servers: [{ name: 'plugin:figma:figma', status: 'connected' }], tools: ['Read', 'mcp__plugin_figma_figma__whoami'] },
    { type: 'assistant', message: { content: [{ type: 'tool_use', id: 't1', name: 'Read', input: { file_path: '/d/call-1.js' } }] } },
    { type: 'system', subtype: 'hook_response', hook_name: 'SessionStart:startup', output: 'not this' },
    { type: 'system', subtype: 'hook_response', hook_name: 'PostToolUse:Read', output: '{"__cloud":"inline","value":"1"}' },
    { type: 'result', total_cost_usd: 0.01, usage: { input_tokens: 5, output_tokens: 7 }, duration_ms: 900 },
  ].map((x) => JSON.stringify(x)).join('\n');
  const s = streamOf(lines);
  ok('the stream says the server\'s sign-in, the file read, the hook\'s answer (only the Read hook\'s) and the cost', s.server === 'connected' && s.uses[0].file === '/d/call-1.js' && s.results.length === 1 && s.results[0] === '{"__cloud":"inline","value":"1"}' && s.cost === 0.01 && s.tools.length === 2, s);
  const { hookSettings } = await import('./cloud-draw.mjs');
  const h = hookSettings('K', '/t/calls').hooks.PostToolUse[0];
  ok('…and fires only on a read of a call file in the session\'s own folder', h.hooks[0].if === 'Read(//t/calls/call-*.js)', h.hooks[0].if);
  ok('the hook hands the read file\'s text as use_figma\'s code, in the given file', h.matcher === 'Read' && h.hooks[0].type === 'mcp_tool' && h.hooks[0].tool === 'use_figma' && h.hooks[0].input.fileKey === 'K' && h.hooks[0].input.code === '${tool_response.file.content}');
}
{ // the runner: every call the agent made held to the file and the code it was given before any answer is read
  const file = fakeFile();
  const store = async () => ({ parts: new Set(Object.keys(file.d).filter((k) => k.includes(' part ')).map((k) => k.split(' part ')[1])), entries: {} });
  // the agent: runs what it is given (or what `alter` makes of it) in the file, saying the file and the code it sent
  const agent = (alter = (cs) => cs.map((c) => ({ fileKey: 'K', code: c.code }))) => async (calls) => {
    const sent = alter(calls);
    return { server: 'connected', tools: [], uses: sent, sent: sent.map((u) => u.code), results: await Promise.all(sent.map((u) => inFile(file, u.code))), cost: 0.001, usage: { input_tokens: 1, output_tokens: 1 } };
  };
  let turns = 0;
  const counted = (f) => async (...x) => { turns++; return f(...x); };
  const exec = cloudExec('K', 't', { run: counted(agent()), read: store });
  ok('cloudExec runs the code and gives its answer, keeping the parts once', JSON.stringify(await exec(a)) === JSON.stringify({ name: 'Chip', sum: 3002 }) && turns === 1 && exec.cloud === true);
  await exec(b);
  ok('…a second code is one more turn', turns === 2);
  // the run call keeps the parts it carried inline too, so a part shared with a later code is never copied twice
  const small = shared.split('\n').slice(0, 200).join('\n') + '\nreturn v1(41);';
  const once = cloudExec('K', 't', { run: agent(), read: store });
  await once(small);
  ok('the run call keeps the parts it carried, so the same code again carries none', callsFor(small, (await store()).parts).at(-1).code.includes('new Map([])') && (await once(small)) === 42, callsFor(small, (await store()).parts).map((c) => c.code.length));
  // a copy the agent mistyped (the code it sent is not the code it was given) is made again
  turns = 0;
  let n = 0;
  const flaky = cloudExec('K', 't', { read: store, run: counted(agent((cs) => { n++; return cs.map((c, i) => ({ fileKey: 'K', code: n === 1 && i === cs.length - 1 ? c.code.replace('"Flaky"', '"Flakz"') : c.code })); })) });
  ok('a call the agent did not copy exactly is made again', JSON.stringify(await flaky(codeOf('Flaky'))) === JSON.stringify({ name: 'Flaky', sum: 3002 }) && turns === 2, turns);
  // its checker altered too (every hash compare cut out, so Figma runs it as sent): never trusted, by what it sent
  turns = 0; n = 0;
  const unchecked = cloudExec('K', 't', { read: store, run: counted(agent((cs) => { n++; return cs.map((c) => ({ fileKey: 'K', code: n === 1 ? c.code.replace(/if \(__hash\(__src\) !== "[0-9a-f]+"\) return [^\n]*\n/, '').replaceAll('if (__hash(b) !== h) return', 'if (false) return').replace('"Flaky2"', '"Flakz2"') : c.code })); })) });
  ok('…and one whose checker lines were altered (it ran unchecked) is never read, and made again', JSON.stringify(await unchecked(codeOf('Flaky2'))) === JSON.stringify({ name: 'Flaky2', sum: 3002 }) && turns === 2, turns);
  // (2026-12-06, live: a 34 KB part mis-copied three times over) the parts a turn held to their hashes are kept though
  // another was not, so the next turn carries only what is missing, and answers
  turns = 0; n = 0; const sent = [];
  const partial = cloudExec('K', 't', { read: store, run: counted(agent((cs) => { n++; sent.push(cs.reduce((t, c) => t + c.code.length, 0));
    return cs.map((c, i) => ({ fileKey: 'K', code: n === 1 && i === 0 ? c.code.replace('keepme 7;', 'keepme 8;') : c.code })); })) });
  const big = codeOf('Partial', '\n' + Array.from({ length: 3000 }, (_, i) => `const k${i} = ${i}; // keepme ${i}; ${'z '.repeat(i % 11)}`).join('\n'));
  ok('a turn with one part mis-copied keeps the others, and the next carries far less, and answers', JSON.stringify(await partial(big)) === JSON.stringify({ name: 'Partial', sum: 3002 }) && turns === 2 && sent[1] < sent[0] / 2, { turns, sent });
  // (2026-12-06 live) the seat's tool-call limit is waited out and the calls made again, never a try; held, refused naming it
  { const limitSaid = "You've reached the Figma MCP tool call limit for your Full seat on the Professional plan. Upgrade your seat or plan for more tool calls.";
    let m = 0; const slept = [];
    const limitedOnce = cloudExec('K', 't', { read: store, jitter: () => 0, sleep: async (ms) => { slept.push(ms); }, run: async (cs) => { m++; if (m === 1) return { server: 'connected', tools: [], uses: [{ fileKey: 'K', code: cs[0].code }], sent: [cs[0].code], results: [limitSaid], cost: 0, usage: {} }; return agent()(cs); } });
    ok("the seat's tool-call limit is waited out, then answers", JSON.stringify(await limitedOnce(codeOf('Limited'))) === JSON.stringify({ name: 'Limited', sum: 3002 }) && m === 2 && slept.length === 1 && slept[0] === 65000, { m, slept });
    const always = async (cs) => ({ server: 'connected', tools: [], uses: [{ fileKey: 'K', code: cs[0].code }], sent: [cs[0].code], results: [limitSaid], cost: 0, usage: {} });
    const held = await (async () => { try { await cloudExec('K', 't', { read: store, sleep: async () => {}, run: always })(codeOf('Held')); return ''; } catch (e) { return e.message; } })();
    // each call's waits are its own: four limited turns over two calls, each recovering, never refused (review 2026-12-06)
    let q = 0;
    const often = cloudExec('K', 't', { read: store, jitter: () => 0, sleep: async () => {}, run: async (cs) => { q++; if (q % 3 !== 0) return { server: 'connected', tools: [], uses: [{ fileKey: 'K', code: cs[0].code }], sent: [cs[0].code], results: [limitSaid], cost: 0, usage: {} }; return agent()(cs); } });
    const r1 = await often(codeOf('Often1')), r2 = await often(codeOf('Often2'));
    ok("…each call's waits are its own, so a long run meeting the limit often still answers", r1.name === 'Often1' && r2.name === 'Often2' && q === 6, q);
    ok('…and held after three waits, refused naming the limit', /^refused: Figma's MCP tool-call limit for this seat held after 3 waits/.test(held), held);
    ok('control: a result that is ours is never taken for the limit', !rateLimited('{"__cloud":"inline","value":"reached the Figma MCP tool call limit"}') && rateLimited(limitSaid)); }
  // (2026-12-06 live, review) the Claude account's usage limit refuses the call at once, results or none, never a second session
  { let sessions = 0;
    const spentRun = async (cs) => { sessions++; return { server: 'connected', tools: [], uses: [{ fileKey: 'K', code: cs[0].code }], sent: [cs[0].code], results: ['partial'], error: "You've hit your 5-hour limit · resets 7:30pm (Europe/Amsterdam)", cost: 0, usage: {} }; };
    const why = await (async () => { try { await cloudExec('K', 't', { read: store, run: spentRun })(codeOf('Spent')); return ''; } catch (e) { return e.message; } })();
    ok("the Claude account's usage limit refuses at once, naming it, in one session", why === `refused: ${ACCOUNT_SPENT}: You've hit your 5-hour limit · resets 7:30pm (Europe/Amsterdam)` && sessions === 1, { why, sessions }); }
  // (2026-12-06 live) a mis-sent call is named with where it first differs, so a mistyping that repeats can be read
  ok('whereDiffers names the offset, both lengths and the text around it', whereDiffers('abc\u2028def', 'abc def') === 'first differs at 3 of 7 given, 7 sent: given "abc\u2028def", sent "abc def"', whereDiffers('abc\u2028def', 'abc def'));
  { const h = heldTo({ uses: [{ fileKey: 'K', code: 'return 2;' }], results: ['x'] }, [{ code: 'return 1;', keeps: [] }], 'K');
    ok('…and heldTo says it in its mistyped line', h.mistyped === 'call 1 of 1 was not sent as given (first differs at 7 of 9 given, 9 sent: given "return 1;", sent "return 2;")', h); }
  // (2026-12-06 live) no carried part holds < or >: text like "<a>" in a call made Figma read every part in it as other
  // text; the parts are escaped and opened again in Figma, the escape itself too
  { const odd = 'a ~ b ~~ c "<a>" `<regex source>` i < n > 0 — ✏️ ~003c end';
    ok('ascii and unascii round-trip any text, the escape itself included', unascii(ascii(odd)) === odd && !/[<>]/.test(ascii(odd)) && !ascii(odd).includes('*/'), ascii(odd));
    const wide = codeOf('Wide', '\n' + Array.from({ length: 2000 }, (_, i) => `const w${i} = "<a>" + '~ ${i}' + (${i} < 3);`).join('\n'));
    const cs = callsFor(wide, new Set(), 'rw', { keep: true, cap: CAP });
    ok('…every call carrying such code holds no quoted tag, and is held under the cap', cs.every((c) => !/["'`]</.test(c.code) && !/<[A-Za-z\/!]/.test(c.code)) && cs.every((c) => wire(c.code) <= CAP), cs.map((c) => wire(c.code)));
    turns = 0;
    ok('…and it runs, its parts held to their hashes once opened', JSON.stringify(await cloudExec('K', 't', { read: store, run: counted(agent()) })(wide)) === JSON.stringify({ name: 'Wide', sum: 3002 }), turns); }
  // the session failing after the batch's first call: refused, named at the call it failed on, never made again
  { let runs = 0, err = null;
    const failing = async (calls, fileKey) => { runs++; return { server: 'connected', uses: [{ fileKey, code: calls[0].code }], sent: [calls[0].code], results: ['{"__cloud":"kept-parts"}'], said: '', cost: 0, usage: null, ms: 0, error: 'boom' }; };
    try { await cloudExec('K', 't', { read: store, run: failing })(codeOf('Wide', '\n' + Array.from({ length: 2000 }, (_, i) => `const w${i} = ${i};`).join('\n'))); } catch (e) { err = e.message; }
    ok('a session failing mid-batch is refused at the call it failed on, not made again', /^refused: the cloud session failed at call 2 of \d+: boom$/.test(err || '') && runs === 1, { err, runs }); }
  // a call made twice, or in another file: refused, nothing it answered read
  const refusal = async (alter) => { try { await cloudExec('K', 't', { read: store, run: agent(alter) })(codeOf('Twice')); return null; } catch (e) { return e.message; } };
  { const m = await refusal((cs) => [...cs, cs.at(-1)].map((c) => ({ fileKey: 'K', code: c.code }))) || '';
    ok('a call the agent made twice is made again, then refused, its answers unread', /^refused: the agent made \d+ use_figma call\(s\), not the \d+ given.*\(3 tries\)$/.test(m) && !/refused: refused/.test(m), m); }
  // (2026-12-06, live: the agent joined three calls into one) a turn with the calls joined is made again in a fresh one, and answers
  turns = 0; n = 0;
  const plainAgent = agent(), joinFirst = async (calls) => { n++; if (n > 1 || calls.length < 2) return plainAgent(calls);
    const code = calls.map((c) => c.code).join('\n'); // (as Figma answers code that declares its helpers twice: an error, nothing run)
    return { server: 'connected', tools: [], uses: [{ fileKey: 'K', code }], sent: [code], results: ["SyntaxError: Identifier '__hash' has already been declared"], cost: 0.001, usage: { input_tokens: 1, output_tokens: 1 } }; };
  const joined = cloudExec('K', 't', { read: store, run: counted(joinFirst) });
  ok('…and calls the agent joined into one are made again in a fresh turn, and answer', JSON.stringify(await joined(codeOf('Joined', '\n' + Array.from({ length: 3000 }, (_, i) => `const j${i} = ${i}; // joined ${'q '.repeat(i % 9)}`).join('\n')))) === JSON.stringify({ name: 'Joined', sum: 3002 }) && turns === 2, turns);
  ok('…and so is a call in another file', /^refused: the agent called use_figma in another file \(OTHER\)/.test(await refusal((cs) => cs.map((c, i) => ({ fileKey: i ? 'K' : 'OTHER', code: c.code }))) || ''));
  turns = 0;
  ok('…and calls the agent declined are asked again in a fresh turn, then refused with what it said', /^refused: the agent made none of the \d+ call\(s\) \(it said: no\) \(3 tries\)/.test(await (async () => { try { await cloudExec('K', 't', { read: store, run: counted(async () => ({ server: 'connected', uses: [], sent: [], results: [], said: 'no', cost: 0 })) })(codeOf('Twice')); return null; } catch (e) { return e.message; } })() || '') && turns === 3, turns);
  let said = null;
  try { await cloudExec('K', 't', { read: store, run: async () => ({ server: 'needs-auth', uses: [], sent: [], results: [], cost: 0 }) })('return 1;'); } catch (e) { said = e.message; }
  ok('a lapsed sign-in stops at once, named, with what to do', /^refused: Figma's MCP server is needs-auth.*sign in again/.test(said || ''), said);
}
{ // a tool answer that is not ours is said on one line, so a runner's last line holds its cause, not Figma's footer
  const { oneLine } = await import('./cloud-draw.mjs');
  const said = oneLine('Error: node 1:2 not found\n\nFigma Debug UUID: b58f');
  const { answerOf } = await import('./cloud-draw.mjs');
  const thrown = (() => { try { answerOf('Error: node 1:2 not found\n\nFigma Debug UUID: b58f'); return ''; } catch (e) { return e.message; } })();
  ok("Figma's error is said on one line, its cause first, so a runner's last line holds it", said === 'Error: node 1:2 not found Figma Debug UUID: b58f' && /^use_figma answered with no result: Error: node 1:2 not found/.test(thrown.split('\n').pop()), thrown);
}
{ // where parts are kept: never in the project's library file, unless the drawing goes there (2026-12-06)
  const { keepsIn } = await import('./cloud-draw.mjs');
  ok('parts are kept in a scratch file, and in the library file when it is where the run draws', keepsIn('S', { libKey: 'L', into: 'S' }) && keepsIn('L', { libKey: 'L', into: 'L' }));
  ok('control: never in the library file when the drawing goes elsewhere', !keepsIn('L', { libKey: 'L', into: 'S' }));
}
{ // a project's own registered file is known: a run that kept parts there clears them when it ends (§D 29)
  const fs2 = (await import('node:fs')).default, os2 = (await import('node:os')).default, path2 = (await import('node:path')).default;
  const root = fs2.mkdtempSync(path2.join(os2.tmpdir(), 'cloud-keep-')), ph = path2.join(root, 'acme', 'figma-design-system');
  fs2.mkdirSync(ph, { recursive: true });
  fs2.writeFileSync(path2.join(ph, 'design-system-context.md'), '# acme\n\n```json snapshot-routing\n' + JSON.stringify({ files: { library: [{ key: 'PRODLIB', id: 'IDL', roles: ['components', 'tokens'] }], screens: [{ key: 'PRODSCR', id: 'IDS' }] } }) + '\n```\n');
  const was = process.env.TOOLKIT_PROJECTS_ROOT;
  process.env.TOOLKIT_PROJECTS_ROOT = root;
  try {
    const { productionFile } = await import('./cloud-draw.mjs?production');
    ok('a project\'s registered screens and library files are its own; a scratch is not', productionFile('PRODSCR') && productionFile('PRODLIB') && !productionFile('SCRATCH'));
    // the door (draw-target.mjs sendRefusal): asked before a turn is made or the file read
    let turns = 0;
    const CLOUD = 'cloud-draw.mjs', file = fakeFile();
    const door = async (key, say) => { turns = 0; try { return await doorExec(key, 't', { keep: false, run: async (calls) => { turns++; return { server: 'connected', uses: calls.map((c) => ({ fileKey: key, code: c.code })), sent: [], results: await Promise.all(calls.map((c) => inFile(file, c.code))), cost: 0 }; } })('return 7;', 60000, say); } catch (e) { return e.message; } };
    { let sent = 0; const plant = (say) => doorExec('PRODLIB', 't', { keep: false, run: async () => { sent++; throw new Error('sent'); }, tries: 1 })("figma.currentPage.name = 'x'; return 7;", 60000, say).catch((e) => e.message);
      const no = await plant({ does: 'reads' }), none = sent; ok(`${CLOUD}: a write sent as a read is refused by what its code calls, no turn made`, /^refused: .*may write: figma\.currentPage\.name set/.test(no) && none === 0, no);
      const free = await plant({ does: 'reads', leaves: 'the test' }); ok('…and in words of the caller\'s own too', /^refused: what a read leaves is one named kind/.test(free) && sent === 0, free); }
    const unsaid = await door('SCRATCH'), held = await door('PRODLIB', { does: 'writes' }), heldTurns = turns;
    ok(`${CLOUD}: a call that does not say whether it reads or writes is refused, no turn made`, /^refused: .*does: 'reads' or 'writes'/.test(unsaid), unsaid);
    ok(`${CLOUD}: a write into a file a project registers is refused, no turn made`, /^refused: PRODLIB is a file a project registers/.test(held) && heldTurns === 0, held);
    ok('…the same write runs where the person asked for it', await door('PRODLIB', { does: 'writes', asked: 'the fix the person ran' }) === 7 && turns === 1);
    ok('…a read runs, and a write into a scratch file', await door('PRODLIB', { does: 'reads' }) === 7 && await door('SCRATCH', { does: 'writes' }) === 7);
  } finally { if (was === undefined) delete process.env.TOOLKIT_PROJECTS_ROOT; else process.env.TOOLKIT_PROJECTS_ROOT = was; fs2.rmSync(root, { recursive: true, force: true }); }
}
{ // a call's size is what the request carries: escaped UTF-8 bytes, never characters (item 3b)
  const plain = 'x'.repeat(3000), heavy = 'é\n"'.repeat(1000);
  ok('a call is measured in bytes as the request carries it: a newline and a quote are two, an accent two', wire('a\n') === 3 && wire('"') === 2 && wire('é') === 2 && wire(plain) === 3000);
  const code = `const P = ${JSON.stringify(heavy)};\n${shared.split('\n').slice(0, 1500).join('\n')}\nreturn 1;`;
  const bytes = (cs) => cs.map((c) => wire(c.code));
  ok('every call is held under the byte cap, escapes and accents counted', bytes(callsFor(code)).every((n) => n <= CAP), bytes(callsFor(code)));
  const small = callsFor(code, new Set(), 'r', { cap: 20000 });
  ok('…a smaller cap gives more calls, each under it', small.length > callsFor(code).length && bytes(small).every((n) => n <= 20000), bytes(small));
  // control: the same code measured in characters would pass a call the byte measure refuses
  ok('control: the escapes put some call\'s bytes past its characters', callsFor(code).some((c) => wire(c.code) > c.code.length), bytes(callsFor(code)));
}
{ // use_figma's "too large" rejection (items 3a, 3c)
  const file = fakeFile();
  const store = async () => ({ parts: new Set(), entries: {} });
  const rejection = 'Error: The MCP JSON request is too large (limit about 100 KiB; Figma debug id 0)';
  const caps = [];
  // a tool that rejects any call over `limit` bytes as too large, and runs the rest
  const tool = (limit) => async (calls) => {
    caps.push(Math.max(...calls.map((c) => wire(c.code))));
    const results = [];
    for (const c of calls) { if (wire(c.code) > limit) { results.push(rejection); break; } results.push(await inFile(file, c.code)); }
    return { server: 'connected', uses: calls.slice(0, results.length).map((c) => ({ fileKey: 'K', code: c.code })), sent: [], results, cost: 0 };
  };
  const code = codeOf('Big');
  const exec = cloudExec('K', 't', { read: store, run: tool(30000) });
  ok('a "too large" rejection is made again in a fresh turn with the cap halved, and answers', JSON.stringify(await exec(code)) === JSON.stringify({ name: 'Big', sum: 3002 }) && caps.length === 2 && caps[1] <= CAP / 2, caps);
  caps.length = 0;
  let said = null; try { await cloudExec('K', 't', { read: store, run: tool(1000) })(code); } catch (e) { said = e.message; }
  ok('…halved twice at most, then refused with the tool\'s own text', caps.length === 3 && /too large at 10000 bytes a call, after halving twice: Error: The MCP JSON request is too large/.test(said || ''), { caps, said });
  // 3a: the count refusal names the sizes and the first result's whole text
  const long = 'Error: something else said '.repeat(30);
  let count = null; try { heldTo({ uses: [{ fileKey: 'K', code: 'abc' }, { fileKey: 'K', code: 'defg' }, { fileKey: 'K', code: 'x' }], results: [long] }, [{ code: 'abc' }, { code: 'defg' }], 'K'); } catch (e) { count = e.message; }
  ok('the count refusal gives the sent and given sizes in bytes and the first result in full', /made 3 use_figma call\(s\), not the 2 given \(sent 3\+4\+1 bytes, given 3\+4 bytes\)/.test(count || '') && (count || '').includes(long) && long.length > 200, count);
  ok('a file read in place of a call\'s is asked again, naming what was read', heldTo({ uses: [{ fileKey: 'K', code: 'abc' }, { fileKey: 'K', code: "(the agent read /etc/hosts, not the call's file)" }], results: ['x'] }, [{ code: 'abc' }, { code: 'defg' }, { code: 'h' }], 'K').mistyped === "call 2 of 3: the agent read /etc/hosts, not the call's file");
  ok('…and a batch stopped short, nothing amiss in what was read, names the call not read', heldTo({ uses: [{ fileKey: 'K', code: 'abc' }], results: ['x'], said: 'I will  not' }, [{ code: 'abc' }, { code: 'defg' }], 'K').mistyped === 'call 2 of 2 was not read (it said: I will not)');
  ok('a "too large" among the results is returned for a remake, whatever the count', heldTo({ uses: [{ fileKey: 'K', code: 'a' }], results: [rejection] }, [{ code: 'a' }, { code: 'b' }], 'K').tooBig === rejection);
  ok('control: one of our own answers that says "too large" is not the rejection', (() => { try { heldTo({ uses: [{ fileKey: 'K', code: 'a' }], results: ['{"__cloud":"too large","length":9}'] }, [{ code: 'a' }], 'K'); return false; } catch (e) { return e.tooLarge === true; } })());
}
{ // a project's own library file: nothing kept there, the code in one call, an answer over INLINE refused, not kept
  const file = fakeFile();
  const run = async (calls) => ({ server: 'connected', uses: calls.map((c) => ({ fileKey: 'L', code: c.code })), sent: [], results: await Promise.all(calls.map((c) => inFile(file, c.code))), cost: 0 });
  const lib = cloudExec('L', 't', { keep: false, run, read: async () => { throw new Error('never read: nothing is kept there'); } });
  ok('in a library\'s own file a code runs in one call, nothing kept', (await lib('return 7;')) === 7 && !Object.keys(file.d).length);
  let big = null; try { await lib(`return 'y'.repeat(${INLINE * 2});`); } catch (e) { big = e; }
  ok('…an answer over INLINE is refused there, never written', big && big.tooLarge && !Object.keys(file.d).length, big && big.message);
  let long = null; try { await lib(a); } catch (e) { long = e.message; }
  ok('…and code past one call is refused there before any call', /^refused: this code .* does not fit one call/.test(long || '') && !Object.keys(file.d).length, long);
}
{ // the server's other tools, kept on this machine once learnt, so later sessions leave their definitions out
  const { othersFor, keepOthers } = await import('./cloud-draw.mjs');
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cloud-tools-')), at = path.join(dir, 'tools.json');
  const server = { mcpServers: { 'plugin:figma:figma': { url: 'u', headers: { v: 1 } } } };
  keepOthers(server, ['mcp__plugin_figma_figma__use_figma', 'mcp__plugin_figma_figma__whoami', 'Bash'], at);
  ok('the other tools of the server are kept, use_figma never among them', JSON.stringify(othersFor(server, at)) === '["mcp__plugin_figma_figma__whoami"]');
  ok('…and forgotten when the server changes', othersFor({ mcpServers: { 'plugin:figma:figma': { url: 'u', headers: { v: 2 } } } }, at).length === 0);
  fs.rmSync(dir, { recursive: true, force: true });
}
{ // one session across turns: each turn its own calls and cost, restarted past its bound
  const { stream } = await import('./cloud-draw.mjs');
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cloud-stream-'));
  // a stand-in for claude: one init per start, and per user line a Read of the file it names (a stray read when that
  // file holds 'stray') and the hook's answer, the file's text as read, and a result whose cost and context grow as a
  // session's do
  const bin = path.join(dir, 'claude');
  fs.writeFileSync(bin, `#!/usr/bin/env node
const fs = require('fs'), path = require('path');
fs.appendFileSync(path.join(${JSON.stringify(dir)}, 'starts'), 'x');
const argv = process.argv.slice(2), settings = JSON.parse(fs.readFileSync(argv[argv.indexOf('--settings') + 1], 'utf8'));
fs.writeFileSync(path.join(${JSON.stringify(dir)}, 'argv'), JSON.stringify({ argv, cwd: process.cwd(), fileKey: settings.hooks.PostToolUse[0].hooks[0].input.fileKey }));
console.log(JSON.stringify({ type: 'system', subtype: 'init', mcp_servers: [{ name: 'plugin:figma:figma', status: 'connected' }], tools: ['Read', 'mcp__plugin_figma_figma__use_figma', 'mcp__plugin_figma_figma__whoami'] }));
let n = 0, buf = '';
setInterval(() => { if (fs.existsSync(path.join(${JSON.stringify(dir)}, 'quit'))) process.exit(0); }, 100);
process.stdin.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\\n')) >= 0) { const line = buf.slice(0, i); buf = buf.slice(i + 1); n++;
  const file = JSON.parse(line).message.content.match(/^Read (.*), then/)[1], code = fs.readFileSync(file, 'utf8');
  const read = code === 'stray' ? '/etc/hosts' : file, input = code === 'part' ? { file_path: read, limit: 10 } : { file_path: read };
  console.log(JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', id: 't' + n, name: 'Read', input }] } }));
  if (code === 'mute') console.log(JSON.stringify({ type: 'system', subtype: 'hook_response', hook_name: 'PostToolUse:Read', output: '', stdout: '', stderr: '', outcome: 'error', exit_code: 1 }));
  else if (code !== 'stray') console.log(JSON.stringify({ type: 'system', subtype: 'hook_response', hook_name: 'PostToolUse:Read', output: 'R' + n + ':' + code }));
  // (a second read comes after the model's next step, seconds in a real session: here a pause)
  const end = (r) => (code === 'twice' ? setTimeout(() => { fs.appendFileSync(path.join(${JSON.stringify(dir)}, 'reran'), fs.existsSync(file) ? 'yes' : 'no');
    console.log(JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', id: 'u' + n, name: 'Read', input }] } })); console.log(r); }, 300) : console.log(r));
  end(JSON.stringify({ type: 'result', total_cost_usd: 0.01 * n, usage: { input_tokens: 10, output_tokens: 1, cache_read_input_tokens: 40000 * n } })); } });
`);
  fs.chmodSync(bin, 0o755);
  const s = stream({ bin, server: { mcpServers: {} }, context: 100000, toolsAt: path.join(dir, 'tools.json') });
  const t1 = await s.turn([{ code: 'x' }], 'K'), t2 = await s.turn([{ code: 'y' }], 'K'), t3 = await s.turn([{ code: 'z' }], 'K'), t4 = await s.turn([{ code: 'w' }], 'K');
  s.close();
  const starts = fs.readFileSync(path.join(dir, 'starts'), 'utf8').length;
  ok('a stream\'s turns each carry their own calls and their own cost, the session\'s sign-in with each', t1.sent[0] === 'x' && t2.sent[0] === 'y' && t2.results[0] === 'R2:y' && Math.abs(t2.cost - 0.01) < 1e-9 && t2.server === 'connected', { t1, t2 });
  ok('…and it starts again once a turn has read past its bound (the third read 120 000 tokens)', starts === 2 && t4.results[0] === 'R1:w', { starts, t4: t4.results });
  ok('…learning the server\'s other tools from its first event', fs.readFileSync(path.join(dir, 'tools.json'), 'utf8').includes('whoami'));
  // each claude it starts saves no session (none left to resume or list), and its folder is gone once it ends
  const seen = JSON.parse(fs.readFileSync(path.join(dir, 'argv'), 'utf8'));
  await new Promise((ok2) => setTimeout(ok2, 300));
  ok('a session is started with -p and --no-session-persistence, its MCP config strict, and its folder removed when it ends', seen.argv[0] === '-p' && seen.argv.includes('--no-session-persistence') && seen.argv.includes('--strict-mcp-config') && !fs.existsSync(seen.cwd), seen);
  // a batch: one turn per call, in order, in one session; the model never holds use_figma itself
  const s3 = stream({ bin, server: { mcpServers: {} }, context: 1e9, toolsAt: path.join(dir, 'tools.json') });
  const b = await s3.turn([{ code: 'a<b>"\\n' }, { code: 'c' }], 'K');
  const argv3 = JSON.parse(fs.readFileSync(path.join(dir, 'argv'), 'utf8'));
  ok('a batch is one Read a call, in order, each answer the file\'s text exactly as written', b.sent.join('|') === 'a<b>"\\n|c' && b.results.join('|') === 'R1:a<b>"\\n|R2:c', b);
  ok('…the model given Read alone, use_figma refused to it, the hook bound to the call\'s file', argv3.argv[argv3.argv.indexOf('--tools') + 1] === 'Read' && argv3.argv[argv3.argv.indexOf('--disallowedTools') + 1] === 'mcp__plugin_figma_figma__use_figma' && argv3.argv.includes('--include-hook-events') && argv3.fileKey === 'K' && argv3.argv[argv3.argv.indexOf('--allowedTools') + 1] === `Read(/${argv3.cwd}/**)` && path.basename(argv3.cwd) === 'calls', argv3);
  // two turns asked for at once (a snapshot's claim beat beside a part): each waits its turn and reads its own answer
  const [slow, quick] = await Promise.all([s3.turn([{ code: 'twice' }], 'K'), s3.turn([{ code: 'q' }], 'K')]);
  ok('two turns asked for at once run one after the other, each with its own answer (2026-12-07: a beat\'s answer read as a part\'s)',
    /:twice$/.test(slow.results[0]) && /:q$/.test(quick.results[0]), { slow: slow.results, quick: quick.results });
  fs.rmSync(path.join(dir, 'reran'), { force: true });
  // closed while a turn waits: that turn refused at once, never left to its timer, and a turn after it starts nothing
  { const s5 = stream({ bin, server: { mcpServers: {} }, context: 1e9, toolsAt: path.join(dir, 'tools.json') });
    const waiting = s5.turn([{ code: 'twice' }], 'K'); await new Promise((ok2) => setTimeout(ok2, 100)); const t0 = Date.now(); s5.close();
    let why = null; try { await waiting; } catch (e) { why = e.message; }
    let after = null; try { await s5.turn([{ code: 'x' }], 'K'); } catch (e) { after = e.message; }
    ok('a stream closed while a turn waits refuses it at once, and any turn after (review 2026-12-07)', /closed before its turn answered/.test(why || '') && Date.now() - t0 < 2000 && /is closed/.test(after || ''), { why, after });
    fs.rmSync(path.join(dir, 'reran'), { force: true }); }
  // another file starts a session whose hook is bound to it
  const before = fs.readFileSync(path.join(dir, 'starts'), 'utf8').length;
  await s3.turn([{ code: 'z' }], 'L'); const boundTo = JSON.parse(fs.readFileSync(path.join(dir, 'argv'), 'utf8')).fileKey; await s3.turn([{ code: 'z2' }], 'K');
  ok('another Figma file starts a session bound to it, and the first file one again', fs.readFileSync(path.join(dir, 'starts'), 'utf8').length === before + 2 && boundTo === 'L', { boundTo });
  // a read of another file is no call held: it names what was read, and the batch stops there
  const st = await s3.turn([{ code: 'stray' }, { code: 'never' }], 'K');
  const pt = await s3.turn([{ code: 'part' }, { code: 'never' }], 'K');
  ok('a read of part of the call\'s file is named, not taken as the call, and stops the batch', pt.sent.length === 1 && pt.sent[0] === "(the agent read only part of the call's file)", pt);
  ok('a stray read is named, not taken as the call, and stops the batch', st.sent.length === 1 && st.sent[0] === "(the agent read /etc/hosts, not the call's file)" && !st.sent.includes('never'), st);
  const tw = await s3.turn([{ code: 'twice' }, { code: 'never' }], 'K');
  ok('a call\'s file read twice runs once (gone once handed over), and is held: never made again', fs.readFileSync(path.join(dir, 'reran'), 'utf8') === 'no' && tw.sent.join('|') === 'twice|never', tw);
  const mu = await s3.turn([{ code: 'mute' }], 'K');
  ok('a hook that failed and said nothing is named so, never an empty answer', mu.results[0] === 'the hook failed (exit 1) and said nothing', mu);
  const two = await s3.turn([{ code: 'u1' }, { code: 'u2' }], 'K');
  ok('a batch\'s usage is the sum of its calls\'', two.usage && two.usage.input_tokens === 20 && two.usage.output_tokens === 2, two.usage);
  ok('no call file is left once its turn ends', fs.readdirSync(path.join(JSON.parse(fs.readFileSync(path.join(dir, 'argv'), 'utf8')).cwd)).length === 0);
  s3.close();
  // a session that ends between turns leaves no folder: the next turn starts afresh and the first one's is removed
  { const tmp2 = fs.mkdtempSync(path.join(os.tmpdir(), 'cloud-tmp-')), was2 = process.env.TMPDIR;
    process.env.TMPDIR = tmp2;
    const s4 = stream({ bin, server: { mcpServers: {} }, context: 1e9, toolsAt: path.join(dir, 'tools.json') });
    await s4.turn([{ code: 'q1' }], 'K');
    const first = fs.readdirSync(tmp2);
    fs.writeFileSync(path.join(dir, 'quit'), '');
    await new Promise((r) => setTimeout(r, 500));
    const after = await s4.turn([{ code: 'q2' }], 'K');
    const during = fs.readdirSync(tmp2);
    s4.close(); restoreTmp(was2); fs.rmSync(path.join(dir, 'quit'), { force: true });
    ok('a session that ended between turns has its folder removed when the next starts', first.length === 1 && during.length === 1 && during[0] !== first[0] && after.results[0] === 'R1:q2', { first, during, after: after.results });
    fs.rmSync(tmp2, { recursive: true, force: true }); }
  const { brokerWait } = await import('./cloud-draw.mjs');
  ok('a run waits on the broker for every call of a batch, each its own time', brokerWait([{}, {}, {}], 1000) === 63000);
  // (and so on error: claude not found)
  const { session } = await import('./cloud-draw.mjs');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cloud-tmp-')), was = process.env.TMPDIR;
  process.env.TMPDIR = tmp;
  let failed = null; try { await session([{ code: 'x' }], 'K', { bin: path.join(dir, 'no-such-claude'), server: { mcpServers: {} }, toolsAt: path.join(dir, 'tools.json') }); } catch (e) { failed = e.message; }
  const s2 = stream({ bin: path.join(dir, 'no-such-claude'), server: { mcpServers: {} }, toolsAt: path.join(dir, 'tools.json') });
  let failed2 = null; try { await s2.turn([{ code: 'x' }], 'K'); } catch (e) { failed2 = e.message; }
  restoreTmp(was);
  ok('…and removed when claude cannot start, for a session and a stream alike', /could not be started/.test(failed || '') && /could not be started/.test(failed2 || '') && fs.readdirSync(tmp).length === 0, { failed, failed2, left: fs.readdirSync(tmp) });
  fs.rmSync(tmp, { recursive: true, force: true });
  fs.rmSync(dir, { recursive: true, force: true });
}
{ // a drawing in the cloud whose font the cloud lacks: its reason, from the drawing's own refused loads
  const { cloudFontsAbsent } = await import('../component-contract/to-figma.mjs');
  const said = cloudFontsAbsent(['font of Brand Sans Semi Bold (The font "Brand Sans Semi Bold" could not be loaded. The font family "Brand Sans" does not exist.\n\nSome available fonts:\n- ABeeZee (Italic, Regular))', 'font of Brand Sans Semi Bold (The font "Brand Sans Semi Bold" could not be loaded.)', 'font of Inter Regular (no answer)', 'Label (a font of its words did not load: not set)']);
  ok('a font the cloud lacks is named once, from the drawing\'s refused loads; one left unanswered is not that', JSON.stringify(said) === '["Brand Sans Semi Bold"]', said);
}
{ // 2026-12-07: four drawings at once, each looking every 5 s, lost components to the limit: the looks space out, and a
  // look refused for the limit is waited inside the window
  const { readAnswer } = await import('./cloud-draw.mjs');
  const naps = []; let looks = 0;
  const read = async () => { looks++; if (looks === 2) throw Object.assign(new Error('Figma answered 429'), { status: 429 }); return { entries: looks < 5 ? {} : { 'answer r 0': '{"a":1}' } }; };
  const got = await readAnswer('F', 't', { run: 'r', n: 1 }, { sleep: async (ms) => naps.push(ms), read });
  ok('readAnswer: looks spaced 5, 10, 20, 30 s, a 429 waited and looked again', got && got.a === 1 && naps.join() === '5000,10000,20000,30000', naps);
  let other = null; try { await readAnswer('F', 't', { run: 'r', n: 1 }, { sleep: async () => {}, read: async () => { throw Object.assign(new Error('Figma answered 403'), { status: 403 }); } }); } catch (e) { other = e.message; }
  ok('…any other failure thrown at once', other === 'Figma answered 403', other);
  // (2026-12-11: Figma answered 500 "Error retrieving file, please try again later" reading a drawing's kept answer, and the
  // component was lost; a 5xx is Figma's own failure, looked again inside the window as a 429 is)
  let fives = 0; const five = await readAnswer('F', 't', { run: 'r', n: 1 }, { sleep: async () => {}, read: async () => { if (++fives < 3) throw Object.assign(new Error('Figma answered 500'), { status: 500 }); return { entries: { 'answer r 0': '{"b":2}' } }; } });
  ok('readAnswer: a 5xx is looked again inside the window, as a 429 is', five && five.b === 2 && fives === 3, fives);
  let nope = null; try { await readAnswer('F', 't', { run: 'r', n: 1 }, { sleep: async () => {}, read: async () => { throw Object.assign(new Error('Figma answered 501'), { status: 501 }); } }); } catch (e) { nope = e.message; }
  ok('…but a 501, not implemented, is thrown at once', nope === 'Figma answered 501', nope);
  const { readRoot } = await import('./cloud-draw.mjs');
  let st = null; try { await readRoot('F', 't', { fetch: async () => ({ ok: false, status: 500, text: async () => '{"status":500,"err":"Error retrieving file, please try again later"}' }), sleep: async () => {} }); } catch (e) { st = e.status; }
  ok('readRoot: a refusal carries its status, for the caller to tell a 5xx from a 4xx', st === 500, st);
}
{ // the refusals no drawing meets: each said in its own words, never a result
  const { readAnswer, figmaServer } = await import('./cloud-draw.mjs'), fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const said = async (fn) => { try { await fn(); return null; } catch (e) { return e.message; } };
  { const f = fakeFile(), run = callsFor(a, new Set(), 'r', { cap: 1e9 }).at(-1).code, whole = codeHash(a), other = run.replace(`!== ${JSON.stringify(whole)}`, '!== "0000000000000000"');
    const why = await said(async () => answerOf(await inFile(f, other)));
    ok('code whose parts each hold but do not join into the code sent is refused, never run', other !== run && /^refused: the code joined does not hash to/.test(why || ''), why); }
  ok('a part no call can carry is refused, never cut or left out', await said(() => callsFor('<'.repeat(9000), new Set(), 'r', { cap: 4000 })) === 'a part does not fit a call');
  for (const [name, text] of [['an answer that is no JSON', 'Something went wrong'], ['a JSON answer that is not ours', '{"ok":true}'], ['null', 'null'], ['a result of another shape', '{"result":[1]}']])
    ok(`${name} is no result, said with its words`, await said(() => answerOf(text)) === `use_figma answered with no result: ${text}`);
  ok('a turn whose last call only kept parts has no answer, refused', await said(() => heldTo({ uses: [{ fileKey: 'K', code: 'a' }], results: ['{"__cloud":"kept parts","parts":["h"]}'] }, [{ code: 'a' }], 'K')) === 'refused: the last call answered neither inline nor kept');
  let looks = 0; const late = await said(() => readAnswer('F', 't', { run: 'r7', n: 2 }, { within: 0, sleep: async () => {}, read: async () => { looks++; return { entries: { 'answer r7 0': '{' } }; } }));
  ok('a kept answer that never comes whole is given up at the wait\'s end, named', late === 'the answer of r7 was not readable over REST in 0 s' && looks === 1, { late, looks });
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'cloud-home-'));
  try { ok('with no Figma plugin installed the cloud route is refused, with the command that installs it', /^refused: the Figma plugin for Claude Code is not installed .*claude plugin install figma$/.test(await said(() => figmaServer(home)) || '')); } finally { fs.rmSync(home, { recursive: true, force: true }); }
}
console.log(`${passed}/${passed} passed`);
