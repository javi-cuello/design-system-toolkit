#!/usr/bin/env node
/*
 * Writes the kind a component is (kb-facts.mjs slugOf, kindRow, kindOf, kindPart) into the components scanner, which runs in
 * Figma and imports nothing: the block between its kind-rule markers is these functions' own source.
 *
 *   node tools/shared/sync-kind-rule.mjs            write
 *   node tools/shared/sync-kind-rule.mjs --check    exit 1 when the block differs (run by standards/tests/check.sh)
 */
import { fileURLToPath } from 'node:url';
import { slugOf, kindRow, kindOf, kindPart } from './kb-facts.mjs';
import { blockSync } from '../tokens/sync-mode-slug.mjs';

const text = [`const slugOf = ${slugOf};`, kindRow, kindOf, kindPart].join('\n').replace(/\n/g, '\n  ');
export const { written, run } = blockSync({ name: 'kind-rule', by: 'tools/shared/sync-kind-rule.mjs', from: 'tools/shared/kb-facts.mjs', text, files: ['skills/figma-components-audit/scanner/audit.js'] });
if (process.argv[1] === fileURLToPath(import.meta.url)) run();
