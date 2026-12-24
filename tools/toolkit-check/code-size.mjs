#!/usr/bin/env node
/*
 * Code files too long to read whole (toolkit-standard §D 0, principle H).
 *
 *   node tools/toolkit-check/code-size.mjs --count [--root <dir>] [--items]
 *
 * One item per tracked code file, bad by how many files of the limit it would have to become, less one. What a code file
 * is has two owners, read here and not written again: loose-ends.json `files.code` and tools/system-mcp/validate.mjs
 * `CODE`. Vendored code is what the tree records as vendored: a folder with its own licence (loose-ends.mjs `vendored`),
 * and that folder's text wherever another file holds it whole, as plugins/_shared/sync.mjs writes it into each plugin's
 * page; only the rest of such a file is measured. So is the text of any tracked Markdown file, in the form a page holds it
 * (JSON-escaped, as research/index.html carries each article whole, research-index.mjs holding it to the file unchanged),
 * wherever a code file holds it whole: prose is not code, and code beside it is still measured. A generated file is
 * measured: it is read and loaded like any other. Not measured as code: Markdown, JSON, YAML, .sass and .tpl files, and
 * what git does not track.
 * counts less (2026-12-24): H2, a page that carries Markdown whole is measured without that text, so adding an article no longer reads as worse code: research/index.html 21 → 1 and plugins/audit-lite/code.js 8 → 7, both holding Markdown sync wrote in.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { vendored } from '../claude-hooks/loose-ends.mjs';
import { CODE } from '../system-mcp/validate.mjs';
import { counting, countRoot, sayCount } from '../shared/count.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const VOCAB = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/claude-hooks/loose-ends.json'), 'utf8'));
const LISTED = new RegExp(VOCAB.files.code);
// chosen (2026-12-15, the size the three largest files were to be split to so an agent reads each whole), no check or tool
// sets it: Claude Code's Read gives 25,000 tokens a call (code.claude.com/docs/en/env-vars, read 2026-12-23), at 3.5
// characters a token (platform.claude.com, the glossary's Tokens) 87,500, and a newer model's tokens are shorter still.
export const LIMIT = 100 * 1000;

export function sizes(root, limit = LIMIT) {
  const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' }).split('\0').filter((f) => f && fs.existsSync(path.join(root, f)) && fs.lstatSync(path.join(root, f)).isFile());
  const folders = new Map();
  for (const f of tracked) { const d = path.posix.dirname(f); if (!folders.has(d)) folders.set(d, []); folders.get(d).push(path.posix.basename(f)); }
  const code = tracked.filter((f) => LISTED.test(f) || CODE.test(f)), theirs = [], ours = [];
  for (const f of code) (vendored(f, (d) => folders.get(d) || []) ? theirs : ours).push(f);
  if (!ours.length) throw new Error(`no code file read in ${root}`);
  const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
  // (only a vendored or Markdown text that could take a file under the limit is worth looking for; Markdown as a page holds it)
  const prose = tracked.filter((f) => f.endsWith('.md')).map((f) => JSON.stringify(read(f)).slice(1, -1));
  const copied = [...theirs.map(read).map((t) => t.trim()), ...prose].filter((t) => t.length >= limit / 10).sort((a, b) => b.length - a.length);
  return ours.map((file) => {
    let size = fs.statSync(path.join(root, file)).size;
    if (size > limit) {
      let text = read(file);
      for (const t of copied) if (text.includes(t)) text = text.split(t).join('');
      size = Buffer.byteLength(text);
    }
    return { file, bad: Math.max(0, Math.ceil(size / limit) - 1) };
  });
}

if (process.argv[1] && (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })() === fileURLToPath(import.meta.url)) {
  if (!counting()) { console.error('usage: code-size.mjs --count [--root <dir>] [--items]'); process.exit(2); }
  sayCount(sizes(countRoot(ROOT)));
}
