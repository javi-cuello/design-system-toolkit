#!/usr/bin/env node
/*
 * What a run leaves outside its own folder (toolkit-standard §D 0 I3).
 *
 *   node tools/toolkit-check/run-leaves.mjs --count [--root <dir>] [--items]
 *
 * Two items a suite: that it writes the repo's tree, and that it writes the home folder, read as bin/check's step list
 * reads them (shares.mjs). And one item for every temp folder a tracked script makes, a suite or a tool one starts: bad
 * where nothing in that script removes it. A folder is followed through its syntax tree: the names given it, what holds
 * it (a list, an object's key), the functions it is returned from and handed to. It is removed where it, or the temp
 * folder it was made in, is what rm is given; a file removed inside it leaves the folder.
 * A folder handed to a function another tracked file exports is followed into it, for the paths it makes of the folder and
 * for a removal; one exported under another name, or through a third file's export, is not found and the folder stays bad.
 * A folder a script hands to its caller through an export is counted bad there: the script that makes it says no end.
 * A name of its own under the temp folder (`join(tmpdir(), 'x')`, `${tmpdir()}/x`) is an item too where the script writes
 * it, or anything in it, and is held to the same end; one only read, or only removed, is none.
 * Not opened: a fixed name another file or program is handed to write, a tree write by a script that a suite starts, Python's temp
 * folders, and whether a removal is reached when the run fails.
 * counts less (2027-01-01, I3): a write inside a string is another program's source, not the suite's own write (shares.mjs ownWrites, report 4e6a85d7)
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { needs } from './shares.mjs';
import { scopesOf } from '../shared/scopes.mjs';
import { stripComments } from '../shared/strip.mjs';
import { counting, countRoot, sayCount } from '../shared/count.mjs';

const SUITE = /(?:^|\/)test-[^/]*\.(?:mjs|cjs|js|py|sh)$/, SCRIPT = /\.(?:mjs|cjs|js)$/, SHELL = /\.sh$|^bin\/[^./]+$/;
const MAKES = /^mkdtemp(?:Sync)?$/, REMOVES = /^(?:rm|rmSync|rmdir|rmdirSync)$/;
// what writes a path, by which argument names it (openSync apart: only with a flag that writes)
const WRITES = { writeFile: 0, writeFileSync: 0, appendFile: 0, appendFileSync: 0, mkdir: 0, mkdirSync: 0, createWriteStream: 0, copyFile: 1, copyFileSync: 1, cp: 1, cpSync: 1, rename: 1, renameSync: 1, symlink: 1, symlinkSync: 1, link: 1, linkSync: 1, open: 0, openSync: 0 };
const DEEP = 4; // chosen (2026-12-23): how many lists, keys and folders down one is followed, so that one put in its own list ends

/* The temp folders a script makes, and the fixed names it writes under the temp folder: [{ name, left, fixed }], `name` the
   start of the folder's name as written, a fixed one's whole, `*` for what is filled in. `file` is where it
   stands, for the functions it takes from other files. */
export function tempFolders(text, file = null) {
  if (!/\bmkdtemp|\btmpdir\b/.test(text)) return [];
  return traced(text, file).folders;
}
/* What a function of another file does with what it is handed: { gives, removes }, `gives` the ways of its arguments into
   what it returns (`p0|x./`), `removes` the arguments it removes. One that is asked about again while it is read, or that
   the file does not declare at its top, says nothing. */
const NOTHING = { gives: [], removes: [] }, handled = new Map();
function handles(file, name) {
  const key = `${file}\t${name}`;
  if (!handled.has(key)) { handled.set(key, NOTHING); handled.set(key, traced(fs.readFileSync(file, 'utf8'), file, name).handles); }
  return handled.get(key);
}
function traced(text, file, asked = null) {
  const { ast, all, up, kids, find } = scopesOf(text);
  // a value: which folder, and the way from it: 'key.' what holds it, '/' a path one down inside it, '' the folder itself
  const held = new Map(), given = new Map();
  // (realpathSync.native is realpathSync)
  const nameOf = (c) => (c.type === 'Identifier' ? c.name : c.type !== 'MemberExpression' || c.computed ? '' : c.property.name === 'native' ? nameOf(c.object) : c.property.name);
  const isCall = (n) => n && /^(?:Optional)?CallExpression$/.test(n.type);
  const random = all.filter((n) => isCall(n) && MAKES.test(nameOf(n.callee)));
  // the temp folder itself: tmpdir(), its real path, a name given either
  const isTmp = (n, deep = 0) => { if (!n || deep > DEEP) return false; if (n.type === 'Identifier') return isTmp(find(n)?.value, deep + 1); return isCall(n) && (nameOf(n.callee) === 'tmpdir' || nameOf(n.callee) === 'realpathSync' && isTmp(n.arguments[0], deep + 1)); };
  const named = (n) => (isCall(n) && /^(?:join|resolve)$/.test(nameOf(n.callee)) && n.arguments.length > 1 && isTmp(n.arguments[0])) || (n.type === 'TemplateLiteral' && !n.quasis[0].value.raw && isTmp(n.expressions[0]));
  const makers = [...random, ...all.filter((n) => named(n) && !random.some((m) => m.arguments[0] === n))];
  const keep = (map, at, values) => { if (!map.has(at)) map.set(at, new Set()); const s = map.get(at), was = s.size; for (const v of values) if (v.split(/[./]/).length <= DEEP) s.add(v); return s.size > was; };
  const wrap = (values, way) => [...values].map((v) => { const at = v.indexOf('|') + 1; return v.slice(0, at) + way + v.slice(at); });
  const off = (values, way) => [...values].flatMap((v) => { const at = v.indexOf('|') + 1, rest = v.slice(at), w = [way, '*.', '?.'].find((x) => rest.startsWith(x)); return w ? [v.slice(0, at) + rest.slice(w.length)] : []; });
  const env = (n) => (n.type === 'MemberExpression' && !n.computed && n.object.type === 'MemberExpression' && nameOf(n.object) === 'env' ? `env ${n.property.name}` : null);
  const keyName = (p) => (p.computed ? '?' : p.key.name || String(p.key.value));
  const isFn = (n) => n && /Function/.test(n.type);
  // the names taken from another file: where each is declared → { from, name }, no name for the whole module
  const taken = new Map();
  const at = (spec) => { const to = path.resolve(path.dirname(file), spec); return ['', '.js', '.cjs', '.mjs'].map((x) => to + x).find((f) => SCRIPT.test(f) && fs.existsSync(f)); };
  const moduleOf = (n) => { const c = n?.type === 'AwaitExpression' ? n.argument : n, s = isCall(c) && c.arguments[0]; return s?.type === 'StringLiteral' && /^\.\.?\//.test(s.value) && (c.callee.type === 'Import' || nameOf(c.callee) === 'require' || isCall(c.callee) && nameOf(c.callee.callee) === 'createRequire') ? at(s.value) : null; };
  if (file) for (const n of all) {
    if (n.type === 'ImportDeclaration' && /^\.\.?\//.test(n.source.value)) { const from = at(n.source.value); if (from) for (const s of n.specifiers) if (s.type !== 'ImportDefaultSpecifier') taken.set(find(s.local), { from, name: s.type === 'ImportSpecifier' ? s.imported.name : null }); }
    if (n.type !== 'VariableDeclarator') continue;
    const from = moduleOf(n.init);
    if (from && n.id.type === 'Identifier') taken.set(find(n.id), { from, name: null });
    if (from && n.id.type === 'ObjectPattern') for (const p of n.id.properties) if (p.type === 'ObjectProperty' && p.value.type === 'Identifier') taken.set(find(p.value), { from, name: keyName(p) });
  }
  const far = (n) => {
    const own = n.callee.type === 'Identifier', t = own ? taken.get(find(n.callee)) : /MemberExpression$/.test(n.callee.type) && n.callee.object.type === 'Identifier' ? taken.get(find(n.callee.object)) : null;
    if (!t || own !== Boolean(t.name) || !n.arguments.some((a) => value(a).length)) return NOTHING;
    return handles(t.from, t.name || nameOf(n.callee));
  };
  const fnOf = (n) => { if (isFn(n)) return n; if (n.type !== 'Identifier') return null; const f = find(n); return isFn(f?.value) ? f.value : null; };
  function value(n) {
    if (!n) return [];
    if (makers.includes(n)) return [`${makers.indexOf(n)}|`];
    switch (n.type) {
      case 'Identifier': return [...(held.get(find(n)) || [])];
      case 'AwaitExpression': case 'SpreadElement': return value(n.argument).flatMap((v) => (n.type === 'AwaitExpression' ? [v] : off([v], '*.')));
      case 'ConditionalExpression': return [...value(n.consequent), ...value(n.alternate)];
      case 'LogicalExpression': return [...value(n.left), ...value(n.right)];
      case 'SequenceExpression': return value(n.expressions.at(-1));
      case 'AssignmentExpression': return value(n.right);
      case 'ArrayExpression': return n.elements.flatMap((e) => (e ? wrap(value(e), '*.') : []));
      case 'ObjectExpression': return n.properties.flatMap((p) => (p.type === 'ObjectProperty' ? wrap(value(p.value), `${keyName(p)}.`) : p.type === 'SpreadElement' ? value(p.argument) : []));
      case 'MemberExpression': case 'OptionalMemberExpression': return env(n) ? [...(held.get(env(n)) || [])] : off(value(n.object), n.computed ? '?.' : `${n.property.name}.`);
      case 'TemplateLiteral': { const first = n.expressions[0]; return first && !n.quasis[0].value.raw ? wrap(value(first), '/') : []; }
      case 'BinaryExpression': return n.operator === '+' ? wrap(value(n.left), '/') : [];
      default:
    }
    if (!isCall(n)) return [];
    const called = nameOf(n.callee), args = n.arguments;
    if (called === 'realpathSync' || called === 'resolve' && args.length === 1) return value(args[0]);
    if (called === 'join' || called === 'resolve') return args.slice(1).reduce((v) => wrap(v, '/'), value(args[0]));
    if (called === 'dirname') return off(value(args[0]), '/');
    const fn = fnOf(n.callee);
    if (fn) return [...(given.get(fn) || [])];
    const { gives } = far(n);
    if (gives.length) return gives.flatMap((g) => { const [p, way] = g.split('|'); return wrap(value(args[Number(p.slice(1))]), way); });
    // (a list made by what each entry's function gives: names.map(() => mkdtempSync(…)))
    if (/^(?:map|from|flatMap)$/.test(called)) { const f = args.map(fnOf).find(Boolean); return f ? wrap(given.get(f) || [], '*.') : []; }
    if (/^(?:filter|reverse|sort|slice|concat)$/.test(called) && n.callee.type === 'MemberExpression') return value(n.callee.object);
    return [];
  }
  const give = (p, values) => {
    if (!p || !values.length) return false;
    if (p.type === 'Identifier') { const f = find(p); return f ? keep(held, f, values) : false; }
    if (p.type === 'AssignmentPattern') return give(p.left, values);
    if (p.type === 'ObjectPattern') return p.properties.map((q) => (q.type === 'RestElement' ? give(q.argument, values) : give(q.value, off(values, `${keyName(q)}.`)))).some(Boolean);
    if (p.type === 'ArrayPattern') return p.elements.map((e) => give(e, off(values, '*.'))).some(Boolean);
    if (p.type === 'MemberExpression') return env(p) ? keep(held, env(p), values) : p.object.type === 'Identifier' ? give(p.object, wrap(values, `${nameOf(p) || '?'}.`)) : false;
    return false;
  };
  // the function asked about, at the file's top: what it is handed is followed as a folder is
  const top = asked === null ? null : ast.body.map((n) => (/^Export/.test(n.type) ? n.declaration : n)).flatMap((n) => (n?.type === 'FunctionDeclaration' ? [[n.id, n]] : n?.type === 'VariableDeclaration' ? n.declarations.map((d) => [d.id, d.init]) : [])).find(([id, v]) => id?.name === asked && isFn(v))?.[1];
  if (asked !== null && !top) return { handles: NOTHING };
  top?.params.forEach((p, i) => give(p, [`p${i}|`]));
  const inside = (n) => { let f = up.get(n); while (f && !isFn(f)) f = up.get(f); return f; };
  const moves = all.filter((n) => isCall(n) || /^(?:VariableDeclarator|AssignmentExpression|ForOfStatement|ReturnStatement|ArrowFunctionExpression)$/.test(n.type));
  for (let more = true; more;) {
    more = false;
    const did = (x) => { more = x || more; };
    for (const n of moves) {
      if (n.type === 'VariableDeclarator' && n.init) did(give(n.id, value(n.init)));
      if (n.type === 'AssignmentExpression') did(give(n.left, value(n.right)));
      if (n.type === 'ForOfStatement') did(give(n.left.type === 'VariableDeclaration' ? n.left.declarations[0].id : n.left, off(value(n.right), '*.')));
      if (n.type === 'ReturnStatement' && n.argument && inside(n)) { const v = value(n.argument); if (v.length) did(keep(given, inside(n), v)); }
      if (n.type === 'ArrowFunctionExpression' && n.body.type !== 'BlockStatement') { const v = value(n.body); if (v.length) did(keep(given, n, v)); }
      if (!isCall(n)) continue;
      const on = /MemberExpression$/.test(n.callee.type) ? n.callee.object : null, called = nameOf(n.callee), fn = fnOf(n.callee);
      if (on && /^(?:push|add|unshift)$/.test(called)) did(give(on, n.arguments.flatMap((a) => wrap(value(a), '*.'))));
      if (on && n.arguments.length && isFn(n.arguments[0])) did(give(n.arguments[0].params[0], off(value(on), '*.')));
      if (fn) fn.params.forEach((p, i) => { if (n.arguments[i]) did(give(p, value(n.arguments[i]))); });
    }
  }
  const gone = new Set(), whole = (n) => value(n).filter((v) => v.endsWith('|')).forEach((v) => gone.add(v.slice(0, -1)));
  for (const n of all) {
    if (!isCall(n)) continue;
    if (REMOVES.test(nameOf(n.callee))) whole(n.arguments[0]);
    for (const p of far(n).removes) whole(n.arguments[Number(p.slice(1))]);
    // a removal by the shell's rm, and one a list's own method is given: made.forEach(rmSync)
    if (n.arguments[0]?.value === 'rm' && n.arguments[1]?.type === 'ArrayExpression') n.arguments[1].elements.forEach(whole);
  }
  const written = new Set(all.filter((n) => isCall(n) && Object.hasOwn(WRITES, nameOf(n.callee)) && (!/^open/.test(nameOf(n.callee)) || /^[wa]|\+/.test(n.arguments[1]?.value || ''))).flatMap((n) => value(n.arguments[WRITES[nameOf(n.callee)]]).map((v) => v.split('|')[0])));
  const within = makers.map((m, i) => [...new Set((i < random.length ? value(m.arguments[0]) : []).map((v) => v.split('|')[0]))]);
  for (let more = true; more;) { more = false; within.forEach((ins, i) => { if (!gone.has(String(i)) && ins.some((x) => gone.has(x))) { gone.add(String(i)); more = true; } }); }
  const says = (n) => (n.type === 'StringLiteral' ? [n.value] : n.type === 'TemplateElement' ? [n.value.raw] : kids(n).flatMap(says));
  const spelt = (n) => (n.type === 'StringLiteral' ? n.value : n.type === 'TemplateLiteral' ? n.quasis.map((q) => q.value.raw).join('*') : '*');
  const nameAt = (m, i) => (i < random.length ? (m.arguments[0] ? says(m.arguments[0]).filter(Boolean).at(-1) || '' : '') : isCall(m) ? m.arguments.slice(1).map(spelt).join('/') : spelt(m).replace(/^\*\//, ''));
  // (a fixed name's path as its file writes it: the name alone may stand there still once the path it was in is gone)
  const folders = makers.map((m, i) => ({ name: nameAt(m, i), left: !gone.has(String(i)), fixed: i >= random.length, ...(i >= random.length && { written: text.slice(m.start, m.end) }) })).filter((f, i) => !f.fixed || written.has(String(i)));
  return { folders, handles: { gives: [...(given.get(top) || [])].filter((v) => v.startsWith('p')), removes: [...gone].filter((v) => v.startsWith('p')) } };
}
/* A shell script's: a name set from mktemp, and an rm of that name anywhere in it. */
export function shellFolders(text) {
  const c = stripComments('x.sh', text);
  return [...c.matchAll(/(?:(\w+)=)?["']?\$\(\s*mktemp\b([^)]*)\)/g)].map((m) => ({ name: m[1] || 'mktemp', left: !(m[1] && new RegExp(`(?:^|[;&|{('"\\s])rm\\s[^\\n;]*\\$\\{?${m[1]}\\}?(?![\\w/])`, 'm').test(c)) }));
}

export function leaves(root) {
  const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 }).split('\0').filter((f) => f && fs.existsSync(path.join(root, f)) && fs.lstatSync(path.join(root, f)).isFile());
  handled.clear();
  const items = [], suites = tracked.filter((f) => SUITE.test(f));
  if (!suites.length) throw new Error(`no suite read in ${root}`);
  for (const file of suites) {
    const need = [...needs([path.join(root, file)], { root }).keys()];
    items.push({ file, what: 'writes the tree', bad: Number(need.includes('tree')) }, { file, what: 'writes the home folder', bad: Number(need.some((t) => t.startsWith('home:'))) });
  }
  for (const file of tracked.filter((f) => SCRIPT.test(f) || SHELL.test(f))) {
    const text = fs.readFileSync(path.join(root, file), 'utf8'), seen = new Map();
    for (const { name, left, fixed, written } of SCRIPT.test(file) ? tempFolders(text, path.join(root, file)) : shellFolders(text)) {
      const what = `the ${fixed ? 'fixed temp name' : 'temp folder'} ${name}`;
      seen.set(what, (seen.get(what) || 0) + 1);
      const held = written || name.split('*').sort((a, b) => b.length - a.length)[0]; // the name's longest part as written: a folder moved with its code is counted in its new file
      items.push({ file, what: `${what}${seen.get(what) > 1 ? ` ${seen.get(what)}` : ''}`, ...(held && { text: held }), bad: Number(left) });
    }
  }
  return items;
}

if (process.argv[1] && (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })() === fileURLToPath(import.meta.url)) {
  if (!counting()) { console.error('usage: run-leaves.mjs --count [--root <dir>] [--items]'); process.exit(2); }
  sayCount(leaves(countRoot(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'))));
}
