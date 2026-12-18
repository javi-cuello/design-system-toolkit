/*
 * tools/claude-hooks/facts-read.mjs — a toolkit commit's Figma-facts: and Browser-facts: trailers name facts the
 * session read, or added, never facts it meant to read (toolkit-standard §D 14).
 *
 *   factsUnread(command, transcript, toolkit, cwd) → null where the command is no toolkit commit whose message the
 *     hook can see; else what is wrong with its facts trailers ([] when nothing, or when it carries none: the land's
 *     scan, tools/toolkit-check/facts-unread.mjs, asks for the trailer where a file faces Figma or the browser)
 *
 * Each id named is a fact in the store on disk (tools/shared/facts.mjs KINDS), and its entry's fact text was shown in the caller's
 * transcript (opened.mjs, the notion of opened the Rules: check shares: a Read reaching its lines, a grep with context,
 * sed by range…), unless this commit adds it: an id not in the parent's store (HEAD's, HEAD^'s for an amend) is fed, not read. A none still asks that the
 * store was opened somewhere: the work looked before it probed. The message and its checkout are read as the Rules:
 * check reads them (rules-read.mjs). A branch begun before this check landed (gate-base.mjs) is told warn-only.
 * Written 2026-12-18: agents re-probed a Figma mechanic the store already held, since nothing made them look first.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { commitOf, messageOf, trailersOf, checkoutOf } from './rules-read.mjs';
import { calls, opened } from './opened.mjs';
import { KINDS, trailerIds } from '../shared/facts.mjs';
import { predates } from '../shared/gate-base.mjs';

/* each entry's lines in a store's text: id → [from, to], the entry's braces included, and `fact`, the line its fact's
   text is on (JSON.stringify keeps a string on one line) */
export function entryLines(text) {
  const lines = text.split('\n'), out = new Map();
  lines.forEach((l, i) => {
    const m = l.match(/^\s*"id":\s*"([^"]+)"/);
    if (!m) return;
    let a = i; while (a > 0 && !/^\s*\{\s*$/.test(lines[a])) a--;
    const indent = lines[a].search(/\S/);
    let b = i; while (b < lines.length - 1 && !(/^\s*\},?\s*$/.test(lines[b]) && lines[b].search(/\S/) <= indent)) b++;
    const f = lines.slice(a, b + 1).findIndex((x) => /^\s*"fact":/.test(x));
    out.set(m[1], Object.assign([a + 1, b + 1], { fact: f < 0 ? i + 1 : a + f + 1 }));
  });
  return out;
}
const headIds = (root, store, rev) => {
  const r = spawnSync('git', ['-C', root, 'show', `${rev}:${store}`], { encoding: 'utf8', maxBuffer: 64 << 20 });
  return r.status === 0 ? entryLines(r.stdout) : new Map();
};

export function factsUnread(command, transcript, toolkit, cwd = process.cwd()) {
  const c = commitOf(command, cwd);
  if (!c) return null;
  const root = checkoutOf(c, toolkit);
  if (!root) return null;
  const message = messageOf(c);
  if (message === null) return null;
  const out = [];
  // the commit's parent: HEAD, or HEAD's own where it amends HEAD (a fact the amended commit added is still fed)
  const parent = /(^|\s)--amend\b/.test(String(command)) ? 'HEAD^' : 'HEAD';
  for (const kind of Object.values(KINDS)) {
    const values = trailersOf(message, kind.trailer);
    if (!values.length) continue;
    let text = '';
    try { text = fs.readFileSync(path.join(root, kind.store), 'utf8'); } catch { /* no store: every id is no fact */ }
    const now = entryLines(text), before = headIds(root, kind.store, parent);
    const found = calls(transcript, [kind.store]);
    for (const v of values) {
      const ids = trailerIds(v);
      if (ids === null) {
        if (!opened(found, kind.store, root)) out.push(`"${kind.trailer}: ${v}": ${kind.store} was never opened in this session; look there first for what the work rests on`);
        continue;
      }
      if (!ids.length) { out.push(`"${kind.trailer}: ${v}" names no fact: name the facts the work relied on or added, or "none — <why>"`); continue; }
      for (const id of ids) {
        if (!now.has(id)) { out.push(`${kind.trailer}: ${id} is no fact in ${kind.store}`); continue; }
        // a fact this commit adds is fed, not read
        if (!before.has(id)) continue;
        // (its lines now, or in the parent's store, where entries this commit inserts above it moved them since the read)
        // read means its fact's own text was shown: a grep of the id lines alone, or a span touching only the entry's
        // braces or id, shows what the fact is called, not what it says
        const range = now.get(id), was = before.get(id);
        const shown = (r) => r && opened(found, kind.store, root, [r.fact, r.fact]);
        if (!shown(range) && !shown(was)) out.push(`${kind.trailer}: ${id} was never opened in this session (${kind.store} lines ${range[0]}–${range[1]}, its fact on line ${range.fact})`);
      }
    }
  }
  if (out.length && predates(root, 'tools/claude-hooks/facts-read.mjs')) out.warnOnly = true;
  return out;
}
