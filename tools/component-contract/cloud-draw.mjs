/*
 * The drawing's code run through Figma's cloud `use_figma`, with no Figma app open: the same code the Desktop Bridge
 * runs, carried another way. `cloudExec(...)` returns an exec(code, ms, { does, asked, leaves }) for to-figma.mjs, as figmaExec is for the bridge.
 *
 * What differs from the bridge (probed in a scratch file, 2026-12-04):
 *   - only an agent reaches use_figma, so each exec is turns of a headless `claude -p`, one a call: the model reads the
 *     call's file and a hook of Claude Code's own hands that file's text to the tool (stream, below), so no model
 *     copies code; it starts with its own short system prompt, that one hook, no skills, and the Figma server alone,
 *     and a run's turns share one session (the broker) until it has read its bound;
 *   - each call holds 50 000 characters at most, and a drawing is over 100 kB: the code is cut into parts at lines
 *     whose hash says so (so the runtime every drawing shares cuts the same way each time), each part kept once per
 *     file as shared plugin data on the document under its own hash, and a part already kept is never sent again;
 *   - a copy is held to its hash: each part and the whole are hashed again in Figma before anything runs, and a call
 *     whose code differs is refused there, never run; the runner holds each call to one whole read of its own file
 *     and one answer (heldTo), before it reads any answer;
 *   - the answer comes back in the tool's own result (never the agent's words) where it is small, and as shared
 *     plugin data read back over REST with the machine's Figma token where it is not (snapshot/mcp.mjs's pattern);
 *   - private plugin data, loadAllPagesAsync and createImage are refused there, and only the cloud's fonts load.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { readNotice, registeredFiles, sendRefusal } from './draw-target.mjs';

const require = createRequire(import.meta.url);
const { limited } = require('../shared/figma-rest.cjs');

/* The namespace of every shared plugin data entry the round trip keeps in a file (Figma: ≥ 3 characters, letters,
   digits, `_` and `.`): its drawings' records, the run's token, and the parts and answers kept here. */
export const NS = 'toolkit.roundtrip';
/* How long a drawing's or a snapshot's claim on a file holds with no beat: past it, another run may take the file. Longer
   than one call can run in Figma's cloud (about 200 s, measured 2026-12-07), since nothing reaches the file while a cloud
   call runs: a beat from inside a call, on a timer, broke the call it ran in (a library's tokens call, 2 runs of 2,
   "a value that cannot be said"; the same call with no timer, 107 s). One owner: to-figma's claims and the snapshot's. */
export const LAPSE = 240000;
/* A call's code at most (use_figma's cap is 50 000), what an answer may be inline in the tool's result, and the
   size of one entry of a kept answer (Figma's cap on an entry is 100 kB). */
export const CAP = 40000;
export const INLINE = 8000;
export const ENTRY = 90000;
/* What a tool answer that is not ours says, on one line (a runner logs a failure's last line, and Figma's own error
   ends with a "Figma Debug UUID" footer that hid its cause, 2026-12-06), at most 600 characters. */
export const oneLine = (text) => String(text).replace(/\s+/g, ' ').trim().slice(0, 600);
/* Whether a run keeps its parts and large answers in a file: everywhere but the project's library file, unless that file
   is where the run draws (a library drawn in itself: the drawing writes its pages there anyway, and without kept parts
   no drawing fits a call; 2026-12-06, three libraries drawn in their own files refused every component). */
export const keepsIn = (fileKey, { libKey, into }) => fileKey !== libKey || fileKey === into;
/* Whether a file is one of a project's own registered files (its library, screens or docs file, draw-target.mjs
   registeredFiles): a run that kept its parts or answers there clears them when it ends, success or failure (§D 29; 2026-12-11:
   three runs left 289 and 298 entries in two screens files). Keeping during the run stays: the drawing's and the
   snapshot's code fits no single call without it. `registered` is the projects' keys, read once per process. */
let productionKeys = null;
export function productionFile(fileKey, registered = null) {
  if (registered) return registered.has(fileKey);
  productionKeys ||= registeredFiles().registered;
  return productionKeys.has(fileKey);
}
/* A part ends after a line whose hash ends in this many zero bits, or at PART characters. */
const BITS = 4;
export const PART = 12000;
/* What a call carries is measured as the request carries it: the code as a JSON string, escaped, in UTF-8 bytes (a
   newline is two, a quote two, a character past ASCII up to four), never in characters. */
export const wire = (s) => Buffer.byteLength(JSON.stringify(s)) - 2;
/* use_figma's own rejection of a call too large for it (not a result of ours, which always carries `__cloud`): the
   wording is the tool's, "The MCP JSON request is too large (limit about 100 KiB…" as seen live on 2026-12-06. */
/* Figma's own refusal of a call past the seat's MCP tool-call limit (2026-12-06 live, on a Full seat: "You've reached the
   Figma MCP tool call limit for your Full seat…"; its page gives 10 a minute and 200 a day for reading tools, use_figma's
   share unstated): no mistyping, so waited out, never counted as a try. */
export const rateLimited = (text) => typeof text === 'string' && !/"__cloud"/.test(text) && /reached the Figma MCP tool call limit/i.test(text);
/* the Claude account's own usage limit, the headless session's result (2026-12-06 live: "You've hit your 5-hour limit ·
   resets 7:30pm (Europe/Amsterdam)"): no try can pass while it holds, so the call is refused at once, naming it, and a
   run stops on that refusal (eval's accountSpent) */
export const ACCOUNT_SPENT = "the Claude account's usage limit is reached";
export const accountLimited = (text) => typeof text === 'string' && /You've hit your [^\n]*limit/i.test(text);
export const rejectedTooLarge = (text) => typeof text === 'string' && !/"__cloud"/.test(text) && /request is too large/i.test(text);

/* A 64-bit hash of a string, as hex: run here and, as its own source, in Figma, so both read the same code alike. */
export const codeHash = (s) => {
  let a = 0x811c9dc5, b = 0x2545f491;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b ^ c, 0x5bd1e995); b ^= b >>> 15; }
  return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0');
};

/* The code cut into parts. A cut falls after a line whose own hash says so, so the same run of lines cuts the same way
   in any code that holds it; a part past PART is cut at PART. No part holds a comment's end, so each is carried inside
   a comment: one that would is cut between its two characters. Joined, the parts are the code. */
export function parts(code, part = PART) {
  const out = [];
  let cur = '';
  const push = (s) => { for (let i = 0; i < s.length; i += part) out.push(s.slice(i, i + part)); };
  const lines = code.split('\n');
  lines.forEach((l, i) => {
    cur += i < lines.length - 1 ? `${l}\n` : l;
    if (parseInt(codeHash(l).slice(-1), 16) % (1 << BITS) === 0 || cur.length >= part) { push(cur); cur = ''; }
  });
  if (cur) push(cur);
  return out.flatMap((p) => { const bits = []; let at; while ((at = p.indexOf('*/')) >= 0) { bits.push(p.slice(0, at + 1)); p = p.slice(at + 1); } return [...bits, p]; }).filter(Boolean);
}

/* A part carried with < and > escaped, as ~ and four hex digits (~ itself as ~~): text such as "<a>" or `<regex>` in a
   call made Figma read every function's text in it as other text, the parts before it too (2026-12-06 live, bisected to
   one comment line: the snapshot walk's `const PAGES = "<regex source>"` refused every part on every try; a carbon and
   an atlassian draw the same). The escape writes neither * nor /, so no comment's end is made. */
export const ascii = (p) => p.replace(/[~<>]/g, (c) => (c === '~' ? '~~' : `~${c.charCodeAt(0).toString(16).padStart(4, '0')}`));
export const unascii = (t) => t.replace(/~(~|[0-9a-f]{4})/g, (_, x) => (x === '~' ? '~' : String.fromCharCode(parseInt(x, 16))));
const HASH = `const __hash = ${codeHash.toString()};`;
// (its decoding the same function as here, as its own source, as the hash is; a part dense in < or > grows five times
// over when escaped, so one past a call's cap is refused by callsFor: ordinary code holds a few)
const OPEN = `const __unascii = ${unascii.toString()}; const __open = (f) => { const t = f.toString(); return __unascii(t.slice(t.indexOf('/*') + 2, t.lastIndexOf('*/'))); };`;
const carried = (p) => `[${JSON.stringify(codeHash(p))}, () => {/*${ascii(p)}*/}]`;
const Q = JSON.stringify(NS);

/* The calls that run `code` in a file holding the parts `kept` (a Set of hashes): a call keeping the parts not yet
   held, as many as fit under CAP, then the call that joins every part, holds each and the whole to its hash, and runs
   it, carrying what is left inline and keeping that too. `run` names the answer it leaves. Each call: { code, keeps } (the hashes it keeps).
   With `keep` false (a project's library file the run does not draw in: keepsIn) nothing is kept there: the code must fit one
   call, and an answer past INLINE is refused, never kept. */
export function callsFor(code, kept = new Set(), run = 'r', { keep = true, cap = CAP } = {}) {
  // (a part is cut shorter only where a halved cap could not carry the usual one: at CAP, PART as ever)
  const all = parts(code, Math.min(PART, Math.floor(cap / 3))), whole = codeHash(code);
  const order = all.map(codeHash);
  const want = [...new Set(order)].filter((h) => !keep || !kept.has(h)).map((h) => all[order.indexOf(h)]);
  const runHead = (inline) => `${HASH}\n${OPEN}\nconst __in = new Map([${inline.map(carried).join(',\n')}]);\n`;
  const runTail = `const __order = ${JSON.stringify(order)};
const __bad = [];
for (const [h, f] of __in) { const b = __open(f); if (__hash(b) !== h) { __bad.push(h + ' (it hashes to ' + __hash(b) + ')'); continue; } __in.set(h, b);${keep ? ` figma.root.setSharedPluginData(${Q}, 'part ' + h, b);` : ''} }
if (__bad.length) return { __cloud: 'refused', why: 'part ' + __bad.join(', part ') + ' was not copied exactly${keep ? ' (the others kept)' : ''}' };
let __src = '';
for (const h of __order) { const b = __in.has(h) ? __in.get(h) : figma.root.getSharedPluginData(${Q}, 'part ' + h); if (!b) return { __cloud: 'missing', part: h }; if (__hash(b) !== h) { figma.root.setSharedPluginData(${Q}, 'part ' + h, ''); return { __cloud: 'missing', part: h }; } __src += b; }
if (__hash(__src) !== ${JSON.stringify(whole)}) return { __cloud: 'refused', why: 'the code joined does not hash to ${whole}' };
${keep ? `for (const k of figma.root.getSharedPluginDataKeys(${Q})) if (k.startsWith('answer ')) figma.root.setSharedPluginData(${Q}, k, '');
` : ''}let __v;
// (where the code got to, globalThis.__step, set by a caller's code before each step it names; and what shape a value
// String cannot make text has: its tag and keys, each read in a guard, as a host value may refuse any of them)
const __shape = (e) => { const t = []; try { t.push(Object.prototype.toString.call(e)); } catch (x) { t.push('no tag'); } try { t.push('keys ' + Object.keys(e).join(',')); } catch (x) { t.push('no keys'); } try { t.push('name ' + e.name); } catch (x) { /* none */ } return t.join('; '); };
// (a throw of no error, null or a number, is named as the value thrown: Figma's cloud out of memory in a large walk threw a
// bare null, which read as the message "null", 48e118c8)
const __said = (e) => { const at = typeof globalThis.__step === 'string' ? ' (at ' + globalThis.__step + ')' : ''; if (e === null || e === undefined || typeof e === 'number' || typeof e === 'boolean') return 'it threw ' + String(e) + ', not an error' + at; try { return String((e && e.message) || e) + at; } catch (x) { return 'a value that cannot be said (' + typeof e + '; ' + __shape(e) + ')' + at; } };
delete globalThis.__step; // (this call's own steps only: a global may outlive a call)
try { __v = await new (Object.getPrototypeOf(async () => {}).constructor)(__src)(); } catch (e) { return { __cloud: 'threw', error: __said(e) }; }
delete globalThis.__step; // (the code returned: a failure past here is not at its last step)
// (its answer made text in the same guard: a value the text cannot hold is said, never thrown past it, which Figma answered
// only as "[unsupported type]", 2026-12-06 live)
let __t; try { __t = JSON.stringify(__v === undefined ? null : __v); } catch (e) { return { __cloud: 'threw', error: 'its answer cannot be made text: ' + __said(e) }; }
if (__t.length <= ${INLINE}) return { __cloud: 'inline', value: __t };
${keep ? `let __n = 0;
for (let i = 0; i < __t.length; i += ${ENTRY}) figma.root.setSharedPluginData(${Q}, 'answer ${run} ' + __n++, __t.slice(i, i + ${ENTRY}));
return { __cloud: 'kept', run: ${JSON.stringify(run)}, n: __n };` : `return { __cloud: 'too large', length: __t.length };`}`;
  const calls = [];
  let inline = [...want];
  // what the run call cannot carry beside its own tail goes in keeping calls before it
  const size = (ps) => wire(runHead(ps) + runTail);
  if (!keep && size(inline) > cap) throw new Error(`refused: this code (${code.length} characters) does not fit one call, and nothing is kept in the project's library file unless the run draws there: draw into a scratch file or into the library itself`);
  while (size(inline) > cap) {
    const batch = [];
    let n = wire(HASH + OPEN) + 400;
    while (inline.length && n + wire(ascii(inline[0])) + 60 <= cap) { n += wire(ascii(inline[0])) + 60; batch.push(inline.shift()); }
    if (!batch.length) throw new Error('a part does not fit a call');
    calls.push({ keeps: batch.map(codeHash), code: `${HASH}\n${OPEN}\nconst __in = [${batch.map(carried).join(',\n')}];
const __bad = [];
for (const [h, f] of __in) { const b = __open(f); if (__hash(b) !== h) { __bad.push(h + ' (it hashes to ' + __hash(b) + ')'); continue; } figma.root.setSharedPluginData(${Q}, 'part ' + h, b); }
if (__bad.length) return { __cloud: 'refused', why: 'part ' + __bad.join(', part ') + ' was not copied exactly (the others kept)' };
return { __cloud: 'kept parts', parts: __in.map((x) => x[0]) };` });
  }
  // (it keeps what it carried too, once it holds to its hash: a part shared with a later code is never copied twice)
  calls.push({ keeps: keep ? inline.map(codeHash) : [], run, code: runHead(inline) + runTail });
  return calls;
}

/* The tool's answer to a call (its result text) as what the call returned: { value }, { stored: { run, n } } or
   { kept }, or thrown as what refused it (`mistyped`, `missing` a part, `tooLarge` for a file nothing is kept in). */
export function answerOf(text) {
  let j;
  try { j = JSON.parse(text); } catch { throw new Error(`use_figma answered with no result: ${oneLine(text)}`); }
  if (j && typeof j === 'object' && 'result' in j && !('__cloud' in j)) j = j.result;
  if (!j || typeof j !== 'object' || !j.__cloud) throw new Error(`use_figma answered with no result: ${oneLine(text)}`);
  if (j.__cloud === 'inline') return { value: JSON.parse(j.value) };
  if (j.__cloud === 'kept') return { stored: { run: j.run, n: j.n } };
  if (j.__cloud === 'kept parts') return { kept: j.parts };
  if (j.__cloud === 'threw') throw new Error(j.error);
  if (j.__cloud === 'missing') throw Object.assign(new Error(`part ${j.part} is not kept in the file`), { missing: j.part });
  if (j.__cloud === 'too large') throw Object.assign(new Error(`the answer (${j.length} characters) is over ${INLINE}, and nothing is kept in the project's library file unless the run draws there`), { tooLarge: true });
  throw Object.assign(new Error(`refused: ${j.why}`), { mistyped: true });
}

/* A turn's stream held to the calls it was given: each call's file read once, whole, in `fileKey`, and answered, and
   the last answered inline or kept. A call not held so (a read elsewhere, twice, in part, none) or one more or fewer
   is made again, its answers never read; a call in another file, or a last answer
   of neither kind is thrown, its answers never read. → { answers: what answerOf read of each } */
/* where a sent call first differs from the one given, for the log: the offset, both lengths, and the given and sent
   text around it, escaped (2026-12-06 live: one call mis-sent on all three tries with no clue to what changed) */
export function whereDiffers(given, sent) {
  let i = 0; while (i < given.length && i < sent.length && given[i] === sent[i]) i++;
  const near = (t) => JSON.stringify(t.slice(Math.max(0, i - 30), i + 30));
  return `first differs at ${i} of ${given.length} given, ${sent.length} sent: given ${near(given)}, sent ${near(sent)}`;
}

export function heldTo(s, calls, fileKey) {
  const uses = s.uses || [];
  // (the tool's own rejection of a call too large for it, whatever else the agent did after it: made again smaller)
  const big = (s.results || []).find(rejectedTooLarge);
  if (big !== undefined) return { tooBig: big };
  // (the seat's tool-call limit: waited out and made again, whatever else the agent did after it)
  const limit = (s.results || []).find(rateLimited);
  if (limit !== undefined) return { limited: limit };
  if (uses.some((u) => u.fileKey !== fileKey)) throw new Error(`refused: the agent called use_figma in another file (${[...new Set(uses.map((u) => u.fileKey).filter((k) => k !== fileKey))].join(', ')}) than ${fileKey}; nothing it answered is read`);
  // (none made: the agent declined, its answers none: asked again in a fresh session, as a mistyped call is)
  if (!uses.length) return { mistyped: `the agent made none of the ${calls.length} call(s)${s.said ? ` (it said: ${s.said.replace(/\s+/g, ' ').slice(0, 200)})` : ''}` };
  const sizes = (cs) => cs.map((c) => wire(c || '')).join('+');
  const got = (s.results || []).filter((r) => r !== undefined), first = got.find((r) => !/"__cloud"/.test(r)) ?? got[0];
  // (a call the model did not hand over whole, or a file it read in its place: asked again in a fresh session)
  const off = uses.findIndex((u, i) => calls[i] && u.code !== calls[i].code);
  if (off >= 0) return { mistyped: /^\(.*\)$/.test(uses[off].code) ? `call ${off + 1} of ${calls.length}: ${uses[off].code.slice(1, -1)}` : `call ${off + 1} of ${calls.length} was not sent as given (${whereDiffers(calls[off].code, uses[off].code)})` };
  if (uses.length < calls.length && (s.results || []).length === uses.length) return { mistyped: `call ${uses.length + 1} of ${calls.length} was not read${s.said ? ` (it said: ${s.said.replace(/\s+/g, ' ').slice(0, 200)})` : ''}` };
  if (uses.length !== calls.length) throw Object.assign(new Error(`refused: the agent made ${uses.length} use_figma call(s), not the ${calls.length} given (sent ${sizes(uses.map((u) => u.code))} bytes, given ${sizes(calls.map((c) => c.code))} bytes); nothing it answered is read${first === undefined ? '' : `; the first result: ${first}`}${s.said ? ` (it said: ${s.said.replace(/\s+/g, ' ').slice(0, 200)})` : ''}`), { mistyped: true });
  const answers = [];
  for (let i = 0; i < calls.length; i++) {
    if (s.results[i] === undefined) return { mistyped: `call ${i + 1} of ${calls.length} has no answer` };
    answers.push(answerOf(s.results[i]));
  }
  const last = answers.at(-1);
  if (!last || !('value' in last || 'stored' in last)) throw new Error('refused: the last call answered neither inline nor kept');
  return { answers };
}

/* GET /v1/files/:key with `query`, its answer or an error carrying Figma's status and words. */
export async function readFile(fileKey, token, { query, what, fetch: send = globalThis.fetch, sleep }) {
  const r = await limited(() => send(`https://api.figma.com/v1/files/${fileKey}?${query}`, { headers: { 'X-Figma-Token': token }, signal: AbortSignal.timeout(120000) }), { what, sleep });
  if (!r.ok) throw Object.assign(new Error(`Figma answered ${r.status} reading ${fileKey}: ${(await r.text()).slice(0, 200)}`), { status: r.status });
  return r.json();
}

/* The file's root shared plugin data under NS, over REST: { parts: Set of hashes, answers: { key: text } }. */
export async function readRoot(fileKey, token, { fetch, sleep } = {}) {
  const file = await readFile(fileKey, token, { query: 'depth=1&plugin_data=shared', what: `${fileKey}'s kept parts`, fetch, sleep });
  const d = (file.document || {}).sharedPluginData || {}, mine = d[NS] || {};
  return { parts: new Set(Object.keys(mine).filter((k) => k.startsWith('part ') && mine[k]).map((k) => k.slice(5))), entries: mine };
}

/* A kept answer read back, waited for while Figma's copy of the file has not caught up (`within` ms). Each look is a
   whole-file read, which Figma limits per person across every run: the looks space out (`every`, doubling to `most`),
   and a look Figma refused for the limit is waited and looked again, inside the window. Four drawings at once, each
   looking every 5 s, lost components to "429 … still after 3 waits" (2026-12-07). */
export async function readAnswer(fileKey, token, { run, n }, { within = 300000, every = 5000, most = 30000, sleep = (ms) => new Promise((ok) => setTimeout(ok, ms)), read = readRoot } = {}) {
  for (const end = Date.now() + within; ; every = Math.min(every * 2, most)) {
    let entries = null;
    // (a 5xx is Figma's own failure, "please try again later" in its words, looked again as a 429 is; any other 4xx thrown at
    // once. developers.figma.com/docs/rest-api/errors: 500 is an internal server error. 2026-12-11: a 500 lost a component)
    try { ({ entries } = await read(fileKey, token)); } catch (e) { if (!(e.status === 429 || (e.status >= 500 && e.status !== 501)) || Date.now() >= end) throw e; await sleep(every); continue; }
    const got = Array.from({ length: n }, (_, i) => entries[`answer ${run} ${i}`]);
    if (got.every(Boolean)) return JSON.parse(got.join(''));
    if (Date.now() >= end) throw new Error(`the answer of ${run} was not readable over REST in ${Math.round(within / 1000)} s`);
    await sleep(every);
  }
}

/* The Figma plugin's MCP server, as the installed plugin states it, under the plugin's own name, so the sign-in Claude
   Code holds for it is the one used. */
export function figmaServer(home = os.homedir()) {
  const root = path.join(home, '.claude', 'plugins', 'cache');
  const found = [];
  for (const m of (() => { try { return fs.readdirSync(root); } catch { return []; } })()) {
    const dir = path.join(root, m, 'figma');
    for (const v of (() => { try { return fs.readdirSync(dir); } catch { return []; } })()) { const f = path.join(dir, v, '.mcp.json'); if (fs.existsSync(f)) found.push({ f, v }); }
  }
  if (!found.length) throw new Error("refused: the Figma plugin for Claude Code is not installed (its MCP server is the cloud route's): claude plugin install figma");
  found.sort((a, b) => a.v.localeCompare(b.v, 'en', { numeric: true }));
  const s = JSON.parse(fs.readFileSync(found.at(-1).f, 'utf8')).mcpServers.figma;
  delete s._meta;
  return { mcpServers: { 'plugin:figma:figma': s } };
}
export const TOOL = 'mcp__plugin_figma_figma__use_figma';

/* The Figma server's other tools, refused in every session so their definitions are not read (some 100 000 cached
   tokens a session): learnt from a session's first event and kept on this machine for the server's version, so only
   the first session after the plugin changes reads them. */
export const toolsFile = () => process.env.TOOLKIT_CLOUD_TOOLS || path.join(os.homedir(), '.toolkit', 'cloud-tools.json');
const versionOf = (server) => JSON.stringify(server);
export function othersFor(server, file = toolsFile()) { try { const j = JSON.parse(fs.readFileSync(file, 'utf8')); return j.server === versionOf(server) ? j.others : []; } catch { return []; } }
export function keepOthers(server, tools, file = toolsFile()) {
  const others = tools.filter((t) => t.startsWith('mcp__plugin_figma_figma__') && t !== TOOL);
  if (!others.length) return;
  try { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify({ server: versionOf(server), others })); } catch { /* unkept: the next session reads them again */ }
}

/* The model copies nothing: each turn names one file holding one call's code, the model reads it with Read, and a
   PostToolUse hook of Claude Code's own (type mcp_tool, documented in its hooks reference) hands the file's text as read
   to use_figma, byte for byte, through the session's own Figma sign-in. Proved live 2026-12-06: a 44 000-character call
   arrived whole, its length and hash the same, where a model retyping code mis-copied, joined calls and turned "\\n"
   into a line break. */
export const SYSTEM = 'You run a design-system round trip on the person\'s own Figma scratch file. Each message names one file: read it once, whole, with the Read tool, then reply DONE. No other tool call, and nothing else read.';
export const promptOf = (file) => `Read ${file}, then reply DONE.`;
export const hookSettings = (fileKey, calls) => ({ hooks: { PostToolUse: [{ matcher: 'Read', hooks: [{ type: 'mcp_tool', if: `Read(/${calls}/call-*.js)`, server: 'plugin:figma:figma', tool: 'use_figma', timeout: 600, input: { fileKey, description: 'toolkit round trip', code: '${tool_response.file.content}' } }] }] } });

/* What a stream says, in order: the server's sign-in and tools (its first event), each file the model read (and
   whether only part of it), each answer the hook had from use_figma, and the turn's cost (`total`, the session's so far), usage and time. */
export function streamOf(text) {
  const out = { server: null, tools: [], uses: [], sent: [], results: [], said: '', cost: 0, total: null, usage: null, ms: 0, error: null };
  for (const line of String(text).split('\n')) {
    let e; try { e = JSON.parse(line); } catch { continue; }
    if (e.type === 'system' && e.subtype === 'init') { out.server = ((e.mcp_servers || []).find((s) => s.name === 'plugin:figma:figma') || {}).status || 'absent'; out.tools = e.tools || []; }
    if (e.type === 'assistant') for (const b of (e.message || {}).content || []) if (b.type === 'text' && b.text) out.said = b.text;
    if (e.type === 'assistant') for (const b of (e.message || {}).content || []) if (b.type === 'tool_use' && b.name === 'Read') out.uses.push({ file: (b.input || {}).file_path, part: (b.input || {}).offset !== undefined || (b.input || {}).limit !== undefined });
    // (the hook's answer is use_figma's: its text, or the hook's own error where the call failed)
    if (e.type === 'system' && e.subtype === 'hook_response' && e.hook_name === 'PostToolUse:Read') out.results.push(String(e.output || e.stdout || e.stderr || e.error || (e.outcome === 'error' ? `the hook failed (exit ${e.exit_code}) and said nothing` : '')));
    if (e.type === 'result') { out.total = e.total_cost_usd || 0; out.cost = out.total; out.usage = e.usage || null; out.ms = e.duration_ms || 0; if (e.is_error) out.error = e.result || e.subtype; }
  }
  return out;
}

const argsOf = ({ model, cfg, settings, calls, others, input }) => ['-p', '--model', model, '--system-prompt', SYSTEM, '--tools', 'Read', '--setting-sources', '', '--settings', settings, '--strict-mcp-config', '--mcp-config', cfg, '--allowedTools', `Read(/${calls}/**)`, '--disallowedTools', TOOL, ...others, '--no-session-persistence', '--include-hook-events', ...(input ? ['--input-format', 'stream-json'] : []), '--output-format', 'stream-json', '--verbose'];

/* A headless session kept open across turns (stream-json in and out), each turn one call: its code written to a file the
   model reads, the hook handing that text to use_figma in the session's Figma file (a session is for one file: another
   starts it again). Its start and the tools' definitions are paid once; it starts again once a turn has read past
   `context` tokens (each turn reads all before it), or after a turn that failed. A batch of calls is its turns in order,
   stopped at the first not held (heldTo names it), or refused by the server for its size or its limit; an error in
   Figma's run of a call is its answer, read as the run reads it. */
export function stream({ model = process.env.TOOLKIT_CLOUD_MODEL || 'haiku', server = figmaServer(), bin = 'claude', context = 100000, toolsAt = toolsFile() } = {}) {
  let p = null, dir = null, buf = '', head = '', pending = null, spent = 0, read = 0, at = null, n = 0;
  const stop = () => { if (p) { try { p.stdin.end(); p.kill('SIGTERM'); } catch { /* gone */ } } p = null; if (dir) fs.rmSync(dir, { recursive: true, force: true }); dir = null; at = null; };
  const start = (fileKey) => {
    // (the real path: the hook's `if` and the read permission are matched against the path Read resolves)
    dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'cloud-draw-')));
    const cfg = path.join(dir, 'mcp.json'), settings = path.join(dir, 'settings.json'), calls = path.join(dir, 'calls');
    fs.mkdirSync(calls);
    fs.writeFileSync(cfg, JSON.stringify(server));
    fs.writeFileSync(settings, JSON.stringify(hookSettings(fileKey, calls)));
    p = spawn(bin, argsOf({ model, cfg, settings, calls, others: othersFor(server, toolsAt), input: true }), { cwd: calls, stdio: ['pipe', 'pipe', 'pipe'] });
    buf = ''; head = ''; spent = 0; read = 0; at = fileKey;
    const me = p;
    p.stdout.on('data', (d) => {
      if (p !== me) return;
      buf += d;
      for (let i; (i = buf.indexOf('\n')) >= 0;) {
        const line = buf.slice(0, i); buf = buf.slice(i + 1);
        let e; try { e = JSON.parse(line); } catch { continue; }
        if (e.type === 'system' && e.subtype === 'init') { head = line; keepOthers(server, e.tools || [], toolsAt); continue; }
        if (!pending) continue;
        pending.lines.push(line);
        // (the call runs once: its file is gone once the hook has handed it over, so a second read runs nothing)
        if (e.type === 'system' && e.subtype === 'hook_response' && e.hook_name === 'PostToolUse:Read') fs.rmSync(pending.file, { force: true });
        if (e.type === 'result') { const t = pending; pending = null; clearTimeout(t.timer); t.ok(t.lines.join('\n')); }
      }
    });
    p.on('close', () => { if (p !== me) return; p = null; if (pending) { const t = pending; pending = null; clearTimeout(t.timer); t.no(new Error('the cloud session ended before its turn did')); } });
    // (a claude that died before a write: its close names the turn's end, never an EPIPE thrown past the broker)
    p.stdin.on('error', () => {});
    p.on('error', (e) => { if (p !== me) return; stop(); if (pending) { const t = pending; pending = null; clearTimeout(t.timer); t.no(new Error(`refused: claude could not be started (${e.message})`)); } });
  };
  const one = (call, fileKey, ms) => {
    if (p && (read > context || at !== fileKey)) stop();
    // (a session that ended between turns: its folder removed before the next starts)
    if (!p) { stop(); start(fileKey); }
    const file = path.join(dir, 'calls', `call-${++n}.js`);
    fs.writeFileSync(file, call.code);
    return new Promise((ok, no) => {
      pending = { file, lines: [], ok, no, timer: setTimeout(() => { pending = null; stop(); no(new Error(`timed out: the cloud session gave no answer in ${Math.round(ms / 1000)} s`)); }, ms) };
      p.stdin.write(JSON.stringify({ type: 'user', message: { role: 'user', content: promptOf(file) } }) + '\n');
    }).then((text) => {
      const s = streamOf(`${head}\n${text}`);
      // (the result's cost is the session's so far: this turn's is what it adds)
      s.cost = Math.max(0, (s.total || 0) - spent); spent = s.total || spent;
      if (s.usage) read = (s.usage.input_tokens || 0) + (s.usage.cache_creation_input_tokens || 0) + (s.usage.cache_read_input_tokens || 0);
      fs.rmSync(file, { force: true });
      // (what Figma ran is the file's text as read: the call, where the model read that file once, whole, and the hook
      // answered once; reads elsewhere fire no hook and are left out. One use a call: its code, or what went wrong)
      const mine = s.uses.filter((u) => u.file === file);
      // (a read after the first finds no file and runs nothing: the call ran once, held)
      const held = mine.length >= 1 && !mine[0].part && s.results.length === 1;
      const why = held ? null : !mine.length ? (s.uses.length ? `(the agent read ${s.uses.map((u) => u.file).join(', ')}, not the call's file)` : null) : mine[0].part ? "(the agent read only part of the call's file)" : '(the hook gave no answer)';
      s.uses = held ? [{ fileKey, code: call.code }] : why ? [{ fileKey, code: why }] : [];
      s.sent = s.uses.map((u) => u.code);
      s.held = held;
      if (s.error || s.server !== 'connected' || !held || s.results.some(rejectedTooLarge) || s.results.some(rateLimited)) stop();
      return s;
    }, (e) => { stop(); throw e; });
  };
  // (one turn at a time: a session holds one pending call, so a turn asked for while another runs waits for it; a
  // snapshot's claim beat, every 15 s beside its parts, took a part's place and the part read the beat's answer, 2026-12-07)
  let queue = Promise.resolve();
  const turn = (calls, fileKey, opts) => { const t = queue.then(() => turnNow(calls, fileKey, opts)); queue = t.catch(() => {}); return t; };
  const turnNow = async (calls, fileKey, { ms = 600000 } = {}) => {
    if (closed) throw new Error('the cloud session is closed');
    const all = { server: null, tools: [], uses: [], sent: [], results: [], said: '', cost: 0, total: null, usage: null, ms: 0, error: null };
    for (const c of calls) {
      const s = await one(c, fileKey, ms);
      all.server = s.server; all.tools = s.tools; all.said = s.said; all.total = s.total;
      if (s.usage) { all.usage ||= {}; for (const k of ['input_tokens', 'cache_creation_input_tokens', 'cache_read_input_tokens', 'output_tokens']) all.usage[k] = (all.usage[k] || 0) + (s.usage[k] || 0); }
      all.uses.push(...s.uses); all.sent.push(...s.sent); all.results.push(...s.results); all.cost += s.cost; all.ms += s.ms;
      if (s.error) { all.error = s.error; break; }
      if (!s.held || s.results.some(rejectedTooLarge) || s.results.some(rateLimited) || s.results.some(accountLimited)) break;
    }
    return all;
  };
  // (closed: a turn waiting is refused at once, never left to its timer, and one queued after starts no session)
  let closed = false;
  const close = () => { closed = true; if (pending) { const t = pending; pending = null; clearTimeout(t.timer); t.no(new Error('the cloud session was closed before its turn answered')); } stop(); };
  return { turn, close };
}

/* One session making `calls` in `fileKey` and ending (a run with no broker). */
export async function session(calls, fileKey, { ms = 600000, ...opts } = {}) {
  const st = stream(opts);
  try { return await st.turn(calls, fileKey, { ms }); } finally { st.close(); }
}

/* The broker: one stream for every to-figma a run starts (eval.mjs --draw), so a batch of components' calls goes
   through one session. `node cloud-draw.mjs --broker` prints `port <n>` and answers POST /turn { calls, fileKey, ms }
   with the turn's stream, one turn at a time, until its input closes. TOOLKIT_CLOUD_BROKER names its port to the runs. */
/* How long a run waits on the broker for a batch: each call has its own `ms` there, so the batch's wait is their sum. */
export const brokerWait = (calls, ms) => (ms || 600000) * calls.length + 60000;
export function brokered(port) {
  return (calls, fileKey, { ms } = {}) => new Promise((ok, no) => {
    const body = JSON.stringify({ calls, fileKey, ms });
    const req = http.request({ host: '127.0.0.1', port, path: '/turn', method: 'POST', headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) }, timeout: brokerWait(calls, ms) }, (r) => {
      let t = ''; r.on('data', (d) => { t += d; }); r.on('end', () => { try { const j = JSON.parse(t); if (j.error) no(new Error(j.error)); else ok(j); } catch (e) { no(e); } });
    });
    req.on('error', (e) => no(new Error(`the cloud broker on port ${port} did not answer (${e.message})`)));
    req.on('timeout', () => req.destroy(new Error('timed out: the cloud broker gave no answer')));
    req.end(body);
  });
}
export function serveBroker({ s = stream(), listen = 0, say = (l) => process.stdout.write(`${l}\n`) } = {}) {
  let queue = Promise.resolve();
  // (what its turns cost, for the run's own line: GET /spent)
  const spent = { turns: 0, cost: 0, ms: 0, chars: 0 };
  const server = http.createServer((q, r) => {
    // only this machine's own runs: a page elsewhere that points its name here (DNS rebinding) is refused, and so is
    // any browser request (a browser always sends Origin on a POST, `null` included; brokered() sends none), since a
    // turn runs its calls' code in the cloud session
    if (!/^(127\.0\.0\.1|localhost):\d+$/.test(q.headers.host || '')) { r.writeHead(421).end(); return; }
    if (q.headers.origin !== undefined) { r.writeHead(403).end(); return; }
    if (q.method === 'GET' && q.url === '/spent') { r.writeHead(200, { 'content-type': 'application/json' }); r.end(JSON.stringify(spent)); return; }
    if (q.method !== 'POST' || q.url !== '/turn') { r.writeHead(404).end(); return; }
    let body = ''; q.on('data', (d) => { body += d; });
    q.on('end', () => {
      queue = queue.then(async () => {
        let out;
        try {
          const { calls, fileKey, ms } = JSON.parse(body);
          const t = Date.now();
          out = await s.turn(calls, fileKey, { ms });
          spent.turns++; spent.cost += out.cost || 0; spent.ms += Date.now() - t; spent.chars += calls.reduce((n, c) => n + c.code.length, 0);
        } catch (e) { out = { error: e.message }; }
        r.writeHead(200, { 'content-type': 'application/json' }); r.end(JSON.stringify(out));
      });
    });
  });
  server.listen(listen, '127.0.0.1', () => say(`port ${server.address().port}`));
  return { server, close: () => { s.close(); server.close(); } };
}

/* The broker started for a run, as its own process (the runs it serves are made with spawnSync, which holds this one's
   event loop): → { port, spent() (GET /spent), stop() }. It ends when stopped or when this process does (its input
   closes). */
export function startBroker({ node = process.execPath, log = 'ignore' } = {}) {
  return new Promise((ok, no) => {
    const p = spawn(node, [fileURLToPath(import.meta.url), '--broker'], { stdio: ['pipe', 'pipe', log] });
    let out = '';
    const t = setTimeout(() => { p.kill(); no(new Error('the cloud broker did not start in 10 s')); }, 10000);
    p.on('error', (e) => { clearTimeout(t); no(e); });
    p.stdout.on('data', (d) => {
      out += d;
      const m = /port (\d+)/.exec(out);
      if (!m) return;
      clearTimeout(t);
      const port = +m[1];
      const spent = () => new Promise((yes) => http.get({ host: '127.0.0.1', port, path: '/spent', timeout: 5000 }, (r) => { let x = ''; r.on('data', (d) => { x += d; }); r.on('end', () => { try { yes(JSON.parse(x)); } catch { yes(null); } }); }).on('error', () => yes(null)));
      ok({ port, spent, stop: () => { try { p.stdin.end(); } catch { /* gone */ } } });
    });
  });
}

/* An exec(code, ms, { does, asked, leaves }) that runs code in `fileKey` through the cloud, each call saying whether it reads or
   writes, refused before a turn is made where draw-target.mjs sendRefusal says so: the parts it needs kept first (once per file), the
   run's answer read back. A sign-in that has lapsed stops at once, named; a call not held (its file read elsewhere, in
   part or not at all, or no answer) is made again, twice at most; a call in another file is refused (heldTo). With
   `keep` false, nothing is written into the file but what the code itself does. `say` hears each turn's cost; `run`
   is the session: the run's broker where one runs, else a session of its own. */
export function cloudExec(fileKey, token, { run = process.env.TOOLKIT_CLOUD_BROKER ? brokered(process.env.TOOLKIT_CLOUD_BROKER) : session, read = readRoot, readKept = readAnswer, say = () => {}, tries = 3, keep = true, sleep = (ms) => new Promise((ok) => setTimeout(ok, ms)), limitWait = 65000, limitWaits = 3, jitter = Math.random } = {}) {
  let kept = null, cap = CAP, shrunk = 0;
  const spent = { sessions: 0, cost: 0, input: 0, output: 0, cached: 0 };
  const exec = async (code, ms = 120000, { does, asked, leaves } = {}) => {
    const no = sendRefusal(fileKey, { does, asked, code, leaves });
    if (no) throw new Error(no);
    const told = readNotice({ does, code, leaves, asked });
    if (told) console.error(`${fileKey}: ${told}`); // (never the answer's own output)
    if (!kept) kept = keep ? (await read(fileKey, token)).parts : new Set();
    // (the limit's waits are this call's own: a long run meets the limit many times, each wait recovering)
    let waited = 0;
    for (let attempt = 1; ; attempt++) {
      const calls = callsFor(code, kept, `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, { keep, cap });
      // (its time: the code's own in Figma, a minute for a session to start, and some slack a character for the model's
      // read and the hook's hand-over, given generously: a 44 000-character call took 4 s measured, 2026-12-06)
      const s = await run(calls, fileKey, { ms: ms + 60000 + 4 * calls.reduce((n, c) => n + c.code.length, 0) });
      spent.sessions++; spent.cost += s.cost;
      if (s.usage) { spent.input += (s.usage.input_tokens || 0) + (s.usage.cache_creation_input_tokens || 0); spent.cached += s.usage.cache_read_input_tokens || 0; spent.output += s.usage.output_tokens || 0; }
      say(s, calls);
      if (s.server && s.server !== 'connected') throw new Error(`refused: Figma's MCP server is ${s.server} in a headless session (its sign-in lapsed?): sign in again with claude, then /mcp, then figma`);
      if (accountLimited(s.error)) throw new Error(`refused: ${ACCOUNT_SPENT}: ${oneLine(s.error)}`);
      // (the session's own failure, at whichever call of the batch: refused, named, never taken for a call not read)
      if (s.error && s.results.length < calls.length) throw new Error(`refused: the cloud session failed${s.results.length ? ` at call ${s.results.length + 1} of ${calls.length}` : ''}: ${s.error}`);
      let why;
      try {
        const h = heldTo(s, calls, fileKey);
        // the tool's own "too large": the calls made again in a fresh turn with the cap halved, twice at most (a rejection is no mistyping, so no try is used)
        if (h.tooBig !== undefined) {
          if (shrunk >= 2) throw new Error(`refused: use_figma rejected the calls as too large at ${cap} bytes a call, after halving twice: ${h.tooBig}`);
          shrunk++; cap = Math.floor(cap / 2); attempt--;
          say(null, calls, `made again with the cap halved to ${cap} bytes: use_figma said: ${h.tooBig}`);
          continue;
        }
        // the seat's tool-call limit: a minute waited and the calls made again, three times at most, then refused naming it
        if (h.limited !== undefined) {
          if (waited >= limitWaits) throw new Error(`refused: Figma's MCP tool-call limit for this seat held after ${limitWaits} waits of ${Math.round(limitWait / 1000)} s (a daily limit, or runs sharing the seat): ${oneLine(h.limited)}`);
          waited++; attempt--;
          say(null, calls, `waiting ${Math.round(limitWait / 1000)} s: Figma's MCP tool-call limit for this seat was reached`);
          // (a random 0–20 s beside the minute, chosen: runs sharing the seat do not all come back at once)
          await sleep(limitWait + Math.floor(jitter() * 20000));
          continue;
        }
        if (h.answers) {
          for (const c of calls) for (const x of c.keeps) kept.add(x);
          const a = h.answers.at(-1);
          return a.stored ? readKept(fileKey, token, a.stored) : a.value;
        }
        why = h.mistyped;
      } catch (e) {
        if (!e.mistyped && !e.missing) throw e;
        if (e.missing) kept.delete(e.missing);
        why = e.message.replace(/^refused: /, '');
      }
      say(null, calls, `made again: ${why}`);
      // (each part a call held to its hash is kept even when another was not: the file's own list, read again, so the
      // next turn carries only what is still missing; a part is held to its hash again wherever it is used)
      if (attempt >= tries) throw Object.assign(new Error(`refused: ${why} (${tries} tries)`), { mistyped: true });
      if (keep) { try { kept = (await read(fileKey, token)).parts; } catch { /* the list as it was */ } }
    }
  };
  return Object.assign(exec, { cloud: true, spent });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) {
  if (process.argv[2] !== '--broker') { console.error('usage: cloud-draw.mjs --broker   (serves one cloud session to the runs a draw starts; ends when its input closes)'); process.exit(2); }
  const b = serveBroker();
  process.stdin.on('end', () => { b.close(); process.exit(0); }); process.stdin.resume();
  process.on('SIGTERM', () => { b.close(); process.exit(0); });
}
