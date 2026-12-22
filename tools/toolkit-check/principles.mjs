#!/usr/bin/env node
/*
 * The nine principles' numbers, and whether this change made one worse (toolkit-standard §D 0, which holds the one
 * list: each principle's rules, its parts, and the script that counts each part).
 *
 *   node tools/toolkit-check/principles.mjs            every part: its id and how many of how many, "by a test", or "no check"
 *   node tools/toolkit-check/principles.mjs --check    the list is whole and no number is worse than origin/main's
 *   node tools/toolkit-check/principles.mjs --json     the numbers alone, for the plan gate (claude-hooks/moves.mjs)
 *   … --root <dir>                                     another tree (the tests')
 *
 * No number is typed here. A counter is a script's own `--count`, whose last line reads `<n> of <m>`; fewer is better.
 * A new counter is one line of the list. "not measured" is a counter that gave no number here, never a 0.
 * --check takes origin/main's merge base out into a clone of its own and runs this tree's counters on both trees, so a
 * counter that changed judges both sides alike. It is red on a number that rose, on a total that fell by more than the
 * files deleted (a smaller set hides what it stopped counting), and on a counter the base's list had and this one lacks,
 * and on more parts with no check than the parts this change adds.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { countRoot, readCount } from '../shared/count.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const LIST = 'standards/toolkit-standard.md';
const git = (root, ...a) => execFileSync('git', ['-C', root, ...a], { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'pipe'] }).trim();

/* The list as §D 0 writes it → [{ id, name, parts }]. A part is counted, { id, text, script, args }; or held by a test
   that passes or fails, { text, test }; or without a check, { text, none: <the stage that builds it> }; else { text, bad }. */
export function principles(md) {
  const from = md.indexOf('### 0 · '), out = [];
  for (const line of from < 0 ? [] : md.slice(from, (md.indexOf('\n### 1 · ', from) + 1 || md.length + 1) - 1).split('\n')) {
    const head = line.match(/^- \*\*([A-Z]) · ([^*]+?)\.?\*\*/), part = line.match(/^ {2}- (.*)/), last = out.at(-1);
    if (head) { out.push({ id: head[1], name: head[2], parts: [] }); continue; }
    if (/^\S/.test(line)) { if (last) last.done = true; continue; }
    if (!last || last.done) continue;
    if (!part) continue;
    const c = part[1].match(/^`([A-Z]\d+)` (.+): `(\S+)((?: \S+)*)`\.?$/), none = part[1].match(/^no check \((S\d[a-z]?)\): (.+?)\.?$/), test = part[1].match(/^(?!no check|`)([^*]+?)\.? \*Checked:\* `([^`]+)` "/);
    last.parts.push(c ? { id: c[1], text: c[2], script: c[3], args: c[4].trim().split(' ').filter(Boolean) } : none ? { text: none[2], none: none[1] } : test ? { text: test[1], test: test[2] } : { text: part[1], bad: true });
  }
  return out;
}
export const listOf = (root) => principles(fs.readFileSync(path.join(root, LIST), 'utf8'));
const countersOf = (list) => list.flatMap((p) => p.parts.filter((x) => x.id));

/* One counter, by `code`'s script, on the tree at `root` → { n, of } or { why } */
const run = (code, c, root) => new Promise((done) => execFile(process.execPath, [path.join(code, c.script), ...c.args, '--root', root], { encoding: 'utf8', timeout: 60000, maxBuffer: 1 << 26 }, (e, out, err) => {
  const got = readCount(out);
  done(got && !e ? got : { why: String(err || (e && e.message) || 'it printed no "<n> of <m>"').trim().split('\n').find((l) => /\S/.test(l)).slice(0, 200) });
}));
/* → { <id>: { n, of } | { why } } */
export async function counts(root, { code = root, list = listOf(code) } = {}) {
  return Object.fromEntries(await Promise.all(countersOf(list).map(async (c) => [c.id, await run(code, c, root)])));
}

/* What is wrong with the list itself: a principle with no part, a part that is none of the three, a counter or a script twice or gone. */
export function wrongs(list, root) {
  const out = [], seen = new Set();
  if (!list.length) out.push(`${LIST} §D 0 lists no principle`);
  for (const p of list) {
    if (!p.parts.length) out.push(`${p.id}: has no part`);
    for (const x of p.parts) {
      if (x.bad) out.push(`${p.id}: "${x.text.slice(0, 80)}" is none of: \`<id>\` <sentence>: \`<script> <flags>\` · <sentence>. *Checked:* \`<test>\` "<case>" · no check (<the stage that builds it>): <sentence>`);
      if (!x.id) continue;
      if (x.id[0] !== p.id) out.push(`${x.id}: listed under ${p.id}`);
      if (seen.has(x.id)) out.push(`${x.id}: listed twice`);
      seen.add(x.id);
      if (!fs.existsSync(path.join(root, x.script))) out.push(`${x.id}: its counter is gone: ${x.script}`);
    }
  }
  return out;
}

/* What got worse between two counts of the same counters. */
export function worse(before, now, { was = Object.keys(before), deleted = 0 } = {}) {
  const out = [];
  for (const id of was) if (!(id in now)) out.push(`${id}: origin/main counts it and this list does not`);
  for (const [id, a] of Object.entries(now)) {
    const b = before[id];
    if (a.why) { out.push(`${id}: not measured: ${a.why}`); continue; }
    if (!b || b.why) continue;
    if (a.n > b.n) out.push(`${id}: ${b.n} → ${a.n} (of ${a.of}): it may only fall`);
    if (b.of - a.of > deleted) out.push(`${id}: counted out of ${b.of}, now out of ${a.of}, with ${deleted} file(s) deleted: what left the count?`);
  }
  return out;
}

/* A part with no check may gain one and never the reverse: more of them than the parts added is red. */
export function unchecked(old, list) {
  const parts = (l) => l.flatMap((p) => p.parts), none = (l) => parts(l).filter((x) => x.none).length;
  const added = Math.max(0, parts(list).length - parts(old).length);
  return old.length && none(list) - none(old) > added ? [`${none(old)} → ${none(list)} parts with no check, with ${added} part(s) added: it may only fall`] : [];
}

/* The tree this change began from, in a clone of its own (the repo's worktrees and index are never written). */
function baseTree(root) {
  let sha; try { sha = git(root, 'merge-base', 'refs/remotes/origin/main', 'HEAD'); } catch { return null; }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'principles-'));
  git(root, 'clone', '-q', '--shared', '--no-checkout', root, dir);
  git(dir, 'checkout', '-q', '--detach', sha);
  // (a counter that reads the repo's own address reads the same one on both sides)
  try { git(dir, 'remote', 'set-url', 'origin', git(root, 'remote', 'get-url', 'origin')); } catch { /* the repo has no origin to copy */ }
  // a renamed file is not a deleted one
  const deleted = git(root, 'diff', '-M', '--diff-filter=D', '--name-only', sha).split('\n').filter(Boolean).length;
  return { sha, dir, deleted };
}

const said = (x, c) => (x.none ? `no check (${x.none})` : x.test ? 'by a test' : c.why ? `not measured: ${c.why}` : `${c.n} of ${c.of}`);
export const table = (list, got) => list.flatMap((p) => [`${p.id}  ${p.name}`, ...p.parts.map((x) => `   ${(x.id || '-').padEnd(3)} ${said(x, got[x.id]).padEnd(13)} ${x.text}`)]);

const isMain = (() => { try { return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } })();
if (isMain) {
  const root = countRoot(ROOT);
  const list = listOf(root), now = await counts(root, { list });
  const dirty = git(root, 'status', '--porcelain') ? ' and what is not committed' : '';
  if (process.argv.includes('--json')) console.log(JSON.stringify(now));
  else if (!process.argv.includes('--check')) console.log([...table(list, now), `counted at ${git(root, 'rev-parse', '--short', 'HEAD')}${dirty}`].join('\n'));
  else {
    const bad = wrongs(list, root), base = baseTree(root);
    let old = {}, was = [];
    if (base) try { const l = listOf(base.dir); was = countersOf(l).map((c) => c.id); bad.push(...unchecked(l, list)); old = await counts(base.dir, { code: root, list }); } finally { fs.rmSync(base.dir, { recursive: true, force: true }); }
    bad.push(...worse(old, now, { was, deleted: base?.deleted ?? 0 }));
    for (const b of bad) console.log(b);
    const parts = list.flatMap((p) => p.parts), of = (k) => parts.filter((x) => x[k]).length;
    console.log(`${Object.keys(now).length} number(s), ${bad.length} worse or wrong${base ? ` against ${base.sha.slice(0, 9)}` : '; not compared: no origin/main here'}; of ${parts.length} parts ${of('test')} are held by a test and ${of('none')} by no check`);
    process.exitCode = bad.length ? 1 : 0;
  }
}
