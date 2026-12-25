#!/usr/bin/env node
/*
 * Writes a mode's slug into the scripts Figma runs, which import nothing: the block between the mode-slug markers of each
 * file below is this one text, and the text answers as its owner does (modes.cjs `slug`; test-sync-mode-slug.mjs).
 *
 *   node tools/tokens/sync-mode-slug.mjs            write
 *   node tools/tokens/sync-mode-slug.mjs --check    exit 1 when a block differs (run by standards/tests/check.sh)
 */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

export const FILES = ['skills/figma-components-audit/scanner/audit.js', 'skills/figma-components-audit/scripts/probes.js', 'skills/figma-doc-generator/scripts/docgen.js'];
export const TEXT = String.raw`const modeSlug=name=>{ const n=String(name).normalize("NFC").replace(/[\u200C\u200D]/g,"").trim();
    return (/^-\s*(?=[0-9])/.test(n)?"minus-":"")+n.replace(/([\p{Ll}\p{N}])(\p{Lu})/gu,"$1-$2").toLowerCase()
      .replace(/(?:[^\p{L}\p{Mn}\p{Mc}\p{N}]|[\uFE00-\uFE0F\u{E0100}-\u{E01EF}])+/gu,"-").replace(/^-+|-+$/g,""); };`;
const BLOCK = /\/\* mode-slug generated start[\s\S]*?\/\* mode-slug generated end \*\//g;
const block = `/* mode-slug generated start — written by tools/tokens/sync-mode-slug.mjs, held to tools/tokens/modes.cjs; never edit by hand */\n  ${TEXT}\n  /* mode-slug generated end */`;
export const written = (src) => { if ((src.match(BLOCK) || []).length !== 1) throw new Error('not one mode-slug block'); return src.replace(BLOCK, () => block); };

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const stale = [];
  for (const f of FILES) {
    const at = fileURLToPath(new URL(`../../${f}`, import.meta.url)), src = fs.readFileSync(at, 'utf8'), next = written(src);
    if (next === src) continue;
    stale.push(f);
    if (!process.argv.includes('--check')) fs.writeFileSync(at, next);
  }
  if (process.argv.includes('--check') && stale.length) { console.error(`mode-slug: ${stale.join(', ')} differ(s) from the one text; run node tools/tokens/sync-mode-slug.mjs`); process.exit(1); }
  console.log(`mode-slug: ${FILES.length} blocks ${stale.length ? 'written' : 'current'}`);
}
