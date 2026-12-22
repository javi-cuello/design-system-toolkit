#!/usr/bin/env node
/*
 * Tests that ask what a tool's source says, not what the tool does (toolkit-standard §D 0): a yes or no about the text of
 * a tracked code file, which holds while the tool is broken and falls when it is only reworded.
 *
 *   node tools/toolkit-check/source-matches.mjs            each one: its file, line and the file whose text it asks of
 *   node tools/toolkit-check/source-matches.mjs --unread   each read of this repo it could not judge
 *   node tools/toolkit-check/source-matches.mjs --count [--items] [--root <dir>]   how many test files hold one, of all
 *
 * Read from each test's syntax tree, never from its wording: a path is followed through join, resolve, new URL, names and
 * one-line helpers to the file it names, and that file's text through the calls that keep it text. A question is .test,
 * .includes, .startsWith, .endsWith, assert.match and its opposite, a comparison, or .match, .exec, .search and .indexOf
 * where only their truth is used. Text cut out of a source and then run is no question: its result is what is tested.
 * What code and tests are is loose-ends.json's `files`. Not opened, and said on stderr: the tests in another language
 * than JavaScript, and each read whose path cannot be followed (a list of files, a path made as it runs).
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { counting, countRoot, sayCount } from '../shared/count.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { parse } = createRequire(path.join(ROOT, 'tools/docs-site/package.json'))('@babel/parser');
const FILES = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/claude-hooks/loose-ends.json'), 'utf8')).files;
const CODE = new RegExp(FILES.code), TEST = new RegExp(FILES.test), JS = /\.[mc]?js$/;

const ASKS = new Set(['includes', 'startsWith', 'endsWith']), FINDS = new Set(['match', 'search', 'indexOf']);
const KEEPS = new Set(['replace', 'replaceAll', 'slice', 'substring', 'trim', 'trimStart', 'trimEnd', 'toString', 'toLowerCase', 'toUpperCase', 'split', 'join', 'at', 'concat', 'filter', 'map']);
const NEST = 12; // how deep a name is followed through others: chosen 2026-12-23, past any chain the tests hold

/* One test's questions of a source → { asks: [{ line, of }], unread }. `isSource(file)`: a tracked code file that is no test. */
export function asksOf(text, file, isSource) {
  const ast = parse(text, { sourceType: 'unambiguous', allowReturnOutsideFunction: true, allowAwaitOutsideFunction: true, errorRecovery: true, plugins: ['importAttributes'] }).program;
  const asks = [], unread = new Map(), names = new WeakMap(), up = new WeakMap();
  const kids = (n) => Object.entries(n).flatMap(([k, v]) => (['loc', 'leadingComments', 'trailingComments', 'innerComments', 'extra'].includes(k) ? [] : Array.isArray(v) ? v : [v])).filter((v) => v && typeof v.type === 'string');
  const isScope = (n) => /Function|^Program$|^BlockStatement$|^For/.test(n.type);
  // every name where it is declared: its value's node, or null for one written twice, taken apart or handed in
  const scopeOf = (n) => { while (n && !names.has(n)) n = up.get(n); return n; };
  const declare = (n, name, value) => { const m = names.get(n); m.set(name, m.has(name) ? null : value); };
  const bound = (p) => (!p ? [] : p.type === 'Identifier' ? [p.name] : kids(p).flatMap(bound));
  const all = [];
  (function walk(n, parent) { if (parent) up.set(n, parent); if (isScope(n)) names.set(n, new Map()); all.push(n); for (const k of kids(n)) walk(k, n); })(ast, null);
  for (const n of all) {
    if (n.type === 'VariableDeclarator') { if (n.id.type === 'Identifier') declare(scopeOf(n), n.id.name, n.init); else for (const b of bound(n.id)) declare(scopeOf(n), b, null); }
    if (n.type === 'FunctionDeclaration' && n.id) declare(scopeOf(up.get(n)), n.id.name, n);
    if (/Function/.test(n.type)) for (const p of n.params) for (const b of bound(p)) declare(n, b, null);
    if (/^Import.*Specifier$/.test(n.type)) declare(ast, n.local.name, null);
  }
  for (const n of all) if (n.type === 'AssignmentExpression' && n.left.type === 'Identifier') { let s = scopeOf(n); while (s && !names.get(s).has(n.left.name)) s = scopeOf(up.get(s)); if (s) names.get(s).set(n.left.name, null); }

  const HERE = path.posix.dirname(file);
  const nameOf = (c) => (c.type === 'Identifier' ? c.name : c.type === 'MemberExpression' && !c.computed ? c.property.name : '');
  // what a node is: { at: a repo path }, { url }, { say: a plain string }, { of: the file whose text it is }, or null
  function val(n, env, deep = 0) {
    if (!n || deep > NEST) return null;
    const v = (x, e = env) => val(x, e, deep + 1);
    const place = (x) => (x && ('at' in x ? x.at : null));
    const joined = (parts) => { if (!parts.length || parts.some((p) => !p || !('at' in p || 'say' in p))) return null; const base = place(parts[0]); if (base === null) return null; return { at: path.posix.normalize(path.posix.join(base, ...parts.slice(1).map((p) => p.say ?? p.at))) }; };
    switch (n.type) {
      case 'StringLiteral': return { say: n.value };
      case 'TemplateLiteral': {
        const bits = n.quasis.flatMap((q, i) => [{ say: q.value.cooked }, ...(n.expressions[i] ? [v(n.expressions[i])] : [])]);
        const of = bits.find((b) => b?.of); if (of) return of;
        if (bits.some((b) => !b || !('say' in b || 'at' in b))) return null;
        const first = bits.find((b) => b.say !== ''), whole = bits.map((b) => b.say ?? b.at).join('');
        return first && 'at' in first ? { at: path.posix.normalize(whole) } : { say: whole };
      }
      case 'BinaryExpression': { if (n.operator !== '+') return null; const a = v(n.left), b = v(n.right); if (a?.of || b?.of) return a?.of ? a : b; return a && b && 'say' in b ? ('at' in a ? { at: path.posix.normalize(a.at + b.say) } : 'say' in a ? { say: a.say + b.say } : null) : null; }
      case 'Identifier': {
        if (n.name === '__dirname') return { at: HERE };
        if (n.name === '__filename') return { at: file };
        for (let s = scopeOf(n); s; s = scopeOf(up.get(s))) if (names.get(s).has(n.name)) { if (env?.has(s) && env.get(s).has(n.name)) return env.get(s).get(n.name); const d = names.get(s).get(n.name); return d && !/Function/.test(d.type) ? v(d) : null; }
        return null;
      }
      case 'MemberExpression': {
        if (n.object.type === 'MetaProperty') return { url: true, at: n.property.name === 'dirname' ? HERE : file };
        const o = v(n.object); if (o?.of) return n.property.name === 'length' && !n.computed ? null : o;
        return o && 'at' in o && nameOf(n) === 'pathname' ? o : null;
      }
      case 'AwaitExpression': case 'ParenthesizedExpression': return v(n.argument || n.expression);
      case 'NewExpression': if (nameOf(n.callee) === 'URL') { const [a, b] = n.arguments.map((x) => v(x)); return a && 'say' in a && b && 'at' in b ? { at: path.posix.normalize(path.posix.join(path.posix.dirname(b.at), a.say)) } : null; } return null;
      case 'CallExpression': {
        const f = nameOf(n.callee), args = n.arguments;
        if (n.callee.type === 'MemberExpression') { const o = v(n.callee.object); if (o?.of) return KEEPS.has(f) || FINDS.has(f) ? o : null; }
        if (f === 'exec') { const a = v(args[0]); return a?.of ? a : null; }
        if (f === 'join' || f === 'resolve') return joined(args.map((x) => v(x)));
        if (f === 'dirname') { const a = v(args[0]); return a && 'at' in a ? { at: path.posix.dirname(a.at) } : null; }
        if (['fileURLToPath', 'realpathSync', 'String', 'normalize', 'pathToFileURL'].includes(f)) return v(args[0]);
        if (f === 'readFileSync' || f === 'readFile') {
          const a = v(args[0]), at = a && 'at' in a ? a.at : null;
          if (at === null) { if (!env) unread.set(n.start, kids(args[0] || n).concat(args[0] || []).some((k) => inRepo(k))); return null; }
          return isSource(at) ? { of: at } : null;
        }
        // a helper of this file whose one statement is its answer
        if (n.callee.type !== 'Identifier') return null;
        let fn; for (let s = scopeOf(n); s; s = scopeOf(up.get(s))) if (names.get(s).has(f)) { fn = names.get(s).get(f); break; }
        if (!fn || !/Function/.test(fn.type)) return null;
        const body = fn.body.type !== 'BlockStatement' ? fn.body : fn.body.body.length === 1 && fn.body.body[0].type === 'ReturnStatement' ? fn.body.body[0].argument : null;
        if (!body) return null;
        const given = new Map(fn.params.flatMap((p, i) => (p.type === 'Identifier' ? [[p.name, args[i] ? v(args[i]) : null]] : [])));
        return v(body, new Map([...(env || []), [fn, given]]));
      }
      default: return null;
    }
  }
  const inRepo = (n) => { const x = val(n); return (!!x && 'at' in x) || kids(n).some(inRepo); };
  const line = (n) => text.slice(0, n.start).split('\n').length; // (Babel's own counts U+2028 as a line's end)
  // only its truth is used: under !, && or ||, a condition, or handed to a call
  const truth = (n) => { const p = up.get(n); return !!p && ((p.type === 'UnaryExpression' && p.operator === '!') || p.type === 'LogicalExpression' || p.type === 'BinaryExpression' || (['IfStatement', 'ConditionalExpression'].includes(p.type) && p.test === n) || (p.type === 'CallExpression' && p.arguments.includes(n))); };
  // a place in a text is a question where it is compared, and only a cut where it is handed on; a question that picks between two cuts of the text is part of the cut
  const placed = (n) => up.get(n)?.type === 'BinaryExpression' && /^([!=]==?|[<>]=?)$/.test(up.get(n).operator);
  const picks = (n) => { const p = up.get(n); return p?.type === 'ConditionalExpression' && p.test === n && [p.consequent, p.alternate].every((b) => val(b)?.of); };
  const found = (n, x) => { if (x?.of && !picks(n)) asks.push({ line: line(n), of: x.of }); };
  for (const n of all) {
    if (n.type === 'CallExpression') {
      const f = nameOf(n.callee), on = n.callee.type === 'MemberExpression' ? n.callee.object : null;
      if (f === 'readFileSync' || f === 'readFile') val(n);
      if (on && ASKS.has(f)) found(n, val(on));
      else if (on && f === 'test') found(n, val(n.arguments[0]));
      else if (on && f === 'exec' && truth(n)) found(n, val(n.arguments[0]));
      else if (on && ['match', 'doesNotMatch'].includes(f) && val(n.arguments[0])?.of) found(n, val(n.arguments[0]));
      else if (on && FINDS.has(f) && (f === 'match' ? truth(n) : placed(n))) found(n, val(on));
    }
    if (n.type === 'BinaryExpression' && /^[!=]==?$/.test(n.operator)) for (const s of [n.left, n.right]) if (!(s.type === 'CallExpression' && (FINDS.has(nameOf(s.callee)) || nameOf(s.callee) === 'exec'))) { const x = val(s); if (x?.of) { found(n, x); break; } }
  }
  return { asks, unread: [...unread].filter(([, here]) => here).map(([at]) => line({ start: at })), made: [...unread.values()].filter((here) => !here).length };
}

/* Every test of the tree at `root` → { items, asks, beside }. */
export function read(root) {
  const tracked = execFileSync('git', ['-C', root, 'ls-files', '-z'], { encoding: 'utf8', maxBuffer: 1 << 26 }).split('\0').filter((f) => f && fs.existsSync(path.join(root, f)));
  const sources = new Set(tracked.filter((f) => CODE.test(f) && !TEST.test(f) && !/(^|\/)fixtures?\//.test(f))), tests = tracked.filter((f) => TEST.test(f) && CODE.test(f) && !/(^|\/)fixtures?\//.test(f));
  const items = [], asks = [], other = tests.filter((f) => !JS.test(f)); const unread = []; let made = 0;
  for (const file of tests.filter((f) => JS.test(f))) {
    const r = asksOf(fs.readFileSync(path.join(root, file), 'utf8'), file, (f) => sources.has(f));
    items.push({ file, bad: r.asks.length }); unread.push(...r.unread.map((l) => `${file}:${l}`)); made += r.made;
    asks.push(...r.asks.map((a) => ({ file, ...a })));
  }
  if (!items.length) throw new Error(`no test was read under ${root}`);
  return { items, asks, unread, beside: [`${unread.length} read(s) of this repo name their file only as the test runs, so were not judged, nor were ${made} of a file made or found then (--unread lists the first)`, ...(other.length ? [`${other.length} test(s) in another language were not opened: ${other.join(', ')}`] : [])] };
}

const isMain = (() => { try { return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } })();
if (isMain) {
  const { items, asks, unread, beside } = read(countRoot(ROOT));
  for (const l of beside) console.error(l);
  if (counting()) sayCount(items);
  else if (process.argv.includes('--unread')) console.log(unread.join('\n'));
  else console.log([...asks.map((a) => `${a.file}:${a.line} asks of ${a.of}`), `${asks.length} question(s) of a tool's source in ${items.filter((i) => i.bad).length} of ${items.length} test files`].join('\n'));
}
