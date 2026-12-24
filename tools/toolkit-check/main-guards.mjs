#!/usr/bin/env node
/*
 * A script's "am I the one being run" guard, read through the real path.
 *
 *   node tools/toolkit-check/main-guards.mjs
 *
 * `import.meta.url` is the module's real path; `process.argv[1]` is the path as
 * typed. Run from ~/.claude/skills (a symlink into this repo), or from a shell
 * that entered through ~/projects on a case-insensitive disk, the two differ, a
 * guard comparing them as given never fires, and the script prints nothing and
 * exits 0: a `--check` passed every description that way (review, 2026-10-30,
 * twelve scripts). Every comparison of `process.argv[1]` to the module goes
 * through `realpathSync`; one that matches on the file's name alone
 * (`endsWith`) is fine. And realpathSync is called inside a try: argv[1] need
 * not be a file (`node -e '…' arg`, a script on stdin), and an unguarded call
 * throws on import (audit, 2026-11-05: 39 guards). The try is written on the
 * guard's line, `(() => { try { return realpathSync(…); } catch { return null; } })()`.
 *
 * And how the script ends: a JSON answer printed and then process.exit is cut at 64 KB on a pipe (2026-12-24, seven
 * scripts), so its print is awaited (tools/shared/output.mjs answer), or process.exitCode set and the script left to end.
 * Read from the syntax tree: the print, then an exit any statement after it reaches, up to its function's end.
 * Lists each one of all three; exits 1 when there is any.
 * Tested by test-main-guards.mjs.
 */
import { readFileSync, realpathSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scopesOf } from '../shared/scopes.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

// the guards in one file's text that compare argv[1] unresolved
export function unresolved(text) {
  return text.split('\n').map((line, i) => [line, i + 1])
    .filter(([l]) => /process\.argv\[1\]/.test(l) && /===|==/.test(l) && !/realpath|realPath|endsWith/i.test(l))
    .map(([, n]) => n);
}
// the guards that resolve argv[1] outside a try, so importing the module from a process whose argv[1] is no file throws
// (each argv call must be the one the try returns, and the try's null must not go into a call that throws on it)
const CALL = /realpathSync(?:\.native)?\(\s*process\.argv\[1\]/g;
const HELD = /try\s*\{\s*return\s+[^;}]*?realpathSync(?:\.native)?\(\s*process\.argv\[1\]/g;
const FED = /[\w.]+\(\s*\(\(\)\s*=>\s*\{\s*try\s*\{\s*return\s+[^;}]*?realpathSync(?:\.native)?\(\s*process\.argv\[1\]/;
export function throwing(text) {
  return text.split('\n').map((line, i) => [line, i + 1])
    .filter(([l]) => (l.match(CALL) || []).length > (l.match(HELD) || []).length || FED.test(l))
    .map(([, n]) => n);
}

// the JSON answers in one file's text printed with no wait and followed by process.exit
export function cutShort(text) {
  if (!/JSON\.stringify/.test(text) || !/process\.exit\(/.test(text)) return [];
  const { all, up, kids, find } = scopesOf(text), said = (n) => text.slice(n.start, n.end), isFunction = (n) => /Function|Method$/.test(n.type);
  const holds = (n, is) => is(n) || (!isFunction(n) && kids(n).some((k) => holds(k, is)));
  const json = (n) => n.type === 'CallExpression' && said(n.callee) === 'JSON.stringify';
  // (the whole of what is printed: a line of words that holds a value in JSON is no answer)
  const isJson = (n) => json(n) || (n.type === 'Identifier' && !!find(n)?.value && json(find(n).value)) || (n.type === 'ConditionalExpression' && (isJson(n.consequent) || isJson(n.alternate)))
    || (n.type === 'BinaryExpression' && isJson(n.left)) || (n.type === 'TemplateLiteral' && n.expressions.length === 1 && !n.quasis.some((q) => q.value.cooked.trim()) && isJson(n.expressions[0]));
  const exits = (n) => holds(n, (x) => x.type === 'CallExpression' && said(x.callee) === 'process.exit');
  const prints = (n) => n.type === 'CallExpression' && (said(n.callee) === 'console.log' || (said(n.callee) === 'process.stdout.write' && n.arguments.length === 1)) && n.arguments.some(isJson);
  const reached = (n) => {
    for (let at = n, in_ = up.get(n); in_ && !isFunction(at); at = in_, in_ = up.get(in_)) {
      if (/^(?:Return|Throw)Statement$/.test(at.type)) return false;
      const list = Array.isArray(in_.body) ? in_.body : in_.type === 'SwitchCase' ? in_.consequent : [];
      for (const next of list.slice(list.indexOf(at) + 1 || list.length)) { if (exits(next)) return true; if (/^(?:Return|Throw|Break|Continue)Statement$/.test(next.type)) return false; }
    }
    return false;
  };
  return all.filter((n) => prints(n) && reached(n)).map((n) => n.loc.start.line);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return realpathSync(process.argv[1]); } catch { return null; } })()) {
  const files = execFileSync('git', ['-C', ROOT, 'ls-files', '*.mjs', '*.js', '*.cjs'], { encoding: 'utf8' })
    .split('\n').filter((f) => f && !/(^|\/)(node_modules|test-[^/]*)$|\/tests?\//.test(f) && !/(^|\/)test-[^/]+$/.test(f));
  const found = [];
  for (const f of files) {
    let text; try { text = readFileSync(join(ROOT, f), 'utf8'); } catch { continue; }
    for (const n of unresolved(text)) found.push(`${f}:${n}: compares process.argv[1] as typed; resolve it with realpathSync`);
    for (const n of throwing(text)) found.push(`${f}:${n}: resolves process.argv[1] outside a try; an import from a process whose argv[1] is no file throws`);
    for (const n of cutShort(text)) found.push(`${f}:${n}: prints JSON, then process.exit cuts it at 64 KB on a pipe; await answer (tools/shared/output.mjs), or set process.exitCode`);
  }
  for (const f of found) console.log(f);
  process.exit(found.length ? 1 : 0);
}
