/*
 * tools/shared/kept-tree.cjs — a repo's working tree as it stood before something else writes in it, so a land can tell
 * what a project's build changed and put it back exactly (land.mjs rederive). What git holds is git's to give back; every
 * file it does not hold as it stands (changed, staged or untracked), and each of `also`, is copied aside. A file git
 * ignores is not read, unless in `also`. Tested by test-land-contracts.mjs.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { gitIn } = require('./quiet-git.cjs');

/* Every path git status names, from the repo's top: Map(path → untracked?). */
function statusOf(top) {
  // (never trimmed, as gitIn does: a line's first letter may be a space)
  const out = execFileSync('git', ['-C', top, 'status', '--porcelain', '-z', '--no-renames', '--untracked-files=all'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 });
  return new Map(out.split('\0').filter(Boolean).map((l) => [l.slice(3), l.startsWith('??')]));
}
const stat = (f) => fs.lstatSync(f, { throwIfNoEntry: false });
function same(a, b) {
  const x = stat(a), y = stat(b);
  if (!x || !y) return !x && !y;
  if (x.isSymbolicLink() || y.isSymbolicLink()) return x.isSymbolicLink() && y.isSymbolicLink() && fs.readlinkSync(a) === fs.readlinkSync(b);
  return x.mode === y.mode && x.size === y.size && fs.readFileSync(a).equals(fs.readFileSync(b));
}
const copy = (from, to) => { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.cpSync(from, to, { verbatimSymlinks: true, mode: fs.constants.COPYFILE_FICLONE }); };

/* The tree of the repo at `top` as it is now: { loose, changed(), back(), drop() }. `loose`: what git does not hold as it
   stands. changed(): { made: tracked files that were clean, fresh: untracked files not there before, held: files copied
   aside that are no longer as they were }. back(): each of those as it was. drop(): the copies gone. */
function keepTree(top, also = []) {
  const was = statusOf(top), aside = fs.mkdtempSync(path.join(os.tmpdir(), `kept-tree-${process.pid}-`));
  // (a folder git names is another repo's, which is not this one's to keep)
  const kept = [...new Set([...was.keys(), ...also])].filter((f) => !stat(path.join(top, f))?.isDirectory());
  const drop = () => fs.rmSync(aside, { recursive: true, force: true });
  try { for (const f of kept) if (stat(path.join(top, f))) copy(path.join(top, f), path.join(aside, f)); } catch (e) { drop(); throw e; }
  const changed = () => {
    const now = [...statusOf(top)].filter(([f]) => !was.has(f) && !kept.includes(f));
    const held = kept.filter((f) => !same(path.join(top, f), path.join(aside, f)));
    return { made: now.filter(([, untracked]) => !untracked).map(([f]) => f), fresh: now.filter(([, untracked]) => untracked).map(([f]) => f), held };
  };
  const back = () => {
    const { made, fresh, held } = changed();
    if (made.length) gitIn(top, '--literal-pathspecs', 'restore', '--source=HEAD', '--worktree', '--', ...made);
    for (const f of [...fresh, ...held]) fs.rmSync(path.join(top, f), { recursive: true, force: true });
    for (const f of held) if (stat(path.join(aside, f))) copy(path.join(aside, f), path.join(top, f));
  };
  return { loose: [...was.keys()], changed, back, drop };
}

module.exports = { keepTree };
