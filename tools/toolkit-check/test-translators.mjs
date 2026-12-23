// node tools/toolkit-check/test-translators.mjs — every translator is declared with its count, its gap tests and what it owes.
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { check, items } from './translators.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
let n = 0;
const ok = (name, cond, why = '') => { n++; assert.ok(cond, `${name}\n${why}`); console.log('ok  ' + name); };

const root = mkdtempSync(join(tmpdir(), 'translators-'));
const put = (f, text) => { mkdirSync(dirname(join(root, f)), { recursive: true }); writeFileSync(join(root, f), text); };
const SHOWN = "tools/a/test-to-css.mjs#a part's missing size is a gap";
const entry = (more) => ({ path: 'tools/a/to-css.mjs', turns: 'contract → CSS', sources: ['contract'], count: 'its banner', gapTests: { contract: SHOWN }, paid: { shape: SHOWN }, ...more });
const registry = (translators, not = [{ reason: 'an audit', paths: ['skills/s/scripts/look.js'] }]) => put('tools/toolkit-check/translators.json', JSON.stringify({ translators, not }));
const wrongs = (...reg) => { registry(...reg); return check(root).wrong.join('\n'); };
const run = (...flags) => spawnSync(process.execPath, [join(HERE, 'translators.mjs'), '--root', root, ...flags], { encoding: 'utf8' });

try {
  put('tools/a/to-css.mjs', ''); put('tools/a/test-to-css.mjs', "ok('a part\\'s missing size is a gap', true); // said in a comment");
  put('tools/a/shape.mjs', ''); put('tools/a/cases.mjs', "'a case'");
  put('tools/a/fixtures/from-old.mjs', ''); put('tools/a/tests/derive.cjs', '');
  put('skills/s/SKILL.md', 'Run `scripts/look.js`, then `test-look.js`.'); put('skills/s/scripts/look.js', ''); put('skills/s/scripts/test-look.js', '');
  registry([]);
  execFileSync('git', ['-C', root, 'init', '-q']); execFileSync('git', ['-C', root, 'add', '.']);

  ok('a whole registry passes; a fixture and a test are no candidates', wrongs([entry()]) === '' && check(root).found.join() === 'skills/s/scripts/look.js,tools/a/to-css.mjs', wrongs([entry()]));
  ok('…and strict passes with nothing owed', run('--strict').status === 0 && /^1\/1 declared, 0 owed$/m.test(run('--strict').stdout));
  ok('a file named like a translator, in neither list, fails', /^tools\/a\/to-css\.mjs: looks like a translator/m.test(wrongs([])));
  ok('a script a SKILL.md names, in neither list, fails', /^skills\/s\/scripts\/look\.js: looks like a translator/m.test(wrongs([entry()], [])));
  ok('an entry whose file is gone fails', /to-gone\.mjs: declared, but the file is gone/.test(wrongs([entry(), entry({ path: 'tools/a/to-gone.mjs' })])));
  ok('a `not` whose file is gone fails', /gone\.js: declared, but the file is gone/.test(wrongs([entry()], [{ reason: 'an audit', paths: ['skills/s/scripts/look.js', 'gone.js'] }])));
  ok('a `not` with no reason fails', /with no reason/.test(wrongs([entry()], [{ paths: ['skills/s/scripts/look.js'] }])));
  ok('a file declared twice fails', /to-css\.mjs: declared twice/.test(wrongs([entry(), entry()])));
  ok('a gap test whose file is gone fails', /gap test's file is gone/.test(wrongs([entry({ gapTests: { contract: 'tools/a/test-no.mjs#x' } })])));
  ok('a gap test whose case does not exist fails', /has no case "another case"/.test(wrongs([entry({ gapTests: { contract: 'tools/a/test-to-css.mjs#another case' } })])));
  ok('a gap test for a source the file does not read fails', /not one of its sources/.test(wrongs([entry({ gapTests: { ...entry().gapTests, code: entry().gapTests.contract } })])));
  ok('neither a count nor `owed.count` fails', /neither a count nor `owed\.count`/.test(wrongs([entry({ count: null })])));
  ok('a source with no gap test and nothing owed fails', /no gap test for its contract source/.test(wrongs([entry({ gapTests: {} })])));
  ok('a wrong registry exits 1 without strict', run().status === 1);
  ok('what is owed passes, counted and printed', wrongs([entry({ count: null, gapTests: {}, owed: { count: 'a count', contract: 'a test' } })]) === '' && run().status === 0 && /^owed {2}tools\/a\/to-css\.mjs: count: a count$/m.test(run().stdout) && /^1\/1 declared, 1 owed$/m.test(run().stdout));
  ok('…and fails strict', run('--strict').status === 1);

  // what is owed is keyed: one debt waives one thing
  ok('an owed count does not waive a missing gap test', /no gap test for its contract source/.test(wrongs([entry({ count: null, gapTests: {}, owed: { count: 'a count' } })])));
  ok('an owed gap test does not waive a missing count', /neither a count/.test(wrongs([entry({ count: null, gapTests: {}, owed: { contract: 'a test' } })])));
  ok('a debt already paid fails: a count, a gap test', /owes a count it has/.test(wrongs([entry({ owed: { count: 'a count' } })])) && /owes a gap test for contract, which it has/.test(wrongs([entry({ owed: { contract: 'a test' } })])));
  ok('a debt in free text fails', /`owed` is an object/.test(wrongs([entry({ owed: 'a count' })])));
  ok('a named untruth is owed beside a count and its tests', wrongs([entry({ owed: { invents: 'a default' } })]) === '' && check(root).owed.length === 1);

  // a debt leaves by the test that shows it paid, never by its line alone: gone with no word, its item is gone
  ok('a count with its shape neither owed nor paid fails', /says nothing of its shape/.test(wrongs([entry({ paid: {} })])) && wrongs([entry({ paid: {}, owed: { shape: 'the one shape' } })]) === '');
  ok('a paid untruth names a test that exists', wrongs([entry({ paid: { shape: SHOWN, invents: SHOWN } })]) === '' && /has no case "no such"/.test(wrongs([entry({ paid: { shape: SHOWN, invents: 'tools/a/test-to-css.mjs#no such' } })])));
  ok('a debt both owed and paid fails, and so does a count paid by a test', /is still owed/.test(wrongs([entry({ owed: { invents: 'x' }, paid: { shape: SHOWN, invents: SHOWN } })])) && /named in its own field/.test(wrongs([entry({ paid: { shape: SHOWN, count: SHOWN } })])));
  const read = (e, which) => items([e], which).map((i) => `${i.what || 'itself'} ${i.bad}`).join();
  ok('an untruth is an item while owed or paid, and none once neither', read(entry({ owed: { invents: 'x' } }), 'untruths') === 'itself 0,invents 1' && read(entry({ paid: { invents: SHOWN } }), 'untruths') === 'itself 0,invents 0' && read(entry(), 'untruths') === 'itself 0');
  ok('a count, its shape and each source are items, bad while owed', read(entry(), 'gaps') === 'count 0,shape 0,contract 0' && read(entry({ count: null, paid: {}, owed: { count: 'x', contract: 'y' } }), 'gaps') === 'count 1,shape 1,contract 1');

  // a gap test is a case of a test file, by its whole name
  ok('a gap test in a file that is no test fails', /is no test file/.test(wrongs([entry({ gapTests: { contract: 'tools/a/cases.mjs#a case' } })])));
  ok('a gap test that is part of a name, or words of a comment, fails', /has no case "a gap"/.test(wrongs([entry({ gapTests: { contract: 'tools/a/test-to-css.mjs#a gap' } })])) && /has no case "said in a comment"/.test(wrongs([entry({ gapTests: { contract: 'tools/a/test-to-css.mjs#said in a comment' } })])));

  ok('a registry with no `not` is read', (() => { put('tools/toolkit-check/translators.json', JSON.stringify({ translators: [entry()] })); return /look\.js: looks like a translator/.test(check(root).wrong.join()); })());

  // debts only shrink: what is owed is held to the registry on origin/main
  {
    const git = (...a) => execFileSync('git', ['-C', root, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { stdio: 'pipe' });
    const owing = (owed, more) => entry({ count: null, gapTests: {}, owed, ...more }), both = { count: 'a count', contract: 'a test' };
    registry([owing(both)]);
    ok('with no origin/main to read, the run says "not compared", and never that it compared', /^debts not compared: /m.test(run().stdout) && !/^debts compared/m.test(run().stdout) && check(root).compared === false, run().stdout);
    git('add', '.'); git('commit', '-qm', 'main'); git('update-ref', 'refs/remotes/origin/main', 'HEAD');
    ok('the debts origin/main has pass, said as compared', wrongs([owing(both)]) === '' && run().status === 0 && /^debts compared with origin\/main$/m.test(run().stdout), run().stdout + run().stderr);
    ok('…in other words too: the key is what is owed', wrongs([owing({ ...both, count: 'a count, somewhere' })]) === '');
    ok('a debt paid passes', wrongs([entry()]) === '' && wrongs([entry({ gapTests: {}, owed: { contract: 'a test' } })]) === '');
    ok('a debt origin/main does not have fails, by its key', /to-css\.mjs: owes `invents`, which it does not on origin\/main/.test(wrongs([owing({ ...both, invents: 'a default' })])) && run().status === 1);
    ok('a new converter that owes anything fails', /shape\.mjs: new, and owes `count`/.test(wrongs([owing(both), entry({ path: 'tools/a/shape.mjs', byHand: true, count: null, owed: { count: 'a count' } })])));
    ok('…and one that owes nothing passes', wrongs([owing(both), entry({ path: 'tools/a/shape.mjs', byHand: true })]) === '');
    git('update-ref', '-d', 'refs/remotes/origin/main');
  }

  // the round trip's converters each name the case that proves the same input gives the same output
  {
    const file = 'tools/component-contract/to-x.mjs', proof = entry().gapTests.contract;
    put(file, ''); execFileSync('git', ['-C', root, 'add', '.']);
    const both = (extra) => wrongs([entry(), entry({ path: file, ...extra })]);
    ok('a converter of the round trip with no same-output case fails', /to-x\.mjs: names no case that proves the same input gives the same output/.test(both()));
    ok('…and one that names a case passes; a converter elsewhere needs none', both({ sameOutput: proof }) === '');
    ok('a same-output case that does not exist fails', /test-to-css\.mjs has no case "nope"/.test(both({ sameOutput: 'tools/a/test-to-css.mjs#nope' })) && /same-output case's file is gone/.test(both({ sameOutput: 'tools/a/test-gone.mjs#x' })));
    execFileSync('git', ['-C', root, 'rm', '-qf', file]);
  }

  // byHand: exactly the entries discovery cannot find
  const hand = (more) => entry({ path: 'tools/a/shape.mjs', ...more });
  ok('an entry no rule finds must say byHand', /shape\.mjs: no discovery rule finds it/.test(wrongs([entry(), hand()])) && wrongs([entry(), hand({ byHand: true })]) === '');
  ok('an entry discovery finds may not say byHand', /to-css\.mjs: `byHand`, but discovery finds it/.test(wrongs([entry({ byHand: true })])));

  // the other ways a converter is named, TypeScript included; a name with `to` inside a word is none
  const named = ['generate-ts.mjs', 'css-to-json.py', 'to-types.ts', 'from-page.tsx', 'x-to-y.jsx'].map((f) => 'tools/b/' + f), plain = ['tools/b/auto-tools.mjs', 'tools/b/generated.mjs', 'tools/b/to-read.md'];
  for (const f of [...named, ...plain]) put(f, '');
  put('skills/s/SKILL.md', 'Run `scripts/look.js`, then `scripts/draw.ts`.'); put('skills/s/scripts/draw.ts', '');
  execFileSync('git', ['-C', root, 'add', '.']);
  registry([entry()]);
  ok('a script named generate-*, or *-to-*, or written in TypeScript is found; one that only holds the letters is not', check(root).found.join() === ['skills/s/scripts/draw.ts', 'skills/s/scripts/look.js', 'tools/a/to-css.mjs', ...named].sort().join(), check(root).found.join());
  execFileSync('git', ['-C', root, 'rm', '-qf', ...named, ...plain, 'skills/s/scripts/draw.ts']);

  // a bare name in a SKILL.md: the skill's own file, else the tools' one
  put('skills/s/SKILL.md', 'Run `look.js`, then `shape.mjs`.'); put('tools/a/look.js', ''); execFileSync('git', ['-C', root, 'add', '.']);
  ok('a bare name the skill has no file for is found in tools/; one it has is its own', check(root).found.join() === 'skills/s/scripts/look.js,tools/a/shape.mjs,tools/a/to-css.mjs', check(root).found.join());

  // skill-standard §A clause M: a translating skill says where its gaps are, and has the case
  const M = '## S1 · [M] A missing fact is a gap — *executed*', put2 = (says, cases) => { put('skills/s/SKILL.md', says); put('skills/s/tests/cases.md', cases); };
  const skillWrongs = (skills, own = false) => {
    put('tools/toolkit-check/translators.json', JSON.stringify({ translators: own ? [entry(), entry({ path: 'skills/s/scripts/look.js' })] : [entry()], not: own ? [] : [{ reason: 'an audit', paths: ['skills/s/scripts/look.js'] }], skills }));
    return check(root).wrong.join('\n');
  };
  put2('Run `look.js`; name each of its `unstated.gaps`.', M);
  ok('a translating skill that says its gaps and has the case passes', skillWrongs([], true) === '', skillWrongs([], true));
  put2('Run `look.js`.', M);
  ok('…one that never says where they are is refused', /skills\/s: its SKILL\.md never says/.test(skillWrongs([], true)));
  put2('Run `look.js`.\n```\nunstated\n```\n', M);
  ok('…a fenced example does not count as saying it', /never says/.test(skillWrongs([], true)));
  put2('Run `look.js`.\n~~~\nunstated\n~~~\n<!-- unstated -->', M);
  ok('…nor does a tilde fence or a comment', /never says/.test(skillWrongs([], true)));
  put2('Run `look.js`; its `unstated`.', '## S1 · A missing fact');
  ok('…one without the case is refused', /skills\/s: no case/.test(skillWrongs([], true)));
  ok('a skill with no translator and not listed owes nothing', skillWrongs([]) === '');
  ok('one listed by hand is held to its own words', /never says .*"invented"/.test(skillWrongs([{ skill: 's', turns: 'a brief → a screen', says: 'invented' }])));
  ok('…a listed skill that is gone, or has a translator, is refused', /no SKILL\.md/.test(skillWrongs([{ skill: 'gone', turns: 'x' }])) && /a translator of its own/.test(skillWrongs([{ skill: 's', turns: 'x' }], true)));
} finally { rmSync(root, { recursive: true, force: true }); }

const live = check(join(HERE, '..', '..'));
ok('every translator here is declared, its named gap tests exist', !live.wrong.length, live.wrong.join('\n'));
console.log(live.compared ? 'debts compared with origin/main' : 'debts not compared: no registry on origin/main to read');
console.log(`${live.translators.length}/${live.translators.length} declared, ${live.owed.length} owed`);
console.log(`${n} passed`);
