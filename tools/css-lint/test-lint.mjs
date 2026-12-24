#!/usr/bin/env node
// tools/css-lint/lint.mjs: each gate fed a violation, watched to fire, and fed
// the shape it must allow (code-standard rule 41). Run by bin/check.
import assert from 'node:assert/strict';
import * as L from './lint.mjs';
import * as C from './components.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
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

ok('code-standard rule 17: an element a script hides, by class or as a custom element, needs [hidden] to beat its display',
  JSON.stringify(L.hiddenByScript('<div className="ds-x__step" hidden={n !== 1}>\n<input type="hidden" name="a" />\n<p className={`ds-z ${more}`} hidden>', BEM)) === '["ds-x__step","ds-z"]'
  && JSON.stringify(L.unhidden(['ds-x__step', 'ds-z'], L.parse('@layer a { .ds-x__step { display: flex } .ds-x__step[hidden] { display: none } .ds-z { display: grid } }').rules)) === '["ds-z"]'
  && L.unhidden(['ds-z'], L.parse('@layer base { [hidden] { display: none } }').rules).length === 0
  && JSON.stringify(L.hiddenByScript('<ds-error-message hidden>\n<ds-tag>', EL)) === '["ds-error-message"]'
  && L.unhidden(['ds-error-message'], L.parse('@layer c{ds-error-message[hidden]{display:none}}').rules).length === 0);

ok('code-standard rule 17: a line where a script sets `hidden` is read, never one that reads it; only a global rule answers for it',
  JSON.stringify(L.scriptHides("note.hidden = false;\nif (a.hidden === b) {}\nel.toggleAttribute('hidden', x)\nel.setAttribute(\"hidden\", '')\nel.removeAttribute('hidden')")) === '[1,3,4]'
  && L.hiddenGlobally(L.parse('@layer b{[hidden]{display:none !important}}').rules)
  && !L.hiddenGlobally(L.parse('.ds-x[hidden]{display:none}').rules));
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
  && L.unhidden(['ds-z'], L.parse('@layer b{[hidden]{display:none !important}}').rules).length === 0);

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
  ok('…a block comment still blanks, and a // inside a string or a url stays', L.blankComments('a /* x */ b // c\nurl(http://x) "//y"').replace(/\s+/g, ' ').trim() === 'a b url(http://x) "//y"', JSON.stringify(L.blankComments('a /* x */ b // c\nurl(http://x) "//y"')));
}

// tools/css-lint/components.mjs, code-standard rules 71 to 80: a violation, then the shape each must allow
{
  const el = (body) => `class DsTabs extends HTMLElement {\n${body}\n}`;
  const at = (found) => found.join();
  ok('code-standard rule 71: a define with no guard is named, by call and by decorator; one that asks the registry first is not',
    at(C.unguardedDefine("// customElements.get\ncustomElements.define('ds-tabs', DsTabs);")) === '2' && at(C.unguardedDefine("@customElement('ds-tabs')")) === '1'
    && at(C.unguardedDefine("if (!customElements.get('ds-tabs')) customElements.define('ds-tabs', DsTabs);")) === '');
  ok('code-standard rule 72: a constructor that reads an attribute or writes children is named; its shadow root, a listener that runs later, and another class are not',
    at(C.busyConstructor(el("constructor() {\n super();\n this.size = this.getAttribute('size');\n this.innerHTML = '';\n}"))) === '4,5'
    && at(C.busyConstructor(el("constructor() {\n super();\n this.attachShadow({ mode: 'open' }).innerHTML = '<slot></slot>';\n this.addEventListener('click', () => { this.setAttribute('open', ''); });\n this.f = () => this.children;\n}\nconnectedCallback() { this.innerHTML = ''; }"))) === ''
    && at(C.busyConstructor("class Store extends EventTarget { constructor() { super(); this.children = []; } }")) === '');
  ok('code-standard rule 73: a boolean read or written as a word is named; presence, an ARIA state, a data hook and draggable are not',
    at(C.booleanAsWord("this.getAttribute('selected') === 'true';\nthis.setAttribute('open', 'false');\nthis.setAttribute('open', String(!this.open));")) === '1,2,3'
    && at(C.booleanAsWord("this.hasAttribute('selected'); this.toggleAttribute('open', on);\nb.setAttribute('aria-expanded', 'true'); b.getAttribute('data-on') === 'true'; b.setAttribute('draggable', 'true');")) === '');
  ok('code-standard rule 74: a listener on the document with no removal is named, in an element and in an effect; a removed one, a signal, once, and a script of the page are not',
    at(C.leftListeners(el("connectedCallback() {\n document.addEventListener('keydown', this.k);\n}"))) === '3'
    && at(C.leftListeners("useEffect(() => {\n window.addEventListener('resize', f);\n window.removeEventListener('scroll', f);\n}, []);")) === '2'
    && at(C.leftListeners(el("connectedCallback() {\n document.addEventListener('keydown', this.k);\n window.addEventListener('a', f, { signal });\n window.addEventListener('b', f, { once: true });\n}\ndisconnectedCallback() { document.removeEventListener('keydown', this.k); }"))) === ''
    && at(C.leftListeners("document.addEventListener('click', f);")) === '');
  ok('code-standard rule 75: an event that says nothing of bubbling is named, and in a shadow root one that says nothing of composed; one that says it is not',
    at(C.silentEvents(el("a() {\n this.dispatchEvent(new CustomEvent('ds-open', { detail: { n: 1 } }));\n}"))) === '3'
    && at(C.silentEvents(el("a() {\n this.attachShadow({ mode: 'open' });\n this.dispatchEvent(new CustomEvent('ds-open', { bubbles: true }));\n}"))) === '4'
    && at(C.silentEvents(el("a() { this.dispatchEvent(new CustomEvent('ds-open', { bubbles: true, detail: f(1) })); }"))) === '');
  const off = ['// eslint', 'disable', 'next', 'line'].join('-');
  ok('code-standard rule 76: a React lint rule switched off with no reason is named; a reason after two dashes or on the line above, and a rule of another plugin, are not',
    at(C.hooksLintOff(`${off} react-hooks/exhaustive-deps\n}, []);`)) === '1'
    && at(C.hooksLintOff(`${off} react-hooks/exhaustive-deps -- once, on mount\n// Once, on mount.\n${off} react-hooks/exhaustive-deps\n${off} no-alert`)) === '');
  ok('…a package runs them when it carries the plugin and a script calls the linter, not on either alone',
    C.runsHooksLint({ devDependencies: { 'eslint-config-next': '16' }, scripts: { lint: 'eslint .' } })
    && !C.runsHooksLint({ devDependencies: { 'eslint-plugin-react-hooks': '7' }, scripts: { test: 'x' } }) && !C.runsHooksLint({ scripts: { lint: 'eslint .' } }));
  ok('code-standard rule 77: a key from the position or made while rendering is named; one from the data, and a position said to be safe, are not',
    at(C.keyFromPosition('{rows.map((r, i) => (\n <li key={i}>{r}</li>))}\n{rows.map((r) => <li key={Math.random()}>{r}</li>)}')) === '2,3'
    && at(C.keyFromPosition('{rows.map((r, i) => <li key={r.id}>{i}</li>)}\n{rows.map(({ a, b }, i) => <li key={b}>{i}</li>)}\n{/* the weeks of a month never reorder */}\n{weeks.map((w, i) => <tr key={i} />)}')) === '');
  ok('code-standard rule 78: a control held with no handler, or both held and free, is named; a handler, read-only, a spread and the value of a radio are not',
    at(C.stuckControls('<input value={v} />\n<input type="checkbox" checked={on} />\n<select value={v} defaultValue="a" onChange={f}>')) === '1,2,3'
    && at(C.stuckControls('<input value={v} onChange={(e) => set(e.target.value)} />\n<input value={v} readOnly />\n<input {...props} value={v} />\n<input type="radio" value={v} />\n<input defaultValue={v} />')) === '');
  ok('code-standard rule 79: markup joined from a value and the raw HTML prop are named; a fixed string, an escaping tag and one that says why it is safe are not',
    at(C.rawMarkup("a.innerHTML = `<b>${name}</b>`;\na.insertAdjacentHTML('beforeend', '<b>' + name);\n<div dangerouslySetInnerHTML={{ __html: h }} />\na.innerHTML = item.text;")) === '1,2,3,4'
    && at(C.rawMarkup("a.innerHTML = '<b>x</b>';\na.innerHTML = '';\na.innerHTML = `<b>\n</b>`;\na.innerHTML = html`<b>${name}</b>`;\n// a number of ours\na.innerHTML = `<b>${count}</b>`;\n")) === '');
  ok('code-standard rule 80: sheets that move and never ask about reduced motion are named; ones that ask, and ones that do not move, are not',
    C.motionUnasked('.a { transition: opacity 0.2s }') && !C.motionUnasked('.a { transition: opacity 0.2s }\n@media (prefers-reduced-motion: reduce) { * { transition: none } }')
    && !C.motionUnasked('.a { transition: none }\n/* animation: spin 1s */'));
  // the runner: a project with an element and a page in React is judged on each, and one with neither is said not run
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'styles-components-'));
  fs.mkdirSync(path.join(dir, 'src'));
  fs.writeFileSync(path.join(dir, 'src', 'tabs.js'), "class DsTabs extends HTMLElement {}\ncustomElements.define('ds-tabs', DsTabs);\n");
  fs.writeFileSync(path.join(dir, 'src', 'list.tsx'), 'export const List = ({ rows }) => rows.map((r, i) => <li key={i}>{r}</li>);\n');
  fs.writeFileSync(path.join(dir, 'styles.json'), JSON.stringify({ styles: { sources: ['src'], markup: ['src'] } }));
  fs.writeFileSync(path.join(dir, 'bare.json'), JSON.stringify({ styles: { sources: ['src'] } }));
  const check = fileURLToPath(new URL('./check.mjs', import.meta.url));
  const run = (file) => spawnSync(process.execPath, [check, '--config', path.join(dir, file)], { encoding: 'utf8' }).stdout;
  const judged = run('styles.json'), bare = run('bare.json');
  fs.rmSync(dir, { recursive: true, force: true });
  ok('check.mjs: an element, a key and a package with no React lint are each named by file; with no markup named the gates say not run',
    /rule 71\) — 1\n\s+src\/tabs\.js:2/.test(judged) && /rule 77\) — 1\n\s+src\/list\.tsx:1/.test(judged) && /rule 76\) — 1\n\s+package\.json/.test(judged)
    && [71, 72, 73, 74, 75, 76, 77, 78, 79].every((r) => new RegExp(`note  .*rule ${r}\\) not run`).test(bare)));
}
console.log(`${n}/${n} passed`);
