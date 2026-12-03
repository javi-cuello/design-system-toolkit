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
  // both sides on-disk (realpath.native): a folder on the way may itself be a link, and the disk ignores case
  const real = (p) => { try { return fs.realpathSync.native(p); } catch { return null; } };
  const trees = (real(path.join(main, '.claude', 'worktrees')) || path.join(main, '.claude', 'worktrees')) + path.sep;
  const ls = (dir) => { try { return fs.readdirSync(dir, { withFileTypes: true }); } catch { return []; } };
  const out = [];
  const folders = [];
  const walk = (dir, depth) => {
    for (const e of ls(dir)) {
      if (e.name === '.git' || e.name === '.claude') continue;
      const p = path.join(dir, e.name);
      if (e.name === 'node_modules' && e.isDirectory()) folders.push(p);
      else if (e.isDirectory() && depth < 4) walk(p, depth + 1);
    }
  };
  walk(main, 0);
  // a folder's package links: its own top level and @scope, and the store's (.pnpm/<pkg>/node_modules/<dep>) beneath it
  const links = (nm) => {
    const names = [];
    for (const e of ls(nm)) {
      if (e.name.startsWith('.')) continue;                       // .bin, .ignored_*: pnpm's own
      if (e.name.startsWith('@') && e.isDirectory()) for (const s of ls(path.join(nm, e.name))) names.push(path.join(nm, e.name, s.name));
      else names.push(path.join(nm, e.name));
    }
    return names;
  };
  for (const nm of folders) {
    const all = links(nm);
    for (const pkg of ls(path.join(nm, '.pnpm'))) if (pkg.isDirectory()) all.push(...links(path.join(nm, '.pnpm', pkg.name, 'node_modules')));
    for (const p of all) {
      let st; try { st = fs.lstatSync(p); } catch { continue; }
      if (!st.isSymbolicLink()) continue;
      const to = real(p);
      const why = !to ? 'dangles' : (to + path.sep).startsWith(trees) ? 'points into a worktree' : null;
      if (why) out.push({ dir: path.relative(main, path.dirname(nm)) || '.', name: path.relative(nm, p), why, to: to ? path.relative(main, to) : fs.readlinkSync(p) });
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
