#!/usr/bin/env node
// node tools/round-trip/test-make.mjs — the React writer names each attribute as react-dom spells it, and refuses one it does not settle.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { REACT_STANDARD_NAMES, jsxName } from './write/make.mjs';

let n = 0;
const ok = (name, got, want) => { n++; assert.equal(got, want, name); console.log('ok', name); };
ok('tabindex on a button is tabIndex', jsxName('tabindex', 'button'), 'tabIndex');
ok('readonly on an input is readOnly', jsxName('readonly', 'input'), 'readOnly');
ok('class is className, for is htmlFor', `${jsxName('class', 'div')} ${jsxName('for', 'label')}`, 'className htmlFor');
ok('a hyphen is camelCased: stroke-width on a path', jsxName('stroke-width', 'path'), 'strokeWidth');
ok('a colon is camelCased: xlink:href on a use', jsxName('xlink:href', 'use'), 'xlinkHref');
ok('aria-* and data-* keep their hyphens', `${jsxName('aria-hidden', 'svg')} ${jsxName('data-size', 'button')}`, 'aria-hidden data-size');
ok('an SVG one-word name stays as SVG spells it', `${jsxName('viewBox', 'svg')} ${jsxName('fill', 'svg')} ${jsxName('d', 'path')}`, 'viewBox fill d');
ok('a custom element takes its attributes as written', jsxName('stroke-width', 'my-icon'), 'stroke-width');
ok('charset on a meta is charSet', jsxName('charset', 'meta'), 'charSet');
ok('formenctype on a button is formEncType', jsxName('formenctype', 'button'), 'formEncType');
ok('colspan on a td is colSpan', jsxName('colspan', 'td'), 'colSpan');
ok('panose-1 is panose1, as the table says, not camelCased', jsxName('panose-1', 'svg'), 'panose1');
ok('a one-word HTML name react-dom does not settle is refused, not passed through', jsxName('dirname', 'input'), null);

/* The installed react-dom's possibleStandardNames, read from its development build: the tool's list is its values, and
   every key resolves to its value, so an upgrade that moves the table fails here rather than drifting. */
const dir = path.join(import.meta.dirname, 'node_modules', 'react-dom'); // the folder's own install, pinned in package.json
/* Without React installed (a fresh checkout: `pnpm install` in tools/round-trip) the two drift cases say "not checked",
   as m1-button's React leg does; the rest run on the tool's own list. */
const DEV = path.join(dir, 'cjs', 'react-dom-client.development.js');
if (!fs.existsSync(DEV)) console.log("not checked: react-dom not installed, so the list is not diffed against it");
else {
  const dev = fs.readFileSync(DEV, 'utf8');
  const from = dev.indexOf('possibleStandardNames = {');
  assert.ok(from > 0, "react-dom's development build holds possibleStandardNames");
  const open = dev.indexOf('{', from);
  const table = new Function(`return ${dev.slice(open, dev.indexOf('\n      }', open) + 8)}`)();
  ok("the tool's list is the installed react-dom's possibleStandardNames values",
    JSON.stringify(REACT_STANDARD_NAMES), JSON.stringify([...new Set(Object.values(table))]));
  ok('every possibleStandardNames key resolves to its value',
    JSON.stringify(Object.entries(table).filter(([k, v]) => jsxName(k, 'div') !== v)), '[]');
}
console.log(`test-make: ${n} cases hold`);
