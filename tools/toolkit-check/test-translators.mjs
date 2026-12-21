// node tools/toolkit-check/test-translators.mjs — every translator is declared with its count, its gap tests and what it owes.
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { check } from './translators.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
let n = 0;
const ok = (name, cond, why = '') => { n++; assert.ok(cond, `${name}\n${why}`); console.log('ok  ' + name); };

const root = mkdtempSync(join(tmpdir(), 'translators-'));
const put = (f, text) => { mkdirSync(dirname(join(root, f)), { recursive: true }); writeFileSync(join(root, f), text); };
const entry = (more) => ({ path: 'tools/a/to-css.mjs', turns: 'contract → CSS', sources: ['contract'], count: 'its banner', gapTests: { contract: "tools/a/test-to-css.mjs#a part's missing size is a gap" }, ...more });
const registry = (translators, not = [{ reason: 'an audit', paths: ['skills/s/scripts/look.js'] }]) => put('tools/toolkit-check/translators.json', JSON.stringify({ translators, not }));
const wrongs = (...reg) => { registry(...reg); return check(root).wrong.join('\n'); };
const run = (...flags) => spawnSync(process.execPath, [join(HERE, 'translators.mjs'), '--root', root, ...flags], { encoding: 'utf8' });

try {
  put('tools/a/to-css.mjs', ''); put('tools/a/test-to-css.mjs', "ok('a part\\'s missing size is a gap', true);");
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
  ok('neither a count nor what is owed fails', /neither a count nor what it owes/.test(wrongs([entry({ count: null })])));
  ok('a source with no gap test and nothing owed fails', /no gap test for its contract source/.test(wrongs([entry({ gapTests: {} })])));
  ok('a wrong registry exits 1 without strict', run().status === 1);
  ok('what is owed passes, counted and printed', wrongs([entry({ count: null, gapTests: {}, owed: 'a count' })]) === '' && run().status === 0 && /^owed {2}tools\/a\/to-css\.mjs: a count$/m.test(run().stdout) && /^1\/1 declared, 1 owed$/m.test(run().stdout));
  ok('…and fails strict', run('--strict').status === 1);
} finally { rmSync(root, { recursive: true, force: true }); }

const live = check(join(HERE, '..', '..'));
ok('every translator here is declared, its named gap tests exist', !live.wrong.length, live.wrong.join('\n'));
console.log(`${live.translators.length}/${live.translators.length} declared, ${live.owed.length} owed`);
console.log(`${n} passed`);
