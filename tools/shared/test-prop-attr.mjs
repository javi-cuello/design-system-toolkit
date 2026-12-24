#!/usr/bin/env node
// tools/shared/prop-attr.mjs: a prop's name as its attribute, the one rule to-code styles by and parity reads.
// Run: node tools/shared/test-prop-attr.mjs
import assert from 'node:assert/strict';
import { F, doc } from '../parity/adapt-fixtures.mjs';
import { namer } from '../component-contract/to-code.mjs';
import { attrWords, propAttr } from './prop-attr.mjs';
import { htmlNames } from './web-names.mjs';

let n = 0;
const ok = (name, cond, wrong = []) => { n++; assert.ok(cond, name); assert.deepEqual(wrong, [], name); console.log('ok', name); };

ok('a Figma name and the contract key camelCased from it give the same words',
  attrWords('Show icon') === 'show-icon' && attrWords('showIcon') === 'show-icon' && attrWords('Icon (16)') === 'icon-16' && attrWords('  Size ') === 'size' && attrWords('DIsabled') === 'disabled');
ok('class naming: every prop a data- attribute', propAttr('Size', { kind: 'class' }) === 'data-size' && propAttr('tone', { kind: 'class', prefix: 'ds-' }) === 'data-tone');
ok('element naming: the prop\'s own attribute, unless an HTML or ARIA attribute already has the name',
  propAttr('tone', { kind: 'element' }) === 'tone' && propAttr('Size', { kind: 'element' }) === 'data-size' && propAttr('role', { kind: 'element' }) === 'data-role' && propAttr('disabled', { kind: 'element' }) === 'data-disabled');
ok('element naming: an attribute HTML has on one element alone (type, value) is taken too, as a browser\'s own list says, not one kept here',
  ['type', 'value', 'checked', 'label'].every((x) => propAttr(x, { kind: 'element' }) === `data-${x}`));
ok('element naming: an ARIA attribute\'s name, any of them, is a data- attribute, never the element\'s own ARIA (S2 F45)',
  propAttr('Aria label', { kind: 'element' }) === 'data-aria-label' && propAttr('ariaCurrent', { kind: 'element' }) === 'data-aria-current' && propAttr('Area', { kind: 'element' }) === 'area');
ok('no naming, markup written by hand: the words alone', propAttr('Show icon', null) === 'show-icon' && propAttr('Size') === 'size');
// one owner: what either side writes is the rule's own answer, asked of every attribute name HTML publishes and of names as Figma and a contract spell them
const NAMES = [...new Set([...htmlNames().global, ...Object.values(htmlNames().elements).flat(), 'role', 'tone', 'showIcon', 'Show icon', 'Icon (16)', 'Aria label', 'ariaCurrent'])];
const NAMINGS = [{ kind: 'class', prefix: 'ds-' }, { kind: 'element', prefix: 'ds-' }];
const notThe = (naming, of) => NAMES.filter((k) => of(k) !== propAttr(k, naming)).map((k) => `${naming ? naming.kind : 'none'} ${k}: ${of(k)}`);
const parityWrites = (attrNaming) => (k) => doc(F({ children: [{ name: 'Nav', type: 'INSTANCE', instanceOf: 'Button / lg', w: 10, h: 10, sizing: 'HUG/HUG', props: { [k]: 'Large' } }] }), 'Nav', { Nav: '.n' }, { parity: { props: { rename: {} } }, attrNaming })
  .assertions.filter((x) => x.prop.startsWith('-attr:')).map((x) => x.prop.slice(6)).join();
ok('to-code writes for every name the attribute propAttr gives', NAMES.length > 100, NAMINGS.flatMap((naming) => notThe(naming, namer('nav', naming).attr)));
ok('parity asks for every name the attribute propAttr gives, where markup is written by hand too', true, [...NAMINGS, undefined].flatMap((naming) => notThe(naming, parityWrites(naming))));
console.log(`${n}/${n} passed`);
