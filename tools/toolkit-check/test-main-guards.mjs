#!/usr/bin/env node
// node tools/toolkit-check/test-main-guards.mjs — main-guards.mjs finds a guard that compares argv[1] as typed.
import assert from 'node:assert/strict';
import { unresolved, throwing, cutShort } from './main-guards.mjs';

let n = 0;
const ok = (name, cond) => { n++; assert.ok(cond, name); console.log('ok', name); };

ok('a guard comparing argv[1] through path.resolve is found', unresolved("x\nif (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {").join() === '2');
ok('one through a file:// URL is found', unresolved("if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {").length === 1);
ok('one through realpathSync is not', unresolved("if (process.argv[1] && fileURLToPath(import.meta.url) === realpathSync(process.argv[1])) {").length === 0);
ok('one matching the file name alone is not', unresolved("if (process.argv[1] && process.argv[1].endsWith('x.mjs')) {").length === 0);
ok('argv[1] read for another purpose is not', unresolved("const file = process.argv[1];").length === 0);
ok('a realpathSync of argv[1] outside a try is found; one inside a try is not',
  throwing("if (process.argv[1] && fileURLToPath(import.meta.url) === realpathSync(process.argv[1])) {").length === 1
  && throwing("if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return realpathSync(process.argv[1]); } catch { return null; } })()) {").length === 0);
ok('spaced, .native and ?? forms are found, and a try elsewhere on the line does not excuse one',
  throwing("if (realpathSync( process.argv[1] ) === x) {").length === 1 && throwing("if (realpathSync.native(process.argv[1]) === x) {").length === 1
  && throwing("if (realpathSync(process.argv[1] ?? '') === x) {").length === 1 && throwing("try { a() } catch { /* gone */ } if (realpathSync(process.argv[1]) === x) {").length === 1);
ok('a one-line guard that logs is still read; a try around another realpath does not excuse the argv one; the null fed to a call is found',
  throwing("if (realpathSync(process.argv[1]) === x) main().catch((e) => { console.error(e.message); });").length === 1
  && throwing("(() => { try { return realpathSync(fileURLToPath(import.meta.url)); } catch { return null; } })() === realpathSync(process.argv[1])").length === 1
  && throwing("const me = pathToFileURL((() => { try { return realpathSync(process.argv[1]); } catch { return null; } })()).href;").length === 1
  && throwing("if (x === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) main().catch((e) => console.error(e));").length === 0
  && throwing("if (u === (() => { try { return pathToFileURL(fs.realpathSync(process.argv[1])).href; } catch { return null; } })()) {").length === 0);
const cut = (text) => cutShort(text).join();
ok('a JSON answer printed and then an exit is found: beside it, past a condition, out of a try, through a name or a write', [
  'console.log(JSON.stringify(out, null, 2));\nprocess.exit(0);', 'console.log(JSON.stringify(out));\nif (bad) process.exit(1);', 'if (at) {\n  try { process.stdout.write(`${JSON.stringify(x)}\\n`); } finally { clear(); }\n  process.exit(0);\n}',
  'const text = JSON.stringify(x);\nif (json) console.log(text);\nelse { console.log("none"); }\nprocess.exit(1);', 'const f = () => { console.log(JSON.stringify(x)); process.exit(0); };', 'console.log(json ? JSON.stringify(x) : line(x));\nprocess.exit(1);'].every((t) => cut(t) !== ''));
ok('one awaited, ended by its exit code, returned after, or whose exit is in another function or branch is not', [
  'await answer(out);\nprocess.exit(0);', 'console.log(JSON.stringify(out));\nprocess.exitCode = 1;', 'function main() { if (json) { console.log(JSON.stringify(x)); return; }\n  process.exit(1); }',
  'go().then((v) => console.log(JSON.stringify(v)), (e) => { console.error(e); process.exit(1); });', 'if (json) console.log(JSON.stringify(x)); else process.exit(1);', 'process.stdout.write(JSON.stringify(x), () => process.exit(0));', 'console.log("done");\nprocess.exit(0);', 'for (const r of rows) console.log(`${r.at}: ${JSON.stringify(r.now)}`);\nprocess.exit(1);'].every((t) => cut(t) === ''));
ok('…and so is one whose exit is in a finally, after the switch or loop it is in, or in the case it falls into, and JSON assigned late or joined', [
  'try { console.log(JSON.stringify(x)); } finally { process.exit(0); }', 'try { console.log(JSON.stringify(x)); return; } finally { process.exit(0); }', 'switch (a) { case 1: console.log(JSON.stringify(x)); break; default: }\nprocess.exit(0);',
  'switch (a) { case 1: { console.log(JSON.stringify(x)); } case 2: process.exit(0); }', 'for (const x of xs) { console.log(JSON.stringify(x)); continue; }\nprocess.exit(0);', 'let t; t = JSON.stringify(x);\nconsole.log(t);\nprocess.exit(0);', "let t = ''; t += JSON.stringify(x);\nconsole.log(t);\nprocess.exit(0);",
  "console.log([JSON.stringify(a), JSON.stringify(b)].join('\\n'));\nprocess.exit(0);", "console.log(xs.map((x) => JSON.stringify(x)).join('\\n'));\nprocess.exit(0);"].every((t) => cut(t) !== '' || console.log('not found:', t)));
ok('…and so is one after a line end, one written with its encoding, one by console.info, and an answer nothing awaits', [
  "process.stdout.write('\\n' + JSON.stringify(x));\nprocess.exit(0);", "process.stdout.write(JSON.stringify(x), 'utf8');\nprocess.exit(0);", 'console.info(JSON.stringify(x));\nprocess.exit(0);', 'answer(x);\nprocess.exit(0);'].every((t) => cut(t) !== '' || console.log('not found:', t))
  && cut("console.log('at: ' + JSON.stringify(x));\nprocess.exit(0);") === '' && cut("process.stdout.write(JSON.stringify(x), 'utf8', () => process.exit(0));") === '');
ok('…while one returned inside the switch, an exit in another case, a finally with none, and words joined are not', [
  'function f() { switch (a) { case 1: console.log(JSON.stringify(x)); return; }\n  process.exit(0); }', 'switch (a) { case 1: console.log(JSON.stringify(x)); break; case 2: process.exit(1); }', 'try { console.log(JSON.stringify(x)); } finally { clear(); }',
  "let u = ''; u = u + 'x'; const y = JSON.stringify(1);\nconsole.log(u);\nprocess.exit(0);", "let t; t = 'done';\nconsole.log(t);\nprocess.exit(0);", "console.log(xs.map((x) => `${x.at}: ${JSON.stringify(x)}`).join('\\n'));\nprocess.exit(0);"].every((t) => cut(t) === '' || console.log('found:', t)));
console.log(`${n}/${n} passed`);
