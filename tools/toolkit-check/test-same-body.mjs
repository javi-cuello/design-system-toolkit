#!/usr/bin/env node
/* same-body.mjs: each way to write a function is read, the same body in two files is counted whatever its names, and a body that differs is not (toolkit-standard §D 0, principle C). */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { bodies } from './same-body.mjs';
import { tally } from '../shared/count.mjs';

let failed = 0, n = 0;
const ok = (name, cond, got) => { n++; if (!cond) failed++; console.log(`${cond ? 'ok' : 'FAIL'} ${name}${cond ? '' : `: ${JSON.stringify(got)}`}`); };
const one = (src) => bodies(src).map((x) => x.body), names = (src) => bodies(src).map((x) => x.name).join();
const BASE = "function add(a, b) { return a.b + b * 2; }", base = one(BASE)[0];
for (const [form, src] of Object.entries({
  'other names for it and its parameters': 'function sum(x, y) { return x.b + y * 2; }', 'an arrow': 'const sum = (x, y) => x.b + y * 2;', 'an arrow with a block': 'const sum = (x, y) => { return x.b + y * 2; };',
  'a function kept in a name': 'const sum = function (x, y) { return x.b + y * 2 }', 'a method': 'const o = { sum(x, y) { return x.b + y * 2; } };', 'a field': 'const o = { sum: (x, y) => x.b + y * 2, k: 1 };',
  'comments and spacing': 'function sum(x, y) {\n  // twice\n  return x.b\n    + y * 2;\n}', 'an arrow with no semicolon': 'const sum = (x, y) => x.b + y * 2\nconst z = 1',
})) ok(`the same body: ${form}`, one(src).length === 1 && one(src)[0] === base, one(src));
for (const [form, src] of Object.entries({
  'another number': 'const f = (x, y) => x.b + y * 3;', 'another field': 'const f = (x, y) => x.y + y * 2;', 'its parameters the other way round': 'const f = (y, x) => x.b + y * 2;', 'a statement more': 'function f(x, y) { go(); return x.b + y * 2; }',
})) ok(`another body: ${form}`, one(src).length === 1 && one(src)[0] !== base, one(src));
ok('a string and a word are not one, nor two defaults', one("const f = () => 'a';")[0] !== one('const f = () => a;')[0] && one('const f = (a = one) => a + 1;')[0] !== one('const f = (a = two) => a + 1;')[0], 0);
ok('one inside another is read too; an if, a call and a callback with no name are none', names('function f() { const g = (a) => a + 1; if (g(1)) { go(); } list.map((x) => x + 1); }') === 'f,g', names('function f() { const g = (a) => a + 1; if (g(1)) { go(); } list.map((x) => x + 1); }'));

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'same-body-')), TOOL = fileURLToPath(new URL('same-body.mjs', import.meta.url)), put = (f, text) => fs.writeFileSync(path.join(dir, f), text);
const git = (...a) => spawnSync('git', ['-C', dir, ...a]), count = (...a) => { git('add', '-A'); return spawnSync(process.execPath, [TOOL, '--count', '--root', dir, ...a], { encoding: 'utf8' }); };
git('init', '-q');
put('a.txt', 'x');
const none = count(); ok('a tree with no function fails, never 0 of 0', none.status !== 0 && /nothing was counted/.test(none.stderr), none.stderr);
put('a.mjs', `${BASE}\nconst twice = (p, q) => p.b + q * 2;\nconst other = () => 1;\n`);
ok('the same body twice in one file is no second file', count().stdout.trim() === '0 of 2', count().stdout);
put('b.cjs', 'const sum = (x, y) => x.b + y * 2;\n');
const said = count(); ok('in two files it is one bad body, both places named', said.stdout.trim().endsWith('1 of 2') && /a\.mjs:1 add = b\.cjs:1 sum/.test(said.stdout), said.stdout);
put('c.js', 'export const sum = (x, y) => x.b + y * 2;\n');
const items = JSON.parse(count('--items').stdout); ok('a third file makes it worse, not another', tally(items).n === 1 && Math.max(...items.map((i) => i.bad)) === 2, items);
ok('an item\'s text is its file\'s', items.every((i) => fs.readFileSync(path.join(dir, i.file), 'utf8').includes(i.text)), items);
const first = count('--items').stdout, second = count('--items').stdout; ok('counted twice, it finds the same', first.length > 2 && first === second, [first, second]);
fs.rmSync(dir, { recursive: true });
console.log(failed ? `${failed} of ${n} failed` : `${n}/${n} passed`);
process.exitCode = failed ? 1 : 0;
