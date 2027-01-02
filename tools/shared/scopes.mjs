/*
 * A script's syntax tree with every name found where it is declared: the one walk the checks that follow a value through
 * a file share (toolkit-check's figma-writes, name-branches, run-leaves and source-matches, css-lint's components.mjs). What a value then means is each check's own.
 *
 *   scopesOf(text, plugins) → { ast, comments, all, up, kids, find }
 *     plugins   Babel's names for what the file is written in beside JavaScript ('typescript', 'jsx', …), none by default
 *     all       every node, a parent before its children; up: node → its parent; kids(node): its children
 *     find(id)  where the name an Identifier node says is declared → { scope, value, written }, or null where no scope of
 *               the file declares it. value: the node it was given, or null for one declared twice, taken apart or imported;
 *               { type: 'Handed', to, i } a function's own argument; { type: 'Walked', of } what a for…of takes from.
 *               written: it is assigned again after.
 */
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { parse } = createRequire(path.join(path.dirname(fileURLToPath(import.meta.url)), '../docs-site/package.json'))('@babel/parser');

// a syntax node that is a function of any form (declaration, expression, arrow)
export const isFn = (n) => n && /Function/.test(n.type);

export function scopesOf(text, plugins = []) {
  const { program: ast, comments } = parse(text, { sourceType: 'unambiguous', allowReturnOutsideFunction: true, allowAwaitOutsideFunction: true, errorRecovery: true, plugins: ['importAttributes', ...plugins] });
  const up = new WeakMap(), scopes = new WeakMap(), all = [];
  const kids = (n) => Object.entries(n).flatMap(([k, v]) => (/^(?:loc|extra|.*Comments)$/.test(k) ? [] : Array.isArray(v) ? v : [v])).filter((v) => v && typeof v.type === 'string');
  (function walk(n, parent) { up.set(n, parent); if (/Function|^Program$|^BlockStatement$|^ClassExpression$|^For|Method$/.test(n.type)) scopes.set(n, new Map()); all.push(n); for (const k of kids(n)) walk(k, n); })(ast, null);
  const scopeOf = (n) => { while (n && !scopes.has(n)) n = up.get(n); return n; };
  const names = (p) => (!p ? [] : p.type === 'Identifier' ? [p.name] : p.type === 'ObjectProperty' ? names(p.value) : p.type === 'AssignmentPattern' ? names(p.left) : p.type === 'RestElement' ? names(p.argument) : kids(p).flatMap(names));
  const declare = (at, name, value) => { const scope = scopeOf(at), m = scopes.get(scope); m.set(name, { scope, value: m.has(name) ? null : value, written: false }); };
  const find = (n) => { for (let s = scopeOf(n); s; s = scopeOf(up.get(s))) if (scopes.get(s).has(n.name)) return scopes.get(s).get(n.name); return null; };
  // (what a for…of takes from, for the name it gives each item)
  const walked = (n) => { const loop = up.get(up.get(n)); return loop.type === 'ForOfStatement' && loop.left === up.get(n) ? { type: 'Walked', of: loop.right } : null; };
  for (const n of all) {
    // (a var is its function's, whatever block it stands in)
    if (n.type === 'VariableDeclarator') { let at = n; if (up.get(n).kind === 'var') while (!/Function|^Program$|Method$/.test(at.type)) at = up.get(at); if (n.id.type === 'Identifier') declare(at, n.id.name, walked(n) || n.init); else for (const b of names(n.id)) declare(at, b, null); }
    if (n.type === 'ClassExpression' && n.id) declare(n, n.id.name, n);
    if (n.type === 'FunctionDeclaration' && n.id) declare(up.get(n), n.id.name, n);
    if (n.type === 'ClassDeclaration' && n.id) declare(up.get(n), n.id.name, n);
    // (a function written in place knows itself by its name, unless an argument of it has that name)
    if (n.type === 'FunctionExpression' && n.id && !n.params.flatMap(names).includes(n.id.name)) declare(n, n.id.name, n);
    if (/Function|Method$/.test(n.type)) (n.params || []).forEach((p, i) => { const own = p.type === 'AssignmentPattern' ? p.left : p; for (const b of names(p)) declare(n, b, own.type === 'Identifier' ? { type: 'Handed', to: n, i } : null); });
    if (/^Import.*Specifier$/.test(n.type)) declare(n, n.local.name, null);
  }
  for (const n of all) {
    if (n.type === 'AssignmentExpression' && n.left.type === 'Identifier') { const f = find(n.left); if (f) f.written = true; }
  }
  return { ast, comments, all, up, kids, find };
}
