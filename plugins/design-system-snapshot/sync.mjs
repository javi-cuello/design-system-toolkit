#!/usr/bin/env node
/*
 * Writes the generated block of plugins/design-system-snapshot/code.js: every layer's path (tools/snapshot/spec.cjs
 * layerPaths) and what a colour with an opacity of its own is (tools/tokens/from-snapshot.mjs isComposed). A plugin's
 * main file cannot load other files, so they are copied in; the copy is generated, never pasted (toolkit-standard
 * §D 23), and --check fails on one that differs.
 *
 *   node plugins/design-system-snapshot/sync.mjs            write
 *   node plugins/design-system-snapshot/sync.mjs --check    exit 1 when the block differs (run by standards/tests/check.sh)
 */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import spec from '../../tools/snapshot/spec.cjs';
import { isComposed } from '../../tools/tokens/from-snapshot.mjs';

const CODE = fileURLToPath(new URL('./code.js', import.meta.url));
const BLOCK = /\/\* design-system-snapshot generated start[\s\S]*?\/\* design-system-snapshot generated end \*\//;
const block = `/* design-system-snapshot generated start — written by plugins/design-system-snapshot/sync.mjs from tools/snapshot/spec.cjs and tools/tokens/from-snapshot.mjs; never edit by hand */
/** Every layer's path. @param {any} tree @param {(node: any, path: string, ancestors: any[]) => any} visit */
${spec.layerPaths}
/** @type {(v: any) => boolean} */
const isComposed = ${isComposed};
/* design-system-snapshot generated end */`;

const src = fs.readFileSync(CODE, 'utf8');
if (!BLOCK.test(src)) { console.error('sync: no generated block in ' + CODE); process.exit(1); }
const next = src.replace(BLOCK, () => block);
if (process.argv.includes('--check')) {
  if (next !== src) { console.error('design-system-snapshot: code.js differs from its sources; run node plugins/design-system-snapshot/sync.mjs'); process.exit(1); }
  console.log('design-system-snapshot: generated block current');
} else {
  fs.writeFileSync(CODE, next);
  console.log('design-system-snapshot: wrote the generated block');
}
