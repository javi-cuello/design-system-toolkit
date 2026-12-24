#!/usr/bin/env node
// figma-feedback: the open feedback threads in a Figma file, read at the start
// of a prototype run (SKILL.md, *Compose*, step 0).
//
//   node skills/figma-prototype/scripts/figma-feedback.mjs <fileKey>
//   node skills/figma-prototype/scripts/figma-feedback.mjs <fileKey> --reply <commentId> <message>
//   node skills/figma-prototype/scripts/figma-feedback.mjs <fileKey> --on <nodeId> <message>
//     a --reply that closes a thread also takes --log <feedback.jsonl> --area <area> --routed <level> --note <what went wrong>
//   node skills/figma-prototype/scripts/figma-feedback.mjs kinds <feedback.jsonl>
//
// The log, the project's tests/evals/feedback.jsonl, is one line per handled
// thread: { at, file, comment, node, by, text, area, routed, note }: the area
// one of design-standard's five, for routing; the level where it went; and a
// note in the run's own words of what went wrong, since the kinds of failure
// emerge from reading the notes, never from fixed categories (Husain). `kinds`
// prints the counts and every note by area, for the reading a run does when a
// logged thread makes the count a multiple of ten.
//
// Prints JSON: [{ id, node, offset, by, at, text, thread: [{ by, at, text }] }], one
// per open thread. A thread is open while it is unresolved and its last
// message is a person's. The agent's messages are those by its own Figma
// account (its key at ~/.config/keys/figma-claude, `bin/set-key figma-claude`,
// with file_comments:read and :write and current_user:read),
// and those whose first line is `From the agent:` (or `From Claude:`, the mark
// before 2026-12-02), the mark it uses when it posts
// under the maintainer's token for want of that account. An agent's reply is
// what marks a thread handled, since the API cannot resolve one; a person
// replying after it, while unresolved, opens the thread again. `node` is the
// layer the thread is pinned to (client_meta.node_id), null for one pinned to
// the canvas; `offset` is where in that node the pin sits
// (client_meta.node_offset): a pin on a whole frame names its layer only
// through it. `--reply` answers a thread and `--on` comments on a layer, as the
// agent's account, so the file's people are notified and see who wrote it;
// without one, with the token below and `From the agent:` put first. Never a
// bridge's own comment tool (one held a revoked token, 2026-11-11).
// Both write into the file, so both ask the toolkit's one refusal first
// (tools/component-contract/draw-target.mjs sendRefusal): a comment into a file
// a project registers needs `--asked`, in words, who asked for it.
// The token: tools/snapshot/version.cjs `tokenFor` (bin/set-key figma).
import { appendFileSync, existsSync, mkdirSync, readFileSync, realpathSync } from 'node:fs';
import { dirname } from 'node:path';
import { homedir } from 'node:os';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { sendRefusal } from '../../../tools/component-contract/draw-target.mjs';
import { answer } from '../../../tools/shared/output.mjs';

const { limited } = createRequire(import.meta.url)('../../../tools/shared/figma-rest.cjs');

/* One call to Figma's REST API. A 429 is judged by the toolkit's shared rule (tools/shared/figma-rest.cjs) on a tight
   budget, as this runs at the start of an interactive run: sent again once, after a Retry-After of 60 s or less, the
   wait said on stderr first; a longer or unreadable one is said at once. A POST refused with 429 was not taken, so
   sending it again posts it once. */
const nap = (ms) => new Promise((ok) => setTimeout(ok, ms));
export const send = (path, as, init = {}, { fetch: f = globalThis.fetch, sleep = nap, say = (s) => console.error(s) } = {}) =>
  limited(() => f(`https://api.figma.com/v1/${path}`, { ...init, headers: { 'X-Figma-Token': as, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(30000) }), {
    tries: 1, longest: 60, what: path.split('?')[0],
    sleep: (ms) => { say(`figma-feedback: Figma rate-limited ${path.split('?')[0]}; waiting ${Math.round(ms / 1000)} s`); return sleep(ms); },
  });
/* `send`, where `soft` reads a refusal (a missing scope) or a failed connection as null; a 429 is not a refusal, so it
   is thrown, never reported as a missing scope. */
export const reach = (path, as, init = {}, soft = false, opts) =>
  send(path, as, init, opts).then((r) => (soft && !r.ok ? null : r), (e) => { if (soft && e.status !== 429) return null; throw e; });

export const AGENT = /^From (the agent|Claude):/;
export const AREAS = ['ux', 'interaction', 'visual', 'content', 'accessibility'];
export const LEVELS = ['frame', 'ruling', 'open-item', 'general', 'reported'];
export const EVERY = 10;

export function kinds(lines) {
  const count = (k) => Object.entries(lines.reduce((m, l) => ({ ...m, [l[k]]: (m[l[k]] || 0) + 1 }), {})).sort((a, b) => b[1] - a[1]);
  const notes = {};
  for (const l of lines) (notes[l.area] = notes[l.area] || []).push(l.note || l.text);
  return { total: lines.length, area: count('area'), routed: count('routed'), notes };
}

export function openThreads(comments, agent = null) {
  const claudes = (c) => (agent && c.user && c.user.id === agent) || AGENT.test(String(c.message || '').trim());
  const byRoot = new Map();
  for (const c of comments || []) if (!c.parent_id) byRoot.set(c.id, { root: c, replies: [] });
  for (const c of comments || []) if (c.parent_id && byRoot.has(c.parent_id)) byRoot.get(c.parent_id).replies.push(c);
  const out = [];
  for (const { root, replies } of byRoot.values()) {
    if (root.resolved_at) continue;
    const all = [root, ...replies.sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at))];
    const last = all[all.length - 1];
    if (claudes(last)) continue;
    const msg = (c) => ({ by: (c.user && c.user.handle) || null, at: c.created_at, text: c.message });
    const meta = root.client_meta || {};
    out.push({ id: root.id, node: meta.node_id || null, offset: meta.node_offset || null, ...msg(root), thread: replies.map(msg) });
  }
  return out.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

if (process.argv[1] && (() => { try { return realpathSync(process.argv[1]); } catch { return null; } })() === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  const opt = (name) => { const i = argv.indexOf(name); if (i < 0) return null; const v = argv[i + 1] || ''; argv.splice(i, 2); return v; };
  const readLog = (f) => (existsSync(f) ? readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);
  if (argv[0] === 'kinds') {
    if (!argv[1] || argv.length > 2) { console.error('usage: figma-feedback.mjs kinds <feedback.jsonl>'); process.exit(2); }
    await answer(kinds(readLog(argv[1])));
    process.exit(0);
  }
  const log = opt('--log'), area = opt('--area'), routed = opt('--routed'), note = opt('--note'), asked = opt('--asked');
  const [key, flag, target, text, ...extra] = argv;
  const usage = 'usage: figma-feedback.mjs <fileKey> [--reply <commentId> | --on <nodeId>] <message> [--asked <who asked for the comment>] [--log <feedback.jsonl> --area <area> --routed <level> --note <what went wrong>]';
  const post = flag === '--reply' ? /^\d+$/ : flag === '--on' ? /^I?\d+:\d+(;\d+:\d+)*$/ : null;
  const logged = log !== null || area !== null || routed !== null || note !== null;
  if (!/^[A-Za-z0-9]{10,}$/.test(key || '') || extra.length || (asked !== null && !flag) || (flag && (!post || !post.test(target || '') || !String(text || '').trim()))
    || (logged && (flag !== '--reply' || !log || !AREAS.includes(area) || !LEVELS.includes(routed) || !String(note || '').trim()))) {
    console.error(usage + `; --log goes with --reply and needs a --note, area one of ${AREAS.join(', ')}, level one of ${LEVELS.join(', ')}`); process.exit(2);
  }
  const no = flag ? sendRefusal(key, { does: 'writes', asked: String(asked || '').trim() ? 'the comment the person asked for' : null }) : null;
  if (no) { console.error(`figma-feedback: ${no.replace(/\(asked: .*\)$/, "(--asked '<who asked>')")}`); process.exit(2); }
  const { tokenFor, sendable } = createRequire(import.meta.url)('../../../tools/snapshot/version.cjs');
  const own = (() => { try { return sendable(readFileSync(`${homedir()}/.config/keys/figma-claude`, 'utf8').trim(), 'figma-claude key') || ''; } catch { return ''; } })();
  const token = tokenFor();
  if (!token && !own) { console.error('figma-feedback: no Figma token (bin/set-key figma)'); process.exit(2); }
  const call = async (path, as, init = {}, soft = false) => {
    const r = await reach(path, as, init, soft);
    if (!r) return null;
    if (!r.ok) {
      const hint = as === own ? 'a 403 or 404 is the figma-claude account without access to the file, or its key without file_comments scopes' : 'a 403 is a token without file_comments scopes';
      console.error(`figma-feedback: ${r.status} ${(await r.text()).slice(0, 200)} (${hint})`); process.exit(1);
    }
    return r.json();
  };
  if (flag) {
    // read the thread first, so a log line is never written for a reply that went nowhere
    const root = logged ? ((await call(`files/${key}/comments`, token || own)).comments || []).find((c) => c.id === target) : null;
    if (logged && !root) { console.error(`figma-feedback: no thread ${target} in ${key}`); process.exit(1); }
    const message = own || AGENT.test(text.trim()) ? text : `From the agent:\n${text}`;
    const body = flag === '--reply' ? { message, comment_id: target } : { message, client_meta: { node_id: target, node_offset: { x: 0, y: 0 } } };
    const made = await call(`files/${key}/comments`, own || token, { method: 'POST', body: JSON.stringify(body) });
    console.log(`posted ${made.id}`);
    if (String(asked || '').trim()) console.error(`figma-feedback: posted as asked for by: ${asked.trim()}`);
    if (logged) {
      const line = { at: new Date().toISOString(), file: key, comment: root.id, node: (root.client_meta && root.client_meta.node_id) || null, by: (root.user && root.user.handle) || null, text: root.message, area, routed, note };
      mkdirSync(dirname(log), { recursive: true });
      appendFileSync(log, JSON.stringify(line) + '\n');
      const n = readLog(log).length;
      console.log(`logged ${n}` + (n % EVERY === 0 ? `: ${n} handled, time to read them (figma-feedback.mjs kinds ${log})` : ''));
    }
  } else {
    // the agent's id needs current_user:read on its key; without it, its unmarked replies read as open, never as handled
    const me = own ? await call('me', own, {}, true) : null;
    // a list that counts the agent's own comments as a person's feedback is wrong, so it is refused, not warned about (review 2026-11-11)
    if (own && !me) { console.error('figma-feedback: the figma-claude key lacks current_user:read, so the agent\'s own comments would read as open threads; make its token with that scope'); process.exit(1); }
    const agent = me ? me.id : null;
    console.log(JSON.stringify(openThreads((await call(`files/${key}/comments`, token || own)).comments, agent), null, 2));
  }
}
