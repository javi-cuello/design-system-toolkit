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
 * guardLinked stops the cause before it writes: pnpm runs it as an updateConfig hook (pnpmfile.cjs, named by each
 * folder's pnpm-workspace.yaml) before every command that reads its settings. In a folder whose node_modules is a link
 * it refuses the commands that write there, saying what to do instead, and lets --lockfile-only through: the safe way
 * to bump a package from a worktree. A preinstall script did this until 2026-12-23, but pnpm 12 runs it only for a
 * whole install, so add, update <pkg>, remove and rebuild passed it (2026-12-19, 188 links left dangling; report
 * 17eabbad, 91 more). pnpm gives the hook no command, so it is read from pnpm's own process, the hook's parent.
 * --ignore-pnpmfile skips the hook; the listing above catches what that wrote.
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
const linkedInstall = (dir) => { try { return fs.lstatSync(path.join(dir, 'node_modules')).isSymbolicLink(); } catch { return false; } };

/* The pnpm commands let through a link: each was run through one in a scratch folder (pnpm 12.30.1) and wrote nothing
   behind it (`ci`, `clean` remove the link itself first). A list of the ones that write missed two names; any other is
   refused, a new one of pnpm's included. An option's own value is no command. */
const SAFE = new Set(['run', 'exec', 'test', 'start', 'stop', 'list', 'ls', 'why', 'outdated', 'view', 'config', 'get', 'store', 'bin', 'root', 'help', 'ci', 'clean']);
const TAKES_VALUE = new Set(['-C', '--dir', '-F', '--filter', '--filter-prod', '--reporter', '--loglevel']);
/* The names pnpm runs under: itself and its short name pn; pnpm.mjs under node; and pnpm-native, the binary that file
   downloads and starts under corepack, as CI does (pnpm's own bin/pnpm.mjs, https://www.npmjs.com/package/pnpm?activeTab=code). */
const PNPM = /^(pn|pnpm(-native)?)(\.(exe|[cm]?js))?$/;
const parentCommand = () => { try { return execFileSync('ps', ['-o', 'args=', '-p', String(process.ppid)], { encoding: 'utf8', timeout: 3000 }).trim(); } catch { return ''; } };
export function guardLinked(config, command = parentCommand) {
  if (!linkedInstall(config.dir || process.cwd())) return config;
  const said = command(), words = said.split(/\s+/), pnpm = words.findIndex((w) => PNPM.test(path.basename(w)));
  const args = words.slice(pnpm + 1), word = args.find((a, i) => !a.startsWith('-') && !TAKES_VALUE.has(args[i - 1]));
  // a command that cannot be read is refused: it may be one that writes
  if (pnpm >= 0 && (word === undefined || SAFE.has(word) || args.includes('--lockfile-only'))) {
    config.verifyDepsBeforeRun = false;                           // run, exec and test otherwise install first, through the link
    return config;
  }
  throw new Error(`refused: ${path.join(config.dir || process.cwd(), 'node_modules')} is a link to the main checkout's (a worktree), and ${said || 'this command, which could not be read,'} is not one known to leave its packages alone: an install here points them into this worktree, all dangling once it is removed. Run a script as pnpm run <script>. Change the lockfile alone with --lockfile-only (pnpm update <pkg> --lockfile-only, pnpm add <pkg> --lockfile-only), or rm node_modules here first and install into this worktree's own folder.`);
}

if (isMain) {
  const main = process.argv[2] || path.dirname(execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8' }).trim());
  const bad = strayLinks(main);
  // one line per folder: its count, one example, and the reinstall (a removed worktree leaves hundreds)
  const by = new Map();
  for (const b of bad) (by.get(b.dir) || by.set(b.dir, []).get(b.dir)).push(b);
  for (const [dir, bs] of by) console.log(`${dir}/node_modules: ${bs.length} package link(s) that dangle or point into a worktree, e.g. ${bs[0].name} (${bs[0].why}): cd ${path.join(main, dir)} && rm -rf node_modules && pnpm install --frozen-lockfile`);
  process.exit(bad.length ? 1 : 0);
}
