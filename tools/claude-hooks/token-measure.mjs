#!/usr/bin/env node
// Token use before vs after a change, from Claude Code's own transcripts: the measure toolkit-standard §D 28 "Tokens"
// is judged by. Prints counts only, never transcript content.
// Usage: node tools/claude-hooks/token-measure.mjs --before <from>[..<to>] --after <from>[..<to>] [--project <folder>]
//   a date alone runs to today; --project is one folder of the transcripts (PROJECTS in owners.mjs)
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { PROJECTS } from './owners.mjs';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
// how a SendMessage reaches an agent while it runs; one sent after it finished arrives as a plain prompt
const SENT = /^(The coordinator|Another Claude session) sent a message/;

const localDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function parseRange(s) {
  const [from, to = null, ...rest] = String(s).split('..');
  if (rest.length || !DATE.test(from) || (to !== null && !DATE.test(to))) throw new Error(`not a date or date range (YYYY-MM-DD[..YYYY-MM-DD]): ${s}`);
  return { from, to };
}

const day = (data, d) => data.get(d) ?? data.set(d, { sessions: new Set(), subs: [], mainTurns: 0, mainTokens: 0, input: 0, cacheCreate: 0, cacheRead: 0, output: 0 }).get(d);

// one API reply is written as one row per content block, each with the same usage: count each message id once
async function readFile(file, onAssistant, onUser) {
  const seen = new Set();
  const lines = readline.createInterface({ input: fs.createReadStream(file), crlfDelay: Infinity });
  for await (const line of lines) {
    const isAssistant = line.includes('"type":"assistant"');
    if (!isAssistant && !(onUser && line.includes('"type":"user"'))) continue;
    let o;
    try { o = JSON.parse(line); } catch { continue; }
    if (o.type === 'user' && onUser) { onUser(o); continue; }
    const u = o.type === 'assistant' && o.message?.usage;
    if (!u || !o.timestamp) continue;
    const id = o.message.id ?? o.requestId ?? o.uuid;
    if (seen.has(id)) continue;
    seen.add(id);
    onAssistant(o, u);
  }
}

function isPromptTurn(o) {
  const c = o.message?.content;
  if (Array.isArray(c) && c.some((b) => b.type === 'tool_result')) return false;
  const text = typeof c === 'string' ? c : Array.isArray(c) ? c.filter((b) => b.type === 'text').map((b) => b.text).join('') : '';
  if (!text || o.rowSource === 'harness') return false;
  return !o.isMeta || SENT.test(text);
}

const add = (rec, u) => {
  rec.input += u.input_tokens ?? 0;
  rec.cacheCreate += u.cache_creation_input_tokens ?? 0;
  rec.cacheRead += u.cache_read_input_tokens ?? 0;
  rec.output += u.output_tokens ?? 0;
};
const total = (u) => (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.output_tokens ?? 0);

// since: a file last written before it holds nothing on or after it, so it is not opened
export async function collect({ root = PROJECTS(), project, since } = {}) {
  const data = new Map();
  const sinceMs = since ? new Date(`${since}T00:00:00`).getTime() - 864e5 : 0;
  const fresh = (f) => fs.statSync(f).mtimeMs >= sinceMs;
  const projects = project ? [project] : fs.readdirSync(root);
  for (const p of projects) {
    const dir = path.join(root, p);
    if (!fs.statSync(dir, { throwIfNoEntry: false })?.isDirectory()) { if (project) throw new Error(`no such project folder: ${dir}`); continue; }
    for (const name of fs.readdirSync(dir)) {
      const file = path.join(dir, name);
      if (name.endsWith('.jsonl') && fresh(file)) {
        const session = `${p}/${name.slice(0, -6)}`;
        await readFile(file, (o, u) => {
          if (o.isSidechain) return;
          const rec = day(data, localDay(new Date(o.timestamp)));
          rec.sessions.add(session); rec.mainTurns++; rec.mainTokens += total(u); add(rec, u);
        });
      }
      const subdir = path.join(dir, name, 'subagents');
      if (!fs.existsSync(subdir)) continue;
      for (const a of fs.readdirSync(subdir)) {
        const af = path.join(subdir, a);
        if (!/^agent-.*\.jsonl$/.test(a) || !fresh(af)) continue;
        // a subagent's whole cost goes to the day it started; its tokens by kind go to the day they were spent
        const sub = { tokens: 0, turns: 0, first: null };
        await readFile(af, (o, u) => {
          const d = localDay(new Date(o.timestamp));
          sub.first ??= d; sub.tokens += total(u); add(day(data, d), u);
        }, (o) => { if (isPromptTurn(o)) sub.turns++; });
        if (sub.first) day(data, sub.first).subs.push({ tokens: sub.tokens, resumed: sub.turns > 1 });
      }
    }
  }
  return data;
}

const rank = (sorted, q) => (sorted.length ? sorted[Math.max(0, Math.ceil(q * sorted.length) - 1)] : 0);

export function summarise(data, { from, to }, today = localDay(new Date())) {
  const end = to ?? today;
  const s = { from, to: end, days: 0, sessions: 0, subagents: 0, resumed: 0, subMedian: 0, subP90: 0, mainTurns: 0, mainPerTurn: 0, cacheRead: 0, inputAll: 0, output: 0 };
  for (let d = new Date(`${from}T12:00:00`); localDay(d) <= end; d.setDate(d.getDate() + 1)) s.days++;
  const sessions = new Set(), subs = [];
  let mainTokens = 0;
  for (const [d, r] of data) {
    if (d < from || d > end) continue;
    r.sessions.forEach((x) => sessions.add(x));
    subs.push(...r.subs);
    s.mainTurns += r.mainTurns; mainTokens += r.mainTokens;
    s.cacheRead += r.cacheRead; s.inputAll += r.input + r.cacheCreate + r.cacheRead; s.output += r.output;
  }
  const sorted = subs.map((x) => x.tokens).sort((a, b) => a - b);
  Object.assign(s, {
    sessions: sessions.size, subagents: subs.length, resumed: subs.filter((x) => x.resumed).length,
    subMedian: rank(sorted, 0.5), subP90: rank(sorted, 0.9), mainPerTurn: s.mainTurns ? mainTokens / s.mainTurns : 0,
  });
  return s;
}

const short = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${Math.round(n / 1e3)}k` : String(Math.round(n * 10) / 10));
const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : '-');
const change = (b, a) => (b ? `${a >= b ? '+' : ''}${Math.round((100 * (a - b)) / b)}%` : '-');

function box(head, rows, align) {
  const all = [head, ...rows];
  const w = head.map((_, i) => Math.max(...all.map((r) => String(r[i]).length)));
  const line = (l, m, r) => l + w.map((x) => '─'.repeat(x + 2)).join(m) + r;
  const row = (r) => '│' + r.map((c, i) => ` ${align[i] === 'l' ? String(c).padEnd(w[i]) : String(c).padStart(w[i])} `).join('│') + '│';
  const out = [line('┌', '┬', '┐'), row(head)];
  for (const r of rows) out.push(line('├', '┼', '┤'), row(r));
  out.push(line('└', '┴', '┘'));
  return out.join('\n');
}

function report(data, before, after) {
  const days = [...data.keys()].filter((d) => (d >= before.from && d <= before.to) || (d >= after.from && d <= after.to)).sort();
  const perDay = days.map((d) => {
    const s = summarise(new Map([[d, data.get(d)]]), { from: d, to: d });
    return [d, s.sessions, s.subagents, short(s.subMedian), short(s.subP90), s.resumed, short(s.mainPerTurn), pct(s.cacheRead, s.inputAll), short(s.output)];
  });
  const metrics = [
    ['days', (s) => s.days, short],
    ['sessions', (s) => s.sessions, short],
    ['sessions / day', (s) => s.sessions / s.days, short],
    ['subagents', (s) => s.subagents, short],
    ['subagents / day', (s) => s.subagents / s.days, short],
    ['tokens / subagent, median', (s) => s.subMedian, short],
    ['tokens / subagent, p90', (s) => s.subP90, short],
    ['resumed subagents', (s) => (s.subagents ? (100 * s.resumed) / s.subagents : 0), (v) => `${Math.round(v)}%`],
    ['main tokens / turn', (s) => s.mainPerTurn, short],
    ['cache-read share', (s) => (s.inputAll ? (100 * s.cacheRead) / s.inputAll : 0), (v) => `${Math.round(v)}%`],
    ['output tokens', (s) => s.output, short],
    ['output tokens / day', (s) => s.output / s.days, short],
  ];
  const vs = metrics.map(([label, get, fmt]) => [label, fmt(get(before)), fmt(get(after)), change(get(before), get(after))]);
  return [
    'Per day (subagents counted on the day they started)',
    box(['day', 'sess', 'subs', 'med', 'p90', 'res', 'main/turn', 'cache', 'out'], perDay, 'lrrrrrrrr'),
    'med, p90: tokens a subagent; res: resumed; cache: cache-read share of input',
    `Before ${before.from}..${before.to} vs after ${after.from}..${after.to}`,
    box(['measure', 'before', 'after', 'change'], vs, 'lrrr'),
  ].join('\n');
}

async function main(argv) {
  const opt = {};
  for (let i = 0; i < argv.length; i += 2) {
    if (!/^--(before|after|project)$/.test(argv[i]) || argv[i + 1] === undefined) throw new Error(`unknown or empty option: ${argv[i]}`);
    opt[argv[i].slice(2)] = argv[i + 1];
  }
  if (!opt.before || !opt.after) throw new Error('usage: token-measure.mjs --before <from>[..<to>] --after <from>[..<to>] [--project <folder>]');
  const [b, a] = [parseRange(opt.before), parseRange(opt.after)];
  const data = await collect({ project: opt.project, since: b.from < a.from ? b.from : a.from });
  console.log(report(data, summarise(data, b), summarise(data, a)));
}

// (an import from a process whose argv[1] is no file is not this run)
const ran = (() => { try { return !!process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url); } catch { return false; } })();
if (ran) {
  main(process.argv.slice(2)).catch((e) => { console.error(`token-measure: ${e.message}`); process.exit(2); });
}
