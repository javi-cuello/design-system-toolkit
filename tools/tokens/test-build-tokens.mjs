#!/usr/bin/env node
// build-tokens, run through the real Style Dictionary over a small DTCG folder.
// Style Dictionary is injected, so this borrows the copy a registered repo has
// installed, and skips (saying so) where none has.
// Run: node tools/tokens/test-build-tokens.mjs   (as bin/check does: under --test, its exit 77 reads as a failure)
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { buildTokens, shadowCss, modeSelector, breakpointName, breakpointOf } from './build-tokens.mjs';
import { rulesOf } from './sheet.cjs';
import { colorSchemeMissing } from '../css-lint/lint.mjs';

// A registered project repo with Style Dictionary installed lends it, read from the projects the toolkit knows
// (as test-check.mjs does): this read ~/Projects, a folder only one machine has, and skipped silently elsewhere.
// With no project registered (a fresh clone, CI) the cases skip and say so; with projects and no donor, it fails.
const repos = createRequire(import.meta.url)('../snapshot/projects.cjs').repos();
// the toolkit's own copy first (tools/tokens/package.json), so this runs with no project, as in CI
const donor = [fileURLToPath(new URL('./package.json', import.meta.url)), ...repos.map((r) => join(r.dir, 'package.json'))].find((p) => existsSync(join(p, '..', 'node_modules', 'style-dictionary')));
if (!donor && repos.length) {
  console.error('no registered project repo has style-dictionary installed: run `pnpm install` in one of them, or register a repo that has it.');
  process.exit(1);
}
const SD = donor && (await import(pathToFileURL(createRequire(donor).resolve('style-dictionary')).href)).default;
const skip = !SD && 'style-dictionary is not installed in tools/tokens (`pnpm install` there) and no project repo is registered to borrow one from';
// said where bin/check reads it, so the run shows as a skip, not a bare ok (node:test's own # SKIP is not read)
if (skip) console.log(`skip: ${skip}`);
// a run whose Style Dictionary cases all skipped exits 77, a skip to bin/check and a failure in CI, never a bare 0
if (skip) process.on('exit', (code) => { if (!code) process.exitCode = 77; });

/* Every folder the cases write into is made in this one, removed when they end. */
const TEMP = mkdtempSync(join(tmpdir(), 'build-tokens-'));
after(() => rmSync(TEMP, { recursive: true, force: true }));

const colour = (hex) => ({ $type: 'color', $value: hex });
const dim = (n) => ({ $type: 'dimension', $value: { value: n, unit: 'px' } });

/** A DTCG folder: { collection: { mode: tree } } → <dir>/<collection>/<mode>.json */
function folder(sets) {
  const dir = mkdtempSync(join(TEMP, 'dtcg-'));
  for (const [c, modes] of Object.entries(sets)) {
    mkdirSync(join(dir, c));
    for (const [m, tree] of Object.entries(modes)) writeFileSync(join(dir, c, `${m}.json`), JSON.stringify({ [c]: tree }));
  }
  return dir;
}
const build = (sets) => buildTokens(SD, { tokens: folder(sets), out: '', write: false }).then((f) => Object.fromEntries(f));

const LIBRARY = {
  primitive: { value: {
    palette: { blue: { 600: colour('#2233cc') }, grey: { 12: colour('#161616'), 1: colour('#f5f5f5') } },
    space: { 2: dim(8) },
    radius: { md: dim(8) },
    breakpoint: { sm: dim(640), md: dim(1024) },
  } },
  semantic: {
    light: { text: { strong: { $type: 'color', $value: '{primitive.palette.grey.12}' }, link: { $type: 'color', $value: '{primitive.palette.blue.600}' } } },
    dark: { text: { strong: { $type: 'color', $value: '{primitive.palette.grey.1}' }, link: { $type: 'color', $value: '{primitive.palette.blue.600}' } } },
  },
  type: {
    mobile: { body: { size: dim(16) } },
    desktop: { body: { size: dim(18) } },
  },
  'text-style': { value: {
    body: { $type: 'typography', $value: { fontFamily: 'Inter', fontWeight: 400, fontSize: '{type.body.size}', lineHeight: 1.5, letterSpacing: { value: 0, unit: 'px' } } },
    display: { $type: 'typography', $value: { fontFamily: 'Inter', fontWeight: 500, fontSize: '{type.body.size}', lineHeight: 1, letterSpacing: { value: -1.44, unit: 'px' } }, $extensions: { 'com.figma.variables': { letterSpacingEm: -0.02, paragraphSpacing: { value: 16, unit: 'px' }, listSpacing: { value: 0, unit: 'px' } } } },
  } },
};

test('an alias stays a reference, named by its path without the collection', { skip }, async () => {
  const css = (await build(LIBRARY))['_tokens.scss'];
  assert.match(css, /--text-link: var\(--palette-blue-600\);/);
  assert.doesNotMatch(css, /--text-link: #2233cc/);
  assert.doesNotMatch(css, /--semantic-|--primitive-/);
});

test('Light is the base, Dark is the attribute and the unchosen system preference', { skip }, async () => {
  const css = (await build(LIBRARY))['_tokens.scss'];
  assert.match(css, /:root \{[^}]*--text-strong: var\(--palette-grey-12\)/);
  assert.match(css, /@media screen \{\s*\[data-theme="dark"\] \{[^}]*--text-strong: var\(--palette-grey-1\)/);
  assert.match(css, /@media screen and \(prefers-color-scheme: dark\) \{\s*:root:not\(\[data-theme="light"\]\) \{[^}]*--text-strong: var\(--palette-grey-1\)/);
});

// A collection whose first mode by file name (Accent) is not its default (Light): the base is the default the
// resolver records from Figma, trusted only where the export marks it as recorded (dtcg.js, from defaultMode)
const BRAND = { brand: { accent: { stroke: colour('#0000ff') }, light: { stroke: colour('#e0e0e0') } } };
const THEMED = { palette: { dark: { ink: colour('#ffffff') }, light: { ink: colour('#000000') } } };
const VENDOR = 'com.figma.variables';
/** A resolver over one collection's folder: its modes in Figma's order, its default, and whether the export recorded it. */
const resolver = (dir, name, modes, def, recorded) => {
  const contexts = Object.fromEntries(modes.map((m) => [m, [{ $ref: `${name}/${m}.json` }]]));
  const modifier = { contexts, default: def, ...(recorded && { $extensions: { [VENDOR]: { defaultMode: def } } }) };
  writeFileSync(join(dir, 'tokens.resolver.json'), JSON.stringify({ version: '2025.10', modifiers: { [name]: modifier }, resolutionOrder: [{ $ref: `#/modifiers/${name}` }] }));
  return dir;
};
const warned = async (fn) => { const said = [], was = console.warn; console.warn = (...a) => said.push(a.join(' ')); try { return [await fn(), said]; } finally { console.warn = was; } };
const built = (dir) => warned(() => buildTokens(SD, { tokens: dir, out: '', write: false })).then(([f, said]) => [f.get('_tokens.scss'), said.filter((x) => /default mode/.test(x))]);

test("the base is the collection's default mode, as the export records it, not the first file", { skip }, async () => {
  const [css, said] = await built(resolver(folder(BRAND), 'brand', ['light', 'accent'], 'light', true));
  assert.match(css, /:root \{[^}]*--stroke: #e0e0e0/);
  assert.match(css, /\[data-brand="accent"\] \{[^}]*--stroke: #0000ff/);
  assert.deepEqual(said, []);
  // a recorded Dark default is a Dark base, even on a theme axis
  const [dark] = await built(resolver(folder(THEMED), 'palette', ['dark', 'light'], 'dark', true));
  assert.match(dark, /:root \{[^}]*--ink: #ffffff/);
});

test("an older export's default is only Figma's first mode: a theme axis keeps Light, and the build says so", { skip }, async () => {
  const [css, said] = await built(resolver(folder(THEMED), 'palette', ['dark', 'light'], 'dark', false));
  assert.match(css, /:root \{[^}]*--ink: #000000/);
  assert.ok(said.some((x) => /palette/.test(x)), said.join('\n'));
});

test("an older export's other axes take Figma's first mode, in the resolver's order, never the first by name", { skip }, async () => {
  const [css, said] = await built(resolver(folder(BRAND), 'brand', ['light', 'accent'], 'light', false));
  assert.match(css, /:root \{[^}]*--stroke: #e0e0e0/);
  assert.ok(said.some((x) => /brand/.test(x)), said.join('\n'));
});

test('with no resolver, the build says so, naming the collection and the base it took', { skip }, async () => {
  const [css, said] = await built(folder(THEMED));
  assert.match(css, /:root \{[^}]*--ink: #000000/);
  assert.ok(said.some((x) => /palette/.test(x) && /light/.test(x)), said.join('\n'));
});

// (toolkit-standard §D 15: what a name or an order gave is marked beside the files, never in one)
test('what no resolver and no context document states is marked as assisted, and nothing is where both state it', { skip }, async () => {
  const run = async (dir, modes) => (await warned(() => buildTokens(SD, { tokens: dir, out: '', write: false, modes })))[0].unstated;
  const bare = await run(folder(THEMED));
  assert.deepEqual(bare.gaps.map((g) => [g.at, g.kind]), [['palette', 'color-scheme']]);
  assert.deepEqual(bare, { gaps: bare.gaps, assisted: { 'colour-scheme-by-name': ['palette'], 'base-mode': ['palette'] } });
  const stated = resolver(folder(THEMED), 'palette', ['light', 'dark'], 'light', true);
  assert.deepEqual(await run(stated, { palette: { colorScheme: { light: 'light', dark: 'dark' } } }), { gaps: [], assisted: {} });
});

// (code-standard rule 16) each block's own color-scheme, by its selector: { selector: scheme | null }, the at-rule before it
const schemesIn = (css) => Object.fromEntries(rulesOf(css).filter((b) => b.decls.length).map((b) => [[...b.within, b.prelude].join(' '), (/(?:^|[;\s])color-scheme:\s*([^;]+);/.exec(b.own) || [])[1] || null]));
const SAID = { Semantic: { colorScheme: { light: 'White', dark: 'Gray 100' } } };
const TIERS = (...names) => ({ semantic: Object.fromEntries(names.map((n, i) => [n, { ink: colour(`#${String(i).repeat(6)}`) }])) });
const builtWith = (dir, modes) => warned(() => buildTokens(SD, { tokens: dir, out: '', write: false, modes })).then(([f]) => [schemesIn(f.get('_tokens.scss')), f.unstated.gaps.filter((g) => g.kind === 'color-scheme'), f.get('_tokens.scss')]);
test('each block of a stated colour scheme says its own color-scheme: the base, the preference and each attribute', { skip }, async () => {
  const [at, gaps, css] = await builtWith(resolver(folder(TIERS('gray-100', 'white')), 'semantic', ['white', 'gray-100'], 'white', true), SAID);
  assert.deepEqual(at, { ':root': 'light', '@media screen and (prefers-color-scheme: dark) :root:not([data-semantic="white"])': 'dark', '@media screen [data-semantic="gray-100"]': 'dark', '@media screen [data-semantic="white"]': 'light' });
  assert.deepEqual(gaps, []);
  assert.equal(colorSchemeMissing(css), false);
});
test('…and a library drawn dark first says dark on its base and light where light is asked', { skip }, async () => {
  const [at] = await builtWith(resolver(folder(TIERS('gray-100', 'white')), 'semantic', ['gray-100', 'white'], 'gray-100', true), SAID);
  assert.deepEqual(at, { ':root': 'dark', '@media screen and (prefers-color-scheme: light) :root:not([data-semantic="gray-100"])': 'light', '@media screen [data-semantic="gray-100"]': 'dark', '@media screen [data-semantic="white"]': 'light' });
});
test('a mode no one says is light or dark has no color-scheme, whatever its name, and is a gap naming it', { skip }, async () => {
  const none = (at) => Object.values(at).every((x) => x === null);
  const [named, a] = await builtWith(folder(TIERS('dark', 'light')), {});
  assert.ok(none(named), JSON.stringify(named)); assert.deepEqual(a.map((g) => g.at), ['semantic']); assert.match(a[0].why, /dark, light/);
  const [other, b] = await builtWith(folder(TIERS('gray-100', 'white')), {});
  assert.ok(none(other), JSON.stringify(other)); assert.match(b[0].why, /gray-100, white/);
  // of three, the one left out alone
  const [three, c] = await builtWith(folder(TIERS('gray-10', 'gray-100', 'white')), SAID);
  assert.equal(three['@media screen [data-semantic="gray-10"]'], null); assert.equal(three['@media screen [data-semantic="gray-100"]'], 'dark');
  assert.equal(c.length, 1); assert.match(c[0].why, /not stated for gray-10,/);
  // an axis the project says is no colour scheme, and one that moves no colour, owe none
  assert.deepEqual((await builtWith(folder(TIERS('gray-100', 'white')), { Semantic: {} }))[1], []);
  assert.deepEqual((await builtWith(folder({ type: LIBRARY.type, primitive: LIBRARY.primitive }), {}))[1], []);
});

/* (code-standard rule 53) the modes whose blocks reach a page, by its attribute's value (null: none) and the system's
   preference: a block of the preference is written to stand aside for every other mode the page can choose. */
const preferred = (css, chosen, system) => rulesOf(css).filter((b) => b.within.includes(`@media screen and (prefers-color-scheme: ${system})`))
  .filter((b) => ![...b.prelude.matchAll(/\[data-semantic="([^"]*)"\]/g)].some(([, m]) => m === chosen)).map((b) => (/--ink: (#\w+)/.exec(b.own) || [])[1]);
test('the system\'s preference stands aside for every other mode a page chooses, whichever is the base', { skip }, async () => {
  const names = ['gray-100', 'high', 'white'], ink = { 'gray-100': '#000000', high: '#111111', white: '#222222' }, asks = { light: 'white', dark: 'gray-100' };
  for (const base of names) {
    const css = (await builtWith(resolver(folder(TIERS(...names)), 'semantic', names, base, true), SAID))[2];
    for (const system of ['light', 'dark']) {
      for (const chosen of names) for (const got of preferred(css, chosen, system)) assert.equal(got, ink[chosen], `base ${base}, ${system} system, page set to ${chosen}`);
      for (const chosen of [null, 'system']) assert.deepEqual(preferred(css, chosen, system), asks[system] === base ? [] : [ink[asks[system]]], `base ${base}, ${system} system, nothing chosen`);
    }
  }
});
// (a wide page meets every narrower min-width too, and of equal weight the last written wins, https://www.w3.org/TR/css-cascade-5/#cascade-sort)
test('each width takes its own mode: the breakpoint blocks are written narrowest first, whatever the modes are named', { skip }, async () => {
  const widest = async (sizes, modes) => {
    const css = (await warned(() => buildTokens(SD, { tokens: folder({ primitive: { value: { breakpoint: { sm: dim(640), md: dim(1024), lg: dim(1280) } } }, type: Object.fromEntries(Object.entries(sizes).map(([m, n]) => [m, { size: dim(n) }])) }), out: '', write: false, modes })))[0].get('_tokens.scss');
    return rulesOf(css).filter((b) => b.within.some((x) => /min-width/.test(x))).map((b) => [b.within[0], b.decls[0].value]);
  };
  assert.deepEqual(await widest({ mobile: 16, tablet: 18, desktop: 20 }, {}), [['@media (min-width: 40rem)', '1.125rem'], ['@media (min-width: 64rem)', '1.25rem']]);
  assert.deepEqual(await widest({ a: 24, b: 20, c: 16 }, { Type: { breakpoints: { A: 'lg', B: 'md', C: null } } }), [['@media (min-width: 64rem)', '1.25rem'], ['@media (min-width: 80rem)', '1.5rem']]);
});
// (tools/tokens/sheet.cjs blocksOf hands a component's sheet no color-scheme, and owes none: a pointer state re-declares
// only a mode written outside any at-rule, and a mode that says its scheme is one the system's preference picks, on screen only)
test('a mode a pointer state can re-declare never says a color-scheme', { skip }, async () => {
  const says = async (dir, modes) => rulesOf((await builtWith(dir, modes))[2]).filter((b) => /^\[data-/.test(b.prelude)).map((b) => [/(?<![-\w])color-scheme:/.test(b.own), b.within.length > 0]);
  const themed = await says(folder(TIERS('gray-100', 'high', 'white')), SAID);
  assert.deepEqual(themed, [[true, true], [false, true], [true, true]]);
  assert.deepEqual(await says(folder(TIERS('gray-100', 'white')), { Semantic: {} }), [[false, false], [false, false]]);
});

test('lengths are rem except the ones that must not scale; colours are untouched', { skip }, async () => {
  const css = (await build(LIBRARY))['_tokens.scss'];
  assert.match(css, /--space-2: 0\.5rem;/);
  assert.match(css, /--radius-md: 8px;/);
  assert.match(css, /--palette-blue-600: #2233cc;/);
});

test('Mobile is the base and Desktop switches at the md breakpoint, which is Sass', { skip }, async () => {
  const out = await build(LIBRARY);
  assert.match(out['_tokens.scss'], /@media \(min-width: 64rem\) \{\s*:root \{\s*--body-size: 1\.125rem;/);
  assert.doesNotMatch(out['_tokens.scss'], /--breakpoint-/);
  assert.match(out['_breakpoints.scss'], /\$sm: 40rem;/);
  assert.match(out['_breakpoints.scss'], /@mixin from\(\$bp\)/);
});

// How an axis switches is the context document's (audit-settings tokens.modes); its modes' names only a guess, said
const SCHEMES = { ...LIBRARY, semantic: { white: LIBRARY.semantic.light, 'gray-100': LIBRARY.semantic.dark }, type: { compact: LIBRARY.type.mobile, wide: LIBRARY.type.desktop } };
const switched = (sets, modes) => warned(() => buildTokens(SD, { tokens: folder(sets), out: '', write: false, modes })).then(([f, said]) => [f.get('_tokens.scss'), said.filter((x) => /guessed by its modes/.test(x))]);
test("the context document's tokens.modes says which mode the dark preference and each breakpoint pick, whatever their names", { skip }, async () => {
  const [css, said] = await switched(SCHEMES, { Semantic: { colorScheme: { light: 'White', dark: 'Gray 100' } }, Type: { breakpoints: { Compact: null, Wide: 'md' } } });
  assert.match(css, /@media screen and \(prefers-color-scheme: dark\) \{\s*:root:not\(\[data-semantic="white"\]\) \{[^}]*--text-strong: var\(--palette-grey-1\)/);
  assert.match(css, /@media \(min-width: 64rem\) \{\s*:root \{\s*--body-size: 1\.125rem;/);
  assert.deepEqual(said, []);
  // unsaid, those names switch nothing: each mode is its attribute only, and nothing is guessed
  const [plain, none] = await switched(SCHEMES, {});
  assert.doesNotMatch(plain, /prefers-color-scheme|min-width/);
  assert.deepEqual(none, []);
  // a Light/Dark and a Mobile/Desktop axis are read by their names, and each is said as a guess
  const [guessed, both] = await switched(LIBRARY, {});
  assert.match(guessed, /prefers-color-scheme: dark/);
  assert.equal(both.length, 2, both.join('\n'));
  // a setting naming a mode the collection lacks is refused, naming it
  await assert.rejects(switched(SCHEMES, { Semantic: { colorScheme: { dark: 'Dark' } } }), /tokens\.modes: semantic has no mode Dark/);
});

test("where the breakpoints are is the context document's (tokens.breakpointGroup); found by name, they are a guess, said", { skip }, async () => {
  const { breakpoint, ...rest } = LIBRARY.primitive.value;
  const sets = { ...LIBRARY, primitive: { value: { ...rest, width: breakpoint } } };
  const [said, guessed] = await warned(() => buildTokens(SD, { tokens: folder(sets), out: '', write: false, breakpointGroup: { collection: 'Primitive', group: 'Width' } }));
  assert.match(said.get('_breakpoints.scss'), /\$md: 64rem;/);
  assert.match(said.get('_tokens.scss'), /@media \(min-width: 64rem\)/);
  assert.ok(!guessed.some((x) => /breakpointGroup/.test(x)), guessed.join('\n'));
  const [marked, named] = await warned(() => buildTokens(SD, { tokens: folder(LIBRARY), out: '', write: false }));
  assert.equal(said.unstated.assisted['breakpoint-tokens-by-name'], undefined);
  assert.ok(marked.unstated.assisted['breakpoint-tokens-by-name'].includes('primitive.breakpoint.md'), JSON.stringify(marked.unstated));
  assert.ok((marked.unstated.assisted['breakpoints-by-name'] || []).length, JSON.stringify(marked.unstated));
  assert.ok(named.some((x) => /primitive\.breakpoint\.md.*guessed to be breakpoints.*tokens\.breakpointGroup/.test(x)), named.join('\n'));
  assert.equal(breakpointOf(['primitive', 'width', 'md'], ['1024px'], { group: 'Width' }), 'md');
  assert.equal(breakpointOf(['primitive', 'breakpoint', 'md'], ['1024px'], { group: 'Width' }), null);
});

test('a text style is its fields, a bound field stays a reference, and the mixin applies it', { skip }, async () => {
  const out = await build(LIBRARY);
  const css = out['_tokens.scss'];
  assert.match(css, /--body-font-family: "Inter", system-ui, sans-serif;/);
  assert.match(css, /--body-font-size: var\(--body-size\);/);
  assert.match(css, /--body-letter-spacing: 0rem;|--body-letter-spacing: 0px;/);
  assert.doesNotMatch(css, /--body: /, 'no font shorthand');
  assert.match(out['_text-styles.scss'], /@mixin text-style\(\$name\)/);
  assert.match(out['_text-styles.scss'], /2 styles: body, display/);
  // tracking that is a share of a size bound by mode follows that size
  assert.match(css, /--display-letter-spacing: -0\.02em;/);
  // paragraph and list spacing come from the export's $extensions, as lengths, after the five
  assert.match(css, /--display-letter-spacing: -0\.02em;\s*--display-paragraph-spacing: 1rem;\s*--display-list-spacing: 0rem;/);
});

test('one path two collections hold at different values is two properties, each with its collection; one that still meets another fails the build', { skip }, async () => {
  const two = await build({ ...LIBRARY, spacing: { value: { space: { 2: dim(12) } } } });
  assert.match(two['_tokens.scss'], /--primitive-space-2: 0\.5rem;/);
  assert.match(two['_tokens.scss'], /--spacing-space-2: 0\.75rem;/);
  assert.match(two['_tokens.scss'], /--radius-md: 8px;/, 'a path one collection holds keeps its name');
  // the same values: one property, under its own name
  const one = await build({ ...LIBRARY, spacing: { value: { space: { 2: dim(8) } } } });
  assert.match(one['_tokens.scss'], /--space-2: 0\.5rem;/);
  assert.doesNotMatch(one['_tokens.scss'], /--(primitive|spacing)-space-2/);
  const clash = { ...LIBRARY, spacing: { value: { space: { 2: dim(12) } } }, other: { value: { spacing: { space: { 2: dim(16) } } } } };
  await assert.rejects(build(clash), /--spacing-space-2/);
});

test('two builds at once each name their tokens by their own shared names, none by the other\'s', { skip }, async () => {
  const [two, plain] = await Promise.all([build({ ...LIBRARY, spacing: { value: { space: { 2: dim(12) } } } }), build({ ...LIBRARY, spacing: { value: { gap: dim(12) } } })]);
  assert.match(two['_tokens.scss'], /--primitive-space-2: 0\.5rem;/);
  assert.match(plain['_tokens.scss'], /--space-2: 0\.5rem;/);
  assert.doesNotMatch(plain['_tokens.scss'], /--primitive-space-2/);
});

test('an alias to nothing fails the build rather than writing var() to nothing', { skip }, async () => {
  const broken = { ...LIBRARY, semantic: { light: { text: { strong: { $type: 'color', $value: '{primitive.palette.grey.99}' } } }, dark: { text: { strong: { $type: 'color', $value: '{primitive.palette.grey.1}' } } } } };
  await assert.rejects(build(broken));
});

test('every mode, the base too, is an attribute an element can set, after the page-wide switches', { skip }, async () => {
  const css = (await build(LIBRARY))['_tokens.scss'];
  assert.match(css, /\[data-type="mobile"\] \{[^}]*--body-size: 1rem/);
  assert.match(css, /\[data-type="desktop"\] \{[^}]*--body-size: 1\.125rem/);
  assert.match(css, /@media screen \{\s*\[data-theme="light"\] \{[^}]*--text-strong: var\(--palette-grey-12\)/);
  assert.ok(css.lastIndexOf('@media (min-width') < css.indexOf('[data-type="mobile"]'), 'a scoped mode comes after the breakpoint it overrides');
});

test('a mode set on an element re-declares the single-mode tokens aliasing it, so they resolve there', { skip }, async () => {
  const css = (await build(LIBRARY))['_tokens.scss'];
  const mobile = css.slice(css.indexOf('[data-type="mobile"]')).split('}')[0];
  assert.match(mobile, /--body-font-size: var\(--body-size\)/);
  assert.doesNotMatch(mobile, /--text-strong|--palette-/);
});

test('a chain of aliases through single-mode tokens, and a shadow\'s reference, are re-declared with the mode', { skip }, async () => {
  const lib = { ...LIBRARY, alias: { value: { lead: { $type: 'dimension', $value: '{text-style.body.font-size}' }, big: { $type: 'dimension', $value: '{type.body.size}' } } },
    'effect-style': { value: { lift: { $type: 'shadow', $value: { color: '#000000', offsetX: '{type.body.size}', offsetY: { value: 0, unit: 'px' }, blur: { value: 0, unit: 'px' }, spread: { value: 0, unit: 'px' } } } } } };
  const css = (await build(lib))['_tokens.scss'];
  const mobile = css.slice(css.indexOf('[data-type="mobile"]')).split('}')[0];
  assert.match(mobile, /--big: var\(--body-size\)/);
  assert.match(mobile, /--lead: var\(--body-font-size\)/);
  assert.match(mobile, /--lift:/);
});

test('the base theme\'s attribute comes after the system preference, so a part set to Light stays light on a dark system', { skip }, async () => {
  const css = (await build(LIBRARY))['_tokens.scss'];
  assert.ok(css.indexOf('prefers-color-scheme: dark') < css.indexOf('[data-theme="light"]'));
});

test('modeSelector names a mode as the build writes it, from the names Figma gives', () => {
  const dir = folder({ '5-responsive-type': { mobile: {}, desktop: {} }, '3-semantic': { light: {}, dark: {} }, '1-global': { value: {} } });
  assert.equal(modeSelector(dir, '5. Responsive type', 'Mobile'), '[data-5-responsive-type="mobile"]');
  assert.equal(modeSelector(dir, '3. Semantic', 'Dark'), '[data-theme="dark"]');
  assert.equal(modeSelector(dir, '1. Global', 'Value'), null);
});

test('a responsive mode with no breakpoint to switch at fails the build', { skip }, async () => {
  const { breakpoint, ...rest } = LIBRARY.primitive.value;
  await assert.rejects(build({ ...LIBRARY, primitive: { value: rest } }), /needs Breakpoint\/md/);
});

test('a diagonal gradient is a corner keyword, and a bound stop stays a reference', { skip }, async () => {
  const withGradient = { ...LIBRARY, 'color-style': { value: { hero: { $type: 'gradient', $extensions: { 'com.figma': { angle: 135 } }, $value: [{ color: '{primitive.palette.blue.600}', position: 0 }, { color: '#ffffff', position: 1 }] } } } };
  const css = (await build(withGradient))['_tokens.scss'];
  assert.match(css, /--hero: linear-gradient\(to bottom right, var\(--palette-blue-600\) 0%, #ffffff 100%\);/);
});

test('a mode holding nothing CSS can carry writes no block and does not stop the build', { skip }, async () => {
  const withEmpty = { ...LIBRARY, sidebar: { 'no-collapsed': {}, 'yes-collapsed': {} } };
  const css = (await build(withEmpty))['_tokens.scss'];
  assert.doesNotMatch(css, /data-sidebar/);
  assert.match(css, /--text-link:/);
});

test('a collection named for breakpoints is Sass too, never custom properties', { skip }, async () => {
  const out = await build({ ...LIBRARY, '05-breakpoints': { value: { tablet: dim(1024) } }, '6-breakpoints': { value: { breakpoint: { xl: dim(1280) } } } });
  assert.match(out['_breakpoints.scss'], /\$tablet: 64rem;/);
  assert.match(out['_breakpoints.scss'], /\$xl: 80rem;/, 'a Breakpoint/ group inside a Breakpoints collection is named by the group');
  assert.doesNotMatch(out['_tokens.scss'], /--tablet:/);
});

test('a collection named for breakpoints that holds other tokens writes them as properties, never NaN', { skip }, async () => {
  // a library's "Breakpoint" collection whose modes are viewports and whose tokens are a padding and a font size per
  // viewport; and a breakpoints collection of one mode whose token aliases another: neither is a width a query reads
  const out = await build({
    ...LIBRARY,
    breakpoint: {
      'xs-480': { space: { padding: { small: { $type: 'dimension', $value: '{primitive.space.2}' } } }, font: { size: dim(14) } },
      'm-1024': { space: { padding: { small: { $type: 'dimension', $value: '{primitive.space.2}' } } }, font: { size: dim(16) } },
    },
    breakpoints: { value: { wide: { $type: 'dimension', $value: '{primitive.space.2}' }, lg: dim(1280) } },
    // a breakpoints collection with modes, one token in one mode only: still values per viewport
    'grid-breakpoints': { compact: { gutter: dim(8) }, spacious: {} },
  });
  assert.doesNotMatch(out['_breakpoints.scss'], /\$gutter/);
  assert.doesNotMatch(out['_breakpoints.scss'], /NaN/);
  assert.doesNotMatch(out['_breakpoints.scss'], /\$space-|\$font-|\$wide/);
  assert.match(out['_breakpoints.scss'], /\$lg: 80rem;/, 'a literal width in a breakpoints collection is still a breakpoint');
  assert.match(out['_tokens.scss'], /--space-padding-small: var\(--space-2\);/);
  assert.match(out['_tokens.scss'], /\[data-breakpoint="m-1024"\] \{[^}]*--font-size: 1rem;/);
  assert.match(out['_tokens.scss'], /--wide: var\(--space-2\);/);
});

test('breakpointOf: one literal length in every mode, by name', () => {
  assert.equal(breakpointOf(['primitive', 'breakpoint', 'md'], [{ value: 1024, unit: 'px' }]), 'md');
  assert.equal(breakpointOf(['primitive', 'breakpoint', 'md'], [{ value: 1024, unit: 'px' }, { value: 1024, unit: 'px' }]), 'md', 'the same width in every mode');
  assert.equal(breakpointOf(['primitive', 'breakpoint', 'md'], [{ value: 1024, unit: 'px' }, { value: 768, unit: 'px' }]), null, 'a width that changes by mode');
  assert.equal(breakpointOf(['breakpoints', 'md'], [{ value: 1024, unit: 'px' }, { value: 1024, unit: 'px' }]), null, 'a breakpoints collection with modes is a responsive axis');
  assert.equal(breakpointOf(['breakpoints', 'md'], ['{size.1024}']), null, 'an alias is not followed');
  assert.equal(breakpointOf(['breakpoints', 'md'], [1024]), 'md', "a bare number, as the snapshot's own values are");
  assert.equal(breakpointOf(['space', 'md'], [{ value: 16, unit: 'px' }]), null, 'not named for one');
});

test('shadowCss is the box-shadow the build writes, inset and layers included', () => {
  const colour = { colorSpace: 'srgb', components: [0, 0, 0], alpha: 0.1 };
  const layer = (x, y, blur, spread, inset) => ({ color: colour, offsetX: { value: x, unit: 'px' }, offsetY: { value: y, unit: 'px' }, blur: { value: blur, unit: 'px' }, spread: { value: spread, unit: 'px' }, ...(inset && { inset: true }) });
  assert.equal(shadowCss(layer(0, 2, 4, 0)), '0px 2px 4px 0px rgb(0 0 0 / 0.1)');
  assert.equal(shadowCss([layer(0, 0, 0, 1, true), layer(0, 4, 8, -2)]), 'inset 0px 0px 0px 1px rgb(0 0 0 / 0.1), 0px 4px 8px -2px rgb(0 0 0 / 0.1)');
});

test('a shadow with bound members keeps its literal members in px', { skip }, async () => {
  const lib = {
    effect: { value: { position: { 2: dim(2) }, spread: { 1: dim(1) } } },
    'effect-style': { value: { card: { raised: { $type: 'shadow', $value: {
      color: { colorSpace: 'srgb', components: [0, 0, 0], alpha: 0.1 },
      offsetX: { value: 0, unit: 'px' }, offsetY: '{effect.position.2}', blur: { value: 4, unit: 'px' }, spread: '{effect.spread.1}',
    } } } } },
  };
  const css = (await build(lib))['_tokens.scss'];
  const line = css.split('\n').filter((l) => /card-raised|spread-1/.test(l)).join('\n');
  assert.match(css, /--spread-1: 1px;/, 'a spread is shadow geometry, px like blur and offset');
  assert.doesNotMatch(css, /--card-raised:[^;]*0\.0625/, line);
  assert.match(css, /--card-raised: [^;]*(var\(--spread-1\)|1px) rgb\(0 0 0 \/ 0\.1\);/, line);
});

test('a shadow names each bound member in its own slot, even where values coincide', { skip }, async () => {
  const lib = {
    effect: { value: { position: { 0: dim(0) }, blur: { 0: dim(0) }, spread: { 0: dim(0) } } },
    shade: { value: { soft: { $type: 'color', $value: { colorSpace: 'srgb', components: [0, 0, 0], alpha: 0.1 } } } },
    'effect-style': { value: { card: { flat: { $type: 'shadow', $value: [
      { color: '{shade.soft}', offsetX: { value: 0, unit: 'px' }, offsetY: '{effect.position.0}', blur: '{effect.blur.0}', spread: '{effect.spread.0}' },
      { color: { colorSpace: 'srgb', components: [0, 0, 0], alpha: 0.1 }, offsetX: '{effect.spread.0}', offsetY: { value: 0, unit: 'px' }, blur: { value: 0, unit: 'px' }, spread: { value: 0, unit: 'px' }, inset: true },
    ] } } } },
  };
  const css = (await build(lib))['_tokens.scss'];
  const line = css.split('\n').find((l) => /--card-flat:/.test(l)) || css;
  assert.equal(line.trim(), '--card-flat: 0px var(--position-0) var(--blur-0) var(--spread-0) var(--soft), inset var(--spread-0) 0px 0px 0px rgb(0 0 0 / 0.1);');
});

test("a group's own token ($root) is named as the group, re-declared under a theme, and a text style one is expanded", { skip }, async () => {
  const lib = {
    color: {
      light: { text: { warning: { $root: colour('#aa0000'), inverse: colour('#ffffff') } } },
      dark: { text: { warning: { $root: colour('#ff8888'), inverse: colour('#000000') } } },
    },
    semantic: { value: { icon: { warning: { $type: 'color', $value: '{color.text.warning.$root}' } },
      badge: { warning: { $root: { $type: 'color', $value: '{color.text.warning.$root}' }, inverse: { $type: 'color', $value: '{color.text.warning.inverse}' } } } } },
    'text-style': { value: { heading: {
      $root: { $type: 'typography', $value: { fontFamily: 'Inter', fontWeight: 600, fontSize: { value: 20, unit: 'px' }, lineHeight: 1.2, letterSpacing: { value: 0, unit: 'px' } } },
      large: { $type: 'typography', $value: { fontFamily: 'Inter', fontWeight: 600, fontSize: { value: 28, unit: 'px' }, lineHeight: 1.2, letterSpacing: { value: 0, unit: 'px' } } },
    } } },
  };
  const out = await build(lib), css = out['_tokens.scss'];
  assert.match(css, /--text-warning: #aa0000;/);
  assert.match(css, /--text-warning-inverse: #ffffff;/);
  assert.doesNotMatch(css, /-root\b/);
  assert.match(css, /\[data-theme="dark"\] \{[^}]*--icon-warning: var\(--text-warning\)/);
  // a root token that is itself the alias is re-declared too
  assert.match(css, /\[data-theme="dark"\] \{[^}]*--badge-warning: var\(--text-warning\)/);
  assert.doesNotMatch(css, /@root/);
  assert.match(out['_text-styles.scss'], /heading/);
  assert.match(css, /--heading-font-size: 1\.25rem;/);
});

test("a breakpoint group's own token is named as the group", () => {
  assert.equal(breakpointName(['bp', 'breakpoint', '$root']), '', 'names nothing, so the build writes no Sass name for it');
  assert.equal(breakpointName(['breakpoints', 'md', '$root']), 'md');
  assert.equal(breakpointName(['breakpoints', 'md', 'wide']), 'md-wide');
});

// A Figma snapshot, not a hand-written DTCG folder, driven through the export (from-snapshot.mjs) and Style Dictionary
// to the stylesheet: a text style whose line height is bound to a px variable with a value per mode (53px on 48px
// Desktop, 34px on 28px Mobile) writes that mode's px over that mode's size, unitless (KB figma-handoff: Text styles
// to type tokens), switched by mode as the size is; the px variable is not written as a length nothing reads.
test("a line height bound to a variable per mode reaches the stylesheet as each mode's own ratio, switched like the size", { skip }, async () => {
  const { writeDtcg } = await import('./from-snapshot.mjs');
  const { snapshot } = await import('./fixture-snapshot.mjs');
  const t = snapshot();
  t.collections.Primitives = { modes: ['Value'], values: { Value: { 'Breakpoint/md': 1024 } }, alias: {} };
  const type = t.collections['Responsive type'];
  type.values.Desktop['Heading/lg/leading'] = 53;
  type.values.Mobile['Heading/lg/leading'] = 34;
  type.values.Mobile['Heading/lg/size'] = 28;
  t.textStyles[0].lineHeight = 53 / 48;
  t.textStyles[0].bound.lineHeight = { collection: 'Responsive type', name: 'Heading/lg/leading' };
  const dir = mkdtempSync(join(TEMP, 'dtcg-'));
  writeDtcg(t, dir);
  const css = (await buildTokens(SD, { tokens: dir, out: '', write: false })).get('_tokens.scss');
  const block = (sel) => css.slice(css.indexOf(sel)).split('}')[0];
  assert.match(block('[data-responsive-type="desktop"]'), /--heading-lg-leading: 1\.104167;/);
  assert.match(block('[data-responsive-type="mobile"]'), /--heading-lg-leading: 1\.214286;/);
  assert.match(css, /--heading-lg-line-height: var\(--heading-lg-leading\);/);
  assert.doesNotMatch(css, /--heading-lg-leading: [\d.]+rem/, 'the px line height is no length in code');
  assert.doesNotMatch(css, /--heading-lg-line-height: [\d.]+;/, 'no one ratio for every mode');
});

test('a time and an easing are custom properties a transition takes, by the name cssName gives, an alias a reference', { skip }, async () => {
  const { writeDtcg } = await import('./from-snapshot.mjs'), { cssName } = await import('./names.mjs');
  const dir = mkdtempSync(join(TEMP, 'dtcg-')), curve = { type: 'EASE_IN', easingFunctionCubicBezier: { x1: 0.42, y1: 0, x2: 1, y2: 1 } };
  writeDtcg({ collections: { Motion: { modes: ['Base'], values: { Base: { 'Time/fast': 0.2, 'Time/hover': 0.2, 'Ease/in': curve, 'Ease/enter': curve, 'Ease/spring': { type: 'GENTLE', easingFunctionSpring: { bounce: 0.25 } } } },
    alias: { Base: { 'Time/hover': 'Time/fast', 'Ease/enter': 'Ease/in' } }, types: { 'Time/fast': 'TIMING', 'Time/hover': 'TIMING', 'Ease/in': 'EASING', 'Ease/enter': 'EASING', 'Ease/spring': 'EASING' },
    codeSyntax: { 'Time/fast': { WEB: 'var(--quick)' } } } } }, dir);
  const css = (await buildTokens(SD, { tokens: dir, out: '', write: false })).get('_tokens.scss'), value = (n) => (css.match(new RegExp(`${cssName('Motion', n)}: ([^;]+);`)) || [])[1];
  // covers to-code: var-easing-timing
  assert.deepEqual(['Time/fast', 'Time/hover', 'Ease/in', 'Ease/enter', 'Ease/spring'].map(value), ['0.2s', 'var(--time-fast)', 'cubic-bezier(0.42, 0, 1, 1)', 'var(--ease-in)', undefined], css);
  // (code-standard rule 52: the path names the property; the code syntax is held to it, tools/tokens/check.mjs)
  // covers to-code: var-code-syntax
  assert.ok(!/--quick/.test(css) && cssName('Motion', 'Time/fast') === '--time-fast', css);
});
