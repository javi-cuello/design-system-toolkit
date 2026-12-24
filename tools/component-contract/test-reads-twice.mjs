#!/usr/bin/env node
/*
 * node tools/component-contract/test-reads-twice.mjs — the count of reads-twice.mjs (toolkit-standard §D 0, B): with
 * no double reading kept there is no number, one kept clears what it found the same and only that, its key is the same
 * wherever the trees stand, and a change to the reader or the sample is not measured until read again. The double reading itself is stood in for: no browser, no measuring slot, no project.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ok, passed } from './fixtures/cases.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
const TMP = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-reads-twice-'))), repo = path.join(TMP, 'repo');
process.on('exit', () => fs.rmSync(TMP, { recursive: true, force: true }));
process.env.TOOLKIT_LOCK_DIR = path.join(TMP, 'kept'); // where answers are kept; nothing here takes the lock
const { record, itemsOf, keptAt, saidBy } = await import('./reads-twice.mjs');
const { importClosure } = await import('../shared/import-closure.mjs');

execFileSync('git', ['clone', '-q', '--shared', ROOT, repo]);
const chrome = 'Chrome/1', bad = () => itemsOf(repo, chrome).filter((i) => i.bad).map((i) => i.file.split('/').at(-2)), all = fs.readdirSync(path.join(repo, 'tools/contract-editor/sample/components')).length;
const unread = (c = chrome) => { try { itemsOf(repo, c); return false; } catch (e) { return /^not recorded here/.test(e.message); } };
const answer = (wrong = {}) => () => ({ status: 0, stderr: '', stdout: `${Object.entries(wrong).map(([c, w]) => `  ${c}: ${w}\n`).join('')}sample self, read twice: ${all - Object.keys(wrong).length} of ${all} the same both times\n` });

ok('a tree never read twice has no number, never "all bad"', all > 0 && unread());
const whys = (c = chrome) => [...new Set(itemsOf(repo, c).filter((i) => i.bad).map((i) => i.why))];
const counted = spawnSync(process.execPath, [path.join(ROOT, 'tools/component-contract/reads-twice.mjs'), '--count', '--items', '--root', repo], { encoding: 'utf8' });
ok('…and the count fails saying so first, as principles.mjs hears a counter that took no number', counted.status === 1 && !counted.stdout && /^not recorded here: .*--record/.test(counted.stderr), counted);
// the base's clone is counted by this tree's counter: the same code standing in another folder asks for the same answer
{ const other = path.join(TMP, 'a/deeper/place'), self = path.join(ROOT, 'tools/component-contract/reads-twice.mjs');
  for (const f of importClosure([self])) { const to = path.join(other, path.relative(ROOT, f)); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(f, to); }
  const moved = await import(path.join(other, 'tools/component-contract/reads-twice.mjs'));
  ok('the answer one tree\'s counter keeps is the one another tree\'s, of the same code, finds', moved.keptAt(repo, chrome) === keptAt(repo, chrome));
  fs.appendFileSync(path.join(other, 'tools/component-contract/reads-twice.mjs'), '\n// another\n');
  ok('…and not one of other code', (await import(`${path.join(other, 'tools/component-contract/reads-twice.mjs')}?2`)).keptAt(repo, chrome) !== keptAt(repo, chrome)); }
let seen;
record(repo, { chrome, read: (home) => { const at = path.join(home, 'sample/figma-design-system/snapshot'); seen = { home, components: fs.readdirSync(path.join(at, 'components')).length, face: fs.readFileSync(path.join(home, 'sample/styles/fonts.css'), 'utf8') }; return answer()(); } });
ok('the reader is given every component of the sample, its font served, in a temp folder that goes', seen.components === all && /@font-face/.test(seen.face) && !fs.existsSync(seen.home), seen);
ok('read the same twice, none is bad', bad().length === 0, bad());
record(repo, { chrome, read: answer({ tag: 'read differently the second time', button: 'not read' }) });
ok('one read differently and one not read are bad, no other', bad().join() === 'button,tag', bad());
ok('…each in the reading\'s own words, none of them "not recorded here"', whys().sort().join() === 'not read,read differently the second time', whys());
fs.mkdirSync(path.join(repo, 'tools/contract-editor/sample/components/later'));
ok('a component the kept answer does not name leaves the tree not measured, never good', unread());
fs.rmdirSync(path.join(repo, 'tools/contract-editor/sample/components/later'));
record(repo, { chrome, read: answer() });
const planted = (file, code) => { const at = path.join(repo, file), was = fs.readFileSync(at, 'utf8'); fs.writeFileSync(at, was + code); try { return unread(); } finally { fs.writeFileSync(at, was); } };
ok('a change to the reader is not measured until read again', planted('tools/component-contract/from-code-run.mjs', '\n// planted\n'));
ok('…and one to the sample', planted('tools/contract-editor/sample/components/tag/contract.json', '\n'));
ok('…and another Chrome', unread('Chrome/2'));
ok('…and undone, the answer stands', bad().length === 0, bad());
assert.throws(() => record(repo, { chrome, read: () => ({ status: 1, stdout: '', stderr: 'no browser' }) }), /did not finish, nothing kept: no browser/);
ok('a double reading that did not finish is an error, never an answer', bad().length === 0);
const names = fs.readdirSync(path.join(repo, 'tools/contract-editor/sample/components'));
assert.throws(() => record(repo, { chrome, read: () => { const r = answer(Object.fromEntries(names.map((c) => [c, 'not read'])))(); return { ...r, stdout: `${names.map((c) => `${c}: not read — ${c}: no design\n`).join('')}${r.stdout}` }; } }), /^Error: not measured: none of the \d+ components was read, nothing kept: not read: \S+: no design$/);
ok('a reading in which every component broke is not measured, its cause said, never kept as every one bad', bad().length === 0, bad());
{ const reader = path.join(repo, 'tools/component-contract/eval.mjs'), was = fs.readFileSync(reader, 'utf8'), keeps = () => fs.readdirSync(path.join(TMP, 'kept/reads-twice')).length, n = keeps(); let why = '';
  fs.writeFileSync(reader, `${was}\n// one state`);
  try { record(repo, { chrome, read: () => { fs.writeFileSync(reader, `${was}\n// another`); return answer()(); } }); } catch (e) { why = e.message; }
  ok('a reader that changed while it read keeps no answer, for what it was or for what it is', /changed in .* while it was read, nothing kept/.test(why) && keeps() === n && unread(), why); fs.writeFileSync(reader, was); }
ok('one not read keeps the cause the reading gave', saidBy('a: not read — a: no face\n  a: not read\nx self, read twice: 1 of 2 the same both times', ['a', 'b'])?.a === 'not read: a: no face');
ok('a total that is not the components named is no answer', saidBy('x self, read twice: 2 of 2 the same both times', ['a', 'b', 'c']) === null && saidBy('x self, read twice: 1 of 2 the same both times', ['a', 'b']) === null);
fs.rmSync(path.join(repo, 'tools/contract-editor/sample/components'), { recursive: true }); fs.mkdirSync(path.join(repo, 'tools/contract-editor/sample/components'));
assert.throws(() => itemsOf(repo, chrome), /holds no component/);
ok('a sample with no component is an error, never "0 of 0"', true);
passed();
