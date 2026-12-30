#!/usr/bin/env node
/*
 * No Node tool uses a name nothing declares: one moved into another function while a use of it stayed behind is a crash
 * that waits for the run that reaches it. `route` stood so in to-figma.mjs for two days, and no drawing was read back by
 * either route (found 2026-12-25). The names are read from the syntax tree (tools/shared/scopes.mjs); `typeof x` is the
 * way to ask for a name that may not be there, and passes. The .js files are not read: a caller hands them their constants.
 * What it does not see: a name used before its own line runs, one of a `switch` used after it, and a page's name used in Node.
 *
 *   node tools/toolkit-check/test-undeclared-names.mjs
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scopesOf } from '../shared/scopes.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const names = (p) => (!p || typeof p !== 'object' ? [] : p.type === 'Identifier' ? [p.name] : Object.values(p).flatMap((v) => (Array.isArray(v) ? v.flatMap(names) : names(v))));
/* Each name of a script nothing in it declares, with the line it is first used on. */
const undeclared = (text) => {
  const { all, up, find } = scopesOf(text), out = new Map();
  for (const n of all) {
    if (n.type !== 'Identifier' || n.name === 'arguments' || out.has(n.name) || find(n)) continue;
    const p = up.get(n), key = !p.computed && (p.property === n || (p.key === n && !p.shorthand));
    if (key || /^(?:Labeled|Break|Continue)|^MetaProperty$|^PrivateName$|^Import/.test(p.type) || (p.type === 'UnaryExpression' && p.operator === 'typeof')) continue;
    if (/^Export.*Specifier$/.test(p.type) && (p.local !== n || up.get(p).source)) continue;
    let c = p; while (c && !(c.type === 'CatchClause' && names(c.param).includes(n.name))) c = up.get(c);
    if (!c) out.set(n.name, n.loc.start.line);
  }
  return out;
};

const NODE = Object.getOwnPropertyNames(globalThis), CJS = ['module', 'exports', 'require', '__dirname', '__filename'];
// what a page or Figma has, for the functions sent into one
const PAGE = ['figma', 'Element', 'HTMLButtonElement', 'FontFace', 'Image', 'OffscreenCanvas', 'document', 'window', 'location', 'getComputedStyle', 'matchMedia', 'CSS', 'CSSNumericValue', 'CSSTransition', 'CSSStyleSheet', 'MutationObserver', 'NodeFilter', 'Node', 'DOMParser', 'DOMMatrix', 'XMLHttpRequest', 'KeyboardEvent', 'PointerEvent', 'MouseEvent', 'innerWidth', 'innerHeight', 'scrollX', 'scrollY', 'devicePixelRatio', 'visualViewport', 'getSelection', 'addEventListener'];
// what a file's own functions are given by the text they are sent to Figma or a page in
const SENT = {
  'tools/component-contract/to-figma.mjs': ['__bounded', '__asked', '__pages', '__token', '__after', 'layerPaths', 'RUNS', 'TRACKS', 'PLACE', 'FIELDS', 'sameDrawnSmoothing'],
  'tools/component-contract/to-figma-tokens.mjs': ['__bounded'],
  'tools/parity/probe.mjs': ['stackingChain', 'lifts', 'gridMakes', 'gridCell'],
};

let passed = 0;
const ok = (what, cond, why = '') => { assert.ok(cond, `${what}${why ? `: ${why}` : ''}`); passed++; };

const found = (t) => [...undeclared(t).keys()].join(' ');
ok('a name left behind when its declaration moved into another function is found', found('function a() { const route = 1; return route; }\nconst b = { route, c: route };') === 'route');
ok('a property, a key, a label and a name asked of by typeof are no such use', found('const a = {}; a.x; const b = { y: 1 }; z: for (;;) break z; typeof W;') === '');
ok('a name caught, imported, passed on from another module or declared further down is declared', found("import { x as y } from 'z'; export { q } from 'z'; try { y(); } catch ({ m }) { m(); } later(); function later() {}") === '');
ok('a var used past its block, a class by its own name and a private field are declared', found('if (1) { var v = 1; } v; const K = class Own { #p = 1; a() { this.#p = 2; return Own; } }; K;') === '');

const files = execFileSync('git', ['ls-files', 'tools', 'plugins', 'skills', 'bin'], { cwd: root, encoding: 'utf8' }).split('\n')
  .filter((f) => /\.[cm]js$/.test(f) && !/(?:^|\/)(?:vendor|fixtures|red-cases)\//.test(f));
ok('the tools are there to read', files.length > 100, `${files.length} files`);
const bad = [], unused = [];
for (const f of files) {
  const got = undeclared(readFileSync(join(root, f), 'utf8')), sent = SENT[f] || [];
  for (const [n, line] of got) if (![...NODE, ...(f.endsWith('.cjs') ? CJS : []), ...PAGE, ...sent].includes(n)) bad.push(`${f}:${line} ${n}`);
  for (const n of sent) if (!got.has(n)) unused.push(`${f} ${n}`);
}
ok('no tool uses a name nothing declares', !bad.length, `declare it, or name it in SENT where the text it is sent in gives it: ${bad.join(', ')}`);
ok('every name SENT holds is still one its file is given', !unused.length, unused.join(', '));
console.log(`${passed} passed`);
