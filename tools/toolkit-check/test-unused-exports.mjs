// unused-exports.mjs: each way to export is an item, each way to take one is seen, and a name merely said is not.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { exportsOf, unused } from './unused-exports.mjs';
import { code } from './strip.mjs';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'unused-exports-'));
let n = 0;
const ok = (name, is, why = '') => { assert.ok(is, `${name}${why ? `: ${why}` : ''}`); n++; };
const names = (src) => [...exportsOf(src).keys()].join();
const tree = (files) => {
  fs.rmSync(root, { recursive: true, force: true }); fs.mkdirSync(root);
  execFileSync('git', ['init', '-q', root]);
  for (const [f, text] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); fs.writeFileSync(path.join(root, f), text); }
  execFileSync('git', ['-C', root, 'add', '-A']);
};
const left = (files) => { tree(files); return unused(root).filter((i) => i.bad).map((i) => i.what).join(); };
const AB = 'export const a = 1;\nexport function b() {}\n';
try {
  for (const [src, want] of [
    [AB, 'a,b'], ['export async function f() {}\nexport class K {}\nexport function* g() {}', 'f,K,g'],
    ['export const a = [1, 2], b = { c: 1, d: 2 };\nexport let z', 'a,b,z'],
    ['export const a = 1\nconst b = 2, c = 3\n', 'a'], ['export const f = (x, y) =>\n  x, g = 2;', 'f,g'],
    ['export const { a, b: c, ...d } = o;', 'a,c,d'], ['const x = 1, y = 2;\nexport { x, y as z };', 'x,z'],
    ["export { p, q as r } from './o.mjs';\nexport * as N from './o.mjs';", 'p,r,N'], ['export default 1;', 'default'],
    ['module.exports = { a, b: 2, c() {}, async d() {} };\nmodule.exports.e = 1;', 'a,b,c,d,e'], ['exports.a = 1;', 'a'],
    ['module.exports = function f() {};', 'module.exports'],
    // a module copied into a script hands its names to the `module` declared beside it; the script's own still count
    ['const L = (() => { const module = { exports: {} };\nconst f = () => { return {}; };\nmodule.exports = { f };\nreturn module.exports; })();\nmodule.exports = { g };', 'g'],
    ['{ const module = 1;\nexports.real = 1; }', 'real'],
    ["const s = 'export const no = 1';\n// export const no2 = 1\nconst t = `\nexport const no3 = 1;\n`;", ''],
  ]) ok(`the exports of ${JSON.stringify(src)}`, names(src) === want, names(src));
  for (const [src, longer] of [['export const A = 1;', 'export const AB = 1;'], ['export function a() {}', 'export function ab() {}'], ['export const x = 1, A = 2;', 'export const x = 1, AB = 2;']])
    ok(`what is written of ${src} is in it, and not in a longer name's`, [...exportsOf(src)].every(([, t]) => src.includes(t)) && !longer.includes([...exportsOf(src).values()].at(-1)));
  const odd = "a = 'x\\'y'; /* c */ b = `t ${f('q')} \\` u`; r = /['\"]e/.test(z); // end\n";
  ok('the code with its strings blank lines up with the code', code(odd, { blank: true }).length === code(odd).length && !/[xytuq]|e\//.test(code(odd, { blank: true }).replace(/test/, '')), code(odd, { blank: true }));

  for (const [how, by] of [
    ['a named import', "import { b } from './m.mjs';"], ['a renamed one', "import { b as c } from './m.mjs';"],
    ['a namespace, by its member', "import * as M from './m.mjs';\nM.b();"], ['a namespace, taken apart', "import * as M from './m.mjs';\nconst { b } = M;"],
    ['an awaited import, taken apart', "const { b: x } = await import('./m.mjs');"],
    ['an awaited import, by its member', "(await import('./m.mjs')).b();"], ['a then', "import('./m.mjs').then(({ b }) => b());"], ['a then, by its member', "import('./m.mjs').then((m) => m.b());"],
    ['require', "const { b } = require('./m.mjs');"], ['a require by another name', "const req = createRequire(import.meta.url);\nreq('./m.mjs').b();"],
    ['a path joined', "const { b } = await import(path.join(ROOT, 'sub', '..', 'm.mjs'));"], ['a path in a constant', "const M = path.join(HERE, 'm.mjs');\nconst { b } = await import(pathToFileURL(M).href);"],
  ]) ok(`${how} takes that name alone`, left({ 'm.mjs': AB, 'user.mjs': by }) === 'a', `${by} → ${left({ 'm.mjs': AB, 'user.mjs': by })}`);
  for (const [how, by] of [
    ['a namespace handed on', "import * as M from './m.mjs';\nrun(M);"], ['a namespace spread', "import * as M from './m.mjs';\nconst x = { ...M };"],
    ['export *', "export * from './m.mjs';"], ['a module read by a name known at run time', 'const m = await import(`./${id}.mjs`);\nrun(m);'],
  ]) ok(`${how} takes every name`, left({ 'm.mjs': AB, 'user.mjs': by }) === '', left({ 'm.mjs': AB, 'user.mjs': by }));
  ok('a re-export takes that name, and is one of its own', left({ 'm.mjs': AB, 'user.mjs': "export { b as c } from './m.mjs';" }) === 'a,c');
  const LOAD = 'const load = (p) => import(pathToFileURL(join(ROOT, p)).href);\n';
  ok('a loader of its own takes what is taken off it', left({ 'sub/m.mjs': AB, 'user.mjs': `${LOAD}const { b } = await load('sub/m.mjs');` }) === 'a');
  ok('…from the path it is given, no other', left({ 'sub/m.mjs': AB, 'x.mjs': 'export const x = 1;', 'user.mjs': `${LOAD}const { a, b } = await load('x.mjs');` }) === 'a,b,x');
  ok('…over a list of paths', left({ 'sub/m.mjs': AB, 'x.mjs': 'export const x = 1;', 'user.mjs': `${LOAD}const [m, x] = await Promise.all(['sub/m.mjs', 'x.mjs'].map(load));` }) === '');
  ok('…and where another file imports it', left({ 'sub/m.mjs': AB, 'l.mjs': `export ${LOAD}`, 'x/user.mjs': "import { load } from '../l.mjs';\nconst { b } = await load('sub/m.mjs');" }) === 'a');
  ok('…and one written through another, not the whole folder', left({ 'sub/m.mjs': AB, 'sub/x.mjs': 'export const x = 1;', 'user.mjs': `${LOAD}const tool = (name) => load(join('sub', name));\nconst { b } = await tool('m.mjs');` }) === 'a,x');
  const RUN = (arg) => `const mod = { exports: {} };\nnew Function('module', 'host', fs.readFileSync(path.join(HERE, '..', 'code.js'), 'utf8'))(${arg}, host);\n`, CJS = 'module.exports = { a, b };';
  ok('a script run with a module of its own gives what is taken off that', left({ 'code.js': CJS, 't/test-c.mjs': `${RUN('mod')}const { b } = (mod.exports);` }) === 'a' && left({ 'code.js': CJS, 't/test-c.mjs': `${RUN('mod')}mod.exports.a();` }) === 'b');
  ok('…and nothing where none is, or it is another object', left({ 'code.js': CJS, 't/test-c.mjs': RUN('{ exports: {} }') }) === 'a,b' && left({ 'code.js': CJS, 't/test-c.mjs': `${RUN('mod')}const { a } = other.exports;` }) === 'a,b');
  ok('a test is a caller', left({ 'm.mjs': AB, 'test-m.mjs': "import { a, b } from './m.mjs';" }) === '');
  ok('a shell script and a page are read', left({ 'm.mjs': AB, 'bin/run': 'node -e "import(\'$ROOT/m.mjs\').then((m) => m.a())"\n', 'p.astro': "---\nimport { b } from './m.mjs';\n---\n<p>it's</p>" }) === '');
  for (const [how, files] of [
    ['its own file only', { 'm.mjs': 'export const a = 1;\nconsole.log(a);' }], ['a comment', { 'm.mjs': 'export const a = 1;', 'u.mjs': "// import { a } from './m.mjs'\nconst a = 2;" }],
    ['another module of the same name', { 'm.mjs': 'export const a = 1;', 'x/m.mjs': 'const q = 1;', 'x/u.mjs': "import { a } from './m.mjs';" }],
    ['an import of something else', { 'm.mjs': 'export const a = 1;', 'u.mjs': "import './m.mjs';\nconst a = 1;" }],
  ]) ok(`a name in ${how} is not taken`, left(files) === 'a', left(files));
  ok('what a host calls is no item', left({ 'm.mjs': 'export const u = 1;', 'vite.config.mjs': 'export default 1;', 'pnpmfile.cjs': 'module.exports = { hooks: {} };', 'site/package.json': '{"dependencies":{"astro":"5"}}', 'site/src/pages/a.js': 'export function GET() {}', 'other/src/pages/a.js': 'export function POST() {}' }) === 'u,POST');
  ok('vendored code is no item', left({ 'm.mjs': 'export const u = 1;', 'v/LICENSE': 'MIT', 'v/x.js': 'export const t = 1;' }) === 'u');
  tree({ 'a.md': 'x' });
  assert.throws(() => unused(root), /no export read/); n++;
  tree({ 'm.mjs': AB, 'u.mjs': "import { a } from './m.mjs';" });
  const run = spawnSync(process.execPath, [fileURLToPath(new URL('./unused-exports.mjs', import.meta.url)), '--count', '--root', root], { encoding: 'utf8' });
  ok('the count is said', run.stdout === '1 of 2\n', run.stdout + run.stderr);
} finally { fs.rmSync(root, { recursive: true, force: true }); }
console.log(`${n} passed`);
