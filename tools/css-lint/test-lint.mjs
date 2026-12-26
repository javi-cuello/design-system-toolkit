#!/usr/bin/env node
// tools/css-lint/lint.mjs: each gate fed a violation, watched to fire, and fed
// the shape it must allow (code-standard rule 41). Run by bin/check.
import assert from 'node:assert/strict';
import * as L from './lint.mjs';
import { readScript, runsHooksLint } from './components.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

let n = 0;
const ok = (name, cond) => { n++; assert.ok(cond, name); console.log('ok', name); };
const BEM = { kind: 'class', prefix: 'ds-', part: '__' }, EL = { kind: 'element', prefix: 'ds-' };

ok('code-standard rule 4: a bare rule or a bare @media outside a layer is named; layers, keyframes, faces and @charset pass',
  JSON.stringify(L.unlayered('@layer a { .x { a: b } } .y { c: d } @media (x) { .z { e: f } }')) === '[".y","@media"]'
  && L.unlayered('@charset "UTF-8"; @layer a { .x { a: b } } @keyframes spin { to { a: b } } @font-face { a: b }').length === 0);

ok('code-standard rule 5 (parts named by block): a root, a part and a nested rule of another block are named; own parts are not',
  JSON.stringify(L.reaching('@layer screens { .ds-page { a: b } .ds-page .ds-button { a: b } .ds-page__x .ds-menu__item { a: b } .ds-page:hover .ds-card { a: b } .ds-page__y { a: b } }', BEM))
  === JSON.stringify(['.ds-page .ds-button names ds-button', '.ds-page__x .ds-menu__item names ds-menu', '.ds-page:hover .ds-card names ds-card'])
  && L.reaching('@layer a { @keyframes k { to { a: b } } .ds-a__b { a: b } }', BEM).length === 0);

ok('code-standard rule 70: corner-shape superellipse or squircle is named, on the property or a corner\'s own; no corner-shape, a bevel, and a comment are not',
  JSON.stringify(L.cornerShapeSmoothing('a { border-radius: 12px; corner-shape: superellipse(1.7775) }\nb { corner-top-left-shape: squircle }\nc { border-radius: 12px }\nd { corner-shape: bevel }\n/* corner-shape: superellipse(2) */')) === '[1,2]'
  && L.cornerShapeSmoothing('a { border-radius: 12px }').length === 0);

ok('code-standard rule 5 (parts as attributes): a descendant combinator in the components layer is named; a child combinator, :is() and an attribute value are not',
  JSON.stringify(L.descendantCombinators('@layer components{ds-a>[data-x]{a:b}ds-a [data-label]{a:b}ds-b>:is(a, button){a:b}ds-c[x="a b"]>i{a:b}}@layer layout{main p{a:b}}'))
  === JSON.stringify(['ds-a [data-label]']));

ok('code-standard rule 4: !important is named outside a reduced-motion block, and not in a comment',
  JSON.stringify(L.important('.a { b: c !important }\n@media (prefers-reduced-motion: reduce) {\n  * { d: e !important }\n}\n/* never !important */')) === '[1]');

ok('code-standard rule 4: what excuses !important is a query that holds only for less motion, however it is written: a no-preference block, a negated one, one a list lets in without it and a class of that name do not',
  JSON.stringify(L.important(['@media (prefers-reduced-motion: no-preference) {', '  a { b: c !important }', '}', '@media not (prefers-reduced-motion: reduce) {', '  a { b: c !important }', '}',
    '@media (prefers-reduced-motion: reduce), (min-width: 1px) {', '  a { b: c !important }', '}', '.prefers-reduced-motion {', '  b: c !important', '}'].join('\n'))) === '[2,5,8,11]'
  && JSON.stringify(L.important(['@media (prefers-reduced-motion) { a { b: c !important } }', '@media not (prefers-reduced-motion: no-preference) {', '  @supports (d: e) { a { b: #{$c} !important } }', '}',
    '@media screen and', '  (prefers-reduced-motion: reduce) and (min-width: #{$w}) {', '  a { b: c !important }', '}', 'a { b: c ! important }'].join('\n'))) === '[9]'
  && JSON.stringify(L.important('@media (prefers-reduced-motion: no-preference)\n  a\n    b: c !important\n@media (prefers-reduced-motion: reduce)\n  @layer x\n    a\n      b: c !important', { indented: true })) === '[3]');

ok('code-standard rule 40: outline: none is named; outline: 0 is not', JSON.stringify(L.outlineNone('a { outline: none }\nb { outline: 0 }')) === '[1]');
ok('code-standard rule 40: `outline-width: 0` alone is named too (it leaves style auto, which the browser paints at any width); a width that is not zero is not',
  JSON.stringify(L.outlineNone('a { outline-width: 0 }\nb { outline-width: 0px; }\nc\n  outline-width: 0\nd { outline-width: 0.5px }\ne { outline-width: 2px }\nf { --ring-outline-width: 0; --focus-outline: none }')) === '[1,2,4]');

// the project's own run, over its compiled sheet: the gate is red with the selector, and passes once it is anchored
{
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'css-lint-scope-')), config = path.join(repo, 'styles.config.json');
  fs.writeFileSync(config, JSON.stringify({ styles: { compiled: 'a.css' } }));
  const scoped = (selector) => { fs.writeFileSync(path.join(repo, 'a.css'), `@layer c { @scope (body) { ${selector} { color: red } } }`); return spawnSync(process.execPath, [fileURLToPath(new URL('./check.mjs', import.meta.url)), '--config', config], { encoding: 'utf8' }).stdout; };
  const red = scoped(':root[data-v] .y'), kept = scoped(':root[data-v] :scope .y');
  ok('a project whose sheet reads a state on the document element inside @scope is red, with the selector; anchored by :scope it is not', /no document element inside a scope[\s\S]*a\.css: :root\[data-v\] \.y/.test(red) && /^ok +no document element inside a scope/m.test(kept));
  fs.rmSync(repo, { recursive: true, force: true });
}
ok('code-standard rule 60: a :root or html selector inside @scope is named, whatever the scope starts at; one outside it, one anchored by :scope or &, and one only inside a function or an attribute are not',
  JSON.stringify(L.rootInScope('@layer c { @scope (body) to (.dash) { :root[data-v] .y { a: b } .z, html[data-v] > body .z { a: b } @media (x) { html .q { a: b } } } } @scope (:root) { :root .r { a: b } }')) === JSON.stringify([':root[data-v] .y', 'html[data-v] > body .z', 'html .q', ':root .r'])
  && L.rootInScope(':root[data-v] .y { a: b } @scope (body) { html[data-v] :scope .y { a: b } :root & .y { a: b } .y:is(:root *) { a: b } .y:not(:root[data-z] .y) { a: b } .html, [data-x="html"], my-html { a: b } }').length === 0);

{ const said = (s) => L.rootInScope(`@scope (.c) { ${s} { a: b } }`).length;
  ok('code-standard rule 60: an :is() or :where() that stands for the document element is named; one that only starts at it, or may be something else, is not',
    [':is(:root)[data-v] .y', ':where(html) .y', ':is(:root, html) .y', ':where(:is(:root)) .y', ':is(body :root) .y', ':is(:root):has(.y) .y', ':is(:root[data-v="a,b"]) .y'].every((s) => said(s) === 1)
    && [':is(:root *)', ':is(:root .y)', ':not(:root) .y', ':is(.a, :root) .y', ':scope :is(:root)', ':is(.html) .y', '.y:is(:root > .y)'].every((s) => said(s) === 0)); }

ok('code-standard rule 48: a component that un-underlines is named', JSON.stringify(L.anchorResets('@layer c { .ds-a { color: inherit; text-decoration: none } .ds-a__b { a: b } }')) === '[".ds-a"]');

const brace = ['@layer c {', '  .a {', '    width: 3px; /* here */', '    /* above, and the run under it */', '    height: 4px;', '    margin: 5px;', '', '    padding: 5px;',
  '    /* after, which explains nothing above it */', '  }', '  /* the block */', '  .b {', '    width: 6px;', '  }', '  /* the pair */', '  .c { width: 7px; }', '  .d { width: 8px; }',
  '  .e {', '    /* a note about something else */', '    color: red;', '', '    width: 9px;', '  }', '}'].join('\n');
ok('code-standard rule 22 (brace syntax): a literal is excused on its line, under a note over its run, or under its block head, and nothing else',
  JSON.stringify(L.unexplained(brace)) === JSON.stringify(['8  padding: 5px;', '22  width: 9px;']));

ok('code-standard rule 22 (brace syntax): a value in a selector is the markup\'s, never a literal; the declaration beside it, a condition and one after an interpolation still are',
  JSON.stringify(L.unexplained('@layer c {\n  .a:not([data-size="96px"]) {\n    color: red;\n  }\n  .b:is([data-w="1px"],\n    :hover[data-w="2px"]) { width: 5px; }\n\n  .c-#{$n}:hover {\n    margin: 6px;\n  }\n\n  @media (min-width: 7px) {\n    .d { color: red; }\n  }\n}'))
  === JSON.stringify(['6  :hover[data-w="2px"]) { width: 5px; }', '9  margin: 6px;', '12  @media (min-width: 7px) {']), JSON.stringify(L.unexplained('@layer c {\n  .a:not([data-size="96px"]) {\n    color: red;\n  }\n}')));
const indented = ['// the block', 'ds-a', '  width: 6px', '', 'ds-b', '  height: 7px // here', '  // the run under it', '  margin: 8px', '  padding: 9px', '',
  '  padding-top: 10px', '', 'ds-c', '  inline-size: 11px', '  color: var(--x)', '  border: 0'].join('\n');
ok('code-standard rule 22 (indented Sass): the same reach, read by indentation',
  JSON.stringify(L.unexplainedIndented(indented)) === JSON.stringify(['11  padding-top: 10px', '14  inline-size: 11px']));

const byValue = L.tokenLengths([':root {\n  --spacing-16: 1rem;\n  --corner-radius-16: 16px;\n  --font-size-24: 24px;\n  --spacing-2: 2px;\n}']);
const families = { pad: new Set(['--spacing-']), radius: new Set(['--corner-radius-']) };
ok('code-standard rule 22 (a token\'s value): a length on a property the design binds, in that token\'s family, is named; a size it never binds, another family, a noted line and 2px are not',
  JSON.stringify(L.literalTokens('a\n  padding: 16px\n  border-radius: 16px\n  inline-size: 16px\n  margin: 24px\n  // the glyph\'s drawn size\n  padding-top: 16px\n  padding: 2px', byValue, families))
  === JSON.stringify(['2  padding: 16px is var(--spacing-16)', '3  border-radius: 16px is var(--corner-radius-16)']));

ok('what the design binds is read off the specs: a binding names its family',
  JSON.stringify(Object.fromEntries(Object.entries(L.boundFamilies([{ variants: [{ bindings: { pad: ['Spacing/16', 'Spacing/8'], radius: 'Corner radius/full' }, children: [{ bindings: { w: 'Viewport/Phone/width' } }] }] }])).map(([k, v]) => [k, [...v]])))
  === JSON.stringify({ pad: ['--spacing-'], radius: ['--corner-radius-'], w: ['--viewport-'] }));

{
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'css-lint-hidden-'));
  fs.writeFileSync(path.join(repo, 'a.tsx'), '<p className="ds-z" hidden>x</p>\n');
  fs.writeFileSync(path.join(repo, 'styles.config.json'), JSON.stringify({ styles: { compiled: 'a.css', markup: ['.'], naming: BEM } }));
  const said = (css) => { fs.writeFileSync(path.join(repo, 'a.css'), css); return spawnSync(process.execPath, [fileURLToPath(new URL('./check.mjs', import.meta.url)), '--config', path.join(repo, 'styles.config.json')], { encoding: 'utf8' }).stdout.split('\n').find((l) => l.includes('hidden beats the sheet')) || ''; };
  const RESET = '@layer reset { [hidden] { display: none } }', PART = '@layer components { .ds-z { display: grid } }', lost = said(`${RESET} ${PART}`), held = said(`${PART} ${RESET}`);
  // a source skipped, or a script's hide, is said with its place and turns nothing red
  const whole = (...a) => spawnSync(process.execPath, [fileURLToPath(new URL('./check.mjs', import.meta.url)), '--config', path.join(repo, 'styles.config.json'), ...a], { encoding: 'utf8' }).stdout;
  fs.writeFileSync(path.join(repo, 'a.css'), `${RESET} ${PART}`);
  fs.writeFileSync(path.join(repo, 'a.tsx'), 'note.hidden = true;\n');
  const scripts = whole();
  ok("code-standard rule 17: a script's hide a later layer may beat is a warning with its place, never red", /^warn +a script's hide beats the sheet[^\n]*not told from the source\nwarn +a\.css: \.ds-z sets/m.test(scripts) && !/^RED +a script's hide/m.test(scripts));
  fs.writeFileSync(path.join(repo, 'a.css'), `@import url("reset.css"); ${PART}`);
  fs.writeFileSync(path.join(repo, 'a.tsx'), '<p className="ds-z" hidden>x</p>\n');
  const imported = whole();
  ok('code-standard rule 17: with a sheet imported and not read, a display is a warning naming both', /^warn +hidden beats the sheet[^\n]*not told from the source; not read: an @import in a\.css\nwarn +a\.css: \.ds-z gives ds-z/m.test(imported) && !/^RED +hidden/m.test(imported));
  { // (a skipped sheet, read on its own as every source is: what it hides counts, what it shows is no finding, and one that does not compile is unread)
    const src = path.join(repo, 'src'), sass = path.join(repo, 'node_modules', 'sass'), config = path.join(repo, 'skip.config.json');
    fs.mkdirSync(src); fs.mkdirSync(sass, { recursive: true });
    fs.writeFileSync(path.join(sass, 'index.js'), "exports.compile = (f) => { const css = require('fs').readFileSync(f, 'utf8'); if (css.includes('!!')) throw new Error('no sheet'); return { css }; };");
    fs.writeFileSync(config, JSON.stringify({ styles: { compile: {}, sources: ['src'], skip: ['old'], markup: ['.'], naming: BEM } }));
    fs.writeFileSync(path.join(repo, 'a.tsx'), '<p className="ds-z" hidden>x</p>\n');
    const with_ = (part, old) => { fs.writeFileSync(path.join(src, 'part.scss'), part); fs.writeFileSync(path.join(src, 'old.scss'), old); const r = spawnSync(process.execPath, [fileURLToPath(new URL('./check.mjs', import.meta.url)), '--config', config], { encoding: 'utf8' }); return `${r.stdout}${r.stderr}`; };
    const Z = '.ds-z { display: grid }', shown = with_(Z, '.legacy { color: red }'), hidden = with_(Z, '[hidden] { display: none !important }'), theirs = with_('.ds-y { color: red }', Z), entry = with_(Z, `@layer c { ${Z} } @layer u { [hidden] { display: none } }`), print_ = with_(Z, `@media print { .ds-z { display: block } }`), lost_ = with_(Z, `@layer u { [hidden] { display: none } } @layer c { ${Z} }`), broken = with_(Z, '!!'), two = with_(`${Z} .ds-z { display: block }`, `@layer c { ${Z} } @layer u { [hidden] { display: none } }`);
    ok('code-standard rule 17: a skipped sheet that hides nothing leaves the fault red, one that hides settles it, an entry that takes the source in gives the verdict and one that only names its selector does not, its own displays are no finding, and one that does not compile is said unread',
      /^RED +hidden beats the sheet/m.test(shown) && /^ok +hidden beats the sheet/m.test(hidden) && /^ok +hidden beats the sheet/m.test(theirs) && !/^RED +hidden/m.test(entry) && /^RED +hidden beats the sheet/m.test(lost_) && /^RED +hidden beats the sheet/m.test(print_) && /^warn +hidden beats the sheet[^\n]*not read: src\/old\.scss/m.test(broken), [shown, hidden, theirs, entry, print_, lost_, broken].join('\n----\n'));
    ok('code-standard rule 17: of two displays a source gives one selector, an entry that holds one settles that one alone', /^RED +hidden beats the sheet/m.test(two), two);
    const ordered = with_(`@layer u { [hidden] { display: none } } @layer c { .ds-y { color: red } }`, '@layer u, c;'), both = with_(`@layer c { ${Z} } @layer u { [hidden] { display: none } }`, '@layer u, c;');
    ok("code-standard rule 17: a skipped sheet's layer order is read: one that differs from a source's leaves the display untold, never a pass", /^ok +hidden beats the sheet/m.test(ordered) && /^warn +hidden beats the sheet/m.test(both), [ordered, both].join('\n----\n'));
    for (const d of [src, path.join(repo, 'node_modules'), config]) fs.rmSync(d, { recursive: true });
  }
  // code-standard rule 6: only what a change adds is a finding; the rest is counted
  const git = (...a) => execFileSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8' });
  const stray = (out) => (/^(\w+) +hooks are attributes[^\n]*(?:\n {8}[^\n]*)*/m.exec(out) || [''])[0];
  git('init', '-q'); fs.writeFileSync(path.join(repo, 'a.tsx'), '<p className="old">x</p>\n<p className="card">x</p>\n'); git('add', '-A'); git('commit', '-qm', 'one');
  const first = git('rev-parse', 'HEAD').trim(), standing = whole('--since', first);
  fs.writeFileSync(path.join(repo, 'a.tsx'), '<p className="old">reworded</p>\n<i className="js-new">y</i>\n');
  fs.writeFileSync(path.join(repo, 'b.tsx'), '<p className="card">moved</p>\n'); git('add', '-A'); git('commit', '-qm', 'two');
  const pushed = whole('--since', first), unread = whole('--since', 'nowhere');
  ok('code-standard rule 6: classes standing before the change are counted and said, never red', /^warn /.test(stray(standing)) && /2 line\(s\) written before/.test(stray(standing)) && !/^RED +hooks/m.test(standing));
  ok('code-standard rule 6: a class the change adds is red alone; one on a line it rewords or moves is not', /^RED /.test(stray(pushed)) && /— 1\n {8}a\.tsx:2 {2}js-new$/.test(stray(pushed)) && /^warn +hooks[^\n]*2 line\(s\)/m.test(pushed));
  ok('code-standard rule 6: a commit git cannot read is red, never a pass', /^RED /.test(stray(unread)) && /could not read/.test(stray(unread)));
  fs.rmSync(path.join(repo, 'b.tsx'));
  fs.writeFileSync(path.join(repo, 'a.tsx'), '<p className="js-open">x</p>\n');
  const hook = spawnSync(process.execPath, [fileURLToPath(new URL('./check.mjs', import.meta.url)), '--config', path.join(repo, 'styles.config.json')], { encoding: 'utf8' }).stdout;
  ok('code-standard rule 6: the check fails a class written as a hook', /RED +hooks are attributes, never classes[^\n]*\n +a\.tsx:1  js-open/.test(hook));
  fs.rmSync(repo, { recursive: true, force: true });
  ok('code-standard rule 17: the check fails an element whose display is in a layer after the global [hidden] rule', /^RED/.test(lost) && /^ok/.test(held));
}
ok('code-standard rule 17: an element a script hides, by class or as a custom element, needs [hidden] to beat its display',
  JSON.stringify(L.hiddenByScript('<div className="ds-x__step" hidden={n !== 1}>\n<input type="hidden" name="a" />\n<p className={`ds-z ${more}`} hidden>', BEM)) === '["ds-x__step","ds-z"]'
  && JSON.stringify(L.unhidden(['ds-x__step', 'ds-z'], [L.parse('@layer a { .ds-x__step { display: flex } .ds-x__step[hidden] { display: none } .ds-z { display: grid } }')]).map((d) => [d.name, d.told])) === '[["ds-z",true]]'
  && L.unhidden(['ds-z'], [L.parse('@layer base { [hidden] { display: none } }')]).length === 0
  && JSON.stringify(L.hiddenByScript('<ds-error-message hidden>\n<ds-tag>', EL)) === '["ds-error-message"]'
  && L.unhidden(['ds-error-message'], [L.parse('@layer c{ds-error-message[hidden]{display:none}}')]).length === 0);

ok('code-standard rule 17: a line where a script sets `hidden` is read, never one that reads it; only a global rule answers for it',
  JSON.stringify(L.scriptHides("note.hidden = false;\nif (a.hidden === b) {}\nel.toggleAttribute('hidden', x)\nel.setAttribute(\"hidden\", '')\nel.removeAttribute('hidden')")) === '[1,3,4]'
  && L.hiddenGlobally([L.parse('@layer b{[hidden]{display:none !important}}')])
  && !L.hiddenGlobally([L.parse('.ds-x[hidden]{display:none}')]));
{
  const says = (css, o) => { const l = L.unhidden(['ds-z'], css.map((c) => L.parse(c)), o); return !l.length ? 'ok' : l.some((d) => d.told) ? 'red' : 'untold'; };
  const past = (...css) => says(css) === 'red', untold = (...css) => says(css) === 'untold', Z = '.ds-z { display: grid }', H = '[hidden] { display: none }', SURE = '[hidden] { display: none !important }';
  ok('code-standard rule 17: a global [hidden] rule in a layer before the one that gives a display is named; in a later one it is not',
    past(`@layer reset { ${H} } @layer components { ${Z} }`) && past(`@layer components, reset; @layer components { ${H} } @layer reset { ${Z} }`)
    && !past(`@layer components, reset; @layer reset { ${H} } @layer components { ${Z} }`) && !past(`@layer reset { ${SURE} } @layer components { ${Z} }`));
  ok('code-standard rule 17: importance turns the layers round, and an unlayered display beats a layered hide',
    past(`@layer a { .ds-z { display: grid !important } } @layer b { ${SURE} }`) && !past(`@layer a { ${SURE} } .ds-z { display: grid !important }`) && past(`@layer a { ${H} } ${Z}`));
  ok('code-standard rule 17: in one layer the heavier selector wins, then the last one',
    past(`${H} ${Z}`) && !past(`${Z} ${H}`) && untold(`.a .ds-z { display: flex } ${H}`) && !past(`.ds-z[hidden] { display: none } ${Z}`));
  ok('code-standard rule 17: a sublayer comes before its own layer, and a hide only a condition holds is not told',
    past(`@layer a { ${Z} @layer b { ${H} } }`) && !past(`@layer a { ${H} @layer b { ${Z} } }`) && untold(`${Z} @media print { ${H} }`));
  ok('code-standard rule 17: a display on a part, a pseudo-element or the element while shown is not the hidden element\'s',
    !past(`${H} .ds-z .b { display: flex } .ds-z::before { display: block } .ds-z:not([hidden]) { display: flex } .ds-z-more { display: flex }`));
  ok('code-standard rule 17: over several files a layer order one of them states is read, and the files\' own order proves nothing',
    !past('@layer components, late;', `@layer late { ${H} }`, `@layer components { ${Z} }`) && untold(`@layer late { ${H} }`, `@layer components { ${Z} }`) && untold(Z, H) && untold(H, Z));
  ok('code-standard rule 17: with a sheet unread, no order of layers and no missing hide is told, and an important hide still is',
    says([`@layer reset { ${H} } @layer components { ${Z} }`], { unread: true }) === 'untold' && says([Z], { unread: true }) === 'untold' && says([`@layer reset { ${SURE} } @layer components { ${Z} }`], { unread: true }) === 'ok');
  ok('code-standard rule 17: a display and its [hidden] under one condition pass, a display a condition holds is not told',
    !past(`@media (width > 9px) { ${Z} .ds-z[hidden] { display: none } }`) && !untold(`@media (width > 9px) { ${Z} .ds-z[hidden] { display: none } }`) && untold(`${H} @media (width > 9px) { ${Z} }`));
  ok('code-standard rule 17: *[hidden] and the reset with the until-found exception hide globally',
    ['*[hidden]', "[hidden]:where(:not([hidden='until-found']))", '[hidden]:where(:not([hidden=until-found]))'].every((g) => L.hiddenGlobally([L.parse(`${g} { display: none }`)]) && says([`${Z} ${g} { display: none }`]) === 'ok' && past(`${g} { display: none } ${Z}`)));
  ok('code-standard rule 17: a display with [hidden] anywhere in its :not() is given only while shown',
    says(['.ds-z:not(.a, [hidden]) { display: flex }']) === 'ok' && says(['.ds-z:not([hidden], :is(.a, .b)) { display: flex }']) === 'ok' && past(Z));
  ok('code-standard rule 17: a modifier\'s display that beats [hidden] is named, as not told: the element may not carry it',
    untold(`.ds-z[hidden] { display: none } .ds-z--row.ds-z--row.ds-z--row { display: flex }`) && says([`.ds-z[hidden] { display: none } .ds-z--row { display: flex }`]) === 'ok');
  ok('code-standard rule 17: a hide under a selector this reads no further is not told, never a fault',
    untold(`${Z} main [hidden] { display: none }`) && past(`${Z} .ds-y[hidden] { display: none }`));
  ok('code-standard rule 17: a script\'s hide is named where a display beats the global rule, never where its own [hidden] answers',
    JSON.stringify(L.pastGlobal([L.parse(`@layer a { ${H} } @layer b { ${Z} .ds-y { display: flex } .ds-y[hidden] { display: none } }`)]).map((d) => d.selector)) === '[".ds-z"]' && L.pastGlobal([L.parse(`@layer a { ${SURE} } @layer b { ${Z} }`)]).length === 0);
}
{
  const page = '<p class="visually-hidden">\n<b className="ds-x__y card">\n<i class="honeypot js-open">\n<u className={cx("made")} data-class="z">\n<?php /* */ ?><s class="<?= $c ?> big">';
  // (report 2a06fa07: a comment was read as markup, and one class of an element's several)
  ok('code-standard rule 6: a comment holds no markup, HTML, JSX or script; a url in a value opens none',
    JSON.stringify(L.strayClasses('<!-- <p class="x1"> -->\n{/* <p className="x2"> */}\n  // <p class="x3">\n/* a\n<p class="x4"> */\n<a href="http://x/*" class="x5">\n<p class="x6"> */', { kind: 'class', prefix: 'ds-' })) === '["6  x5","7  x6"]');
  ok('code-standard rule 17: every generated class of a hidden element is read, none in a comment',
    JSON.stringify(L.hiddenByScript('<p className="a ds-x ds-y my-ds-z" hidden>\n{/* <p className="ds-w" hidden> */}', { kind: 'class', prefix: 'ds-' })) === '["ds-x","ds-y"]'
    && JSON.stringify(L.hiddenByScript('<p className={cx("ds-x", on ? "ds-y" : `ds-z ${more}`)} title="ds-w" hidden>', { kind: 'class', prefix: 'ds-' })) === '["ds-x","ds-y","ds-z"]');
  ok('code-standard rules 10, 17 and 18: a comment sets no hidden, names no control and holds no presentational attribute',
    ![L.scriptHides("/* note.hidden = true */\n// el.hidden = true"), L.emptyLabels('<!-- <b aria-label=""> -->'), L.presentationalAttrs('{/* <div align="center"> */}')].some((x) => x.length));
  ok('code-standard rule 6: a class that is no utility and no generated one is named; one the source computes is not guessed',
    JSON.stringify(L.strayClasses(page, BEM)) === '["2  card","3  js-open","5  big"]' && JSON.stringify(L.strayClasses(page, EL)) === '["2  ds-x__y card","3  js-open","5  big"]');
}
ok('code-standard rule 18: every spelling of an empty aria-label is named',
  JSON.stringify(L.emptyLabels('aria-label=""\naria-label={\'\'}\n{ ariaLabel = "" }\n"aria-label": \'\'\naria-label="Close"\naria-label={label}')) === '[1,2,3,4]');

ok('code-standard rule 10: a presentational attribute is named on any element, width and height on a custom one; a component\'s props and an image\'s size are not',
  JSON.stringify(L.presentationalAttrs('<ds-container align="center">\n<div bgcolor="red">\n<Container align="center">\n<img width="20" height="20">\n<ds-card width="3">\n<ds-grid data-align="x">')) === JSON.stringify(['1  <ds-container align=…>', '2  <div bgcolor=…>', '5  <ds-card width=…>']));

ok('code-standard rule 16: a sheet with a dark tier and no color-scheme is named; one that declares it, or has no dark tier, is not',
  L.colorSchemeMissing('@media (prefers-color-scheme: dark) { :root { --colour-x: #000 } }') === true
  && L.colorSchemeMissing('[data-theme="dark"] { --c: #000 } :root { color-scheme: light dark }') === false
  && L.colorSchemeMissing(':root { --c: #fff } /* prefers-color-scheme: dark */') === false
  // (review of 2026-12-10) a declaration that names no dark is none, and a data-mode switch is a dark sheet too
  && L.colorSchemeMissing(':root { color-scheme: light } @media (prefers-color-scheme: dark) { :root { --c: #000 } }') === true
  && L.colorSchemeMissing(':root { color-scheme: light } [data-mode="dark"] { color-scheme: dark; --c: #000 }') === false
  && L.colorSchemeMissing('[data-mode=dark] { --c: #000 }') === true);

ok('code-standard rule 39: a page rule reaching a component\'s data attribute through a descendant combinator is named; a child combinator and an attribute no component uses are not',
  JSON.stringify(L.hookCollisions('@layer components { ds-field > [data-content] { a: b } } @layer layout { .modal [data-content] { padding: 2rem } .modal > [data-content] { a: b } .page [data-own] { a: b } #contact [data-sheet]>[data-content] { a: b } }'))
  === JSON.stringify(['.modal [data-content] reaches [data-content], which a component uses for a part of its own']));

ok('code-standard rule 21: a click that cancels navigation and reads no modifier is named; one that checks them, or does not navigate, is not',
  L.modifiedClicks("row.addEventListener('click', (e) => { e.preventDefault(); location.href = row.dataset.href })") === true
  && L.modifiedClicks("row.addEventListener('click', (e) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); location.href = u })") === false
  && L.modifiedClicks("form.addEventListener('click', (e) => { e.preventDefault(); toggle() })") === false
  && L.modifiedClicks("el.addEventListener('cancel', (e) => { e.preventDefault(); router.push(u) });\n<div onClick={(e) => { if (e.target === x) router.push(u) }} />") === false
  && L.modifiedClicks("<a onClick={(e) => { e.preventDefault(); router.push(href) }}>") === true
  // (review of 2026-12-10) replace and history's own are navigations, and markup's onclick attribute is a handler
  && L.modifiedClicks("row.addEventListener('click', (e) => { e.preventDefault(); location.replace(u) })") === true
  && L.modifiedClicks("row.addEventListener('click', (e) => { e.preventDefault(); history.pushState({}, '', u); render() })") === true
  && L.modifiedClicks(`<tr onclick="event.preventDefault(); location.href='x'">`) === true
  && L.modifiedClicks(`<tr onclick="if (event.metaKey) return; event.preventDefault(); location.href='x'">`) === false
  && L.modifiedClicks(`<button onclick="toggle()">`) === false);

ok('code-standard rule 9: a state spelled as a class or an attribute is named, and an ARIA or HTML name taken for a variant on a custom element; a pseudo-class, a real role and a native disabled are not',
  JSON.stringify(L.stateAsAttribute('.ds-b.is-hover { a: b } .ds-b[data-state="pressed"] { a: b } .ds-b:hover { a: b } .ds-b[data-variant="hover-card"] { a: b }')) === JSON.stringify(['.ds-b.is-hover', '.ds-b[data-state="pressed"]'])
  && JSON.stringify(L.variantCollisions('<ds-button role="primary">\n<ds-tabs role="tablist">\n<ds-field disabled>\n<button disabled>')) === JSON.stringify(['1  <ds-button role="primary">', '3  <ds-field disabled>']));

ok('code-standard rule 9: every pointer state the house draws is named as an attribute, as itself, its pseudo-class or a participle, alone or in a compound; a state the settings rule held is not',
  L.stateAsAttribute(['hover', 'hovered', 'focused', 'press', 'pressed', 'active', 'hover-expanded'].map((v) => `x-b[state="${v}"] { a: b }`).join(' ')).length === 7
  && L.stateAsAttribute('x-b[state="enabled"] { a: b } x-b[state="activity"] { a: b } x-b[state="disabled"] { a: b }').length === 0
  && L.stateAsAttribute('x-b[state="active"] { a: b } x-b[state="hovered"] { a: b }', ['active']).join() === 'x-b[state="hovered"]');

ok('code-standard rule 9: the states are the ones the settings given draw, in any script; a word only the house draws is none of theirs',
  L.stateAsAttribute('x-b[state="geklickt"] { a: b } x-b[state="gedrückt"] { a: b } x-b[state="active"] { a: b } x-b[state="hover"] { a: b } x-b[state="gedrückter"] { a: b }', [], { Geklickt: ':active', Gedrückt: ':active' }).join() === 'x-b[state="geklickt"],x-b[state="gedrückt"],x-b[state="active"]'
  && L.stateAsAttribute('x-b[state="hover"] { a: b } .is-hover { a: b }', [], {}).length === 0);

const script = '<script>document.querySelectorAll("[data-more]").forEach((a) => a.addEventListener("click", load)); history.pushState({}, "", u)</script>';
ok('code-standard rule 36: one inline script in two templates is a fork, named by both files; an external script and a short config are not',
  JSON.stringify(L.inlineScriptForks([['a.php', script], ['b.php', '<p>x</p>\n' + script.replace(/; /, ';\n  ')], ['c.php', '<script src="x.js"></script><script>window.cfg = 1</script>']])) === JSON.stringify(['a.php and b.php']));

ok('code-standard rule 47: a client file with no hook, no browser global and no handler of its own is named; one that defines a handler or holds state, and a server file, are not',
  L.needlessClient("'use client';\nexport const Row = ({ onClick }) => <li onClick={onClick}>x</li>;") === true
  && L.needlessClient("'use client';\nexport const Row = () => <li onClick={() => go()}>x</li>;") === false
  && L.needlessClient("'use client';\nexport function F() { const [o, s] = useState(false); return null }") === false
  && L.needlessClient("export const Row = ({ onClick }) => <li onClick={onClick}>x</li>;") === false
  && L.needlessClient("'use client';\nexport function M() { const { ref } = useRovingFocus<HTMLDivElement>('x'); return null }") === false
  && L.needlessClient("'use client';\nexport const I = ({ onName }) => <input onChange={onName ? (e) => onName(e.currentTarget.value) : undefined} />;") === false);

ok('code-standard rule 11: a page rule restating the container component\'s max width is named; another width, and the container itself, are not',
  JSON.stringify(L.containerWidthRestated('@layer components { .ds-container { max-inline-size: var(--grid) } } @layer screens { .ds-page__body { max-inline-size: var(--grid) } .ds-page__text { max-inline-size: 60ch } }'))
  === JSON.stringify(['.ds-page__body sets var(--grid), the container\'s width']));

ok('code-standard rule 43: an inline function handed to a client component from a server module is named; a value, a server action by name, and a client module are not',
  JSON.stringify(L.functionProps("import { List } from './list';\nimport { create } from './actions';\nexport default function P() { return <List label={(n) => `${n} people`} action={create} count={3} /> }", (s) => s === './list'))
  === JSON.stringify(['3  <List label={…function…}>'])
  && L.functionProps("'use client';\nimport { List } from './list';\nconst X = () => <List label={(n) => n} />", () => true).length === 0);

ok('code-standard rule 42: a height computed as the text size times its line height is named; a line height alone and another calc are not',
  JSON.stringify(L.textBoxHeights('.a {\n  block-size: calc(var(--label-md-medium-size) * var(--label-md-medium-line-height));\n  line-height: var(--label-md-medium-line-height);\n  block-size: calc(var(--spacing-8) * 2);\n}')) === JSON.stringify(['2  block-size: calc(var(--label-md-medium-size) * var(--label-md-medium-line-height));']));

ok('a compiled sheet reads past a protocol-relative url: // is not a CSS comment',
  L.parse('@layer c{ds-z{background:url(//cdn.example.com/a.svg)}ds-y{a:b}}ds-q{a:b}').rules.length === 3
  && JSON.stringify(L.unlayered('@layer c{ds-z{background:url(//cdn.example.com/a.svg)}}ds-q{a:b}')) === '["ds-q"]');

ok('code-standard rule 5 (parts as attributes): placing a nested component by its host is not named; going past it into its parts is',
  JSON.stringify(L.reachesPast('@layer components{ds-bar>ds-item{flex:1}ds-bar>ul>li>ds-item>a>ds-icon{display:none}ds-item>a>ds-icon{color:red}}')) === JSON.stringify(['ds-bar>ul>li>ds-item>a>ds-icon goes past ds-item'])
  && L.reachesPast('@layer components{[data-theme=dark] ds-card>[part=title]{a:b}.is-open ds-menu [part=list]{a:b}}').length === 0);

ok('review, 2026-10-03: a literal beside a var() is read; an !important deep in a reduced-motion block is not named and one after it is; display none !important hides',
  JSON.stringify(L.unexplained('@layer c {\n  .a {\n    margin: 13px var(--s);\n    padding: var(--p, 4px);\n  }\n}')) === JSON.stringify(['3  margin: 13px var(--s);'])
  && JSON.stringify(L.important('@media (prefers-reduced-motion: reduce) {\n' + '  .a { b: c }\n'.repeat(10) + '  * { d: e !important }\n}\n.x { color: red !important }')) === '[14]'
  && L.unhidden(['ds-z'], [L.parse('@layer b{[hidden]{display:none !important}}')]).length === 0);

ok('review, 2026-10-03: code-standard rule 10 reads h1 and a continuation line; code-standard rule 17 reads a PHP snippet given hidden; code-standard rule 21 follows a named handler; code-standard rule 47 keeps a context or a ref callback on the client',
  JSON.stringify(L.presentationalAttrs('<h1 align="center">\n<div\n  bgcolor="red">')) === JSON.stringify(['1  <h1 align=…>', '3  <div bgcolor=…>'])
  && JSON.stringify(L.hiddenByScript("<?php snippet('ds/note', ['text' => $t, 'hidden' => true]) ?>", EL)) === '["ds-note"]'
  && L.modifiedClicks("function go(e) { e.preventDefault(); location.href = u }\nrow.addEventListener('click', go);") === true
  && L.needlessClient("'use client';\nexport const Ctx = createContext(null);") === false
  && L.needlessClient("'use client';\nexport const F = () => <div ref={(el) => el && el.focus()} />;") === false);

ok('review, 2026-10-03: indented Sass keeps its reduced-motion block by indentation; a breakpoint wrapper passes its selector\'s note through; a hidden inside a nested argument is the part\'s',
  JSON.stringify(L.important('@media (prefers-reduced-motion: reduce)\n  *\n    a: b !important\n.x\n  c: d !important', { indented: true })) === '[5]'
  && L.unexplainedIndented('// the frame draws 640\n#more\n  @include bp.from(bp.$md)\n    --cap: min(640px, var(--s))').length === 0
  && L.unexplainedIndented('#more\n  @include bp.from(bp.$md)\n    --cap: min(640px, var(--s))').length === 1
  && L.hiddenByScript("<?php snippet('ds/top', ['toggle' => ['hidden' => true]]) ?>", EL).length === 0
  && L.hiddenByScript("<?php snippet('ds/form', ['hidden' => ['csrf' => $c]]) ?>", EL).length === 0
  && L.hiddenByScript("<?php snippet('ds/note', ['hidden' => false]) ?>", EL).length === 0
  && L.modifiedClicks("function go(e) { e.preventDefault(); location.href = u }\nrow.onclick = go;") === true
  && L.important('@media (prefers-reduced-motion: reduce)\n{\n  * { a: b !important }\n}').length === 0
  && JSON.stringify(L.hiddenByScript('<ds-error-message id="<?= esc($id) ?>-error" hidden>', EL)) === '["ds-error-message"]');

// check.mjs --config: a codebase with no snapshot (the docs site) names its
// sheets in a file of its own; paths read from that file's folder, and a
// finding fails the run exactly as under --repo.
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'styles-config-'));
  fs.mkdirSync(path.join(dir, 'css'));
  fs.writeFileSync(path.join(dir, 'css', 'a.css'), '@layer c { .a { color: red !important; } }\n');
  fs.writeFileSync(path.join(dir, 'styles.json'), JSON.stringify({ styles: { sources: ['css'] } }));
  fs.writeFileSync(path.join(dir, 'empty.json'), '{}');
  const check = fileURLToPath(new URL('./check.mjs', import.meta.url));
  const run = (file) => spawnSync(process.execPath, [check, '--config', path.join(dir, file)], { encoding: 'utf8' });
  const red = run('styles.json'), none = run('empty.json');
  fs.writeFileSync(path.join(dir, 'css', 'a.css'), '@layer c { .a { color: red; } }\n');
  const green = run('styles.json');
  fs.rmSync(dir, { recursive: true, force: true });
  ok('check.mjs --config: a sheet the file names is read from its folder, with no snapshot.config.json; a finding fails, a clean sheet passes, a file with no `styles` checks nothing and fails',
    red.status === 1 && /css\/a\.css:1/.test(red.stdout) && green.status === 0 && /green/.test(green.stdout)
    && none.status === 1 && /no `styles` block in empty\.json/.test(none.stdout));
}

// report 7f8dcde5: in Sass a /* inside a // line comment opens no block comment, so what follows it is still read
{
  // (sheets read together: a later sheet's block comment closed the false one and hid the declaration between)
  const sass = '@media (prefers-color-scheme: dark)\n  :root\n    --c: #000\n.a\n  // a Prose/* token\n  color: red\n:root\n  color-scheme: light dark\n.b\n  /* a later comment */\n  color: blue\n';
  ok('a /* inside a // line comment opens no block: the color-scheme after it is read', L.colorSchemeMissing(sass) === false);
  ok('…a block comment still blanks, and a // inside a string or a url stays', L.blankComments('a /* x */ b // c\nurl(http://x) "//y"').replace(/\s+/g, ' ').trim() === 'a b url(http://x) "//y"');
}

// tools/css-lint/components.mjs, code-standard rules 71 to 79: a violation however it is spelled, then the shape each must allow
{
  const lines = (rule, source, file = 'x.tsx', names) => readScript(source, file).judge(names).faults[rule].join();
  const el = (body, head = 'class DsTabs extends HTMLElement') => `${head} {\n${body}\n}`;
  const off = ['eslint', 'disable'].join('-'), next = `// ${off}-next-line`;
  // [name, rule, [source, the lines at fault, file]…]
  const cases = [
    ['code-standard rule 71: a define with no guard is named, by call and by decorator; one that asks the registry for that very name first is not', 71,
      ["// customElements.get\ncustomElements.define('ds-tabs', DsTabs);", '2'], ["@customElement('ds-tabs')\nclass DsTabs extends LitElement {}", '1', 'x.ts'],
      ["customElements.get('ds-other');\ncustomElements.define('ds-tabs', DsTabs);", '2'],
      ["if (!customElements.get('ds-tabs')) customElements.define('ds-tabs', DsTabs);", ''], ["const tag = 'ds-tabs';\nif (!window.customElements.get('ds-tabs')) window.customElements.define(tag, DsTabs);", '']],
    ['code-standard rule 72: a constructor that reads an attribute or writes children is named, by any name for the element and in a field; its shadow root and what runs later are not', 72,
      [el("constructor() {\n super();\n this.size = this.getAttribute('size');\n this.innerHTML = '';\n}"), '4,5'],
      [el("constructor(a = f()) {\n super();\n const x = this.dataset;\n this.id = 'x';\n const self = this; self.hidden = true;\n const { children } = this;\n [1].forEach(() => { this.append(1); });\n}"), '4,5,6,7,8'],
      [el("size = this.getAttribute('size');"), '2'],
      [el("constructor() {\n super();\n this.attachShadow({ mode: 'open' }).innerHTML = '<slot></slot>';\n this.addEventListener('click', function () { this.children; });\n this.f = () =>\n  this.setAttribute('open', '');\n}\nconnectedCallback() { this.innerHTML = ''; }"), ''],
      ["class Store extends EventTarget { constructor() { super(); this.children = []; } }\nclass DsTabs extends HTMLElement {}", '']],
    ['…a class is an element through a base of its own, a mixin, its define, or a base another file defines', 72,
      ["class Base extends HTMLElement {}\nclass A extends Base { constructor() { super(); this.innerHTML = ''; } }", '2'], ["class A extends Focus(HTMLElement) { x = this.getAttribute('a'); }", '1'],
      ["const Mixed = (B) => class extends B { constructor() { super(); this.innerHTML = ''; } };\nclass A extends Mixed(HTMLElement) {}", '1'],
      ["class A<T> extends Base { constructor() { super(); this.innerHTML = ''; } }\ncustomElements.define('ds-a', A);", '1', 'x.ts'], ["class A extends Other { constructor() { super(); this.innerHTML = ''; } }", '1', 'x.js', new Set(['Other'])],
      ["class A extends Other { constructor() { super(); this.innerHTML = ''; } }", '']],
    ['…a method, getter or setter of its own that the constructor or a field uses is followed; one it does not use, and a name `static properties` declares, are not faults', 72,
      [el("constructor() {\n super();\n this.render();\n this.#fill();\n}\nrender() { this.innerHTML = ''; }\n#fill() { this.more(); }\nmore() { this.append(1); this.render(); }"), '4,5'],
      [el("size = this.start;\nget start() { return this.getAttribute('size'); }"), '2'], [el("constructor() {\n super();\n this.size = 1;\n}\nset size(v) { this.setAttribute('size', v); }"), '4'],
      [el("constructor() {\n super();\n this.draw();\n}\ndraw = () => { this.title = 'x'; };"), '4'],
      [el("constructor() {\n super();\n this.reset();\n this.on(this.render);\n}\nreset() { this.size = 0; this.reset(); }\nrender() { this.innerHTML = ''; }\nset size(v) { this.v = v; }\nget size() { return this.children; }"), ''],
      [el("constructor() {\n super();\n this.load();\n this.each();\n this.draw();\n this.fill();\n this.a();\n}\nasync load() { await go(); this.innerHTML = ''; }\n*each() { this.append(1); }\ndraw() { if (this.isConnected) this.append(1); this.isConnected && this.append(1); }\nfill() { if (!this.isConnected) return; this.append(1); }\na() { this.b(); }\nb() { this.a(); }"), ''],
      [el("constructor() {\n super();\n this.go();\n this.add();\n this.each();\n this.on();\n this.again();\n}\nasync go() { this.innerHTML = await load(); }\nasync add() { this.classList.add(await x); }\nasync each() { for await (const x of s) this.append(x); }\non() { const on = this.isConnected; if (on) this.append(1); if (this.hasUpdated) this.append(2); }\nagain() { const { isConnected } = this; if (!isConnected) return; this.append(1); }"), ''],
      [el("constructor() {\n super();\n this.go();\n this.add();\n}\nasync go() { this.innerHTML = async () => await load(); }\nasync add() { this.append(1, await this.load()); this.append(1); }\nload() { this.append(1); }"), '4,5'],
      [el("constructor() {\n super();\n this.load();\n this.a();\n if (this.isConnected) return;\n this.draw();\n}\nasync load() { this.innerHTML = ''; await go(); }\na() { this.b(); }\nb() { this.a(); this.append(1); }\ndraw() { this.append(1); }"), '4,5'],
      [el("constructor() {\n super();\n if (!this.isConnected) this.append(1);\n this.isConnected || this.append(1);\n if (this.isConnected) this.append(1); else this.append(2);\n const off = !this.isConnected;\n off ? this.append(1) : 0;\n if (off || x) return;\n this.append(1);\n}"), ''],
      [el("constructor() {\n super();\n if (this.isConnected && x) this.append(1);\n if (this.isConnected) { this.append(1); } else { return; }\n this.append(1);\n}"), ''],
      [el("constructor() { super(); this.load(); this.both(); }\nasync load() { if (a) await f(); this.innerHTML = ''; }\nasync both() { if (a) await f(); else { await g(); } this.innerHTML = ''; }"), ''],
      [el("constructor() { super(); this.a(); }\nasync a() { if (a) return; else await f(); this.append(1); }"), ''],
      [el("constructor() { super(); this.a(); }\nasync a() { if (!this.isConnected) await x; this.append(1); }"), ''],
      [el("constructor() { super(); this.a(); }\nasync a() { if (this.isConnected) f(); else await g(); this.append(1); }"), ''],
      [el("constructor() { super(); this.a(); }\nasync a() { if (this.isConnected) await f(); this.append(1); }"), ''],
      [el("constructor() { super(); this.a(); }\nasync a() { if (a) return; await f(); this.append(1); }"), ''],
      [el("constructor() { super(); this.a(); }\nasync a() { if (a) { await f(); return; } this.append(1); }"), ''],
      [el("constructor() { super(); this.a(); }\nasync a() { if (this.isConnected === false) this.append(1); if (this.isConnected !== false) this.append(1); }"), ''],
      [el("constructor() { super(); this.a(); }\nasync a() { const on = Boolean(this.isConnected); if (on) this.append(1); }"), ''],
      [el("constructor() { super(); this.a(); }\nasync a() { if (this.isConnected) return; else return; this.append(1); }"), ''],
      [el("constructor() { super(); this.a(); }\nasync a() { if (x === this.isConnected) f(); this.append(1); }"), ''],
      [el("constructor() { super(); this.a(); }\nasync a() { a && await f(); this.append(1); }"), ''],
      [el("constructor() { super(); this.a(); }\nasync a() { this.isConnected || await f(); this.append(1); }"), ''],
      // (an await in what a call is made on comes before its words; a field or a handed word asked first may hold the code back, a question of the fault's own is the fault)
      [el("constructor() { super(); this.a(); }\nasync a() { (await f()).render(this.id); }"), ''], [el("constructor() { super(); this.a(); }\nasync a() { this.append(await x); await using y = z; this.append(1); }"), ''],
      [el("constructor() { super(); this.a(); this.b(1); }\na() { if (this.ready) this.append(1); }\nb(v) { if (!v) return; this.append(1); }\nready = false;"), ''],
      [el("constructor() {\n super();\n this.ready && this.append(1);\n if (!this.hasAttribute('role')) this.setAttribute('role', 'tab');\n if (!this.shadowRoot) this.attachShadow({ mode: 'open' });\n this.append(1);\n}"), '5,7'],
      ["class Base extends HTMLElement { title = ''; }\nclass A extends Base { constructor() { super(); this.title = 'x'; } }", ''],
      ["const Titled = (B) => class extends B { title = ''; };\nclass A extends Titled(HTMLElement) { constructor() { super(); this.title = 'x'; this.id = 'y'; } }", '2'],
      ["import { Base } from './base.js';\nclass A extends Base { constructor() {\n super(); this.title = 'x';\n this.append(b); } }\ncustomElements.define('a-b', A);", '4'],
      [el("constructor() {\n super();\n map((x) => this.append(x));\n list.map((x) => this.append(x));\n}"), '5'],
      // (an await inside the question, a function run on the spot, a loop, a switch and a try: past an `await` in any branch nothing is judged, as no branch is weighed against another)
      [el("constructor() { super(); this.a(); }\nasync a() { if (this.src && await f()) this.append(1); }"), ''],
      [el("constructor() { super(); this.a(); }\nasync a() { if (!p || !(await f())) return; this.append(1); }"), ''],
      [el("constructor() { super(); this.a(); }\nasync a() { if (this.src || await f()) this.append(1); }"), ''],
      [el("constructor() { super(); this.a(); }\nasync a() { for (const x of y) { if (!this.isConnected) continue; this.append(1); } }"), ''],
      [el("constructor() { super(); this.a(); }\nasync a() { for (const x of y) { if (x) continue; f(); } this.append(1); }"), '2'],
      [el("constructor() { super(); this.a(); }\nasync a() { for (const x of y) await x; this.append(1); }"), ''],
      [el("constructor() { super(); this.a(); }\nasync a() { while (!this.isConnected) await f(); this.append(1); }"), ''],
      [el("constructor() { super(); this.a(); }\nasync a() { switch (x) { case 1: case 2: await f(); break; default: return; } this.append(1); }"), ''],
      [el("constructor() { super(); this.a(); }\nasync a() { switch (x) { case 1: return; case 2: await f(); } this.append(1); }"), ''],
      [el("constructor() { super(); this.a(); }\nasync a() { try { await f(); } catch { g(); } this.append(1); }"), ''],
      [el("constructor() { super(); this.a(); }\nasync a() { try { f(); } catch { return; } this.append(1); }"), '2'],
      [el("constructor() { super(); x.map((r) => { if (r) return 1; else return 2; }); this.innerHTML = 1; }"), '2'],
      [el("constructor() { super(); (async () => { await f(); })(); this.append(1); }"), '2'],
      // (past a word on the page nothing is judged either, whatever is done with it)
      [el("constructor() { super(); if (this.isConnected) f(); this.append(1); }"), ''],
      [el("constructor() { super(); const c = this.isConnected; if ((c && x) || (c && y)) this.append(1); }"), ''],
      [el("constructor() { super(); const c = this.isConnected; for (const k of y) { switch (k) { default: if (!c) continue; } this.append(1); } }"), ''],
      [el("constructor() { super(); switch (x) { default: if (y) break; return; } this.append(1); }"), '2'],
      [el("constructor() { super(); this.a(); }\nasync a() { do { this.append(1); } while (await f()); }"), '2'],
      [el("constructor() { super(); this.a(); }\nasync a() { switch (x) { case await f(): break; default: this.append(1); } }"), ''],
      [el("constructor() { super(); this.a(); }\nasync a() { for await (const x of y) this.append(x); }"), ''],
      // (that word said by another name, by a function of the file or by one of the class's own)
      [el("constructor() { super(); const c = this.isConnected; const off = !c; if (off) return; this.append(1); }"), ''],
      [el("constructor() { super(); if ([this].some((e) => e.isConnected)) this.append(1); }"), ''],
      [el("constructor() { super(); const { isConnected: c } = this; if (c) this.append(1); }"), ''],
      [el("constructor() { super(); if (this.live()) this.append(1); }\nlive() { return this.on; }\nget on() { return this.isConnected; }"), ''],
      ["const live = (e) => e.isConnected;\n" + el("constructor() { super(); if (live(this)) this.append(1); }"), ''],
      [el("constructor() { super(); this.addEventListener('x', () => { if (this.isConnected) f(); }); this.append(1); }"), '2'],
      ["const onX = (e) => e.target.isConnected;\n" + el("constructor() { super(); this.addEventListener('x', onX); this.append(1); }"), '3'],
      [el("constructor() { super(); this.hasUpdated = false; this.append(1); }"), '2'],
      // (a value runs before what it is given to, and a loop's step after its body)
      [el("constructor() { super(); this.a(); }\nasync a() { const { s = this.id } = await f(); }"), ''],
      [el("constructor() { super(); this.a(); }\nasync a() { [this.title] = await f(); }"), ''],
      [el("constructor() { super(); this.a(); }\nasync a() { for (;; this.append(1)) await f(); }"), ''],
      ["var NS = NS || {};\n" + el("constructor() { super(); if (NS) this.append(1); }"), '3'],
      ["class A extends LitElement {\n static properties = { title: {}, hidden: {} };\n constructor() { super(); this.title = ''; this.hidden = false; this.id = 'x'; }\n}", '3'],
      ["class A extends LitElement {\n static properties = { title: {}, hidden: {} };\n constructor() { super(); this.title = ''; this.hidden = false; }\n}", ''],
      ["class A extends LitElement {\n static get properties() { return { title: {} }; }\n constructor() { super(); this.title = ''; }\n}", '']],
    ['code-standard rule 73: a boolean read or written as a word is named, either way round, through a name and in markup; presence, ARIA, a data hook and the attributes that take the words are not', 73,
      ["this.getAttribute('selected') === 'true';\nthis.setAttribute('open', 'false');\nthis.setAttribute('open', String(!this.open));\nthis.setAttribute('open', String(on));\nthis.setAttribute('x', on ? 'true' : 'false');\n'true' === this.getAttribute('open');\nconst h = '<ds-x open=\"false\"></ds-x>';\nconst g = `<ds-x\n open=\"false\">`;", '1,2,3,4,5,6,7,9'],
      ["const v = this.getAttribute('open');\nif (v === 'true') f();", '2'], ['const a = <ds-x open="false" />;', '1'],
      ["this.hasAttribute('selected'); this.toggleAttribute('open', on);\nb.setAttribute('aria-expanded', 'true'); b.getAttribute('data-on') === 'true'; b.setAttribute('draggable', 'true'); b.setAttribute('focusable', 'false'); b.setAttribute('value', String(v)); const o = <option value=\"true\">Yes</option>; b.getAttribute('translate') === 'false'; const w = '<option value=\"false\">No</option>'; const a = <svg focusable=\"false\" aria-hidden=\"true\" />;", '']],
    ['code-standard rule 74: a listener on the page with no removal of the same event, handler and target is named, in an element and in an effect; a removed one, a signal, once, and a script of the page are not', 74,
      [el("connectedCallback() {\n document.addEventListener('keydown', this.k);\n}"), '3'], ["function useSize() {\n useEffect(() => {\n  window.addEventListener('resize', f);\n  window.removeEventListener('scroll', f);\n }, []);\n}", '3'],
      [el("connectedCallback() {\n this.ownerDocument.addEventListener('a', this.a);\n document.body.addEventListener('b', this.b);\n document.addEventListener('c', () => signal());\n document.addEventListener('d', this.d.bind(this));\n document.addEventListener('e', this.f);\n}\ndisconnectedCallback() { document.removeEventListener('e', this.g); document.removeEventListener('d', this.d.bind(this)); }"), '3,4,5,6,7'],
      [el("connectedCallback() {\n document.addEventListener('keydown', this.k);\n window.addEventListener('a', f, { signal });\n window.addEventListener('b', f, { once: true });\n const o = { signal: c.signal }; window.addEventListener('c', f, o);\n}\ndisconnectedCallback() { document.removeEventListener(\"keydown\", this.k); }"), ''],
      ["document.addEventListener('click', f);\nexport function A() { useEffect(() => {}, []); return <a />; }", '']],
    ['code-standard rule 75: an event that says nothing of bubbling is named, and in a shadow root one that says nothing of composed; one that says it, one on the page and options made elsewhere are not', 75,
      [el("a() {\n this.dispatchEvent(new CustomEvent('ds-open', { detail: { bubbles: 1 } }));\n this.dispatchEvent(new Event('change'));\n}"), '3,4'],
      [el("a() {\n this.attachShadow({ mode: 'open' });\n this.dispatchEvent(new CustomEvent('ds-open', { bubbles: true }));\n}"), '4'], ["class A extends LitElement { a() { this.dispatchEvent(new CustomEvent<X>('o', { bubbles: true })); } }", '1', 'x.ts'],
      [el("a() { const o = { bubbles: true }; this.dispatchEvent(new CustomEvent('o', o)); document.dispatchEvent(new CustomEvent('x')); this.dispatchEvent(new CustomEvent('o', given)); }"), ''],
      [el("bus = new EventTarget();\na() { this.bus.dispatchEvent(new Event('t')); this.bus.send(new Event('t')); }"), '']],
    ['code-standard rule 76: a React lint rule switched off with no reason is named, by name or with every other; a reason after two dashes or on the line above, and a rule of another plugin, are not', 76,
      [`${next} react-hooks/exhaustive-deps\nuseEffect(f, []);`, '1'], [`/** What it does here. */\n${next} react-hooks/exhaustive-deps\nuseEffect(f, []);`, '2'], [`/* ${off} */\nconst a = <a />;`, '1'],
      [`${next} react-hooks/exhaustive-deps -- once, on mount\n// Once, on mount.\n${next} react-hooks/exhaustive-deps\n${next} no-alert`, ''], [`/* ${off} */\nconst a = 1;`, '']],
    ['code-standard rule 77: a key from the position or made while rendering is named, however it is written; one from the data, one kept between renders and a position said to be safe are not', 77,
      ['const A = () => <ul>{rows.map((r, i) => (\n <li key={i}>{r}</li>))}\n{rows.map((r) => <li key={Math.random()}>{r}</li>)}</ul>;', '2,3'],
      ...['`row-${i}`', "'r' + i", 'i.toString()', 'String(i)', 'uuid()', '`${r.id}-${Date.now()}`'].map((k) => [`const A = () => rows.map(function (r, i) { return <li key={${k}} />; });`, '1']),
      ['const a = Array.from({ length }, (_, i) => <li key={i} />);', '1'], ['const row = (r, i) => <li key={i} />;\nconst b = rows.map(row);', '1'], ["const a = rows.map((r, i) => React.createElement('li', { key: i }));", '1'],
      ['function A() { const out = []; for (let i = 0; i < 3; i++) out.push(<li key={i} />); return out; }', '1'], ['function A() {\n const k = uuid();\n return <a key={k} />; }', '3'],
      ['// TODO fix this one\nconst a = rows.map((r, i) => <li key={i} />);', '2'], ['const z = 1; // a fixed list of dots\nconst a = rows.map((r, i) => <li key={i} />);', '2'],
      ['const a = <ul>{rows.map((r, i) => <li key={r.id}>{i}</li>)}\n{rows.map(({ a, b }, i) => <li key={b}>{i}</li>)}\n{/* the weeks of a month never reorder */}\n{weeks.map((w, i) => <tr key={i} />)}</ul>;', ''],
      ['/* the dots of a pager,\n   never reordered */\nconst a = rows.map((r, i) => <li key={i} />);', ''], ['const n = xs.map((x, id) => id);\nconst b = rows.map((r) => { const { id } = r; return <li key={id} />; });', ''],
      ['function A() { const k = useMemo(() => uuid(), []); return <a key={k} />; }', ''],
      ['function A() {\n const add = () => set([...rows, <li key={nanoid()} />]);\n const row = (r) => <li key={nanoid()} />;\n return <ul onClick={() => add()}>{rows.map(row)}{row(1)}{rows.map((r) => <li key={nanoid()} />)}</ul>;\n}', '3,4'],
      ['class L { add() { set(<li key={nanoid()} />); }\n row() { return <li key={nanoid()} />; }\n render() { return this.row(); } }\nconst add = () => set(<li key={nanoid()} />);\nconst one = <li key={nanoid()} />;\nexport default () => <li key={nanoid()} />;\nconst M = memo((p) => <li key={nanoid()} />);', '2,6,7'],
      ['const O = observer(() => <li key={nanoid()} />);\nclass L {\n row(r) { return <li key={nanoid()} />; }\n add(r) { return <li key={nanoid()} />; }\n render() { on(this.add); return rows.map(this.row); } }', '1,3'],
      ['function observer(f) { return f; }\nconst o = observer(() => <li key={nanoid()} />);\nclass L {\n row(r) { return <li key={nanoid()} />; }\n render() { return <A s={rows$.pipe(map(this.row))} t={rows.map(show, this.row)} />; } }', '']],
    ['…a position beside a value the whole list shares is still the position; beside one of the row it is not', 77,
      ['function A({ rows }) {\n const id = useId();\n return rows.map((r, i) => <li key={`${id}-${i}`} />);\n}', '3'], ['const a = groups.map((g) =>\n g.rows.map((r, j) => <li key={`${g.id}-${j}`} />));', '2'],
      ['const P = make();\nconst a = rows.map((r, i) => <li key={P + i} />);', '2'], ['class A { render() { return rows.map((r, i) => <li key={`${this.id}-${i}`} />); } }', '1'],
      ['const a = rows.map((r, i) => <li key={`${i}-${r.id}`} />);', ''], ['const a = rows.map(({ id }, i) => <li key={`${id}-${i}`} />);', ''], ['const a = rows.map((r, i) => <li key={rows[i].id + i} />);', ''],
      ['const a = groups.map((g, i) => g.rows.map((r) => <li key={`${i}-${r.id}`} />));', ''], ['function A() { for (let i = 0; i < n; i++) { const row = rows[i]; out.push(<li key={`${row.id}-${i}`} />); } }', '']],
    ['code-standard rule 78: a control held with nothing to change it, or both held and free, is named; a handler, read-only, disabled, a spread and the value of a radio are not', 78,
      ["const a = <><input value={v} />\n<input type=\"checkbox\" checked={on} />\n<select value={v} defaultValue=\"a\" onChange={f} />\n<input value=\"x\" />\n<input value={v} readOnly={false} />\n<input value={v} style={{ ...s }} /></>;", '1,2,3,4,5,6'],
      ['const a = <><input value={v} onChange={(e) => set(e.target.value)} /><input value={v} readOnly /><input {...props} value={v} /><input type="radio" value={v} /><input defaultValue={v} /><input type="image" value="x" /><input value={v} disabled /><input value={undefined} /><input type={t} value={v} /></>;', '']],
    ['code-standard rule 79: markup joined from a value is named at every door into the page; a fixed string, an escaping tag and one that says why it is safe are not', 79,
      ["a.innerHTML = `<b>${name}</b>`;\na.insertAdjacentHTML('beforeend', '<b>' + name);\nconst x = <div dangerouslySetInnerHTML={{ __html: h }} />;\na.innerHTML = item.text;\na.innerHTML = '<b>X</b>'.replace('X', name);\na.innerHTML = '' || name;\na.setHTMLUnsafe(n);\ndocument.write(n);\nr.createContextualFragment(n);\nunsafeHTML(n);\nconst p = { dangerouslySetInnerHTML: { __html: n } };", '1,2,3,4,5,6,7,8,9,10,11'],
      ["a.innerHTML = '<b>x</b>'; a.innerHTML = ''; a.innerHTML = `<b>\n</b>`; a.innerHTML = html`<b>${name}</b>`; a.innerHTML = on ? '<b>a</b>' : '<b>b</b>';\n// a number of ours\na.innerHTML = `<b>${count}</b>`;\ntype P = { dangerouslySetInnerHTML?: { __html: string } };\nconst K = '<i></i>'; a.innerHTML = K; const q = <a dangerouslySetInnerHTML={undefined} />; stream.write(x);\nimport { html } from 'lit';", '']],
    ['…an `html` tag is trusted where it is imported by that name, never one the file makes, renames or declares nowhere', 79,
      ['import { svg } from "lit"; a.innerHTML = svg`<b>${x}</b>`;', ''], ["import html from 'htm'; a.innerHTML = html`<b>${x}</b>`;", ''],
      ['const html = String.raw;\na.innerHTML = html`<b>${x}</b>`;', '2'], ['a.innerHTML = html`<b>${x}</b>`;', '1'], ['const html = String.raw; a.innerHTML = html`<b>x</b>`;', ''], ["import { raw as html } from 'x';\na.innerHTML = html`<b>${x}</b>`;", '2'],
      ["import { html } from 'lit';\nfunction f(html) { a.innerHTML = html`<b>${x}</b>`; }", '2']],
  ];
  for (const [name, rule, ...asks] of cases) {
    const wrong = asks.map(([source, want, file, names]) => [want, lines(rule, source, file, names), source]).filter(([want, got]) => want !== got);
    for (const [want, got, source] of wrong) console.log(`want [${want}] got [${got}]: ${source}`);
    ok(name, !wrong.length);
  }
  ok('…a package runs React\'s rules when it carries the plugin and a script calls the linter, in one manifest or two, not on either alone',
    runsHooksLint([{ devDependencies: { 'eslint-config-next': '16' }, scripts: { lint: 'eslint .' } }]) && runsHooksLint([{ devDependencies: { 'eslint-config-react-app': '7' } }, { scripts: { lint: 'turbo run lint' } }])
    && !runsHooksLint([{ devDependencies: { 'eslint-plugin-react-hooks': '7' }, scripts: { test: 'x' } }]) && !runsHooksLint([{ scripts: { lint: 'eslint .' } }]));
  ok('code-standard rule 80: sheets that move and never ask about reduced motion are named; ones that ask, and ones that do not move, are not',
    ['.a { transition: opacity 0.2s }', '.a { transition: opacity var(--fast) }', '.a { animation-duration: 1s }', 'html { scroll-behavior: smooth }', '@view-transition { navigation: auto }'].every((css) => L.motionUnasked(css))
    && !L.motionUnasked('.a { transition: opacity 0.2s }\n@media (prefers-reduced-motion: reduce) { * { transition: none } }')
    && ['.a { transition: none }', '.a { transition: 0ms; animation-duration: 0.0s }', '.a { transition-property: opacity }'].every((css) => !L.motionUnasked(css)));
  // the runner: a project with an element and a page in React is judged on each, and one with neither is said not run
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'styles-components-'));
  fs.mkdirSync(path.join(dir, 'src'));
  for (const [file, text] of [
    ['src/tabs.js', "class DsTabs extends HTMLElement {}\ncustomElements.define('ds-tabs', DsTabs);\n"],
    ['src/list.tsx', 'export const List = ({ rows }) => rows.map((r, i) => <li key={i}>{r}</li>);\n'],
    ['src/broken.ts', 'const = ;\n'], ['src/page.astro', '<p set:html={x} />\n'],
    ['src/a.scss', '// prefers-reduced-motion\n.a { transition: opacity 0.2s }\n'],
    ['styles.json', JSON.stringify({ styles: { sources: ['src'], markup: ['src'] } })],
    ['bare.json', JSON.stringify({ styles: { sources: ['none'] } })],
  ]) fs.writeFileSync(path.join(dir, file), text);
  const check = fileURLToPath(new URL('./check.mjs', import.meta.url));
  const run = (file) => spawnSync(process.execPath, [check, '--config', path.join(dir, file)], { encoding: 'utf8' }).stdout;
  const judged = run('styles.json'), bare = run('bare.json');
  fs.rmSync(dir, { recursive: true, force: true });
  ok('check.mjs: an element, a key, a package with no React lint and a sheet asking only in a comment are each named; what was not read is said, and with nothing to read the gates say not run',
    /rule 71\) — 1 .*broken\.ts.*\n\s+src\/tabs\.js:2/.test(judged) && /rule 77\) — 1 .*\n\s+src\/list\.tsx:1/.test(judged) && /rule 76\) — 1 .*\n\s+package\.json/.test(judged) && /rule 80\) — 1/.test(judged)
    && /rule 79\) \(1 page file\(s\) not read/.test(judged) && [71, 72, 73, 74, 75, 76, 77, 78, 79, 80].every((r) => new RegExp(`note  .*rule ${r}\\) not run`).test(bare)), judged + bare);
}
console.log(`${n}/${n} passed`);
