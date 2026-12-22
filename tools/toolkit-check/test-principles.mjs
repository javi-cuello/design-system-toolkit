// node tools/toolkit-check/test-principles.mjs — the principles' list is whole, its numbers come from scripts, none gets worse.
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { principles, wrongs, worse, table } from './principles.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
let n = 0;
const ok = (name, cond, why = '') => { n++; assert.ok(cond, `${name}\n${why}`); console.log('ok  ' + name); };

const root = mkdtempSync(join(tmpdir(), 'test-principles-'));
const put = (f, text) => { mkdirSync(dirname(join(root, f)), { recursive: true }); writeFileSync(join(root, f), text); };
const git = (...a) => execFileSync('git', ['-C', root, '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...a], { encoding: 'utf8' }).trim();
const COUNTER = '  - `A1` marks left: `tools/count.mjs --count`';
const md = (parts = [COUNTER], checked = '  *Checked:* `tools/count.mjs` "of".') => ['### 0 · Before', '', '- **A · Derived.** From the source.', ...parts, '', checked, '', 'And 1. a question', '  - not a part', '', '### 1 · One', ''].join('\n');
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
  ok('a part after the list is no part of it', list()[0].parts.length === 1);
  ok('a principle that names no counter and no "no check" is refused', /A: names no counter/.test(wrongs(list([]), root)));
  ok('…and one with neither *Checked:* nor "no check"', /A: has no \*Checked:\*/.test(wrongs(list([COUNTER], ''), root)));
  ok('"no check" is said in the list and passes', !wrongs(list(['  - no check: word lists.'], ''), root).length);
  ok('a counter whose script does not exist is refused', /A1: its counter is gone: tools\/gone\.mjs/.test(wrongs(list([COUNTER.replace('count.mjs', 'gone.mjs')]), root)));
  ok('a part that is neither is refused', /is neither/.test(wrongs(list(['  - marks left, about 3']), root)));
  ok('an id listed twice is refused', /A1: listed twice/.test(wrongs(list([COUNTER, COUNTER]), root)));

  // the reader
  ok('each number is its script\'s, with its total and its commit', new RegExp(`A1  1 of 3 +marks left\\ncounted at ${git('rev-parse', '--short', 'HEAD')}$`, 'm').test(run().out), run().out);
  const both = list([COUNTER, '  - no check: word lists']);
  ok('a principle shows its weakest part: no check before a number', /^A  Derived: no check$/m.test(table(both, { A1: { n: 0, of: 3 } }).join('\n')));
  ok('…and "not measured" before a number, never 0', /^A  Derived: not measured: boom$/m.test(table(list(), { A1: { why: 'boom' } }).join('\n')));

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
  put('standards/toolkit-standard.md', md(['  - no check: marks left']));
  ok('a counter taken off the list is red', /A1: origin\/main counts it and this list does not/.test(run('--check').out), run('--check').out);
} finally { rmSync(root, { recursive: true, force: true }); }

console.log(`${n} passed`);
