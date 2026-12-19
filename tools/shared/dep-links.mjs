#!/usr/bin/env node
/* The main checkout's installed packages resolve inside it (bin/check's "every installed package is the main
 * checkout's own"). A worktree links the main checkout's node_modules folders (worktree.mjs), so a `pnpm install` run
 * in a worktree writes into the main checkout's folder links that point into that worktree's own .pnpm store; once
 * the worktree is removed every one of them dangles, and whatever needs the package fails as "not installed"
 * (2026-12-03: style-dictionary, then a test-eval case red on every land). Lists each link that dangles or points
 * into .claude/worktrees, with the reinstall that repairs it; exit 1 when any does. The reinstall starts from an empty
 * folder: a frozen install over it left .pnpm/node_modules's hoisted links pointing into the worktree (2026-12-17, 182).
 *
 *   node tools/shared/dep-links.mjs [<main checkout>]
 *
 * Each tool's package.json preinstall runs it with --refuse-linked, so the cause is stopped before it writes: in a
 * folder whose node_modules is a link (a worktree's), it exits 1 saying to install in the main checkout once landed
 * (2026-12-19: a semver bump's install in a worktree left 188 links dangling and two lands dropped; report 022b345e).
 *
 *   node ../shared/dep-links.mjs --refuse-linked
 * pnpm 12 runs a root preinstall only for a whole install (pnpm install, update with no package, dedupe): pnpm add,
 * update <pkg>, remove, rebuild and --ignore-scripts skip it (review of d9e60bcc, tried in a scratch folder), and the
 * after-the-fact check above stays for those. A .pnpmfile.cjs preResolution hook would catch them, but it adds a
 * checksum to each lockfile and refuses --lockfile-only too, the safe way to bump a package from a worktree.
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
      // (a node_modules that is itself a link is its target's folder, and that folder is the one read)
      if (e.name === 'node_modules' && (e.isDirectory() || e.isSymbolicLink())) folders.push(p);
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
    // the store's packages, and its hoisted links (.pnpm/node_modules, links themselves, not a package)
    for (const pkg of ls(path.join(nm, '.pnpm'))) if (pkg.isDirectory()) all.push(...links(path.join(nm, '.pnpm', pkg.name, pkg.name === 'node_modules' ? '' : 'node_modules')));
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

const isMain = (() => { try { return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } })();
export function linkedInstall(dir) { try { return fs.lstatSync(path.join(dir, 'node_modules')).isSymbolicLink(); } catch { return false; } }

if (isMain && process.argv[2] === '--refuse-linked') {
  if (linkedInstall(process.cwd())) {
    console.error(`pnpm install refused: ${process.cwd()}/node_modules is a link to the main checkout's (a worktree), and an install here rewrites its packages to point into this worktree, all dangling once it is removed. Change the lockfile alone with --lockfile-only (pnpm update <pkg> --lockfile-only, pnpm add <pkg> --lockfile-only), or rm node_modules here first and install into this worktree's own folder.`);
    process.exit(1);
  }
} else if (isMain) {
  const main = process.argv[2] || path.dirname(execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8' }).trim());
  const bad = strayLinks(main);
  // one line per folder: its count, one example, and the reinstall (a removed worktree leaves hundreds)
  const by = new Map();
  for (const b of bad) (by.get(b.dir) || by.set(b.dir, []).get(b.dir)).push(b);
  for (const [dir, bs] of by) console.log(`${dir}/node_modules: ${bs.length} package link(s) that dangle or point into a worktree, e.g. ${bs[0].name} (${bs[0].why}): cd ${path.join(main, dir)} && rm -rf node_modules && pnpm install --frozen-lockfile`);
  process.exit(bad.length ? 1 : 0);
}
