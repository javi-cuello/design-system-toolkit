// tools/claude-hooks/ran-or-said.mjs: a check told as passed has run, or is said "did not run".
//
// Read at a reply's end (loose-ends.mjs stopCheck): a sentence that names a check by its command or its file, and says it
// passed, is held against the shell commands of the session and its agents. A command that names the check counts as a run
// unless its program is one listed here as only reading or repeating text, or the call was refused; a doubt counts as a
// run, since a true word sent back is the worse error. So a whole suite, or a folder's checks by a pattern (test-*.mjs),
// counts for each name it can hold, and so does a hook after an edit that names the check in its answer.
// Not judged: a check with no name in the sentence ("the tests pass"), which could be any; one told of another machine
// (CI, the door); and whether the run passed. A suite that ran only inside another check is told by that check's name.
import fs from 'node:fs';
import path from 'node:path';
import { literalRe } from '../shared/code-names.mjs';
import { shellCommands, MENTIONS } from './gates.mjs';
import { inFolder } from './state-dir.mjs';
import { resultText, transcriptLines } from './stop-items.mjs';

const NAME = /\bbin\/[a-z][\w-]*|(?<![\w.-])(?:[\w.-]*[-_.])?(?:tests?|checks?|exit)(?:[-_.][\w.-]*)?\.(?:mjs|cjs|js|sh|py|ts)(?![\w-])/g;
const PASSED = /\b(?:pass(?:es|ed)?|green|succeed(?:s|ed)?|clean)\b/i;
// (a sentence of what is asked, awaited or denied, or of another machine's run, tells no pass of this session's)
const NOT_TOLD = /\b(?:did not|didn't|never|not|no longer|until|once|when|if|must|should|will|before|waits?|needs?|CI|GitHub|door)\b/i;
const sentences = (text) => String(text).replace(/```[\s\S]*?```/g, '').split(/\n|(?<=[.;])\s/);

/* The checks a message tells as passed: [{ name, line }]; a name's own words (test-never-x.mjs) tell nothing. */
export function toldPassed(message) {
  return sentences(message).filter((s) => { const said = s.replace(NAME, ''); return PASSED.test(said) && !NOT_TOLD.test(said); })
    .flatMap((s) => [...new Set(s.match(NAME) || [])].map((name) => ({ name, line: s.trim() })));
}

const READS = /^(?:(?:\S*\/)?(?:cat|ls|head|tail|less|wc|sort|uniq|cut|tr|tee|diff|cmp|cp|mv|rm|touch|chmod|stat|du|file|basename|dirname|shasum|open|code|git|gh|find|awk|jq|cd|test|true)|\[\[?|:)$/;
const LOOKS = /^(?:--help|--version|-h)$/;
// (a command that starts a whole suite, no file of it named: a runner by its words, node's own by the line, as the shared reader leaves node out)
const SUITE = /^(?:(?:npx|bunx|(?:npm|pnpm|yarn|bun)\s+(?:exec|x|dlx))\s+(?:-\S+\s+)*)?(?:(?:npm|pnpm|yarn|bun)\s+(?:-\S+\s+(?:(?!run\s)[^\s-]\S*\s+)?)*(?:run\s+(?:-\S+\s+)*)?(?:t|[\w:-]*test(?::[\w:-]+)?)(?!\S)|(?:\S*\/)?(?:vitest|jest|mocha|pytest)(?!\S)|python[\d.]*\s+-m\s+(?:pytest|unittest)(?!\S))/;
const NODE_SUITE = /(?:^|[;&|({\n])\s*(?:(?:\w+=\S*|env|time|nohup|!|if|then|do|(?:g?timeout|nice)\s+\S+)\s+)*node\s+(?:-\S+\s+(?:[^\s-]\S*\s+)?)*--test(?:\s+-\S+)*(?:\s+[\w./-]*[\w/](?<!\.\w+))?\s*(?:$|[;&|)\n])/;
// (a check another command runs whole)
const WITHIN = { 'bin/check': /^(?:\S*\/)?bin\/land$/ };
const ownName = (name) => (name.startsWith('bin/') ? name : path.basename(name));
const holds = (text, name) => new RegExp(`(?<![\\w.-])${literalRe(ownName(name))}(?![\\w-]|\\.\\w)`).test(text); // (its name whole)
/* Whether a word names the check: its name whole, or a pattern, a brace's choice or a variable in the word that gives it,
   a variable's part of the name standing elsewhere in the command (for t in a b; do node test-$t.mjs). */
function names(word, name, command) {
  const own = ownName(name);
  if (holds(word, name)) return true;
  return String(word).split(/[\s'"]+/).some((w) => {
    const last = own.startsWith('bin/') ? w : w.replace(/.*\/(?![^{]*\})/, '');
    if (!/[$*?{]/.test(last) || !/\w/.test(last.replace(/\$\{?\w+\}?/g, ''))) return false;
    const vars = [], shape = last.split(/(\$\{?\w+\}?|\{[^{}]*,[^{}]*\}|[*?])/).map((p) => (/^\$/.test(p) ? (vars.push(p), '(.+)') : p === '*' ? '.*' : p === '?' ? '.'
      : /^\{.*,/.test(p) ? `(?:${p.slice(1, -1).split(',').map(literalRe).join('|')})` : literalRe(p))).join('');
    const m = new RegExp(`^${shape}$`).exec(own);
    return !!m && m.slice(1).every((v) => new RegExp(`(?<![\\w-])${literalRe(v)}(?![\\w-])`).test(command));
  });
}
/* The commands of a shell line (gates.mjs shellCommands: node, env, timeout and the like led in to them), a comment left
   out, those of a quoted $( ) or of a here-doc's among them. */
function* parts(text, inner = text) {
  for (const { words, heredoc } of shellCommands(inner, '/')) {
    const note = words.findIndex((w) => w.startsWith('#')), its = note < 0 ? words : words.slice(0, note);
    if (its.length === 1 && /\s/.test(its[0]) && its[0] !== inner) { yield* parts(text, its[0]); continue; } // (a shell's -c, its text whole)
    if (its.length) yield { words: its, heredoc };
    for (const t of [its.join(' '), heredoc || '']) for (const m of t.matchAll(/\$\(([^]*)\)|`([^`]*)`/g)) if ((m[1] ?? m[2]) !== inner) yield* parts(text, m[1] ?? m[2]);
  }
}
/* Whether a shell command runs the check. */
export function runs(command, name) {
  const text = String(command).replace(/\bnode\s+(?:--check|-c)\s[^;&|\n]*/g, 'true'), all = [...parts(text)], file = !name.startsWith('bin/');
  if (!all.length) return names(text, name, text) && !/^\s*#/.test(text) && !MENTIONS.test(text); // (a line the reader cannot split is one command)
  if (file && NODE_SUITE.test(text.replace(/\s\d*>>?\s*(?:&\d|[^\s;&|]+)/g, ''))) return true; // (its redirects are no file it names)
  const reads = ({ words }) => READS.test(words[0]) || MENTIONS.test(`${words[0]} `) || words.some((w) => LOOKS.test(w));
  const given = ({ words }) => words.some((w) => names(w, name, text));
  // (names listed by one command and started by another: a pipe into xargs or read, find's -exec, a loop over a $( ))
  if (/\bxargs\s|\s-exec(?:dir)?\s|\bread\s|\bfor\s+\w+\s+in\s[^;\n]*\$\(/.test(text) && /\b(?:node|tsx|python3?|bash|sh|zsh)\b/.test(text) && all.some(given)) return true;
  return all.some((c) => {
    if (reads(c)) return false;
    if (file && SUITE.test(c.words.join(' '))) return true;
    if (WITHIN[name]?.test(c.words[0])) return true;
    if (c.words[0] === 'for') return given(c) && all.some((o) => o !== c && !reads(o) && o.words.some((w) => new RegExp(`\\$\\{?${literalRe(c.words[1] || '')}\\b`).test(w)));
    return given(c) || (c.heredoc !== null && names(c.heredoc, name, text) && /\b(?:spawn|exec|run|system|node|bash|sh)/.test(c.heredoc));
  });
}

/* Those no command of the session or its agents ran: [{ name, line }]. The transcripts are opened only when a message tells a pass. */
export function neverRan(message, transcript) {
  let left = toldPassed(message);
  if (!left.length) return [];
  const agents = path.join(transcript.replace(/\.jsonl$/, ''), 'subagents');
  for (const file of [transcript, ...inFolder(fs, agents).filter((f) => f.endsWith('.jsonl')).map((f) => path.join(agents, f))]) {
    const asked = new Map(); // a call's id → the checks it runs, counted once its result shows the call was let run
    for (const line of transcriptLines(fs, file)) {
      if (!left.length) return [];
      const hook = line.includes('"PostToolUse"') && line.includes('"hook_additional_context"'), back = asked.size > 0 && line.includes('"tool_result"');
      if (!hook && !back && !line.includes('"command"')) continue;
      let rec; try { rec = JSON.parse(line); } catch { continue; } // (a line still being written)
      if (rec.attachment?.type === 'hook_additional_context') { const its = [rec.attachment.content].flat().join('\n'); left = left.filter((t) => !holds(its, t.name)); continue; }
      for (const c of Array.isArray(rec.message?.content) ? rec.message.content : []) {
        if (c.type === 'tool_use' && /^(?:Bash|Monitor)$/.test(c.name)) { const its = left.filter((t) => runs(c.input?.command, t.name)).map((t) => t.name); if (its.length) asked.set(c.id, its); }
        else if (c.type === 'tool_result' && asked.has(c.tool_use_id)) {
          const its = asked.get(c.tool_use_id), said = resultText(c);
          asked.delete(c.tool_use_id);
          if (!c.is_error || /^Exit code/.test(said)) left = left.filter((t) => !its.includes(t.name)); // (an error that is no exit code is a call refused)
        }
      }
    }
  }
  return left;
}
