/*
 * What a script may write in Figma, read from its code and held to Figma's own plugin typings: figma-doors.mjs judges a
 * plugin by it, and component-contract/draw-target.mjs sendRefusal every call sent as a read. A call or a property set
 * passes only where it is shown to be no write: onto a value the script made, by a function of the script, by one the
 * language itself has, or by a listed read of Figma's. Everything else may write. It guards against a write sent by mistake; code
 * written to get past it is out of its reach. Kept in a file of its own so
 * that door, which must answer at once, can load it with a plain require. Tested by test-figma-doors.mjs.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { scopesOf } from '../shared/scopes.mjs';
import API from './figma-api.json' with { type: 'json' };

/* Figma's own typings say what a node has: every method, and every property that can be set. */
const TYPINGS = 'plugins/design-system-snapshot/node_modules/@figma/plugin-typings/plugin-api.d.ts';
/* A method hands something back and changes nothing where it is a `get…`, or where every description of it there opens by one
   of these words; a `load…` that hands nothing back brings in what is already there. */
const TELLS = /^(?:Returns|Retrieves|Searches|Lists|Exports|Decodes)\b/;
/* What only the person's window, the plugin's own run or a value's modes are asked, whose descriptions there say so in no
   one way: judged one by one. One missing here counts as a write, never the other way. */
const JUDGED = 'closePlugin notify off on once openExternal setCurrentPageAsync showUI valuesByModeForCollectionAsync'.split(' ');
/* What is the window's, the machine's or the person's view, never the document's. */
const ASIDE = /^figma\.(?:ui|clientStorage|viewport|currentPage|skipInvisibleInstanceChildren|currentPage\.selection)$/;
const PRESS = new Set(['click', 'submit', 'keydown']);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), KEPT = 'tools/toolkit-check/figma-api.json';
/* What the typings say, by the kept file: a judge that answers at once, with or without the package installed. */
let kept = null;
export const api = () => (kept ??= Object.fromEntries(Object.entries(API.names).map(([k, v]) => [k, new Set(v.split(' '))])));
/* The same lists read from the installed typings, each sorted: what --write keeps and --check compares. */
export function derive() {
  const at = path.join(ROOT, TYPINGS);
  if (!fs.existsSync(at)) throw new Error(`figma-writes: ${TYPINGS} is not installed, so what writes in Figma cannot be read: run (cd plugins/design-system-snapshot && pnpm install --frozen-lockfile)`);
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
  const gone = JUDGED.filter((n) => !methods.has(n));
  if (gone.length) throw new Error(`figma-writes: ${gone.join(', ')} judged one by one, and ${TYPINGS} has no such method`);
  // (each declaration of a method, with the description right above it: an overload with none is told by the one before)
  const told = new Map(); let doc = null;
  for (const [, note, name, sign] of text.matchAll(/^  \/\*\*((?:(?!\*\/)[\s\S])*)\*\/\n|^  ([a-zA-Z]\w*)(?:<[^(]*>|<\n[\s\S]*?\n  >)?\(([\s\S]*?)\n(?=  \S|\})/gm)) {
    if (note !== undefined) { doc = note.replace(/^[\s*]+/gm, '').trim(); continue; }
    if (!told.has(name)) told.set(name, []);
    told.get(name).push({ doc: doc ?? told.get(name).at(-1)?.doc ?? '', nothing: /\): (?:Promise<)?void\b/.test(sign) }); doc = null;
  }
  const reads = new Set([...JUDGED, ...[...methods].filter((n) => { const all = told.get(n) || []; return all.length && (all.every((d) => !d.nothing && (/^get[A-Z]/.test(n) || TELLS.test(d.doc))) || (/^load[A-Z]/.test(n) && all.every((d) => d.nothing))); })]);
  // the fields that are a text, a number or a yes/no in everything that has one: never a node
  const kindsOf = new Map(); for (const [, name, type] of text.matchAll(/^ +(?:readonly )?([a-zA-Z]\w*)\??: ?(.*)$/gm)) kindsOf.set(name, [...(kindsOf.get(name) || []), type]);
  const bare = (x) => /^(?:(?:string|number|boolean|null|undefined|'[^']*'|PluginAPI\['mixed'\])(?: \| |[,;]?$))+$/.test(x);
  const plain = new Set([...kindsOf].filter(([, all]) => all.every(bare)).map(([n]) => n));
  // those that are a table of such, written out where the field is
  const flat = new Set([...text.matchAll(/^  (?:readonly )?(\w+)\??: \{\n((?:    .*\n)+)  \}/gm)].filter(([, name, body]) => kindsOf.get(name).every((x) => x === '{') && body.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').filter((l) => l.trim()).every((l) => bare(/^    (?:readonly )?(?:\w+|\[\w+ in \w+\])\??: ?(.*)$/.exec(l)?.[1] || '?'))).map((m) => m[1]));
  // what every script has beside figma itself, and what the answer to its fetch has
  const world = fs.readFileSync(path.join(path.dirname(at), 'index.d.ts'), 'utf8'), named = (re) => [...world.matchAll(re)].map((m) => m[1]);
  const sandbox = new Set([...named(/^\s*function (\w+)\(/gm), ...named(/^\s*const (\w+): \(/gm), ...named(/^    (\w+)\(.*\): /gm)]);
  if (!plain.has('id') || plain.has('parent') || !sandbox.has('setTimeout') || !sandbox.has('json')) throw new Error(`figma-writes: ${TYPINGS} is not read as it is written now`);
  const typings = [...kindsOf.keys(), ...methods, 'length', 'size', 'message', 'stack', 'index', 'groups'];
  return Object.fromEntries(Object.entries({ plain, flat, sandbox, reads, typings, methods: [...methods].filter((n) => !reads.has(n)), props }).map(([k, v]) => [k, [...new Set(v)].sort()]));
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
const kind = (re) => { const by = new Map(); return (n) => { let is = by.get(n.type); if (is === undefined) by.set(n.type, is = re.test(n.type)); return is; }; }; // (each type is tested once)
const isFunction = kind(/Function/), isFn = (n) => Boolean(n) && isFunction(n);
const isMember = kind(/^(?:Optional)?MemberExpression$/);
const isCall = kind(/^(?:Optional)?CallExpression$/);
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

/* The syntax the judge knows, and nothing else: a kind of node not here is said, never passed. What each does is read
   where it is met: a value by `own`, what is called by `known`, what is put in a table by `put`. */
const KINDS = new Set(`Program BlockStatement EmptyStatement ExpressionStatement ReturnStatement ThrowStatement BreakStatement ContinueStatement LabeledStatement
  IfStatement SwitchStatement SwitchCase TryStatement CatchClause ForStatement ForOfStatement ForInStatement WhileStatement DoWhileStatement VariableDeclaration VariableDeclarator
  FunctionDeclaration FunctionExpression ArrowFunctionExpression ObjectMethod Identifier ThisExpression TaggedTemplateExpression TemplateLiteral TemplateElement ClassDeclaration ClassBody
  StringLiteral NumericLiteral BooleanLiteral NullLiteral BigIntLiteral RegExpLiteral ObjectExpression ObjectProperty ArrayExpression SpreadElement
  ObjectPattern ArrayPattern AssignmentPattern RestElement MemberExpression OptionalMemberExpression CallExpression OptionalCallExpression NewExpression AwaitExpression
  UnaryExpression UpdateExpression BinaryExpression LogicalExpression ConditionalExpression AssignmentExpression SequenceExpression ParenthesizedExpression`.split(/\s+/));
/* The language's own that hand back a value of the script's: a text, a number, or a new table. What a table is given is `put`. */
const PURE = /^(?:JSON\.(?:parse|stringify)|Object\.(?:fromEntries|keys|values|entries)|Array\.(?:from|of|isArray)|String|Number|Boolean|parseInt|parseFloat|isNaN|Math\.\w+|Number\.\w+|Date\.now|String\.fromCharCode|encodeURIComponent|decodeURIComponent|figma\.clientStorage\.getAsync)$/;
const TABLES = /^(?:Map|Set|WeakMap|WeakSet|Array|Date|RegExp|\w*Error|\w+Array)$/;
/* The methods of a list, a table or a text that hand back a new one, or itself; and those that keep nothing they are handed. */
const FRESH = /^(?:map|filter|slice|concat|sort|toSorted|reverse|flat|flatMap|split|entries|keys|values|set|add|push|join|trim|replace|replaceAll|includes|indexOf|has|some|every|findIndex|toFixed|toString|toLowerCase|toUpperCase|startsWith|endsWith|padStart|padEnd|match|test)$/;
const KEEPS_NONE = /^(?:includes|indexOf|has|get|delete|forEach|isArray|stringify|String|Number|Boolean|keys|isInteger|isFinite)$/;

/* Every write a plugin can make with no press behind it: { line, what, inner? }, `inner` a call that is unshown but names no
   write, by a graph of its main file and of what its
   window sends. A write passes only where neither opening the plugin, nor an event it listens to, nor a message sent
   without a press reaches it. What the graph cannot follow, and syntax the judge does not know, is on the list. */
export function unasked(main, ui, { methods, props, plain, flat, sandbox, reads, typings }) {
  const S = scopesOf(main), find = S.find, where = new Map();
  S.find = (n) => { let r = where.get(n); if (r === undefined) where.set(n, r = find(n)); return r; }; // (each name is looked up once)
  const found = new Map(), say = (n, what, inner) => found.set(n.start, { line: n.loc.start.line, what, ...(inner && { inner }) });
  const unbound = (n) => n.type === 'Identifier' && !S.find(n);
  const its = (c, re) => { let o = c; while (isMember(o)) o = o.object; return unbound(o) && re.test(said(c)); }; // a global of that name, and no name of the script's
  // every value a name is given after its first; one taken out of something is { type: 'Taken', of, key }, its key as a table's below
  const given = new Map(), give = (id, v) => { const r = S.find(id); if (r) given.set(r, [...(given.get(r) || []), v]); };
  /* What the script puts in a table, by the name it is put under: '*' a place in a list, '?' a name worked out as it runs. */
  const puts = [], named = [], put = (key, v, into, copied) => { puts.push([key, v]); if (key === '?') named.push([v, into, copied]); }, keyOf = (m) => nameOf(m) ?? (m.property.type === 'NumericLiteral' ? '*' : '?');
  const taken = (p, of, key = null) => {
    if (!p) return; const v = { type: 'Taken', of, key };
    if (p.type === 'Identifier') give(p, v); else if (isMember(p)) put(keyOf(p), v);
    else if (p.type === 'AssignmentPattern') { taken(p.left, of, key); taken(p.left, p.right, '='); }
    else if (p.type === 'ObjectPattern') for (const x of p.properties) taken(x.value || x.argument, of, x.computed ? '?' : !x.key ? null : x.key.name ?? x.key.value);
    else S.kids(p).forEach((k) => taken(k.type === 'RestElement' ? k.argument : k, of));
  };
  const returned = new Map(), made = new Set(), ours = new Set(); // each function's returns; the names the script puts things under; those in an object it writes out
  for (const n of S.all) {
    if (n.type === 'AssignmentExpression') { if (n.left.type === 'Identifier') give(n.left, n.right); else if (isMember(n.left)) put(keyOf(n.left), n.right, n.left.object); else taken(n.left, n.right); }
    if (n.type === 'VariableDeclarator' && !/^For(?:Of|In)/.test(S.up.get(S.up.get(n)).type)) { if (n.id.type !== 'Identifier') taken(n.id, n.init); else if (n.init && S.find(n.id)?.value !== n.init) give(n.id, n.init); }
    if (/^For(?:Of|In)Statement$/.test(n.type)) { const l = n.left.type === 'VariableDeclaration' ? n.left.declarations[0].id : n.left; if (n.type === 'ForInStatement') taken(l, { type: 'StringLiteral' }); else if (l === n.left || l.type !== 'Identifier') taken(l, n.right); }
    if (isFn(n) || /Method$/.test(n.type)) n.params.forEach((p) => { if (!/^(?:Identifier|AssignmentPattern)$/.test(p.type) || (p.left && p.left.type !== 'Identifier')) taken(p, null); });
    if (n.type === 'ReturnStatement' && n.argument) { let u = n; while (u && !isFn(u) && !/Method$/.test(u.type)) u = S.up.get(u); returned.set(u, [...(returned.get(u) || []), n.argument]); }
    if (n.type === 'ObjectExpression') for (const p of n.properties) { const k = !p.key || p.computed ? '?' : p.key.name ?? p.key.value; put(k, p.type === 'ObjectProperty' ? p.value : p.argument || p, n, !p.key); if (p.key) { made.add(k); ours.add(k); } }
    if (n.type === 'ArrayExpression') for (const e of n.elements) if (e) put('*', e.argument || e);
  }
  for (const [k] of puts) made.add(k);
  const at = new Map(); // what is put under each name, filled once every put is found
  const renamed = (n) => n?.type === 'ClassDeclaration' && !n.body.body.length && n.superClass?.type === 'Identifier' && its(n.superClass, /^\w*Error$/);
  const results = (f) => (f.body.type !== 'BlockStatement' ? [f.body] : returned.get(f) || []);
  const fnOf = (n) => { if (isFn(n)) return n; const r = n && n.type === 'Identifier' && S.find(n); return r && isFn(r.value) && !given.has(r) ? r.value : null; };
  /* What a function's own argument may be: what each call of it hands over, or null where one of them is not seen. */
  const handedTo = new Map(), handed = (h) => { if (!handedTo.has(h)) handedTo.set(h, seenCalls(h)); return handedTo.get(h); };
  const seenCalls = (h) => {
    const to = h.to, u = S.up.get(to), id = to.id || (u.type === 'VariableDeclarator' && u.init === to ? u.id : null);
    if (!id || !(S.find(id)?.value === to)) return null;
    const out = sayings(S, id.name).filter((x) => x !== id && S.find(x)?.value === to).map((x) => { const c = S.up.get(x); return isCall(c) && c.callee === x && !c.arguments.some((a) => a.type === 'SpreadElement') ? c.arguments[h.i] || true : null; });
    const p = to.params[h.i]; if (p.type === 'AssignmentPattern') out.push(p.right);
    return out.length && !out.includes(null) ? out.filter((x) => x !== true) : null;
  };
  /* What is not the script's own, found by going round until nothing is added: names and functions (`figmas`), and the
     names a table holds such a value under (`held`; `loose`: one that may be a function nobody read). A table is not
     followed to where it goes: what one is given, any may hold. */
  const figmas = new Set(), held = new Set(), loose = new Set();
  /* A table a name holds, empty at first and said only to put something in it by an assignment or to take something out:
     what is put there is all it holds, whatever other tables hold. A table given what is not the script's is `mixed`. */
  const closed = new Map(), mixed = new Set();
  const inside = (o) => { const r = o.type === 'Identifier' && S.find(o); return Boolean(r) && Boolean(closed.get(r)) && !mixed.has(r); };
  const TAKES = /^(?:VariableDeclarator|(?:Optional)?(?:Member|Call)Expression|(?:Assignment|Unary|Update|Binary|Logical|Conditional)Expression|IfStatement|ReturnStatement)$/;
  const putIn = (r, name) => {
    const v = r.value, empty = v && ((v.type === 'ObjectExpression' && !v.properties.length) || (isCall(v) && its(v.callee, /^Object\.create$/) && v.arguments.length === 1 && v.arguments[0].type === 'NullLiteral'));
    if (!empty || r.written || given.has(r)) return null;
    const out = [];
    for (const x of sayings(S, name)) {
      const m = S.up.get(x), u = S.up.get(m); if (S.find(x) !== r || (m.type === 'VariableDeclarator' && m.id === x) || (!m.computed && ((isMember(m) && m.property === x) || (m.type === 'ObjectProperty' && m.key === x && !m.shorthand)))) continue;
      if (!isMember(m) || m.object !== x || !TAKES.test(u.type) || (isCall(u) && u.callee === m)) return null;
      if (u.type === 'AssignmentExpression' && u.left === m) out.push(u.right);
    }
    return out;
  };
  const clean = (k) => !held.has(k) && !held.has('?');
  const isPlain = (k) => plain.has(k) && clean(k);
  // (a function written where a list or a table of the script's own goes through itself is handed what that one holds)
  const through = (h) => { const u = S.up.get(h.to); return isCall(u) && u.arguments.includes(h.to) && isMember(u.callee) && JS.calls.has(nameOf(u.callee)) && !made.has(nameOf(u.callee)) ? u.callee.object : null; };
  /* Whether an expression is a value of the script's own: made by syntax or a call listed here, and never a node. */
  const own = (n) => {
    if (!n) return false;
    if (n.type === 'Taken') return n.key === '=' ? own(n.of) : isPlain(n.key) || (own(n.of) && !held.size);
    if (n.type === 'Handed') { const h = handed(n); return h ? h.every(own) : !held.size && own(through(n)); }
    if (n.type === 'Walked') return own(n.of) && !held.size;
    if (isFn(n) || n.type === 'ObjectMethod') return !figmas.has(n);
    if (/Literal$|^(?:Object|Array|Binary|Unary|Update)Expression$/.test(n.type)) return true;
    if (n.type === 'LogicalExpression') return own(n.left) && own(n.right);
    if (n.type === 'ConditionalExpression') return own(n.consequent) && own(n.alternate);
    if (n.type === 'AssignmentExpression') return own(n.right) && (!/[|&?]=$/.test(n.operator) || own(n.left));
    if (n.type === 'AwaitExpression') return own(n.argument);
    if (n.type === 'NewExpression') return its(n.callee, TABLES) || (n.callee.type === 'Identifier' && renamed(S.find(n.callee)?.value));
    if (n.type === 'Identifier') { const r = S.find(n); return r ? !figmas.has(r) : /^(?:undefined|NaN|Infinity)$/.test(n.name); }
    if (isMember(n)) { const k = nameOf(n); return isPlain(k) || inside(n.object) || (own(n.object) && (k === null ? !held.size : clean(k))); }
    if (!isCall(n)) return false;
    const c = n.callee, f = fnOf(c);
    if (its(c, PURE)) return !/^JSON\.parse$/.test(said(c)) || n.arguments.length === 1; // (a second argument puts there what it likes)
    if (its(c, /^Object\.create$/)) return n.arguments.length === 1 && n.arguments[0].type === 'NullLiteral';
    if (its(c, /^Object\.assign$/)) return own(n.arguments[0]);
    if (f) return !figmas.has(f);
    return isMember(c) && JS.methods.has(nameOf(c)) && !made.has(nameOf(c)) && clean('?') && own(c.object) && (FRESH.test(nameOf(c)) || !held.size);
  };
  /* Whether a value may be a function nobody read: taken by a name worked out as it runs, or by one no typing has, or out of
     a table that was given one. A method of Figma's is said where it is named. */
  const strange = new Set(), index = (k) => { const r = k.type === 'Identifier' && S.find(k); return k.type === 'NumericLiteral' || (k.type === 'BinaryExpression' && k.operator === '-') || Boolean(r && r.value && [r.value, ...(given.get(r) || [])].every((v) => v.type === 'NumericLiteral' || (v.type === 'BinaryExpression' && v.operator === '-'))); };
  /* Whether a value may be, or hold, an object or a list the script made: what comes out of what Figma hands back does not,
     unless the script puts something in that. Found once, by going round: the names and functions that may (`mades`). */
  const mades = new Set(), KEEPS = /^(?:filter|slice|sort|toSorted|reverse|find|findLast|at|pop|shift|flat|catch)$/;
  const may = (n) => {
    if (!n || /Literal$|^(?:Binary|Unary|Update)Expression$/.test(n.type)) return false;
    if (n.type === 'Taken') return may(n.of);
    if (n.type === 'Walked') return may(n.of);
    if (n.type === 'Handed') { const l = handed(n); return l ? l.some(may) : !through(n) || may(through(n)); }
    if (n.type === 'LogicalExpression') return may(n.left) || may(n.right);
    if (n.type === 'ConditionalExpression') return may(n.consequent) || may(n.alternate);
    if (n.type === 'AssignmentExpression' || n.type === 'AwaitExpression') return may(n.right || n.argument);
    if (n.type === 'Identifier') { const r = S.find(n); return Boolean(r) && mades.has(r); }
    if (isMember(n)) return !(plain.has(nameOf(n)) && !made.has(nameOf(n))) && may(n.object);
    if (!isCall(n)) return true;
    const f = fnOf(n.callee); if (f) return mades.has(f);
    return !its(n.callee, /^figma\./) && !(isMember(n.callee) && (KEEPS.test(nameOf(n.callee)) || reads.has(nameOf(n.callee))) && !may(n.callee.object));
  };
  const PUTS = /^(?:push|unshift|splice|fill|set|add)$/, filled = S.all.flatMap((n) => (n.type === 'AssignmentExpression' && isMember(n.left) ? [n.left.object] : isCall(n) && isMember(n.callee) && PUTS.test(nameOf(n.callee)) ? [n.callee.object] : []));
  const sorted = () => {
    for (let size = -1; size !== mades.size;) {
      size = mades.size;
      for (const r of names) if (!mades.has(r) && [r.value, ...(given.get(r) || [])].some(may)) mades.add(r);
      for (const f of fns) if (!mades.has(f) && results(f).some(may)) mades.add(f);
    }
    return filled.every(may);
  };
  /* Whether a value may come from what `hit` tells: true, false, or null to follow it on, by the names things are put under.
     What it cannot follow may. */
  // (what Object.values or entries lists may be under any name)
  const spread = S.all.some((n) => { const u = S.up.get(n); return n.type === 'Identifier' && n.name === 'Object' && !S.find(n) && !(isMember(u) && u.object === n && !/^(?:values|entries)$/.test(nameOf(u) ?? 'values')) && !(isMember(u) && u.property === n && !u.computed); });
  const from = (n, hit, made, had = new Set()) => {
    if (!n || had.has(n)) return false;
    had.add(n); const h = hit(n); if (h !== null) return h;
    if (made && apart && (isMember(n) || /^(?:Taken|Walked)$/.test(n.type) || (n.type === 'Handed' && !handed(n)) || (isCall(n) && !fnOf(n.callee))) && !may(n)) return false; // (out of Figma's own, that the script put nothing in)
    const any = (l) => l.some((x) => from(x, hit, made, had)), under = (...ks) => made && (ks.includes('any') || (spread && ks.includes('*')) ? [...at.keys()] : ks).some((k) => !had.has(k) && had.add(k) && (at.get(k) || []).some((v) => from(v, hit, made, had)));
    if (/Literal$|^(?:Object|Binary|Unary|Update|New)Expression$/.test(n.type)) return false;
    if (n.type === 'Taken') return n.key === '=' ? any([n.of]) : n.key === '?' ? under('any') : typeof n.key === 'string' ? under(n.key, '?') : under('*', '?');
    if (n.type === 'Walked') return under('*', '?');
    if (n.type === 'Handed') { const l = handed(n); return l ? any(l) : made && (!through(n) || under('*', '?')); }
    if (n.type === 'ArrayExpression') return any(n.elements.map((e) => e && (e.argument || e)));
    if (isFn(n) || n.type === 'ObjectMethod') return any(results(n));
    if (n.type === 'LogicalExpression') return any([n.left, n.right]);
    if (n.type === 'ConditionalExpression') return any([n.consequent, n.alternate]);
    if (n.type === 'AssignmentExpression' || n.type === 'AwaitExpression') return any([n.right || n.argument]);
    if (n.type === 'Identifier') { const r = S.find(n); return Boolean(r) && any([r.value, ...(given.get(r) || [])]); }
    if (isMember(n)) return !isPlain(nameOf(n)) && (nameOf(n) === null ? under('any') : under(nameOf(n), '?'));
    if (isCall(n)) { const f = fnOf(n.callee); return f ? any(results(f)) : made ? !its(n.callee, /^figma\./) && under(...(its(n.callee, /^Object\./) ? ['any'] : ['*', '?'])) : any(n.arguments.filter(isFn)); }
    return made;
  };
  /* A function nobody read, put under a name worked out as it runs, may be under any: `wild` holds each object, by where it
     is made, that one may be put in so. One that lay in another table or list
     first is not followed there: every read that keeps a field so would be refused, and none sent keeps a function so. */
  const wild = new Set(), makes = (n) => /^(?:Object|Array|New)Expression$/.test(n.type) || (isCall(n) && its(n.callee, /^(?:Object\.\w+|JSON\.parse)$/));
  // (a field of Figma's that is a table of texts holds no function, whatever name it is asked by)
  const texts = (o) => (o.type === 'LogicalExpression' ? texts(o.left) && texts(o.right) : o.type === 'Identifier' ? Boolean(S.find(o)?.value) && !given.has(S.find(o)) && texts(S.find(o).value) : isMember(o) ? flat.has(nameOf(o)) && (clean(nameOf(o)) || (apart && !may(o.object))) : own(o));
  const stray = (n) => {
    if (n.type === 'Taken' && typeof n.key === 'string' && !typings.has(n.key) && !own(n.of)) return n.key !== '?' || !texts(n.of);
    if (n.type === 'Identifier' && !S.find(n)) return odd(n);
    if (isMember(n)) { const k = nameOf(n); if (k === null ? !(own(n.object) || texts(n.object) || index(n.property)) : !typings.has(k) && !JS.methods.has(k) && !made.has(k) && !own(n.object)) return true; }
    return isCall(n) && !fnOf(n.callee) && isMember(n.callee) && nameOf(n.callee) === null ? true : null;
  };
  // (what one search went through and found nothing in, the next of its round does not go through again)
  const seeks = (hit) => { let none = new Set(); return { of(n) { const is = from(n, hit, true, none); if (is) none = new Set(); return is; }, clear() { none = new Set(); } }; };
  const wilds = seeks((n) => (wild.has(n) ? true : n.type === 'ArrayExpression' || (isCall(n) && !makes(n) && (its(n.callee, PURE) || (isMember(n.callee) && FRESH.test(nameOf(n.callee)) && !/^(?:set|add)$/.test(nameOf(n.callee))))) ? false : null));
  const reached = new Map(), isWild = (o) => { if (!wild.size) return false; const key = (o.type === 'Identifier' && S.find(o)) || o; if (!reached.has(key)) reached.set(key, wilds.of(o)); return reached.get(key); };
  const unread = (k, o) => loose.has(k) || isWild(o);
  const listed = () => loose.has('*') || loose.has('?');
  const odd = (n) => {
    if (!n || own(n) || isFn(n) || n.type === 'ObjectMethod' || /^(?:This|New)Expression$/.test(n.type)) return false;
    if (n.type === 'Taken') return n.key === '=' ? odd(n.of) : (typeof n.key === 'string' && n.key !== '?' ? loose.has(n.key) : listed()) || (typeof n.key === 'string' && !typings.has(n.key) && !own(n.of));
    if (n.type === 'Handed') { const h = handed(n); return h ? h.some(odd) : listed(); }
    if (n.type === 'Walked') return listed();
    if (n.type === 'LogicalExpression') return odd(n.left) || odd(n.right);
    if (n.type === 'ConditionalExpression') return odd(n.consequent) || odd(n.alternate);
    if (n.type === 'AssignmentExpression' || n.type === 'AwaitExpression') return odd(n.right || n.argument);
    if (n.type === 'Identifier') { const r = S.find(n); return r ? strange.has(r) : !(JS.statics.has(n.name) || sandbox.has(n.name) || /^(?:undefined|NaN|Infinity|figma|__html__)$/.test(n.name)); }
    if (isMember(n)) { const k = nameOf(n); return k === null ? listed() || !(own(n.object) || index(n.property)) : unread(k, n.object) || !(typings.has(k) || JS.methods.has(k) || (made.has(k) && !loose.has('?')) || own(n.object)); }
    if (isCall(n)) { const f = fnOf(n.callee); return !f && isMember(n.callee) && nameOf(n.callee) === null ? true : f ? results(f).some((x) => !isCall(x) && odd(x)) : listed() && !(isMember(n.callee) && typings.has(nameOf(n.callee))); }
    return true;
  };
  /* Whether what is called is shown to be no write: a function of the script, which is read where it is written; one of
     the language's; a read of Figma's. Anything else may write. */
  const known = (c, deep = 0) => {
    if (!c || deep > 9) return false;
    if (isFn(c) || c.type === 'ObjectMethod') return true;
    if (c.type === 'LogicalExpression') return known(c.left, deep + 1) && known(c.right, deep + 1);
    if (c.type === 'ConditionalExpression') return known(c.consequent, deep + 1) && known(c.alternate, deep + 1);
    if (c.type === 'Identifier') {
      const r = S.find(c); if (!r) return JS.statics.has(c.name) || sandbox.has(c.name);
      if (own(c) || renamed(r.value)) return true;
      const v = r.value, rest = given.get(r) || [];
      if (!rest.every((x) => known(x, deep + 1) || /^(?:NullLiteral|BooleanLiteral)$/.test(x.type))) return false;
      if (!v) return rest.length > 0;
      if (v.type !== 'Handed') return known(v, deep + 1);
      const u = S.up.get(v.to), from = handed(v);
      return (u.type === 'NewExpression' && its(u.callee, /^Promise$/)) || (Boolean(from) && from.every((x) => known(x, deep + 1)));
    }
    if (isCall(c)) { const f = fnOf(c.callee); return own(c) || (Boolean(f) && results(f).length > 0 && results(f).every((x) => known(x, deep + 1))); }
    if (!isMember(c)) return false;
    const name = nameOf(c), o = c.object;
    if (name === null) return own(o) && !loose.size;
    if (ASIDE.test(said(o)) && unbound(o.object || o) && said(o) !== 'figma.currentPage' && said(o) !== 'figma.currentPage.selection') return true;
    if (unbound(o) && (JS.statics.has(`${o.name}.${name}`) || o.name === 'console')) return true;
    if (/^(?:call|apply|bind)$/.test(name)) return its(o, /^(?:Object|Array|String)\.prototype\.\w+$/) && JS.methods.has(nameOf(o));
    if (methods.has(name) && !own(o)) return true; // (a write is said where it is named, called or not)
    if (unread(name, o)) return false;
    return reads.has(name) || JS.methods.has(name) || sandbox.has(name) || (made.has(name) && !loose.has('?') && (o.type === 'ThisExpression' || own(o))); // (no node has a method of the language's: the typings say so)
  };
  for (const n of S.all) {
    if (!isCall(n) && n.type !== 'NewExpression') continue;
    const c = n.callee, name = isMember(c) ? nameOf(c) : c.name;
    if (fnOf(c) || (isCall(n) && unbound(c)) || its(c, /^Promise$/) || (isMember(c) && its(c.object, /^console$/)) || (!made.has(name) && KEEPS_NONE.test(name)) || reads.has(name)) continue;
    // (a new table by the names it is handed; a list of Figma's own, gone through, hands back one that is not the script's)
    const names = its(c, /^(?:Object|Reflect)\.(?!keys|values|entries)/) || !isMember(c), walk = isMember(c) && JS.calls.has(name) && c.object;
    if (isMember(c) && names) for (const a of n.arguments) { named.push([a, n, true]); named.push([a, n.arguments[0], true]); }
    for (const a of n.arguments) puts.push([names ? '?' : '*', a.argument && a.type === 'SpreadElement' ? a.argument : a, walk, names && isMember(c)]);
  }
  for (const [k, v] of puts) { if (!at.has(k)) at.set(k, []); at.get(k).push(v); }
  const names = new Set(S.all.filter((n) => n.type === 'Identifier').map((n) => S.find(n)).filter(Boolean)), fns = S.all.filter((n) => isFn(n) || n.type === 'ObjectMethod');
  for (const n of S.all) if (isMember(n) && n.object.type === 'Identifier') { const r = S.find(n.object); if (r && !closed.has(r)) closed.set(r, putIn(r, n.object.name)); }
  const apart = sorted();
  for (let size = -1; size !== figmas.size + held.size + loose.size + strange.size + mixed.size + wild.size;) {
    size = figmas.size + held.size + loose.size + strange.size + mixed.size + wild.size;
    for (const r of names) if (!figmas.has(r)) { const more = given.get(r) || []; if (!(r.value || more.length) || ![...(r.value ? [r.value] : []), ...more].every(own)) figmas.add(r); }
    for (const f of fns) if (!figmas.has(f) && (f.generator || !results(f).every(own))) figmas.add(f);
    for (const [k, v, walk, copies] of puts) { if (copies && held.size) held.add('?'); if (own(v) || (walk && !own(walk))) continue; held.add(k); } for (const [k, v] of puts) if (odd(v)) loose.add(k);
    reached.clear(); wilds.clear();
    for (const [v, into, copied] of named) if (from(v, stray) || (copied && (isWild(v) || (listed() && its(into.callee || v, /^Object\.fromEntries$/))))) from(into, (n) => { if (makes(n)) wild.add(n); return null; });
    for (const [r, vs] of closed) if (vs && !vs.every(own)) mixed.add(r);
    for (const r of names) if ([r.value, ...(given.get(r) || [])].some(odd)) strange.add(r);
  }
  reached.clear(); wilds.clear();
  /* Whether a call not shown to be no write names none: a method the language has, a read of Figma's, or one the script put
     under that name itself; or a bare name, a runner of code aside, that the script did not take out of figma itself. What such a call
     may hold is said where it is written: a write is said where it is named, called or not. */
  const inner = (c) => {
    if (c.type === 'Identifier') { const r = S.find(c); return r ? [r.value, ...(given.get(r) || [])].every((v) => !v || v.type !== 'Taken' || !v.of || !its(v.of, /^figma\b/)) : !JS.runners.has(c.name); }
    const k = isMember(c) ? nameOf(c) : null;
    return k !== null && !methods.has(k) && (reads.has(k) || JS.methods.has(k) || (!its(c, /^figma\./) && made.has(k)));
  };
  const check = (n) => {
    // (a class is judged only as an error by another name, and a tag only as the language's own)
    if (!KINDS.has(n.type) || (n.type === 'VariableDeclaration' && !/^(?:var|let|const)$/.test(n.kind)) || (n.type === 'ClassDeclaration' && !renamed(n)) || (n.type === 'TaggedTemplateExpression' && !its(n.tag, /^String\.raw$/)) || (n.type === 'ObjectMethod' && (n.kind !== 'method' || n.computed || n.generator)) || (isFn(n) && n.generator)) say(n, `${n.type}${n.kind && n.kind !== 'method' ? ` (${n.kind})` : ''}: not judged`);
    if (n.type === 'Identifier' && !S.find(n) && (JS.runners.has(n.name) || /^(?:widget|Reflect|Proxy|arguments)$/.test(n.name))) { const u = S.up.get(n); if (!(isMember(u) && u.property === n && !u.computed) && !(/Property$/.test(u.type) && u.key === n && !u.shorthand)) say(n, `${n.name}: not followed`); }
    if (n.type === 'TryStatement' && n.handler?.param && (n.handler.param.type !== 'Identifier' || S.find(n.handler.param))) say(n, 'what is caught, under a name the script has already: not judged');
    if (n.type === 'ObjectProperty' && (n.key.name ?? n.key.value) === '__proto__') say(n, '__proto__: not judged');
    if (n.type === 'ObjectPattern') for (const p of n.properties) if (p.key && methods.has(p.key.name ?? p.key.value)) say(n, `${p.key.name ?? p.key.value} taken from what has it`);
    // (a list or an object taken apart, or a loop, sets a property as an assignment does)
    const into = isMember(n) && S.up.get(n), holder = into && into.type === 'ObjectProperty' && into.value === n ? S.up.get(into) : into;
    const set = into && (/^(?:Array|Object)Pattern$|^RestElement$/.test(holder.type) || (/^(?:AssignmentPattern|ForOfStatement|ForInStatement)$/.test(into.type) && into.left === n)) ? n : n.type === 'AssignmentExpression' ? n.left : n.type === 'UpdateExpression' || (n.type === 'UnaryExpression' && n.operator === 'delete') ? n.argument : null;
    // (a place in a list, by its number, is no property of a node)
    if (set && isMember(set) && keyOf(set) !== '*' && !ASIDE.test(said(set)) && said(set) !== 'figma.ui.onmessage' && !own(set.object) && !(ours.has(nameOf(set)) && !props.has(nameOf(set)))) say(n, nameOf(set) === null ? 'a property set by a name worked out as it runs' : `${said(set)} set`);
    if (isMember(n) && methods.has(nameOf(n)) && !own(n.object) && !(ASIDE.test(said(n.object)) && said(n.object) !== 'figma.currentPage')) say(n, said(n));
    if (isMember(n) && n.computed && said(n.object) === 'figma' && nameOf(n) === null) say(n, 'a method called by a name worked out as it runs');
    const c = isCall(n) || n.type === 'NewExpression' ? n.callee : null; if (!c) return;
    // (what the language's own function changes is the first thing it is handed)
    if (isMember(c) && its(c.object, /^Object$/) && !JS.statics.has(said(c))) { if (!nameOf(c) || !own(n.arguments[0])) say(n, `${said(c)} onto what may be a node`); return; }
    if (!known(c)) say(n, isMember(c) && nameOf(c) === null ? 'a method called by a name worked out as it runs' : `${said(c)}: not shown to be no write`, inner(c));
    // (a function handed to what calls it is called: by a method that takes one first, or by the language's own function after what it reads)
    const name = isMember(c) ? nameOf(c) : c.name, statics = isMember(c) && unbound(c.object) && JS.statics.has(said(c)) && !/^(?:console|Math|Object\.is)/.test(said(c));
    n.arguments.forEach((a, i) => { if ((statics ? i > 0 : (JS.calls.has(name) && (i === 0 || /^(?:then|replace|replaceAll)$/.test(name))) || its(c, /^Promise$/)) && odd(a)) say(a, `${said(a)}: not shown to be no write`); });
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

if (process.argv[1] && (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })() === fileURLToPath(import.meta.url)) {
  const at = path.join(ROOT, KEPT), text = `${JSON.stringify({ note: `Generated by tools/toolkit-check/figma-writes.mjs --write from ${TYPINGS}: never edited.`, names: Object.fromEntries(Object.entries(derive()).map(([k, v]) => [k, v.join(' ')])) }, null, 1)}\n`;
  if (process.argv.includes('--write')) fs.writeFileSync(at, text);
  else if (!process.argv.includes('--check')) { console.error('usage: figma-writes.mjs --write | --check'); process.exit(2); }
  else if (fs.readFileSync(at, 'utf8') !== text) { console.log(`${KEPT}: differs from what the typings say now, run figma-writes.mjs --write and read what moved`); process.exit(1); }
}
