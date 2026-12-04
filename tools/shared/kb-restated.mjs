#!/usr/bin/env node
/*
 * tools/shared/kb-restated.mjs — the knowledge-base lines that may restate a rule, and the one that must name its owner
 * (toolkit-standard §D 21: a page restates no rule, a standard's or a spec's).
 *
 *   PATTERNS                 the candidate patterns, by name
 *   candidates(root)         → [{ file, line, patterns: [], text }] over knowledge/**.md (README.md, code fences and
 *                            headings left out): each line matching a pattern, a candidate list for readers
 *   ownerless(root)          → the candidates weighted `[required]` that name no owner: a `spec:` pointer, a standard's
 *                            rule handle ("<x>-standard rule N", "toolkit-standard §D 21"), or a link,
 *                            or a bare WCAG success-criterion number that resolves in vendor/wcag-sc.json
 *
 *   node tools/shared/kb-restated.mjs           list the candidates
 *   node tools/shared/kb-restated.mjs --check   exit 1 listing each `[required]` line that names no owner, as file:line
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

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
const OWNER = /<!--[^>]*\bspec: |\b[a-z]+-standard rules? \d+|\btoolkit-standard §D \d+|\]\([^)\s]+\)|https?:\/\//;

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

export const ownerless = (root) => candidates(root).filter((c) => c.patterns.includes('required_weight') && !hasOwner(c.text));

function main(args) {
  const ri = args.indexOf('--root');
  const root = ri >= 0 ? path.resolve(args[ri + 1]) : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
  if (!args.includes('--check')) { for (const c of candidates(root)) console.log(`${c.file}:${c.line} ${c.patterns.join(',')}`); return; }
  const bad = ownerless(root);
  if (!bad.length) { console.log('every [required] line names its owner'); return; }
  console.log(`${bad.length} [required] line${bad.length === 1 ? '' : 's'} name no owner (a spec: pointer, a standard's rule handle, a link or a WCAG number)`);
  console.log(bad.map((c) => `${c.file}:${c.line}`).join('\n'));
  process.exitCode = 1; // never process.exit: it cuts a piped listing short
}

if (process.argv[1] && fs.realpathSync(fileURLToPath(import.meta.url)) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) main(process.argv.slice(2));
