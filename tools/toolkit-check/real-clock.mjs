#!/usr/bin/env node
/*
 * Tests that read the real clock where the code they test takes its time as an argument (toolkit-standard §D 0, §D 10): such
 * a test lands green and fails weeks later on a date (2026-12-21, test-loose-ends: a warning window passed at midnight).
 *
 *   node tools/toolkit-check/real-clock.mjs                       each one: its file, line and the function that takes a time
 *   node tools/toolkit-check/real-clock.mjs --count [--items] [--root <dir>]   how many test files hold one, of all
 *
 * Read from syntax trees: a test file is counted when it calls Date.now() or new Date() with no argument and imports,
 * by a relative path, a module that exports a function with a parameter named now, clock or at, alone or in an options
 * object. Its faults are those calls. A test that reads the clock only to time itself is counted too: passing the time it
 * read is the fix, or the count says it. What code and tests are is loose-ends.json's `files`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { counting, countRoot, sayCount } from '../shared/count.mjs';
import { scopesOf } from '../shared/scopes.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FILES = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/claude-hooks/loose-ends.json'), 'utf8')).files;
const CODE = new RegExp(FILES.code), TEST = new RegExp(FILES.test), JS = /\.[mc]?js$/;
const TIME = new Set(['now', 'clock', 'at']);

const takesTime = (p) => !p ? false : p.type === 'Identifier' ? TIME.has(p.name) : p.type === 'AssignmentPattern' ? takesTime(p.left)
  : p.type === 'ObjectPattern' ? p.properties.some((q) => q.type === 'ObjectProperty' && q.key.type === 'Identifier' && TIME.has(q.key.name)) : false;
const isFn = (n) => n && /Function/.test(n.type);

/* A module's exported functions that take a time → their names. */
export function timed(text) {
  const out = [];
  for (const s of scopesOf(text).ast.body) {
    if (s.type !== 'ExportNamedDeclaration' || !s.declaration) continue;
    const d = s.declaration;
    if (d.type === 'FunctionDeclaration' && d.params.some(takesTime)) out.push(d.id.name);
    if (d.type === 'VariableDeclaration') for (const v of d.declarations) if (isFn(v.init) && v.init.params.some(takesTime)) out.push(v.id.name);
  }
  return out;
}
/* A test's reads of the real clock → [line], and the relative modules it imports → [specifier]. */
export function clockReads(text) {
  const { ast, all } = scopesOf(text), reads = [], imports = [];
  const line = (n) => text.slice(0, n.start).split('\n').length;
  for (const s of ast.body) if (s.type === 'ImportDeclaration' && s.source.value.startsWith('.')) imports.push(s.source.value);
  for (const n of all) {
    if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && n.callee.object.name === 'Date' && n.callee.property.name === 'now' && !n.arguments.length) reads.push(line(n));
    if (n.type === 'NewExpression' && n.callee.name === 'Date' && !n.arguments.length) reads.push(line(n));
    if (n.type === 'CallExpression' && n.callee.type === 'Import' && n.arguments[0]?.type === 'StringLiteral' && n.arguments[0].value.startsWith('.')) imports.push(n.arguments[0].value);
  }
  return { reads, imports };
}

function read(root) {
  const tracked = execFileSync('git', ['-C', root, 'ls-files', '-z'], { encoding: 'utf8', maxBuffer: 1 << 26 }).split('\0').filter((f) => f && fs.existsSync(path.join(root, f)));
  const tests = tracked.filter((f) => TEST.test(f) && CODE.test(f) && JS.test(f) && !/(^|\/)fixtures?\//.test(f)), cache = new Map(), items = [];
  const timedIn = (f) => { if (!cache.has(f)) { let t = []; try { t = timed(fs.readFileSync(path.join(root, f), 'utf8')); } catch { t = []; } cache.set(f, t); } return cache.get(f); };
  for (const file of tests) {
    const { reads, imports } = clockReads(fs.readFileSync(path.join(root, file), 'utf8'));
    const fns = reads.length ? imports.map((s) => path.posix.normalize(path.posix.join(path.posix.dirname(file), s))).filter((f) => fs.existsSync(path.join(root, f)) && JS.test(f)).flatMap((f) => timedIn(f).map((n) => `${f}:${n}`)) : [];
    items.push({ file, bad: fns.length ? reads.length : 0, ...(fns.length && { at: reads.map((l) => `${file}:${l} beside ${fns[0]}`) }) });
  }
  if (!items.length) throw new Error(`no test was read under ${root}`);
  return items;
}

const isMain = (() => { try { return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } })();
if (isMain) {
  const items = read(countRoot(ROOT));
  if (counting()) sayCount(items);
  else { const bad = items.filter((i) => i.bad); console.log([...bad.flatMap((i) => i.at), `${bad.length} of ${items.length} test files read the real clock beside a function that takes a time`].join('\n')); }
}
