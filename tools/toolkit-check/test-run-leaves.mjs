// run-leaves.mjs: a suite's write to the tree or the home folder is counted, and a temp folder nothing removes; none else.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { leaves, shellFolders, tempFolders } from './run-leaves.mjs';
import { scratchRepo } from '../shared/scratch-repo.mjs';

let n = 0;
const ok = (name, is, why = '') => { assert.ok(is, `${name}${why ? `: ${why}` : ''}`); n++; };
const left = (text) => tempFolders(text).filter((f) => f.left).map((f) => f.name).join(' ');
const MK = (name) => `fs.mkdtempSync(path.join(os.tmpdir(), '${name}-'))`; // not-shared: a fixture

for (const [name, text] of [
  ['its own name', `const d = ${MK('a')}; fs.rmSync(d, { recursive: true });`], // not-shared: a fixture
  ['a name for the real path', `const d = fs.realpathSync(${MK('a')}), e = d; fs.rmSync(e, { recursive: true });`], // not-shared: a fixture
  ['the native real path', `const d = fs.realpathSync.native(${MK('a')}); fs.rmSync(d, { recursive: true });`], // not-shared: a fixture
  ['a list emptied at the end', `const made = []; const mk = () => { const d = ${MK('a')}; made.push(d); return d; }; mk(); for (const d of made) fs.rmSync(d, { recursive: true });`], // not-shared: a fixture
  ['a list walked by forEach', `const made = [${MK('a')}]; made.forEach((d) => fs.rmSync(d, { recursive: true }));`], // not-shared: a fixture
  ['the caller of the function that made it', `function mk() { return ${MK('a')}; } const d = mk(); fs.rmSync(d, { recursive: true });`], // not-shared: a fixture
  ['a function it is handed to', `const drop = (d) => fs.rmSync(d, { recursive: true }); drop(${MK('a')});`], // not-shared: a fixture
  ['a key of what a function gives', `const mk = () => { const root = ${MK('a')}; return { root, x: 1 }; }; const { root: r } = mk(); fs.rmSync(r, { recursive: true });`], // not-shared: a fixture
  ['the environment', `process.env.X = ${MK('a')}; fs.rmSync(process.env.X, { recursive: true });`], // not-shared: a fixture
  ['the folder a file in it stands in', `const f = path.join(${MK('a')}, 'x.json'); fs.rmSync(path.dirname(f), { recursive: true });`], // not-shared: a fixture
  ['the temp folder it was made in', `const d = ${MK('a')}; const e = fs.mkdtempSync(path.join(d, 'b-')); fs.rmSync(d, { recursive: true });`], // not-shared: a fixture
  ['promises', `const d = await fs.mkdtemp(path.join(os.tmpdir(), 'a-')); await fs.rm(d, { recursive: true });`], // not-shared: a fixture
  ["the shell's rm", `const d = ${MK('a')}; execFileSync('rm', ['-rf', d]);`],
]) ok(`removed by ${name}`, left(text) === '', left(text));
for (const [name, text] of [
  ['nothing removes it', `const d = ${MK('a')};`],
  ['a call it is handed straight to', `build(${MK('a')});`],
  ['only a file in it is removed', `const d = ${MK('a')}; fs.rmSync(path.join(d, 'x'));`], // not-shared: a fixture
  ['only a file named inside a string of it', `const d = ${MK('a')}; fs.rmSync(\`\${d}/x\`);`], // not-shared: a fixture
  ['another of the same name is removed', `{ const d = ${MK('a')}; } { const d = ${MK('b')}; fs.rmSync(d, { recursive: true }); }`], // not-shared: a fixture
  ['the removal is a comment, or a text', `const d = ${MK('a')}; // fs.rmSync(d)\nconst s = 'fs.rmSync(d)';`], // not-shared: a fixture
  ['the folder over it is removed by a path, its parent not made here', `const d = ${MK('a')}; fs.rmSync(path.dirname(d));`], // not-shared: a fixture
  ['another key of the same object is removed', `const o = { a: ${MK('a')}, b: ${MK('b')} }; fs.rmSync(o.b, { recursive: true });`], // not-shared: a fixture
]) ok(`left when ${name}`, left(text) === 'a-', left(text));
const FIX = "path.join(os.tmpdir(), 'kept')";
for (const [name, text, is] of [
  ['a file written under a fixed name', `fs.writeFileSync(${FIX}, '');`, 'kept'], // not-shared: a fixture
  ['a cache folder, by a name and a file made in it', `const C = ${FIX}; const f = path.join(C, key); fs.renameSync(x, f);`, 'kept'], // not-shared: a fixture
  ['the temp folder held in a name, the text built', "const t = fs.realpathSync(os.tmpdir()); fs.appendFileSync(`${t}/log-${id}.txt`, x);", 'log-*.txt'], // not-shared: a fixture
  ['one a function gives', `const at = () => process.env.X || ${FIX}; fs.mkdirSync(at());`, 'kept'], // not-shared: a fixture
  ['one opened to write', `const fd = fs.openSync(${FIX}, 'a');`, 'kept'], // not-shared: a fixture
]) ok(`left: ${name}`, left(text) === is, left(text));
for (const [name, text, all] of [
  ['one removed again', `const f = ${FIX}; fs.writeFileSync(f, ''); fs.rmSync(f);`, 1], // not-shared: a fixture
  ['one only read', `fs.readFileSync(${FIX}); fs.openSync(${FIX}, 'r');`, 0],
  ['one only removed', `fs.rmSync(${FIX});`, 0], // not-shared: a fixture
]) ok(`not left: ${name}`, left(text) === '' && tempFolders(text).length === all, JSON.stringify(tempFolders(text)));
ok('a folder pushed into its own list ends', left(`let l = [${MK('a')}]; l = [l]; l = path.join(l, 'x');`) === 'a-');
ok('a shell folder removed, and one that is not', shellFolders('D=$(mktemp -d)\ntrap \'rm -rf "$D"\' EXIT\nE="$(mktemp -d)"\nrm "$E/x"\n# rm -rf $E').map((f) => `${f.name}${f.left}`).join() === 'Dfalse,Etrue');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'run-leaves-'));
try {
  const { put, git } = scratchRepo(root);
  const at = (f) => { git('add', '-A'); return leaves(root).filter((i) => i.file === f && i.bad).map((i) => i.what).join(); };
  git('init', '-q'); // not-shared: scratchRepo's git, in the temp folder above
  assert.throws(() => leaves(root), /no suite read/); n++;
  put('t/test-tree.mjs', "const ROOT = path.resolve(import.meta.dirname, '..');\nfs.writeFileSync(path.join(ROOT, 'x.json'), '');\n"); // not-shared: a fixture
  put('t/test-home.mjs', "fs.writeFileSync(path.join(os.homedir(), '.x'), '');\n"); // not-shared: a fixture
  put('t/test-temp.mjs', `const d = ${MK('a')};\nfs.writeFileSync(path.join(d, 'x'), '');\n`); // not-shared: a fixture
  put('t/test-clean.mjs', `const d = ${MK('a')};\nfs.writeFileSync(path.join(d, 'x'), '');\nfs.rmSync(d, { recursive: true });\n`); // not-shared: a fixture
  put('t/tool.mjs', `const d = ${MK('b')};\n`);
  ok('a suite that writes the tree is counted for that alone', at('t/test-tree.mjs') === 'writes the tree', at('t/test-tree.mjs'));
  ok('one that writes the home folder is', at('t/test-home.mjs') === 'writes the home folder', at('t/test-home.mjs'));
  ok('one that leaves a temp folder is', at('t/test-temp.mjs') === 'the temp folder a-', at('t/test-temp.mjs'));
  ok('one that writes only its own folder and removes it is not', at('t/test-clean.mjs') === '', at('t/test-clean.mjs'));
  ok("a tool's temp folder is counted, its writes are not", at('t/tool.mjs') === 'the temp folder b-', at('t/tool.mjs'));
  // a path another file's function makes of the folder, and a removal another file does, are followed there
  put('t/lib.cjs', "function paths(root) { const out = {}; for (const k of ['x', 'y']) out[k] = path.resolve(root, k); return out; }\nconst drop = (d) => fs.rmSync(d, { recursive: true });\nconst look = (d) => fs.readdirSync(d);\nmodule.exports = { paths, drop, look };\n"); // not-shared: a fixture
  const TAKES = "import { createRequire } from 'node:module';\nconst require = createRequire(import.meta.url);\nconst lib = require('./lib.cjs'), { drop: away, look } = require('./lib.cjs');\n";
  for (const [name, text, is] of [
    ['removed by a path another file made of it', `const P = lib.paths(${MK('a')}); fs.rmSync(path.dirname(P.x), { recursive: true });`, ''], // not-shared: a fixture
    ['removed by a function of another file', `const d = ${MK('a')}; away(d);`, ''],
    ['left when only a file another file named in it is removed', `const P = lib.paths(${MK('a')}); fs.rmSync(P.x);`, 'the temp folder a-'], // not-shared: a fixture
    ['left when the other file only reads it', `const d = ${MK('a')}; look(d);`, 'the temp folder a-'],
    ['left when the other file has no such function', `const d = ${MK('a')}; lib.gone(d);`, 'the temp folder a-'],
  ]) { put('t/test-far.mjs', TAKES + text + '\n'); ok(`${name}`, at('t/test-far.mjs') === is, at('t/test-far.mjs')); }
  fs.rmSync(path.join(root, 't/test-far.mjs')); fs.rmSync(path.join(root, 't/lib.cjs'));
  put('t/fixed.mjs', "const f = path.join(os.tmpdir(), 'kept.json'); fs.writeFileSync(f, ''); console.log('kept.json');\n"); git('add', '-A'); // not-shared: a fixture
  ok('a fixed name says the whole path its file writes, so the name alone, still there, is no fault hidden', leaves(root).find((i) => i.file === 't/fixed.mjs').text === "path.join(os.tmpdir(), 'kept.json')");
  fs.rmSync(path.join(root, 't/fixed.mjs')); git('add', '-A'); // not-shared: scratchRepo's git, in the temp folder above
  const run = spawnSync(process.execPath, [fileURLToPath(new URL('./run-leaves.mjs', import.meta.url)), '--count', '--root', root], { encoding: 'utf8' });
  ok('a temp folder says the name its file holds, so one moved with its code is not a fault let go', leaves(root).find((i) => i.file === 't/tool.mjs' && /temp folder/.test(i.what)).text === 'b-');
  ok('the count is said', run.stdout === '4 of 11\n', run.stdout + run.stderr);
} finally { fs.rmSync(root, { recursive: true, force: true }); }
console.log(`${n} passed`);
