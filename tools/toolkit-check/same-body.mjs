#!/usr/bin/env node
/*
 * How many functions stand in two files with the same body (toolkit-standard §D 0, principle C).
 *
 *   node tools/toolkit-check/same-body.mjs --count [--root <dir>] [--items]
 *
 *   bodies(src) → the named functions a script writes, each { name, body, text, line }
 *
 * Read in every tracked script, tests and fixtures too: `function f() {}`, `f = function () {}`, `f = (a) => …`, and a
 * method or a field of an object holding one. Two bodies are the same when their code is, comments, spacing and trailing
 * commas aside, whatever the function is called and whatever it calls its parameters; a string, a number or another name
 * that differs makes them two. No size is let off. One item per body, bad by how many files hold it besides the first.
 * owned-check.mjs is the other half: names owned.json lists, defined outside their owner. This needs no list.
 *
 * Not opened: Python, shell, Sass, scripts inside HTML, vendored files, what a generator wrote, and a callback with no
 * name. The names inside a parameter taken apart (`{ a, b }`) and of a local variable are compared as written.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { tokens, is } from './test-outside-lists.mjs';
// counts less (2026-12-25, C2): a generated block may hold another now, the mode slug's, which the older reader took for a block with the wrong end and read whole as typed by hand
// counts less (2026-12-24, C2): the snapshot plugin's copies of its owners' functions are written in by its sync.mjs now, so they are generated text, no second writing
import { blankGenerated } from '../../skills/figma-plugin-creator/scripts/conformance.mjs';
import { countRoot, counting, sayCount } from '../shared/count.mjs';

const word = (t, text) => !!t && t.kind === 'word' && (text === undefined || t.text === text);
const NO_NAME = /^(if|for|while|switch|catch|with|function|return|await|typeof|super)$/, STARTS = /^(const|let|var|function|export|import|class|if|for|while|return|async)$/;

export function bodies(src) {
  const { out: t } = tokens(src), shut = new Map(), open = [], found = [];
  t.forEach((x, i) => { if (x.kind !== 'mark') return; if (/[[({]/.test(x.text)) open.push(i); else if (/[\])}]/.test(x.text) && open.length) shut.set(open.pop(), i); });
  const arrow = (i) => is(t[i], '=') && is(t[i + 1], '>') && t[i + 1].at === t[i].to;
  // where an expression that starts at i ends: before the comma, semicolon or bracket that closes it, or the line that starts another statement
  const ends = (i) => {
    for (let j = i; j < t.length; j++) {
      if (shut.has(j)) j = shut.get(j); else if (t[j].kind === 'mark' && /[,;\])}]/.test(t[j].text)) return j - 1;
      if (word(t[j + 1]) && STARTS.test(t[j + 1].text) && src.slice(t[j].to, t[j + 1].at).includes('\n')) return j;
    }
    return t.length - 1;
  };
  // (the first word of each parameter is its name; a default's words are not)
  const paramsOf = (part) => {
    const own = new Map(); let d = 0, first = true;
    for (const x of part) {
      if (d === 0 && first && word(x)) { own.set(x.text, `$${own.size}`); first = false; }
      if (x.kind !== 'mark') continue;
      if (/[[({]/.test(x.text)) { d++; first = false; } else if (/[\])}]/.test(x.text)) d--; else if (x.text === ',' && d === 0) first = true;
    }
    return own;
  };
  const take = (name, start, params, from, to, block) => {
    const own = paramsOf(params), inside = block ? t.slice(from + 1, to) : t.slice(from, to + 1);
    if (!inside.length) return;
    const say = (part) => part.filter((x, i) => !(is(x, ',') && part[i + 1]?.kind === 'mark' && /[\])}]/.test(part[i + 1].text))).map((x, i, all) => {
      // (a parameter's name after a dot, or before the colon of a field, is the field's)
      const field = (is(all[i - 1], '.') && !is(all[i - 2], '.')) || (is(all[i + 1], ':') && (is(all[i - 1], '{') || is(all[i - 1], ',')));
      return word(x) ? (own.has(x.text) && !field ? own.get(x.text) : x.text) : x.kind === 'mark' ? x.text : `${x.kind}:${x.text}`;
    }).join(' ');
    // (`=> x` and `{ return x; }` are one body)
    const said = say(inside).replace(/ ;$/, ''), body = block && /^return [^;]*$/.test(said) ? said.slice(7) : said;
    found.push({ name, body: `(${say(params)}) ${body}`, text: src.slice(t[start].at, t[to].to), line: src.slice(0, t[start].at).split('\n').length });
  };
  const nameAt = (j) => ((is(t[j], '=') || is(t[j], ':')) && /^(word|string)$/.test(t[j - 1]?.kind) && !is(t[j - 2], '?') ? t[j - 1].text : null);
  for (let i = 0; i < t.length; i++) {
    if (word(t[i], 'function')) {
      let j = i + 1; if (is(t[j], '*')) j++;
      const name = word(t[j]) ? t[j++].text : nameAt(word(t[i - 1], 'async') ? i - 2 : i - 1), to = shut.get(j);
      if (name && is(t[j], '(') && is(t[to + 1], '{') && shut.has(to + 1)) take(name, i, t.slice(j + 1, to), to + 1, shut.get(to + 1), true);
    } else if (nameAt(i)) {
      let j = i + 1; if (word(t[j], 'async') && !arrow(j + 1)) j++;
      const list = is(t[j], '('), to = list ? shut.get(j) : word(t[j]) ? j : undefined, at = to + 3;
      if (to === undefined || !arrow(to + 1) || !t[at]) continue;
      const block = is(t[at], '{') && shut.has(at);
      take(t[i - 1].text, i - 1, list ? t.slice(j + 1, to) : [t[j]], at, block ? shut.get(at) : ends(at), block);
    } else if (word(t[i]) && !NO_NAME.test(t[i].text) && !word(t[i - 1], 'function') && !(is(t[i - 1], '*') && word(t[i - 2], 'function')) && is(t[i + 1], '(')) {
      const to = shut.get(i + 1);
      if (to && is(t[to + 1], '{') && shut.has(to + 1)) take(t[i].text, i, t.slice(i + 2, to), to + 1, shut.get(to + 1), true);
    }
  }
  return found;
}

export const scripts = (root) => execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' }).split('\0').filter((f) => /\.(mjs|cjs|js)$/.test(f) && !/(^|\/)(vendor|node_modules|dist|figui3)\//.test(f) && !/(^|\/)figui3\.js$/.test(f) && fs.existsSync(path.join(root, f)));
export function itemsOf(root) {
  const all = new Map();
  for (const file of scripts(root)) for (const x of bodies(blankGenerated(fs.readFileSync(path.join(root, file), 'utf8')))) {
    if (!all.has(x.body)) all.set(x.body, { text: x.text, files: new Map() });
    const { files } = all.get(x.body); if (!files.has(file)) files.set(file, `${file}:${x.line} ${x.name}`);
  }
  if (!all.size) throw new Error(`no function found in the scripts of ${root}: nothing was counted`);
  return [...all].map(([body, x]) => ({ file: [...x.files.keys()][0], id: createHash('sha256').update(body).digest('hex').slice(0, 16), text: x.text, bad: x.files.size - 1, at: [...x.files.values()] }));
}

if (process.argv[1] && (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })() === fileURLToPath(import.meta.url)) {
  if (!counting()) { console.error('usage: same-body.mjs --count [--root <dir>] [--items]'); process.exit(2); }
  const items = itemsOf(countRoot(fileURLToPath(new URL('../../', import.meta.url))));
  if (!process.argv.includes('--items')) for (const i of items) if (i.bad) console.log(`${i.at.join(' = ')}: ${i.text.replace(/\s+/g, ' ').slice(0, 100)}`);
  sayCount(items);
}
