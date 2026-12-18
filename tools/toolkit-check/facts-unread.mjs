#!/usr/bin/env node
// The toolkit's commits that touch a file resting on how Figma or the browser works (tools/shared/facts.mjs `facing`)
// and do not name the facts they relied on or added: node facts-unread.mjs <git rev-list arguments…>, run in the
// toolkit checkout. Each such commit carries a Figma-facts: or Browser-facts: trailer, for each kind it touches, naming
// facts its store holds at that commit, or "none — <why>"; a commit adding a probe (tools/component-contract/probes/)
// adds in the same commit the fact whose `probe` names it (toolkit-standard §D 14). One "<sha> <subject> — <why>" line
// each; nothing where every one does. Exits 2, saying why on stderr, where the commits could not be read. Run through
// messages-check.sh, the one entry bin/check, bin/land and the pre-push hook call; that the session read the facts it
// names is the commit hook's (tools/claude-hooks/facts-read.mjs), since only the session's transcript shows it.
// Commits authored before this scan landed pass (eight fronts were mid-flight when it did): the scan's start is the
// commit date of the first commit adding this file, and bin/land's cherry-pick keeps each commit's author date. A
// branch begun before it landed (tools/shared/gate-base.mjs) is warned on stderr, not refused. Written 2026-12-18.
import { execFileSync } from 'node:child_process';
import { KINDS, candidate, facing, trailerIds } from '../shared/facts.mjs';
import { predates } from '../shared/gate-base.mjs';

const MARK = 'tools/toolkit-check/facts-unread.mjs';
const PROBE = /^tools\/component-contract\/probes\/(?!probe\.mjs$)[^/]+\.mjs$/;
let repo;
try { repo = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim(); }
catch (e) { console.error(`not in a git checkout: ${String(e.stderr || e.message).trim()}`); process.exit(2); }
const git = (...a) => execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8', maxBuffer: 256 << 20, stdio: ['ignore', 'pipe', 'pipe'] });
const quiet = (...a) => { try { return git(...a); } catch { return null; } };

let shas;
try { shas = git('rev-list', '--no-merges', ...process.argv.slice(2)).split('\n').filter(Boolean); }
catch (e) { console.error(`the commits could not be listed: ${String(e.stderr || e.message).trim()}`); process.exit(2); }
const tip = shas.length ? quiet('rev-list', '-1', ...process.argv.slice(2))?.trim() : '';
// the scan's start: the commit date of the first commit adding it, among the tip's ancestors; none, and nothing is held
const added = tip ? (quiet('log', '--diff-filter=A', '--format=%ct', tip, '--', MARK) || '').split('\n').filter(Boolean) : [];
const start = added.length ? Number(added.at(-1)) : Infinity;

const facts = new Map(); // `${sha}:${store}` → the store's facts at that commit
const factsAt = (sha, store) => {
  const k = `${sha}:${store}`;
  if (!facts.has(k)) { let f = []; try { f = JSON.parse(quiet('show', `${sha}:${store}`) ?? '{}').facts ?? []; } catch { /* unreadable: no facts */ } facts.set(k, f); }
  return facts.get(k);
};
const list = [];
for (const sha of shas) {
  const [at, subject] = git('show', '-s', '--format=%at%x00%s', sha).trim().split('\0');
  if (Number(at) < start) continue;
  const changes = git('diff-tree', '--no-commit-id', '--name-status', '-r', '--root', sha).split('\n').filter(Boolean)
    .map((l) => l.split('\t')).map(([st, ...p]) => ({ st: st[0], rel: p.at(-1) }));
  const kinds = new Set();
  for (const { st, rel } of changes) if (candidate(rel)) for (const k of facing(rel, st === 'D' ? '' : (quiet('show', `${sha}:${rel}`) ?? ''))) kinds.add(k);
  const why = [];
  for (const k of kinds) {
    const { trailer, store } = KINDS[k];
    const values = git('show', '-s', `--format=%(trailers:key=${trailer},valueonly,separator=%x02)`, sha).trim().split('\x02').map((v) => v.trim()).filter((v, i, a) => v || a.length > 1);
    if (!values.length) { why.push(`touches a file resting on ${k === 'figma' ? 'Figma' : 'the browser'} with no ${trailer}: trailer`); continue; }
    const ids = new Set(factsAt(sha, store).map((f) => f.id));
    for (const v of values) {
      const named = trailerIds(v);
      if (named === null) continue;
      if (!named.length) { why.push(`"${trailer}: ${v}" names no fact (a none says why: "none — <why>")`); continue; }
      const missing = named.filter((id) => !ids.has(id));
      if (missing.length) why.push(`${trailer}: ${missing.join(', ')} ${missing.length > 1 ? 'are' : 'is'} no fact in ${store}`);
    }
  }
  for (const { st, rel } of changes) {
    if (st !== 'A' || !PROBE.test(rel)) continue;
    // its fact: one naming it (its "probe" field) in a store at this commit and not in the parent's, so added here
    const owner = Object.values(KINDS).find(({ store }) => factsAt(sha, store).some((f) => f.probe === rel));
    const before = owner && quiet('rev-parse', '-q', '--verify', `${sha}^`) ? factsAt(`${sha}^`, owner.store).some((f) => f.probe === rel) : false;
    if (!owner) why.push(`adds the probe ${rel} with no fact naming it (its "probe" field) in a facts store`);
    else if (before) why.push(`adds the probe ${rel}, whose fact was already in ${owner.store}: the commit adding a probe adds its fact`);
  }
  if (why.length) list.push(`${sha.slice(0, 10)} ${subject.slice(0, 60)} — ${why.join('; ')}`);
}
if (list.length && tip && predates(repo, MARK, tip)) {
  console.error(`warning: this branch began before the toolkit's facts scan landed, so these commits are let through; from now on a commit touching a file resting on Figma or the browser names the facts it relied on or added ("Figma-facts: <id>", "Browser-facts: <id>", or "none — <why>"), and one without is refused once this branch has landed:\n${list.map((l) => `  ${l}`).join('\n')}`);
} else for (const l of list) console.log(l);
