#!/usr/bin/env node
/*
 * tools/project-check/split-decisions.mjs — moves a project's decisions out of its context document
 * (toolkit-standard §D 12, report 76a11917). The rulings log, the open items and the working notes (the context
 * template's old §6, §7 and §8, found by number or by name) go to `decisions.md` beside the document, word for word
 * under unnumbered headings; the document keeps every other section, and ends with the template's line pointing at
 * decisions.md. Nothing is reworded inside a section: a "§6" the project wrote in its own prose is counted, not
 * changed.
 *
 *   node tools/project-check/split-decisions.mjs [--dry-run] [<label> ...]   (no label: every project home)
 *
 * Refused, and said, per project: one already split (decisions.md there and nothing left to move: "split"), one with
 * decisions.md AND a section to move (merged by hand), one whose two files have uncommitted changes, one whose
 * rulings would not read back the same, and a write from a toolkit branch (shared/trial.cjs). Exit 1 when any
 * project was refused, 0 otherwise.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const contract = require('../snapshot/projects.cjs');
const { projectWriteRefusal } = require('../shared/trial.cjs');
const ASSETS = path.join(HERE, '..', '..', 'skills', 'figma-context-capture', 'assets');

// a section that grows as the project goes, by its old number or its name
// (the name opens the heading, after an optional number: `## 3 · Conventions (see the rulings log)` stays)
const MOVES = (heading) => /^## (6|7|8)\b/.test(heading) || /^## +(\d+\s*[·.:\-–—]?\s*)?(rulings log|open items|working notes)\b/i.test(heading);
const unnumbered = (heading) => heading.replace(/^## +\d+\s*[·.:\-–—]?\s*/, '## ');

/** The document cut at its `## ` headings, never inside a fenced block: [{ heading, lines }], the first the preamble. */
export function sections(md) {
  const out = [{ heading: null, lines: [] }];
  // a fence closes only on its own marker, at least as long (CommonMark): a ``` line inside a ```` block is text
  let fence = null;
  for (const line of md.split('\n')) {
    const f = line.match(/^\s*(`{3,}|~{3,})/);
    if (f && !fence) fence = f[1];
    else if (f && f[1][0] === fence[0] && f[1].length >= fence.length && /^\s*[`~]+\s*$/.test(line)) fence = null;
    if (!fence && /^## /.test(line)) out.push({ heading: line, lines: [line] });
    else out[out.length - 1].lines.push(line);
  }
  return out;
}

// the closing line the context template ends with, and the decisions template's head (its title and intro)
const pointer = () => fs.readFileSync(path.join(ASSETS, 'context-template.md'), 'utf8').trimEnd().split('\n').pop();
const decisionsHead = (name) => {
  const t = fs.readFileSync(path.join(ASSETS, 'decisions-template.md'), 'utf8');
  return t.slice(0, t.indexOf('\n## ')).replace('{PROJECT NAME}', name).trimEnd() + '\n\n';
};
// trailing blank lines and dividers, so a section cut out leaves no orphan `---` at the end of what stays
const trimTail = (lines) => { const l = [...lines]; while (l.length && /^\s*(---)?\s*$/.test(l[l.length - 1])) l.pop(); return l; };

/**
 * The split of one context document's text: { context, decisions, moved: [heading], movedLines, kept } or
 * { nothing: true } when no section moves. `name` titles decisions.md.
 */
export function split(text, name) {
  // a CRLF document is cut and written back in CRLF, never in mixed endings
  const eol = /\r\n/.test(text) ? '\r\n' : '\n';
  const md = text.replace(/\r\n/g, '\n');
  const all = sections(md);
  const moving = all.filter((s) => s.heading && MOVES(s.heading));
  if (!moving.length) return { nothing: true };
  const kept = all.filter((s) => !moving.includes(s));
  const context = trimTail(kept.flatMap((s) => s.lines)).join('\n') + '\n\n---\n\n' + pointer() + '\n';
  const body = moving.map((s) => trimTail([unnumbered(s.lines[0]), ...s.lines.slice(1)]).join('\n')).join('\n\n');
  const decisions = decisionsHead(name) + body + '\n';
  const out = (t) => (eol === '\n' ? t : t.replace(/\n/g, eol));
  return { context: out(context), decisions: out(decisions), moved: moving.map((s) => s.heading), movedLines: moving.reduce((n, s) => n + trimTail(s.lines).length, 0) };
}

const titleOf = (md, label) => ((md.match(/^# .*?—\s*(.+)$/m) || [])[1] || label).trim();
const dirty = (home, files) => {
  try { return execFileSync('git', ['-C', home, 'status', '--porcelain', '--', ...files], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() !== ''; }
  catch { return false; } // not in a repo: nothing uncommitted to lose
};
const overrides = (s) => (s.match(/\*\*Overrides:\*\*/g) || []).length;

/** One project: what would move, and (not dry) the write. */
export function run(label, home, { dry }) {
  const doc = path.join(home, contract.CONTEXT), dec = contract.decisionsOf(doc);
  const md = fs.readFileSync(doc, 'utf8');
  const lines = md.trimEnd().split('\n').length;
  const r = split(md, titleOf(md, label));
  const row = { label, before: lines, after: lines, moved: [], movedLines: 0, rulings: contract.rulings(doc).length, left6: 0, status: '' };
  if (r.nothing) return { ...row, status: fs.existsSync(dec) ? 'split' : 'nothing to move' };
  row.moved = r.moved.map((h) => h.replace(/^## +/, '').replace(/\s*\(.*$/, ''));
  row.movedLines = r.movedLines;
  row.after = r.context.trimEnd().split('\n').length;
  row.left6 = (r.context.match(/§ ?6\b/g) || []).length;
  if (fs.existsSync(dec)) return { ...row, status: 'refused: decisions.md exists and the document still holds ' + row.moved.join(', ') + ': merge by hand' };
  // the rulings read the same after as before, and no Overrides line is lost
  const after = contract.rulingsOf(r.context + '\n\n## decisions.md\n\n' + r.decisions).map((x) => x.key).join('\n');
  if (after !== contract.rulings(doc).map((x) => x.key).join('\n')) return { ...row, status: 'refused: the rulings would not read back the same' };
  if (overrides(r.context) + overrides(r.decisions) !== overrides(md)) return { ...row, status: 'refused: an Overrides line would be lost' };
  const uncommitted = dirty(home, [contract.CONTEXT, contract.DECISIONS]);
  if (dry) return { ...row, status: uncommitted ? 'would split; uncommitted changes' : 'would split' };
  if (uncommitted) return { ...row, status: 'refused: uncommitted changes in its context document: commit them first' };
  const no = projectWriteRefusal(home);
  if (no) return { ...row, status: no.split('\n')[0] };
  fs.writeFileSync(dec, r.decisions, { flag: 'wx' });
  fs.writeFileSync(doc, r.context);
  return { ...row, status: 'split' };
}

function main(argv) {
  const dry = argv.includes('--dry-run');
  const labels = argv.filter((a) => !a.startsWith('--'));
  const homes = contract.homes().filter((h) => !labels.length || labels.includes(h.name));
  for (const l of labels) if (!homes.some((h) => h.name === l)) { console.error(contract.notFound(l)); process.exit(2); }
  const rows = homes.map((h) => { try { return run(h.name, h.home, { dry }); } catch (e) { return { label: h.name, status: 'refused: ' + e.message, moved: [] }; } });
  console.log(['project', 'moves', 'lines moved', 'context lines', 'rulings', '§6 left', 'status'].join('\t'));
  for (const r of rows) console.log([r.label, r.moved.join(', ') || '—', r.movedLines || 0, r.before === r.after ? r.before : `${r.before} → ${r.after}`, r.rulings, r.left6, r.status].join('\t'));
  if (dry) console.log('\n(dry run: nothing written)');
  process.exit(rows.some((r) => /^refused/.test(r.status)) ? 1 : 0);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) main(process.argv.slice(2));
