#!/usr/bin/env node
/*
 * Which ways into a Figma file refuse a production library (toolkit-standard §D 0 I2).
 *
 *   node tools/toolkit-check/figma-doors.mjs --count [--root <dir>] [--items]
 *
 * A door is a file whose code can change a Figma file: it names the bridge's /exec route or Figma's use_figma tool, it
 * calls one of the functions that carry code there (CARRIERS), it names Figma's REST API and a request that is not a
 * plain read (posts: a comment, say), or it is a plugin's main file, which its manifest lets
 * write in whatever file is open. A door that only reads is one too: what it sends is code, which nothing tells from a
 * write but the word its caller sends with it (does: 'reads' or 'writes', draw-target.mjs sendRefusal).
 * It is shut where both hold: its own code calls a refusal of the round trip's owner of that question
 * (tools/component-contract/draw-target.mjs, every export of it named …Refusal), and a tracked test reaches that file by
 * name on a line that expects a refusal. It is covered where all it sends goes through files that are shut (/exec is
 * the bridge's service, SERVES) and its own code says what it does there (`does`), which is what that refusal reads: one
 * refusal where the code passes closes every caller that declares. A file that also names use_figma in words it prints
 * hands a session code to paste there, past every refusal: it needs a tracked test that finds the document the same after
 * it (leavesDocument). A plugin is shut too where every write it can make waits for a press (unasked). Every other door is bad.
 * What it does not open: a script that hands its request to another file's REST call, and which address a request goes to
 * in a file that names the API; a session calling a Figma tool itself, past every script here, and the skills' text and Python
 * that give it code to paste; whether the refusal comes before the first write; and which of the doors a test's helper
 * started, where one helper names two. Nor whether a script that says it reads writes, nor which of a file's calls says
 * it: a call that says neither is refused when it is made.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { code } from './strip.mjs';
import { exportsOf } from './unused-exports.mjs';
import { scopesOf } from './scopes.mjs';
import { counting, countRoot, sayCount } from '../shared/count.mjs';

const REFUSALS = 'tools/component-contract/draw-target.mjs';
const CARRIERS = { 'tools/figma-audit/services.mjs': ['figmaExec', 'figmaBatches'], 'tools/component-contract/cloud-draw.mjs': ['cloudExec'] };
const SERVES = 'tools/figma-audit/server.mjs';
const isTest = (f) => /(?:^|\/)(?:tests?|fixtures)\/|(?:^|\/)test-[^/]*$/.test(f);
const word = (names) => new RegExp(`(?<![\\w$])(?:${[...names].map((n) => n.replace(/\$/g, '\\$')).join('|')})(?![\\w$])`);

/* Whether a test's text expects the script at `file` to refuse: one statement both reaching it and naming a refusal. It
   is reached by its file name, with the folder beside it where `alike` says another script has that name, or by a name
   set from one that does: `const LOOKS = join(HERE, 'looks.mjs')`, `looks = (a) => run(a, LOOKS)`. */
export function expectsRefusal(test, file, alike = false) {
  const esc = (t) => t.replace(/[.]/g, '\\.'), folder = path.basename(path.dirname(file));
  const named = new RegExp(`${alike ? `['"\`/]${esc(folder)}(?:/|['"\`],\\s*['"\`])` : `['"\`/]`}${esc(path.basename(file))}['"\`]`);
  if (!named.test(test)) return false;
  const found = new Set(), says = (t) => named.test(t) || (found.size > 0 && word(found).test(t));
  const lines = test.split('\n');
  // (each name a line sets, up to the next one it sets: `const A = x, B = y` is two)
  const sets = lines.filter((l) => /\b(?:const|let|function)\s/.test(l)).flatMap((l) => { const at = [...l.matchAll(/(?:\b(?:const|let)\s+|,\s*)([\w$]+)\s*=(?![=>])|\bfunction\s+([\w$]+)/g)]; return at.map((m, i) => [m[1] || m[2], l.slice(m.index + m[0].length, at[i + 1]?.index)]); });
  for (let more = true; more;) { more = false; for (const [n, v] of sets) if (!found.has(n) && says(v)) { found.add(n); more = true; } }
  return lines.flatMap((l) => l.split(/;\s/)).some((t) => says(t) && /\brefused\b/.test(t) && !/\b(?:const|let|function)\s|doesNotMatch/.test(t));
}
/* Whether a test finds the document the same after what `file` sends: it imports the file, and one assertion both says so
   ("leaves the document as it …") and compares two readings, before and after. */
export function leavesDocument(test, file) {
  if (!new RegExp(`from\\s+['"][^'"]*/${path.basename(file).replace(/[.]/g, '\\.')}['"]`).test(test)) return false;
  return test.split('\n').some((l) => /\bleaves the document as it\b/.test(l) && /\bbefore\s*===\s*[\w$.]*\bafter\b/.test(l));
}

/* Figma's own typings say what a node has: every method, and every property that can be set. */
const TYPINGS = 'plugins/design-system-snapshot/node_modules/@figma/plugin-typings/plugin-api.d.ts';
/* The methods of the API that leave the document as it is. One missing here counts as a write, never the other way. */
const READS = new Set(`exportAsync findAll findAllWithCriteria findChild findChildren findOne getAvailableLibraryVariableCollectionsAsync
  getBytesAsync getCSSAsync getImageByHash getInstancesAsync getLocalEffectStylesAsync getLocalGridStylesAsync getLocalPaintStylesAsync
  getLocalTextStylesAsync getLocalVariableCollectionsAsync getLocalVariablesAsync getMainComponentAsync getNodeByIdAsync getPluginData
  getPluginDataKeys getPublishStatusAsync getRangeAllFontNames getRelaunchData getSharedPluginData getSharedPluginDataKeys getStyleByIdAsync
  getVariableByIdAsync getVariableCollectionByIdAsync getVariablesInLibraryCollectionAsync base64Encode base64Decode listAvailableFontsAsync loadAllPagesAsync
  loadAsync loadFontAsync resolveForConsumer valuesByModeForCollectionAsync closePlugin notify off on once openExternal
  setCurrentPageAsync showUI toString`.split(/\s+/));
/* What is the window's, the machine's or the person's view, never the document's. */
const ASIDE = /^figma\.(?:ui|clientStorage|viewport|currentPage|skipInvisibleInstanceChildren|currentPage\.selection)$/;
const PRESS = new Set(['click', 'submit', 'keydown']);
let typed = null;
export function api(root) {
  if (typed) return typed;
  const at = [root, path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')].map((r) => path.join(r, TYPINGS)).find((f) => fs.existsSync(f));
  if (!at) throw new Error(`figma-doors: ${TYPINGS} is not installed: what writes in Figma cannot be read`);
  const text = fs.readFileSync(at, 'utf8'), methods = new Set(), props = new Set(), kinds = new Map();
  // (a method's own arguments and an options object's fields are deeper than two spaces, or in no node's interface)
  for (const [, name, up, body] of text.matchAll(/^(?:declare )?interface (\w+)(?:<[^{]*?>)?\s*(?:extends\s+([^{]*))?\{\n([\s\S]*?)^\}/gm)) {
    const k = kinds.get(name) || { up: [], props: [] }; kinds.set(name, k); k.up.push(...(up || '').match(/\w+/g) || []);
    for (const m of body.matchAll(/^  (readonly\s+)?([a-zA-Z]\w*)(?:<[^(]*>)?(\??:|\()/gm)) if (m[3] === '(') methods.add(m[2]); else if (!m[1]) k.props.push(m[2]);
  }
  const union = (name) => (new RegExp(`^(?:declare )?type ${name}\\s*=([^;]*?)(?=\\n(?:/|declare|type|interface|\\n))`, 'm').exec(text)?.[1] || '').match(/\w+/g) || [];
  const all = [...union('BaseNode'), ...union('SceneNode'), ...union('BaseStyle'), 'Variable', 'VariableCollection'], met = new Set();
  while (all.length) { const n = all.pop(), k = kinds.get(n); if (met.has(n) || !k) continue; met.add(n); k.props.forEach((x) => props.add(x)); all.push(...k.up); }
  if (!methods.has('setRelaunchData') || !['name', 'fills', 'description', 'characters'].every((x) => props.has(x))) throw new Error(`figma-doors: ${TYPINGS} is not read as it is written now`);
  const gone = [...READS].filter((n) => !methods.has(n));
  if (gone.length) throw new Error(`figma-doors: ${gone.join(', ')} said to read, and ${TYPINGS} has no such method`);
  return (typed = { methods: new Set([...methods].filter((n) => !READS.has(n))), props });
}
/* Each time a script says a name, by the name: read once a tree. */
const names = new WeakMap();
const sayings = (S, name) => { if (!names.has(S)) { const by = new Map(); for (const n of S.all) if (n.type === 'Identifier') (by.has(n.name) ? by.get(n.name) : by.set(n.name, []).get(n.name)).push(n); names.set(S, by); } return names.get(S).get(name) || []; };
const isFn = (n) => Boolean(n) && /Function/.test(n.type);
const isMember = (n) => /^(?:Optional)?MemberExpression$/.test(n.type);
const isCall = (n) => /^(?:Optional)?CallExpression$/.test(n.type);
const said = (n) => (n.type === 'Identifier' ? n.name : isMember(n) && !n.computed ? `${said(n.object)}.${n.property.name}` : '?');

/* What runs from `starts` in a script's tree, as the set of its nodes: a function runs where its name is said, whether or
   not it is called there, and one written in place runs with what holds it. A branch is left out only where its test is
   settled by the kind of message (`type`) or by figma.command, which a plain opening leaves unset.
   Left out and handed back: the listeners of a press, and what answers the window's messages. */
function runs(S, starts, type = null) {
  const seen = new Set(), done = new Set(), presses = [], answers = [], compared = new Set();
  const named = (n) => sayings(S, n).map((x) => { const u = S.up.get(x); return isFn(u) && u.id === x ? u : u.type === 'VariableDeclarator' && u.id === x && isFn(u.init) ? u.init : null; }).filter(Boolean);
  const value = (n, env, deep = 0) => {
    if (!n || deep > 9) return null;
    if (/^(?:String|Numeric|Boolean)Literal$/.test(n.type)) return { is: n.value };
    if (n.type === 'NullLiteral') return { is: null };
    if (n.type === 'Identifier') { const r = S.find(n); if (!r) return n.name === 'undefined' ? { is: undefined } : null; if (r.written) return null; return env.has(r) ? { message: true } : r.value && !/^(?:Handed|Walked)$/.test(r.value.type) ? value(r.value, env, deep + 1) : null; }
    if (isMember(n) && !n.computed) { if (said(n) === 'figma.command') return { is: undefined }; return n.property.name === 'type' && value(n.object, env, deep + 1)?.message ? { is: type, kind: true } : null; }
    if (n.type === 'UnaryExpression' && n.operator === 'typeof' && n.argument.type === 'Identifier') { if (!S.find(n.argument)) return n.argument.name === '__html__' ? { is: 'string' } : n.argument.name === 'figma' ? { is: 'object' } : null; const v = value(n.argument, env, deep + 1); return v && 'is' in v && v.is === undefined ? { is: 'undefined' } : null; }
    const t = truth(n, env, deep + 1); return t === null ? null : { is: t };
  };
  const truth = (n, env, deep = 0) => {
    if (n.type === 'LogicalExpression') { const l = truth(n.left, env, deep), r = truth(n.right, env, deep); return n.operator === '&&' ? (l === false || r === false ? false : l && r) : n.operator === '||' ? (l || r ? true : l === null || r === null ? null : false) : null; }
    if (n.type === 'UnaryExpression' && n.operator === '!') { const t = truth(n.argument, env, deep); return t === null ? null : !t; }
    if (n.type === 'BinaryExpression') {
      if (!/^[!=]==?$/.test(n.operator)) return null;
      const l = value(n.left, env, deep), r = value(n.right, env, deep);
      if (!l || !r || l.message || r.message) return null;
      for (const [a, b] of [[l, r], [r, l]]) if (a.kind && typeof b.is === 'string') compared.add(b.is);
      return (l.is === r.is) === (n.operator[0] === '=');
    }
    if (!/Literal$|^Identifier$|MemberExpression$/.test(n.type)) return null;
    const v = value(n, env, deep); return !v ? null : v.message ? true : Boolean(v.is);
  };
  const enter = (f, env, args = []) => {
    const own = new Set(env);
    f.params.forEach((p, i) => { if (p.type !== 'Identifier') return; const r = recordOf(f, p); if (args[i] && value(args[i], env)?.message) own.add(r); else own.delete(r); });
    const key = `${f.start}:${[...own].map((r) => `${r.scope.start}.${r.value.i}`).sort()}`;
    if (done.has(key)) return;
    done.add(key); seen.add(f); f.params.forEach((p) => visit(p, own)); visit(f.body, own);
  };
  const recordOf = (f, p) => S.find(p);
  const list = (l, env) => { for (const n of l) { const e = visit(n, env); if (e) return e; } return ''; };
  const each = (l, env) => { for (const n of l) if (n) visit(n, env); return ''; };
  /* '' where what follows runs, 'out' where the function ends here, 'break' where only what holds it does */
  function visit(n, env) {
    if (!n) return '';
    seen.add(n);
    switch (n.type) {
      case 'FunctionDeclaration': return '';
      case 'Program': case 'BlockStatement': return list(n.body, env);
      case 'ReturnStatement': case 'ThrowStatement': visit(n.argument, env); return 'out';
      case 'BreakStatement': case 'ContinueStatement': return 'break';
      case 'Identifier': { const r = S.find(n); if (r && isFn(r.value)) enter(r.value, env); else if (r && !r.value) for (const f of named(n.name)) enter(f, env); return ''; }
      case 'VariableDeclarator': if (n.id.type !== 'Identifier') visit(n.id, env); if (!(isFn(n.init) && n.id.type === 'Identifier')) visit(n.init, env); return '';
      case 'ObjectProperty': if (n.computed) visit(n.key, env); return visit(n.value, env) && '';
      case 'IfStatement': case 'ConditionalExpression': {
        visit(n.test, env); const t = truth(n.test, env);
        if (t !== null) return visit(t ? n.consequent : n.alternate, env);
        const a = visit(n.consequent, env), b = visit(n.alternate, env); return a && b ? (a === b ? a : 'break') : '';
      }
      case 'LogicalExpression': { visit(n.left, env); const t = truth(n.left, env); if (!(n.operator === '&&' && t === false) && !(n.operator === '||' && t === true)) visit(n.right, env); return ''; }
      case 'SwitchStatement': {
        visit(n.discriminant, env); const v = value(n.discriminant, env), lits = n.cases.map((c) => c.test && value(c.test, env));
        if (v && 'is' in v && n.cases.every((c, i) => !c.test || (lits[i] && 'is' in lits[i]))) {
          if (v.kind) lits.forEach((l) => l && typeof l.is === 'string' && compared.add(l.is));
          let i = lits.findIndex((l) => l && l.is === v.is); if (i < 0) i = n.cases.findIndex((c) => !c.test);
          return i < 0 ? '' : list(n.cases.slice(i).flatMap((c) => c.consequent), env) === 'out' ? 'out' : '';
        }
        for (const c of n.cases) { visit(c.test, env); list(c.consequent, env); } return '';
      }
      case 'TryStatement': { const a = visit(n.block, env), b = n.handler ? visit(n.handler.body, env) : a, c = visit(n.finalizer, env); return c || (a && b ? a : ''); }
      case 'AssignmentExpression':
        if (said(n.left) === 'figma.ui.onmessage') { answers.push(n.right); return ''; }
        if (isMember(n.left) && !n.left.computed && /^on/.test(n.left.property.name) && PRESS.has(n.left.property.name.slice(2)) && isControl(n.left.object)) { presses.push(n.right); return visit(n.left.object, env); }
        return each([n.left, n.right], env);
    }
    if (isFn(n) || /Method$/.test(n.type)) { n.params.forEach((p) => visit(p, env)); visit(n.body, env); return ''; }
    if (isMember(n)) { visit(n.object, env); if (n.computed) visit(n.property, env); return ''; }
    if (isCall(n)) {
      const c = n.callee, a = n.arguments;
      if (/^figma\.ui\.(?:on|once)$/.test(said(c)) && a[0]?.value === 'message') { answers.push(a[1]); return ''; }
      if (isMember(c) && !c.computed && c.property.name === 'addEventListener' && PRESS.has(a[0]?.value) && isControl(c.object)) { presses.push(a[1]); return visit(c.object, env); }
      const r = c.type === 'Identifier' && S.find(c);
      if (r && isFn(r.value)) { seen.add(c); enter(r.value, env, a); } else visit(c, env);
      return each(a, env);
    }
    const loop = /^(?:For|While|DoWhile|Labeled)/.test(n.type), ends = S.kids(n).map((k) => visit(k, env));
    return loop || !/Statement$/.test(n.type) ? '' : ends.find(Boolean) || '';
  }
  for (const s of starts) { const r = s.type === 'Identifier' && S.find(s), f = r && isFn(r.value) ? r.value : s; if (isFn(f)) { const env = new Set(), p = f.params[0]; if (type !== null && p && p.type === 'Identifier' && !S.find(p)?.written) env.add(S.find(p)); done.add(`${f.start}:first`); seen.add(f); f.params.forEach((x) => visit(x, env)); visit(f.body, env); } else visit(s, new Set()); }
  return { seen, presses, answers, compared };
}
// (a key pressed anywhere in the window is no control's)
const isControl = (n) => !/^(?:window|document|document\.body|self|globalThis|\?)$/.test(said(n)) || isCall(n);

/* The kinds of message a window sends only from a press, or null where one of its messages cannot be followed. */
function pressOnly(ui) {
  const scripts = [...ui.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]).filter((t) => /\bpluginMessage\b/.test(t)); // (FigUI3's own script never names a plugin's message)
  if (/<[^>]*\son[a-z]+\s*=/i.test(ui.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ''))) return null;
  const S = scopesOf(scripts.join('\n;\n')), posts = S.all.filter((n) => isMember(n) && (n.property.name === 'postMessage' || n.property.value === 'postMessage'));
  const unasked = runs(S, [S.ast]), asked = new Set(), later = [...unasked.presses], known = new Set(later);
  while (later.length) { const r = runs(S, [later.pop()]); r.seen.forEach((n) => asked.add(n)); for (const p of r.presses) if (!known.has(p)) { known.add(p); later.push(p); } }
  // (a click the script makes itself is nobody's press, but on an element it made, put in no control and listening to
  // nothing, as a file's download link is)
  const loose = (o) => {
    const r = o.type === 'Identifier' && S.find(o); if (!r || r.written || !r.value || !isCall(r.value) || said(r.value.callee) !== 'document.createElement') return false;
    return sayings(S, o.name).filter((x) => S.find(x) === r).every((x) => { const u = S.up.get(x); return (isMember(u) && u.object === x && !u.computed && !/^(?:on|addEventListener$|append)/.test(u.property.name)) || (u.type === 'VariableDeclarator' && u.id === x) || (isCall(u) && said(u.callee) === 'document.body.appendChild'); });
  };
  if ([...unasked.seen].some((n) => isMember(n) && /^(?:click|dispatchEvent|requestSubmit|submit)$/.test(n.property.name) && !loose(n.object))) return null;
  const field = (o, name) => (o.type !== 'ObjectExpression' || o.properties.some((p) => p.type !== 'ObjectProperty' || p.computed) ? null : (o.properties.find((p) => (p.key.name || p.key.value) === name) || {}).value);
  // each value an expression may take, with where it is written; null where one cannot be followed
  const values = (n, deep = 0) => {
    if (!n || deep > 9) return null;
    if (n.type === 'ConditionalExpression') { const a = values(n.consequent, deep + 1), b = values(n.alternate, deep + 1); return a && b && [...a, ...b]; }
    if (n.type !== 'Identifier') return [n];
    const r = S.find(n); if (!r || r.written || !r.value) return null;
    if (r.value.type !== 'Handed') return r.value.type === 'Walked' ? null : values(r.value, deep + 1);
    const to = r.value.to, uses = S.all.filter((x) => x.type === 'Identifier' && S.find(x)?.value === to && S.up.get(x) !== to && !(S.up.get(x).type === 'VariableDeclarator' && S.up.get(x).id === x));
    const out = uses.map((u) => { const c = S.up.get(u); return isCall(c) && c.callee === u ? values(c.arguments[r.value.i], deep + 1) : null; });
    return !uses.length || out.includes(null) ? null : out.flat();
  };
  const sure = new Map();
  for (const p of posts) {
    const c = S.up.get(p); if (!isCall(c) || c.callee !== p) return null;
    const whole = values(c.arguments[0]); if (!whole) return null;
    for (const w of whole) {
      const held = field(w, 'pluginMessage'); if (held === null) return null; if (!held) continue;
      const messages = values(held); if (!messages) return null;
      for (const m of messages) {
        const kinds = m.type === 'ObjectExpression' && m.properties.every((x) => x.type === 'ObjectProperty') ? values(field(m, 'type')) : null; if (!kinds) return null;
        for (const k of kinds) { if (k.type !== 'StringLiteral') return null; const at = [k, m, w].every((x) => !unasked.seen.has(x) || (x === w && x !== m)) && asked.has(k); sure.set(k.value, at && sure.get(k.value) !== false); }
      }
    }
  }
  return new Set([...sure].filter(([, s]) => s).map(([k]) => k));
}

/* Every write a plugin can make with no press behind it: { line, what }, by a graph of its main file and of what its
   window sends. A write passes only where neither opening the plugin, nor an event it listens to, nor a message sent
   without a press reaches it. What the graph cannot follow is on the list. */
export function unasked(main, ui, { methods, props }) {
  const S = scopesOf(main), found = new Map(), say = (n, what) => found.set(n.start, { line: n.loc.start.line, what });
  const given = new Map();
  for (const n of S.all) if (n.type === 'AssignmentExpression' && n.left.type === 'Identifier') { const r = S.find(n.left); if (r) given.set(r, [...(given.get(r) || []), n.right]); }
  /* Whether all a script's own table is given is its own too: each value put in it, seen because the table is never handed on. */
  const holds = (n, deep) => {
    const r = n.type === 'Identifier' && S.find(n); if (!r || !own(n, deep)) return false;
    return sayings(S, n.name).filter((x) => S.find(x) === r).every((x) => {
      let at = x, up = S.up.get(x);
      if (up.type === 'VariableDeclarator' && up.id === x) return inside(up.init, deep);
      if (up.type === 'AssignmentExpression' && up.left === x) return inside(up.right, deep);
      if (!isMember(up) || up.object !== x) return !(isCall(up) && up.arguments.includes(x)) && !/^(?:VariableDeclarator|AssignmentExpression|ObjectProperty|ArrayExpression|ReturnStatement|SpreadElement)$/.test(up.type);
      while (isMember(up) && up.object === at) { at = up; up = S.up.get(at); }
      if (up.type === 'AssignmentExpression' && up.left === at) return own(up.right, deep + 1);
      return !(isCall(up) && up.callee === at && /^(?:set|push|unshift|splice)$/.test(at.property.name)) || own(up.arguments.at(-1), deep + 1);
    });
  };
  const inside = (n, deep) => !n || (n.type === 'ObjectExpression' ? n.properties.every((p) => p.type === 'ObjectProperty' && own(p.value, deep + 1)) : n.type === 'ArrayExpression' ? n.elements.every((e) => own(e, deep + 1)) : n.type === 'NewExpression' ? !n.arguments.length : isCall(n) || /Literal$/.test(n.type));
  // whether an expression is a value of the script's own, never a node of the document
  const own = (n, deep = 0) => {
    if (!n || deep > 9) return false;
    if (/^(?:Object|Array)Expression$|Literal$|Function|^BinaryExpression$|^UnaryExpression$/.test(n.type)) return true;
    if (n.type === 'NewExpression') return true;
    if (n.type === 'LogicalExpression') return own(n.left, deep + 1) && own(n.right, deep + 1);
    if (n.type === 'ConditionalExpression') return own(n.consequent, deep + 1) && own(n.alternate, deep + 1);
    if (n.type === 'AssignmentExpression' || n.type === 'AwaitExpression') return own(n.right || n.argument, deep + 1);
    if (isCall(n)) return /^(?:JSON\.parse|Object\.(?:create|fromEntries|keys|entries)|Array\.from)$/.test(said(n.callee)) || (said(n.callee) === 'Object.assign' && own(n.arguments[0], deep + 1)) || said(n.callee) === 'figma.clientStorage.getAsync' || (isMember(n.callee) && n.callee.property.name === 'get' && holds(n.callee.object, deep + 1));
    if (isMember(n)) return holds(n.object, deep + 1);
    if (n.type === 'Identifier') { const r = S.find(n); return Boolean(r && (r.value || given.has(r)) && !/^(?:Handed|Walked)$/.test(r.value?.type) && [...(r.value ? [r.value] : []), ...(given.get(r) || [])].every((v) => own(v, deep + 1))); }
    return false;
  };
  const check = (n) => {
    if (n.type === 'Identifier' && !S.find(n) && /^(?:eval|Function|widget)$/.test(n.name)) say(n, `${n.name}: not followed`);
    if (n.type === 'ObjectPattern') for (const p of n.properties) if (p.key && methods.has(p.key.name)) say(n, `${p.key.name} taken from what has it`);
    // (a list or an object taken apart, or a loop, sets a property as an assignment does)
    const into = isMember(n) && S.up.get(n), held = into && into.type === 'ObjectProperty' && into.value === n ? S.up.get(into) : into;
    const set = into && (/^(?:Array|Object)Pattern$|^RestElement$/.test(held.type) || (/^(?:AssignmentPattern|ForOfStatement|ForInStatement)$/.test(into.type) && into.left === n)) ? n : n.type === 'AssignmentExpression' ? n.left : n.type === 'UpdateExpression' || (n.type === 'UnaryExpression' && n.operator === 'delete') ? n.argument : null;
    if (set && isMember(set) && !ASIDE.test(said(set)) && said(set) !== 'figma.ui.onmessage' && !own(set.object)) { if (set.computed) say(n, 'a property set by a name worked out as it runs'); else if (props.has(set.property.name)) say(n, `${said(set)} set`); }
    if (isCall(n) && /^(?:Object\.(?:assign|definePropert(?:y|ies))|Reflect\.(?:set|apply|defineProperty|deleteProperty))$/.test(said(n.callee)) && !own(n.arguments[0])) say(n, `${said(n.callee)} onto what may be a node`);
    if (!isMember(n) || ASIDE.test(said(n.object)) && said(n.object) !== 'figma.currentPage') return;
    const up = S.up.get(n);
    const by = isMember(up) && up.object === n && /^(?:call|apply|bind)$/.test(up.property.name) ? S.up.get(up) : up;
    if (n.computed) { if (((isCall(by) && by.callee === (by === up ? n : up)) || said(n.object) === 'figma') && !own(n.object)) say(n, 'a method called by a name worked out as it runs'); } else if (methods.has(n.property.name) && !own(n.object)) say(n, said(n));
    // (a method of figma, or of a part of it, that the typings do not list may write: never taken for a read)
    else if (isCall(up) && up.callee === n && /^figma(?:\.\w+)?$/.test(said(n.object)) && !READS.has(n.property.name) && !methods.has(n.property.name) && !(n.property.name in Array.prototype) && !(n.property.name in String.prototype)) say(n, `${said(n)}: in no typing`);
  };
  const open = runs(S, [S.ast]), pressed = pressOnly(ui) || new Set(), answers = [...open.answers], did = new Set();
  open.seen.forEach(check);
  while (answers.length) {
    const a = answers.pop(); if (did.has(a)) continue; did.add(a);
    const r = a.type === 'Identifier' && S.find(a);
    if (!isFn(a) && !(r && isFn(r.value))) { say(a, 'what answers a message: not followed'); continue; }
    const kinds = [Symbol('any other')], had = new Set();
    while (kinds.length) { const k = kinds.pop(); had.add(k); const w = runs(S, [a], k); w.seen.forEach(check); answers.push(...w.answers); for (const c of w.compared) if (!had.has(c) && !pressed.has(c) && !kinds.includes(c)) kinds.push(c); }
    // (an answer set only once a press has been sent is followed too)
    for (const k of pressed) answers.push(...runs(S, [a], k).answers);
  }
  return [...found.values()].sort((a, b) => a.line - b.line);
}

/* Whether a script writes over Figma's REST API: it names the API's address, and a request whose method is not said to be
   a read. `c` is its code with no comments. */
const posts = (c) => /\/\/api\.figma\.com\b/.test(c) && /\bmethod\s*:(?!\s*(['"`])(?:GET|HEAD)\1)/.test(c);

/* Every door of the tree: { file, what, bad } */
export function doors(root) {
  const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
  const all = execFileSync('git', ['-C', root, 'ls-files', '-z'], { encoding: 'utf8', maxBuffer: 1 << 28 }).split('\0').filter((f) => f && fs.existsSync(path.join(root, f)));
  const refusals = fs.existsSync(path.join(root, REFUSALS)) ? [...exportsOf(read(REFUSALS)).keys()].filter((n) => n.endsWith('Refusal')) : [];
  if (!refusals.length) throw new Error(`figma-doors: ${REFUSALS} exports no refusal`);
  const carriers = [], from = {};
  for (const [f, names] of Object.entries(CARRIERS)) {
    const has = exportsOf(read(f));
    for (const n of names) if (has.has(n)) { carriers.push(n); from[n] = f; } else throw new Error(`figma-doors: ${f} no longer exports ${n}: name what carries code to Figma now`);
  }
  const mains = new Set(all.filter((f) => /^plugins\/[^/]+\/manifest\.json$/.test(f)).map((f) => path.join(path.dirname(f), JSON.parse(read(f)).main || '')));
  const calls = new RegExp(`${word(carriers).source}\\s*\\(`), asks = new RegExp(`${word(refusals).source}\\s*\\(`);
  const tests = all.filter((f) => isTest(f) && /\.(?:mjs|js|cjs)$/.test(f)).map((f) => code(read(f)));
  const items = [], bases = all.map((f) => path.basename(f));
  for (const f of all.filter((x) => /\.(?:mjs|js|cjs)$/.test(x) && !isTest(x))) {
    const src = read(f), plugin = mains.has(f);
    if (!plugin && !/\/exec|\buse_figma\b|\/\/api\.figma\.com\b/.test(src) && !word(carriers).test(src)) continue;
    const c = code(src), sends = /['"`]\/exec['"`]|\buse_figma\b/.test(c) || calls.test(code(src, { blank: true }));
    if (!plugin && !sends && !posts(c)) continue;
    const waits = () => { const ui = JSON.parse(read(path.join(path.dirname(f), 'manifest.json'))).ui, at = ui && path.join(path.dirname(f), ui); return !unasked(src, at && fs.existsSync(path.join(root, at)) ? read(at) : '', api(root)).length; };
    items.push({ file: f, what: plugin ? 'a plugin' : sends ? 'code sent' : 'a REST write', bad: Number(!((plugin && waits()) || asks.test(code(src, { blank: true })) && tests.some((t) => expectsRefusal(t, f, bases.filter((x) => x === path.basename(f)).length > 1)))) });
  }
  if (!items.length) throw new Error('figma-doors: no way into Figma read');
  const open = new Set(items.filter((i) => i.bad).map((i) => i.file));
  // (what a door sends through: null is Figma itself, which nothing here can shut)
  const through = (f) => { const c = code(read(f)), called = code(read(f), { blank: true }); return [...(/(['"`])(?:mcp__\w+__)?[u]se_figma\1/.test(c) || posts(c) ? [null] : []), ...(/['"`]\/exec['"`]/.test(c) ? [f === SERVES ? null : SERVES] : []), ...carriers.filter((n) => from[n] !== f && new RegExp(`${word([n]).source}\\s*\\(`).test(called)).map((n) => from[n])]; };
  const says = (f) => /(?<![\w$])does(?![\w$])/.test(code(read(f), { blank: true }));
  const pastes = (f) => /\buse_figma\b/.test(code(read(f))) && !tests.some((t) => leavesDocument(t, f));
  for (let more = true; more;) {
    more = false;
    for (const i of items) if (i.bad && i.what !== 'a plugin' && says(i.file) && !pastes(i.file)) { const to = through(i.file); if (to.length && to.every((x) => x && !open.has(x))) { i.bad = 0; open.delete(i.file); more = true; } }
  }
  return items;
}

if (process.argv[1] && (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })() === fileURLToPath(import.meta.url)) {
  if (!counting()) { console.error('usage: figma-doors.mjs --count [--root <dir>] [--items]'); process.exit(2); }
  sayCount(doors(countRoot(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'))));
}
