#!/usr/bin/env node
// tools/shared/web-names.mjs: what the web platform and each framework keep of names, read from published data.
// Run: node tools/shared/test-web-names.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { HTML_BOOLEAN } from '../component-contract/from-code-looks.mjs';
import { VOID, booleans, handlers, handlersFrom, clashOf, takes, isBoolean, isElement, htmlNames, cssWide, CSS_WIDE, FRAMEWORK_NAMES, HTML_SOURCES, htmlNamesJson } from './web-names.mjs';

let n = 0;
const ok = (name, cond, got = '') => { n++; assert.ok(cond, `${name}${got && `: ${got}`}`); console.log('ok', name); };
const same = (name, got, want) => { n++; assert.deepEqual(got, want, name); console.log('ok', name); };
const said = (...a) => { const c = clashOf(...a); return c && `${c.of} ${c.name} on ${c.on}`; };

same('type is a button\'s and an input\'s own, and no attribute of a div or a span', ['button', 'input', 'div', 'span'].map((e) => said('type', e)), ['HTML type on button', 'HTML type on input', null, null]);
same('title, role and an aria- name are every element\'s; ariaLabel, no attribute as written, is not', ['title', 'role', 'aria-label', 'ariaLabel'].map((x) => said(x, 'div')), ['HTML title on div', 'ARIA role on div', 'ARIA aria-label on div', null]);
same('size and placeholder are an input\'s, not a button\'s nor a div\'s', ['input', 'button', 'div'].flatMap((e) => [said('size', e), said('placeholder', e)]), ['HTML size on input', 'HTML placeholder on input', null, null, null, null]);
same('a custom element: any attribute HTML has anywhere, and no name it has nowhere', [said('type', 'x-tag'), said('size', 'x-tag'), said('tone', 'x-tag')], ['HTML type on x-tag', 'HTML size on x-tag', null]);
same('React keeps key and ref on any element; its spelling of an attribute is that attribute', [said('key', 'div', 'react'), said('ref', 'div', 'react'), said('className', 'div', 'react'), said('tabIndex', 'div', 'react'), said('key', 'div')], ['React key on div', 'React ref on div', 'HTML class on div', 'HTML tabindex on div', null]);
same('children is React\'s, but for the prop that is the content', [said('children', 'div', 'react'), clashOf('children', 'div', 'react', { content: true })], ['React children on div', null]);
same('Kirby keeps page and slots; React does not', [said('page', 'div', 'kirby'), said('slots', 'div', 'kirby'), said('page', 'div', 'react')], ['Kirby page on div', 'Kirby slots on div', null]);
same('a word JavaScript alone reserves is no clash on a div', [said('new', 'div', 'react'), said('default', 'div', 'react')], [null, null]);
assert.throws(() => clashOf('type', 'buton'), /no HTML element/); assert.throws(() => clashOf('type', 'div', 'none-such'), /no entry/);
ok('an element HTML has not, and a framework with no entry, are refused, never read as no clash', true);
ok('takes, isBoolean and isElement', takes('button', 'disabled') && !takes('div', 'disabled') && takes('div', 'hidden') && isBoolean('checked') && isBoolean('hidden') && !isBoolean('type') && isElement('dialog') && !isElement('dialogue'));
{ const plain = cssWide(), more = cssWide(['none'], ['revert']);
  ok('cssWide: the published words in any case, and a caller\'s own beside or without', CSS_WIDE.length > 0 && CSS_WIDE.every(plain) && plain(' Inherit ') && !plain('none') && more('none') && !more('revert')); }
ok('the subsets held by hand name nothing the published lists lack: the void elements, and the yes-or-no attributes a reading of code takes as off when absent', [...VOID].every(isElement) && [...HTML_BOOLEAN].every((a) => booleans().includes(a)));

ok('the handlers are every one React types on every element, a paste as a click; a single element\'s own (a dialog\'s onClose) and a component\'s (onPress) are none', ['onPaste', 'onClick', 'onToggle', 'onSelect', 'onPasteCapture'].every((x) => handlers().includes(x)) && !['onClose', 'onCancel', 'onResize', 'onPress', 'children'].some((x) => handlers().includes(x)));
{ const types = '    interface AriaAttributes {\n        onNever?: X;\n    }\n    interface DOMAttributes<T> {\n        children?: X;\n        inner?: {\n            __html: string;\n        } | undefined;\n        // onSaid?: a comment\n        onPaste?: H<T> | undefined;\n        onCut?: H<T> | undefined;\n    }\n    interface Dialog<T> {\n        onClose?: H<T>;\n    }\n';
  same('they are read from DOMAttributes alone, past what it nests', handlersFrom(types), ['onCut', 'onPaste']);
  assert.throws(() => handlersFrom(types.replace('DOMAttributes', 'Other')), /no DOMAttributes/); }

// the data is what the pins say
const pins = JSON.parse(fs.readFileSync(new URL('../ui-check/vendor/package.json', import.meta.url), 'utf8')).devDependencies, from = Object.entries(htmlNames().packages);
ok('html-names.json was made at the versions vendor/package.json pins (Dependabot bumps it there; web-names.mjs --from remakes the file)', from.length === 4 && from.every(([k, v]) => pins[k] === v), JSON.stringify({ made: htmlNames().packages, pins }));
// …and it is made again whole from the packages' files, kept in vendor/html-names/ (sources.json: each one's release and the day)
const kept = (f) => fs.readFileSync(new URL(`../ui-check/vendor/html-names/${f}`, import.meta.url), 'utf8'), texts = Object.fromEntries(Object.entries(HTML_SOURCES).map(([k, s]) => [k, kept(s.as)])), made = JSON.parse(kept('sources.json'));
ok('html-names.json is what the published files say', htmlNamesJson(texts, made) === fs.readFileSync(new URL('../ui-check/vendor/html-names.json', import.meta.url), 'utf8'));
{ const other = (k, a, b) => { assert.ok(texts[k].includes(a), `${k} holds ${a}`); return JSON.parse(htmlNamesJson({ ...texts, [k]: texts[k].replace(a, b) }, made)); };
  same('a word changed in any of the four files changes the table', [other('html-element-attributes', "'accesskey'", "'newkey'").global.includes('newkey'), other('html-tag-names', "'abbr'", "'newtag'").names.includes('newtag'), other('property-information', 'checked: boolean', 'checked: null').boolean.includes('checked'), other('@types/react', 'onPaste?:', 'onNew?:').handlers.includes('onNew')], [true, true, false, true]);
  assert.throws(() => other('property-information', 'checked: boolean', 'checked: flag()'), /not one this reads/); assert.throws(() => other('property-information', "classname: 'class'", "'classname': 'class'"), /not one this reads/); assert.throws(() => other('@types/react', 'onPaste?:', 'readonly onPaste?:'), /not one this reads/); assert.throws(() => other('html-tag-names', "'abbr'", 'more()'), SyntaxError);
  // (two members on one line; and one after a comment that opens another kind of comment, which closes nothing: read as it stands)
  assert.throws(() => other('@types/react', '        onPaste?:', '        onNew?: X<T> | undefined; onPaste?:'), /not one this reads/);
  same('a comment that holds the start of another comment, or of an object, hides no member after it', [other('@types/react', '        onPaste?:', '        // {/*\n        onNew?: X<T> | undefined;\n        /** one } */\n        onPaste?:').handlers.filter((h) => /^on(New|Paste)$/.test(h)), other('property-information', '    checked: boolean', '    // /*\n    checked: boolean').boolean.includes('checked')], [['onNew', 'onPaste'], true]);
  ok('a line of theirs in a shape this does not read is refused, never left out', true); }
ok('each framework\'s names say the pages they are read from and when', Object.entries(FRAMEWORK_NAMES).filter(([k]) => k !== '_note').every(([, f]) => f.source.length && f.source.every((u) => u.startsWith('https://')) && f.date));
console.log(`${n}/${n} passed`);
