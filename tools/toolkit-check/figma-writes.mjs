/*
 * What a script may write in Figma, read from its code and held to Figma's own plugin typings: figma-doors.mjs judges a
 * plugin by it, and component-contract/draw-target.mjs sendRefusal every call sent as a read. A call or a property set
 * passes only where it is shown to be no write: onto a value the script made, by a function of the script, by one the
 * language itself has, or by a listed read of Figma's. Everything else may write. Kept in a file of its own so
 * that door, which must answer at once, can load it with a plain require. Tested by test-figma-doors.mjs.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { scopesOf } from './scopes.mjs';

/* Figma's own typings say what a node has: every method, and every property that can be set. */
const TYPINGS = 'plugins/design-system-snapshot/node_modules/@figma/plugin-typings/plugin-api.d.ts';
/* The methods of the API that leave the document as it is. One missing here counts as a write, never the other way. */
const READS = new Set(`exportAsync findAll findAllWithCriteria findChild findChildren findOne getAvailableLibraryVariableCollectionsAsync
  getBytesAsync getCSSAsync getImageByHash getInstancesAsync getLocalEffectStylesAsync getLocalGridStylesAsync getLocalPaintStylesAsync
  getLocalTextStylesAsync getLocalVariableCollectionsAsync getLocalVariablesAsync getMainComponentAsync getNodeByIdAsync getPluginData
  getPluginDataKeys getPublishStatusAsync getRangeAllFontNames getRelaunchData getSharedPluginData getSharedPluginDataKeys getStyleByIdAsync getStyledTextSegments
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
  if (!at) throw new Error(`figma-writes: ${TYPINGS} is not installed, so what writes in Figma cannot be read: run (cd plugins/design-system-snapshot && pnpm install --frozen-lockfile)`);
  const text = fs.readFileSync(at, 'utf8'), methods = new Set(), props = new Set(), kinds = new Map();
  // (a method's own arguments and an options object's fields are deeper than two spaces, or in no node's interface)
  for (const [, name, up, body] of text.matchAll(/^(?:declare )?interface (\w+)(?:<[^{]*?>)?\s*(?:extends\s+([^{]*))?\{\n([\s\S]*?)^\}/gm)) {
    const k = kinds.get(name) || { up: [], props: [] }; kinds.set(name, k); k.up.push(...(up || '').match(/\w+/g) || []);
    for (const m of body.matchAll(/^  (readonly\s+)?([a-zA-Z]\w*)(?:<[^(]*>)?(\??:|\(|<$)/gm)) if (/[(<]/.test(m[3])) methods.add(m[2]); else if (!m[1]) k.props.push(m[2]);
  }
  const union = (name) => (new RegExp(`^(?:declare )?type ${name}\\s*=([^;]*?)(?=\\n(?:/|declare|type|interface|\\n))`, 'm').exec(text)?.[1] || '').match(/\w+/g) || [];
  const all = [...union('BaseNode'), ...union('SceneNode'), ...union('BaseStyle'), 'Variable', 'VariableCollection'], met = new Set();
  while (all.length) { const n = all.pop(), k = kinds.get(n); if (met.has(n) || !k) continue; met.add(n); k.props.forEach((x) => props.add(x)); all.push(...k.up); }
  if (!methods.has('setRelaunchData') || !['name', 'fills', 'description', 'characters'].every((x) => props.has(x))) throw new Error(`figma-writes: ${TYPINGS} is not read as it is written now`);
  const gone = [...READS].filter((n) => !methods.has(n));
  if (gone.length) throw new Error(`figma-writes: ${gone.join(', ')} said to read, and ${TYPINGS} has no such method`);
  // the fields that are a text, a number or a yes/no in everything that has one: never a node
  const kindsOf = new Map(); for (const [, name, type] of text.matchAll(/^ +(?:readonly )?([a-zA-Z]\w*)\??: ?(.*)$/gm)) kindsOf.set(name, [...(kindsOf.get(name) || []), type]);
  const plain = new Set([...kindsOf].filter(([, all]) => all.every((x) => /^(?:(?:string|number|boolean|null|undefined|'[^']*'|PluginAPI\['mixed'\])(?: \| |[,;]?$))+$/.test(x))).map(([n]) => n));
  // what every script has beside figma itself, and what the answer to its fetch has
  const world = fs.readFileSync(path.join(path.dirname(at), 'index.d.ts'), 'utf8'), named = (re) => [...world.matchAll(re)].map((m) => m[1]);
  const sandbox = new Set([...named(/^\s*function (\w+)\(/gm), ...named(/^\s*const (\w+): \(/gm), ...named(/^    (\w+)\(.*\): /gm)]);
  if (!plain.has('id') || plain.has('parent') || !sandbox.has('setTimeout') || !sandbox.has('json')) throw new Error(`figma-writes: ${TYPINGS} is not read as it is written now`);
  return (typed = { plain, sandbox, methods: new Set([...methods].filter((n) => !READS.has(n))), props });
}
/* What JavaScript itself has, asked of the engine and never listed: the methods its own values have, what each global has,
   which of those change what they are handed, and which methods call a function they are handed. */
const JS = (() => {
  const g = vm.runInNewContext('globalThis'), all = Object.getOwnPropertyNames(g), at = (o, k) => { try { return o[k]; } catch { return undefined; } };
  const runners = new Set(['eval', 'Function']), methods = new Set(), statics = new Set(), calls = new Set(['then', 'catch', 'finally', 'replace', 'replaceAll', 'setTimeout', 'setInterval']);
  const its = (o) => Object.getOwnPropertyNames(o).filter((k) => k !== 'constructor' && typeof at(o, k) === 'function');
  const changes = (f) => [[{ a: 1 }], ['a', { value: 1 }], ['a', 1], []].some((more) => { let did = false; const no = () => { did = true; return true; }; const p = new Proxy(function () {}, { set: no, defineProperty: no, deleteProperty: no, setPrototypeOf: no, preventExtensions: no, apply: no, construct: () => { did = true; return {}; } }); try { f(p, ...more); } catch { /* it asked for something else */ } return did; });
  for (const name of all) {
    const v = g[name]; if (runners.has(name) || !v || !/^(?:function|object)$/.test(typeof v) || name === 'globalThis') continue;
    if (typeof v === 'function') statics.add(name);
    for (const k of its(v)) if (!/^(?:Object|Reflect)$/.test(name) || !changes(v[k])) statics.add(`${name}.${k}`);
    if (typeof v === 'function' && v.prototype && name !== 'Object') its(v.prototype).forEach((k) => methods.add(k));
  }
  for (const k of its(g.Object.prototype)) if (!/^__/.test(k)) methods.add(k);
  for (const o of [[1, 2], new Set([1]), new Map([[1, 1]])]) for (const k of its(Object.getPrototypeOf(o))) { try { o[k]({}); } catch (e) { if (/is not a function/.test(e.message)) calls.add(k); } }
  return { methods, statics, calls, runners };
})();
/* Each time a script says a name, by the name: read once a tree. */
const names = new WeakMap();
const sayings = (S, name) => { if (!names.has(S)) { const by = new Map(); for (const n of S.all) if (n.type === 'Identifier') (by.has(n.name) ? by.get(n.name) : by.set(n.name, []).get(n.name)).push(n); names.set(S, by); } return names.get(S).get(name) || []; };
const isFn = (n) => Boolean(n) && /Function/.test(n.type);
const isMember = (n) => /^(?:Optional)?MemberExpression$/.test(n.type);
const isCall = (n) => /^(?:Optional)?CallExpression$/.test(n.type);
/* A member's name, by a dot or as a text in brackets, or null where it is worked out as it runs. */
const nameOf = (n) => (!n.computed ? n.property.name : n.property.type === 'StringLiteral' ? n.property.value : null);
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
export function unasked(main, ui, { methods, props, plain, sandbox }) {
  const S = scopesOf(main), found = new Map(), say = (n, what) => found.set(n.start, { line: n.loc.start.line, what });
  // every value a name is given after its first, null for one taken out of something
  const given = new Map(), give = (id, v) => { const r = S.find(id); if (r) given.set(r, [...(given.get(r) || []), v]); };
  const taken = (p) => { if (!p || isMember(p)) return; if (p.type === 'Identifier') give(p, null); else if (p.type === 'ObjectProperty') taken(p.value); else if (p.type === 'AssignmentPattern') taken(p.left); else S.kids(p).forEach(taken); };
  for (const n of S.all) {
    if (n.type === 'AssignmentExpression') { if (n.left.type === 'Identifier') give(n.left, n.right); else taken(n.left); }
    if (n.type === 'VariableDeclarator') { if (n.id.type !== 'Identifier') taken(n.id); else if (n.init && S.find(n.id)?.value !== n.init) give(n.id, n.init); }
    if (/^For(?:Of|In)Statement$/.test(n.type) && n.left.type !== 'VariableDeclaration') taken(n.left);
    if (isFn(n)) n.params.forEach((p) => { if (!/^(?:Identifier|AssignmentPattern)$/.test(p.type) || (p.left && p.left.type !== 'Identifier')) taken(p); });
  }
  /* What the script puts under each name of what it makes. A name of the language's or a field of Figma's says what it is
     only while the script puts nothing else under it: each value there its own, one still being asked about taken as so. */
  const under = new Map(), put = (k, v) => under.set(k, [...(under.get(k) || []), v]);
  for (const n of S.all) { if (/^(?:Object|Class)Property$/.test(n.type) && !n.computed && S.up.get(n).type !== 'ObjectPattern') put(n.key.name ?? n.key.value, n.value); if (n.type === 'AssignmentExpression' && isMember(n.left)) put(nameOf(n.left), n.right); }
  const unless = (is) => { const asked = new Map(); return { has: (k) => { if (!under.has(k)) return false; if (!asked.has(k)) { asked.set(k, false); asked.set(k, !under.get(k).every(is)); } return asked.get(k); } }; };
  const keys = unless((v) => own(v) || known(v)), filled = unless((v) => bare(v));
  const made = new Set([...under.keys(), ...S.all.filter((n) => /Method$/.test(n.type)).map((n) => n.key.name)]);
  // (a field the script writes in an object of its own, and no typing lets a node be given, is its own wherever it is set)
  const ours = new Set(S.all.filter((n) => n.type === 'ObjectProperty' && !n.computed && S.up.get(n).type === 'ObjectExpression').map((n) => n.key.name ?? n.key.value));
  const returned = new Map(); // (each function's own returns, read once)
  for (const n of S.all) if (n.type === 'ReturnStatement' && n.argument) { let u = n; while (u && !isFn(u) && !/Method$/.test(u.type)) u = S.up.get(u); returned.set(u, [...(returned.get(u) || []), n.argument]); }
  const results = (f) => (f.body.type !== 'BlockStatement' ? [f.body] : returned.get(f) || []);
  const fnOf = (n) => { if (isFn(n)) return n; const r = n && n.type === 'Identifier' && S.find(n); return r && isFn(r.value) && !given.has(r) ? r.value : null; };
  /* What a function's own argument may be: what each call of it hands over, or null where one of them is not seen. */
  const handed = (h) => {
    const to = h.to, u = S.up.get(to), id = to.id || (u.type === 'VariableDeclarator' && u.init === to ? u.id : null);
    if (!id || !(S.find(id)?.value === to)) return null;
    const out = sayings(S, id.name).filter((x) => x !== id && S.find(x)?.value === to).map((x) => { const c = S.up.get(x); return isCall(c) && c.callee === x && !c.arguments.some((a) => a.type === 'SpreadElement') ? c.arguments[h.i] || true : null; });
    const p = to.params[h.i]; if (p.type === 'AssignmentPattern') out.push(p.right);
    return out.length && !out.includes(null) ? out.filter((x) => x !== true) : null;
  };
  /* Whether all a script's own table is given is its own too: each value put in it, seen because the table is never handed on. */
  const holds = (n, deep = 0) => {
    if (!n || deep > 9) return false;
    if (n.type === 'AwaitExpression') return holds(n.argument, deep + 1);
    if (n.type !== 'Identifier') return own(n, deep + 1) && inside(n, deep + 1);
    const r = S.find(n); if (!r || !own(n, deep + 1)) return false;
    const mine = (v) => own(v, deep + 1) && inside(v, deep + 1), puts = [...(r.value ? [r.value] : []), ...(given.get(r) || [])].flatMap((v) => (v?.type === 'ObjectExpression' ? v.properties.map((p) => p.value || p) : v?.type === 'ArrayExpression' ? v.elements : isFn(v) ? [] : v && !v.arguments?.length && v.type === 'NewExpression' ? [] : [v])); let out = false;
    const all = sayings(S, n.name).filter((x) => S.find(x) === r).every((x) => {
      let at = x, up = S.up.get(x);
      if (up.type === 'VariableDeclarator' && up.id === x) return inside(up.init, deep + 1);
      if (up.type === 'AssignmentExpression' && up.left === x) return inside(up.right, deep + 1);
      if (!isMember(up) || up.object !== x) return !(isCall(up) && up.arguments.includes(x)) && !HANDS.test(up.type);
      // (whatever a method is, it puts there only what it is handed; a function it is handed may take the table itself)
      while ((isMember(up) && up.object === at) || (isCall(up) && up.callee === at)) {
        if (isCall(up)) for (const a of up.arguments) { if (isFn(a) ? a.params.length > 2 : !mine(a)) return false; if (isFn(a)) out ||= a.params.length > 0; else puts.push(a); }
        at = up; up = S.up.get(at);
      }
      if (up.type === 'AssignmentExpression' && up.left === at) { puts.push(up.right); return mine(up.right); }
      out ||= HANDS.test(up.type) || (isCall(up) && up.arguments.includes(at)) || /^For/.test(up.type);
      return true;
    });
    // (a list in the table, handed on by itself, may be given anything there)
    return all && (!out || puts.every((v) => !v || bare(v)));
  };
  const HANDS = /^(?:VariableDeclarator|AssignmentExpression|ObjectProperty|ArrayExpression|ReturnStatement|SpreadElement|ArrowFunctionExpression|ConditionalExpression|LogicalExpression)$/;
  const isPlain = (n) => isMember(n) && plain.has(nameOf(n)) && !filled.has(nameOf(n)) && !keys.has(null); // (a name worked out as it runs may be this one)
  const bare = (n) => (/^(?:Logical|Conditional)Expression$/.test(n.type) ? bare(n.right || n.consequent) && bare(n.left || n.alternate) : false) || /Literal$|Function|Method$|^(?:Binary|Unary|Update)Expression$/.test(n.type) || isPlain(n) || (n.type === 'Identifier' && Boolean(S.find(n)?.value) && !given.has(S.find(n)) && !/^(?:Handed|Walked)$/.test(S.find(n).value.type) && bare(S.find(n).value));
  const inside = (n, deep) => {
    if (!n || /Literal$|Function|^(?:Binary|Unary|Update)Expression$/.test(n.type)) return true;
    if (deep > 9) return false;
    if (n.type === 'ObjectExpression') return n.properties.every((p) => (p.type === 'ObjectMethod' && p.kind === 'method') || (p.type === 'ObjectProperty' ? own(p.value, deep + 1) && inside(p.value, deep + 1) : p.type === 'SpreadElement' && holds(p.argument, deep + 1)));
    if (n.type === 'ArrayExpression') return n.elements.every((e) => !e || (e.type === 'SpreadElement' ? holds(e.argument, deep + 1) : own(e, deep + 1) && inside(e, deep + 1)));
    if (n.type === 'NewExpression') return n.arguments.every((a) => holds(a, deep + 1));
    if (n.type === 'Identifier' || n.type === 'AwaitExpression') return holds(n, deep + 1);
    if (n.type === 'LogicalExpression') return inside(n.left, deep + 1) && inside(n.right, deep + 1);
    if (n.type === 'ConditionalExpression') return inside(n.consequent, deep + 1) && inside(n.alternate, deep + 1);
    if (isCall(n)) return /^(?:JSON\.parse|Object\.keys|figma\.clientStorage\.getAsync)$/.test(said(n.callee)) || (JS.statics.has(said(n.callee)) || said(n.callee) === 'Object.assign' ? n.arguments.every((a) => (isFn(a) ? results(a).every((x) => own(x, deep + 1) && inside(x, deep + 1)) : holds(a, deep + 1))) : fnOf(n.callee) ? results(fnOf(n.callee)).every((x) => inside(x, deep + 1)) : own(n, deep + 1));
    return isPlain(n) || (isMember(n) && holds(n.object, deep + 1));
  };
  // whether an expression is a value of the script's own, never a node of the document
  const own = (n, deep = 0) => {
    if (!n || deep > 9) return false;
    if (/^(?:Object|Array)Expression$|Literal$|Function|^(?:Binary|Unary|Update)Expression$/.test(n.type)) return true;
    if (n.type === 'NewExpression') return n.callee.type === 'Identifier' && (S.find(n.callee) ? /^Class/.test(S.find(n.callee).value?.type) : JS.statics.has(n.callee.name));
    if (n.type === 'LogicalExpression') return own(n.left, deep + 1) && own(n.right, deep + 1);
    if (n.type === 'ConditionalExpression') return own(n.consequent, deep + 1) && own(n.alternate, deep + 1);
    if (n.type === 'AssignmentExpression' || n.type === 'AwaitExpression') return own(n.right || n.argument, deep + 1);
    if (isCall(n)) {
      const c = n.callee, s = said(c), f = fnOf(c);
      if (/^(?:JSON\.parse|Object\.(?:create|fromEntries|keys|values|entries)|Array\.(?:from|of)|figma\.clientStorage\.getAsync)$/.test(s) && (/^figma/.test(s) || !S.find(c.object))) return true;
      if (s === 'Object.assign') return own(n.arguments[0], deep + 1);
      if (f) { const r = results(f); return !f.generator && r.every((x) => own(x, deep + 1)); }
      return isMember(c) && JS.methods.has(nameOf(c)) && !keys.has(nameOf(c)) && holds(c.object, deep + 1) && n.arguments.every((a) => (isFn(a) ? results(a).every((x) => own(x, deep + 1)) : own(a, deep + 1)));
    }
    if (isMember(n)) return isPlain(n) || holds(n.object, deep + 1);
    if (n.type === 'Identifier') {
      const r = S.find(n); if (!r) return n.name === 'undefined';
      const more = given.get(r) || [], first = r.value?.type === 'Handed' ? handed(r.value) : r.value?.type === 'Walked' ? (holds(r.value.of, deep + 1) ? [] : null) : r.value ? [r.value] : more.length ? [] : null;
      return Boolean(first) && [...first, ...more].every((v) => own(v, deep + 1));
    }
    return false;
  };
  /* Whether what is called is shown to be no write: a function of the script, which is read where it is said; one of the
     language's that changes nothing it is handed; a read of Figma's. Anything else may write. */
  const known = (c, deep = 0) => {
    if (!c || deep > 9) return false;
    if (isFn(c) || c.type === 'Super') return true;
    if (c.type === 'LogicalExpression') return known(c.left, deep + 1) && known(c.right, deep + 1);
    if (c.type === 'ConditionalExpression') return known(c.consequent, deep + 1) && known(c.alternate, deep + 1);
    if (c.type === 'Identifier') {
      const r = S.find(c); if (!r) return JS.statics.has(c.name) || sandbox.has(c.name);
      const v = r.value, rest = given.get(r) || [];
      if (!rest.every((x) => x && (known(x, deep + 1) || /^(?:NullLiteral|BooleanLiteral)$/.test(x.type)))) return false;
      if (!v) return rest.length > 0;
      if (v.type === 'Walked') return v.of.type === 'ArrayExpression' ? v.of.elements.every((e) => known(e, deep + 1)) : holds(v.of, deep + 1);
      if (v.type !== 'Handed') return /^Class/.test(v.type) || known(v, deep + 1);
      const u = S.up.get(v.to);
      if (u.type === 'NewExpression' && said(u.callee) === 'Promise' && !S.find(u.callee)) return true;
      if (isCall(u) && isMember(u.callee) && JS.calls.has(nameOf(u.callee))) return u.callee.object.type === 'ArrayExpression' ? u.callee.object.elements.every((e) => known(e, deep + 1)) : holds(u.callee.object, deep + 1);
      const from = handed(v); return Boolean(from) && from.every((x) => known(x, deep + 1));
    }
    if (isCall(c)) { const f = fnOf(c.callee); return Boolean(f) && results(f).length > 0 && results(f).every((x) => known(x, deep + 1)); }
    if (!isMember(c)) return false;
    const name = nameOf(c), o = c.object;
    if (name === null) return holds(o, deep + 1);
    if (ASIDE.test(said(o)) && said(o) !== 'figma.currentPage' && said(o) !== 'figma.currentPage.selection') return true;
    if (o.type === 'Identifier' && !S.find(o) && (JS.statics.has(`${o.name}.${name}`) || o.name === 'console')) return true;
    if (/^(?:call|apply|bind)$/.test(name)) return known(o, deep + 1);
    if (READS.has(name) || (methods.has(name) && !own(o))) return true; // (a write is said where it is named, called or not)
    if ((JS.methods.has(name) || sandbox.has(name)) && !keys.has(name)) return true; // (no node has a method of the language's: the typings say so)
    return o.type === 'ThisExpression' ? made.has(name) && !keys.has(name) : holds(o, deep + 1);
  };
  const check = (n) => {
    if (n.type === 'Identifier' && !S.find(n) && (JS.runners.has(n.name) || n.name === 'widget')) { const u = S.up.get(n); if (!(isMember(u) && u.property === n && !u.computed) && !(/Property$/.test(u.type) && u.key === n)) say(n, `${n.name}: not followed`); }
    if (n.type === 'ObjectPattern') for (const p of n.properties) if (p.key && methods.has(p.key.name ?? p.key.value)) say(n, `${p.key.name ?? p.key.value} taken from what has it`);
    // (a list or an object taken apart, or a loop, sets a property as an assignment does)
    const into = isMember(n) && S.up.get(n), held = into && into.type === 'ObjectProperty' && into.value === n ? S.up.get(into) : into;
    const set = into && (/^(?:Array|Object)Pattern$|^RestElement$/.test(held.type) || (/^(?:AssignmentPattern|ForOfStatement|ForInStatement)$/.test(into.type) && into.left === n)) ? n : n.type === 'AssignmentExpression' ? n.left : n.type === 'UpdateExpression' || (n.type === 'UnaryExpression' && n.operator === 'delete') ? n.argument : null;
    if (set && isMember(set) && !ASIDE.test(said(set)) && said(set) !== 'figma.ui.onmessage' && !own(set.object) && !(ours.has(nameOf(set)) && !props.has(nameOf(set)))) say(n, nameOf(set) === null ? 'a property set by a name worked out as it runs' : `${said(set)} set`);
    if (isMember(n) && methods.has(nameOf(n)) && !own(n.object) && !(ASIDE.test(said(n.object)) && said(n.object) !== 'figma.currentPage')) say(n, said(n));
    if (isMember(n) && n.computed && said(n.object) === 'figma' && nameOf(n) === null) say(n, 'a method called by a name worked out as it runs');
    if (n.type === 'ImportExpression') say(n, 'import: not followed');
    const c = isCall(n) || n.type === 'NewExpression' ? n.callee : n.type === 'TaggedTemplateExpression' ? n.tag : null; if (!c) return;
    // (what the language's own function changes is the first thing it is handed)
    if (isMember(c) && c.object.type === 'Identifier' && !S.find(c.object) && /^(?:Object|Reflect)$/.test(c.object.name) && !JS.statics.has(said(c))) { if (!nameOf(c) || !own(n.arguments[0]) || said(c) === 'Reflect.apply' || said(c) === 'Reflect.construct') say(n, `${said(c)} onto what may be a node`); return; }
    if (!known(c)) say(n, isMember(c) && nameOf(c) === null ? 'a method called by a name worked out as it runs' : `${said(c)}: not shown to be no write`);
    // (a function handed to what calls it is called)
    const f = n.arguments && n.arguments[0], name = isMember(c) ? nameOf(c) : c.name;
    for (const a of (JS.calls.has(name) && n.arguments) || []) if ((a.type === 'Identifier' || isMember(a)) && (a === f || name === 'then' || name === 'replace' || name === 'replaceAll') && !own(a) && !known(a)) say(a, `${said(a)}: not shown to be no write`);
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
