#!/usr/bin/env node
/*
 * Tests that set a fixed date against the real clock where the code they test takes its time as an argument (toolkit-standard
 * §D 0, §D 10): such a test lands green and fails weeks later on a date (2026-12-21, 7ffd34a27: a warning window passed at midnight).
 *
 *   node tools/toolkit-check/real-clock.mjs                       each one: its file, line and the function that takes a time
 *   node tools/toolkit-check/real-clock.mjs --count [--items] [--root <dir>]   how many test files hold one, of all
 *
 * Read from syntax trees. A test reads the real clock where it calls Date.now() or new Date() with no argument, or calls a
 * function it imports by a relative path that takes a time (a parameter named now, clock or at, alone or in an options object)
 * and leaves that time out. Such a read is a fault where the same test(…) or it(…) block (else the file) holds a date literal:
 * a string that begins with an ISO date, or new Date(…) or Date.parse(…) with an argument. A read with no date beside it
 * (a timer, a time measured from now) is none. What code and tests are is loose-ends.json's `files`.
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
const TIME = new Set(['now', 'clock', 'at']), ISO = /^\d{4}-\d{2}-\d{2}/;

// a parameter that takes a time → { key } for an option, {} for the parameter itself, or null
const timeOf = (p) => !p ? null : p.type === 'Identifier' ? (TIME.has(p.name) ? {} : null) : p.type === 'AssignmentPattern' ? timeOf(p.left)
  : p.type === 'ObjectPattern' ? ((q) => (q ? { key: q.key.name } : null))(p.properties.find((q) => q.type === 'ObjectProperty' && q.key.type === 'Identifier' && TIME.has(q.key.name))) : null;
const isFn = (n) => n && /Function/.test(n.type);

/* A module's exported functions that take a time → Map(name → { i, key? }). */
export function timed(text) {
  const out = new Map(), add = (name, params) => { const i = params.findIndex((p) => timeOf(p)); if (i >= 0) out.set(name, { i, ...timeOf(params[i]) }); };
  for (const s of scopesOf(text).ast.body) {
    if (s.type !== 'ExportNamedDeclaration' || !s.declaration) continue;
    const d = s.declaration;
    if (d.type === 'FunctionDeclaration') add(d.id.name, d.params);
    if (d.type === 'VariableDeclaration') for (const v of d.declarations) if (isFn(v.init)) add(v.id.name, v.init.params);
  }
  return out;
}

/* A test's reads of the real clock set beside a date → [{ line, why }]. `timedOf(specifier)`: that module's timed(), or an empty Map. */
export function clockFaults(text, timedOf) {
  const { ast, all, up } = scopesOf(text), out = [];
  const takes = new Map(); // local name → { i, key?, from }
  for (const s of ast.body) if (s.type === 'ImportDeclaration' && s.source.value.startsWith('.')) {
    const t = timedOf(s.source.value);
    for (const sp of s.specifiers) if (sp.type === 'ImportSpecifier' && t.has(sp.imported.name ?? sp.imported.value)) takes.set(sp.local.name, { ...t.get(sp.imported.name ?? sp.imported.value), from: `${s.source.value}:${sp.imported.name}` });
  }
  const isDate = (n) => (n.type === 'StringLiteral' && ISO.test(n.value)) || (n.type === 'TemplateLiteral' && ISO.test(n.quasis[0].value.cooked))
    || (n.type === 'NewExpression' && n.callee.name === 'Date' && n.arguments.length > 0) || (n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && n.callee.object.name === 'Date' && n.callee.property.name === 'parse' && n.arguments.length > 0);
  const blockOf = (n) => { for (let p = up.get(n); p; p = up.get(p)) if (isFn(p) && up.get(p)?.type === 'CallExpression' && ['test', 'it'].includes(up.get(p).callee.name)) return p; return ast; };
  const dated = new Map(), hasDate = (b) => { if (!dated.has(b)) { let yes = false; (function walk(n) { if (yes || !n || typeof n.type !== 'string') return; if (isDate(n)) { yes = true; return; } for (const [k, v] of Object.entries(n)) if (!/^(loc|extra|.*Comments)$/.test(k)) for (const c of Array.isArray(v) ? v : [v]) if (c && typeof c.type === 'string') walk(c); })(b); dated.set(b, yes); } return dated.get(b); };
  const left = (n, t) => { const a = n.arguments[t.i]; if (!('key' in t)) return !a; if (!a) return true; return a.type === 'ObjectExpression' && !a.properties.some((p) => p.type === 'SpreadElement' || (p.key && (p.key.name ?? p.key.value) === t.key)); };
  for (const n of all) {
    let why = null;
    if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && n.callee.object.name === 'Date' && n.callee.property.name === 'now' && !n.arguments.length) why = 'Date.now()';
    else if (n.type === 'NewExpression' && n.callee.name === 'Date' && !n.arguments.length) why = 'new Date()';
    else if (n.type === 'CallExpression' && n.callee.type === 'Identifier' && takes.has(n.callee.name) && left(n, takes.get(n.callee.name))) why = `${takes.get(n.callee.name).from} with no ${takes.get(n.callee.name).key || 'time'}`;
    if (!why) continue;
    if (why.startsWith('Date') || why.startsWith('new')) { if (!takes.size) continue; }
    if (hasDate(blockOf(n))) out.push({ line: n.loc.start.line, why });
  }
  return out;
}

function read(root) {
  const tracked = execFileSync('git', ['-C', root, 'ls-files', '-z'], { encoding: 'utf8', maxBuffer: 1 << 26 }).split('\0').filter((f) => f && fs.existsSync(path.join(root, f)));
  const tests = tracked.filter((f) => TEST.test(f) && CODE.test(f) && JS.test(f) && !/(^|\/)fixtures?\//.test(f)), cache = new Map(), items = [];
  const timedIn = (f) => { if (!cache.has(f)) { let t = new Map(); try { if (JS.test(f) && fs.existsSync(path.join(root, f))) t = timed(fs.readFileSync(path.join(root, f), 'utf8')); } catch { t = new Map(); } cache.set(f, t); } return cache.get(f); };
  for (const file of tests) {
    const faults = clockFaults(fs.readFileSync(path.join(root, file), 'utf8'), (s) => timedIn(path.posix.normalize(path.posix.join(path.posix.dirname(file), s))));
    items.push({ file, bad: faults.length, ...(faults.length && { at: faults.map((f) => `${file}:${f.line} ${f.why}`) }) });
  }
  if (!items.length) throw new Error(`no test was read under ${root}`);
  return items;
}

const isMain = (() => { try { return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } })();
if (isMain) {
  const items = read(countRoot(ROOT));
  if (counting()) sayCount(items);
  else { const bad = items.filter((i) => i.bad); console.log([...bad.flatMap((i) => i.at), `${bad.length} of ${items.length} test files set a date against the real clock beside a function that takes a time`].join('\n')); }
}
