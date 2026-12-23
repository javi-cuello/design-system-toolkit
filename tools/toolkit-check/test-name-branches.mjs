// node --test tools/toolkit-check/test-name-branches.mjs — a converter's branch on a design's name is counted (toolkit-standard §D 0, D), and data compared with data is not.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { branchesOf } from './name-branches.mjs';

const SCRIPT = fileURLToPath(new URL('./name-branches.mjs', import.meta.url));
const each = (n, list) => { for (const q of list) assert.equal(branchesOf(q).length, n, q); };

test('each way a word written in the code is asked of a name is one branch', () => {
  each(1, ["if (layer.name === 'Label') a()", "if ('Label' != n.name) a()", '/icon/i.test(n.name)', '/icon/.exec(c.component)', 'n.name.match(/icon/)', "['Hover', 'Focus'].includes(ctx.state)", "new Set(['Hover']).has(ctx.state)",
    "const PART = new Set(['Hover']); PART.has(ctx.state)", "n.name.startsWith('Icon')", "n.name.includes('Icon')", "n.name.indexOf('Icon') === 0", "switch (p.name) { case 'Size': a() }", "const KIND = { Button: 'button' }; KIND[c.name]", "const WORD = 'Label'; n.name === WORD", "const RE = /icon/i; RE.test(n.name)"]);
});
test('a name is followed through consts, text calls, a list walked and a call in the same file', () => {
  each(1, ["const a = n.name.trim().toLowerCase(); a === 'label'", "names.filter((x) => /icon/.test(x.name))", "p.options.some((o) => /photo/i.test(o))", "for (const s of n.name.split('/')) if (s === 'Icon') a()", "layers.map((l) => l.name).find((x) => x === 'Icon')",
    "function f(x) { return /icon/.test(x); } f(n.name)", "const low = (s) => String(s || '').toLowerCase(); low(c.component) === 'button'", "function f(opts) { return opts.some((x) => x === 'Hover'); } f(p.options)"]);
});
test("kb-facts' kindOf is a branch by name, another function of that name is not", () => {
  each(1, ["import { kindOf } from '../shared/kb-facts.mjs'; kindOf(c.name, b)", "import { kindOf as k } from '../shared/kb-facts.mjs'; k(x)"]);
  each(0, ["const kindOf = (v) => typeof v; kindOf(3)", "import { kindOf } from '../shared/kb-facts.mjs'; const f = (kindOf) => kindOf(3)"]);
});
test('data against data, a mark, a value and what is no name of the design are none', () => {
  each(0, ["n.name === want", "n.name === row.name", "settings.names.includes(n.name)", "/^_/.test(n.name)", "n.name.startsWith('$root')", "n.layer === '$root'", "/^(true|false)$/i.test(p.options[0])", "/^rgb\\(/.test(n.name)", "n.type === 'TEXT'", "layer.type === 'Label'", "/inset/.test(layer)", "el.tagName === 'DIV'", "x.constructor.name === 'CSSRule'",
    "t.type.name === 'number'", "a.playState === 'idle'", "for (const e of readdirSync(d)) if (e.name === 'dist') a()", "const name = 3; name === 'Label'", "// n.name === 'Label'", "say(\"n.name === 'Label'\")"]);
});

test('a name the file itself gives to a node it makes is its own, and no other name is', () => {
  each(0, ["const S = 'Scratch'; pages.find((p) => p.name === S) || Object.assign(figma.createPage(), { name: S })", "const f = figma.createFrame(); f.name = 'Tmp'; if (n.name === 'Tmp') a()", "let t = find(); if (!t) { t = figma.createPage(); t.name = 'Tmp'; } if (n.name !== 'Tmp') a()"]);
  each(1, ["n.name === 'Label'; n.name = 'Label'", "const l = find(); l.name = 'Label'; if (n.name === 'Label') a()", "const f = figma.createFrame(); f.name = 'Tmp'; if (n.name === 'Label') a()", "const f = figma.createFrame(); f.name = 'Tmp'; /tmp/i.test(n.name)",
    "Object.assign(find(), { name: 'Label' }); n.name === 'Label'", "const f = figma.createFrame(); f.name = want; if (n.name === 'Label') a()", "{ const f = figma.createFrame(); } { const f = find(); f.name = 'Label'; } n.name === 'Label'"]);
});

const run = (root, ...more) => { const r = spawnSync('node', [SCRIPT, '--count', '--root', root, ...more], { encoding: 'utf8' }); return { ...r, last: r.stdout.trim().split('\n').pop() }; };
const tree = (list, files) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'name-branches-'));
  for (const [f, text] of Object.entries({ 'tools/toolkit-check/translators.json': JSON.stringify(list), ...files })) { fs.mkdirSync(path.join(root, path.dirname(f)), { recursive: true }); fs.writeFileSync(path.join(root, f), text); }
  return root;
};
test('every converter and its parts are read, one that is gone is counted, and no list is no count', () => {
  const list = { translators: [{ path: 'a.mjs' }, { path: 'gone.mjs' }], not: [{ reason: 'part of a.mjs, declared above with the gap tests of the whole', paths: ['part.mjs'] }, { reason: 'copies a file', paths: ['other.mjs'] }] };
  const q = "n.name === 'Label';\n", root = tree(list, { 'a.mjs': 'a()', 'part.mjs': q + q, 'other.mjs': q }), empty = tree({ translators: [], not: [] }, {});
  try {
    assert.match(run(root).stdout, /^3 of 5\b/m);
    const items = JSON.parse(run(root, '--items').stdout); assert.equal((items.items || items).filter((i) => i.bad && i.file === 'part.mjs').length, 2, 'the same text twice is two');
    assert.notEqual(run(empty).status, 0);
  } finally { for (const r of [root, empty]) fs.rmSync(r, { recursive: true, force: true }); }
});
