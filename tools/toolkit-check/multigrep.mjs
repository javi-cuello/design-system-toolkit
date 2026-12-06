/*
 * Which tracked files name which fixed strings, in one pass: what `git grep -l -F <needle>` says for each needle,
 * for every needle at once. closing.mjs asked git once per deleted file (1443 spawns, 31 s, on a project that
 * had deleted many), and one `git grep -f` over all of them was no faster (git matches each pattern in turn).
 * Here git lists the files (the same pathspec), and each is read once and scanned by an Aho-Corasick automaton
 * over its bytes, which is what git's own match is: a byte substring, binary files included.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

/* needles: strings. Returns Map needle -> [files, in git's order]. */
export function namedIn(repo, needles, pathspec = ['.']) {
  const hits = new Map(needles.map((n) => [n, []]));
  if (!needles.length) return hits;
  // several automata, so the tables (about 1 KB a needle byte) stay bounded; each file is read once and scanned by all
  const machines = [];
  for (let at = 0; at < needles.length; at += CHUNK) machines.push(automaton(needles.slice(at, at + CHUNK), at));
  const files = execFileSync('git', ['-C', repo, 'ls-files', '-z', '--', ...pathspec], { encoding: 'utf8', maxBuffer: 1 << 28 }).split('\0').filter(Boolean);
  for (const f of files) {
    let buf;
    // a symlink is not searched: git grep reads no link's target text
    try { const abs = path.join(repo, f); buf = fs.lstatSync(abs).isFile() ? fs.readFileSync(abs) : null; } catch { buf = null; }
    if (!buf) continue;
    const found = new Set();
    for (const { next, word, link, base } of machines) {
      let s = 0;
      for (let i = 0; i < buf.length; i++) {
        s = next[s * 256 + buf[i]];
        for (let n = word[s] >= 0 ? s : link[s]; n > 0; n = link[n]) found.add(base + word[n]);
      }
    }
    for (const i of [...found].sort((a, b) => a - b)) hits.get(needles[i]).push(f);
  }
  return hits;
}

// chosen: the table costs ~1 KB a needle byte, so 2000 needles of ~15 bytes stay near 30 MB (review 2026-12-06)
const CHUNK = 2000;

/* The automaton of some needles: a dense table, one lookup a byte; `link` runs from a state to the nearest
   shorter state that ends a needle, so a needle inside another is found. */
function automaton(list, base) {
  const words = list.map((n) => Buffer.from(n, 'utf8'));
  let size = 1; for (const w of words) size += w.length;
  const next = new Int32Array(size * 256).fill(-1), fail = new Int32Array(size), word = new Int32Array(size).fill(-1), link = new Int32Array(size);
  let nodes = 1;
  words.forEach((w, i) => {
    let s = 0;
    for (const b of w) { if (next[s * 256 + b] < 0) next[s * 256 + b] = nodes++; s = next[s * 256 + b]; }
    if (word[s] < 0) word[s] = i;
  });
  const queue = [];
  for (let b = 0; b < 256; b++) { const t = next[b]; if (t < 0) next[b] = 0; else { fail[t] = 0; link[t] = 0; queue.push(t); } }
  for (let q = 0; q < queue.length; q++) {
    const s = queue[q];
    for (let b = 0; b < 256; b++) {
      const t = next[s * 256 + b], f = next[fail[s] * 256 + b];
      if (t < 0) next[s * 256 + b] = f;
      else { fail[t] = f; link[t] = word[f] >= 0 ? f : link[f]; queue.push(t); }
    }
  }
  return { next, word, link, base };
}
