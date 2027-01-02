#!/usr/bin/env node
/*
 * tools/toolkit-check/reader-times.mjs — whether a change made one of the readers most checks share much slower.
 *
 *   node tools/toolkit-check/reader-times.mjs [--root <dir>] [--base <commit>]
 *
 * READERS names them. Where a file one of them runs through differs from the base's (gate-base.mjs checkBase, the commit the
 * tree is judged from), this tree's copy and the base's read this tree's own modules, turn about file by file in one process,
 * ROUNDS times; a file's time is its quickest round and a side's the sum of its files', so a burst of load would have to
 * meet the same file, on one side alone, in every round. Over LIMIT times the base's is red, with both figures. Nothing is timed where no reader changed.
 * No base to read: exit 77, said.
 * (step-times.mjs times whole steps by this machine's kept runs: a fresh machine, as the door's, has none; report ec03a773,
 * where strip.mjs's code() went from 0.27 s to 0.95 s unsaid and a page four pieces shared missed its 30 s.)
 * What it does not see: a reader not in READERS; a file it is slow on that this repo has none like; steps under LIMIT that
 * add up over many changes. A reader that is right and must be slower has no way round it: that is the person's to rule.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { importClosure } from '../shared/import-closure.mjs';
import { checkBase } from '../shared/gate-base.mjs';

// each reader: its module, the function it gives, and how that reads one file
const STRIP = 'tools/shared/strip.mjs', READERS = [
  { file: STRIP, name: 'code', read: (fn, f) => fn(f.text) },
  { file: STRIP, name: 'stripComments', read: (fn, f) => fn(f.file, f.text) },
  { file: STRIP, name: 'regexes', read: (fn, f) => fn(f.text) },
  { file: 'tools/shared/module-names.mjs', name: 'moduleNames', read: (fn, f) => fn(f.text) },
  { file: 'tools/shared/import-closure.mjs', name: 'importClosure', read: (fn, f) => fn([f.file], { has: (x) => x !== f.file }) }, // (this file alone: what it names is skipped)
];
// what counts as much slower: half as long again. The widest a reader held to itself has differed is 21%, in ten runs while
// 40 busy children came and went on 12 cores (2 January 2027; 2% in six of them)
const LIMIT = 1.5, ROUNDS = 3;
const secs = (ms) => `${(ms / 1000).toFixed(2)} s`;

/* { said: [line], red: [line] } for the tree at `root` against `base`. */
async function readerTimes(root, base) {
  const git = (...a) => spawnSync('git', ['-C', root, ...a], { encoding: 'utf8', maxBuffer: 1 << 28 }), said = [], red = [];
  const changed = READERS.filter((r) => git('diff', '--quiet', base, '--', ...importClosure([path.join(root, r.file)])).status !== 0);
  if (!changed.length) return { said: ['no shared reader changed: nothing timed'], red };
  const was = fs.mkdtempSync(path.join(os.tmpdir(), 'reader-times-'));
  try {
    const tar = path.join(was, 'base.tar'), out = [git('archive', `--output=${tar}`, base, 'tools/shared'), spawnSync('tar', ['-xf', tar, '-C', was], { encoding: 'utf8' })].find((r) => r.status !== 0);
    if (out) return { said, red: [`the base's readers could not be taken out (${base.slice(0, 9)}): ${(out.stderr || String(out.error)).trim()}`] };
    const files = git('ls-files', '-z', '--', 'tools/*.mjs', 'tools/*.cjs', 'tools/*.js').stdout.split('\0').filter(Boolean).map((f) => path.join(root, f)).filter((f) => fs.existsSync(f)).map((file) => ({ file, text: fs.readFileSync(file, 'utf8') }));
    for (const r of changed) {
      const label = `${path.basename(r.file)} ${r.name}`;
      if (!fs.existsSync(path.join(was, r.file))) { said.push(`${label}: new, nothing to hold it to`); continue; }
      try {
        const [then, now] = await Promise.all([was, root].map(async (d) => (await import(pathToFileURL(path.join(d, r.file)).href))[r.name]));
        if (!then) { said.push(`${label}: new, nothing to hold it to`); continue; }
        if (!now) { red.push(`${label}: gone from ${r.file}: name what took its place in READERS (reader-times.mjs)`); continue; }
        const best = files.map(() => [Infinity, Infinity]);
        for (let k = 0; k < ROUNDS; k++) files.forEach((f, n) => { for (const side of (k + n) % 2 ? [1, 0] : [0, 1]) { const at = performance.now(); r.read(side ? now : then, f); best[n][side] = Math.min(best[n][side], performance.now() - at); } });
        const [was0, is] = [0, 1].map((side) => best.reduce((sum, b) => sum + b[side], 0)), line = `${label}: ${secs(is)} over ${files.length} files, ${secs(was0)} at ${base.slice(0, 9)}`;
        if (is > LIMIT * was0) red.push(`${line}: over ${LIMIT} times as slow, and every check that reads through it pays that: make it quicker`); else said.push(line);
      } catch (e) { red.push(`${label}: could not be run: ${e.message}`); }
    }
  } finally { fs.rmSync(was, { recursive: true, force: true }); }
  return { said, red };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) {
  const val = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
  const root = path.resolve(val('--root') || path.join(path.dirname(fileURLToPath(import.meta.url)), '../..')), { base, bad } = val('--base') ? { base: val('--base') } : checkBase(root);
  if (bad) { console.log(bad); process.exit(1); }
  if (!base) { console.log('no main to hold the readers to: nothing timed'); process.exit(77); }
  const { said, red } = await readerTimes(root, base);
  for (const l of said) console.log(l);
  for (const l of red) console.log(`RED  ${l}`);
  process.exit(red.length ? 1 : 0);
}
