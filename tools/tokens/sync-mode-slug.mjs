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
/* A block of one text in the scripts Figma runs, by its name: `written(src)` is a file with its block current, `run(check)`
   the command (a check writes nothing). `by` writes it, `from` owns the text (tools/shared/sync-kind-rule.mjs is another). */
export const blockSync = ({ name, by, from, text, files }) => {
  const at = new RegExp(`/\\* ${name} generated start[\\s\\S]*?/\\* ${name} generated end \\*/`, 'g');
  const block = `/* ${name} generated start — written by ${by}, held to ${from}; never edit by hand */\n  ${text}\n  /* ${name} generated end */`;
  const written = (src) => { if ((src.match(at) || []).length !== 1) throw new Error(`not one ${name} block`); return src.replace(at, () => block); };
  return { written, run: (check) => sync({ name, by, files, written, check }) };
};
function sync({ name, by, files, written, check }) {
  const stale = [];
  for (const f of files) {
    const at = fileURLToPath(new URL(`../../${f}`, import.meta.url)), src = fs.readFileSync(at, 'utf8'), next = written(src);
    if (next === src) continue;
    stale.push(f);
    if (!check) fs.writeFileSync(at, next);
  }
  if (check && stale.length) { console.error(`${name}: ${stale.join(', ')} differ(s) from the one text; run node ${by}`); process.exit(1); }
  console.log(`${name}: ${files.length} block${files.length === 1 ? '' : 's'} ${stale.length ? 'written' : 'current'}`);
}
const MODE_SLUG = blockSync({ name: 'mode-slug', by: 'tools/tokens/sync-mode-slug.mjs', from: 'tools/tokens/modes.cjs', text: TEXT, files: FILES });
export const { written } = MODE_SLUG;
if ((() => { try { return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } })()) MODE_SLUG.run(process.argv.includes('--check'));
