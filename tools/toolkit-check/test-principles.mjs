// node tools/toolkit-check/test-principles.mjs — the principles' list is whole, its numbers come from scripts, none gets worse.
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, appendFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { principles, wrongs, worse, unchecked, table, counts, listOf } from './principles.mjs';
import { readCount } from '../shared/count.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
let n = 0;
const ok = (name, cond, why = '') => { n++; assert.ok(cond, `${name}\n${why}`); console.log('ok  ' + name); };

const root = mkdtempSync(join(tmpdir(), 'test-principles-'));
const put = (f, text) => { mkdirSync(dirname(join(root, f)), { recursive: true }); writeFileSync(join(root, f), text); };
const git = (...a) => execFileSync('git', ['-C', root, '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...a], { encoding: 'utf8' }).trim();
const COUNTER = '  - `A1` marks left: `tools/count.mjs --count`';
const NONE = '  - no check (S3): 0 word lists', TEST = '  - A mark is said. *Checked:* `tools/count.mjs` "of".';
const md = (parts = [COUNTER, NONE]) => ['### 0 · Before', '', '- **A · Derived.** From the source.', ...parts, '', 'And 1. a question', '  - not a part', '', '### 1 · One', ''].join('\n');
const list = (...a) => principles(md(...a));
const run = (...flags) => { const r = spawnSync(process.execPath, [join(HERE, 'principles.mjs'), '--root', root, ...flags], { encoding: 'utf8' }); return { status: r.status, out: r.stdout + r.stderr }; };

try {
  // a counter that counts the word MARK over the tree's data files, as the real ones read their own tree
  put('tools/count.mjs', `import fs from 'node:fs'; const r = process.argv[process.argv.indexOf('--root') + 1] + '/data'; const f = fs.readdirSync(r); console.log(f.filter((x) => fs.readFileSync(r + '/' + x, 'utf8').includes('MARK')).length + ' of ' + f.length);`);
  for (const f of ['a', 'b', 'c']) put(`data/${f}`, f === 'a' ? 'MARK' : f.repeat(200));
  put('standards/toolkit-standard.md', md());
  git('init', '-q'); git('add', '.'); git('commit', '-qm', 'base'); git('update-ref', 'refs/remotes/origin/main', 'HEAD');

  // the list
  ok('a whole list passes', !wrongs(list(), root).length, wrongs(list(), root).join('\n'));
  ok('a part after the list is no part of it', list()[0].parts.length === 2);
  ok('a principle with no part is refused', /A: has no part/.test(wrongs(list([]), root)));
  ok('a part is counted, held by a test, or "no check" with its stage', !wrongs(list([COUNTER, TEST, NONE]), root).length, wrongs(list([COUNTER, TEST, NONE]), root).join('\n'));
  ok('a part with no counter, no test and no "no check" is refused', /is none of/.test(wrongs(list(['  - marks left, about 3']), root)));
  ok('a "no check" that names no stage is refused', ['  - no check: word lists', '  - no check (later): word lists'].every((p) => /is none of/.test(wrongs(list([p]), root))));
  ok('a counter whose script does not exist is refused', /A1: its counter is gone: tools\/gone\.mjs/.test(wrongs(list([COUNTER.replace('count.mjs', 'gone.mjs')]), root)));
  ok('an id listed twice is refused', /A1: listed twice/.test(wrongs(list([COUNTER, COUNTER]), root)));

  // the reader
  ok('each number is its script\'s, with its total and its commit', new RegExp(`A1  1 of 3 +marks left\\n +- +no check \\(S3\\) 0 word lists\\ncounted at ${git('rev-parse', '--short', 'HEAD')}$`, 'm').test(run().out), run().out);
  const lines = table(list([COUNTER, TEST, NONE]), { A1: { why: 'boom' } });
  ok('a principle is a heading with no number, and each part says its own', lines[0] === 'A  Derived' && /^ {3}A1  not measured: boom +marks left$/.test(lines[1]) && /by a test +A mark is said$/.test(lines[2]) && /no check \(S3\) +0 word lists$/.test(lines[3]), lines.join('\n'));

  // the land
  ok('a tree as main left it passes', run('--check').status === 0, run('--check').out);
  put('data/b', 'MARK');
  ok('a number that rose is red', run('--check').status === 1 && /A1: 1 → 2 \(of 3\)/.test(run('--check').out), run('--check').out);
  put('data/b', 'b'.repeat(200)); put('tools/count.mjs', `console.log('0 of 2');`);
  ok('a changed counter is run by its new code on both sides', run('--check').status === 0, run('--check').out);
  git('remote', 'add', 'origin', 'https://example.com/acme/kit.git');
  put('tools/count.mjs', `import { execFileSync } from 'node:child_process'; const u = execFileSync('git', ['-C', process.argv[process.argv.indexOf('--root') + 1], 'remote', 'get-url', 'origin'], { encoding: 'utf8' }); console.log((/acme/.test(u) ? 5 : 1) + ' of 9');`);
  ok('main\'s tree is read under the repo\'s own address', run('--check').status === 0, run('--check').out);
  ok('a total that fell with no file deleted is red', /counted out of 3, now out of 2, with 0 file/.test(worse({ A1: { n: 1, of: 3 } }, { A1: { n: 1, of: 2 } })));
  ok('…and passes when that many files went', !worse({ A1: { n: 1, of: 3 } }, { A1: { n: 1, of: 2 } }, { deleted: 1 }).length);
  put('tools/count.mjs', `console.log('none');`);
  ok('a counter that prints no number is red, "not measured"', run('--check').status === 1 && /A1: not measured/.test(run('--check').out), run('--check').out);
  ok('a part with no check may gain one', !unchecked(list([COUNTER, NONE]), list([COUNTER, TEST])).length);
  ok('a part that lost its check is red', /1 → 2 parts with no check, with 0 part/.test(unchecked(list([TEST, NONE]), list([NONE, NONE]))));
  ok('…and one added with no check yet is not', !unchecked(list([COUNTER]), list([COUNTER, NONE])).length);
  put('standards/toolkit-standard.md', md([NONE]));
  ok('a counter taken off the list is red', /A1: origin\/main counts it and this list does not/.test(run('--check').out), run('--check').out);
  ok('a number is the last line, whole', readCount('a\n2 of 3\n').n === 2 && [ '2 of 3 left', '', '-1 of 3', '2 of 3\nend'].every((t) => readCount(t) === null));

  // every counter of the real list, on a clone of this repo: one fault planted for each is counted, so none is a number that never moves
  const repo = join(root, 'repo'), at = (f) => join(repo, f), CODE = join(HERE, '../..');
  execFileSync('git', ['clone', '-q', '--shared', CODE, repo]);
  execFileSync('git', ['-C', repo, 'remote', 'set-url', 'origin', 'https://example.com/acme/kit.git']);
  const json = (f, change) => { const d = JSON.parse(readFileSync(at(f), 'utf8')); change(d); writeFileSync(at(f), JSON.stringify(d, null, 2)); };
  const TRANSLATORS = 'tools/toolkit-check/translators.json', untruths = ['invents', 'guesses', 'assists'];
  const PLANTS = {
    A1: () => json(TRANSLATORS, (d) => { const t = d.translators.find((x) => !untruths.some((u) => x.owed?.[u])); t.owed = { ...t.owed, invents: 'planted' }; }),
    A2: () => json(TRANSLATORS, (d) => { const t = d.translators.find((x) => x.gapTests?.[x.sources[0]]); t.owed = { ...t.owed, [t.sources[0]]: 'planted' }; delete t.gapTests[t.sources[0]]; }),
    A3: () => json('tools/component-contract/figma-facts.json', (d) => { d.facts.find((f) => f.status === 'checked').status = 'believed'; }),
    C1: () => { const job = JSON.parse(readFileSync(at('tools/toolkit-check/owned.json'), 'utf8')).owned.find((o) => o.names?.length); writeFileSync(at('tools/planted.mjs'), `export function ${job.names[0]}() {}\n`); },
    E1: () => writeFileSync(at('tools/planted-end.mjs'), `// ${'TO' + 'DO'}: finish\n`),
    G1: () => writeFileSync(at('standards/toolkit-standard.md'), readFileSync(at('standards/toolkit-standard.md'), 'utf8').replace('\n### 1 · ', '\n### 99 · Planted\n\nA rule. *Reviewed:* at a review.\n\n### 1 · ')),
    H1: () => appendFileSync(at('tools/shared/README.md'), `\n${'A plain word. '.repeat(900)}\n`),
    I1: () => writeFileSync(at('tools/planted.txt'), `/${'Users'}/planted-person/thing\n`),
  };
  const real = listOf(CODE), ids = real.flatMap((p) => p.parts).filter((x) => x.id).map((x) => x.id);
  ok('every counter on the list has a fault planted here', ids.join() === Object.keys(PLANTS).join(), ids.join());
  // (planted together and counted once: each fault is one only its own counter sees)
  const before = await counts(repo, { code: CODE, list: real });
  for (const id of ids) PLANTS[id]();
  execFileSync('git', ['-C', repo, 'add', '-A']);
  const after = await counts(repo, { code: CODE, list: real });
  for (const id of ids) ok(`${id}: one fault planted, one more counted`, after[id].n === before[id].n + 1, JSON.stringify([before[id], after[id]]));
} finally { rmSync(root, { recursive: true, force: true }); }

console.log(`${n} passed`);
