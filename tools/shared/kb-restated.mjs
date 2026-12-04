#!/usr/bin/env node
/*
 * tools/shared/kb-restated.mjs — the knowledge-base lines that may restate a rule, each reviewed once
 * (toolkit-standard §D 21: a page restates no rule, a standard's or a spec's).
 *
 *   PATTERNS                 the candidate patterns, by name
 *   candidates(root)         → [{ hash, file, line, kind: 'pattern'|'dup', patterns: [], text }] over knowledge/**.md
 *                            (README.md, code fences and headings left out). A pattern candidate matches a pattern and
 *                            carries no `spec:` pointer and no `kind: cite`. A dup candidate is a list item whose
 *                            6-word shingles meet another page's item at Jaccard >= 0.35. One entry per content hash.
 *   check(root, ledger)      → { unreviewed: [candidate], stale: [hash] }
 *
 * The ledger is tools/shared/kb-restated-reviewed.json, beside this module: knowledge/ holds pages only
 * (its README's table is its whole contents), so a tool's file lives with the tool. It records each reviewed
 * candidate by content hash: { "entries": [{ "hash", "class": "guidance"|"pointed"|"cited", "date" }] }.
 *
 *   node tools/shared/kb-restated.mjs --seed <file>   add the ledger entries a review made: a JSON array of { file, text, class }
 *   node tools/shared/kb-restated.mjs --check   exit 1 listing each candidate not in the ledger and each ledger
 *                                               entry whose hash no longer exists (stale); with no flag, list candidates
 *
 * WARN-ONLY 2026-12-04: blocking from the KB audit's land; the toolkit-kb session's plan toolkit-plan-4d27f82f…
 * The ledger starts empty, so --check reports on the tree and exits 0 until the audit has reviewed it. Delete the line above to make it fail; it also expires on its own 30 days after its date, or once its plan says "Status: done".
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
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
export const CLASSES = ['guidance', 'pointed', 'cited'];
export const LEDGER = fileURLToPath(new URL('./kb-restated-reviewed.json', import.meta.url));
const SHINGLE = 6, JACCARD = 0.35;
const POINTED = /<!-- id: [^>]*?(?:\bkind: cite\b|\bspec: )[^>]*-->\s*$/;

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.endsWith('.md') ? [path.join(dir, e.name)] : []).sort();
/* A line's hash: its bullet, weight tag and `<!-- … -->` comments left out, so a retag or a copy to another page keeps it. */
export const hashOf = (text) => createHash('sha256').update(text.replace(/<!--.*?-->/g, ' ').replace(/^\s*(?:[-*]\s+)?(?:\[(?:strong|moderate|weak|contested|required)\]\s*)?/, '').replace(/\s+/g, ' ').trim()).digest('hex').slice(0, 12);
const shingles = (text) => {
  const w = text.toLowerCase().replace(/<!--.*?-->/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim().split(' ');
  const s = new Set();
  for (let i = 0; i + SHINGLE <= w.length; i++) s.add(w.slice(i, i + SHINGLE).join(' '));
  return s;
};
const jaccard = (a, b) => { let i = 0; for (const x of a) if (b.has(x)) i++; return i ? i / (a.size + b.size - i) : 0; };

export function candidates(root) {
  const kb = path.join(root, 'knowledge');
  const out = new Map(), items = [];
  for (const f of walk(kb)) {
    const rel = path.relative(root, f).split(path.sep).join('/');
    if (rel === 'knowledge/README.md') continue;
    let fence = null;
    fs.readFileSync(f, 'utf8').replace(/\r\n?/g, '\n').split('\n').forEach((text, i) => {
      const fm = text.match(/^\s*(```|~~~)/);
      if (fm) { fence = fence === null ? fm[1] : fence === fm[1] ? null : fence; return; }
      if (fence || /^#{1,6}\s/.test(text) || !text.trim() || POINTED.test(text)) return;
      if (/^\s*[-*] /.test(text)) items.push({ file: rel, line: i + 1, text, sh: shingles(text) });
      const patterns = Object.keys(PATTERNS).filter((k) => PATTERNS[k].test(text));
      if (!patterns.length) return;
      const hash = hashOf(text);
      if (!out.has(hash)) out.set(hash, { hash, file: rel, line: i + 1, kind: 'pattern', patterns, text: text.trim() });
    });
  }
  const index = new Map(); // shingle -> item numbers, so only items that share one are compared
  items.forEach((it, i) => { for (const s of it.sh) { if (!index.has(s)) index.set(s, []); index.get(s).push(i); } });
  items.forEach((it, a) => {
    const near = new Set();
    for (const s of it.sh) for (const b of index.get(s)) if (b > a) near.add(b);
    for (const b of near) {
      if (items[b].file === it.file || jaccard(it.sh, items[b].sh) < JACCARD) continue;
      for (const x of [it, items[b]]) {
        const hash = hashOf(x.text);
        if (!out.has(hash)) out.set(hash, { hash, file: x.file, line: x.line, kind: 'dup', patterns: [], text: x.text.trim() });
      }
    }
  });
  return [...out.values()];
}

export function readLedger(file = LEDGER) {
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { entries: [] };
}

export function check(root, ledger = readLedger()) {
  const cands = candidates(root), have = new Set(cands.map((c) => c.hash)), known = new Set(ledger.entries.map((e) => e.hash));
  return { unreviewed: cands.filter((c) => !known.has(c.hash)), stale: ledger.entries.map((e) => e.hash).filter((h) => !have.has(h)), candidates: cands.length };
}

/* The dated WARN-ONLY line of this module's own source, or null once it is removed. */
export function warnNote(source = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8')) {
  const m = source.match(/^ \* WARN-ONLY (\d{4}-\d\d-\d\d): (.+)$/m);
  return m ? `${m[1]}: ${m[2]}` : null;
}

const DAY = 86400000, WARN_DAYS = 30;
/* Whether the WARN-ONLY line still holds: it expires 30 days after its date, or once the plan it names says "Status: done". */
export function warnState(source = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8'), { now = new Date(), stateDir = process.env.TOOLKIT_STATE_DIR || path.join(os.homedir(), '.claude/toolkit-state') } = {}) {
  const m = source.match(/^ \* WARN-ONLY (\d{4}-\d\d-\d\d): (.+)$/m);
  if (!m) return { active: false, why: 'no WARN-ONLY line' };
  const note = `${m[1]}: ${m[2]}`, days = Math.floor((Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - Date.parse(m[1])) / DAY);
  if (days > WARN_DAYS) return { active: false, note, why: `the WARN-ONLY line is ${days} days old, past ${WARN_DAYS} days` };
  const id = m[2].match(/toolkit-plan-([0-9a-f]{8})/);
  const file = id && fs.existsSync(stateDir) ? fs.readdirSync(stateDir).find((f) => f.startsWith(`toolkit-plan-${id[1]}`) && f.endsWith('.md')) : null;
  if (file && /^\**Status:?\**:?\s*done\b/mi.test(fs.readFileSync(path.join(stateDir, file), 'utf8'))) return { active: false, note, why: `plan ${file} is done` };
  return { active: true, note };
}

/*
 * Seed the ledger from a reviewed list: a JSON array of { file, text, class }, one per line reviewed (the line's text as the
 * page has it, or stripped of its bullet, weight and id comment: the hash ignores them). Writes one entry per new hash with
 * its class and the date; returns how many were added. The `file` is for the reader of the seed, not stored.
 */
export function seed(seedFile, ledgerFile = LEDGER, date = new Date().toISOString().slice(0, 10)) {
  const rows = JSON.parse(fs.readFileSync(seedFile, 'utf8'));
  const bad = rows.find((r) => typeof r.text !== 'string' || !CLASSES.includes(r.class));
  if (bad) throw new Error(`seed row ${JSON.stringify(bad).slice(0, 80)}: needs text and a class of ${CLASSES.join('|')}`);
  const ledger = readLedger(ledgerFile), known = new Set(ledger.entries.map((e) => e.hash));
  let added = 0;
  for (const r of rows) { const hash = hashOf(r.text); if (known.has(hash)) continue; known.add(hash); ledger.entries.push({ hash, class: r.class, date }); added++; }
  fs.writeFileSync(ledgerFile, JSON.stringify(ledger, null, 2) + '\n');
  return added;
}

function main(args) {
  const ri = args.indexOf('--root'), si = args.indexOf('--seed');
  const root = ri >= 0 ? path.resolve(args[ri + 1]) : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
  if (si >= 0) { console.log(`${seed(path.resolve(args[si + 1]))} entries added to ${path.relative(process.cwd(), LEDGER)}`); return; }
  if (!args.includes('--check')) { for (const c of candidates(root)) console.log(`${c.hash} ${c.file}:${c.line} ${c.kind} ${c.patterns.join(',')}`); return; }
  const ledger = readLedger();
  const bad = ledger.entries.filter((e) => !CLASSES.includes(e.class) || !/^\d{4}-\d\d-\d\d$/.test(e.date || ''));
  const { unreviewed, stale, candidates: n } = check(root, ledger);
  const lines = [
    ...unreviewed.map((c) => `unreviewed ${c.hash} ${c.file}:${c.line} (${c.kind}${c.patterns.length ? ' ' + c.patterns.join(',') : ''})`),
    ...stale.map((h) => `stale ${h}: no candidate has this hash any more`),
    ...bad.map((e) => `ledger entry ${e.hash}: class is none of ${CLASSES.join('|')}, or its date is not YYYY-MM-DD`),
  ];
  const w = warnState(undefined, process.env.KB_RESTATED_NOW ? { now: new Date(process.env.KB_RESTATED_NOW) } : {}); // the env is for tests' clock
  if (!lines.length) { console.log(`${n} candidates, all reviewed`); return; }
  console.log(`${w.active ? 'warn: ' : ''}${lines.length} to settle of ${n} candidates${w.active ? ` (warn-only since ${w.note})` : w.note ? ` (warn-only ended: ${w.why})` : ''}`);
  console.log(lines.join('\n'));
  process.exitCode = w.active ? 0 : 1; // never process.exit: it cuts a piped listing short
}

if (process.argv[1] && fs.realpathSync(fileURLToPath(import.meta.url)) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) main(process.argv.slice(2));
