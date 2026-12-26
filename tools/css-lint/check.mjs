#!/usr/bin/env node
/*
 * tools/css-lint/check.mjs — a project's stylesheets through the gates in
 * lint.mjs. Each project's check calls it; a project supplies facts alone, in
 * `styles` in its snapshot.config.json:
 *
 *   node tools/css-lint/check.mjs --repo <dir>
 *   node tools/css-lint/check.mjs --config <file>   (a file holding only `styles`,
 *        for a codebase with no snapshot, such as the docs site; paths are
 *        read from the file's folder unless --repo names another)
 *   --since <commit>   a class written as a hook (code-standard rule 6) is a finding only on what changed since that
 *        commit; the ones standing are counted and said
 *
 *   sources     folders holding the stylesheets, read as written
 *   skip        substrings of paths that are not hand-written sheets (generated, an entry list)
 *   compiled    one compiled stylesheet the selector gates read, or
 *   compile     { loadPaths } — each source compiled on its own with the repo's
 *               own `sass`, so a finding names the file that wrote it
 *   components  the folder of component sheets; pages: the folders of page sheets
 *   base        the sheet that states rules for every component (exempt from
 *               code-standard rule 5 and from the anchor rule, which it is where they live)
 *   naming      { kind: 'class' | 'element', prefix, part? } — see lint.mjs
 *   markup      folders and `markupExt` of the markup the hidden and label gates read
 *   tokens      folders of the generated token sheets the literal-is-token gate reads
 *
 * A gate whose inputs a project does not name is said as not run, never as clean. What the source cannot tell is a `warn`
 * line with its place, never a finding.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import * as L from './lint.mjs';
import { walkRepo } from '../shared/walk.mjs';
import { addedLines } from '../claude-hooks/loose-ends.mjs';

const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const req = createRequire(import.meta.url);
const { expand: home } = req('../snapshot/projects.cjs');
const CONFIG = arg('--config') ? path.resolve(home(arg('--config'))) : null;
const REPO = path.resolve(home(arg('--repo') || (CONFIG ? path.dirname(CONFIG) : '.')));
const configFile = CONFIG || path.join(REPO, 'snapshot.config.json');
const config = CONFIG ? JSON.parse(fs.readFileSync(configFile, 'utf8')) : req('../shared/repo-config.cjs').repoConfig(REPO, 'css-lint');
const S = config.styles;
if (!S) { console.log(`styles: no \`styles\` block in ${path.basename(configFile)} — nothing checked`); process.exit(1); }

// the repo's one walk (tools/shared/walk.mjs), over each folder the config names
const walk = (dir) => (fs.existsSync(dir) ? walkRepo(dir) : []);
const rel = (f) => path.relative(REPO, f);
const skipped = (f) => (S.skip || []).some((s) => rel(f).includes(s));
const sources = (S.sources || []).flatMap((d) => walk(path.join(REPO, d))).filter((f) => /\.(s[ac]ss|css)$/.test(f) && !skipped(f));
const read = (f) => fs.readFileSync(f, 'utf8');
const isBase = (f) => S.base && rel(f).endsWith(S.base);

let sassLib = null;
const compiledOf = new Map();
const compile = (f) => {
  if (!compiledOf.has(f)) {
    if (!sassLib) sassLib = createRequire(path.join(REPO, 'package.json'))('sass');
    compiledOf.set(f, sassLib.compile(f, { loadPaths: (S.compile.loadPaths || []).map((p) => path.join(REPO, p)) }).css);
  }
  return compiledOf.get(f);
};

const results = [];
// `warned`: { why, list }, said and never counted
const gate = (name, rule, found, note, warned) => results.push({ name, rule, found, note, warned });

/* The classes written as hooks (code-standard rule 6), each `file:line  names`: all of them, and with --since those of the
   change alone (its commits since the branch left that commit, and what is not committed yet). */
const strayIn = (files) => {
  const all = files.flatMap((f) => L.strayClasses(read(f), S.naming).map((l) => `${rel(f)}:${l}`));
  const since = arg('--since');
  if (!since) return { found: all };
  const git = (...a) => execFileSync('git', ['-C', REPO, '-c', 'core.quotePath=false', ...a], { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] });
  let added;
  try {
    const base = git('merge-base', since, 'HEAD').trim(), names = new Set(files.map(rel));
    // (-R swaps the two prefixes, and addedLines reads b/ alone)
    const linesOf = (...way) => { const m = new Map(); for (const { file, line } of addedLines(git('diff', ...way, '-U0', '--relative', '--no-renames', '--no-color', '--no-ext-diff', '--src-prefix=b/', '--dst-prefix=b/', base))) { const f = file.replace(/\t$/, ''); m.set(f, (m.get(f) || new Set()).add(line)); } return m; };
    const came = linesOf(), left = linesOf('-R');
    for (const f of git('ls-files', '-z', '--others', '--exclude-standard').split('\0').filter((x) => names.has(x))) came.set(f, new Set(read(path.join(REPO, f)).split('\n').map((_, i) => i + 1)));
    // (a file moved or deleted is read too: what left it pays for the same class come elsewhere)
    const changed = [...new Set([...came.keys(), ...left.keys()])].filter((f) => names.has(f) || (left.has(f) && f.endsWith(S.markupExt || '.tsx')));
    added = L.strayAdded(changed.map((f) => ({ was: left.has(f) ? git('show', `${base}:./${f}`) : '', now: names.has(f) ? read(path.join(REPO, f)) : '', removed: left.get(f) || new Set(), added: came.get(f) || new Set() })), S.naming).flatMap((l, i) => l.map((x) => `${changed[i]}:${x}`));
  } catch (e) { return { found: [`git could not read what changed since ${since}: ${String(e.stderr || e.message).trim().split('\n')[0]}`] }; }
  const standing = all.length - added.length;
  return { found: added, warned: standing ? { why: `${standing} line(s) written before ${since.slice(0, 10)}, standing`, list: [] } : undefined };
};

// code-standard rule 4: layers
if (S.compiled) gate('layers', 4, L.unlayered(read(path.join(REPO, S.compiled))).map((s) => `${S.compiled}: ${s}`));
else if (S.compile) gate('layers', 4, sources.flatMap((f) => L.unlayered(compile(f)).map((s) => `${rel(f)}: ${s}`)));
else gate('layers', 4, null, 'no `compiled` or `compile`');

// code-standard rule 5: a component styles its own parts; a page does not reach into one
if (S.naming && S.naming.part && S.compile) {
  const comp = sources.filter((f) => S.components && rel(f).startsWith(S.components) && !isBase(f));
  const pages = sources.filter((f) => (S.pages || []).some((p) => rel(f).startsWith(p)));
  gate('own parts', 5, [...new Set([
    ...comp.flatMap((f) => { const css = compile(f); return L.blockOf(css, S.naming) ? L.reaching(css, S.naming).map((r) => `${rel(f)}: ${r}`) : []; }),
    ...pages.flatMap((f) => L.reaching(compile(f), S.naming).map((r) => `${rel(f)}: ${r}`)),
  ])]);
} else if (S.naming && S.naming.kind === 'element' && S.compiled) {
  const css = read(path.join(REPO, S.compiled)), layer = S.componentsLayer || 'components';
  gate('own parts', 5, [...L.descendantCombinators(css, { layer }), ...L.reachesPast(css, { layer, prefix: S.naming.prefix })].map((s) => `${S.compiled}: ${s}`));
} else if (S.naming && S.compiled) gate('own parts', 5, null, 'class naming with a `compiled` sheet: code-standard rule 5 needs `compile` to read each component on its own');
else gate('own parts', 5, null, 'no `naming`');

// code-standard rule 4: !important; code-standard rule 40: outline none, or a width of 0 alone
gate('!important', 4, sources.flatMap((f) => L.important(read(f), { indented: f.endsWith('.sass') }).map((n) => `${rel(f)}:${n}`)));
gate('outline: none or outline-width: 0', 40, sources.flatMap((f) => L.outlineNone(read(f)).map((n) => `${rel(f)}:${n}`)));
// code-standard rule 70: corner-shape superellipse or squircle standing in for Figma's smoothing
gate('no corner-shape for smoothing', 70, sources.flatMap((f) => L.cornerShapeSmoothing(read(f)).map((n) => `${rel(f)}:${n}`)));

// code-standard rule 48: the anchor reset once
if (S.compile) gate('anchor reset', 48, sources.filter((f) => S.components && rel(f).startsWith(S.components) && !isBase(f)).flatMap((f) => L.anchorResets(compile(f)).map((s) => `${rel(f)}: ${s}`)));
else if (S.compiled) gate('anchor reset', 48, L.parse(read(path.join(REPO, S.compiled))).rules.filter((r) => r.layer === (S.componentsLayer || 'components') && r.decls.some((d) => d.prop === 'text-decoration' && d.value === 'none')).map((r) => `${S.compiled}: ${r.selector}`));
else gate('anchor reset', 48, null, 'no `compiled` or `compile`');

// code-standard rule 22: a literal carries its reason (brace syntax), and a token's value is the token
const braces = sources.filter((f) => /\.(scss|css)$/.test(f)), indented = sources.filter((f) => f.endsWith('.sass'));
gate('literal reason', 22, [...braces.flatMap((f) => L.unexplained(read(f)).map((l) => `${rel(f)}:${l}`)), ...indented.flatMap((f) => L.unexplainedIndented(read(f)).map((l) => `${rel(f)}:${l}`))]);
if (S.tokens) {
  const byValue = L.tokenLengths(S.tokens.flatMap((d) => walk(path.join(REPO, d))).filter((f) => /\.(s[ac]ss|css)$/.test(f)).map(read));
  // what the design binds, off the specs the snapshot stored, through the store's reader
  const store = req('../snapshot/store.cjs');
  const specs = store.readSpecs(store.paths(REPO, req('../snapshot/projects.cjs').locate(REPO).paths).components).map((x) => x.spec);
  const families = L.boundFamilies(specs);
  if (!specs.length) gate('literal is a token', 22, null, 'no component specs to read what the design binds');
  else gate('literal is a token', 22, sources.filter((f) => !S.tokens.some((d) => rel(f).startsWith(d))).flatMap((f) => L.literalTokens(read(f), byValue, families).map((l) => `${rel(f)}:${l}`)), `binds ${Object.keys(families).sort().join(', ')}`);
} else gate('literal is a token', 22, null, 'no `tokens`');

// code-standard rules 17 and 18, off the markup
if (S.markup) {
  const all = S.markup.flatMap((d) => walk(path.join(REPO, d))), files = all.filter((f) => f.endsWith(S.markupExt || '.tsx'));
  const parsed = (css, file) => Object.assign(L.parse(css), { file });
  // (a sheet `skip` leaves alone is loaded by the page all the same: its layers and its hides are read, and nothing in it is a finding)
  const left = S.compile ? (S.sources || []).flatMap((d) => walk(path.join(REPO, d))).filter((f) => /\.(s[ac]ss|css)$/.test(f) && skipped(f)) : [], asLeft = new Set(left.map(rel)), notRead = [];
  const aside = left.flatMap((f) => { try { return [parsed(compile(f), rel(f))]; } catch { notRead.push(rel(f)); return []; } });
  const sheets = S.compile ? [...sources.map((f) => parsed(compile(f), rel(f))), ...aside] : S.compiled ? [parsed(read(path.join(REPO, S.compiled)), S.compiled)] : null;
  // (a source an entry in `skip` takes in is shown there, in the entry's layers and order: the entry's own verdict on that rule is the one told)
  const carried = (d) => aside.some((s) => s.rules.some((r) => r.when === d.when && r.selector.split(',').some((x) => x.trim() === d.selector) && r.decls.some((x) => x.prop === 'display' && x.value === d.value)));
  // sheets the page may load and nothing here read: one skipped that does not compile, and one imported
  const unread = !sheets ? [] : [...notRead,
    ...sheets.filter((s) => s.top.includes('@import')).map((s) => `an @import in ${s.file}`)];
  const missed = unread.length ? `; not read: ${unread.slice(0, 3).join(', ')}${unread.length > 3 ? ` and ${unread.length - 3} more` : ''}` : '';
  const at = (d) => `${d.sheet.file}: ${d.selector}${d.when ? ` in ${d.when}` : ''}`;
  const untold = (list) => (list.length ? { why: `not told from the source${missed}`, list: [...new Set(list)] } : undefined);
  const hiddenOnes = S.naming ? [...new Set(files.flatMap((f) => L.hiddenByScript(read(f), S.naming)))] : [];
  // nothing found hidden is the reader's silence, not a pass (code-standard 30)
  if (!sheets || !S.naming) gate('hidden beats the sheet', 17, null, S.naming ? 'no `compiled` or `compile`' : 'no `naming`');
  else if (!hiddenOnes.length) gate('hidden beats the sheet', 17, null, `no element the markup hides was found in ${files.length} file(s)`);
  else {
    const shown = L.unhidden(hiddenOnes, sheets, { unread: unread.length > 0 }), told = (d) => d.told && (!carried(d) || shown.some((x) => x.told && asLeft.has(x.sheet.file) && x.name === d.name && x.selector === d.selector));
    const kept = shown.filter((d) => !asLeft.has(d.sheet.file)).map((d) => ({ ...d, told: told(d) })), say = (d) => `${at(d)} gives ${d.name} a display that ${d.told ? 'beats' : 'may beat'} its [hidden]`;
    gate('hidden beats the sheet', 17, [...new Set(kept.filter((d) => d.told).map(say))], `${hiddenOnes.length} hidden by the markup`, untold(kept.filter((d) => !d.told).map(say)));
  }
  const scripted = [...new Set([...files, ...all.filter((f) => /\.[cm]?[jt]sx?$/.test(f))])].flatMap((f) => L.scriptHides(read(f)).map((n) => `${rel(f)}:${n}`));
  if (sheets && scripted.length) {
    const global = L.hiddenGlobally(sheets);
    gate("a script's hide beats the sheet", 17, global ? [] : null, global ? `${scripted.length} set by a script, one global rule` : `no global [hidden] rule, and the source does not say what these hide: ${scripted.join(', ')}`,
      global ? untold(L.pastGlobal(sheets, { unread: unread.length > 0 }).filter((d) => !asLeft.has(d.sheet.file)).map((d) => `${at(d)} sets a display the global [hidden] rule may not beat`)) : undefined);
  }
  // code-standard rule 6: with no prefix the generated classes cannot be told from written ones
  const told = S.naming && (S.naming.kind === 'element' || S.naming.prefix);
  const stray = told ? strayIn(files) : { found: null };
  gate('hooks are attributes, never classes', 6, stray.found, told ? undefined : 'no `naming`, or class naming with no `prefix`', stray.warned);
  gate('icon controls are named', 18, files.flatMap((f) => L.emptyLabels(read(f)).map((n) => `${rel(f)}:${n}`)));
} else { gate('hidden beats the sheet', 17, null, 'no `markup`'); gate('hooks are attributes, never classes', 6, null, 'no `markup`'); gate('icon controls are named', 18, null, 'no `markup`'); }

// code-standard rules 10 and 21, off the markup and the scripts beside it
if (S.markup) {
  const files = S.markup.flatMap((d) => walk(path.join(REPO, d))).filter((f) => f.endsWith(S.markupExt || '.tsx') || /\.(m?js|ts)$/.test(f));
  gate('no presentational attribute as a variant', 10, files.filter((f) => !/\.(m?js|ts)$/.test(f)).flatMap((f) => L.presentationalAttrs(read(f)).map((l) => `${rel(f)}:${l}`)));
  gate('modified clicks go to the browser', 21, files.filter((f) => L.modifiedClicks(read(f))).map(rel));
} else { gate('no presentational attribute as a variant', 10, null, 'no `markup`'); gate('modified clicks go to the browser', 21, null, 'no `markup`'); }

// code-standard rules 9, 36 and 47, off the markup (and code-standard rule 9 off the compiled sheet too)
if (S.markup) {
  const files = S.markup.flatMap((d) => walk(path.join(REPO, d))).filter((f) => f.endsWith(S.markupExt || '.tsx'));
  const css = S.compiled ? read(path.join(REPO, S.compiled)) : S.compile ? sources.map(compile).join('\n') : '';
  gate('a state is a pseudo-class, disabled the control\'s own', 9, [...L.stateAsAttribute(css), ...files.flatMap((f) => L.variantCollisions(read(f)).map((l) => `${rel(f)}:${l}`))]);
  gate('one enhancement, one implementation', 36, L.inlineScriptForks(files.map((f) => [rel(f), read(f)])));
  const jsx = files.filter((f) => /\.[jt]sx$/.test(f));
  if (jsx.length) gate('a client boundary pays for its own behaviour', 47, jsx.filter((f) => L.needlessClient(read(f))).map(rel));
  else gate('a client boundary pays for its own behaviour', 47, null, 'no .jsx/.tsx markup: no client boundary to pay for');
} else { gate('a state is a pseudo-class, disabled the control\'s own', 9, null, 'no `markup`'); gate('one enhancement, one implementation', 36, null, 'no `markup`'); gate('a client boundary pays for its own behaviour', 47, null, 'no `markup`'); }

// code-standard rules 71 to 79: what a component's own source shows, web components and React each on their files
{
  const markup = (S.markup || []).flatMap((d) => walk(path.join(REPO, d))).filter((f) => !skipped(f)), scripts = markup.filter((f) => /\.[cm]?[jt]sx?$/.test(f));
  // (the syntax tree is read by the docs site's parser; without its packages nothing here ran)
  let C = null;
  try { C = await import('./components.mjs'); } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; }
  const files = [], unread = [], names = new Set();
  if (C) for (const f of scripts) {
    try { const script = C.readScript(read(f), f); files.push([f, script]); script.defines.forEach((n) => names.add(n)); } catch (e) { if (!(e instanceof SyntaxError)) throw e; unread.push(rel(f)); }
  }
  const judged = files.map(([f, script]) => ({ f, ...script.judge(names) })), elements = judged.filter((j) => j.elements), jsx = judged.filter((j) => j.jsx);
  const out = !S.markup ? 'no `markup`' : !C ? "the docs site's packages are not installed (cd tools/docs-site && pnpm install --frozen-lockfile)" : null;
  const missed = unread.length ? `not read, their syntax does not parse: ${unread.join(', ')}` : '';
  const some = (name, rule, on, why, { more = [], note = '' } = {}) => (out || !on.length ? gate(name, rule, null, [out || why, missed].filter(Boolean).join('; '))
    : gate(name, rule, [...on.flatMap((j) => j.faults[rule].map((n) => `${rel(j.f)}:${n}`)), ...more], [note, missed].filter(Boolean).join('; ')));
  const noElement = 'no custom element in the `markup` scripts', noJsx = 'no JSX in the `markup` scripts', noScript = 'no script in the `markup`';
  some('an element is defined once', 71, elements, noElement);
  some('a constructor leaves the element alone', 72, elements, noElement);
  some('a boolean attribute is there or not', 73, elements, noElement);
  some('a listener on the page is taken back', 74, judged, noScript);
  some("an element's event says how far it goes", 75, elements, noElement);
  // the manifests from each component's folder up to the repo's: in a workspace the plugin and the script may sit apart
  const above = (dir) => (dir === REPO || !dir.startsWith(REPO) ? [REPO] : [dir, ...above(path.dirname(dir))]);
  const manifests = [...new Set(jsx.flatMap((j) => above(path.dirname(j.f))))].map((d) => path.join(d, 'package.json')).filter((f) => fs.existsSync(f)).map((f) => JSON.parse(read(f)));
  some("React's own rules are run", 76, jsx, noJsx, { more: jsx.length && !C.runsHooksLint(manifests) ? ['package.json: no script runs ESLint with `eslint-plugin-react-hooks`'] : [] });
  some('a key comes from the data', 77, jsx, noJsx);
  some('a control can be changed', 78, jsx, noJsx);
  const pages = markup.filter((f) => /\.(?:astro|html?|vue|svelte|mdx)$/.test(f)).length;
  some('no markup made from a value', 79, judged, noScript, { note: pages ? `${pages} page file(s) not read (.astro, .html, .vue, .svelte, .mdx)` : '' });
}
// code-standard rule 80: the sheets that move ask whether the reader wants less motion
if (sources.length) gate('motion asks first', 80, L.motionUnasked(sources.map((f) => L.blankComments(read(f), { line: /\.s[ac]ss$/.test(f) })).join('\n')) ? ['a transition or an animation, and no sheet asks `prefers-reduced-motion`'] : []);
else gate('motion asks first', 80, null, 'no sheet in the `sources`');

// code-standard rule 42, over every sheet as written: a box sized to its text's design box
gate('no declaration made to agree with a check', 42, sources.flatMap((f) => L.textBoxHeights(read(f)).map((l) => `${rel(f)}:${l}`)));

// code-standard rule 11, over the compiled sheet: a page restating the container's width
{
  const css = S.compiled ? read(path.join(REPO, S.compiled)) : S.compile ? sources.map(compile).join('\n') : null;
  if (css) gate('a layout container is a component', 11, L.containerWidthRestated(css, { layer: S.componentsLayer || 'components' }));
  else gate('a layout container is a component', 11, null, 'no `compiled` or `compile`');
}

// code-standard rule 43, where a framework splits server from client: a function handed across
if (S.markup) {
  const tsx = S.markup.flatMap((d) => walk(path.join(REPO, d))).filter((f) => /\.[jt]sx$/.test(f));
  if (tsx.some((f) => /^\s*['"]use client['"]/.test(read(f)))) {
    let aliases = {};
    try { aliases = JSON.parse(read(path.join(REPO, 'tsconfig.json')).replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '')).compilerOptions.paths || {}; } catch { /* relative imports only */ }
    const resolve = (from, spec) => {
      let base = null;
      if (spec.startsWith('.')) base = path.resolve(path.dirname(from), spec);
      else for (const [k, [v]] of Object.entries(aliases)) { const pre = k.replace(/\*$/, ''); if (spec.startsWith(pre)) base = path.join(REPO, v.replace(/\*$/, ''), spec.slice(pre.length)); }
      if (!base) return null;
      return ['', '.tsx', '.ts', '.jsx', '.js', '/index.tsx', '/index.ts'].map((e) => base + e).find((f) => fs.existsSync(f) && fs.statSync(f).isFile()) || null;
    };
    gate('a function never crosses to the client', 43, tsx.flatMap((f) => L.functionProps(read(f), (spec) => { const r = resolve(f, spec); return Boolean(r && /^\s*['"]use client['"]/.test(read(r))); }).map((l) => `${rel(f)}:${l}`)));
  } else gate('a function never crosses to the client', 43, null, 'no client modules: no boundary to cross');
} else gate('a function never crosses to the client', 43, null, 'no `markup`');

// code-standard rule 16, over every sheet as written, the generated tokens included: the
// dark tier is usually there and the declaration usually is not
{
  const all = (S.sources || []).flatMap((d) => walk(path.join(REPO, d))).filter((f) => /\.(s[ac]ss|css)$/.test(f) && !/\/(vendor|gallery)\//.test(f)).map(read).join('\n');
  gate('native controls follow the theme', 16, L.colorSchemeMissing(all) ? ['a dark tier re-points the colours and nothing declares `color-scheme`'] : []);
}

// code-standard rule 39, over the compiled sheet: a page rule reaching a component's hook
{
  const css = S.compiled ? read(path.join(REPO, S.compiled)) : S.compile ? sources.map(compile).join('\n') : null;
  if (css) gate('a hook name reaches only its own', 39, L.hookCollisions(css, { layer: S.componentsLayer || 'components' }));
  else gate('a hook name reaches only its own', 39, null, 'no `compiled` or `compile`');
}

// code-standard rule 60, over each compiled sheet: a rule in a scope that reads a state on the document element
if (S.compiled || S.compile) gate('no document element inside a scope', 60, S.compiled ? L.rootInScope(read(path.join(REPO, S.compiled))).map((s) => `${S.compiled}: ${s}`) : sources.flatMap((f) => L.rootInScope(compile(f)).map((s) => `${rel(f)}: ${s}`)));
else gate('no document element inside a scope', 60, null, 'no `compiled` or `compile`');

let failed = 0;
for (const { name, rule, found, note, warned } of results) {
  if (found === null) { console.log(`note  ${name} (code-standard rule ${rule}) not run: ${note}`); continue; }
  const first = (list, n = 30, mark = '') => (process.env.STYLES_ALL ? list : list.slice(0, n)).map((f) => `${mark.padEnd(8)}${f}`), head = `${name} (code-standard rule ${rule})`;
  if (found.length || !warned) console.log([`${found.length ? 'RED  ' : 'ok   '} ${head}${found.length ? ` — ${found.length}` : ''}${note ? ` (${note})` : ''}`, ...first(found)].join('\n'));
  // (its places open with the word too, so a passing push that shows its warnings alone shows where; STYLES_ALL=1 for all)
  if (warned) console.log([`warn  ${head}${warned.list.length ? ` — ${warned.list.length}` : ''} ${warned.why}`, ...first(warned.list, 5, 'warn')].join('\n'));
  failed += found.length;
}
console.log(`styles: ${sources.length} sheets, ${results.filter((r) => r.found).length} gates run, ${failed ? `${failed} finding(s)` : 'green'}`);
process.exit(failed ? 1 : 0);
