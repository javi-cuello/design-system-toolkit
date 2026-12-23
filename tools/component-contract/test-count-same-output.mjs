#!/usr/bin/env node
/*
 * node tools/component-contract/test-count-same-output.mjs — the counts of same-output.mjs (toolkit-standard §D 0, B)
 * move for the change each is about and for no other: one use of each kind is planted in a converter of a clone of this
 * repo and read under all three. Offline, no browser, no project.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { CHANGES, readSame } from './same-output.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, '../..');
const TMP = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'count-same-'))), repo = path.join(TMP, 'repo');
process.on('exit', () => fs.rmSync(TMP, { recursive: true, force: true }));
let n = 0;
const ok = (name, cond, why = '') => { n++; assert.ok(cond, `${name}\n${JSON.stringify(why, null, 1)}`); console.log(`ok  ${name}`); };

execFileSync('git', ['clone', '-q', '--shared', ROOT, repo]);
const LIST = path.join(repo, 'tools/toolkit-check/translators.json'), TOOL = 'skills/figma-context-capture/scripts/pass-c-scales.mjs', OWN = 'tools/component-contract/to-code.mjs';
const under = async (only) => Object.fromEntries(await Promise.all(CHANGES.map(async (c) => [c, (await readSame(repo, c, { only }))[0]])));
const planted = async (file, code) => {
  const at = path.join(repo, file), was = fs.readFileSync(at, 'utf8');
  fs.writeFileSync(at, `${was}\n${code}\n`);
  try { return await under([file]); } finally { fs.writeFileSync(at, was); }
};
const bad = (r) => CHANGES.filter((c) => r[c].bad).join();

for (const f of [TOOL, OWN]) { const r = await under([f]); ok(`${path.basename(f)} with nothing planted is the same under each change`, bad(r) === '', r); }
for (const [name, code, red] of [
  ['the clock in the output is a second run\'s alone', 'console.log(Date.now());', 'again'],
  ['…and so is a random number', 'console.log(Math.random());', 'again'],
  ['…and the folder it was run from', 'console.log(process.cwd());', 'again'],
  ['an hour in the machine\'s time zone is the place\'s alone', 'console.log(new Date(0).getHours());', 'place'],
  ['…and so is a compare that names no locale', "console.log(['a', 'b'].sort((x, y) => x.localeCompare(y)).join());", 'place'],
  ['…and a number written in the machine\'s locale', 'console.log((1234.5).toLocaleString());', 'place'],
  ['a folder listed and not sorted is the order\'s alone', "import { readdirSync as listed } from 'node:fs'; console.log(listed(new URL('.', import.meta.url)).join());", 'order'],
  ['a random number no byte holds is no fault', 'Math.random();', ''],
  ['a network call is a fault under each, though the converter catches it', "try { fetch('http://localhost'); } catch { /* hidden by the converter, which is what is tested */ }", 'again,place,order'],
  ['a converter that fails is a fault, never left out', "throw new Error('planted');", 'again,place,order'],
]) { const r = await planted(TOOL, code); ok(name, bad(r) === red, r); }
ok('…and what differs is said', /scales\.json, byte \d+: /.test((await planted(TOOL, 'console.log(Date.now());')).again.why));

const list = JSON.parse(fs.readFileSync(LIST, 'utf8')), write = (d) => fs.writeFileSync(LIST, JSON.stringify(d));
write({ ...list, translators: [...list.translators, { path: 'tools/planted.mjs' }, { path: 'tools/component-contract/planted.mjs' }] });
for (const f of ['tools/planted.mjs', 'tools/component-contract/planted.mjs']) { const r = await under([f]); ok(`${f}: a converter no fixture runs is a fault under each, said as that`, bad(r) === CHANGES.join() && r.again.why === 'no fixture runs it', r); }
write({ ...list, translators: [] });
await assert.rejects(readSame(repo, 'again'), /nothing was counted/);
ok('a list with no converter fails, never 0 of 0', true);
write(list);

const cli = (...a) => spawnSync(process.execPath, [path.join(HERE, 'same-output.mjs'), ...a], { encoding: 'utf8' });
const items = JSON.parse(cli('--count', '--by', 'order', '--items', '--root', repo).stdout.trim().split('\n').at(-1));
ok('the count is over every converter on the list, one item each', items.length === list.translators.length && items.every((i) => Object.keys(i).join() === 'file,bad'), items);
ok('a change not known, or none, is refused', cli('--count', '--by', 'moon').status === 2 && cli('--count').status === 2);
console.log(`${n} passed`);
