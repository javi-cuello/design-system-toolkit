#!/usr/bin/env node
/* rules.mjs: what can be read of the round trip's plan rules from the tool's own files and its history, in a few seconds
   (the plan's attached/enforced.md, its lines for the plan's rules numbered there 1, 3, 9, 10, 17 and 21). The tool, its writers, drawers and readers are
   defined once, in REFERENCE.md (The tool's files, for rules.mjs). Exit 0 when every rule holds, or there is nothing yet
   to read (each rule then says "not checked: no tool files yet"); 1 when one is broken, each fault on a line naming its rule;
   2 when it could not run or could not read what a rule needs (the project list), or crashed.
   `rules.mjs [--root <repo>] [--milestone <n>]`: another repository's tools/round-trip, for its own planted cases (test-rules.mjs);
   a milestone leaves out the checks not yet due at it, by enforced.md's From (DUE), as exit.mjs asks; with none, every check runs.
   Written by the test's hand; the builder never edits it (the round trip's plan: whoever builds does not judge). */
import fs from 'node:fs';
import path from 'node:path';
import { builtinModules, createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PROJECTS, FIGMA_FACTS, BROWSER_FACTS, tree } from './outside.mjs';
import { moduleNames } from '../../shared/module-names.mjs';
import { code as stripped } from '../../shared/strip.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CODE = /\.(m?js|cjs|ts|tsx|jsx)$/;

/* The tool: tools/round-trip/** save tests/, exit.mjs and prose (.md); its role by its first folder (REFERENCE.md). */
function isTool(rel) { return !(rel.startsWith('tests/') || rel === 'exit.mjs' || rel.endsWith('.md')); }
function roleOf(rel) {
  const top = rel.split('/')[0];
  return top === 'read' ? 'reader' : top === 'write' ? 'writer' : top === 'draw' ? 'drawer' : 'other';
}
/* The tool's files, and what would hide code from the rules (outside.mjs, tree). */
function toolFiles(dir) {
  if (!fs.existsSync(dir)) return { files: [], hidden: [] };
  const { files, hidden } = tree(dir, { install: true, leave: ['tests', 'exit.mjs'] });
  return { files: files.filter(isTool).sort(), hidden };
}

/* Each rule of the plan's list, named by what it asks; its row number follows in the output line. */
export const WORD = { 1: 'no reader reached (1)', 3: 'no browser asked (3)', '3f': 'facts cited (3)', 9: 'no name in the tool (9)', 10: 'tests first (10)', 17: 'values decide (17)', 21: 'node and tools only (21)' };
/* The milestone from which each check is due (enforced.md's From), in stage 0's order; a check not named is due from 2, the first. */
const ORDER = ['2', '1', '3', '4', '5', '6', '7', '8'];
const DUE = { '3f': '1', 17: '1' };
const due = (rule, n) => n === undefined || ORDER.indexOf(DUE[rule] ?? '2') <= ORDER.indexOf(n);
/* The fact stores, where they stand in the toolkit (outside.mjs), found under the repository rules.mjs reads. */
const TOOLKIT = path.resolve(HERE, '..', '..', '..');
const STORES = { figma: path.relative(TOOLKIT, FIGMA_FACTS), browser: path.relative(TOOLKIT, BROWSER_FACTS) };
/* A citation of a fact, as the stores' own "about" asks code to write it: figma-fact:<id> or browser-fact:<id>. */
const CITE = /\b(figma|browser)-fact:([A-Za-z0-9][\w.-]*)/g;
/* A picture taken or read through the platforms' own calls: Chrome's screenshot (CDP Page.captureScreenshot, cdp.mjs's
   screenshot), Figma's exportAsync, a PNG. A library that compares pictures is caught by what a decider imports
   (VALUE_MODULES), never by its name. */
const PICTURE = /captureScreenshot|\bscreenshot\b|\bexportAsync\b|image\/png/i;
const BUILTIN = new Set(builtinModules);
const builtin = (s) => s.startsWith('node:') || BUILTIN.has(s.split('/')[0]);
/* The toolkit's folders the tool may import from: its own and the shared modules; the paused old tool and the rest are outside. */
const ALLOWED = ['shared', 'round-trip'];
/* What the tests need resolved from tools/round-trip/ (REFERENCE.md, make), and nothing more, as a devDependency only. */
const TEST_DEPS = ['react', 'react-dom', 'typescript'];
/* The packages a file that decides may import: the tests' own devDependencies, which read values (React renders markup
   to a string, TypeScript compiles); node's built-ins and the toolkit's tools/shared/ and tools/round-trip/ aside, any
   other import, a picture library among them, is refused. */
const VALUE_MODULES = TEST_DEPS;
/* A package the tool reads as data, never runs: only a .json under it is named (require parses it, no code of it runs), and
   the file naming it checks the bytes by sha256 (test-css-pairs.mjs checks css.json against the sha256 the made files keep). */
const DATA_DEPS = ['@webref/css'];
const packageOf = (spec) => (spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0]);
/* A file checks a sha256 only where its code calls node:crypto's own createHash('sha256'): a comment or a string naming it, a
   function of another name, or a name of the same spelling bound anywhere else checks nothing. createHash counts when imported by
   name from node:crypto (every other use of the name a call), or read off a name node:crypto is imported as (every other use of that
   name followed by `.`), and one such call is given 'sha256'. Names are read where comments are stripped and literals blanked. */
const CRYPTO = `(['"])(?:node:)?crypto\\1`;
function checksSha256(t) {
  const said = stripped(t, { keep: true }), blank = stripped(t, { blank: true, keep: true });
  const at = (re) => [...said.matchAll(re)].filter((m) => blank.slice(m.index, m.index + 5) === said.slice(m.index, m.index + 5));
  const onlyAs = (name, skip, next) => [...blank.matchAll(new RegExp(`(?<![\\w$.])${name}(?![\\w$])`, 'g'))]
    .every((m) => (m.index >= skip[0] && m.index < skip[1]) || next.test(blank.slice(m.index + name.length)));
  const sha = (re) => [...blank.matchAll(re)].some((m) => /^\s*(['"])sha256\1\s*\)/.test(said.slice(m.index + m[0].length)));
  const named = [...at(new RegExp(`\\bimport\\s*\\{([^}]*)\\}\\s*from\\s*${CRYPTO.replace('\\1', '\\2')}`, 'g')), ...at(new RegExp(`\\b(?:const|let|var)\\s*\\{([^}]*)\\}\\s*=\\s*require\\s*\\(\\s*${CRYPTO.replace('\\1', '\\2')}\\s*\\)`, 'g'))]
    .filter((m) => /(?:^|,)\s*createHash\s*(?:,|$)/.test(m[1]));
  if (named.some((m) => onlyAs('createHash', [m.index, m.index + m[0].length], /^\s*\(/)) && sha(/(?<![\w$.])createHash\s*\(/g)) return true;
  const spaces = [...at(new RegExp(`\\bimport\\s+(?:\\*\\s*as\\s+)?([\\w$]+)\\s+from\\s*${CRYPTO.replace('\\1', '\\2')}`, 'g')), ...at(new RegExp(`\\b(?:const|let|var)\\s+([\\w$]+)\\s*=\\s*require\\s*\\(\\s*${CRYPTO.replace('\\1', '\\2')}\\s*\\)`, 'g'))];
  return spaces.some((m) => { const x = m[1].replace(/\$/g, '\\$'); return onlyAs(x, [m.index, m.index + m[0].length], /^\s*\./) && sha(new RegExp(`(?<![\\w$.])${x}\\s*\\.\\s*createHash\\s*\\(`, 'g')); });
}
/* The Figma bridge's client a judging test reaches Figma through (m1-button.mjs's Figma leg): values only, so allowed to a
   test that decides, never to the tool (node and tools only), and read for a picture like the deciders themselves. */
const BRIDGE = ['figma-audit', 'services.mjs'];
/* require and createRequire are read at every place they stand, never by the names a value passes through: each must be
   require('<literal>'), require.resolve('<literal>'), createRequire(u)('<literal>') or createRequire(u).resolve('<literal>') (a
   property of a module object, module.createRequire, the same), or createRequire's own import from node:module; the literal is the
   module judged. Any other use (a require bound to a name, handed on, assigned, destructured) names a module at run time. moduleNames still reads import, export and import(); its run-time entries for requires give way to this reading. */
const LIT = `\\s*(['"\`])([^'"\`]*)\\1\\s*\\)`;
const REQUIRE_FORMS = [new RegExp(`^require\\s*(?:\\.\\s*resolve\\s*)?\\(${LIT}`), new RegExp(`^createRequire\\s*\\([^()]*\\)\\s*(?:\\.\\s*resolve\\s*)?\\(${LIT}`)];
function requiresOf(t) {
  const said = stripped(t, { keep: true }), blank = stripped(t, { blank: true, keep: true }), out = [];
  const imports = [...blank.matchAll(/\b(?:import\s*\{[^}]*\}\s*from\s*(['"])[^'"]*\1|(?:const|let|var)\s*\{[^}]*\}\s*=\s*require\s*\(\s*(['"])[^'"]*\2\s*\))/g)]
    .filter((m) => /(['"])(?:node:)?module\1/.test(said.slice(m.index, m.index + m[0].length)) && /\{\s*createRequire\s*\}/.test(m[0]));
  for (const m of blank.matchAll(/(?<![\w$])(require|createRequire)(?![\w$])/g)) {
    if (imports.some((i) => m.index > i.index && m.index < i.index + i[0].length && !/^require/.test(blank.slice(m.index)))) continue;
    const shown = said.slice(m.index, m.index + 60).split('\n')[0];
    const form = REQUIRE_FORMS.map((re) => re.exec(said.slice(m.index))).find((f) => f && re_ok(blank, m.index, f));
    if (form && !form[2].includes('${')) out.push({ spec: form[2] });
    else out.push({ spec: null, at: shown });
  }
  return out;
}
/* A form read from the text with its literals is a form only where the blanked text has the same shape: a literal's contents
   cannot close the call. */
const re_ok = (blank, i, f) => { const end = i + f[0].length; return blank[end - 1] === ')' && /^[\s\S]*\(\s*(['"`])[^'"`]*\1\s*\)$/.test(blank.slice(i, end)); };
function namesOf(t) {
  return [...moduleNames(t).names.filter((n) => n.spec !== null || /^import\b/.test(n.at)), ...requiresOf(t)];
}
/* A browser asked: a module whose name says puppeteer, playwright, chrome or the DevTools protocol (the toolkit's cdp.mjs). */
const BROWSER = /puppeteer|playwright|chrome|(^|[/-])cdp([./-]|$)|devtools-protocol|selenium|webdriver/i;
/* The exceptions translate-not-measure.md §3 numbers: 1 arithmetic, 2 a mixed colour, 3 the ring layer and a slanted gradient. */
const EXCEPTIONS = [1, 2, 3];
/* A correction kept as a value: a value read from the contract worked with a number written in the code (contract.gap - 1). Only a
   value read through the name `contract` is seen (REFERENCE.md, What the tests leave out). */
const CORRECTION = /\bcontract(?:\.\w+|\[[^\]]+\])+\s*[-+*/]\s*\d|\d\s*[-+*/]\s*contract\b/;
const NAMED = /\bexception\s+([123])\b/i;

function check(root, n) {
  const dir = path.join(root, 'tools', 'round-trip');
  const { files, hidden } = toolFiles(dir);
  const text = Object.fromEntries(files.map((f) => [f, fs.readFileSync(path.join(dir, f), 'utf8')]));
  const code = files.filter((f) => CODE.test(f));
  const lines = [];
  const say = (rule, faults, holds) => { if (faults.length) faults.forEach((f) => lines.push({ bad: true, line: `${WORD[rule]}: ${f}` })); else lines.push({ bad: false, line: `${WORD[rule]}: ${holds}` }); };
  const none = 'not checked: no tool files yet';
  /* code the rules cannot see is red before any of them is read */
  for (const h of hidden) lines.push({ bad: true, line: `the tool's files: ${h}` });

  /* A file's imports resolved: { spec, file (relative to the tool, when inside it), abs }. */
  const resolved = (f) => namesOf(text[f]).map(({ spec, at }) => {
    if (spec === null) return { spec, at };
    if (!spec.startsWith('.') && !spec.startsWith('/')) return { spec };
    const abs = path.resolve(path.dirname(path.join(dir, f)), spec);
    const rel = path.relative(dir, abs).split(path.sep).join('/');
    return { spec, abs, file: rel.startsWith('..') ? null : rel };
  });
  /* An import by path to a file inside the tool that the walk does not read (the root's install, a dot folder, tests/, a file that
     is not there) would carry code past every rule: named red. A package's bare name stays enforced.md's row 21's to judge. */
  for (const f of code) for (const r of resolved(f)) if (r.file && text[r.file] === undefined) lines.push({ bad: true, line: `the tool's files: ${f} imports ${r.spec}, a file inside the tool the rules do not read` });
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
      const { code: bareText, note } = moduleNames(text[f]);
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

  /* Facts cited: a row of the table that rests on what Figma or the browser does names the fact it rests on, and every fact a
     row names stands in its store (the plan's rule that a table row resting on Figma or the browser cites a fact: "each row of the table that rests on one cites it"). A row rests on a
     side's behaviour when it declares an exception of translate-not-measure.md §3: its sides are not matched by meaning, so
     what joins them is what Figma or the browser does. A row that rests on one and says nothing of it is not seen
     (REFERENCE.md, What the tests leave out). */
  if (!due('3f', n)) say('3f', [], `not due before milestone ${DUE['3f']}`);
  else if (!files.length) say('3f', [], none);
  else if (text['table.json'] === undefined) say('3f', [], 'not checked: the tool has no table.json');
  else {
    let rows, faults = [];
    try { rows = JSON.parse(text['table.json']).rows; } catch (e) { faults.push(`table.json is not JSON: ${e.message}`); }
    const held = {};
    for (const [side, rel] of Object.entries(STORES)) {
      try { held[side] = new Set(JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8')).facts.map((f) => f.id)); }
      catch (e) { return { code: 2, lines: [...lines, { bad: true, line: `${WORD['3f']}: not checked: ${rel} could not be read (${e.code || e.name})` }] }; }
    }
    if (rows !== undefined && !Array.isArray(rows)) faults.push('table.json holds no list of rows');
    let resting = 0;
    for (const [i, r] of (Array.isArray(rows) ? rows : []).entries()) {
      const word = typeof r?.word === 'string' ? r.word : `row ${i}`;
      const cites = [...JSON.stringify(r ?? null).matchAll(CITE)].map((m) => ({ side: m[1], id: m[2] }));
      for (const c of cites) if (!held[c.side].has(c.id)) faults.push(`table.json: the row ${word} cites ${c.side}-fact:${c.id}, which ${STORES[c.side]} does not hold`);
      if (r && typeof r === 'object' && 'exception' in r) {
        resting++;
        if (!cites.length) faults.push(`table.json: the row ${word} declares exception ${JSON.stringify(r.exception)}, so rests on what Figma or the browser does, and cites no fact (figma-fact:<id> or browser-fact:<id>)`);
      }
    }
    say('3f', faults, `holds: ${resting} row(s) resting on what a side does each cite a fact that stands in its store`);
  }

  /* Values decide: no picture's result can turn a red green, since nothing that decides a verdict takes, reads or compares a
     picture: no file of the tool, nor exit.mjs nor a test that judges (tests/*.mjs save the tests of the tests, their
     fixtures and this file). Its limit: when milestone 3's comparer takes its pictures as a second witness, this check is
     the test's hand's to remake, so a picture may add a red and never take one away (REFERENCE.md, What the tests leave out). */
  {
    const testsDir = path.join(dir, 'tests');
    const judges = fs.existsSync(testsDir) ? fs.readdirSync(testsDir).filter((f) => /\.mjs$/.test(f) && !/^(test-|fixtures)/.test(f) && f !== 'rules.mjs').map((f) => `tests/${f}`) : [];
    const deciders = [...code.map((f) => [f, text[f]]), ...['exit.mjs', ...judges].filter((f) => fs.existsSync(path.join(dir, f))).map((f) => [f, fs.readFileSync(path.join(dir, f), 'utf8')])];
    if (!due(17, n)) say(17, [], `not due before milestone ${DUE[17]}`);
    else if (!files.length) say(17, [], none);
    else {
      const faults = [];
      for (const [f, t] of deciders) moduleNames(t).code.split('\n').forEach((l, i) => { const m = PICTURE.exec(l); if (m) faults.push(`${f}:${i + 1}: takes or compares a picture (${m[0]}), where only values decide`); });
      const inside = ALLOWED.map((d) => path.join(root, 'tools', d) + path.sep);
      /* The tool's own files are held to these by node and tools only; the judging tests and exit.mjs here. */
      const bridge = path.join(root, 'tools', ...BRIDGE);
      for (const [f, t] of deciders.filter(([f]) => !text[f])) for (const { spec } of moduleNames(t).names) {
        if (spec === null || builtin(spec)) continue;
        const abs = spec.startsWith('.') || spec.startsWith('/') ? path.resolve(path.dirname(path.join(dir, f)), spec) : null;
        if (abs === bridge) {
          const b = fs.existsSync(bridge) ? fs.readFileSync(bridge, 'utf8') : null, at = path.relative(root, bridge).split(path.sep).join('/');
          if (b === null) faults.push(`${f} imports ${spec}, which could not be read`);
          else moduleNames(b).code.split('\n').forEach((l, i) => { const m = PICTURE.exec(l); if (m) faults.push(`${at}:${i + 1}: takes or compares a picture (${m[0]}), where only values decide`); });
          continue;
        }
        if (abs ? !inside.some((d) => abs.startsWith(d)) : !VALUE_MODULES.includes(spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0])) faults.push(`${f} imports ${spec}, not a module that reads values (${VALUE_MODULES.join(', ')}, node's built-ins, tools/shared/ and tools/round-trip/)`);
      }
      say(17, faults, `holds: none of ${deciders.length} file(s) that decide takes or compares a picture`);
    }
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
    const data = (f, r) => !r.abs && r.spec && DATA_DEPS.includes(packageOf(r.spec)) && /\.json$/.test(r.spec) && checksSha256(text[f]);
    const faults = code.flatMap((f) => resolved(f).filter((r) => r.spec === null || (r.abs ? !inside.some((d) => r.abs.startsWith(d)) : !builtin(r.spec) && !data(f, r)))
      .map((r) => r.spec === null ? `${f} imports a module named at run time: ${r.at}` : `${f} imports ${r.spec}, outside node's built-ins, tools/shared/ and tools/round-trip/`));
    for (const f of files.filter((x) => path.basename(x) === 'package.json')) {
      let pkg = {};
      try { pkg = JSON.parse(text[f]); } catch { faults.push(`${f} is not JSON`); }
      for (const k of ['dependencies', 'peerDependencies', 'optionalDependencies']) for (const d of Object.keys(pkg[k] || {})) faults.push(`${f} depends on ${d} (${k})`);
      for (const d of Object.keys(pkg.devDependencies || {})) if (!TEST_DEPS.includes(d) && !DATA_DEPS.includes(d)) faults.push(`${f} depends on ${d}, not one the tests need (${TEST_DEPS.join(', ')})`);
    }
    say(21, faults, `holds: ${code.length} file(s) import only node, tools/shared/ and tools/round-trip/`);
  }
  return { code: lines.some((l) => l.bad) ? 1 : 0, lines };
}

if (process.argv[1] && pathToFileURL(fs.realpathSync(process.argv[1])).href === import.meta.url) {
  const at = process.argv.indexOf('--root'), mi = process.argv.indexOf('--milestone');
  const root = at > 0 ? path.resolve(process.argv[at + 1]) : path.resolve(HERE, '..', '..', '..');
  const n = mi > 0 ? process.argv[mi + 1] : undefined;
  if (n !== undefined && !ORDER.includes(n)) { console.log(`rules: could not run: no milestone ${n}`); process.exit(2); }
  let r;
  try { r = check(root, n); } catch (e) { r = { code: 2, lines: [{ bad: true, line: `crashed: ${e.stack || e}` }] }; }
  const unread = r.code === 0 && r.lines.length && r.lines.every((l) => /: not checked: no tool files yet$/.test(l.line));
  /* A rule with a line not checked is never counted as kept: the six are claimed whole only when each was checked. */
  const words = [...new Set(r.lines.filter((l) => /: not checked\b/.test(l.line)).map((l) => Object.values(WORD).find((w) => l.line.startsWith(`${w}:`))).filter(Boolean))];
  const unchecked = new Set(words.map((w) => /\((\d+)\)$/.exec(w)[1]));
  const kept = unchecked.size ? `rules: the tool keeps ${6 - unchecked.size} of 6, ${unchecked.size} not checked: ${words.map((w) => w.replace(/ \(\d+\)$/, '')).join(', ')}` : 'rules: the tool keeps its six rules';
  console.log(unread ? 'rules: not checked: no tool files yet' : r.code === 0 ? kept : r.code === 1 ? 'rules: the tool breaks a rule' : 'rules: could not run');
  for (const l of r.lines) console.log(`  ${l.line}`);
  process.exit(r.code);
}
