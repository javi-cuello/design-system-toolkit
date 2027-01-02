// node tools/toolkit-check/test-principles.mjs — the principles' list is whole, its numbers come from scripts, none gets worse.
import { plansDir } from '../claude-hooks/state-dir.mjs';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, existsSync, renameSync, writeFileSync, readFileSync, readdirSync, appendFileSync, chmodSync, cpSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { principles, ofScripts, wrongs, worse, lost, table, counts, listOf, holds } from './principles.mjs';
import { readItems, keyOf } from '../shared/count.mjs';
import { cleared, scratchRepo } from '../shared/scratch-repo.mjs';
import { phasesIn, uncounted } from '../shared/land-counts.mjs';
import { parted } from '../shared/part.mjs';
import { record } from '../component-contract/reads-twice.mjs';
import { readTags } from '../component-contract/coverage.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
let n = 0;
// `why` that takes a run to say is given as a function, run only where the case fails: said beforehand, each such case ran twice
const ok = (name, cond, why = '') => { n++; if (!cond) assert.fail(`${name}\n${typeof why === 'function' ? why() : why}`); console.log('ok  ' + name); };

// (a part of the suite: the counters of some of the scripts, each fault still planted beside every other, and the scratch cases)
const CODE = join(HERE, '../..'), real = listOf(CODE), { mine } = parted(), idsOf = (l) => l.flatMap((p) => p.parts).filter((x) => x.id).map((x) => x.id);
const ids = idsOf(real), own = new Set(idsOf(ofScripts(real, () => mine()))), scratch = [mine(), mine(), mine()];

const root = mkdtempSync(join(tmpdir(), 'test-principles-'));
const { put, git } = scratchRepo(root);
const COUNTER = '  - `A1` marks left: `tools/count.mjs --count`';
const NONE = '  - no check (S3): 0 word lists', TEST = '  - A mark is said. *Checked:* `tools/count.mjs` "of".';
const md = (parts = [COUNTER, TEST]) => ['### 0 · Before', '', '- **A · Derived.** From the source.', ...parts, '', 'And 1. a question', '  - not a part', '', '### 1 · One', ''].join('\n');
const list = (...a) => principles(md(...a));
// (a clean tree's numbers are left in the lock folder: the test's own, but where a case asks which folder is looked in)
let env = { TOOLKIT_LOCK_DIR: join(root, '.git/numbers') };
const run = (...flags) => { const r = spawnSync(process.execPath, [join(HERE, 'principles.mjs'), '--root', root, ...flags], { encoding: 'utf8', env: { ...process.env, ...env } }); return { status: r.status, out: r.stdout + r.stderr }; };

try {
  // a counter that counts the word MARK over the tree's data files, as the real ones read their own tree
const COUNT = `import fs from 'node:fs'; const r = process.argv[process.argv.indexOf('--root') + 1] + '/data'; console.log(JSON.stringify(fs.readdirSync(r).map((x) => ({ file: 'data/' + x, bad: fs.readFileSync(r + '/' + x, 'utf8').split('MARK').length - 1 }))));`;
  put('tools/count.mjs', COUNT);
  for (const f of ['a', 'b', 'c']) put(`data/${f}`, f === 'a' ? 'MARK' : f.repeat(200));
  put('standards/toolkit-standard.md', md());
  git('init', '-q'); git('add', '.'); git('commit', '-qm', 'base'); git('update-ref', 'refs/remotes/origin/main', 'HEAD');

  const red = (name, why) => { const r = run('--check'); ok(name, r.status === 1 && why.test(r.out), r.out); };
  const green = (name) => { const r = run('--check'); ok(name, r.status === 0, r.out); };
  const back = () => { git('checkout', '-q', '.'); git('clean', '-fdq'); };

  // (each of these three starts from the same commit with nothing changed: a part of the suite for each)
  if (scratch[0]) {
  // the list
  ok('a whole list passes', !wrongs(list(), root).length, wrongs(list(), root).join('\n'));
  ok('a part after the list is no part of it', list()[0].parts.length === 2);
  ok('a principle with no part is refused', /A: has no part/.test(wrongs(list([]), root)));
  ok('a part is counted, held by a test, and nothing else', !wrongs(list([COUNTER, TEST]), root).length, wrongs(list([COUNTER, TEST]), root).join('\n'));
  { const bad = wrongs(list([COUNTER, TEST, NONE]), root);
    ok('a part that says "no check" is red, its line named and what to write in its place', bad.length === 1 && /^A: "0 word lists" says "no check \(S3\)"[^]*Write what checks it/.test(bad[0]), bad.join('\n')); }
  ok('a part with no counter, no test and no "no check" is refused', /is none of/.test(wrongs(list(['  - marks left, about 3']), root)));
  ok('a "no check" that names no stage is refused', ['  - no check: word lists', '  - no check (later): word lists'].every((p) => /is none of/.test(wrongs(list([p]), root))));
  ok('a counter whose script does not exist is refused', /A1: its counter is gone: tools\/gone\.mjs/.test(wrongs(list([COUNTER.replace('count.mjs', 'gone.mjs')]), root)));
  ok('an id listed twice is refused', /A1: listed twice/.test(wrongs(list([COUNTER, COUNTER]), root)));

  ok('a stage past the ninth is one', list(['  - no check (S10): word lists'])[0].parts[0].none === 'S10');

  // the counters dealt over machines: each script's in one part, its own together, and a worse number red in the part that counts it
  { const parts = [0, 1, 2, 3].map((i) => { const p = parted([`--part=${i}/4`]); return ofScripts(real, () => p.mine()); }), scripts = parts.map((l) => new Set(l.flatMap((p) => p.parts).filter((x) => x.id).map((x) => x.script)));
    ok('every counter is in one part of the list, one script\'s never in two, and every other part in all', parts.flatMap(idsOf).sort().join() === [...ids].sort().join() && scripts.flatMap((s) => [...s]).length === new Set(scripts.flatMap((s) => [...s])).size && parts.every((l) => l.length === real.length && l.every((p, i) => p.parts.filter((x) => !x.id).length === real[i].parts.filter((x) => !x.id).length)));
    put('tools/other.mjs', COUNT); put('standards/toolkit-standard.md', md([COUNTER, '  - `A2` marks right: `tools/other.mjs --count`', TEST])); git('add', '.'); git('commit', '-qm', 'two counters'); git('update-ref', 'refs/remotes/origin/main', 'HEAD');
    put('data/b', 'MARK');
    const [zero, one, none] = ['0/2', '1/2', '2/3'].map((p) => run('--check', `--part=${p}`));
    ok('a part counts and compares its own counters alone', [zero, one].every((r, i) => r.status === 1 && r.out.includes(`A${i + 1}: newly bad: data/b`) && !r.out.includes(`A${2 - i}:`)), `${zero.out}\n${one.out}`);
    ok('…and one with no counter to count is red, never green', none.status === 1 && /had nothing to run/.test(none.out), none.out);
    put('standards/toolkit-standard.md', md([COUNTER, TEST])); ok('…a counter taken off the list is red in each', ['0/1', '1/2'].every((p) => /^A2: origin\/main counts it and this list does not$/m.test(run('--check', `--part=${p}`).out)));
    git('reset', '-q', '--hard', 'HEAD~1'); git('update-ref', 'refs/remotes/origin/main', 'HEAD'); }

  // the reader
  ok('each number is its script\'s, with its total and its commit', new RegExp(`A1  1 of 3 +marks left\\n +- +by a test +A mark is said\\ncounted at ${git('rev-parse', '--short', 'HEAD')}$`, 'm').test(run().out), () => run().out);
  ok('a number says how many of its items are recorded, not proven', table(list([COUNTER]), { A1: { n: 1, of: 3, items: [{ file: 'a', bad: 1 }, { file: 'b', bad: 0, recorded: 'figma, 2026-12-31' }, { file: 'c', bad: 0 }] } })[1].includes('1 of 3; 1 recorded, not proven'));
  const lines = table(list([COUNTER, TEST, NONE]), { A1: { why: 'boom' } });
  ok('a principle is a heading with no number, and each part says its own', lines[0] === 'A  Derived' && /^ {3}A1  not measured: boom +marks left$/.test(lines[1]) && /by a test +A mark is said$/.test(lines[2]) && /no check \(S3\) +0 word lists$/.test(lines[3]), lines.join('\n'));

  // the land
  ok('a tree as main left it passes', run('--check').status === 0, () => run('--check').out);
  { const ran = join(root, '.git/ran'), LOGGED = `import { appendFileSync } from 'node:fs'; appendFileSync(${JSON.stringify(ran)}, 'x');\n${COUNT}`, at = git('rev-parse', 'HEAD');
    const times = () => { writeFileSync(ran, ''); const r = run('--check'); return `${r.status} ${readFileSync(ran, 'utf8').length}`; };
    put('tools/count.mjs', LOGGED); git('commit', '-qam', 'a counter that says it ran'); git('update-ref', 'refs/remotes/origin/main', 'HEAD');
    ok('a tree the same as the commit on main is counted once', times() === '0 1', () => times());
    put('data/new', 'clean'); ok('…and twice with a file not committed', times() === '0 2', () => times());
    git('add', '.'); git('commit', '-qm', 'one ahead'); ok('…and twice a commit ahead', times() === '0 2', () => times());
    git('reset', '-q', '--hard', at); git('update-ref', 'refs/remotes/origin/main', at); }
  // every gate a phase holds to "none worse" is a part of this list, so a land refuses one made worse (phases.json's own targets say which)
  { const own = join(HERE, '../..'), phases = phasesIn(own), list = listOf(own), one = (bad) => ({ n: bad, of: 1, items: [{ file: 'f', bad }] });
    const gates = Object.values(phases).filter((p) => p.opened).flatMap((p) => p.criteria).filter((c) => / --count /.test(c.read) && c.target.worse != null);
    ok('every gate a phase holds to "none worse" is a part of the principles\' list', gates.length > 0 && !uncounted(phases, list).red.length, uncounted(phases, list).red.join('\n'));
    for (const c of gates) {
      const id = list.flatMap((p) => p.parts).find((x) => x.id && c.read.startsWith(`node ${x.script} `) && c.read.endsWith(` ${x.args.join(' ')}`))?.id;
      ok(`${c.id}: a land refuses a component made worse on it`, worse({ [id]: one(0) }, { [id]: one(1) }).join() === `${id}: newly bad: f`);
      ok(`${c.id}: taken off the list, it is red`, uncounted(phases, list.map((p) => ({ ...p, parts: p.parts.filter((x) => x.id !== id) }))).red.some((l) => l.includes(` ${c.id}: no principle counts`)));
    }
    const gate = (part, target) => ({ id: part, read: `node tools/count.mjs --root <library> --count${part}`, target }), at = git('rev-parse', 'HEAD'), PHASES = 'tools/component-contract/phases.json';
    put(PHASES, JSON.stringify({ P: { opened: '2026-01-01', criteria: [gate('', { worse: 0 }), gate(' size', { bad: 0 })] }, Q: { criteria: [gate(' later', { worse: 0 })] } })); git('add', '.'); git('commit', '-qm', 'phases');
    const kept = () => { const f = join(env.TOOLKIT_LOCK_DIR, 'principles', `tree-${git('rev-parse', 'HEAD^{tree}')}.json`); return existsSync(f) ? readFileSync(f, 'utf8') : 'none left'; }, first = run('--check');
    ok('a gate whose target is not "none worse" stops nothing, and its number is left with the rest under the tree', first.status === 0 && kept() === '{"A1":[1,3],"tools/count.mjs --count size":[1,3]}', `${first.out}${kept()}`);
    put(PHASES, JSON.stringify({ P: { opened: '2026-01-01', criteria: [gate(' new', { worse: 0 })] } }));
    const left = readdirSync(join(env.TOOLKIT_LOCK_DIR, 'principles')).length, added = run('--check');
    ok('a gate added to an open phase and to no principle is red at the land', added.status === 1 && /^P  new: no principle counts `tools\/count\.mjs --count new`/m.test(added.out), added.out);
    ok('…and a tree not committed leaves no number', readdirSync(join(env.TOOLKIT_LOCK_DIR, 'principles')).length === left);
    git('reset', '-q', '--hard', at); }
  const red = (name, why) => { const r = run('--check'); ok(name, r.status === 1 && why.test(r.out), r.out); };
  const green = (name) => { const r = run('--check'); ok(name, r.status === 0, r.out); };
  const back = () => { git('checkout', '-q', '.'); git('clean', '-fdq'); };
  // no trade: a rule nothing checks is red whatever else was fixed beside it (report 608546c2)
  const rule = (id, bad) => ({ file: 's.md', id, bad }), g1 = (was, now) => { const told = [], c = (items) => ({ G1: { n: 0, of: items.length, items } }); return { red: worse(c(was), c(now), { has: () => true, tell: (t) => told.push(t) }).join('\n'), told: told.join('\n') }; };
  const swap = g1([rule('s 1', 1), rule('s 2', 1)], [rule('s 1', 0), rule('s 2', 1), rule('s 3', 1)]);
  ok('a new rule nothing checks is red, an old one now checked in the same change or not', swap.red === 'G1: newly bad: s 3' && !swap.told, JSON.stringify(swap));
  put('data/b', 'MARK');
  red('an item newly bad is red', /A1: newly bad: data\/b/);
  put('data/a', 'clean');
  red('…and still red when an old one was fixed with it, the number the same', /A1: newly bad: data\/b/);
  back(); { const at = 'standards/toolkit-standard.md', was = readFileSync(join(root, at), 'utf8'); put(at, was.replace('**A · ', '**B · ').replace('`A1`', '`B1`')); put('data/b', 'MARK'); }
  red('…and one newly bad in the change that moves its counter to another letter', /A1: counted as B1 now[^]*B1: newly bad: data\/b/);
  back(); git('update-ref', '-d', 'refs/remotes/origin/main');
  red('a tree with nothing to compare with is red, never passed', /not compared: no origin\/main here/);
  git('update-ref', 'refs/remotes/origin/main', 'HEAD'); put('data/a', 'MARK MARK');
  red('a bad item with more faults is red', /A1: worse, 1 → 2: data\/a/);
  back(); rmSync(join(root, 'data/b')); rmSync(join(root, 'data/a'));
  green('an item gone with its file is no loss, good or bad');
  back(); renameSync(join(root, 'data/a'), join(root, 'data/z')); git('add', '-A');
  green('a renamed file is the same item');
  git('reset', '-q'); back(); put('tools/count.mjs', COUNT.replace('fs.readdirSync(r)', "fs.readdirSync(r).filter((x) => x !== 'b' || !fs.existsSync(r + '/skip'))")); put('data/skip', '');
  red('an item dropped while its file is still here is red', /A1: no longer counted, though data\/b is still here: data\/b/);
  back(); put('tools/count.mjs', COUNT.replace('- 1', '- 1 + 1'));
  green('a changed counter is run by its new code on both sides');
  back(); { const n = (...f) => JSON.parse(run('--json', ...f).out).A1.n, was = n(); put('data/worse', 'MARK');
    ok('--base counts the tree the change began from, whatever this one holds now', n('--base') === was && n() > was, () => `${n('--base')} ${was} ${n()}`);
    git('add', '.'); git('commit', '-qm', 'one more'); put('data/more', 'MARK');
    ok('--at counts the tree of the commit it names, whatever HEAD and this tree hold now', n('--at', 'HEAD~1') === was && n('--at', git('rev-parse', '--short', 'HEAD')) === was + 1 && n() === was + 2, () => `${n('--at', 'HEAD~1')} ${n('--at', 'HEAD')} ${n()}`);
    put('tools/count.mjs', COUNT.replace('- 1', '- 1 + 1'));
    ok('…by this tree\'s counters', n('--at', 'HEAD~1') === 3, () => `${n('--at', 'HEAD~1')}`);
    ok('…and a commit that is not here, or none named, is refused, never counted as another', [['--at', 'abcdef123'], ['--at']].every((f) => { const r = run('--json', ...f); return r.status === 1 && /has no commit (abcdef123|nothing)/.test(r.out); }), () => run('--json', '--at', 'abcdef123').out);
    back(); git('reset', '-q', '--hard', 'HEAD~1'); }
  back(); put('tools/count.mjs', COUNT.replace('- 1', '- 1 + 1'));
  git('remote', 'add', 'origin', 'https://example.com/acme/kit.git');
  put('tools/count.mjs', `import { execFileSync } from 'node:child_process'; const u = execFileSync('git', ['-C', process.argv[process.argv.indexOf('--root') + 1], 'remote', 'get-url', 'origin'], { encoding: 'utf8' }); console.log(JSON.stringify([{ file: 'data/a', bad: /acme/.test(u) ? 5 : 1 }]));`);
  green('main\'s tree is read under the repo\'s own address');
  put('tools/count.mjs', `${COUNT}\nconsole.error('error: an entry covers nothing');`);
  ok('what a counter says beside its number is said with it', /^A1: error: an entry covers nothing$/m.test(run('--check').out), () => run('--check').out);
  put('tools/count.mjs', `console.log('none');`);
  red('a counter that says no items is red, "not measured"', /A1: not measured/);
  put('tools/count.mjs', COUNT.replace("+ '/data';", "+ '/data'; if (!fs.existsSync(r + '/new')) throw new Error('boom');")); put('data/new', '');
  red('a counter that ran here and not on main\'s tree is red', /A1: not measured on origin\/main's tree, so not compared: .*/);
  back(); put('tools/count.mjs', "import fs from 'node:fs';\nfs.readFileSync('/no/such/reading');");
  ok('a counter that crashed says the error\'s own message, never the line of Node it broke at', /A1: not measured: Error: ENOENT: no such file or directory, open '\/no\/such\/reading'/.test(run('--check').out), () => run('--check').out);
  put('tools/count.mjs', "console.error('nothing is kept here: record it'); process.exit(1);");
  ok('…and one that says its reason and stops says that', /A1: not measured: nothing is kept here: record it$/m.test(run('--check').out), () => run('--check').out);
  const NOWHERE = "console.error('not measurable here: nothing is published'); process.exit(1);";
  put('tools/count.mjs', NOWHERE);
  green('a part nothing in either tree could measure is no worse');
  ok('…and is said, never passed in silence or as a number', /^A1: not measurable here: nothing is published$/m.test(run('--check').out) && /A1  not measured: not measurable here: nothing is published/.test(run().out), () => run('--check').out);
  put('tools/count.mjs', `import fs from 'node:fs'; if (fs.existsSync(process.argv[process.argv.indexOf('--root') + 1] + '/gone')) { ${NOWHERE} } console.log('[{"file":"data/a","bad":0}]');`); put('gone', '');
  red('…and one main\'s tree had a number for is red', /A1: not measured: not measurable here: nothing is published/);
  put('tools/count.mjs', `import fs from 'node:fs'; if (!fs.existsSync(process.argv[process.argv.indexOf('--root') + 1] + '/gone')) { ${NOWHERE} } console.log('[{"file":"data/a","bad":1}]');`);
  green('a part\'s first number, where main\'s tree could have none, has nothing to be worse than');
  ok('…and is said', /^A1: 1 of 1, its first number: /m.test(run('--check').out), () => run('--check').out);
  put('tools/count.mjs', `${COUNT}\nconsole.error('not measured: 2 of 5: no script');`);
  ok('what a counter left out of its number is on the number\'s own line', /A1  1 of \d+; not measured: 2 of 5: no script +marks left/.test(run().out), () => run().out);
  back();
  ok('…unless its part is new', !worse({ A1: { why: 'boom' } }, { A1: { n: 9, of: 9, items: [] } }, { was: [] }).length);
  back(); put('standards/toolkit-standard.md', md([TEST]));
  red('a counter taken off the list is red', /A1: origin\/main counts it and this list does not/);
  back();
  }
  if (scratch[1]) {
  // a counter changed with the tree: main's own reads this tree too, and what only the new one lets go is said and needs its reason
  // (its commits all at the last one's time: past midnight a later base is a day newer than the reason, which is then rightly refused; seen 2026-12-30)
  process.env.GIT_AUTHOR_DATE = process.env.GIT_COMMITTER_DATE = git('log', '-1', '--format=%aI');
  const LOOSE = COUNT.replace("split('MARK').length - 1", "split('MARK').length > 2 ? 1 : 0"), DAY = git('log', '-1', '--format=%as');
  put('tools/count.mjs', LOOSE);
  ok('the worse lines stand under a heading of their own, apart from those only told', /^— worse or wrong \(\d+\):$[^]*^A1: counted by a changed counter/m.test(run('--check').out), () => run('--check').out);
  red('a counter loosened until an old fault is gone is red', /^A1: counted by a changed counter: 1 → 0, data\/a the first it lets go[^]*counts less \(<date>, A1\): <why>/m);
  put('data/b', 'MARK');
  red('…and so is a new fault it no longer sees', /^A1: counted by a changed counter: 2 → 0/m);
  put('tools/count.mjs', `${LOOSE}\n// counts less (2020-01-01, A1): an old reason that stands no more`);
  red('…a reason dated before main\'s commit is none', /^A1: counted by a changed counter: 2 → 0/m);
  put('tools/count.mjs', `${LOOSE}\n// counts less (${DAY}, A1): short`);
  red('…nor is one of a word', /^A1: counted by a changed counter: 2 → 0/m);
  put('tools/count.mjs', `${LOOSE}\n// counts less (${DAY}): one mark alone is a heading, never a fault`);
  red('…nor is one that names no counter', /^A1: counted by a changed counter: 2 → 0/m);
  put('tools/count.mjs', `${LOOSE}\n// counts less (${DAY}, A2): one mark alone is a heading, never a fault`);
  red('…nor one that names another counter of the same file', /^A1: counted by a changed counter: 2 → 0/m);
  put('tools/count.mjs', `${LOOSE}\n// counts less (${DAY}, A1): one mark alone is a heading, never a fault`);
  green('…with its dated reason it passes');
  ok('…and is said', /^A1: counted by a changed counter: 2 → 0[^\n]*: one mark alone is a heading/m.test(run('--check').out), () => run('--check').out);
  back(); put('tools/count.mjs', `${COUNT}\n// the same count`);
  green('a counter changed that lets nothing go needs no reason');
  ok('…and nothing is said', !/changed counter/.test(run('--check').out), () => run('--check').out);
  back();
  { // (each named as slower() of step-times.mjs names a suite, by its file: named otherwise here, no real suite was ever run again, 2026-12-31)
    // a step over its kept time, run again and cleared, is no fault a changed counter lets go (a land was refused for one, 2026-12-25)
    const at = git('rev-parse', 'HEAD'), TIMES = `import fs from 'node:fs'; import path from 'node:path'; const root = process.argv[process.argv.indexOf('--root') + 1];
console.log(JSON.stringify([{ file: 'tools/t.mjs', bad: Number(fs.existsSync(path.join(root, 'late'))) }, ...(fs.existsSync(path.join(root, 'added')) ? [{ file: 'tools/u.mjs', bad: 1 }] : [])]));`;
    put('standards/toolkit-standard.md', md([COUNTER.replace('A1', 'H3'), TEST]).replace('**A · Derived', '**H · Derived')); put('tools/count.mjs', TIMES);
    put('tools/toolkit-check/step-times.json', JSON.stringify({ margin: 1, steps: { 's_suite tools/t.mjs': 5000 } }));
    put('bin/check', `#!/bin/sh\n[ "$1" = --list ] && printf '1\\ts_suite\\ttools/t.mjs\\n'\nexit 0\n`); chmodSync(join(root, 'bin/check'), 0o755);
    git('add', '.'); git('commit', '-qm', 'a counter of times'); git('update-ref', 'refs/remotes/origin/main', 'HEAD');
    put('late', ''); green('a step over its kept time that runs within it again is no fault');
    put('tools/count.mjs', `${TIMES}\n// the same count`);
    green('…nor is it one that a changed counter lets go');
    ok('…and it is said to have run again', /H3: s_suite tools\/t\.mjs: over its kept time, and when run again within it/.test(run('--check').out), () => run('--check').out);
    back(); git('clean', '-fdq'); put('added', ''); put('tools/toolkit-check/step-times.json', JSON.stringify({ margin: 1, steps: { 's_suite tools/t.mjs': 5000, 's_suite tools/u.mjs': 5000 } }));
    put('bin/check', `#!/bin/sh\n[ "$1" = --list ] && printf '1\\ts_suite\\ttools/t.mjs\\n1\\ts_suite\\ttools/u.mjs\\n'\nexit 0\n`);
    green('a step main does not have, over its kept time, is run again too, and is no fault within it (report a538cde1)');
    git('reset', '-q', '--hard', at); git('clean', '-fdq'); git('update-ref', 'refs/remotes/origin/main', at); }
  // …and so is one loosened through a file it imports, however far down; its reason stands in the counter's own file, for that counter alone
  { const at = git('rev-parse', 'HEAD'), MARKS = "export const marks = (t) => t.split('MARK').length - 1;", LAX = MARKS.replace("t.split('MARK').length - 1", '0'), FAR = COUNT.replace("fs.readFileSync(r + '/' + x, 'utf8').split('MARK').length - 1", "marks(fs.readFileSync(r + '/' + x, 'utf8'))").replace("import fs from 'node:fs';", "import fs from 'node:fs'; import { marks } from './near.mjs';"), WHY = `// counts less (${DAY}, A1): one mark alone is a heading, never a fault`;
    put('tools/count.mjs', FAR); put('tools/near.mjs', "export { marks } from './far.mjs';"); put('tools/far.mjs', MARKS);
    git('add', '.'); git('commit', '-qm', 'a counter that imports'); git('update-ref', 'refs/remotes/origin/main', 'HEAD');
    put('tools/far.mjs', LAX);
    red('a counter loosened through a file it imports is red', /^A1: counted by a changed counter: 1 → 0, data\/a the first it lets go/m);
    put('tools/far.mjs', `${LAX}\n${WHY}`);
    red('…a reason in the file it imports, which other counters may share, is none', /^A1: counted by a changed counter: 1 → 0/m);
    put('tools/count.mjs', `${FAR}\n${WHY}`);
    green('…and one in the counter\'s own file lets it pass');
    back(); put('tools/far.mjs', `${MARKS}\n// the same marks`);
    green('…a file it imports that changed and lets nothing go needs none');
    git('reset', '-q', '--hard', at);
    // …and so is one loosened through a list it reads beside its own code, which no import names
    const LISTED = COUNT.replace("split('MARK')", "split(MARK)").replace("import fs from 'node:fs';", "import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; const HERE = path.dirname(fileURLToPath(import.meta.url)), { MARK } = JSON.parse(fs.readFileSync(path.join(HERE, 'marks.json'), 'utf8'));");
    put('tools/count.mjs', LISTED); put('tools/marks.json', '{"MARK":"MARK"}');
    git('add', '.'); git('commit', '-qm', 'a counter that reads a list'); git('update-ref', 'refs/remotes/origin/main', 'HEAD');
    put('tools/marks.json', '{"MARK":"NEVER"}');
    red('a counter loosened through a list it reads beside its code is red', /^A1: counted by a changed counter: 1 → 0, data\/a the first it lets go/m);
    const URLED = LISTED.replace("path.join(HERE, 'marks.json')", "new URL('marks.json', import.meta.url)");
    git('reset', '-q', '--hard', 'refs/remotes/origin/main'); put('tools/count.mjs', URLED);
    git('add', '.'); git('commit', '-qm', 'the list by its address'); git('update-ref', 'refs/remotes/origin/main', 'HEAD');
    put('tools/marks.json', '{"MARK":"NEVER"}');
    red('…and one that names the list by its address is too', /^A1: counted by a changed counter: 1 → 0, data\/a the first it lets go/m);
    git('reset', '-q', '--hard', at); git('update-ref', 'refs/remotes/origin/main', at); }
  // …what this machine keeps is in one place for both: main's counter runs from a clone, whose own .git holds none of it
  { const ran = join(root, '.git/ran'), KEEPS = `import { appendFileSync } from 'node:fs'; appendFileSync(${JSON.stringify(ran)}, (process.env.TOOLKIT_LOCK_DIR || 'its own') + '\\n');\n${COUNT}`, at = git('rev-parse', 'HEAD');
    put('tools/count.mjs', KEEPS); git('commit', '-qam', 'a counter that says where it looks'); git('update-ref', 'refs/remotes/origin/main', 'HEAD');
    put('tools/count.mjs', `${KEEPS}\n// the same count`); writeFileSync(ran, ''); const own = env; env = {}; run('--check'); env = own; // (not committed: nothing is left)
    const told = readFileSync(ran, 'utf8').trim().split('\n');
    ok('main\'s own counter, run from its clone, looks for what is kept on this machine where every other does', told.length === 3 && told[0] !== 'its own' && new Set(told).size === 1, told.join(' '));
    git('reset', '-q', '--hard', at); git('update-ref', 'refs/remotes/origin/main', at); }
  // …its tool's own packages are there for main's counter too: they stand beside the tool's package file, which git does not hold
  { const at = git('rev-parse', 'HEAD'), PACKED = `import 'marks';\n${COUNT}`;
    put('.gitignore', 'node_modules\n'); put('tools/package.json', '{}'); put('tools/node_modules/marks/index.js', ''); put('tools/count.mjs', PACKED);
    git('add', '.'); git('commit', '-qm', 'a counter with a package'); git('update-ref', 'refs/remotes/origin/main', 'HEAD');
    put('tools/count.mjs', `${PACKED}\n// the same count`);
    green('main\'s counter finds the packages of its own tool');
    git('reset', '-q', '--hard', at); git('update-ref', 'refs/remotes/origin/main', at); rmSync(join(root, 'tools/node_modules'), { recursive: true }); }
  put('data/b', 'MARK'); put('tools/count.mjs', COUNT.replace("bad: fs", "bad: x === 'b' ? 0 : fs").replace("split('MARK').length - 1", "split('MARK').length - 1 + (x === 'c')"));
  red('one item let go is not hidden by another newly caught', /^A1: counted by a changed counter: 2 → 2, data\/b the first/m);
  back();
  }
  if (scratch[2]) {
  const text = { id: 'x', file: 'f', text: 'x()', bad: 0 }, one = (items) => ({ A1: { n: 0, of: items.length, items } });
  ok('an item cut from a list while its file still holds it is red, and one its file no longer holds is not', /no longer counted, though f still holds it: x/.test(worse(one([text]), one([]), { has: () => true })) && !worse(one([text]), one([]), { has: () => false }).length);
  ok('…a text is held whole, never as the end of a longer word', holds("mkdtempSync('c-')", 'c-') && holds("static- 'c-'", 'c-') && holds('a(b)', '(b)') && !holds("'static-gates.mjs'", 'c-') && !holds('', 'c-'));
  { const less = (was, now, has) => { const t = []; const bad = worse(one(was), one(now), { has: (f, x) => has && !x, tell: (l) => t.push(l) }); return `${bad.length} ${t.join('\n')}`; }, other = { ...text, id: 'y', text: 'y()' }, plain = { file: 'f', what: 'w', text: 'w()', bad: 1 };
    ok('an item gone with its text is said, though another came in its place and the number is the same', less([text], [other], true) === '0 A1: 1 no longer counted, gone from the file that held it: x (f)', less([text], [other], true));
    ok('…one with a name of its own is said when its file went too, and one its file alone names is not', less([text, plain], [], false) === '0 A1: 1 no longer counted, gone from the file that held it: x (f)' && less([plain], [], true) === '0 A1: 1 no longer counted, gone from the file that held it: f · w', less([text, plain], [], false));
    ok('…and many are one line, cut, the rest counted', less('abcdefg'.split('').map((id) => ({ ...text, id })), [], true) === '0 A1: 7 no longer counted, gone from the file that held them: a (f), b (f), c (f), d (f), e (f) and 2 more'); }
  ok('one that has an id may move to another file', !worse(one([text]), one([{ ...text, file: 'g' }])).length);
  ok('a counter with much to say is cut, the rest counted', worse(one([]), one('abcdefg'.split('').map((file) => ({ file, bad: 1 })))).join().endsWith('A1: and 2 more'));

  // a loaded machine: a few at once, and one past its limit again alone
  const many = [...'ABCDEFGHIJ'].map((_, i) => `  - \`A${i + 1}\` n: \`tools/busy.mjs --count ${i}\``);
  put('tools/busy.mjs', `import fs from 'node:fs'; import path from 'node:path'; const at = path.join(process.argv[process.argv.indexOf('--root') + 1], 'on'); fs.mkdirSync(at, { recursive: true }); const me = path.join(at, String(process.pid)); fs.writeFileSync(me, ''); await new Promise((r) => setTimeout(r, 300)); const bad = fs.readdirSync(at).length; fs.rmSync(me); console.log(JSON.stringify([{ file: 'a', bad }]));`);
  const most = Object.values(await counts(root, { list: list(many) })).map((c) => c.items[0].bad);
  ok('no more than a few counters run at once', most.length === 10 && Math.max(...most) <= 4, most.join());
  put('tools/late.mjs', `import fs from 'node:fs'; const f = process.argv[process.argv.indexOf('--root') + 1] + '/ran'; if (!fs.existsSync(f)) { fs.writeFileSync(f, ''); setTimeout(() => {}, 60000); } else console.log('[{"file":"a","bad":0}]');`);
  const LATE = list(['  - `A1` n: `tools/late.mjs --count`']), late = (await counts(root, { list: LATE, limit: 4000 })).A1;
  ok('a counter that ran past its limit is run again alone, once', late.of === 1, JSON.stringify(late));
  // (2026-12-24, twice: a land joined a branch with a main nobody had read it on, and was red for the missing reading alone)
  put('tools/kept.mjs', `import fs from 'node:fs'; const at = process.argv[process.argv.indexOf('--root') + 1], f = at + '/kept'; if (process.argv.includes('--record')) { if (fs.existsSync(at + '/broken')) { console.error('no browser'); process.exit(1); } fs.writeFileSync(f, ''); } else if (!fs.existsSync(f)) { console.error('not recorded here: no reading: node tools/kept.mjs --record [--root <that tree>]'); process.exit(1); } else console.log('[{"file":"a","bad":0}]');`);
  const UNREAD = list(['  - `A1` n: `tools/kept.mjs --count`']), kept = async (record) => (await counts(root, { list: UNREAD, record: record ? [] : null })).A1;
  ok('a reading nobody kept is not measured where none is asked for', /^not recorded here/.test((await kept(false)).why));
  ok('a reading not kept names the one command that makes each one owed, never the counter\'s own (report 3f29de4e)', /^not recorded here: no reading: node tools\/toolkit-check\/principles\.mjs --record makes every one missing/.test((await kept(false)).why));
  put('broken', ''); ok('…its making, failed, is not measured either, and says why', /making it failed: no browser/.test((await kept(true)).why)); rmSync(join(root, 'broken'));
  ok('…and with --record it is made, then counted', (await kept(true)).of === 1);
  // (a stage's exit counts with no land above it: ended while a reading is made, it leaves none running)
  { const kid = join(root, 'kid'), KEPT = readFileSync(join(root, 'tools/kept.mjs'), 'utf8'); rmSync(join(root, 'kept'));
    put('tools/kept.mjs', KEPT.replace("fs.writeFileSync(f, '');", `{ fs.writeFileSync(${JSON.stringify(kid)}, String(process.pid)); setInterval(() => {}, 1000); }`));
    const by = spawn(process.execPath, ['-e', `import(${JSON.stringify(join(HERE, 'principles.mjs'))}).then((m) => m.counts(${JSON.stringify(root)}, { list: ${JSON.stringify(UNREAD)}, record: [] }))`], { stdio: 'ignore' }), ended = new Promise((r) => by.on('exit', (code, sig) => r(sig)));
    for (const t0 = Date.now(); !(existsSync(kid) && readFileSync(kid, 'utf8')) && Date.now() - t0 < 60000;) await new Promise((r) => setTimeout(r, 50));
    const pid = readFileSync(kid, 'utf8'); by.kill('SIGTERM'); const sig = await ended;
    // (it never ends by itself)
    const left = !(await cleared(pid));
    if (left) process.kill(Number(pid), 'SIGKILL');
    ok('a count ended while a reading is made ends the reading with it', sig === 'SIGTERM' && !left, `${sig} ${pid}`); rmSync(kid); put('tools/kept.mjs', KEPT); }
  // the flag a land gives: this tree's reading and its base's, each made where it is not kept, and nothing else counted
  { const at = git('rev-parse', 'HEAD'), made = join(root, '.git/made'), KEPT = readFileSync(join(root, 'tools/kept.mjs'), 'utf8');
    put('tools/kept.mjs', KEPT.replace("fs.writeFileSync(f, '');", `{ fs.writeFileSync(f, ''); fs.appendFileSync(${JSON.stringify(made)}, at + '\\n'); }`)); put('standards/toolkit-standard.md', md([COUNTER, '  - `A2` n: `tools/kept.mjs --count`']));
    git('add', 'tools', 'standards'); git('commit', '-qm', 'a counter with a reading to keep'); git('update-ref', 'refs/remotes/origin/main', 'HEAD'); put('data/z', 'clean'); rmSync(join(root, 'kept'), { force: true });
    const r = run('--record'), roots = readFileSync(made, 'utf8').trim().split('\n');
    ok('--record makes the reading of this tree and of the one it began from', r.status === 0 && r.out.trim() === 'A2: read, here and at its base' && roots.length === 2 && roots.includes(root) && new Set(roots).size === 2, `${r.out}\n${roots}`);
    rmSync(join(root, 'kept')); put('broken', ''); const no = run('--record');
    ok('…and is red where one could not be made, naming which', no.status === 1 && /^A2: making it failed: no browser$/.test(no.out.trim()), no.out);
    rmSync(join(root, 'broken')); git('update-ref', '-d', 'refs/remotes/origin/main'); const alone = run('--record'); git('update-ref', 'refs/remotes/origin/main', 'HEAD');
    ok('…and where there is no base to read', alone.status === 1 && /its base was not read: no origin\/main here/.test(alone.out), alone.out); rmSync(join(root, 'kept'));
    const asked = readFileSync(made, 'utf8'); run('--check'); ok('…and --check makes none', readFileSync(made, 'utf8') === asked && !existsSync(join(root, 'kept')));
    git('reset', '-q', '--hard', at); git('update-ref', 'refs/remotes/origin/main', at); rmSync(join(root, 'broken'), { force: true }); put('tools/kept.mjs', KEPT); }
  put('tools/late.mjs', 'setTimeout(() => {}, 60000);');
  ok('…and one past it again is not measured, and says so', /ran past 1 s/.test((await counts(root, { list: LATE, limit: 200 })).A1.why));
  back();

  // the base's items, kept: counted again when the counter, a file it names or the commit changes, and by nothing else
  process.env.TOOLKIT_LOCK_DIR = join(root, '.git/lock');
  const KEPT = 'tools/toolkit-check/same-body.mjs', of = list([COUNTER.replace('tools/count.mjs', KEPT)]), asks = join(root, '.git/asks');
  const counted = async (sha) => { writeFileSync(asks, ''); const a = (await counts(root, { list: of, sha })).A1; return `${a.n}/${a.of}${readFileSync(asks, 'utf8')}`; };
  const code = (more = '') => put(KEPT, `import fs from 'node:fs'; import './part.mjs'; fs.appendFileSync(${JSON.stringify(asks)}, ' ran'); fs.readFileSync(new URL('./words.json', import.meta.url)); console.log('[{"file":"a","bad":1}]');${more}`);
  code(); put('tools/toolkit-check/part.mjs', ''); put('tools/toolkit-check/words.json', '1');
  ok('the base\'s items are counted once for a commit', await counted('c1') === '1/1 ran' && await counted('c1') === '1/1');
  put('data/other', 'x'); ok('…a file the counter does not name changes nothing', await counted('c1') === '1/1');
  put('tools/toolkit-check/words.json', '2'); ok('…a data file it reads does', await counted('c1') === '1/1 ran');
  put('tools/toolkit-check/part.mjs', '//'); ok('…a script it runs does', await counted('c1') === '1/1 ran');
  code('//'); ok('…its own code does', await counted('c1') === '1/1 ran' && await counted('c1') === '1/1');
  ok('…another commit does', await counted('c2') === '1/1 ran');
  ok('…and a tree with no commit named is never answered from a kept one', await counted(null) === '1/1 ran');
  put(KEPT, "console.log('none')"); ok('…nor is a count that failed kept, and only a few answers stay', !!(await counts(root, { list: of, sha: 'c1' })).A1.why && !!(await counts(root, { list: of, sha: 'c1' })).A1.why && readdirSync(join(root, '.git/lock/principles')).length === 3);
  delete process.env.TOOLKIT_LOCK_DIR; back();

  // a base that cannot be taken out leaves nothing behind
  { const bin = join(root, '.git/fake'), tmp = join(root, '.git/tmp'), real = execFileSync('sh', ['-c', 'command -v git'], { encoding: 'utf8' }).trim(); mkdirSync(bin); mkdirSync(tmp);
    writeFileSync(join(bin, 'git'), `#!/bin/sh\ncase " $* " in *" checkout "*) echo no room >&2; exit 1;; esac\nexec ${real} "$@"\n`, { mode: 0o755 });
    const r = spawnSync(process.execPath, [join(HERE, 'principles.mjs'), '--root', root, '--check'], { encoding: 'utf8', env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, TMPDIR: tmp } });
    ok('a base that cannot be taken out is red and leaves no folder', r.status !== 0 && /no room/.test(r.stderr) && !readdirSync(tmp).some((f) => f.startsWith('principles-')), `${r.stderr}\n${readdirSync(tmp)}`); }

  // the base stands in a folder of its own: the folder beside a toolkit is where its projects are looked for, and the machine's temp folder holds all that every run left (report b41763a5)
  { const tmp = join(root, '.git/beside'), seen = join(root, '.git/beside.txt'), env = { ...process.env, TMPDIR: tmp }; mkdirSync(join(tmp, 'left-by-another'), { recursive: true });
    put('tools/count.mjs', COUNT.replace("+ '/data';", `+ '/data'; if (r.includes('/beside/')) { const fs = await import('node:fs'); fs.writeFileSync('${seen}', fs.readdirSync(r + '/../..').join()); }`));
    const r = spawnSync(process.execPath, [join(HERE, 'principles.mjs'), '--root', root, '--check'], { encoding: 'utf8', env }), beside = existsSync(seen) ? readFileSync(seen, 'utf8') : 'not read'; back();
    ok('the base is read with nothing beside it, whatever the temp folder holds', beside === 'toolkit' && readdirSync(tmp).join() === 'left-by-another', `${beside}\n${readdirSync(tmp)}\n${r.stdout}${r.stderr}`); }

  // …and what a check killed while its counters run leaves, the next one clears, never a folder whose run is alive
  { const tmp = join(root, '.git/killed'), env = { ...process.env, TMPDIR: tmp }, args = [join(HERE, 'principles.mjs'), '--root', root, '--check'], held = () => readdirSync(tmp).filter((f) => f.startsWith('principles-')), live = `principles-${process.pid}abcdef`; mkdirSync(join(tmp, live), { recursive: true });
    put('tools/count.mjs', COUNT.replace("+ '/data';", "+ '/data'; if (r.includes('/killed/')) await new Promise((d) => setTimeout(d, 5000));"));
    const p = spawn(process.execPath, args, { stdio: 'ignore', env }), ended = new Promise((d) => p.on('exit', d));
    for (let i = 0; i < 300 && held().length < 2; i++) await new Promise((d) => setTimeout(d, 50));
    p.kill('SIGKILL'); await ended; back();
    const left = held(), next = spawnSync(process.execPath, args, { encoding: 'utf8', env });
    ok('a folder a killed check left is cleared by the next one, and one of a live run is kept', left.length === 2 && next.status === 0 && held().join() === live, `${left} then ${held()}\n${next.stdout}${next.stderr}`); }

  // the parts: each of the base's is matched to one of this list's
  const was = list([COUNTER, TEST, NONE]), gone = (...parts) => lost(was, list(parts)).join('\n');
  ok('the same parts lose nothing, and one added loses nothing', !gone(COUNTER, TEST, NONE) && !gone(COUNTER, TEST, NONE, '  - no check (S4): another'));
  ok('a part held by a test and taken off is red', /A: "A mark is said" is held by a test on origin\/main and is not on this list/.test(gone(COUNTER, NONE)));
  ok('…and one that lost its check is red', /A: "A mark is said" lost its check/.test(gone(COUNTER, NONE, '  - no check (S3): A mark is said')));
  ok('…and one reworded over the same case, or now counted, is not', !gone(COUNTER, NONE, TEST.replace('A mark is said', 'Every mark is said')) && !gone(COUNTER, NONE, '  - `A2` A mark is said: `tools/count.mjs --count`'));
  ok('a counter pointed at another script, or other flags, is red', [COUNTER.replace('tools/count.mjs', 'tools/other.mjs'), COUNTER.replace('--count`', '--count less`')].every((c) => /A1: counted by `tools\/count\.mjs --count` on origin\/main, by/.test(gone(c, TEST, NONE))));
  ok('…and one whose script was renamed is not', !lost(was, list([COUNTER.replace('count.mjs', 'tally.mjs'), TEST.replace('count.mjs', 'tally.mjs'), NONE]), (f) => f.replace('count.mjs', 'tally.mjs')).length);
  ok('a part with no check may gain one, or be reworded, and may not vanish', !gone(COUNTER, TEST, '  - 0 lists of words. *Checked:* `tools/count.mjs` "words".') && !gone(COUNTER, TEST, '  - no check (S4): 0 lists') && /"0 word lists" \(no check\) is gone/.test(gone(COUNTER, TEST)));
  const told = (...parts) => { const t = []; lost(was, list(parts), (f) => f, (x) => t.push(x)); return t.join('\n'); };
  ok('a part kept in other words, by another case, or with no check and another in its place is said, both texts beside each other', /^A1: reworded, .*"marks left" → "some marks left"$/.test(told(COUNTER.replace('marks left', 'some marks left'), TEST, NONE)) && /^A: "A mark is said" is held by another case, .* → "easier"$/.test(told(COUNTER, TEST.replace(/"[^"]+"/, '"easier"'), NONE)) && /^A: with no check, .*"0 word lists" → "few lists"$/.test(told(COUNTER, TEST, '  - no check (S3): few lists')), told(COUNTER.replace('marks left', 'some marks left'), TEST.replace(/"[^"]+"/, '"easier"'), '  - no check (S3): few lists'));
  ok('…and one with no check, put off to another stage', told(COUNTER, TEST, NONE.replace('S3', 'S9')) === 'A: "0 word lists" has no check until S9, was S3', told(COUNTER, TEST, NONE.replace('S3', 'S9')));
  ok('…and the same parts say nothing', !told(COUNTER, TEST, NONE));
  ok('a whole principle taken off is red', /A: "Derived" is gone, and 3 of its 3 part\(s\) with it/.test(lost(was, principles(md([]).replace('**A · ', '**B · ')))));
  const { renumbered } = await import('./principles.mjs');
  const re = (parts) => principles(md(parts.map((x) => x.replace('`A1`', '`B1`'))).replace('**A · ', '**B · ')), apart = (l) => { const t = []; return { red: lost(renumbered(was, l, (f) => f, (x) => t.push(x)), l, (f) => f, (x) => t.push(x)).join('\n'), told: t.join('\n') }; };
  const whole = apart(re([COUNTER, TEST, NONE])), part = apart(re([COUNTER, NONE]));
  ok('…one whose parts all stand under another letter is said, its counter known by its script and flags', !whole.red && /A1: counted as B1 now/.test(whole.told) && /A: "Derived" is gone, each of its parts under another principle/.test(whole.told), JSON.stringify(whole));
  ok('…and one that leaves a part behind is red', /A: "Derived" is gone, and 1 of its 3 part\(s\) with it/.test(part.red), JSON.stringify(part));

  // the shape
  const said = (x) => readItems(typeof x === 'string' ? x : JSON.stringify(x));
  ok('items are the last line, whole', said('a\n[{"file":"a","bad":0}]\n').length === 1 && ['2 of 3', '', '[{"file":"a","bad":0}]\nend'].every((t) => said(t) === null));
  ok('an item with no file, no count or an absolute path is refused, and so is one twice', [[{ bad: 0 }], [{ file: 'a' }], [{ file: '/a', bad: 0 }], [{ file: 'a', bad: -1 }], [{ file: 'a', bad: 0 }, { file: 'a', bad: 1 }]].every((x) => said(x) === null));
  ok('what names an item is its id, else its file and what of it', keyOf({ file: 'a', id: 'x' }) === 'x' && keyOf({ file: 'a', what: 'b' }) === 'a · b');

  }

  // every counter of the real list, on a clone of this repo: one fault planted for each is counted, so none is a number that never moves
  const repo = join(root, 'repo'), at = (f) => join(repo, f);
  execFileSync('git', ['clone', '-q', '--shared', CODE, repo]);
  execFileSync('git', ['-C', repo, 'remote', 'set-url', 'origin', 'https://example.com/acme/kit.git']);
  const json = (f, change) => { const d = JSON.parse(readFileSync(at(f), 'utf8')); change(d); writeFileSync(at(f), JSON.stringify(d, null, 2)); };
  const COVERAGE = 'tools/component-contract/coverage.json', TRANSLATORS = 'tools/toolkit-check/translators.json', untruths = ['invents', 'guesses', 'assists'];
  const replaceOnce = (f, a, b) => { const s = readFileSync(at(f), 'utf8'); if (s.split(a).length !== 2) throw new Error(`${f}: ${a}`); writeFileSync(at(f), s.replace(a, b)); };
  // (the report store is private and one per machine: this one is the test's)
  const report = (id) => `${JSON.stringify({ at: 1, kind: 'open', v: 2, id, tool: 'tools/shared', where: 'tools/shared/count.mjs', repro: 'r', expected: 'e', actual: 'a', project: 'toolkit', head: '' })}\n`;
  process.env.TOOLKIT_STATE_DIR = join(root, 'state'); mkdirSync(process.env.TOOLKIT_STATE_DIR);
  const STORE = join(process.env.TOOLKIT_STATE_DIR, 'reports.jsonl'); writeFileSync(STORE, report('00000001'));
  const SAMPLE = 'tools/contract-editor/sample', PASS = 'skills/figma-context-capture/scripts/pass-c-scales.mjs';
  const sample = (f, change) => json(`${SAMPLE}/${f}`, change), contract = (f, change) => sample(`components/${f}/contract.json`, change);
  const another = (name) => { const to = name.toLowerCase().replace(' ', '-'); if (existsSync(at(`${SAMPLE}/components/${to}`))) return;
    cpSync(at(`${SAMPLE}/components/tag`), at(`${SAMPLE}/components/${to}`), { recursive: true }); contract(to, (d) => { d.component = name; d.figma = { name, key: '0'.repeat(40), id: '1:999' }; }); };
  const PLANTS = {
    A1: () => json(TRANSLATORS, (d) => { const t = d.translators.find((x) => !untruths.some((u) => x.owed?.[u])); t.owed = { ...t.owed, invents: 'planted' }; }),
    A2: () => json(TRANSLATORS, (d) => { const t = d.translators.find((x) => x.gapTests?.[x.sources[0]]); t.owed = { ...t.owed, [t.sources[0]]: 'planted' }; delete t.gapTests[t.sources[0]]; }),
    A3: () => json('tools/component-contract/figma-facts.json', (d) => { d.facts.find((f) => f.status === 'checked').status = 'believed'; }),
    A4: () => json('tools/component-contract/capabilities.json', (d) => { const id = before.A4.items.find((i) => !i.bad && i.what.endsWith(' css')).what.split(' ')[0], c = d.find((x) => x.id === id); delete c.cssSource; c.source = 'https://developers.figma.com/'; }),
    A5: () => writeFileSync(at('tools/planted-list.mjs'), "const PLANTED = [['border-radius', 1], ['min-width', 2], ['text-align', 3]];\nconsole.log(PLANTED);\n"),
    A6: () => replaceOnce('tools/component-contract/contract-rows.mjs', 'export function propsOf(contract, spec, gaps = []) {\n', "export function propsOf(contract, spec, gaps = []) {\n  if (contract.component === 'Tag' && contract.figma && !contract.figma.id) return [{ id: 'planted' }];\n"),
    A7: () => json('tools/component-contract/capabilities.json', (d) => { const c = d.find((x) => !x.figma.some((f) => f.field === 'scaleMode')); Object.assign(c, { css: 'planted', relation: 'same' }); }),
    A8: () => appendFileSync(at('knowledge/code/accessibility.md'), '\n- [required] Planted, as [the page on markup](html-semantics.md) says.\n'),
    B1: () => appendFileSync(at(PASS), '\nconsole.log(Date.now());\n'),
    B2: () => appendFileSync(at(PASS), '\nconsole.log(new Date(0).getHours());\n'),
    B3: () => appendFileSync(at(PASS), "\nimport { readdirSync as listed } from 'node:fs'; console.log(listed(new URL('.', import.meta.url)).join());\n"),
    B4: () => another('Tag two'),
    C1: () => { const job = JSON.parse(readFileSync(at('tools/toolkit-check/owned.json'), 'utf8')).owned.find((o) => o.names?.length); writeFileSync(at('tools/planted.mjs'), `function ${job.names[0]}() {}\n`); },
    C2: () => { for (const f of ['one', 'two']) writeFileSync(at(`tools/planted-${f}.mjs`), 'function plantedSum(rows) {\n  let total = 41;\n  for (const row of rows) total += row.planted * 7;\n  return total;\n}\nconsole.log(plantedSum([]));\n'); },
    C3: () => appendFileSync(at('tools/figma-audit/fixtures/queue-mirror.md'), 'planted\n'),
    D1: () => { const tags = readTags(repo), t = tags.find((x) => x.legs.length === 1 && x.ids.length === 1 && before.D1.items.some((i) => i.what === `${x.legs[0]}:${x.ids[0]}`) && tags.filter((y) => y.legs.includes(x.legs[0]) && y.ids.includes(x.ids[0])).length === 1);
      writeFileSync(at(t.file), readFileSync(at(t.file), 'utf8').split('\n').filter((_, i) => i !== t.line - 1).join('\n')); },
    D2: () => appendFileSync(at('tools/tokens/dtcg.js'), "\nconst planted = (n) => n.name === 'Label';\nif (planted({})) console.log(1);\n"),
    E1: () => writeFileSync(at('tools/planted-end.mjs'), `// ${'TO' + 'DO'}: finish\n`),
    E2: () => { const dir = at('tools/toolkit-check/red-cases'); rmSync(join(dir, readdirSync(dir)[0])); },
    E3: () => json('tools/parity/aria-exceptions.json', (d) => { d.exceptions.push({ reason: 'planted' }); }),
    E4: () => writeFileSync(at('tools/shared/test-planted.mjs'), `import fs from 'node:fs';\nif (!/planted/.test(fs.readFileSync(new URL('./count.mjs', import.meta.url), 'utf8'))) process.exit(1);\n`),
    E5: () => { writeFileSync(at('tools/shared/planted-clock.mjs'), 'export function due({ now = Date.now() } = {}) { return now; }\n'); writeFileSync(at('tools/shared/test-planted-clock.mjs'), "import { due } from './planted-clock.mjs';\nif (due() > Date.parse('2026-12-21T00:00:00Z')) process.exit(1);\n"); },
    // (test-ships.mjs shows each of these moves its own part alone)
    K1: () => contract('button', (d) => { d.props.label.default = ''; }),
    K2: () => sample('settings.json', (d) => { d.elements['Graphic/bubble'] = 'summary'; }),
    K3: () => contract('tag', (d) => { d.props.tone.default = 'huge'; }),
    K4: () => contract('badge', (d) => { d.props.state = { type: 'enum', values: ['enabled', 'pressed-down'], figmaValues: ['Enabled', 'Pressed down'], default: 'enabled', role: 'interaction', pointer: [], figma: 'State' }; d.variants.push({ when: { state: 'pressed-down' }, set: { 'root.radius': 'Radius/4' } }); }), // a pointer state no pseudo-class draws
    K5: () => contract('tag', (d) => { d.anatomy.label.color = 'Color/Border/default'; }),
    K6: () => { contract('graphic-bubble', (d) => { d.anatomy.root.width = 'Size/wide'; }); sample('tokens.json', (d) => { d.collections.Dimension.values.Default['Size/wide'] = 400; }); },
    K7: () => contract('tag', (d) => { d.anatomy.label.textAlign = 'left'; }),
    K8: () => { const { state } = JSON.parse(readFileSync(at(`${SAMPLE}/components/option-row/contract.json`), 'utf8')).props; contract('tag', (d) => { d.props.state = state; }); },
    F9: () => { const f = at('tools/component-contract/to-markup.mjs'), was = readFileSync(f, 'utf8'), write = 'fs.writeFileSync(file, body);\n    wrote++;'; // the project's command writes one file a byte off
      ok('the project command writes its files where the fault is planted', was.split(write).length === 2);
      writeFileSync(f, was.replace(write, write.replace('body)', "file.endsWith('/tag.tsx') ? `${body}\\n` : body)"))); },
    F10: () => another('Tag two'),
    K9: () => contract('tag', (d) => { d.anatomy.root.radius = 4; }),
    F12: () => another('Tag two'),
    G1: () => writeFileSync(at('standards/toolkit-standard.md'), readFileSync(at('standards/toolkit-standard.md'), 'utf8').replace('\n### 1 · ', '\n### 99 · Planted\n\nA rule. *Reviewed:* at a review.\n\n### 1 · ')),
    G2: () => appendFileSync(STORE, report('00000002')),
    H1: () => appendFileSync(at(before.H1.items.find((i) => !i.bad && i.file.endsWith('README.md')).file), // one still within its limit
      `\n${'A plain word. '.repeat(900)}\n`),
    H2: () => writeFileSync(at('tools/planted-long.mjs'), '// a plain line of a long file\n'.repeat(4000)),
    H3: () => json('tools/toolkit-check/step-times.json', (d) => { d.steps.s_planted = 1; }), // a step recorded and gone
    H4: () => writeFileSync(at('tools/planted-out.mjs'), 'export const plantedOut = 1;\n'),
    I1: () => writeFileSync(at('tools/planted.txt'), `/${'Users'}/planted-person/thing\n`),
    I2: () => writeFileSync(at('tools/planted-door.mjs'), "fetch(process.argv[2] + '/exec', { method: 'POST', body: '{}' });\n"),
    I3: () => writeFileSync(at('tools/shared/test-planted-left.mjs'), "import fs from 'node:fs';\nimport os from 'node:os';\nimport path from 'node:path';\nfs.mkdtempSync(path.join(os.tmpdir(), 'planted-'));\n"),
    C4: () => json(COVERAGE, (d) => { delete d.scenarios['figma:change']; d.waivers.push({ date: '2026-12-22', reason: 'stage S8: planted', cells: ['figma:change'] }); }),
    C5: () => json(COVERAGE, (d) => { d.scenarios['contract:change'].reaches = ['code']; }),
  };
  ok('every counter on the list has a fault planted here', [...ids].sort().join() === Object.keys(PLANTS).sort().join(), ids.join());
  // (planted together and counted once: each fault is one only its own counter sees)
  // (one debt and one fact not run are seeded, so the cheats below have them once the real ones are paid)
  json(TRANSLATORS, (d) => { d.translators[0].owed = { ...d.translators[0].owed, invents: 'seeded' }; });
  json('tools/component-contract/figma-facts.json', (d) => { d.facts[0].status = 'believed'; });
  execFileSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@example.com', 'commit', '-qam', 'seeded']);
  // (B4's number is a double reading kept on this machine: kept here in the test's own folder, the browser stood in for)
  process.env.TOOLKIT_LOCK_DIR = join(root, '.git/twice');
  const twice4 = (wrong = []) => { const all = readdirSync(at(`${SAMPLE}/components`)).length; record(repo, { read: () => ({ status: 0, stderr: '', stdout: `${wrong.map((c) => `  ${c}: read differently the second time\n`).join('')}sample self, read twice: ${all - wrong.length} of ${all} the same both times\n` }) }); };
  twice4();
  const only = (keep) => real.map((p) => ({ ...p, parts: p.parts.filter((x) => x.id && keep(x.id)) }));
  // (the plants and the cheats below read what four of them count, whichever part this is)
  const before = await counts(repo, { code: CODE, list: only((id) => own.has(id) || ['A4', 'C1', 'D1', 'H1'].includes(id)) });
  // (the sample is read by A6 too, whole: its faults are planted after the rest are counted)
  const ofSample = (id) => id === 'B4' || 'FK'.includes(id[0]);
  for (const id of ids) if (!ofSample(id)) PLANTS[id]();
  execFileSync('git', ['-C', repo, 'add', '-A']);
  const first = await counts(repo, { code: CODE, list: only((id) => own.has(id) && !ofSample(id)) });
  // (A7's prose is taken out again first: the sample's readers take each side of a feature as a list)
  execFileSync('git', ['-C', repo, 'checkout', '-q', 'HEAD', '--', 'tools/component-contract/capabilities.json']);
  for (const id of ids) if (ofSample(id)) PLANTS[id]();
  twice4(['tag-two']);
  execFileSync('git', ['-C', repo, 'add', '-A']);
  // (13374e30: a report opened between the two counts was the change's doing)
  if (own.has('G2')) { const hold = (await import('./principles.mjs')).oneStore, g2 = async () => (await counts(repo, { code: CODE, list: only((id) => id === 'G2') })).G2.n;
    ok('one check reads one copy of the reports', typeof hold === 'function');
    const live = await g2(), hadPlans = process.env.TOOLKIT_PLANS_DIR, plans = plansDir(), end = hold();
    ok('a counter run from the base\'s clone reads the same shared plans', process.env.TOOLKIT_PLANS_DIR === plans, `${process.env.TOOLKIT_PLANS_DIR}, ${plans}`);
    const then = await g2(), copy = process.env.TOOLKIT_REPORTS_FILE;
    appendFileSync(STORE, report('00000003'));
    ok('a report opened between two counts of one check moves neither', then === live && await g2() === live, `${live}, ${then}`);
    end(); ok('…and that ends with the check', process.env.TOOLKIT_PLANS_DIR === hadPlans);
    ok('the copy ends with the check, and the next one counts the report', !existsSync(copy) && !process.env.TOOLKIT_REPORTS_FILE && await g2() === live + 1); }
  const second = await counts(repo, { code: CODE, list: only((id) => own.has(id) && ofSample(id)) }), after = Object.fromEntries([...own].map((id) => [id, (ofSample(id) ? second : first)[id]]));
  // (more than one: A6's fault asks for a component by its name; E4's, E5's and I3's are three suites no step is recorded for;
  // a change C4's fault leaves with no test is followed nowhere either)
  const more = (id) => ({ D2: 2, H3: 4, C5: 2 })[id] ?? 1;
  // (nothing in the toolkit's tree is audited or published: test-ships.mjs plants their faults on a project made there)
  const nowhere = ['F10', 'F12'];
  for (const id of nowhere.filter((x) => own.has(x))) ok(`${id}: not measurable here, and says so on both sides`, [before, after].every((c) => /^not measurable here: /.test(c[id].why)), JSON.stringify([before[id], after[id]]));
  for (const id of [...own].filter((x) => !nowhere.includes(x))) ok(`${id}: one fault planted, one more counted`, after[id].n === before[id].n + more(id),
    `${before[id].n} → ${after[id].n ?? after[id].why}`);

  // the same list, cheated: what would lower a number by hiding it is said (review of 2026-12-22)
  execFileSync('git', ['-C', repo, 'reset', '-q', '--hard']);
  const OWNED = 'tools/toolkit-check/owned.json', { translators } = JSON.parse(readFileSync(at(TRANSLATORS), 'utf8'));
  const name = before.C1.items.find((i) => i.text && i.file !== OWNED), debt = translators.find((t) => untruths.some((u) => t.owed?.[u] || t.paid?.[u])), leaves = translators.find((t) => t !== debt && /^skills\/.*\.mjs$/.test(t.path)); // (a skill's script: no counter loads it, so what is red is the entry alone)
  writeFileSync(at('tools/planted.mjs'), `export function ${name.id}() {}\n`);
  json(OWNED, (d) => { for (const o of d.owned) o.names = o.names?.filter((x) => x !== name.id); });
  json(TRANSLATORS, (d) => { d.translators = d.translators.filter((t) => t.path !== leaves.path); const t = d.translators.find((x) => x.path === debt.path); for (const u of untruths) for (const k of [t.owed, t.paid]) delete k?.[u]; });
  rmSync(at(leaves.path));
  const twice = JSON.parse(readFileSync(at('tools/claude-hooks/loose-ends.json'), 'utf8')).allowed.lines[0];
  appendFileSync(at(twice.file), `\n${readFileSync(at(twice.file), 'utf8').split('\n').find((l) => l.includes(twice.text))}\n`);
  json('tools/component-contract/figma-facts.json', (d) => { d.facts.shift(); });
  execFileSync('git', ['-C', repo, 'add', '-A']);
  const has = (file, t) => existsSync(at(file)) && (!t || readFileSync(at(file), 'utf8').includes(t));
  // (counted again: the four counters cheated, and each that named the deleted converter; the rest read nothing asserted here)
  const asked = [...own].filter((id) => ['A1', 'A3', 'C1', 'E1'].includes(id) || JSON.stringify(before[id].items || []).includes(leaves.path));
  const cheats = worse(before, await counts(repo, { code: CODE, list: only((id) => asked.includes(id)) }), { has });
  if (own.has('C1')) ok('an owned name cut from its list beside a copy of it is red', cheats.includes(`C1: no longer counted, though ${name.file} still holds it: ${name.id}`), cheats.join('\n'));
  if (own.has('E1')) ok('a second copy of a line allowed by name is red', cheats.some((c) => c.startsWith('E1: worse, 1 → 2: ') && c.includes(twice.file)), cheats.join('\n'));
  if (own.has('A1')) ok('an untruth taken off with no test named is red', cheats.some((c) => c.startsWith(`A1: no longer counted, though ${debt.path} is still here`)), cheats.join('\n'));
  if (own.has('A3')) ok('a fact nobody checked, taken out, is red', cheats.some((c) => /^A3: no longer counted/.test(c)), cheats.join('\n'));
  ok('a converter deleted with its entry is not', !cheats.some((c) => c.includes(leaves.path)), cheats.join('\n'));
} finally { rmSync(root, { recursive: true, force: true }); }

console.log(`${n} passed`);
