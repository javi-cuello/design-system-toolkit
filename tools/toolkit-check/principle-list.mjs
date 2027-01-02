// §D 0's list of principles, read apart from principles.mjs: that module imports worktree.mjs, so worktree.mjs's command
// reads the list here, or its top-level await waits on itself (2027-01-02). Only node built-ins are imported.
import fs from 'node:fs';
import path from 'node:path';

export const LIST = 'standards/toolkit-standard.md';
/* The list as §D 0 writes it → [{ id, name, rules, parts }]. A part is counted, { id, text, script, args }; or held by a test
   that passes or fails, { text, test, case }; or without a check, { text, none: <the stage that builds it> }; else { text, bad }. */
export function principles(md) {
  const from = md.indexOf('### 0 · '), out = [];
  for (const line of from < 0 ? [] : md.slice(from, (md.indexOf('\n### 1 · ', from) + 1 || md.length + 1) - 1).split('\n')) {
    const head = line.match(/^- \*\*([A-Z]) · ([^*]+?)\.?\*\*/), part = line.match(/^ {2}- (.*)/), last = out.at(-1);
    if (head) { out.push({ id: head[1], name: head[2], rules: line.match(/ Rules: ([^.]+)\./)?.[1] || '', parts: [] }); continue; }
    if (/^\S/.test(line)) { if (last) last.done = true; continue; }
    if (!last || last.done) continue;
    if (!part) continue;
    const c = part[1].match(/^`([A-Z]\d+)` (.+): `(\S+)((?: \S+)*)`\.?$/), none = part[1].match(/^no check \((S\d+[a-z]?)\): (.+?)\.?$/), test = part[1].match(/^(?!no check|`)([^*]+?)\.? \*Checked:\* `([^`]+)` "([^"]+)"/);
    last.parts.push(c ? { id: c[1], text: c[2], script: c[3], args: c[4].trim().split(' ').filter(Boolean) } : none ? { text: none[2], none: none[1] } : test ? { text: test[1], test: test[2], case: test[3] } : { text: part[1], bad: true });
  }
  return out;
}
export const listOf = (root) => principles(fs.readFileSync(path.join(root, LIST), 'utf8'));
