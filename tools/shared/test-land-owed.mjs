#!/usr/bin/env node
// What a land had no time to judge (owed.mjs, report 7c078734), end to end on the bench test-land.mjs uses, with a check
// that says of each library what the branch's own `words` file has it say: kept once a land has pushed, handed on by the
// next that is out of time too, cleared by the one that judged it from there, and never moved by a red land.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { landBench } from './land-bench.mjs';
import { ok, passed } from '../component-contract/fixtures/cases.mjs';

const LAND = path.join(path.dirname(fileURLToPath(import.meta.url)), 'land.mjs');
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-land-owed-')));
process.env.TOOLKIT_LOCK_DIR = path.join(tmp, 'lock');
const { land, main, git, wt, quiet, remoteHas } = await landBench(tmp);
const { run: check } = await import('./check-cache.mjs');
try {
  // the check: `words` holds a line per library, "<library> slow|judged [<base>]", from this change's base where none is
  // named; a tree holding BAD is red after it said them
  fs.writeFileSync(path.join(main, 'bin', 'check'), `#!/bin/sh
cd "$(dirname "$0")/.."
case " $* " in *" --quick "*|*" --list "*|*" --step "*) exit 0;; esac
B=$(git merge-base HEAD origin/main)
if [ -f words ] && [ -n "$TOOLKIT_OWED_FILE" ]; then while read -r lib how base; do
  [ "$how" = slow ] && s=true || s=false; [ "$how" = paused ] && z=true || z=false
  printf '{"check":"the drawing","library":"%s","base":"%s","slow":%s,"paused":%s}\\n' "$lib" "\${base:-$B}" "$s" "$z" >> "$TOOLKIT_OWED_FILE"
done < words; fi
if git grep -q BAD -- ':!bin'; then echo "== 1 FAILED (the drawing)"; echo "  - the drawing"; exit 1; fi
echo green
`);
  git(main, 'commit', '-qam', 'a check that says what it judged'); git(main, 'push', '-q', 'origin', 'main');
  const owedFile = path.join(git(main, 'rev-parse', '--path-format=absolute', '--git-common-dir'), 'land-queue', '.owed.json');
  const owed = () => { try { return JSON.parse(fs.readFileSync(owedFile, 'utf8')).map((o) => `${o.check}: ${o.library} from ${o.base}`).sort(); } catch { return []; } };
  const tip = () => git(main, 'rev-parse', 'origin/main');
  const tagged = () => git(main, 'ls-remote', '--tags', 'origin', 'refs/tags/green/*').split('\n').some((l) => l.startsWith(tip()));
  const branch = (name, words, more = {}) => { const d = wt(name); for (const [f, t] of Object.entries({ words, ...more })) fs.writeFileSync(path.join(d, f), t); git(d, 'add', '.'); git(d, 'commit', '-qm', name); return d; };

  const b0 = tip();
  let r = await quiet(() => land(branch('one', 'p slow\nq judged\n')));
  ok('a library a land had no time to judge is owed from the commit it was to be judged from', r.code === 0 && owed().join() === `the drawing: p from ${b0}`, `${r.out}\n${owed().join('\n')}`);
  ok('…and the land says so', new RegExp(`p: not judged by the drawing \\(out of time, or a fault of the machine's\\): owed from ${b0.slice(0, 9)}`).test(r.out), r.out);
  ok('…and its tip carries no green tag, so no project pins what was not judged', !tagged() && /carries no green\/ tag, so no project can pin it: not judged there: p \(the drawing\)/.test(r.out), r.out);
  const q = spawnSync(process.execPath, [LAND, '--queue'], { cwd: main, encoding: 'utf8' });
  ok('…as does the queue asked after it', q.stdout.includes(`p owed to the drawing from ${b0.slice(0, 9)}`), q.stdout + q.stderr);

  r = await quiet(() => land(branch('red', `p judged ${b0}\nr slow\n`, { 'bad.txt': 'BAD\n' })));
  ok('a red land clears nothing and owes nothing: nothing landed', r.code === 1 && owed().join() === `the drawing: p from ${b0}`, `${r.out}\n${owed().join('\n')}`);

  const b1 = tip();
  r = await quiet(() => land(branch('two', `p slow ${b0}\nq slow\n`)));
  ok('a second land out of time lands, the first commit still the one it is owed from', r.code === 0 && owed().join() === `the drawing: p from ${b0},the drawing: q from ${b1}`, `${r.out}\n${owed().join('\n')}`);
  r = await quiet(() => land(branch('late', 'p judged\n')));
  ok('a judging from a later commit than the one owed clears nothing', r.code === 0 && owed().length === 2, `${r.out}\n${owed().join('\n')}`);
  r = await quiet(() => land(branch('none', '')));
  ok('…nor does a land whose check says nothing of it', r.code === 0 && owed().length === 2, `${r.out}\n${owed().join('\n')}`);
  ok('…and a tip is not tagged while an earlier land\'s library is owed', !tagged(), r.out);

  // two branches landed as one batch: the second waits on the commit the first carries, its own run given up
  const rider = branch('rider', '', { 'b.new': 'b\n' });
  await quiet(() => land(rider, undefined, { after: 'carrier' }));
  r = await quiet(() => land(branch('carrier', `p judged ${b0}\n`)));
  ok('the land that judges it from there clears it, and that alone', r.code === 0 && remoteHas('b.new') === 'b' && owed().join() === `the drawing: q from ${b1}`, `${r.out}\n${owed().join('\n')}`);

  // a tree checked green before its land, by hand, out of time: the land replays that green and what it owed with it
  const b2 = tip(), H = branch('hand', 's slow\n');
  await quiet(() => check(H, ['--no-fix']));
  r = await quiet(() => land(H));
  ok('a green a land replays owes what its own run had no time for', r.code === 0 && owed().includes(`the drawing: s from ${b2}`), `${r.out}\n${owed().join('\n')}`);

  const gone = 'd'.repeat(40);
  fs.writeFileSync(owedFile, JSON.stringify([{ check: 'the drawing', library: 'p', base: gone }, { check: 'the drawing', library: 'q', base: gone }]));
  const b3 = tip();
  r = await quiet(() => land(branch('gone', 'p judged\nq slow\n')));
  ok('an owed commit main no longer holds is said, and the one this land was judged from takes its place', r.code === 0 && owed().join() === `the drawing: q from ${b3}` && /p: owed to the drawing from d{9}, a commit main does not hold: judged from/.test(r.out), `${r.out}\n${owed().join('\n')}`);
  ok('…and its tip carries no green tag', !tagged() && /not judged there: q \(the drawing\), p \(the drawing\)/.test(r.out), r.out);
  // judged from both bases, as judgeOwed does: a word from each, in either order
  const b4 = tip();
  r = await quiet(() => land(branch('both', `q slow ${b3}\nq judged\n`)));
  ok('out of time from the commit it is owed from, judged from its own: owed still, from there', r.code === 0 && owed().join() === `the drawing: q from ${b3}`, `${r.out}\n${owed().join('\n')}`);
  r = await quiet(() => land(branch('later', `q judged ${b3}\nq slow ${b4}\n`)));
  ok('…judged from there, out of time from its own: owed still', r.code === 0 && owed().length === 1, `${r.out}\n${owed().join('\n')}`);
  r = await quiet(() => land(branch('cleared', `q judged ${b3}\nq judged\n`)));
  ok('…and judged from both, owed no longer', r.code === 0 && owed().length === 0, `${r.out}\n${owed().join('\n')}`);
  ok('…and the tip of the land that judged the last one is tagged', tagged(), r.out);
  // (the person, 2026-12-30: a library whose reading they paused is no part of what a project pins)
  const b6 = tip(), rec = (...ls) => fs.writeFileSync(owedFile, JSON.stringify(ls.map((library) => ({ check: 'the drawing', library, base: b6, lands: 2 }))));
  rec('q');
  r = await quiet(() => land(branch('paused', 'q paused\n')));
  ok('a paused library stays owed as it was and holds no tag back', r.code === 0 && tagged() && owed().join() === `the drawing: q from ${b6}` && !/q: /.test(r.out), r.out);
  rec('p', 'q');
  r = await quiet(() => land(branch('beside', 'q paused\n', { 'c.new': 'c\n' })));
  ok('…while one owed beside it, not paused, still does', r.code === 0 && !tagged() && /not judged there: p \(the drawing\) /.test(r.out), r.out);
  rec('q');
  r = await quiet(() => land(branch('half', `q paused\nq slow ${b6}\n`)));
  ok('…nor one paused in one pass and out of time in another', r.code === 0 && !tagged() && /not judged there: q \(the drawing\) /.test(r.out), r.out);
  // (report 95e6d2df: a library that never fitted a land's time was owed for ever, read beside every other each time)
  const b5 = tip(), record = (o) => fs.writeFileSync(owedFile, JSON.stringify(o)), lands = () => JSON.parse(fs.readFileSync(owedFile, 'utf8')).map((o) => `${o.library} ${o.lands}`).join();
  record([{ check: 'the drawing', library: 'q', base: b5 }]);
  r = await quiet(() => land(branch('again', `q slow ${b5}\nz slow\n`)));
  ok('each land that passes an owed library by is counted, one from before the count as one', r.code === 0 && lands() === 'q 2,z 1' && !/alone/.test(r.out), `${r.out}\n${lands()}`);
  record([{ check: 'the drawing', library: 'q', base: b5, lands: 3 }]);
  r = await quiet(() => land(branch('fourth', `q slow ${b5}\n`)));
  ok('…and past three the land says the next reads it alone', r.code === 0 && lands() === 'q 4' && /q: not judged by .*; 4 lands have passed it by, so the next reads it alone first/.test(r.out), r.out);
  // (a record that does not read, then one that cannot be written: each lands, says it, and tags nothing)
  fs.writeFileSync(owedFile, '{');
  r = await quiet(() => land(branch('unread', 'q judged\n')));
  ok('a record of what is owed that does not read keeps the tag back', r.code === 0 && !tagged() && /not judged there: a record that cannot be read or written/.test(r.out), r.out);
  fs.rmSync(owedFile); fs.mkdirSync(owedFile);
  r = await quiet(() => land(branch('unwritten', 'q slow\n')));
  ok('…as does one that cannot be written', r.code === 0 && !tagged() && /not judged there: a record that cannot be read or written/.test(r.out), r.out);
  fs.rmSync(owedFile, { recursive: true });
  const { judgeOwed } = await import('./owed.mjs'), here = tip();
  git(main, 'checkout', '-q', '--detach', 'origin/main');
  const passes = async (owes) => { record(owes); const got = []; await judgeOwed(main, 'the drawing', here, (from, takes, older) => { got.push(`${['p', 'q', 'w', 'z'].filter(takes).join('')} ${from === here ? 'here' : 'then'}${older ? ' older' : ''}`); return 0; }, { say: () => {} }); return got.join(); };
  const owe = (library, n, base = b5) => ({ check: 'the drawing', library, base, lands: n });
  let order = await passes([owe('p', 1), owe('q', 4), owe('z', 8), owe('w', 5)]);
  ok('a library past three lands is read alone, on each fourth, the longest owed first, before what else is owed', order === 'z then older,q then older,pw then older,pqwz here', order);
  order = await passes([owe('p', 3), owe('z', 3)]);
  ok('…those within three are read together, as before', order === 'pz then older,pqwz here', order);
  order = await passes([owe('q', 4, here)]);
  ok('…and one owed from this change\'s own base is read once, alone', order === 'q here,pwz here', order);
  process.env.TOOLKIT_OWED_FILE = path.join(tmp, 'words');
  try {
    fs.writeFileSync(process.env.TOOLKIT_OWED_FILE, `${JSON.stringify({ check: 'the drawing', library: 'q', base: b5, slow: true })}\n`);
    order = await passes([owe('q', 4)]);
  } finally { delete process.env.TOOLKIT_OWED_FILE; }
  ok('…and one with no time for it even alone is not read a second time', order === 'q then older,pwz here', order);
  passed();
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
