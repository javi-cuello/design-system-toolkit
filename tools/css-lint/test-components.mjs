#!/usr/bin/env node
// tools/css-lint/components.mjs: what counts as a component's wrapper when a key is judged (code-standard rule 77). The
// rest of the module is asked in test-lint.mjs. Run by bin/check.
import assert from 'node:assert/strict';
import { readScript } from './components.mjs';

let n = 0;
const ok = (name, cases) => {
  n++;
  for (const [source, want] of cases) { const got = readScript(source, 'a.jsx').judge().faults[77].map((x) => x.loc?.start.line ?? x).join(); assert.equal(got, want, `${name}\n${source}`); }
  console.log('ok', name);
};
const KEY = '(() => rows.map((r) => <li key={nanoid()}>{r}</li>));';

ok('a wrapper called on an object is a component\'s only where the object is imported: an event bus\'s own is none', [
  [`export const x = bus.observer${KEY}`, ''],
  [`const bus = makeBus();\nexport const x = bus.observer${KEY}`, ''],
  [`import { makeBus } from './bus';\nfunction f(React) { return React.memo${KEY} }`, ''],
  [`import React from 'react';\nexport const x = React.memo${KEY}`, '2'],
  [`import * as mobx from 'mobx-react-lite';\nexport const x = mobx.observer${KEY}`, '2'],
  [`const React = require('react');\nexport const x = React.memo${KEY}`, '2'],
  [`export const x = React.memo${KEY}`, '1'], // the global a page's own script tag leaves
]);
ok('a wrapper taken out of an object by its name is a component\'s only where that object is imported, under whatever name it is kept', [
  [`const bus = makeBus();\nconst { observer } = bus;\nexport const x = observer${KEY}`, ''],
  [`const { on: memo } = makeBus();\nexport const x = memo${KEY}`, ''],
  [`const { events: { observer = none } } = app;\nexport const x = observer${KEY}`, ''],
  [`import React from 'react';\nconst { memo } = React;\nexport const x = memo${KEY}`, '3'],
  [`const { forwardRef: ref } = require('react');\nexport const x = ref${KEY}`, '2'],
  [`const { observer } = await import('mobx-react-lite');\nexport const x = observer${KEY}`, '2'],
  [`import { observer } from 'mobx-react-lite';\nexport const x = observer${KEY}`, '2'],
]);
ok('the object is followed to where it comes from: the window\'s own React and what an import holds are another file\'s, a part of an object of the file is not', [
  [`const { memo } = window.React;\nexport const x = memo${KEY}`, '2'],
  [`export const x = window.React.memo${KEY}`, '1'],
  [`const { React: { memo } } = globalThis;\nexport const x = memo${KEY}`, '2'],
  [`const R = self.React, { memo } = R;\nexport const x = memo${KEY}`, '2'],
  [`import * as lib from 'lib';\nexport const x = lib.react.memo${KEY}`, '2'],
  [`import lib from 'lib';\nconst { react: { memo } } = lib;\nexport const x = memo${KEY}`, '3'],
  [`export const x = require('react').default.memo${KEY}`, '1'],
  [`const { memo } = app.React;\nexport const x = memo${KEY}`, ''],
  [`const { observer } = window.bus;\nexport const x = observer${KEY}`, ''],
  [`const app = { bus: makeBus() };\nexport const x = app.bus.observer${KEY}`, ''],
  [`function f(window) { const { memo } = window.React; return memo${KEY} }`, ''],
]);
ok('a function of the file that hands its argument to a wrapper is one; one that does not is none, whatever its name', [
  [`import React from 'react';\nfunction forwardRef(r) { return React.forwardRef(r); }\nexport const x = forwardRef${KEY}`, '3'],
  [`import { observer } from 'mobx-react-lite';\nconst seen = (name, c) => { const o = observer(c); o.displayName = name; return o; };\nexport const x = seen('X', ${KEY.slice(1)}`, '3'],
  [`import { memo } from 'react';\nconst inner = (c) => memo(c), outer = (c) => inner(c);\nexport const x = outer${KEY}`, '3'],
  [`import { memo } from 'react';\nfunction observer(f, c) { memo(c); return f; }\nexport const x = observer${KEY}`, ''],
  [`function memo(f) { return memo(f); }\nexport const x = memo${KEY}`, ''],
]);
console.log(`${n}/${n} passed`);
