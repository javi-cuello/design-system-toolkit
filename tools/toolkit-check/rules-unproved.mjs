#!/usr/bin/env node
// The commits that give a rule a check nobody has seen red: node rules-unproved.mjs <git rev-list arguments…>, run in the toolkit checkout.
// A rule is given one where its standard says *Checked:* of it and did not before the commit, unless a rule of the same first words stood
// checked in the standards already (it moved to another, was renumbered, or is brought back by a revert). Such a commit names
// the report the rule mends, and owes red-first.mjs a run of the check on the code before it, where it fails; red-first.mjs excuses a
// commit of prose alone, so that one names a report whose red run is on record by the range's last commit (toolkit-standard §C clause D).
// One "<sha> <subject> — <why>" line each; nothing where every one does. Exits 2, saying why on stderr, where the commits could not be
// read. Run through messages-check.sh. The review of the commit judges whether the case on record is the rule's own.
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { readMain } from '../claude-hooks/reports.mjs';
import { RECORDS, recordIn, recordOf, saysRed } from './red-first.mjs';
import { STANDARDS, rulesOf } from './rules.mjs';

const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 256 << 20, stdio: ['ignore', 'pipe', 'pipe'] });
const checked = (r) => /\*Checked:\*/.test(r.block.replace(/`[^`\n]*`/g, ''));
const firstWords = (r) => r.title.replace(/^(?:### \S+ [—·] |\d+\. |\*\*\d+ · )(?:\*\*)?/, '').split('**')[0];
const held = new Map(); // a commit → the first words of the rules its standards say are checked
const heldAt = (at) => {
  if (!held.has(at)) held.set(at, new Set(git('ls-tree', '--name-only', at, 'standards/').split('\n').map((f) => [f, path.basename(f, '.md')]).filter(([f, n]) => f.endsWith('.md') && STANDARDS[n]).flatMap(([f, n]) => rulesOf(n, git('show', `${at}:${f}`)).filter(checked).map(firstWords))));
  return held.get(at);
};
try {
  const root = git('rev-parse', '--show-toplevel').trim(); process.chdir(root);
  const shas = git('rev-list', '--no-merges', ...process.argv.slice(2)).split('\n').filter(Boolean);
  for (const sha of shas) {
    const [, parent] = git('rev-list', '--parents', '-1', sha).trim().split(' '), fresh = [];
    for (const l of git('diff-tree', '--no-commit-id', '--name-status', '--no-renames', '--diff-filter=AM', '-r', '--root', sha, '--', 'standards').split('\n').filter(Boolean)) {
      const [st, f] = l.split('\t'), name = path.basename(f, '.md');
      if (path.dirname(f) !== 'standards' || !STANDARDS[name]) continue;
      // (a rule reworded in place is the one its number held; where the number's old rule now stands at another, the number says nothing)
      const now = rulesOf(name, git('show', `${sha}:${f}`)), moved = (old) => now.some((r) => r.handle !== old.handle && firstWords(r) === firstWords(old));
      const had = new Set(st === 'A' ? [] : rulesOf(name, git('show', `${parent}:${f}`)).filter((old) => checked(old) && !moved(old)).map((old) => old.handle));
      // (looked for where it may have stood: at the parent, and on either side of each commit that wrote or took out its first words)
      const stood = (r) => !!parent && [parent, ...git('log', '--format=%H %P', `-S${firstWords(r)}`, parent, '--', 'standards').split(/\s+/).filter(Boolean)].some((at) => heldAt(at).has(firstWords(r)));
      for (const r of now) if (checked(r) && !had.has(r.handle) && !stood(r)) fresh.push(`${name} ${r.handle}`);
    }
    if (!fresh.length) continue;
    const fix = readMain(root, sha).commits.find((c) => sha.startsWith(c.sha));
    const kept = () => git('ls-tree', '--name-only', shas[0], `${RECORDS}/`).split('\n').filter((f) => fix.ids.includes(recordOf(f))).map((f) => recordIn(f, git('show', `${shas[0]}:${f}`))).filter((r) => r && saysRed(r));
    const why = !fix ? 'no Report: trailer' : fix.prose && !kept().length ? `no test, and no red run of report ${fix.ids.join(', ')} on record` : '';
    if (why) console.log(`${git('show', '-s', '--format=%h %s', sha).trim().slice(0, 71)} — gives ${fresh.join(', ')} a check with ${why}`);
  }
} catch (e) { console.error(`the commits could not be read: ${String(e.stderr || e.message).trim()}`); process.exit(2); }
