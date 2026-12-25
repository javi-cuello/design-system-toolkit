#!/usr/bin/env node
// What a land had no time to judge (owed.mjs, report 7c078734), end to end on the bench test-land.mjs uses, with a check
// that says of each library what the branch's own `words` file has it say: kept once a land has pushed, handed on by the
// next that is out of time too, cleared by the one that judged it from there, and never moved by a red land.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { landBench } from './land-bench.mjs';
import { ok, passed } from '../component-contract/fixtures/cases.mjs';

const req = createRequire(import.meta.url), { aliasOf } = req('./privacy.cjs'), { CONTEXT } = req('../snapshot/projects.cjs');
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
  [ "$how" = slow ] && s=true || s=false
  printf '{"check":"the drawing","library":"%s","base":"%s","slow":%s}\\n' "$lib" "\${base:-$B}" "$s" >> "$TOOLKIT_OWED_FILE"
done < words; fi
if git grep -q BAD -- ':!bin'; then echo "== 1 FAILED (the drawing)"; echo "  - the drawing"; exit 1; fi
echo green
`);
  git(main, 'commit', '-qam', 'a check that says what it judged'); git(main, 'push', '-q', 'origin', 'main');
  const owedFile = path.join(git(main, 'rev-parse', '--path-format=absolute', '--git-common-dir'), 'land-queue', '.owed.json');
  const owed = () => { try { return JSON.parse(fs.readFileSync(owedFile, 'utf8')).map((o) => `${o.check}: ${o.library} from ${o.base}`).sort(); } catch { return []; } };
  const tip = () => git(main, 'rev-parse', 'origin/main');
  const branch = (name, words, more = {}) => { const d = wt(name); for (const [f, t] of Object.entries({ words, ...more })) fs.writeFileSync(path.join(d, f), t); git(d, 'add', '.'); git(d, 'commit', '-qm', name); return d; };

  const b0 = tip();
  let r = await quiet(() => land(branch('one', 'p slow\nq judged\n')));
  ok('a library a land had no time to judge is owed from the commit it was to be judged from', r.code === 0 && owed().join() === `the drawing: p from ${b0}`, `${r.out}\n${owed().join('\n')}`);
  ok('…and the land says so', new RegExp(`p: not judged by the drawing \\(out of time, or a fault of the machine's\\): owed from ${b0.slice(0, 9)}`).test(r.out), r.out);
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
  // judged from both bases, as judgeOwed does: a word from each, in either order
  const b4 = tip();
  r = await quiet(() => land(branch('both', `q slow ${b3}\nq judged\n`)));
  ok('out of time from the commit it is owed from, judged from its own: owed still, from there', r.code === 0 && owed().join() === `the drawing: q from ${b3}`, `${r.out}\n${owed().join('\n')}`);
  r = await quiet(() => land(branch('later', `q judged ${b3}\nq slow ${b4}\n`)));
  ok('…judged from there, out of time from its own: owed still', r.code === 0 && owed().length === 1, `${r.out}\n${owed().join('\n')}`);
  r = await quiet(() => land(branch('cleared', `q judged ${b3}\nq judged\n`)));
  ok('…and judged from both, owed no longer', r.code === 0 && owed().length === 0, `${r.out}\n${owed().join('\n')}`);
  // the libraries here are read where they live, by the land: one archived, renamed or removed is owed by no one
  const root = path.join(tmp, 'libraries'), was = process.env.TOOLKIT_PROJECTS_ROOT, both = [{ check: 'the drawing', library: aliasOf('lib'), base: b4 }, { check: 'the drawing', library: 'p', base: b4 }];
  process.env.TOOLKIT_PROJECTS_ROOT = root; fs.mkdirSync(root);
  try {
    fs.writeFileSync(owedFile, JSON.stringify(both));
    r = await quiet(() => land(branch('away', '', { 'away.txt': 'away\n' })));
    ok('a root that holds no library, its disk away, tells nothing of what is gone: all still owed', r.code === 0 && owed().length === 2, `${r.out}\n${owed().join('\n')}`);
    const home = path.join(root, 'lib', 'figma-design-system'); fs.mkdirSync(home, { recursive: true }); fs.writeFileSync(path.join(home, CONTEXT), '# lib\n');
    r = await quiet(() => land(branch('left', '', { 'left.txt': 'left\n' })));
    ok('a library of no name here is owed no longer, and the land says so; one that is here still is', r.code === 0 && owed().join() === `the drawing: ${aliasOf('lib')} from ${b4}` && /p: owed to the drawing from .*no library of that name is here now/.test(r.out), `${r.out}\n${owed().join('\n')}`);
  } finally { if (was === undefined) delete process.env.TOOLKIT_PROJECTS_ROOT; else process.env.TOOLKIT_PROJECTS_ROOT = was; }
  passed();
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
