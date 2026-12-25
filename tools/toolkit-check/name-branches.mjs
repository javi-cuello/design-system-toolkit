#!/usr/bin/env node
/*
 * Converter branches that test for a layer, a state, a component, or another thing of the design, by its name
 * (toolkit-standard §D 0): each is right for the libraries that use the word and wrong, unsaid, for the next one.
 *
 *   node tools/toolkit-check/name-branches.mjs            each one: its file, line and text
 *   node tools/toolkit-check/name-branches.mjs --count [--items] [--root <dir>]   how many, beside one item per file read
 *
 * Read from the syntax tree of every converter on translators.json and of the parts its `not` list gives to one. A branch
 * is a comparison, a regex, a list, a case or a table, whose words are written in the code, asked of a name; or a call of
 * kb-facts.mjs's kindOf, which reads a component's kind off its name where no row records it. A name is what a field called
 * NAME holds, followed through `const`s, the calls that keep it text, a list of names walked, and the arguments a
 * function of the same file is called with. A name compared with another value (a setting, a row of the project, the other
 * side) is data against data and is none, nor is a mark: a word with no letter (`_`, `/`), one of ours (`$root`), true and
 * false, which Figma itself reads as a switch, and a value's own syntax (`rgb(`), nor a whole name the same file gives to a
 * node it makes (figma.create…), which it then looks for: ours, not the library's.
 * counts less (2026-12-25, D2): it asks each value once, so it ends where the older count, asking by every path, ran past its 300 s on to-figma.mjs
 * Not seen: a name handed to another file under a word that says nothing (`x`, `k`), one kept in a Map or taken apart by
 * position, and one asked through a function of its own. A page's names (NOT_DESIGN) are code's, not the design's.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { counting, countRoot, sayCount } from '../shared/count.mjs';
import { scopesOf } from '../shared/scopes.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), LIST = 'tools/toolkit-check/translators.json';

// the fields our own snapshot, contract and scripts keep a design's names in, whole or as the end of a longer word
const NAME = /^(?:.*[a-z])?(?:[Nn]ame|[Cc]omponent|[Ss]tate|[Ll]ayer|[Oo]ption|instanceOf)$/;
const NAMES = /^(?:.*[a-z])?(?:[Nn]ames|[Cc]omponents|[Ss]tates|[Oo]ptions)$/;
const NOT_DESIGN = /^(?:(?:tag|node|local|file|attribute|event|class|folder)Name|(?:play|ready)State)$/;
const WALKS = new Set(['filter', 'find', 'findIndex', 'some', 'every', 'map', 'flatMap', 'forEach']), SAME = new Set(['filter', 'sort', 'slice', 'reverse', 'concat', 'flat']);
const KEEPS = new Set(['trim', 'trimStart', 'trimEnd', 'toLowerCase', 'toUpperCase', 'toLocaleLowerCase', 'replace', 'replaceAll', 'split', 'slice', 'substring', 'at', 'pop', 'shift', 'normalize', 'toString', 'concat', 'join']);
const ours = (w) => !/\p{L}/u.test(w) || /^\$/.test(w) || /^(?:true|false)$/i.test(w), FOLLOW = 24; // how deep a value is followed: chosen 2026-12-23, past any chain the tests hold

/* A regex's words: its text without its classes, escapes and marks; none where it asks for a value's syntax, `rgb(`. */
const wordsIn = (pattern) => (/\p{L}\??\)?\\\(/u.test(pattern) ? [] : pattern.replace(/\\[pP]\{[^}]*\}|\\.|\[(?:\\.|[^\]\\])*\]|\(\?<?[=!:]?/g, ' ').match(/\$?\p{L}+/gu) || []);

export function branchesOf(text) {
  const { all, up, find } = scopesOf(text), calls = new Map(), kinds = new Set();
  const valueOf = (n) => find(n)?.value || null;
  for (const n of all) if (n.type === 'ImportDeclaration' && /kb-facts\.mjs$/.test(n.source.value)) for (const s of n.specifiers) if (s.imported?.name === 'kindOf') kinds.add(s.local.name);
  for (const n of all) if (n.type === 'CallExpression' && n.callee.type === 'Identifier') { const v = valueOf(n.callee); if (v && /Function/.test(v.type)) calls.set(v, [...(calls.get(v) || []), n.arguments]); }
  const named = (w) => NAME.test(w) && !NOT_DESIGN.test(w);
  // (a class's or a type's name, `x.constructor.name`, `x.type.name`, and a file's, walked out of readdirSync)
  const notDesigns = (n) => ['constructor', 'type'].includes(n.property?.name) || (n.type === 'Identifier' && valueOf(n)?.type === 'Walked' && /readdirSync$/.test(valueOf(n).of.callee?.name || valueOf(n).of.callee?.property?.name || ''));
  // (each asked once a node and depth: functions that call themselves and each other were walked again by every path, 8 minutes and more on one file, 2026-12-25)
  const once = (of, seen = new Map()) => (n, deep = 0) => {
    if (!n || deep > FOLLOW) return false;
    const at = seen.get(n) || seen.set(n, []).get(n);
    return (at[deep] ??= of(n, deep));
  };
  const isName = once((n, deep) => {
    if (n.type === 'Walked') return isNames(n.of, deep + 1);
    if (n.type === 'Handed') {
      const call = up.get(n.to);
      if (n.i === 0 && /CallExpression$/.test(call?.type) && call.arguments[0] === n.to && /MemberExpression$/.test(call.callee.type) && WALKS.has(call.callee.property.name)) return isNames(call.callee.object, deep + 1);
      return (calls.get(n.to) || []).some((a) => isName(a[n.i], deep + 1));
    }
    // (a layer or a component held whole is a thing, not its name: only a field of that word is; and a bare `name`, handed
    // in, is anything's: only what it is called with says whose)
    if (n.type === 'Identifier') { const v = valueOf(n); return !!v && isName(v, deep + 1) || ((!v || v.type === 'Handed') && named(n.name) && !/^name$|(?:layer|component)$/i.test(n.name)); }
    if (/MemberExpression$/.test(n.type)) return !n.computed && notDesigns(n.object) ? false : n.computed ? isName(n.object, deep + 1) : named(n.property.name || '');
    if (/CallExpression$/.test(n.type)) {
      if (n.callee.type === 'Identifier' && n.callee.name === 'String') return isName(n.arguments[0], deep + 1);
      // (a one-line function of this file: what it gives back)
      const v = n.callee.type === 'Identifier' && valueOf(n.callee);
      if (v?.type === 'ArrowFunctionExpression' && v.body.type !== 'BlockStatement') return isName(v.body, deep + 1);
      return /MemberExpression$/.test(n.callee.type) && !n.callee.computed && KEEPS.has(n.callee.property.name) && isName(n.callee.object, deep + 1);
    }
    if (n.type === 'LogicalExpression') return isName(n.left, deep + 1) || (n.operator !== '&&' ? false : isName(n.right, deep + 1));
    if (n.type === 'ConditionalExpression') return isName(n.consequent, deep + 1) || isName(n.alternate, deep + 1);
    return n.type === 'TemplateLiteral' && n.expressions.some((e) => isName(e, deep + 1));
  });
  // a list of names: by its field's word, by what it maps to, or a name cut in parts
  const isNames = once((n, deep) => {
    if (n.type === 'Identifier') { const v = valueOf(n); return (!!v && isNames(v, deep + 1)) || ((!v || v.type === 'Handed') && NAMES.test(n.name) && !/^names$|components$/i.test(n.name)); }
    if (n.type === 'Handed') return (calls.get(n.to) || []).some((a) => isNames(a[n.i], deep + 1));
    if (/MemberExpression$/.test(n.type)) return !n.computed && NAMES.test(n.property.name || '');
    if (n.type === 'LogicalExpression') return isNames(n.left, deep + 1) || isNames(n.right, deep + 1);
    if (n.type === 'ArrayExpression') return n.elements.length > 0 && n.elements.every((e) => (e?.type === 'SpreadElement' ? isNames(e.argument, deep + 1) : isName(e, deep + 1)));
    if (!/CallExpression$/.test(n.type) || !/MemberExpression$/.test(n.callee.type) || n.callee.computed) return false;
    const m = n.callee.property.name, on = n.callee.object;
    if (m === 'split') return isName(on, deep + 1);
    if (m === 'map') return /Function/.test(n.arguments[0]?.type) && isName(n.arguments[0].body, deep + 1);
    return SAME.has(m) && isNames(on, deep + 1);
  });
  // the words a node writes: a string, a regex, a list or a Set of strings, a table's keys, itself or by the name it was given
  const settled = (n) => (n?.type === 'Identifier' ? valueOf(n) : n);
  const word = (n) => n?.type === 'StringLiteral' && !ours(n.value);
  const list = (n) => { n = settled(n); if (n?.type === 'NewExpression' && n.callee.name === 'Set') n = settled(n.arguments[0]); return n?.type === 'ArrayExpression' && n.elements.some(word); };
  const table = (n) => { n = settled(n); return n?.type === 'ObjectExpression' && n.properties.some((p) => p.type === 'ObjectProperty' && !p.computed && !ours(p.key.name || String(p.key.value ?? ''))); };
  const regex = (n) => { n = settled(n); return n?.type === 'RegExpLiteral' && wordsIn(n.pattern).some((w) => !ours(w)); };
  // the names this file gives to what it makes: `x.name = W` of an x it made, and Object.assign(<made>, { name: W })
  const makes = (n) => n?.type === 'CallExpression' && n.callee.type === 'MemberExpression' && n.callee.object.name === 'figma' && /^create[A-Z]/.test(n.callee.property.name || '');
  const madeAt = new Set(all.filter((n) => n.type === 'AssignmentExpression' && n.left.type === 'Identifier' && makes(n.right)).map((n) => find(n.left)).filter(Boolean)), made = new Set();
  const give = (n) => { n = settled(n); if (n?.type === 'StringLiteral') made.add(n.value); };
  for (const n of all) {
    if (n.type === 'AssignmentExpression' && n.left.type === 'MemberExpression' && !n.left.computed && n.left.property.name === 'name' && n.left.object.type === 'Identifier' && (makes(valueOf(n.left.object)) || madeAt.has(find(n.left.object)))) give(n.right);
    if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && n.callee.object.name === 'Object' && n.callee.property.name === 'assign' && makes(n.arguments[0])) for (const p of n.arguments[1]?.properties || []) if (p.key?.name === 'name') give(p.value);
  }
  const theirs = (n) => { n = settled(n); return word(n) && !made.has(n.value); };
  const found = [];
  for (const n of all) {
    let hit = false;
    if (n.type === 'BinaryExpression' && /^[!=]==?$/.test(n.operator)) hit = (theirs(n.left) && isName(n.right)) || (theirs(n.right) && isName(n.left));
    else if (n.type === 'SwitchStatement') hit = isName(n.discriminant) && n.cases.some((c) => word(c.test));
    else if (/MemberExpression$/.test(n.type) && n.computed) hit = isName(n.property) && table(n.object);
    else if (/CallExpression$/.test(n.type)) {
      const [a] = n.arguments, m = /MemberExpression$/.test(n.callee.type) && !n.callee.computed ? n.callee.property.name : null, on = m && n.callee.object;
      if (n.callee.type === 'Identifier') hit = kinds.has(n.callee.name) && !valueOf(n.callee);
      else if (m === 'test' || m === 'exec') hit = regex(on) && isName(a);
      else if (m === 'match' || m === 'search') hit = regex(a) && isName(on);
      else if (m === 'has') hit = isName(a) && list(on);
      else if (m === 'includes') hit = (isName(a) && list(on)) || (word(settled(a)) && isName(on));
      else if (m === 'startsWith' || m === 'endsWith' || m === 'indexOf') hit = word(settled(a)) && isName(on);
    }
    if (hit) found.push({ line: n.loc.start.line, text: text.slice(n.start, n.type === 'SwitchStatement' ? n.discriminant.end : n.end) });
  }
  return found;
}

export function readBranches(root) {
  const d = JSON.parse(fs.readFileSync(path.join(root, LIST), 'utf8'));
  const files = [...new Set([...d.translators.map((t) => t.path), ...d.not.filter((x) => /listed translator|declared above/.test(x.reason)).flatMap((x) => x.paths)])].sort();
  if (!d.translators.length) throw new Error(`${LIST} lists no converter: nothing was read`);
  return files.flatMap((file) => {
    const at = path.join(root, file);
    if (!fs.existsSync(at)) return [{ file, what: 'read', bad: 1, line: 0, said: 'listed and not there' }];
    const seen = new Map();
    // (named by its text, so a line that moves is the same branch; the same text again is numbered)
    return [{ file, what: 'read', bad: 0 }, ...branchesOf(fs.readFileSync(at, 'utf8')).map((b) => {
      const k = (seen.get(b.text) || 0) + 1; seen.set(b.text, k);
      return { file, what: `${b.text.replace(/\s+/g, ' ')}${k > 1 ? ` (${k})` : ''}`, text: b.text, bad: 1, line: b.line };
    })];
  });
}

if (process.argv[1] && (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })() === fileURLToPath(import.meta.url)) {
  const items = readBranches(countRoot(ROOT));
  if (counting()) sayCount(items.map(({ line, said, ...i }) => i));
  else for (const i of items) if (i.bad) console.log(`${i.file}:${i.line}  ${i.said || i.what.slice(0, 160)}`);
}
