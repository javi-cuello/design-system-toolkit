#!/usr/bin/env node
/*
 * Exports nothing imports (toolkit-standard §D 0, principle H).
 *
 *   node tools/toolkit-check/unused-exports.mjs --count [--root <dir>] [--items]
 *
 * One item per name a tracked .mjs, .cjs, .js or .ts file exports, bad where no other tracked file takes it. An export
 * only a test takes is taken: a test is a caller, and a unit tested alone is what principle E asks for. One used only
 * inside its own file is not: it needs no export.
 *
 * Taken is read from the grammar, never from the name turning up somewhere: `import { a as b }`, `import * as N` and
 * each `N.a` or `{ a } = N`, `export … from`, `require()` and `import()` with what is taken off them. A module handed on
 * whole (`f(N)`, `{ ...N }`, `export * from`) takes every name. The path is the literal one, or the literals a join() or
 * a named constant holds, followed from the file's folder and from the root; one that ends at a folder takes every
 * module in it. Imports are looked for in every text file but JSON, so a shell script's `node -e` and a page's script count.
 * A page Astro routes to (src/pages of a package that depends on astro) and a *.config or pnpmfile are called by their host, so
 * their exports are no items; vendored code has none either.
 * A loader the repo writes for itself, `load = (p) => import(join(ROOT, p))`, is followed from each path it is given, in the
 * files that import it too; and so is a script read and run with a `module` of its own (new Function), as a plugin's test
 * runs its code.js.
 * Not followed: a path known only at run time (--unread lists those imports), and TypeScript's type-only exports.
 * What a module copied into a script hands the `module` declared beside it is the copy's, and no export of the script's.
 * counts less (2026-12-24, H4): the names of a module copied into a script were read as the script's own exports, seven in Audit lite's bundle, where nothing could ever import them.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { vendored } from '../claude-hooks/loose-ends.mjs';
import { counting, countRoot, sayCount } from '../shared/count.mjs';
import { code } from './strip.mjs';

const MODULE = /\.(?:m?js|cjs|ts)$/, BINARY = /\.(?:json|png|jpe?g|gif|svg|woff2?|ico|pdf|zip)$/, W = '[\\w$]+';
const ALL = Symbol('all');

/* From an opening bracket at `i` in code whose strings are blank: the index past its closing one. */
function past(masked, i) {
  let depth = 0;
  for (let j = i; j < masked.length; j++) {
    if ('([{'.includes(masked[j])) depth++;
    else if (')]}'.includes(masked[j]) && --depth === 0) return j + 1;
  }
  return masked.length;
}
/* What stands between the commas of a bracket's inside, each with the slice of text it is: [{ text, from, to }]. */
function parts(masked, from, to) {
  const out = [];
  let start = from;
  for (let j = from; j <= to; j++) {
    if (j === to || masked[j] === ',') { if (masked.slice(start, j).trim()) out.push({ text: masked.slice(start, j).trim(), from: start, to: j }); start = j + 1; }
    else if ('([{'.includes(masked[j])) j = past(masked, j) - 1;
  }
  return out;
}

/* The blocks that declare a `module` (or an `exports`) of their own, as a module copied into a script has: [[from, to]]. */
function blocksOwning(name, masked) {
  return [...masked.matchAll(new RegExp(`(?<![\\w$.])(?:const|let|var)\\s+${name}\\s*=`, 'g'))].flatMap(({ index }) => {
    let depth = 0, j = index - 1;
    for (; j >= 0; j--) { if (')]}'.includes(masked[j])) depth++; else if ('([{'.includes(masked[j]) && depth-- === 0) break; }
    return j < 0 ? [] : [[j, past(masked, j)]];
  });
}

/* The names a module exports, each with the text that exports it. */
export function exportsOf(src) {
  const text = code(src), m = code(src, { blank: true }), copied = { module: blocksOwning('module', m), exports: blocksOwning('exports', m) }, out = new Map();
  // (what each is written as, up to the mark that ends its name: a file that has `CLEARED` does not still hold `CLEAR`)
  const add = (name, from, to) => { if (!out.has(name)) out.set(name, text.slice(from, to).trimStart()); };
  const clause = (open, close, nameOf) => { for (const p of parts(m, open + 1, close - 1)) { const n = nameOf(p.text); if (n) add(n, p.from - 1, p.to + 1); } };
  for (const e of m.matchAll(new RegExp(`(?<=^|[;}\\n])[ \\t]*export\\s+(?:(default)\\b|(?:async\\s+)?(?:function\\s*\\*?|class)\\s*(${W})|(?:const|let|var)\\s+|(\\{)|\\*\\s*as\\s+(${W}))`, 'g'))) {
    const end = e.index + e[0].length;
    if (e[1]) add('default', e.index, end);
    else if (e[2] || e[4]) add(e[2] || e[4], e.index, end + 1);
    else if (e[3]) clause(end - 1, past(m, end - 1), (t) => t.split(/\s+as\s+/).pop());
    else {
      for (let at = end; at < m.length;) {
        if ('{['.includes(m[at])) { const to = past(m, at); clause(at, to, (t) => t.replace(/^\.{3}/, '').split('=')[0].split(':').pop().trim()); at = to; }
        else { const n = m.slice(at).match(new RegExp(`^${W}`)); if (!n) break; add(n[0], at === end ? e.index : at, at + n[0].length + 1); at += n[0].length; }
        // to the comma before the next name, or the statement's end: a ; or a line whose neighbours carry nothing over
        let more = false;
        for (; at < m.length; at++) {
          if ('([{'.includes(m[at])) { at = past(m, at) - 1; continue; }
          if (m[at] === ';') break;
          if (m[at] === ',') { more = true; at++; break; }
          if (m[at] === '\n' && !/[,=+\-*/%?:&|(.<>!]\s*$/.test(m.slice(Math.max(0, at - 80), at)) && !/^\s*[.?:+\-*/%&|,=)<>]/.test(m.slice(at, at + 200))) break;
        }
        if (!more) break;
        at += m.slice(at).match(/^\s*/)[0].length;
      }
    }
  }
  for (const e of m.matchAll(new RegExp(`(?<![\\w$.])(?:module\\.)?exports(?:\\.(${W}))?\\s*=(?![=>])\\s*(\\{)?`, 'g'))) {
    if (copied[e[0].startsWith('module') ? 'module' : 'exports'].some(([from, to]) => e.index > from && e.index < to)) continue;
    const end = e.index + e[0].length;
    if (e[1]) add(e[1], e.index, end);
    else if (e[2]) clause(end - 1, past(m, end - 1), (t) => (t.match(new RegExp(`^(?:async\\s+|get\\s+|\\*\\s*)?(${W})`)) || [])[1]);
    else if (e[0].startsWith('module')) add('module.exports', e.index, end);
  }
  return out;
}

/* The literal pieces an expression's path is made of, a name followed to what it is set to. */
function pieces(expr, text, depth = 0) {
  const out = [];
  for (const m of expr.matchAll(/\\?(['"`])((?:(?!\1)[^\\\n])*)\\?\1|(?<![\w$.])([A-Za-z_$][\w$]*)(?![\w$]*\s*\()/g)) {
    if (m[2] !== undefined) {
      let known = false; // (`${id}.mjs`, id known only at run time: any .mjs of the folder)
      for (const [at, part] of m[2].split(/(\$\{[^}]*\}|\$\w+)/).entries()) {
        const held = part.match(/^\$\{(.*)\}$/);
        if (held) { const got = pieces(held[1], text, depth + 1); known = got.length > 0; out.push(...got); }
        else if (part && !/^\$\w+$/.test(part)) out.push(at && !known && /^\.\w+$/.test(part) ? `*${part}` : part.replace(/^\/+/, '').replace(/\?.*$/, ''));
      }
    } else if (depth < 4) {
      const set = text.match(new RegExp(`(?:^|[^\\w$.])${m[3].replace(/\$/g, '\\$')}\\s*=(?![=>])([^;\\n]*)`));
      if (set && !new RegExp(`(?<![\\w$])${m[3].replace(/\$/g, '\\$')}(?![\\w$])`).test(set[1])) out.push(...pieces(set[1], text, depth + 1));
    }
  }
  return out.filter(Boolean);
}

/* The loaders a file writes for itself, `const load = (p) => import(join(ROOT, p))`, and one written through another:
   name → { param, path, at }, `at` where its own call opens. */
const named = (n) => new RegExp(`(?<![\\w$.])${n.replace(/\$/g, '\\$')}(?![\\w$])`, 'g');
function wrappersOf(text) {
  const out = new Map();
  for (let size = -1; size !== out.size;) {
    size = out.size;
    const by = ['import', 'require', ...out.keys()].map((l) => l.replace(/\$/g, '\\$')).join('|');
    for (const m of text.matchAll(new RegExp(`(?:const|let|var)\\s+(${W})\\s*=\\s*(?:async\\s+)?\\(?\\s*(${W})\\s*\\)?\\s*=>\\s*(?:await\\s+)?(${by})\\s*\\(`, 'g'))) {
      const at = m.index + m[0].length - 1, given = text.slice(at + 1, past(text, at) - 1), over = out.get(m[3]);
      if (!out.has(m[1]) && named(m[2]).test(given)) out.set(m[1], { param: m[2], path: over ? over.path.replace(named(over.param), () => given) : given, at });
    }
  }
  return out;
}

/* What a file takes: calls take(target path pieces, name | ALL). `lent` holds the loaders other files export. */
function takes(text, take, masked = text, lent = new Map()) {
  const names = (inside) => inside.split(',').map((x) => x.trim()).filter(Boolean).map((x) => (x.startsWith('...') ? ALL : x.split(/\s+as\s+|\s*[:=]/)[0].trim()));
  const whole = (spec, n, own) => {
    let any = false;
    for (const u of text.matchAll(new RegExp(`(?<![\\w$.]|\\.\\.\\.)${n.replace(/\$/g, '\\$')}(?![\\w$])`, 'g'))) {
      if (own.some(([a, b]) => u.index >= a && u.index < b)) continue;
      const after = text.slice(u.index + n.length, u.index + n.length + 120), before = text.slice(Math.max(0, u.index - 600), u.index);
      const dot = after.match(new RegExp(`^\\s*(?:\\?\\.|\\.)\\s*(${W})`)) || after.match(new RegExp(`^(?:\\?\\.)?\\[\\\\?['"\`](${W})\\\\?['"\`]\\]`));
      const un = before.match(/\{([^{}]*)\}\s*=\s*$/);
      any = true;
      if (dot) take(spec, dot[1]);
      else if (un && /^\s*(?:[;,)\n]|$)/.test(after)) names(un[1]).forEach((x) => take(spec, x));
      else if (!/^\s*(?:=(?![=>])|:(?!:))/.test(after)) take(spec, ALL);
    }
    if (new RegExp(`\\.\\.\\.${n.replace(/\$/g, '\\$')}(?![\\w$])`).test(text)) take(spec, ALL);
    return any;
  };
  for (const i of text.matchAll(new RegExp(`(?<![\\w$.])(import|export)\\s+(?:type\\s+)?((?:${W}\\s*,\\s*)?(?:\\*(?:\\s*as\\s+${W})?|\\{[^{}]*\\}|${W}))\\s*from\\s*(\\\\?['"\`][^'"\`\\n]+\\\\?['"\`])`, 'g'))) {
    const spec = i[3], own = [[i.index, i.index + i[0].length]], c = i[2], star = c.match(new RegExp(`\\*\\s*as\\s+(${W})`)), list = c.match(/\{([^{}]*)\}/);
    if (i[1] === 'export') { if (list) names(list[1]).forEach((x) => take(spec, x)); else take(spec, ALL); continue; }
    if (/^[\w$]/.test(c)) take(spec, 'default');
    if (star) whole(spec, star[1], own);
    if (list) names(list[1]).forEach((x) => take(spec, x));
    // (a CommonJS module's default import is its whole exports object)
    const def = c.match(new RegExp(`^(${W})`));
    if (def) whole(spec, def[1], own);
  }
  const loaders = [...new Set(['import', 'require', ...[...masked.matchAll(new RegExp(`(${W})\\s*=\\s*(?:\\(await import\\([^)]*\\)\\)\\.|${W}\\.)?createRequire\\(`, 'g'))].map((x) => x[1])])];
  const wrapped = wrappersOf(text);
  for (const [name, w] of lent) if (!wrapped.has(name) && new RegExp(`import\\s*\\{[^{}]*(?<![\\w$])${name.replace(/\$/g, '\\$')}(?![\\w$])[^{}]*\\}`).test(text)) wrapped.set(name, w);
  const through = (name, arg) => { const w = wrapped.get(name); return w.path.replace(named(w.param), () => arg); };
  const inner = new Set([...wrapped.values()].map((w) => w.at));
  loaders.push(...wrapped.keys());
  // a list of paths, each given to such a loader: [ 'a.mjs', 'b.mjs' ].map(load)
  for (const [name] of wrapped) for (const m of text.matchAll(new RegExp(`\\[([^\\[\\]]*)\\]\\s*\\.map\\(\\s*${name.replace(/\$/g, '\\$')}\\s*\\)`, 'g'))) for (const lit of m[1].matchAll(/(['"`])(?:(?!\1)[^\\\n])*\1/g)) take(through(name, lit[0]), ALL);
  // a script run as a module of its own: new Function('module', readFileSync(path))(mod), its names then taken off mod.exports
  for (const i of text.matchAll(/(?<![\w$.])new\s+Function\(/g)) {
    const open = i.index + i[0].length - 1, close = past(masked, open), given = parts(masked, open + 1, close - 1), body = given.at(-1), call = text.slice(close).match(/^\s*\(/);
    const at = given.findIndex((p) => /^\s*(['"`])module\1\s*$/.test(text.slice(p.from, p.to))), read = body && masked.slice(body.from, body.to).match(/\breadFileSync\s*\(/);
    if (at < 0 || !call || !read) continue;
    const opens = body.from + read.index + read[0].length, file = parts(masked, opens, past(masked, opens - 1) - 1)[0], src = text.slice(file.from, file.to);
    const from = close + call[0].length, arg = parts(masked, from, past(masked, from - 1) - 1)[at], mod = arg && text.slice(arg.from, arg.to).trim();
    if (!mod || !new RegExp(`^${W}$`).test(mod)) continue;
    for (const u of text.matchAll(new RegExp(`(?<![\\w$.])${mod.replace(/\$/g, '\\$')}\\.exports(?![\\w$])`, 'g'))) {
      const after = text.slice(u.index + u[0].length), dot = after.match(new RegExp(`^\\s*\\)?\\s*(?:\\?\\.|\\.)\\s*(${W})`)), un = text.slice(0, u.index).match(/\{([^{}]*)\}\s*=\s*\(?\s*$/);
      if (dot) take(src, dot[1]); else if (un) names(un[1]).forEach((x) => take(src, x)); else take(src, ALL);
    }
  }
  for (const i of text.matchAll(new RegExp(`(?<![\\w$.])(?:(?:${loaders.map((l) => l.replace(/\$/g, '\\$')).join('|')})\\s*|createRequire\\([^()]*(?:\\([^()]*\\))?[^()]*\\)\\s*)\\(`, 'g'))) {
    const open = i.index + i[0].length - 1, close = past(text, open), by = i[0].match(new RegExp(`^${W}`))[0], given = text.slice(open + 1, close - 1);
    if (!given.trim() || inner.has(open)) continue;
    const spec = wrapped.has(by) ? through(by, given) : given;
    let after = text.slice(close, close + 600), before = text.slice(Math.max(0, i.index - 1500), i.index);
    for (let m; (m = before.match(/(?:\bawait\s+|\(\s*)$/));) { if (m[0][0] === '(') { if (!/^\s*\)/.test(after)) break; after = after.replace(/^\s*\)/, ''); } before = before.slice(0, m.index); }
    const dot = after.match(new RegExp(`^\\s*(?:\\?\\.|\\.)\\s*(${W})`)), un = before.match(/\{([^{}]*)\}\s*=\s*$/), set = before.match(new RegExp(`(?<![\\w$.])(${W})\\s*=\\s*$`));
    if (dot && dot[1] === 'then') {
      const got = after.match(new RegExp(`^\\s*\\.then\\(\\s*(?:async\\s*)?(?:\\(\\s*\\{([^{}]*)\\}\\s*\\)|\\(?\\s*(${W})\\s*\\)?)\\s*=>`));
      if (got?.[1] !== undefined) names(got[1]).forEach((x) => take(spec, x));
      else if (got) { const body = after.slice(got[0].length), off = body.match(new RegExp(`(?<![\\w$.])${got[2]}\\.(${W})`, 'g')); if (off) off.forEach((x) => take(spec, x.split('.')[1])); else take(spec, ALL); }
      else take(spec, ALL);
    } else if (dot && !['catch', 'finally'].includes(dot[1])) take(spec, dot[1]);
    else if (un && /^\s*(?:[;,)\n]|$)/.test(after)) names(un[1]).forEach((x) => take(spec, x));
    else if (set && /^\s*(?:[;,)\n]|$)/.test(after)) { if (!whole(spec, set[1], [[i.index - set[0].length - 40, close]])) take(spec, 'module.exports'); }
    else take(spec, ALL);
  }
}

export function unused(root, { unread = null } = {}) {
  const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 }).split('\0').filter((f) => f && !BINARY.test(f) && fs.existsSync(path.join(root, f)) && fs.lstatSync(path.join(root, f)).isFile());
  const folders = new Map(), have = new Set(tracked);
  for (const f of tracked) { const d = path.posix.dirname(f); if (!folders.has(d)) folders.set(d, []); folders.get(d).push(path.posix.basename(f)); }
  const read = (f) => fs.readFileSync(path.join(root, f), 'utf8'), ours = tracked.filter((f) => !vendored(f, (d) => folders.get(d) || []));
  const hosted = (f) => {
    // counts less (2026-12-24): pnpm itself calls the hooks of the pnpmfile a workspace names (report 17eabbad), as a build tool its config file
  if (/\.config\.[mc]?[jt]s$|(?:^|\/)\.?pnpmfile\.[mc]?js$/.test(f)) return true;
    const at = f.indexOf('src/pages/'), pack = at < 0 ? '' : `${f.slice(0, at)}package.json`;
    if (!pack || !fs.existsSync(path.join(root, pack))) return false;
    const p = JSON.parse(read(pack)); return Boolean(p.dependencies?.astro || p.devDependencies?.astro);
  };
  const modules = new Map(ours.filter((f) => MODULE.test(f) && !hosted(f)).map((f) => [f, exportsOf(read(f))]));
  const taken = new Map(), note = (f, n) => { if (!taken.has(f)) taken.set(f, new Set()); taken.get(f).add(n); };
  const lent = new Map([...modules].flatMap(([f, names]) => (/=>\s*(?:await\s+)?(?:import|require)\s*\(/.test(read(f)) ? [...wrappersOf(code(read(f)))].filter(([name]) => names.has(name)) : [])));
  for (const f of ours) {
    const raw = read(f);
    if (!/\b(?:import|require|createRequire|from|new Function)\b/.test(raw)) continue;
    const text = MODULE.test(f) ? code(raw) : raw, masked = MODULE.test(f) ? code(raw, { blank: true }) : raw, dir = path.posix.dirname(f), found = new Map();
    const resolve = (spec) => {
      if (found.has(spec)) return found.get(spec);
      const lits = pieces(spec, text);
      let hit = [];
      const last = lits.at(-1) || '';
      if (/^\s*\\?['"`](?:node:)?[@\w][^'"`]*\\?['"`]/.test(spec) && !/\.(?:m?js|cjs|ts)\\?['"`]/.test(spec)) hit = null; // a package
      for (let k = 0; hit && !hit.length && k < lits.length; k++) for (const base of [dir, '.']) {
        const to = path.posix.normalize(path.posix.join(base, ...lits.slice(k)));
        if (last[0] === '*') { const d = path.posix.normalize(path.posix.join(base, ...lits.slice(k, -1))); hit = (folders.get(d) || []).filter((n) => n.endsWith(last.slice(1))).map((n) => path.posix.join(d, n)); if (hit.length) break; continue; }
        const file = ['', '.js', '.cjs', '.mjs', '.ts'].map((x) => to + x).find((x) => have.has(x));
        if (file) { hit = [file]; break; }
        if (!/\.\w+$/.test(last) && to !== '.' && folders.has(to)) { hit = folders.get(to).map((n) => path.posix.join(to, n)); break; }
      }
      if (unread && hit && !hit.length) unread.push(`${f}: ${spec.slice(0, 120)}`);
      found.set(spec, hit || []);
      return found.get(spec);
    };
    takes(text, (spec, name) => { for (const to of resolve(spec)) if (to !== f) note(to, name); }, masked, lent);
  }
  // a name passed on by `export * from` is the module's it came from: ALL was taken there already
  const items = [];
  for (const [file, names] of modules) for (const [what, text] of names) {
    const by = taken.get(file) || new Set();
    items.push({ file, what, text, bad: by.has(ALL) || by.has(what) || (what === 'module.exports' && by.size) ? 0 : 1 });
  }
  if (!items.length) throw new Error(`no export read in ${root}`);
  return items;
}

if (process.argv[1] && (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })() === fileURLToPath(import.meta.url)) {
  const root = countRoot(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'));
  if (process.argv.includes('--unread')) { const unread = []; unused(root, { unread }); console.log([...new Set(unread)].join('\n')); process.exit(0); }
  if (!counting()) { console.error('usage: unused-exports.mjs --count [--root <dir>] [--items] | --unread'); process.exit(2); }
  sayCount(unused(root));
}
