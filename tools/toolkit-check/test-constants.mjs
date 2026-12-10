#!/usr/bin/env node
// node tools/toolkit-check/test-constants.mjs — every named top-level numeric constant in tools/ says where its number
// comes from: a comment on its line, or one directly above the run of numeric constants it sits in (a source, a measure, or
// "chosen" with a date). A unit (DAY, HOUR…) and a format version say it in their name. round-trip's S0 exit sweep
// (2026-12-05) found invented values ("10 releases", a [4,4] dash) behind clean per-piece reviews (toolkit-standard §D 28).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const NUM = String.raw`[-+]?[\d(][\d_.e\s*/()+-]*`;
export const DECL = new RegExp(String.raw`^(?:export\s+)?const\s+([A-Z][A-Z0-9_]*\s*=\s*${NUM}(?:,\s*[A-Z][A-Z0-9_]*\s*=\s*${NUM})*);`);
const SELF_SAID = /^(?:(?:MS_|SECONDS?_|MINUTES?_)?(?:SECOND|MINUTE|HOUR|DAY|WEEK)S?(?:_MS)?|[A-Z_]*VERSION)$/;
const comment = (l) => /^\s*(\/\/|\/?\*)/.test(l) || /\*\/\s*$/.test(l);

/* A file's numeric constants with no source said: [{ line, names }]. */
export function bare(text) {
  const lines = text.split('\n'), out = [];
  lines.forEach((l, i) => {
    const m = DECL.exec(l);
    if (!m) return;
    const names = m[1].split(/,\s*(?=[A-Z])/).map((d) => d.split('=')[0].trim()).filter((n) => !SELF_SAID.test(n));
    if (!names.length || /\/\/|\/\*/.test(l)) return;
    let j = i - 1;
    // only other named numbers between it and the comment: a comment above some other declaration says nothing of it
    while (j >= 0 && DECL.test(lines[j]) && !comment(lines[j])) j--;
    if (j >= 0 && comment(lines[j])) return;
    out.push({ line: i + 1, names });
  });
  return out;
}

const isMain = (() => { try { return fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url); } catch { return false; } })();
if (isMain) {
  // the reading, on planted text
  assert.deepEqual(bare('const A = 3;\n'), [{ line: 1, names: ['A'] }], 'a bare number is listed');
  assert.deepEqual(bare('const A = 3; // the cap Figma documents\n'), [], 'a comment on its line says it');
  assert.deepEqual(bare('// sizes measured 2026-12-01\nexport const A = 3;\nconst B = 4 * 1000;\n'), [], 'a comment above its run of named numbers says it');
  assert.deepEqual(bare('foo();\nconst DAY = 24 * 3600 * 1000, KEPT = 6 * 3600 * 1000;\n'), [{ line: 2, names: ['KEPT'] }], 'a unit says itself; its neighbour does not');
  assert.deepEqual(bare('const SCHEMA_VERSION = 1;\nconst WEEK = 7 * 24 * 3600 * 1000;\n'), [], 'a format version and a unit say themselves');
  assert.deepEqual(bare('const NAME = "x";\nconst re = 3;\n'), [], 'only named numeric constants are read');
  assert.deepEqual(bare('// the editor\'s phases\nconst PHASES = [1];\nconst PORT = 9250;\n'), [{ line: 3, names: ['PORT'] }], 'a comment above another declaration does not say it');

  const files = execFileSync('git', ['-C', REPO, 'ls-files', '--', 'tools/'], { encoding: 'utf8' }).split('\n')
    .filter((f) => /\.(?:mjs|cjs|js)$/.test(f) && !/(?:^|\/)(?:test-[^/]+|node_modules|vendor|fixtures)(?:\/|$)/.test(f) && !/\.min\.js$/.test(f));
  assert.ok(files.length > 200, `read only ${files.length} files under tools/; the probe is wrong, not the repo`);
  const found = files.flatMap((f) => { try { return bare(fs.readFileSync(path.join(REPO, f), 'utf8')).map((b) => `${f}:${b.line}: ${b.names.join(', ')}`); } catch { return []; } });
  assert.deepEqual(found, [], `a named number with no source said: a comment on its line or directly above its run of named numbers, saying where it comes from (a source, a measure, or "chosen" with a date):\n${found.join('\n')}`);
  console.log(`ok constants: ${files.length} files, every named number says where it comes from`);
}
