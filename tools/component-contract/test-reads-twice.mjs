#!/usr/bin/env node
/*
 * node tools/component-contract/test-reads-twice.mjs — the count of reads-twice.mjs (toolkit-standard §D 0, B): what is
 * not read is bad, a double reading clears what it found the same and only that, and a change to the reader or the
 * sample puts it back. The double reading itself is stood in for: no browser, no measuring slot, no project.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
const TMP = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-reads-twice-'))), repo = path.join(TMP, 'repo');
process.on('exit', () => fs.rmSync(TMP, { recursive: true, force: true }));
process.env.TOOLKIT_LOCK_DIR = path.join(TMP, 'kept'); // where answers are kept; nothing here takes the lock
const { record, itemsOf, saidBy } = await import('./reads-twice.mjs');
let n = 0;
const ok = (name, cond, why = '') => { n++; assert.ok(cond, `${name}\n${JSON.stringify(why, null, 1)}`); console.log(`ok  ${name}`); };

execFileSync('git', ['clone', '-q', '--shared', ROOT, repo]);
const chrome = 'Chrome/1', bad = () => itemsOf(repo, chrome).filter((i) => i.bad).map((i) => i.file.split('/').at(-2)), all = itemsOf(repo, chrome).length;
const answer = (wrong = {}) => () => ({ status: 0, stderr: '', stdout: `${Object.entries(wrong).map(([c, w]) => `  ${c}: ${w}\n`).join('')}sample self, read twice: ${all - Object.keys(wrong).length} of ${all} the same both times\n` });

ok('every component is bad until it is read twice', all > 0 && bad().length === all, bad());
const whys = (c = chrome) => [...new Set(itemsOf(repo, c).filter((i) => i.bad).map((i) => i.why))];
ok('…and each says it is not recorded here, never that it reads differently', whys().length === 1 && /^not recorded here/.test(whys()[0]), whys());
const counted = spawnSync(process.execPath, [path.join(ROOT, 'tools/component-contract/reads-twice.mjs'), '--count', '--items', '--root', repo], { encoding: 'utf8' });
ok('…and the count says so beside its number, where principles.mjs hears it', counted.status === 0 && new RegExp(`^not recorded here: ${all} of ${all}`).test(counted.stderr), counted.stderr);
let seen;
record(repo, { chrome, read: (home) => { const at = path.join(home, 'sample/figma-design-system/snapshot'); seen = { home, components: fs.readdirSync(path.join(at, 'components')).length, face: fs.readFileSync(path.join(home, 'sample/styles/fonts.css'), 'utf8') }; return answer()(); } });
ok('the reader is given every component of the sample, its font served, in a temp folder that goes', seen.components === all && /@font-face/.test(seen.face) && !fs.existsSync(seen.home), seen);
ok('read the same twice, none is bad', bad().length === 0, bad());
record(repo, { chrome, read: answer({ tag: 'read differently the second time', button: 'not read' }) });
ok('one read differently and one not read are bad, no other', bad().join() === 'button,tag', bad());
ok('…each in the reading\'s own words, none of them "not recorded here"', whys().sort().join() === 'not read,read differently the second time', whys());
fs.mkdirSync(path.join(repo, 'tools/contract-editor/sample/components/later'));
ok('a component the kept answer does not name is not recorded here, never good', bad().join() === 'button,later,tag' && whys().some((w) => /^not recorded here/.test(w)), whys());
fs.rmdirSync(path.join(repo, 'tools/contract-editor/sample/components/later'));
record(repo, { chrome, read: answer() });
const planted = (file, code) => { const at = path.join(repo, file), was = fs.readFileSync(at, 'utf8'); fs.writeFileSync(at, was + code); try { return bad().length; } finally { fs.writeFileSync(at, was); } };
ok('a change to the reader puts every one back', planted('tools/component-contract/from-code-run.mjs', '\n// planted\n') === all);
ok('…and one to the sample', planted('tools/contract-editor/sample/components/tag/contract.json', '\n') === all);
ok('…and another Chrome', itemsOf(repo, 'Chrome/2').every((i) => i.bad));
ok('…and undone, the answer stands', bad().length === 0, bad());
assert.throws(() => record(repo, { chrome, read: () => ({ status: 1, stdout: '', stderr: 'no browser' }) }), /did not finish, nothing kept: no browser/);
ok('a double reading that did not finish is an error, never an answer', bad().length === 0);
ok('a total that is not the components named is no answer', saidBy('x self, read twice: 2 of 2 the same both times', ['a', 'b', 'c']) === null && saidBy('x self, read twice: 1 of 2 the same both times', ['a', 'b']) === null);
fs.rmSync(path.join(repo, 'tools/contract-editor/sample/components'), { recursive: true }); fs.mkdirSync(path.join(repo, 'tools/contract-editor/sample/components'));
assert.throws(() => itemsOf(repo, chrome), /holds no component/);
ok('a sample with no component is an error, never "0 of 0"', true);
console.log(`\n${n} passed`);
