/*
 * tools/claude-hooks/opened.mjs — what of a file a session's transcript has shown: the one notion of "opened" that the
 * edit hook's read gate (hooks.mjs) and the Rules: check (rules-read.mjs) share (toolkit-standard §D 0).
 *
 *   calls(transcript, needles)         → the transcript's tool calls naming any needle, and their recorded results:
 *                                        read once per decision, every target judged against the same read. No
 *                                        transcript has shown nothing; one there that cannot be read throws, so the
 *                                        caller says it did not judge, never that nothing was opened (6ca5fe7a)
 *   opened(found, target, root, range) → whether `target` was shown, reaching into [from, to] where a range is given,
 *                                        any line of it where none is
 *
 * A target is a path from the checkout's root (standards/code-standard.md), or a folder ending in / (any page under
 * it); `root` is the checkout whose copy is measured, for a pattern's lines or a file's length.
 * Shown: a Read (the lines its result row records, else those it asked for); sed -n by range (A,Bp, A,$p, Ap) or by
 * pattern (/a/,/b/p, /a/p); cat or cat -n (all of it); head and tail (-n N, -N, tail -n +K); grep with -A, -B or -C
 * (each match and its context). Not shown: a write, an agent's prompt, a plain grep, an ls. A path is matched by its
 * ending, so a file named from a folder the command cd'd into is not seen: the gate errs toward one more refusal.
 * Written 2026-12-13, when the read gate and the Rules: check each had a notion of their own.
 */
import fs from 'node:fs';
import path from 'node:path';
import { transcriptLines } from './stop-items.mjs';
import { hasTranscript } from './state-dir.mjs';

const WRITERS = new Set(['Write', 'Edit', 'MultiEdit', 'NotebookEdit', 'Agent', 'Task']);

export function calls(transcript, needles) {
  const uses = [], results = new Map();
  if (!hasTranscript(fs, transcript)) return { uses, results };
  for (const line of transcriptLines(fs, transcript)) {
    if (!needles.some((n) => line.includes(n))) continue;
    let row; try { row = JSON.parse(line); } catch { continue; }
    const content = (row.message && Array.isArray(row.message.content) && row.message.content) || [];
    for (const c of content) if (c.type === 'tool_use' && !WRITERS.has(c.name)) uses.push(c);
    const f = row.toolUseResult && row.toolUseResult.file;
    const r = content.find((c) => c.type === 'tool_result');
    if (f && r && f.numLines > 0) results.set(r.tool_use_id, [f.startLine || 1, (f.startLine || 1) + f.numLines - 1]);
  }
  return { uses, results };
}

// the part of a path that is the target (a file, or a page under a folder target), else null
const hit = (p, target) => {
  const s = String(p || '').replace(/^['"]|['"]$/g, '');
  const at = s.startsWith(target) ? 0 : s.lastIndexOf('/' + target) + 1;
  if (at === 0 && !s.startsWith(target)) return null;
  const rest = s.slice(at);
  return target.endsWith('/') ? (/\.md$/.test(rest) ? rest : null) : (rest === target ? rest : null);
};
const fileLines = (root, rel) => { try { return fs.readFileSync(path.join(root, rel), 'utf8').split('\n'); } catch { return []; } };
// a shell pattern as a JS one: BRE's \( \) \| \{ \} read as ERE; a pattern JS cannot read is taken literally
const pattern = (src, { ere = false, fixed = false, icase = false } = {}) => {
  const flags = icase ? 'i' : '';
  if (fixed) return new RegExp(src.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), flags);
  const js = ere ? src : src.replace(/\\([(){}|+?])|([(){}|+?])/g, (m, esc, bare) => (esc ? esc : `\\${bare}`));
  try { return new RegExp(js, flags); } catch { return new RegExp(src.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), flags); }
};
const matches = (lines, re) => lines.map((l, i) => (re.test(l) ? i + 1 : 0)).filter(Boolean);

/* a command's simple commands, each as its words (quotes taken off), split at ; & | and line ends outside quotes */
function commands(cmd) {
  const out = [[]];
  for (const m of String(cmd || '').matchAll(/'([^']*)'|"((?:[^"\\]|\\.)*)"|(\|\||&&|[;&|\n])|([^\s'";&|]+)/g)) {
    if (m[3]) { out.push([]); continue; }
    if (m[1] !== undefined || m[2] !== undefined) out[out.length - 1].push(m[1] ?? m[2].replace(/\\(.)/g, '$1'));
    else if (m[4]) out[out.length - 1].push(m[4]);
  }
  return out.filter((w) => w.length).map((w) => { while (w.length && /^\w+=/.test(w[0])) w.shift(); return w; });
}

/* the spans of `target` one shell command shows */
function shellSpans(words, target, root) {
  const name = path.basename(words[0] || ''), args = words.slice(1);
  const files = args.map((a) => hit(a, target)).filter(Boolean);
  if (!files.length) return [];
  const spans = [];
  for (const rel of files) {
    if (name === 'cat') { spans.push([1, Infinity]); continue; }
    if (name === 'head' || name === 'tail') {
      let k = 10, plus = false;
      for (let i = 0; i < args.length; i++) {
        const a = args[i], v = a === '-n' ? args[++i] : (a.match(/^-n(.+)$|^--lines=(.+)$|^-(\d+)$/) || []).slice(1).find(Boolean);
        if (v !== undefined) { plus = String(v).startsWith('+'); k = parseInt(String(v).replace('+', ''), 10) || 0; }
      }
      if (name === 'head') spans.push([1, k]);
      else { const len = fileLines(root, rel).length; spans.push(plus ? [k, Infinity] : [Math.max(1, len - k), Infinity]); }
      continue;
    }
    if (name === 'sed' && args.some((a) => /^-[a-zA-Z]*n/.test(a))) {
      for (const s of args.filter((a) => !a.startsWith('-') && !hit(a, target))) {
        const lines = () => fileLines(root, rel);
        let m;
        if ((m = s.match(/^(\d+)(?:,(\d+|\$))?p$/))) spans.push([+m[1], m[2] === '$' ? Infinity : m[2] ? +m[2] : +m[1]]);
        else if ((m = s.match(/^\/((?:[^/\\]|\\.)*)\/(?:,\/((?:[^/\\]|\\.)*)\/)?p$/))) {
          const ls = lines(), a = pattern(m[1]), b = m[2] !== undefined && pattern(m[2]);
          for (let i = 0; i < ls.length; i++) {
            if (!a.test(ls[i])) continue;
            if (!b) { spans.push([i + 1, i + 1]); continue; }
            let j = i + 1; while (j < ls.length && !b.test(ls[j])) j++;
            spans.push([i + 1, Math.min(j + 1, ls.length)]); i = j;
          }
        }
      }
      continue;
    }
    if (name === 'grep' || name === 'egrep' || name === 'fgrep') {
      let A = 0, B = 0, ere = name === 'egrep', fixed = name === 'fgrep', icase = false, pat = null;
      for (let i = 0; i < args.length; i++) {
        const a = args[i];
        let m;
        if ((m = a.match(/^-([ABC])(\d*)$/))) { const v = +(m[2] || args[++i]); if (m[1] !== 'B') A = Math.max(A, v); if (m[1] !== 'A') B = Math.max(B, v); continue; }
        if ((m = a.match(/^--(after|before)?-?context=(\d+)$/))) { if (m[1] !== 'before') A = +m[2]; if (m[1] !== 'after') B = +m[2]; continue; }
        if (a === '-e') { pat = args[++i]; continue; }
        if (/^-[a-zA-Z]+$/.test(a)) { ere ||= a.includes('E'); fixed ||= a.includes('F'); icase ||= a.includes('i'); const c = a.match(/[ABC](\d+)$/); if (c) { if (!a.includes('B')) A = +c[1]; if (!a.includes('A')) B = +c[1]; } continue; }
        if (a.startsWith('-')) continue;
        if (pat === null && !hit(a, target)) pat = a;
      }
      if ((A || B) && pat !== null) for (const k of matches(fileLines(root, rel), pattern(pat, { ere, fixed, icase }))) spans.push([k - B, k + A]);
    }
  }
  return spans;
}

export function opened(found, target, root, range = null) {
  const spans = [];
  for (const c of found.uses) {
    if (c.name === 'Read' && hit(c.input?.file_path, target)) {
      const from = c.input.offset > 1 ? c.input.offset : 1;
      spans.push(found.results.get(c.id) || [from, c.input.limit ? from + c.input.limit - 1 : Infinity]);
    }
    if (c.name === 'Bash' && typeof c.input?.command === 'string' && c.input.command.includes(target)) for (const w of commands(c.input.command)) spans.push(...shellSpans(w, target, root));
  }
  return range ? spans.some(([a, b]) => a <= range[1] && b >= range[0]) : spans.some(([a, b]) => b >= a);
}
