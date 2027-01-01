/*
 * tools/shared/green-tags.cjs — the one form of the tags that say a commit was checked green, and their reading.
 *
 * `green/<UTC time>`: bin/land's, on each toolkit tip it checked whole (land.mjs), and bin/after-main's, on a main tip whose
 * Mac steps passed after the door merged it (after-main.mjs), both through pushGreen; the only commits a project may pin (PS4). `project-green/<UTC time>`: a project's, on each green push of its default branch (PS5): its
 * pre-push gate (project-check/pre-push.mjs) writes the commit it found green to PENDING, and once origin's default
 * branch has it (the push moved refs/remotes/origin/<default>: a dry run, a refused push or a push to another remote
 * moves none) its reference-transaction hook (project-check/tag-green.mjs, run past RT_FILTER) tags it here and on
 * origin. The only commits a copy of the project is taken from (trial.cjs freeze, project-check/upgrade-notices.mjs),
 * through onDefault (the freeze through onOrigin, which reads origin itself and writes nothing into the project): a tag
 * whose commit origin's default branch does not hold is never taken. The time is UTC to the
 * second, so names sort by time; a name of another form (one pushed by hand) is never read as one, however it sorts.
 * CommonJS, so trial.cjs requires it; pin.mjs loads it only after a hand-off. Tested by project-check/test-pin.mjs,
 * test-pre-push.mjs, test-upgrade-notices.mjs and snapshot/test-judged-homes.mjs.
 */
const { spawnSync } = require('child_process');
const GREEN = 'green/';
const PROJECT_GREEN = 'project-green/';
const STAMP = /^\d{8}T\d{6}Z$/;

/* `prefix` and the UTC time to the second: green/20261216T120000Z. */
const tagAt = (prefix, at = new Date()) => prefix + at.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');

/* Commit `sha` tagged green/<UTC time> on repo `dir`'s origin, quiet and bounded (quiet-git.cjs): { tag, ok, why }, why
   git's last line where the push failed. */
function pushGreen(dir, sha, at = new Date()) {
  const tag = tagAt(GREEN, at), r = require('./quiet-git.cjs').quietGit(dir, ['push', '-q', 'origin', `${sha}:refs/tags/${tag}`]);
  return { tag, ok: r.status === 0, why: r.why || '' };
}

/* The tags of `prefix` in tagAt's form, newest first ([{ tag, sha }], sha the commit), from lines of `<sha> <ref>` as
   `git ls-remote --tags` and `git show-ref -d --tags` print them: an annotated tag's commit is its `^{}` line. */
function tagsOf(out, prefix) {
  const at = new Map();
  for (const l of String(out || '').split('\n').filter(Boolean)) {
    const [sha, ref = ''] = l.trim().split(/\s+/), name = ref.replace(/^refs\/tags\//, ''), tag = name.replace(/\^\{\}$/, '');
    if (ref.startsWith('refs/tags/') && tag.startsWith(prefix) && STAMP.test(tag.slice(prefix.length)) && (name !== tag || !at.has(tag))) at.set(tag, sha);
  }
  return [...at].map(([tag, sha]) => ({ tag, sha })).sort((a, b) => b.tag.localeCompare(a.tag));
}

/* The time a tag names, in ms, or null where it is not of tagAt's form. */
const timeOf = (tag) => { const m = /(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/.exec(tag); return m ? Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]) : null; };

/* The newest tag of `prefix` in repo `dir` whose commit origin's default branch holds (refs/remotes/origin/<default>,
   origin/HEAD's name else main): { tag, sha, def, behind }, behind the commits that branch has beyond it; null where
   none does or the repo has no such branch. Its local refs: a fetch brings origin's. */
function onDefault(dir, prefix) {
  const git = (...a) => spawnSync('git', ['-C', dir, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  const o = git('symbolic-ref', '-q', '--short', 'refs/remotes/origin/HEAD');
  const def = (o.status === 0 && o.stdout.trim().replace(/^origin\//, '')) || 'main', ref = `refs/remotes/origin/${def}`;
  if (git('rev-parse', '--verify', '-q', `${ref}^{commit}`).status !== 0) return null;
  for (const t of tagsOf(git('show-ref', '-d', '--tags').stdout, prefix)) {
    if (git('merge-base', '--is-ancestor', t.sha, ref).status === 0) return { ...t, def, behind: Number(git('rev-list', '--count', `${t.sha}..${ref}`).stdout.trim()) || 0 };
  }
  return null;
}

/* onDefault read from origin itself, writing nothing into repo `dir` (project-separation decision 5): origin's tags of
   `prefix` and its default branch's tip listed (`git ls-remote`, bounded, prompts off: no terminal prompt, ssh in batch
   mode with a connect timeout, no credential manager dialog), the newest of those and this clone's own tags whose
   commit that tip holds. Each read of origin runs through quiet-git.cjs runGroup (its own process group, killed
   whole once it ends or runs past the bound, so a hung ssh goes with git). Where this clone lacks the tip, it is fetched
   into `scratch()`, a fresh folder the caller owns and removes: a bare repo borrowing this clone's objects
   (objects/info/alternates, read only), so only what this clone lacks crosses the wire, and the ancestry is asked there;
   a tag whose commit is not under the tip is then absent, so refused. { tag, sha, def, behind, from, newer, unread }:
   from, the git dir holding the commit where it is not `dir`; newer, a tag origin lists that is newer than this clone's
   own refs alone give; unread, why origin was not read (or lists no default branch), this clone's tags taken instead
   (onDefault), or { unread } alone where this clone has none. A repo with no origin: onDefault. Limit: the fetch goes
   to origin's URL from the scratch repo, so a credential setting kept in this clone's own config alone is not used; it
   then fails, said. */
function onOrigin(dir, prefix, { scratch }) {
  const git = (cwd, ...a) => spawnSync('git', ['-C', cwd, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  const local = onDefault(dir, prefix);
  const url = git(dir, 'remote', 'get-url', 'origin');
  if (url.status !== 0) return local;
  // (never asking, bounded: quiet-git.cjs, their one owner; the ssh this clone would run kept)
  const { quietEnv, originTimeoutMs, runGroup } = require('./quiet-git.cjs');
  const ms = originTimeoutMs(), env = quietEnv(dir);
  const net = (cwd, ...a) => runGroup('git', ['-C', cwd, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: ms, env });
  // (git's line masked, privacy.cjs maskWhy: an https origin's carries its URL, and the URL a private project's label)
  const why = (r) => (r.over ? `timed out after ${ms / 1000} s` : require('./privacy.cjs').maskWhy((r.stderr || '').trim().split('\n').pop() || `git exited ${r.status}`, dir, url.stdout.trim()));
  const unread = (w) => (local ? { ...local, unread: w } : { unread: w });
  const ls = net(dir, 'ls-remote', '--symref', 'origin', 'HEAD', 'refs/heads/*', `refs/tags/${prefix}*`);
  if (ls.status !== 0) return unread(why(ls));
  const o = git(dir, 'symbolic-ref', '-q', '--short', 'refs/remotes/origin/HEAD');
  const def = (/^ref: refs\/heads\/(\S+)\tHEAD$/m.exec(ls.stdout) || [])[1] || (o.status === 0 && o.stdout.trim().replace(/^origin\//, '')) || 'main';
  let tip = (ls.stdout.split('\n').find((l) => l.endsWith(`\trefs/heads/${def}`)) || '').split('\t')[0];
  if (!tip) return unread(`origin lists no branch ${def}`);
  let at = dir, from = null;
  if (git(dir, 'cat-file', '-e', `${tip}^{commit}`).status !== 0) {
    // (this clone lacks origin's tip: fetched into the scratch repo, never here, a fetch here moving this clone's refs)
    from = scratch();
    const objects = git(dir, 'rev-parse', '--path-format=absolute', '--git-path', 'objects').stdout.trim();
    if (git(from, 'init', '-q', '--bare').status !== 0) return unread('a scratch repo could not be made');
    require('fs').writeFileSync(require('path').join(from, 'objects', 'info', 'alternates'), `${objects}\n`);
    const f = net(from, '-c', 'gc.auto=0', '-c', 'maintenance.auto=false', 'fetch', '-q', '--no-tags', '--no-write-fetch-head', url.stdout.trim(), `+refs/heads/${def}:refs/origin-default`);
    if (f.status !== 0) return unread(why(f));
    tip = git(from, 'rev-parse', 'refs/origin-default').stdout.trim();
    at = from;
  }
  // (newer: only a tag origin itself lists, never one of this clone's own that its stale origin refs left out)
  const listed = new Set(tagsOf(ls.stdout, prefix).map((t) => `${t.tag} ${t.sha}`));
  for (const t of tagsOf(`${ls.stdout}\n${git(dir, 'show-ref', '-d', '--tags').stdout}`, prefix)) {
    if (git(at, 'merge-base', '--is-ancestor', t.sha, tip).status === 0) return { ...t, def, behind: Number(git(at, 'rev-list', '--count', `${t.sha}..${tip}`).stdout.trim()) || 0, from, newer: listed.has(`${t.tag} ${t.sha}`) && (!local || t.tag > local.tag) };
  }
  return null;
}

/* The commit a project's pre-push gate found green on a push of its default branch, waiting for origin to have it: a
   file in the repo's git dir. */
const PENDING = 'project-green-pending';
/* The reference-transaction shim's opening lines (init.mjs writes them; the hook runs on every ref change, a commit's
   too): node starts only once a transaction is committed that moved one of origin's branches, a green commit waiting. */
const RT_FILTER = `[ "$1" = committed ] || exit 0\ncase "$(cat)" in *" refs/remotes/origin/"*) ;; *) exit 0 ;; esac\n[ -f "$(git rev-parse --git-dir)/${PENDING}" ] || exit 0\n`;

/* What a repo lacks to tag its green pushes: its reference-transaction hook handing them to tag-green.mjs (init.mjs
   writes it). '' when it has it. Said by the push gate on each green main push and by the project's check; a warning,
   never red: a missing tag leaves copies on an older commit, said, and skips no gate. */
const MISSING_TAG_HOOK = 'no reference-transaction hook hands a pushed commit to tools/project-check/tag-green.mjs, so green pushes get no project-green tag: run tools/project-check/init.mjs --repo <dir>, which writes it';
function tagHookMissing(repo) {
  const r = spawnSync('git', ['-C', repo, 'rev-parse', '--path-format=absolute', '--git-path', 'hooks'], { encoding: 'utf8' });
  const hooks = r.status === 0 ? r.stdout.trim() : '';
  let text = ''; try { text = hooks ? require('fs').readFileSync(require('path').join(hooks, 'reference-transaction'), 'utf8') : ''; } catch { /* no hook file: said */ }
  return /tag-green\.mjs/.test(text) ? '' : MISSING_TAG_HOOK;
}

module.exports = { GREEN, PROJECT_GREEN, tagAt, pushGreen, tagsOf, timeOf, onDefault, onOrigin, PENDING, RT_FILTER, tagHookMissing };
