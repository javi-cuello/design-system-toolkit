#!/usr/bin/env node
/* The main checkout's installed packages resolve inside it (bin/check's "every installed package is the main
 * checkout's own"). A worktree links the main checkout's node_modules folders (worktree.mjs), so a `pnpm install` run
 * in a worktree writes into the main checkout's folder links that point into that worktree's own .pnpm store; once
 * the worktree is removed every one of them dangles, and whatever needs the package fails as "not installed"
 * (2026-12-03: style-dictionary, then a test-eval case red on every land). Lists each link that dangles or points
 * into .claude/worktrees, with the reinstall that repairs it; exit 1 when any does.
 *
 *   node tools/shared/dep-links.mjs [<main checkout>]
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export function strayLinks(main) {
  const trees = path.join(main, '.claude', 'worktrees') + path.sep;
  const out = [];
  const folders = [];
  const walk = (dir, depth) => {
    let es = [];
    try { es = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of es) {
      if (e.name === '.git' || e.name === '.claude') continue;
      const p = path.join(dir, e.name);
      if (e.name === 'node_modules' && e.isDirectory()) folders.push(p);
      else if (e.isDirectory() && depth < 3 && e.name !== 'node_modules') walk(p, depth + 1);
    }
  };
  walk(main, 0);
  for (const nm of folders) {
    const names = [];
    for (const e of fs.readdirSync(nm, { withFileTypes: true })) {
      if (e.name.startsWith('.')) continue;                       // .pnpm, .bin, .ignored_*: pnpm's own
      if (e.name.startsWith('@') && e.isDirectory()) for (const s of fs.readdirSync(path.join(nm, e.name))) names.push(path.join(e.name, s));
      else names.push(e.name);
    }
    for (const n of names) {
      const p = path.join(nm, n);
      let st; try { st = fs.lstatSync(p); } catch { continue; }
      if (!st.isSymbolicLink()) continue;
      const to = path.resolve(path.dirname(p), fs.readlinkSync(p));
      const why = !fs.existsSync(to) ? 'dangles' : (to + path.sep).startsWith(trees) ? 'points into a worktree' : null;
      if (why) out.push({ dir: path.relative(main, path.dirname(nm)) || '.', name: n, why, to: path.relative(main, to) });
    }
  }
  return out;
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  const main = process.argv[2] || path.dirname(execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8' }).trim());
  const bad = strayLinks(main);
  for (const b of bad) console.log(`${b.dir}/node_modules/${b.name} ${b.why} (${b.to}): cd ${path.join(main, b.dir)} && pnpm install --frozen-lockfile`);
  process.exit(bad.length ? 1 : 0);
}
