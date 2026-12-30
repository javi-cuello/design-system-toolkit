#!/usr/bin/env node
/* rules.mjs: what can be read of the round trip's plan rules from the tool's own files and its history, in a few seconds
   (the plan's attached/enforced.md, rows 1, 3, 9, 10 and 21 of the plan's list). The tool, its writers, drawers and readers are
   defined once, in REFERENCE.md (The tool's files, for rules.mjs). Exit 0 when every rule holds, or there is nothing yet
   to read (each rule then says "not checked: no tool files yet"); 1 when one is broken, each fault on a line naming its rule;
   2 when it could not run or could not read what a rule needs (the project list), or crashed.
   `rules.mjs [--root <repo>]`: another repository's tools/round-trip, for its own planted cases (test-rules.mjs).
   Written by the test's hand; the builder never edits it (the round trip's plan: whoever builds does not judge). */
import fs from 'node:fs';
import path from 'node:path';
import { builtinModules, createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PROJECTS } from './outside.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CODE = /\.(m?js|cjs|ts|tsx|jsx)$/;

/* The tool: tools/round-trip/** save tests/, exit.mjs and prose (.md); its role by its first folder (REFERENCE.md). */
function isTool(rel) { return !(rel.startsWith('tests/') || rel === 'exit.mjs' || rel.endsWith('.md')); }
function roleOf(rel) {
  const top = rel.split('/')[0];
  return top === 'read' ? 'reader' : top === 'write' ? 'writer' : top === 'draw' ? 'drawer' : 'other';
}
function toolFiles(dir) {
  const out = [];
  const walk = (d) => {
    if (!fs.existsSync(d)) return;
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (e.name.startsWith('.') || e.name === 'node_modules') continue;
      const f = path.join(d, e.name);
      if (e.isDirectory()) walk(f); else { const rel = path.relative(dir, f).split(path.sep).join('/'); if (isTool(rel)) out.push(rel); }
    }
  };
  walk(dir);
  return out.sort();
}

/* A file's text split into its code and its comments, each the same length and lines as the text, the other part blanked:
   a scanner that steps over string, template and regex literals, so a `//` inside a string is code, not a comment. */
function codeAndNotes(text) {
  const code = [...text], note = [...text].map((ch) => (ch === '\n' ? ch : ' '));
  const blank = (a, b) => { for (let k = a; k < b; k++) if (text[k] !== '\n') { note[k] = text[k]; code[k] = ' '; } };
  const depth = []; /* for each open template's ${, the brace depth it opened at */
  let i = 0, braces = 0, last = '';
  const regexMay = () => !last || /[(,=:[!&|?{};+\-*%<>~^]$/.test(last) || /\b(?:return|typeof|case|do|else|in|of|void|yield|await)$/.test(last);
  const template = () => { /* from just inside a backtick to its end, or to a ${ */
    while (i < text.length) {
      if (text[i] === '\\') { i += 2; continue; }
      if (text[i] === '`') { i++; return; }
      if (text[i] === '$' && text[i + 1] === '{') { i += 2; depth.push(braces); braces++; return; }
      i++;
    }
  };
  while (i < text.length) {
    const ch = text[i], next = text[i + 1];
    if (ch === '/' && next === '/') { const e = text.indexOf('\n', i); const end = e < 0 ? text.length : e; blank(i, end); i = end; continue; }
    if (ch === '/' && next === '*') { const e = text.indexOf('*/', i + 2); const end = e < 0 ? text.length : e + 2; blank(i, end); i = end; continue; }
    if (ch === '"' || ch === "'") { i++; while (i < text.length && text[i] !== ch && text[i] !== '\n') i += text[i] === '\\' ? 2 : 1; i++; last = 'x'; continue; }
    if (ch === '`') { i++; template(); last = 'x'; continue; }
    if (ch === '/' && regexMay()) { i++; let cls = false; while (i < text.length && text[i] !== '\n' && (cls || text[i] !== '/')) { if (text[i] === '\\') i++; else if (text[i] === '[') cls = true; else if (text[i] === ']') cls = false; i++; } i++; last = 'x'; continue; }
    if (ch === '{') braces++;
    if (ch === '}') { braces--; if (depth.length && braces === depth[depth.length - 1]) { depth.pop(); i++; template(); last = 'x'; continue; } }
    if (!/\s/.test(ch)) last = /[\w$]/.test(ch) ? (/[\w$]/.test(last.slice(-1)) ? last + ch : ch) : ch;
    i++;
  }
  return { code: code.join(''), note: note.join('') };
}

/* Every module a file names: import/export from, import(), require(), createRequire(...)(...), quoted or in a plain template,
   and each call of a require bound by a name (`const req = createRequire(u)`, `const r = require`).
   A call whose module is not a literal, or a createRequire or bound require used any other way than called, is named at run
   time: { spec: null, at }. */
function importsOf(text) {
  const out = [];
  const re = /(?:\bimport\s*(?:[\w*{}\s,$]+\s*from\s*)?|\bexport\s+[\w*{}\s,$]+\s+from\s*|\bimport\s*\(\s*|\brequire\s*\(\s*|\bcreateRequire\s*\([^)]*\)\s*\(\s*)(['"`])([^'"`$]+)\1/g;
  for (const m of text.matchAll(re)) out.push({ spec: m[2] });
  /* a call whose argument is anything but one literal: import(x), require('a' + b), createRequire(u)(name), `${x}` */
  const call = /(?:\bimport\s*\(|\brequire\s*\(|\bcreateRequire\s*\([^)]*\)\s*\()\s*(?!(['"`])[^'"`$]+\1\s*[,)])([^)]*)\)/g;
  for (const m of text.matchAll(call)) out.push({ spec: null, at: m[0].replace(/\s+/g, ' ').slice(0, 60) });
  /* a require bound by a name: each use is a literal call (its module named), or the bound require reaches outside */
  const bound = new Set();
  for (const m of text.matchAll(/\b(?:const|let|var)\s+([\w$]+)\s*=\s*(?:createRequire\s*\([^)]*\)(?!\s*\()|require\b(?!\s*\())/g)) bound.add(m[1]);
  for (const name of bound) {
    const esc = name.replace(/\$/g, '\\$');
    for (const m of text.matchAll(new RegExp(`(?<![\\w$.])${esc}(?![\\w$])`, 'g'))) {
      const after = text.slice(m.index + name.length);
      if (/^\s*=\s*(?:createRequire|require)\b/.test(after) && /(?:const|let|var)\s+$/.test(text.slice(0, m.index))) continue;
      const lit = /^\s*(?:\.\s*resolve\s*)?\(\s*(['"`])([^'"`$]+)\1\s*\)/.exec(after);
      out.push(lit ? { spec: lit[2] } : { spec: null, at: `${name}${after.split('\n')[0]}`.replace(/\s+/g, ' ').slice(0, 60) });
    }
  }
  /* createRequire neither called at once nor bound to a name: passed or kept elsewhere, so what it loads cannot be read */
  for (const m of text.matchAll(/\bcreateRequire\s*\([^)]*\)/g)) {
    const after = text.slice(m.index + m[0].length), before = text.slice(0, m.index);
    if (/^\s*\(/.test(after) || /\b(?:const|let|var)\s+[\w$]+\s*=\s*$/.test(before)) continue;
    out.push({ spec: null, at: m[0].replace(/\s+/g, ' ').slice(0, 60) });
  }
  return out;
}
/* Each rule of the plan's list, named by what it asks; its row number follows in the output line. */
const WORD = { 1: 'no reader reached (1)', 3: 'no browser asked (3)', 9: 'no name in the tool (9)', 10: 'tests first (10)', 21: 'node and tools only (21)' };
const BUILTIN = new Set(builtinModules);
const builtin = (s) => s.startsWith('node:') || BUILTIN.has(s.split('/')[0]);
/* The toolkit's folders the tool may import from: its own and the shared modules; the paused old tool and the rest are outside. */
const ALLOWED = ['shared', 'round-trip'];
/* What the tests need resolved from tools/round-trip/ (REFERENCE.md, make), and nothing more, as a devDependency only. */
const TEST_DEPS = ['react', 'react-dom', 'typescript'];
/* A browser asked: a module whose name says puppeteer, playwright, chrome or the DevTools protocol (the toolkit's cdp.mjs). */
const BROWSER = /puppeteer|playwright|chrome|(^|[/-])cdp([./-]|$)|devtools-protocol|selenium|webdriver/i;
/* The exceptions translate-not-measure.md §3 numbers: 1 arithmetic, 2 a mixed colour, 3 the ring layer and a slanted gradient. */
const EXCEPTIONS = [1, 2, 3];
/* A correction kept as a value: a value read from the contract worked with a number written in the code (contract.gap - 1). Only a
   value read through the name `contract` is seen (REFERENCE.md, What the tests leave out). */
const CORRECTION = /\bcontract(?:\.\w+|\[[^\]]+\])+\s*[-+*/]\s*\d|\d\s*[-+*/]\s*contract\b/;
const NAMED = /\bexception\s+([123])\b/i;

function check(root) {
  const dir = path.join(root, 'tools', 'round-trip');
  const files = toolFiles(dir);
  const text = Object.fromEntries(files.map((f) => [f, fs.readFileSync(path.join(dir, f), 'utf8')]));
  const code = files.filter((f) => CODE.test(f));
  const lines = [];
  const say = (rule, faults, holds) => { if (faults.length) faults.forEach((f) => lines.push({ bad: true, line: `${WORD[rule]}: ${f}` })); else lines.push({ bad: false, line: `${WORD[rule]}: ${holds}` }); };
  const none = 'not checked: no tool files yet';

  /* A file's imports resolved: { spec, file (relative to the tool, when inside it), abs }. */
  const resolved = (f) => importsOf(codeAndNotes(text[f]).code).map(({ spec, at }) => {
    if (spec === null) return { spec, at };
    if (!spec.startsWith('.') && !spec.startsWith('/')) return { spec };
    const abs = path.resolve(path.dirname(path.join(dir, f)), spec);
    const rel = path.relative(dir, abs).split(path.sep).join('/');
    return { spec, abs, file: rel.startsWith('..') ? null : rel };
  });
  /* Everything a file reaches through the tool's own files, itself aside: [{ via, spec, file }]. */
  const reach = (start) => {
    const seen = new Set([start]), out = [], queue = [start];
    while (queue.length) {
      const f = queue.shift();
      for (const r of resolved(f)) { out.push({ via: f, ...r }); if (r.file && text[r.file] !== undefined && !seen.has(r.file)) { seen.add(r.file); queue.push(r.file); } }
    }
    return out;
  };
  const makers = code.filter((f) => ['writer', 'drawer'].includes(roleOf(f)));

  /* No reader reached: no writer or drawer reaches a reader. */
  if (!code.length) say(1, [], none);
  else say(1, makers.flatMap((f) => reach(f).filter((r) => r.file && roleOf(r.file) === 'reader').map((r) => `the ${roleOf(f)} ${f} imports the reader ${r.file}${r.via === f ? '' : ` through ${r.via}`}`)),
    `holds: ${makers.length} writer(s) and drawer(s) import no reader`);

  /* No browser asked: no writer or drawer asks a browser; an exception is named by its number in §3, and only those. */
  if (!code.length) say(3, [], none);
  else {
    const faults = makers.flatMap((f) => reach(f).filter((r) => r.spec && BROWSER.test(r.spec)).map((r) => `the ${roleOf(f)} ${f} asks a browser: ${r.spec}${r.via === f ? '' : ` through ${r.via}`}`));
    for (const f of code) text[f].split('\n').forEach((l, i) => { for (const m of l.matchAll(/\bexception\s+(\d+)/gi)) if (!EXCEPTIONS.includes(Number(m[1]))) faults.push(`${f}:${i + 1}: exception ${m[1]} is not one translate-not-measure.md §3 numbers`); });
    /* the code itself, its comments aside: a correction stands only on a line that, or whose line above, names an exception of §3 */
    for (const f of makers) {
      const { code: bareText, note } = codeAndNotes(text[f]);
      const ls = bareText.split('\n'), notes = note.split('\n');
      ls.forEach((bare, i) => { if (CORRECTION.test(bare) && !NAMED.test(notes[i]) && !NAMED.test(notes[i - 1] || '')) faults.push(`${f}:${i + 1}: a contract value worked with a number, under no exception §3 numbers: ${bare.trim().slice(0, 60)}`); });
    }
    say(3, faults, 'holds: no writer or drawer asks a browser or keeps a correction; every exception is one §3 numbers');
  }

  /* No name in the tool: no case's or project's name in the tool (names.json caseNames; each project's label, read at run time, never
     written here: the toolkit's own reader of the list kept outside the public repo, snapshot/projects.cjs, which TOOLKIT_PROJECTS_ROOT moves).
     A list that cannot be read, or reads empty, is "not checked" and exit 2, never a pass; no label is ever printed. */
  if (!files.length) say(9, [], none);
  else {
    let labels, NAMES;
    try {
      NAMES = JSON.parse(fs.readFileSync(path.join(HERE, 'names.json'), 'utf8'));
    } catch (e) { return { code: 2, lines: [...lines, { bad: true, line: `${WORD[9]}: not checked: names.json could not be read (${e.code || e.name})` }] }; }
    try {
      const projects = createRequire(import.meta.url)(PROJECTS);
      if (!fs.existsSync(projects.root())) return { code: 2, lines: [...lines, { bad: true, line: `${WORD[9]}: not checked: the projects root is not on this machine (TOOLKIT_PROJECTS_ROOT moves it)` }] };
      labels = projects.homes().map((h) => h.name).filter((n) => n.length > 2);
    } catch (e) { return { code: 2, lines: [...lines, { bad: true, line: `${WORD[9]}: not checked: the project list could not be read (${e.code || e.name})` }] }; }
    if (!labels.length) return { code: 2, lines: [...lines, { bad: true, line: `${WORD[9]}: not checked: the project list is empty` }] };
    const words = [...NAMES.caseNames.names.map((n) => ({ n, why: 'a case' })), ...labels.map((n) => ({ n, why: 'a project' }))];
    const faults = [];
    for (const f of files) text[f].split('\n').forEach((l, i) => { for (const w of words) if (new RegExp(`(^|[^A-Za-z0-9])${w.n.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&')}($|[^A-Za-z0-9])`, 'i').test(l)) faults.push(`${f}:${i + 1}: names ${w.why} (${w.why === 'a case' ? w.n : 'its label'})`); });
    say(9, faults, `holds: no case or project named (${labels.length} project label(s) read)`);
  }

  /* Tests first: no commit touches both the tool and tests/ or exit.mjs, and each tool file's first commit comes after the
     first commit of tests/m2-button.mjs (the tests first), judged by ancestry so two commits in one second still have an order.
     Its limit: m2-button.mjs alone, the first test of stage 0's order, never the test of the milestone a tool file serves, which
     no file says (REFERENCE.md, What the tests leave out). */
  {
    const first = (rel) => { const o = spawnSync('git', ['-C', root, 'log', '--diff-filter=A', '--format=%H', '--', `tools/round-trip/${rel}`], { encoding: 'utf8' }); return o.status === 0 ? o.stdout.trim().split('\n').filter(Boolean).pop() || null : null; };
    const m2 = first('tests/m2-button.mjs');
    const later = (a, b) => spawnSync('git', ['-C', root, 'merge-base', '--is-ancestor', a, b]).status === 0 && a !== b;
    const order = files.flatMap((f) => {
      const c = first(f);
      if (!c) return []; /* uncommitted: the commit's own check reads it */
      if (!m2) return [`${f} is committed (${c.slice(0, 9)}) but tests/m2-button.mjs is not: the tests come first`];
      return later(m2, c) ? [] : [`${f} first committed in ${c.slice(0, 9)}, not after tests/m2-button.mjs (${m2.slice(0, 9)}): the tests come first`];
    });
    lines.push(...order.map((f) => ({ bad: true, line: `${WORD[10]}: ${f}` })));
  }
  {
    /* -z: each path ends in NUL, so a name with a newline or a quote is read whole; each commit opens with \x01 */
    const r = spawnSync('git', ['-C', root, 'log', '-z', '--format=%x01%H', '--name-only', '--', 'tools/round-trip'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    if (r.status !== 0) return { code: 2, lines: [{ bad: true, line: `${WORD[10]}: could not read git: ${(r.stderr || '').trim()}` }] };
    const commits = r.stdout.split('\x01').filter((c) => c.trim()).map((c) => { const [id, ...paths] = c.split('\0').map((p) => p.replace(/^\n/, '')); return { id: id.trim(), paths: paths.filter(Boolean).filter((p) => p.startsWith('tools/round-trip/')).map((p) => p.slice('tools/round-trip/'.length)) }; });
    const touching = commits.filter((c) => c.paths.some(isTool));
    if (!touching.length && !files.length) say(10, [], none);
    else say(10, touching.filter((c) => c.paths.some((p) => !isTool(p) && !p.endsWith('.md'))).map((c) => `commit ${c.id.slice(0, 9)} touches both the tool (${c.paths.find(isTool)}) and ${c.paths.find((p) => !isTool(p) && !p.endsWith('.md'))}`),
      `holds: ${touching.length} commit(s) of the tool touch no test`);
  }

  /* Node and tools only: no import or dependency outside node's built-ins, the toolkit's tools/shared/ and tools/round-trip/, and the
     tests' three devDependencies; a module named at run time is outside, since it cannot be read. */
  if (!files.length) say(21, [], none);
  else {
    const inside = ALLOWED.map((d) => path.join(root, 'tools', d) + path.sep);
    const faults = code.flatMap((f) => resolved(f).filter((r) => r.spec === null || (r.abs ? !inside.some((d) => r.abs.startsWith(d)) : !builtin(r.spec)))
      .map((r) => r.spec === null ? `${f} imports a module named at run time: ${r.at}` : `${f} imports ${r.spec}, outside node's built-ins, tools/shared/ and tools/round-trip/`));
    for (const f of files.filter((x) => path.basename(x) === 'package.json')) {
      let pkg = {};
      try { pkg = JSON.parse(text[f]); } catch { faults.push(`${f} is not JSON`); }
      for (const k of ['dependencies', 'peerDependencies', 'optionalDependencies']) for (const d of Object.keys(pkg[k] || {})) faults.push(`${f} depends on ${d} (${k})`);
      for (const d of Object.keys(pkg.devDependencies || {})) if (!TEST_DEPS.includes(d)) faults.push(`${f} depends on ${d}, not one the tests need (${TEST_DEPS.join(', ')})`);
    }
    say(21, faults, `holds: ${code.length} file(s) import only node, tools/shared/ and tools/round-trip/`);
  }
  return { code: lines.some((l) => l.bad) ? 1 : 0, lines };
}

if (process.argv[1] && pathToFileURL(fs.realpathSync(process.argv[1])).href === import.meta.url) {
  const at = process.argv.indexOf('--root');
  const root = at > 0 ? path.resolve(process.argv[at + 1]) : path.resolve(HERE, '..', '..', '..');
  let r;
  try { r = check(root); } catch (e) { r = { code: 2, lines: [{ bad: true, line: `crashed: ${e.stack || e}` }] }; }
  const unread = r.code === 0 && r.lines.length && r.lines.every((l) => /: not checked: no tool files yet$/.test(l.line));
  console.log(unread ? 'rules: not checked: no tool files yet' : r.code === 0 ? 'rules: the tool keeps its five rules' : r.code === 1 ? 'rules: the tool breaks a rule' : 'rules: could not run');
  for (const l of r.lines) console.log(`  ${l.line}`);
  process.exit(r.code);
}
