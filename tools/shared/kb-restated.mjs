#!/usr/bin/env node
/*
 * tools/shared/kb-restated.mjs — the knowledge-base lines that may restate a rule, and the one that must name its owner
 * (toolkit-standard §D 21: a page restates no rule, a standard's or a spec's).
 *
 *   PATTERNS                 the candidate patterns, by name
 *   candidates(root)         → [{ file, line, patterns: [], text }] over knowledge/**.md (README.md, code fences and
 *                            headings left out): each line matching a pattern, a candidate list for readers
 *   ownerless(root)          → the candidates weighted `[required]` that name no owner: a `spec:` pointer, a standard's
 *                            rule handle ("<x>-standard rule N", "toolkit-standard §D 21"), a link to a source on the
 *                            web, or a bare WCAG success-criterion number that resolves in vendor/wcag-sc.json; a link
 *                            to another toolkit page is none, since that page restates no rule either
 *
 *   changedSince(root, rev)  → Map(file → Set(line)): the knowledge/ lines added or changed since the git revision
 *
 *   node tools/shared/kb-restated.mjs           list the candidates
 *   node tools/shared/kb-restated.mjs --since <rev>   only those on lines changed since <rev> (the review's point 7)
 *   node tools/shared/kb-restated.mjs --check   exit 1 listing each `[required]` line that points at nothing, as file:line
 *   node tools/shared/kb-restated.mjs --count   the `[required]` lines that name no owner, of all of them (count.mjs): a
 *                                               number that may only fall (principles.mjs)
 *   (and --root <dir> for another checkout; any other option is refused with this usage, exit 2)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { counting, sayCount } from './count.mjs';

export const PATTERNS = {
  wcag_sc: /\b(?:SC\s*)?[1-4]\.[0-9]{1,2}\.[0-9]{1,2}\b/,
  wcag_level: /\b(?:WCAG|Level A{1,3}\b|AA\b|AAA\b)/,
  aria_req: /\b(?:required (?:context|owned|state|propert)|requires? `?aria-|must (?:have|be|contain|not)\b.*`?aria-|role="[a-z]+")/i,
  axe: /\baxe(?:-core)?\b|\b(?:color-contrast|button-name|image-alt|target-size|aria-required-children)\b/,
  normative: /\b(?:MUST|SHALL|SHOULD NOT|MUST NOT|REQUIRED)\b/,
  standards: /\b(?:code|design|figma|toolkit|snapshot|skill)-standard\b|standards\/[a-z-]+\.md/,
  spec_name: /\b(?:WAI-ARIA|HTML spec|HTML Living Standard|accname|CSS spec|HIG|Material guidelines)\b/,
  required_weight: /\[required\]/,
};
const OWNER = /<!--[^>]*\bspec: |\b[a-z]+-standard rules? \d+|\btoolkit-standard §D \d+|https?:\/\//;
const LINK = /\]\([^)\s]+\)/;

const SC = new Set(Object.keys(JSON.parse(fs.readFileSync(new URL('../ui-check/vendor/wcag-sc.json', import.meta.url), 'utf8')).criteria));
const hasOwner = (text) => OWNER.test(text) || (text.match(/\b[1-4]\.\d{1,2}\.\d{1,2}\b/g) || []).some((n) => SC.has(n));

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.endsWith('.md') ? [path.join(dir, e.name)] : []).sort();

export function candidates(root) {
  const out = [];
  for (const f of walk(path.join(root, 'knowledge'))) {
    const rel = path.relative(root, f).split(path.sep).join('/');
    if (rel === 'knowledge/README.md') continue;
    let fence = null;
    fs.readFileSync(f, 'utf8').replace(/\r\n?/g, '\n').split('\n').forEach((text, i) => {
      const fm = text.match(/^\s*(```|~~~)/);
      if (fm) { fence = fence === null ? fm[1] : fence === fm[1] ? null : fence; return; }
      if (fence || /^#{1,6}\s/.test(text) || !text.trim()) return;
      const patterns = Object.keys(PATTERNS).filter((k) => PATTERNS[k].test(text));
      if (patterns.length) out.push({ file: rel, line: i + 1, patterns, text: text.trim() });
    });
  }
  return out;
}

/* The lines of knowledge/ that a commit since `rev` added or changed, as file → Set(line), read from git: the review's
   point 7 reads only these (all candidates ran to 4,280 lines on 2026-12-09, more than a review can judge). */
export function changedSince(root, rev) {
  const out = new Map();
  const diff = execFileSync('git', ['-C', root, 'diff', '-U0', '--no-color', '--no-ext-diff', rev, '--', 'knowledge'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  let file = null;
  for (const l of diff.split('\n')) {
    const f = l.match(/^\+\+\+ (?:b\/(.+)|\/dev\/null)$/);
    if (f) { file = f[1] || null; if (file && !out.has(file)) out.set(file, new Set()); continue; }
    const h = file && l.match(/^@@ -\S+ \+(\d+)(?:,(\d+))? @@/);
    if (h) for (let i = 0, n = h[2] === undefined ? 1 : Number(h[2]); i < n; i++) out.get(file).add(Number(h[1]) + i);
  }
  return out;
}

const required = (root) => candidates(root).filter((c) => c.patterns.includes('required_weight'));
export const ownerless = (root) => required(root).filter((c) => !hasOwner(c.text));

function main(args) {
  // an option it does not know is refused: --since and --help once listed every candidate, as a bare run does (2026-12-10)
  const unknown = args.filter((a, i) => a.startsWith('-') && !['--root', '--since', '--check', '--count', '--items'].includes(a) && !['--root', '--since'].includes(args[i - 1]));
  if (unknown.length) { console.error(`kb-restated: no such option ${unknown.join(', ')}\nusage: node tools/shared/kb-restated.mjs [--since <rev> | --check | --count] [--root <dir>]`); process.exitCode = 2; return; }
  const ri = args.indexOf('--root');
  const root = ri >= 0 ? path.resolve(args[ri + 1]) : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
  if (counting(args)) {
    const seen = new Map();
    return sayCount(required(root).map((c) => {
      const key = `${c.file}\n${c.text}`, n = (seen.get(key) || 0) + 1; seen.set(key, n);
      return { file: c.file, what: n > 1 ? `${c.text} (${n})` : c.text, text: c.text, bad: hasOwner(c.text) ? 0 : 1 };
    }), args);
  }
  if (!args.includes('--check')) {
    const si = args.indexOf('--since');
    if (si >= 0 && !args[si + 1]) { console.error('kb-restated: --since needs a revision (a commit, a tag or a branch)'); process.exitCode = 2; return; }
    let changed = null;
    if (si >= 0) { try { changed = changedSince(root, args[si + 1]); } catch { console.error(`kb-restated: git cannot diff knowledge/ against ${args[si + 1]}`); process.exitCode = 2; return; } }
    for (const c of candidates(root)) if (!changed || changed.get(c.file)?.has(c.line)) console.log(`${c.file}:${c.line} ${c.patterns.join(',')}`);
    return;
  }
  const none = ownerless(root), bad = none.filter((c) => !LINK.test(c.text));
  if (!bad.length) { console.log(`every [required] line points at something${none.length ? `; ${none.length} rest on another toolkit page, which is no owner (--count)` : ''}`); return; }
  console.log(`${bad.length} [required] line${bad.length === 1 ? '' : 's'} point at nothing (a spec: pointer, a standard's rule handle, a link or a WCAG number)`);
  console.log(bad.map((c) => `${c.file}:${c.line}`).join('\n'));
  process.exitCode = 1; // never process.exit: it cuts a piped listing short
}

if (process.argv[1] && fs.realpathSync(fileURLToPath(import.meta.url)) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) main(process.argv.slice(2));
