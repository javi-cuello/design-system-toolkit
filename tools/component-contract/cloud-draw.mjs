/*
 * The drawing's code run through Figma's cloud `use_figma`, with no Figma app open: the same code the Desktop Bridge
 * runs, carried another way. `cloudExec(...)` returns an exec(code, ms) for to-figma.mjs, as figmaExec is for the bridge.
 *
 * What differs from the bridge (probed in a scratch file, 2026-12-04):
 *   - only an agent reaches use_figma, so each exec is one headless `claude -p` that copies the calls into the tool;
 *     it starts with its own short system prompt, no settings, hooks or skills, and the Figma server alone;
 *   - each call holds 50 000 characters at most, and a drawing is over 100 kB: the code is cut into parts at lines
 *     whose hash says so (so the runtime every drawing shares cuts the same way each time), each part kept once per
 *     file as shared plugin data on the document under its own hash, and a part already kept is never sent again;
 *   - a copy is held to its hash: each part and the whole are hashed again in Figma before anything runs, and a call
 *     whose code differs is refused there, never run; the runner also compares what the agent sent with what it gave;
 *   - the answer comes back in the tool's own result (never the agent's words) where it is small, and as shared
 *     plugin data read back over REST with the machine's Figma token where it is not (snapshot/mcp.mjs's pattern);
 *   - private plugin data, loadAllPagesAsync and createImage are refused there, and only the cloud's fonts load.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { limited } = require('../shared/figma-rest.cjs');

/* The namespace of every shared plugin data entry the round trip keeps in a file (Figma: ≥ 3 characters, letters,
   digits, `_` and `.`): its drawings' records, the run's token, and the parts and answers kept here. */
export const NS = 'toolkit.roundtrip';
/* A call's code at most (use_figma's cap is 50 000), what an answer may be inline in the tool's result, and the
   size of one entry of a kept answer (Figma's cap on an entry is 100 kB). */
export const CAP = 40000;
export const INLINE = 8000;
export const ENTRY = 90000;
/* A part ends after a line whose hash ends in this many zero bits, or at PART characters. */
const BITS = 4;
export const PART = 12000;

/* A 64-bit hash of a string, as hex: run here and, as its own source, in Figma, so both read the same code alike. */
export const codeHash = (s) => {
  let a = 0x811c9dc5, b = 0x2545f491;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b ^ c, 0x5bd1e995); b ^= b >>> 15; }
  return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0');
};

/* The code cut into parts. A cut falls after a line whose own hash says so, so the same run of lines cuts the same way
   in any code that holds it; a part past PART is cut at PART. No part holds a comment's end, so each is carried inside
   a comment: one that would is cut between its two characters. Joined, the parts are the code. */
export function parts(code) {
  const out = [];
  let cur = '';
  const push = (s) => { for (let i = 0; i < s.length; i += PART) out.push(s.slice(i, i + PART)); };
  const lines = code.split('\n');
  lines.forEach((l, i) => {
    cur += i < lines.length - 1 ? `${l}\n` : l;
    if (parseInt(codeHash(l).slice(-1), 16) % (1 << BITS) === 0 || cur.length >= PART) { push(cur); cur = ''; }
  });
  if (cur) push(cur);
  return out.flatMap((p) => { const bits = []; let at; while ((at = p.indexOf('*/')) >= 0) { bits.push(p.slice(0, at + 1)); p = p.slice(at + 1); } return [...bits, p]; }).filter(Boolean);
}

const HASH = `const __hash = ${codeHash.toString()};`;
const OPEN = `const __open = (f) => { const t = f.toString(); return t.slice(t.indexOf('/*') + 2, t.lastIndexOf('*/')); };`;
const carried = (p) => `[${JSON.stringify(codeHash(p))}, () => {/*${p}*/}]`;

/* The calls that run `code` in a file holding the parts `kept` (a Set of hashes): a call keeping the parts not yet
   held, as many as fit under CAP, then the call that joins every part, holds each and the whole to its hash, and runs
   it, carrying what is left inline. `run` names the answer it leaves. Each call: { code, keeps } (the hashes it keeps). */
export function callsFor(code, kept = new Set(), run = 'r') {
  const all = parts(code), whole = codeHash(code);
  const order = all.map(codeHash);
  const want = [...new Set(order)].filter((h) => !kept.has(h)).map((h) => all[order.indexOf(h)]);
  const runHead = (inline) => `${HASH}\n${OPEN}\nconst __in = new Map([${inline.map(carried).join(',\n')}]);\n`;
  const runTail = `const __order = ${JSON.stringify(order)};
for (const [h, f] of __in) { const b = __open(f); if (__hash(b) !== h) return { __cloud: 'refused', why: 'part ' + h + ' was not copied exactly (it hashes to ' + __hash(b) + ')' }; __in.set(h, b); }
let __src = '';
for (const h of __order) { const b = __in.has(h) ? __in.get(h) : figma.root.getSharedPluginData(${JSON.stringify(NS)}, 'part ' + h); if (!b) return { __cloud: 'missing', part: h }; if (__hash(b) !== h) return { __cloud: 'refused', why: 'kept part ' + h + ' does not hash to its name' }; __src += b; }
if (__hash(__src) !== ${JSON.stringify(whole)}) return { __cloud: 'refused', why: 'the code joined does not hash to ${whole}' };
for (const k of figma.root.getSharedPluginDataKeys(${JSON.stringify(NS)})) if (k.startsWith('answer ')) figma.root.setSharedPluginData(${JSON.stringify(NS)}, k, '');
let __v;
try { __v = await new (Object.getPrototypeOf(async () => {}).constructor)(__src)(); } catch (e) { return { __cloud: 'threw', error: String((e && e.message) || e) }; }
const __t = JSON.stringify(__v === undefined ? null : __v);
if (__t.length <= ${INLINE}) return { __cloud: 'inline', value: __t };
let __n = 0;
for (let i = 0; i < __t.length; i += ${ENTRY}) figma.root.setSharedPluginData(${JSON.stringify(NS)}, 'answer ${run} ' + __n++, __t.slice(i, i + ${ENTRY}));
return { __cloud: 'kept', run: ${JSON.stringify(run)}, n: __n };`;
  const calls = [];
  let inline = [...want];
  // what the run call cannot carry beside its own tail goes in keeping calls before it
  const size = (ps) => runHead(ps).length + runTail.length;
  while (size(inline) > CAP) {
    const batch = [];
    let n = HASH.length + OPEN.length + 400;
    while (inline.length && n + inline[0].length + 60 <= CAP) { n += inline[0].length + 60; batch.push(inline.shift()); }
    if (!batch.length) throw new Error('a part does not fit a call');
    calls.push({ keeps: batch.map(codeHash), code: `${HASH}\n${OPEN}\nconst __in = [${batch.map(carried).join(',\n')}];
for (const [h, f] of __in) { const b = __open(f); if (__hash(b) !== h) return { __cloud: 'refused', why: 'part ' + h + ' was not copied exactly (it hashes to ' + __hash(b) + ')' }; }
for (const [h, f] of __in) figma.root.setSharedPluginData(${JSON.stringify(NS)}, 'part ' + h, __open(f));
return { __cloud: 'kept parts', parts: __in.map((x) => x[0]) };` });
  }
  calls.push({ keeps: [], run, code: runHead(inline) + runTail });
  return calls;
}

/* The tool's answer to a call (its result text) as what the call returned: { value } or { stored: { run, n } }, or
   thrown as what refused it. */
export function answerOf(text) {
  let j;
  try { j = JSON.parse(text); } catch { throw new Error(`use_figma answered with no result: ${String(text).slice(0, 300)}`); }
  if (j && typeof j === 'object' && 'result' in j && !('__cloud' in j)) j = j.result;
  if (!j || typeof j !== 'object' || !j.__cloud) throw new Error(`use_figma answered with no result: ${String(text).slice(0, 300)}`);
  if (j.__cloud === 'inline') return { value: JSON.parse(j.value) };
  if (j.__cloud === 'kept') return { stored: { run: j.run, n: j.n } };
  if (j.__cloud === 'kept parts') return { kept: j.parts };
  if (j.__cloud === 'threw') throw new Error(j.error);
  if (j.__cloud === 'missing') throw Object.assign(new Error(`part ${j.part} is not kept in the file`), { missing: j.part });
  throw Object.assign(new Error(`refused: ${j.why}`), { mistyped: true });
}

/* The file's root shared plugin data under NS, over REST: { parts: Set of hashes, answers: { key: text } }. */
export async function readRoot(fileKey, token, { fetch: send = globalThis.fetch, sleep } = {}) {
  const r = await limited(() => send(`https://api.figma.com/v1/files/${fileKey}?depth=1&plugin_data=shared`, { headers: { 'X-Figma-Token': token }, signal: AbortSignal.timeout(120000) }), { what: `${fileKey}'s kept parts`, sleep });
  if (!r.ok) throw new Error(`Figma answered ${r.status} reading ${fileKey}: ${(await r.text()).slice(0, 200)}`);
  const d = ((await r.json()).document || {}).sharedPluginData || {}, mine = d[NS] || {};
  return { parts: new Set(Object.keys(mine).filter((k) => k.startsWith('part ') && mine[k]).map((k) => k.slice(5))), entries: mine };
}

/* A kept answer read back, waited for while Figma's copy of the file has not caught up (`within` ms). */
export async function readAnswer(fileKey, token, { run, n }, { within = 120000, every = 5000, sleep = (ms) => new Promise((ok) => setTimeout(ok, ms)), read = readRoot } = {}) {
  for (const end = Date.now() + within; ;) {
    const { entries } = await read(fileKey, token);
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

export const SYSTEM = 'You copy code into the use_figma tool. For each call you are given, call use_figma once with the fileKey and description given and the code exactly as given, character for character: never change, reformat, shorten or fix it. Make the calls in order, one at a time, and no other tool call. After the last, reply DONE.';
export const promptOf = (calls, fileKey) => `Make ${calls.length} use_figma call${calls.length > 1 ? 's' : ''}, in order, each with fileKey ${fileKey} and description "toolkit round trip, call N of ${calls.length}". The code of each is every line between its BEGIN and END lines, those two lines left out.\n\n${calls.map((c, i) => `BEGIN CALL ${i + 1}\n${c.code}\nEND CALL ${i + 1}`).join('\n\n')}\n`;

/* What a session's stream says: the server's sign-in, each use_figma input the agent sent and each result, in order,
   and its usage and cost. */
export function streamOf(text) {
  const out = { server: null, tools: [], sent: [], results: [], cost: 0, usage: null, ms: 0, error: null };
  const ids = [];
  for (const line of String(text).split('\n')) {
    let e; try { e = JSON.parse(line); } catch { continue; }
    if (e.type === 'system' && e.subtype === 'init') { out.server = ((e.mcp_servers || []).find((s) => s.name === 'plugin:figma:figma') || {}).status || 'absent'; out.tools = e.tools || []; }
    if (e.type === 'assistant') for (const b of (e.message || {}).content || []) if (b.type === 'tool_use' && b.name === TOOL) { ids.push(b.id); out.sent.push((b.input || {}).code); }
    if (e.type === 'user') for (const b of (e.message || {}).content || []) if (b.type === 'tool_result' && ids.includes(b.tool_use_id)) out.results[ids.indexOf(b.tool_use_id)] = Array.isArray(b.content) ? b.content.map((x) => x.text || '').join('') : String(b.content);
    if (e.type === 'result') { out.cost += e.total_cost_usd || 0; out.usage = e.usage || null; out.ms = e.duration_ms || 0; if (e.is_error) out.error = e.result || e.subtype; }
  }
  return out;
}

/* One headless session making `calls` in `fileKey`: its stream, read (streamOf). Stopped at `ms`. `others`, the Figma
   server's other tools, are refused, so their definitions are not sent (a fifth of what each turn reads, each). */
export function session(calls, fileKey, { ms = 600000, model = process.env.TOOLKIT_CLOUD_MODEL || 'haiku', server = figmaServer(), bin = 'claude', others = [] } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cloud-draw-'));
  const cfg = path.join(dir, 'mcp.json');
  fs.writeFileSync(cfg, JSON.stringify(server));
  const args = ['-p', '--model', model, '--system-prompt', SYSTEM, '--tools', '', '--setting-sources', '', '--strict-mcp-config', '--mcp-config', cfg, '--allowedTools', TOOL, ...(others.length ? ['--disallowedTools', ...others] : []), '--no-session-persistence', '--output-format', 'stream-json', '--verbose'];
  return new Promise((ok, no) => {
    const p = spawn(bin, args, { cwd: dir, stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '', err = '';
    const t = setTimeout(() => { p.kill('SIGTERM'); no(new Error(`timed out: the cloud session gave no answer in ${Math.round(ms / 1000)} s`)); }, ms);
    p.stdout.on('data', (d) => { out += d; });
    p.stderr.on('data', (d) => { err += d; });
    p.on('error', (e) => { clearTimeout(t); no(new Error(`refused: claude could not be started (${e.message})`)); });
    p.on('close', () => { clearTimeout(t); fs.rmSync(dir, { recursive: true, force: true }); const s = streamOf(out); if (!s.server && !s.sent.length) s.error ||= err.trim().split('\n').pop() || 'no answer'; ok(s); });
    p.stdin.end(promptOf(calls, fileKey));
  });
}

/* An exec(code, ms) that runs code in `fileKey` through the cloud: the parts it needs kept first (once per file), the
   run's answer read back. A sign-in that has lapsed stops at once, named; a call the agent did not copy exactly is
   refused in Figma and made again, twice at most. `say` hears each session's cost; `run` replaces session (tests). */
export function cloudExec(fileKey, token, { run = session, read = readRoot, readKept = readAnswer, say = () => {}, tries = 3 } = {}) {
  let kept = null, others = [];
  const spent = { sessions: 0, cost: 0, input: 0, output: 0, cached: 0 };
  const exec = async (code, ms = 120000) => {
    if (!kept) kept = (await read(fileKey, token)).parts;
    for (let attempt = 1; ; attempt++) {
      const calls = callsFor(code, kept, `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`);
      // (its time: the code's own in Figma, and the agent's copying of what it sends, some 600 characters a second
      // measured, given 250, and a minute to start)
      const s = await run(calls, fileKey, { ms: ms + 60000 + 4 * calls.reduce((n, c) => n + c.code.length, 0), others });
      if (!others.length) others = (s.tools || []).filter((t) => t.startsWith('mcp__plugin_figma_figma__') && t !== TOOL);
      spent.sessions++; spent.cost += s.cost;
      if (s.usage) { spent.input += (s.usage.input_tokens || 0) + (s.usage.cache_creation_input_tokens || 0); spent.cached += s.usage.cache_read_input_tokens || 0; spent.output += s.usage.output_tokens || 0; }
      say(s, calls);
      if (s.server && s.server !== 'connected') throw new Error(`refused: Figma's MCP server is ${s.server} in a headless session (its sign-in lapsed?): sign in again with claude, then /mcp, then figma`);
      if (s.error && !s.results.length) throw new Error(`refused: the cloud session failed: ${s.error}`);
      let last = null, retry = false;
      for (let i = 0; i < calls.length; i++) {
        if (s.results[i] === undefined) { retry = true; last = new Error(`call ${i + 1} of ${calls.length} was not made`); say(null, calls, `${last.message}: made again`); break; }
        try {
          const a = answerOf(s.results[i]);
          for (const h of calls[i].keeps) kept.add(h);
          if (i === calls.length - 1) return a.stored ? readKept(fileKey, token, a.stored) : a.value;
        } catch (e) {
          if (!e.mistyped && !e.missing) throw e;
          say(null, calls, `call ${i + 1} of ${calls.length} made again: ${e.message}`);
          if (e.missing) kept.delete(e.missing);
          last = e; retry = true; break;
        }
      }
      if (!retry || attempt >= tries) throw last || new Error('the cloud session made no call');
    }
  };
  return Object.assign(exec, { cloud: true, spent });
}
