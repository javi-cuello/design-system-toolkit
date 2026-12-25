#!/usr/bin/env node
/*
 * The names a component's callers used, old to new, once its markup is written from the contract: a library ruled
 * Figma's takes Figma's names in code, so every screen that calls it by the old ones breaks at once.
 *
 * The table joins two stored facts, and never compares two names for likeness: the from-code reading of the code as it
 * was (parity/from-code/<component>.json: each prop's `code`, and the props its mapping joined, `propsCompare`), and the
 * arguments the markup takes from the contract today (to-markup's propsOf). What a rename cannot say is listed in `left`
 * with its kind and why: `shape` (another type, or one prop that became two), `untied` (joined in the mapping, no prop
 * of the reading), `nothing` (no design prop, or no argument for it).
 *
 *   node tools/component-contract/renames.mjs --repo <dir> [component…]                   the table
 *   node tools/component-contract/renames.mjs --repo <dir> --calls [component…]           and what it changes at each TSX call site, as a diff
 *   node tools/component-contract/renames.mjs --repo <dir> --calls --write [component…]   writes those files (refused in a real project from a toolkit branch)
 *
 * Run it once, between to-markup and the next from-code reading, which is of the new names and so ties none of the old.
 * Only a component whose file to-markup generated is rewritten at its call sites. A call given its props by a spread and
 * an import through another file are listed, not followed; a story's `args` are no call site. TSX is parsed by the
 * toolkit's own TypeScript (tools/tokens). Tested by test-renames.mjs.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { BANNER, withProjectIcons } from './to-markup.mjs';
import { propsOf } from './to-markup-props.mjs';
import { exportOf } from './to-markup-write.mjs';
import { langOf } from '../shared/code-names.mjs';
import { HOUSE } from './to-code.mjs';
import { homeIn, officials, readJson } from './official.mjs';
import { contractLibrary } from './layers.mjs';
import { foldedLibrary } from './fold-states.mjs';
const require = createRequire(import.meta.url), { realOf } = require('../snapshot/projects.cjs');

/* One component's table: { props: [{ from, to, type, values, lost, note }], left: [{ from, kind, why }] }. `values`: each
   code value whose word changes; `lost`: the code's values no design value is joined to. */
export function renamesOf(reading, contract, { library = {}, settings = HOUSE, framework = 'react' } = {}) {
  const read = Object.entries((reading.asFigma || reading.contract || {}).props || {}).filter(([, p]) => p.code && p.role !== 'interaction');
  const rows = (reading.propsCompare || []).filter((r) => r.code && r.code.prop && !(r.prop && (contract.props[r.prop] || {}).role === 'interaction'));
  const args = propsOf(contract, library, langOf(framework), settings), props = [], left = [];
  for (const from of new Set([...read.map(([, p]) => p.code), ...rows.map((r) => r.code.prop)])) {
    const leave = (kind, why) => left.push({ from, kind, why });
    const is = read.filter(([, p]) => p.code === from), its = rows.filter((r) => r.prop && r.code.prop === from);
    const keys = [...new Set([...is.filter(([, p]) => !p.only).map(([k]) => k), ...its.flatMap((r) => [r.prop, ...(r.pair ? [r.pair] : [])])])];
    if (!keys.some((k) => contract.props[k])) { leave('nothing', keys.length ? `read as ${keys.join(', ')}, which the contract does not hold` : 'no design prop is tied to it'); continue; }
    if (keys.length > 1 || is.length > 1) { leave('shape', `one prop in code, ${[...new Set([...is.map(([k]) => k), ...keys])].join(' and ')} in the reading`); continue; }
    if (!is.length) { leave('untied', `the mapping joins it to ${keys[0]}, and the reading holds no prop of it`); continue; }
    // (the code's alone in the reading, though the mapping joins it: its key is not the design's)
    if (is[0][0] !== keys[0]) { leave('untied', `the mapping joins it to ${keys[0]}, and the reading keeps it as the code's own`); continue; }
    const [k, p] = is[0], q = contract.props[k], row = its[0], opts = (row && row.code.options) || [];
    const x = args.find((a) => a.key === k || (a.merged || []).some((m) => m.key === k));
    if (p.type !== q.type) { leave('shape', `${p.type} in code, ${k} is ${q.type} in the design`); continue; }
    if (!x) { leave('nothing', `the markup takes no argument for ${k}`); continue; }
    if (q.type === 'boolean' && opts.some((o) => !['true', 'false'].includes(String(o)))) { leave('shape', `code gives it one of ${opts.length} values, ${k} is a boolean`); continue; }
    const start = q.type === 'boolean' && row ? row.code.default : undefined;
    if (typeof start === 'boolean' && typeof p.default === 'boolean' && start !== p.default) { leave('shape', `${k} says the opposite: it starts ${p.default} where the code starts ${start}`); continue; }
    const values = {}, lost = new Set();
    if (q.type === 'enum') {
      // (the row's two lists are one join, place by place; with no row the words are the code's own)
      const pairs = row && row.code.values ? row.values.map((v, i) => [row.code.values[i], v]) : (p.values || []).map((v) => [v, v]);
      for (const [old, to] of pairs) {
        if (old == null) continue;
        if (!(q.values || []).includes(to) || pairs.filter(([o]) => String(o) === String(old)).length > 1) lost.add(String(old)); else if (String(old) !== String(to)) values[old] = to;
      }
      for (const o of (row && row.code.extra) || []) if (o != null) lost.add(String(o));
    }
    if (from !== x.name || Object.keys(values).length || lost.size) props.push({ from, to: x.name, type: x.type, values, lost: [...lost], ...(q.type === 'boolean' && typeof start !== 'boolean' && { note: 'the reading holds no default of the code\'s, so a boolean that says the opposite would not show' }) });
  }
  return { props, left };
}

/* A JSX text as it is drawn: each line trimmed where it meets another, the empty ones gone, joined by a space. */
const jsxWords = (s) => s.split('\n').map((l, i, all) => { const a = i ? l.trimStart() : l; return i < all.length - 1 ? a.trimEnd() : a; }).filter(Boolean).join(' ');
const DRAWN = /^\(?\s*</; // an expression that is an element

/* The call sites of `tables` ({ file, name, props, left } a component) in the TSX of `repo`'s own TypeScript project:
   { edits: file to [{ at, end, text }], sites, done, not: [{ at, name, from, kind, why }], unfollowed }. A site is `done`
   where every name it gives that the reading knows went to its new one. */
export async function callSites(repo, tables) {
  const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'tokens', 'node_modules', 'typescript', 'dist'), load = (f) => import(pathToFileURL(path.join(dist, f)));
  if (!fs.existsSync(dist)) throw new Error('renames: the call sites were not read: the toolkit\'s TypeScript is not installed (npm install in tools/tokens)');
  const { API } = await load('api/sync/api.js'), ts = await load('ast/index.js');
  const api = new API({ cwd: repo }), out = { edits: {}, sites: 0, done: 0, not: [], unfollowed: [] };
  const byFile = new Map(tables.map((t) => [realOf(t.file), t]));
  try {
    const program = api.createSnapshot({ openProjects: [path.join(repo, 'tsconfig.json')] }).getProjects()[0].program;
    for (const f of program.getSourceFileNames().filter((x) => x.endsWith('.tsx') && !x.includes('/node_modules/'))) {
      const text = fs.readFileSync(f, 'utf8');
      if (text.includes(BANNER)) continue;
      const sf = program.getSourceFile(f), bound = new Map(), edits = [], rel = path.relative(repo, f);
      for (const s of sf.statements) {
        if (!ts.isImportDeclaration(s) || !s.importClause) continue;
        const to = program.getResolvedModuleFromModuleSpecifier(s.moduleSpecifier, f), t = to && byFile.get(realOf(to.resolvedFileName)), named = s.importClause.namedBindings;
        for (const e of (named && named.elements) || []) {
          const said = (e.propertyName || e.name).text;
          if (t && said === t.name) bound.set(e.name.text, t);
          else if (!t && to && !to.isExternalLibraryImport && tables.some((x) => x.name === said)) out.unfollowed.push(`${rel}: ${said}, imported from ${path.relative(repo, to.resolvedFileName)}`);
        }
        if (t && (s.importClause.name || (named && !named.elements))) out.unfollowed.push(`${rel}: ${t.name}, imported whole`);
      }
      const visit = (n) => {
        const open = ts.isJsxElement(n) ? n.openingElement : ts.isJsxSelfClosingElement(n) ? n : null, t = open && bound.get(open.tagName.getText(sf));
        if (t) site({ n, open, t, edits, sf, text, rel });
        n.forEachChild((c) => { visit(c); });
      };
      visit(sf);
      if (edits.length) out.edits[f] = edits;
    }
  } finally { api.close(); }
  return out;

  function site({ n, open, t, edits, sf, text, rel }) {
    const all = [...open.attributes.properties], names = all.filter(ts.isJsxAttribute).map((a) => a.name.getText(sf));
    let whole = true;
    const leave = (from, kind, why) => { whole = false; out.not.push({ at: `${rel}:${text.slice(0, open.getStart(sf)).split('\n').length}`, name: t.name, from, kind, why }); };
    const known = (from) => { const l = t.left.find((x) => x.from === from); if (l) leave(from, l.kind, l.why); return t.props.find((x) => x.from === from); };
    out.sites++;
    if (all.some((a) => !ts.isJsxAttribute(a))) leave('...', 'spread', 'given its props by a spread');
    for (const a of all.filter(ts.isJsxAttribute)) {
      const x = known(a.name.getText(sf));
      if (!x) continue;
      const v = a.initializer && ts.isJsxExpression(a.initializer) ? a.initializer.expression : a.initializer, words = v && ts.isStringLiteralLikeNode(v) ? v.text : null, drawn = !!v && DRAWN.test(v.getText(sf));
      if (x.to !== x.from && names.includes(x.to)) leave(x.from, 'taken', `${x.to} is given here too`);
      else if (x.type === 'boolean' ? words !== null || drawn : ['string', 'enum'].includes(x.type) && (!v || drawn)) leave(x.from, 'given otherwise', `${x.to} is a ${x.type}, given ${v ? v.getText(sf).split('\n')[0].slice(0, 40) : 'no value'}`);
      else if (words === null && (x.lost.length || Object.keys(x.values).length)) leave(x.from, 'worked out', 'its value is worked out as it runs, and some of its values change');
      else if (x.lost.includes(words)) leave(x.from, 'value', `${words} has no value of ${x.to} to go to`);
      else {
        if (x.to !== x.from) edits.push({ at: a.name.getStart(sf), end: a.name.end, text: x.to });
        if (Object.hasOwn(x.values, words)) edits.push({ at: v.getStart(sf), end: v.end, text: v === a.initializer && /["\\&\n]/.test(x.values[words]) ? `{${JSON.stringify(x.values[words])}}` : JSON.stringify(x.values[words]) }); // (JSX has no escape in quotes)
      }
    }
    // (what stands between the tags is the prop `children`: its words, or what it draws, given by name)
    const kids = ts.isJsxElement(n) ? [...n.children].filter((c) => !(ts.isJsxText(c) && !text.slice(c.pos, c.end).trim())) : [], x = kids.length > 0 && known('children');
    if (x) {
      const one = kids.length === 1 ? kids[0] : null, words = one && ts.isJsxText(one) ? jsxWords(text.slice(one.pos, one.end)) : null;
      const put = (before, after, [first, last] = [open, n.closingElement]) => edits.push({ at: open.end - 1, end: first === open ? open.end : first.getStart(sf), text: ` ${x.to}=${before}` }, { at: last === n.closingElement ? last.getStart(sf) : last.end, end: n.end, text: `${after} />` });
      if (names.includes(x.to)) leave('children', 'taken', `${x.to} is given here too`);
      else if (one && ts.isJsxExpression(one) && one.expression && !(x.type === 'string' && DRAWN.test(one.expression.getText(sf)))) put('', '', [one, one]);
      else if (x.type === 'node') put('{<>', '</>}');
      else if (x.type === 'string' && words && !words.includes('"')) edits.push({ at: open.end - 1, end: n.end, text: ` ${x.to}="${words}" />` });
      else leave('children', 'given otherwise', `${x.to} is a ${x.type}, given ${kids.length > 1 ? `${kids.length} pieces of content` : 'an element'}`);
    }
    if (whole) out.done++;
  }
}

/* A file's text with its edits made. Two that meet are a mistake here, never written over (code-standard rule 45). */
export function edited(text, edits) {
  let out = '', from = 0;
  for (const e of [...edits].sort((a, b) => a.at - b.at)) {
    if (e.at < from) throw new Error(`renames: two edits meet at ${e.at}`);
    out += text.slice(from, e.at) + e.text; from = e.end;
  }
  return out + text.slice(from);
}

if (process.argv[1] && (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })() === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2), i = argv.indexOf('--repo'), repo = i >= 0 && argv[i + 1] ? fs.realpathSync(argv.splice(i, 2)[1]) : null;
  if (!repo) { console.error('renames: --repo <dir>'); process.exit(2); }
  const calls = argv.includes('--calls'), write = argv.includes('--write'), only = argv.filter((a) => !a.startsWith('--'));
  const config = require('../shared/repo-config.cjs').repoConfig(repo, 'renames'), framework = config.framework || 'react';
  const home = homeIn(repo);
  if (!home) { console.error(`renames: ${repo} names no project whose readings say what its names were (snapshot.config.json, "project")`); process.exit(2); }
  const where = { repo, paths: require('../snapshot/store.cjs').paths(repo, config.paths || {}), ...home }, dir = where.paths.components;
  if (write) require('../shared/trial.cjs').refuseProjectWrite(where);
  const settingsOf = require('../snapshot/projects.cjs').librarySettingsFor(dir), { of } = officials(where), folders = {};
  for (const f of fs.readdirSync(dir).filter((x) => fs.existsSync(path.join(dir, x, 'contract.json'))).sort()) { folders[f] = of(readJson(path.join(dir, f, 'contract.json')), f); folders[f].folder ||= f; }
  for (const c of Object.values(foldedLibrary(contractLibrary(Object.entries(folders)), settingsOf))) folders[c.folder] = c;
  const library = contractLibrary(Object.entries(folders)), tables = [];
  withProjectIcons(library, where, { framework, naming: config.styles && config.styles.naming });
  for (const [f, c] of Object.entries(folders)) {
    if (only.length && !only.includes(f)) continue;
    const file = path.join(where.projectDir, 'parity', 'from-code', `${f}.json`);
    if (!fs.existsSync(file)) { console.log(`${f}: no from-code reading, so nothing says what its names were`); continue; }
    const t = { name: exportOf(c, true), file: path.join(dir, f, `${f}.tsx`), ...renamesOf(readJson(file), c, { library, settings: settingsOf(f), framework }) };
    tables.push(t);
    for (const p of t.props) console.log(`${f}: ${p.from} → ${p.to}${Object.entries(p.values).map(([a, b]) => `, ${a} → ${b}`).join('')}${p.lost.length ? `; no value to go to: ${p.lost.join(', ')}` : ''}${p.note ? ` (${p.note})` : ''}`);
    for (const l of t.left) console.log(`${f}: ${l.from} left, ${l.kind}: ${l.why}`);
  }
  if (calls) {
    const r = await callSites(repo, tables.filter((t) => fs.existsSync(t.file) && fs.readFileSync(t.file, 'utf8').includes(BANNER)));
    for (const [f, edits] of Object.entries(r.edits)) {
      const to = edited(fs.readFileSync(f, 'utf8'), edits), name = path.relative(repo, f);
      if (write) fs.writeFileSync(f, to); else console.log(spawnSync('diff', ['-u', '--label', name, '--label', name, f, '-'], { input: to, encoding: 'utf8' }).stdout);
    }
    for (const x of r.not) console.log(`${x.at}: ${x.name} ${x.from} left, ${x.kind}: ${x.why}`);
    for (const x of r.unfollowed) console.log(`not followed: ${x}`);
    const kinds = {};
    for (const x of r.not) kinds[x.kind] = (kinds[x.kind] || 0) + 1;
    console.log(`renames: ${r.sites} call site(s), ${r.done} with every name the reading knows settled, ${Object.keys(r.edits).length} file(s) ${write ? 'written' : 'to change (--write writes them)'}; left: ${Object.entries(kinds).map(([k, v]) => `${v} ${k}`).join(', ') || 'none'}`);
  }
}
