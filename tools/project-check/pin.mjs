#!/usr/bin/env node
/*
 * tools/project-check/pin.mjs — a project pins the toolkit commit its gates run at
 * (project separation PS4: a project moves up when it chooses).
 *
 *   node tools/project-check/pin.mjs <repo> <commit|main>   set the pin: a commit a land checked whole (its `green/`
 *                                                         tag on origin; `main`: the newest), written to the
 *                                                         project's snapshot.config.json as `toolkitPin`
 *
 * The toolkit's entries a project's own files call (init.mjs's shims: project-check/check.mjs, pre-push.mjs,
 * commit-msg.mjs, tokens/build.mjs) and its parity run (parity/run.mjs) call `handOff` first: where the project names a `toolkitPin` other than the
 * commit this toolkit is at, the entry runs again from a copy of the toolkit at that commit (`~/.toolkit/pins/<sha>`,
 * a shared clone of this repo, never one of its worktrees), its arguments, input and exit code passed through, so
 * main's changes reach a project's gates only when the project moves its pin. No pin: the live toolkit, as before.
 * bin/land tags each tip it checked whole and pushed (`green/<UTC time>`, greenTag below): a batch's earlier commits
 * reach main unchecked alone, so only a tagged tip is pinned. Setting the pin re-derives the project's contracts with
 * the pinned copy's own tools and commits both in one project commit (bump below); bin/land's post-push re-derive
 * leaves a pinned project alone (land-projects.mjs rederive). Each newest green tag is run over every project's copy by
 * upgrade-notices.mjs, which files a project an upgrade notice where the tag turns its copy red, nags a pin
 * PIN_WEEKS behind, and then prunes the copies neither that tag nor any project pins (prunePins). Left for a later piece of PS4: bin/land's re-derive removed once every project pins. Tested by test-pin.mjs (the CLI) and test-land.mjs (the tag).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const TOOLKIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
// (before a hand-off, what a pinned run passes through of the live checkout is this file, node's own and two modules
// that load nothing but node's own: toolkit-pin.cjs, the pin's one reader and writer, and quiet-git.cjs, git that never
// prompts and its bound; every other helper is loaded when needed, after it)
const req = createRequire(import.meta.url);
const { pinOf, pinFrom, writePin } = req('../shared/toolkit-pin.cjs');
const { gitIn: git, quietGit, fetchTimeoutMs } = req('../shared/quiet-git.cjs');
const readRepoConfig = (repo) => req('../shared/repo-config.cjs').readRepoConfig(repo);
export const PINS = () => process.env.TOOLKIT_PINS || path.join(os.homedir(), '.toolkit', 'pins');
const tryGit = (dir, ...args) => { try { return git(dir, ...args); } catch { return null; } };

/* The tag bin/land pushes on the tip it checked whole, `green/` and the UTC time to the second (green-tags.cjs, its form's
   one owner, loaded only when called: never before a hand-off). */
const tags = () => req('../shared/green-tags.cjs');
export const greenTag = (at = new Date()) => tags().tagAt(tags().GREEN, at);
/* Origin's green tags, newest first ({ tag, sha }), read from origin itself (a local tag of that name vouches for
   nothing); null where origin cannot be asked. Only names greenTag makes, so a hand-pushed `green/x` never sorts first. */
export function greens(toolkit = TOOLKIT) {
  // (never a prompt, bounded, its process group killed past the bound: quiet-git.cjs)
  const r = quietGit(toolkit, ['ls-remote', '--tags', 'origin', `refs/tags/${tags().GREEN}*`]);
  return r.status !== 0 ? null : tags().tagsOf(r.stdout, tags().GREEN);
}

/* A pin as a full commit of this repo: fetched once where it is not here yet, bounded by a transfer's bound (quiet-git.cjs
   fetchTimeoutMs); null where origin has none either; thrown, saying why, where origin could not be fetched (a fetch cut
   short is never said as a commit origin lacks). */
export function resolvePin(pin, toolkit = TOOLKIT) {
  const at = () => tryGit(toolkit, 'rev-parse', '--verify', '-q', `${pin}^{commit}`);
  if (at()) return at();
  const f = quietGit(toolkit, ['fetch', '-q', 'origin'], { ms: fetchTimeoutMs() });
  if (f.status !== 0) throw new Error(`the toolkit's origin could not be fetched (${f.why}): try again when it answers`);
  return at();
}

/* The toolkit at `sha`, made once and then left alone: a local clone checked out detached, its node_modules each
   installed from the pin's own lockfile (worktree.mjs link, `own`: never linked to the main checkout's, so main's
   later installs never reach it and nothing is changed under a pinned run using it), moved into place whole so a
   run that stops half way, or an install that fails, leaves no copy a later run would trust; under a lock, so two
   first runs of one pin make it once. The lock waits an hour: a first copy installs each folder in turn. Limit: an
   ignored executable (a built binary) is linked to the main checkout's, as in a worktree, and follows its rebuilds. */
const LOCK_WAIT = 60 * 60 * 1000;
export async function pinnedCopy(sha, toolkit = TOOLKIT) {
  const dir = path.join(PINS(), sha);
  if (tryGit(dir, 'rev-parse', 'HEAD') === sha) return dir;
  const { link, locked, unserved } = await import('../shared/worktree.mjs');
  const main = path.dirname(git(toolkit, 'rev-parse', '--path-format=absolute', '--git-common-dir'));
  fs.mkdirSync(PINS(), { recursive: true });
  return locked(path.join(PINS(), `.${sha}.lock`), () => {
    if (tryGit(dir, 'rev-parse', 'HEAD') === sha) return dir;
    const tmp = fs.mkdtempSync(path.join(PINS(), `.${sha.slice(0, 12)}-`));
    try {
      // (a local clone, its objects its own, never borrowed from this checkout's; marked as the pin, which trial.cjs's
      // write guard reads: a clean copy at its own pin stands, behind main by design)
      execFileSync('git', ['clone', '-q', '--no-checkout', toolkit, tmp], { stdio: ['ignore', 'pipe', 'pipe'] });
      git(tmp, 'checkout', '-q', '--detach', sha);
      git(tmp, 'config', 'toolkit.pin', sha);
      console.error(`pin ${sha.slice(0, 10)}: a copy of the toolkit at this commit, made once in ${dir}`);
      const said = link(main, tmp, undefined, true);
      for (const l of said) console.error(`pin ${sha.slice(0, 10)}: ${l}`);
      const failed = unserved(said);
      if (failed.length) throw new Error(`the toolkit at ${sha.slice(0, 10)} could not be installed: ${failed.join('; ')}`);
      fs.rmSync(dir, { recursive: true, force: true }); // (not at the pin, checked under the lock: a copy left half way)
      fs.renameSync(tmp, dir);
    } catch (e) { fs.rmSync(tmp, { recursive: true, force: true }); throw e; }
    return dir;
  }, LOCK_WAIT);
}

/* The copies in PINS no one needs removed: each folder named as a full commit not in `keep` (upgrade-notices.mjs keeps the
   newest green tag's and every project's pin), save one a pinnedCopy is making now (its `.<sha>.lock` there); and a
   half-made one (`.<first 12>-…`, pinnedCopy's) that no live maker's lock holds: one whose maker was killed (a 10 s probe
   once did so every session) or that has no lock at all. A lock is live as worktree.mjs locked reads it: its pid alive,
   or no pid written yet and made under 10 s ago. Returns the commits removed. Limit: a pin named only on a project's
   branch, or a run from a copy whose project has since moved its pin, is not seen; the next run makes the copy again. */
export function prunePins(keep) {
  const held = new Set(keep.filter(Boolean));
  let names = []; try { names = fs.readdirSync(PINS()); } catch { return []; }
  const gone = names.filter((n) => /^[0-9a-f]{40}$/.test(n) && !held.has(n) && !fs.existsSync(path.join(PINS(), `.${n}.lock`)));
  for (const n of gone) fs.rmSync(path.join(PINS(), n), { recursive: true, force: true });
  const live = (lock) => {
    let pid = 0; try { pid = Number(fs.readFileSync(path.join(lock, 'pid'), 'utf8')); } catch { /* not written yet */ }
    if (pid) try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; }
    try { return Date.now() - fs.statSync(lock).mtimeMs < 10000; } catch { return false; }
  };
  for (const n of names) {
    const m = /^\.([0-9a-f]{12})-/.exec(n);
    if (m && !names.some((l) => l.startsWith(`.${m[1]}`) && l.endsWith('.lock') && live(path.join(PINS(), l)))) fs.rmSync(path.join(PINS(), n), { recursive: true, force: true });
  }
  return gone;
}

/* Whether this toolkit is the pin itself: at that commit with no tracked file changed (the main checkout's own
   uncommitted edits are never a pinned project's gates). */
const atPin = (sha) => tryGit(TOOLKIT, 'rev-parse', 'HEAD') === sha && tryGit(TOOLKIT, 'status', '--porcelain', '--untracked-files=no') === '';

/* Run `entry` (a path inside the toolkit) from the project's pinned commit instead of here, and exit with it;
   returns where there is nothing to hand off: no pin, or this toolkit at the pin (so the pinned copy's own run, and
   anything it starts through the project's shims, the push hook's bin/check among them, stays at the pin). The
   variables that point git at a repository (`git rev-parse --local-env-vars`: GIT_DIR, GIT_WORK_TREE and the rest,
   which a hook run from a subfolder or a project's worktree sets) are set aside for the pin's own git calls and given
   back to the entry it hands off to; the rest (GIT_ASKPASS, GIT_SSH_COMMAND) stay for a fetch. */
export async function handOff(repo, entry) {
  const p = repo && pinOf(repo);
  if (!p) return;
  const pin = p.sha || p.pin;
  const local = new Set((tryGit(os.tmpdir(), 'rev-parse', '--local-env-vars') || 'GIT_DIR\nGIT_WORK_TREE\nGIT_INDEX_FILE\nGIT_COMMON_DIR\nGIT_PREFIX').split('\n'));
  const hook = Object.fromEntries(Object.entries(process.env).filter(([k]) => local.has(k)));
  for (const k of Object.keys(hook)) delete process.env[k];
  let dir, sha, root;
  try {
    // (a pin is a full commit, toolkit-pin.cjs pinOf judging it for every reader)
    if (p.why) { console.error(`${path.basename(repo)} ${p.why}: set it with node ${path.join(TOOLKIT, 'tools/project-check/pin.mjs')} ${repo} <commit|main>`); process.exit(2); }
    sha = resolvePin(pin);
    if (!sha) { console.error(`${path.basename(repo)} pins toolkit ${pin}, a commit this toolkit and its origin do not hold: set a landed one (node ${path.join(TOOLKIT, 'tools/project-check/pin.mjs')} ${repo} main)`); process.exit(2); }
    // (a pinned copy never hands off to itself: one edited since it was made is refused, never run again in a loop)
    const marker = tryGit(TOOLKIT, 'config', '--get', 'toolkit.pin');
    if (marker === sha && !atPin(sha)) { console.error(`the toolkit copy pinned at ${sha.slice(0, 10)} (${TOOLKIT}) has been edited since it was made: remove it, and the next run makes it again`); process.exit(2); }
    // (and never to the toolkit already running, however it got there: a copy unmarked or made by hand, edited or
    // moved; checked before the copy is made, so a running tree is never removed under itself)
    const target = path.join(PINS(), sha);
    if (!atPin(sha) && fs.existsSync(target) && fs.realpathSync(target) === fs.realpathSync(TOOLKIT)) { console.error(`the toolkit copy at ${sha.slice(0, 10)} (${TOOLKIT}) is not that commit as committed: remove it, and the next run makes it again`); process.exit(2); }
    if (!atPin(sha)) dir = await pinnedCopy(sha);
    // (the projects root is the live checkout's parent, as projects.cjs reads it there: the copy's own parent is the
    // pins folder, where no project lives; read while the hook's variables are set aside, which would name the project)
    if (dir) root = process.env.TOOLKIT_PROJECTS_ROOT || path.dirname(path.dirname(git(TOOLKIT, 'rev-parse', '--path-format=absolute', '--git-common-dir')));
  } catch (e) { console.error(`${path.basename(repo)}'s toolkit at ${pin}: ${e.message.split('\n')[0]}`); process.exit(2); }
  finally { Object.assign(process.env, hook); }
  if (!dir) return;
  const r = spawnSync(process.execPath, [...process.execArgv, path.join(dir, entry), ...process.argv.slice(2)], { stdio: 'inherit', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: root } });
  process.exit(r.status === null ? 1 : r.status);
}

/* The pin moved to `sha`: written to the project's snapshot.config.json, then its stores' contracts re-derived as the
   land re-derives a live project's (land-projects.mjs rederive), by the pinned copy's own tools, held to the derive that made
   them (the old pin, else origin/main, which an unpinned project's contracts follow): check-specs.cjs --against lists
   the folders that derive made, and write.cjs --only rewrites those; a contract neither derive makes is said and left.
   Both go in one project commit, so the project moves to the new derive in a commit of its own (PS4). Refused, nothing
   written, over uncommitted changes to the config or a store; a repo with no commit, or contracts it does not track,
   are written and said, not committed; anything failing after the first write puts every written file back.
   { code, said }. */
export async function bump(repo, file, config, sha, toolkit = TOOLKIT) {
  const p = pinFrom(config), was = p && (p.sha || p.pin), said = [];
  const name = path.basename(repo), short = sha.slice(0, 10);
  const head = `${name}: toolkit pinned at ${short}${was ? ` (was ${String(was).slice(0, 10)})` : ''}`;
  if (was === sha) return { code: 0, said: [`${name}: toolkit already pinned at ${short}`] };
  // (the old derive is the base: a pin set but not a full commit is read as the one commit git resolves it to here,
  // never as text handed to check-specs; one that resolves to none is refused, since no derive is known to have made
  // the contracts: S28's review)
  // (only an abbreviated commit is resolved: a branch or tag name moves, so reading it now would be a guess)
  const abbrev = p && p.why && /^[0-9a-f]{7,39}$/i.test(p.pin) && tryGit(toolkit, 'rev-parse', '--verify', '-q', `${p.pin}^{commit}`);
  const known = p && p.why ? (abbrev && abbrev.startsWith(p.pin.toLowerCase()) ? abbrev : '') : was;
  if (p && p.why && !known) return { code: 2, said: [`${name}: ${p.why} and names no single commit here: set it to the commit its contracts were derived by, or remove it, then bump`] };
  const base = known || tryGit(toolkit, 'rev-parse', 'origin/main');
  const repoTop = tryGit(repo, 'rev-parse', '--show-toplevel'), hasHead = repoTop && tryGit(repo, 'rev-parse', '--verify', '-q', 'HEAD');
  // (every git call and every path from the repo's top, the config's folder being a subfolder of it in some projects)
  const pg = (...a) => tryGit(repoTop, ...a);
  let dir;
  try { dir = await pinnedCopy(sha, toolkit); } catch (e) { return { code: 2, said: [`${name}: the toolkit at ${short} could not be made: ${e.message.split('\n')[0]}`] }; }
  const root = process.env.TOOLKIT_PROJECTS_ROOT || path.dirname(path.dirname(git(toolkit, 'rev-parse', '--path-format=absolute', '--git-common-dir')));
  const env = { ...process.env, TOOLKIT_PROJECTS_ROOT: root };
  const tool = (rel) => path.join(dir, 'tools', ...rel.split('/'));
  const node = (...a) => spawnSync(process.execPath, a, { encoding: 'utf8', env, maxBuffer: 1 << 26, timeout: 900000 });
  const real = (p) => { try { return fs.realpathSync(p); } catch { return path.resolve(p); } };
  const inRepo = (p) => { const r = real(repo), q = real(p); return q === r || q.startsWith(r + path.sep); };
  // (the project's stores, as the pinned copy's projects.cjs reads them: only those inside this repo)
  const derives = ['snapshot/projects.cjs', 'snapshot/check-specs.cjs', 'component-contract/write.cjs'].every((t) => fs.existsSync(tool(t)));
  let stores = [];
  if (derives) {
    const l = node(tool('snapshot/projects.cjs'), 'stores');
    if (l.status !== 0) return { code: 2, said: [`${name}: not pinned: the project list did not read at ${short} (${String(l.stderr || '').trim().split('\n').pop()})`] };
    stores = l.stdout.split('\n').filter(Boolean).map((x) => x.slice(x.indexOf('\t') + 1)).filter((d) => path.isAbsolute(d) && fs.existsSync(d) && inRepo(d));
  }
  // (never over uncommitted work: the config and every store as committed, checked before anything is written)
  const rel = (p) => path.relative(repoTop ? real(repoTop) : real(repo), real(p)) || '.';
  if (hasHead) {
    const dirty = (pg('diff', '--name-only', 'HEAD', '--', rel(file), ...stores.map(rel)) || '').split('\n').filter(Boolean);
    if (dirty.length) return { code: 2, said: [`${name}: not pinned: uncommitted changes to ${dirty.join(', ')}; commit or drop them, then run this again`] };
  }
  const text = fs.readFileSync(file, 'utf8');
  const written = new Map([[file, text]]);
  const undo = () => { for (const [f, t] of written) { if (t === null) fs.rmSync(f, { force: true }); else fs.writeFileSync(f, t); } };
  writePin(file, sha);
  const done = [];
  if (!derives) said.push(`${name}: the toolkit at ${short} has no derive to run: contracts not re-derived`);
  else if (stores.length) {
    // (the base into the copy first: a copy made before the base was landed lacks it, and a base it cannot read
    // re-derives nothing, leaving contracts of the old derive under the new pin)
    if (base) tryGit(dir, 'fetch', '-q', toolkit, base);
    const c = node(tool('snapshot/check-specs.cjs'), ...stores, '--against', base, '--contracts', '--json');
    let all; try { all = JSON.parse(c.stdout); } catch { undo(); return { code: 2, said: [`${name}: not pinned: the check at ${short} gave no answer (${String(c.stderr || '').trim().split('\n').pop() || `exit ${c.status}`})`] }; }
    for (const s of stores) {
      const r = all[path.resolve(s)] || all[real(s)];
      if (!r) { undo(); return { code: 2, said: [`${name}: not pinned: the check at ${short} did not read ${s}`] }; }
      const folders = r.rederive || [];
      // (`none`: the old pin's derive gave no answer; a toolkit from before that field says it in `bad`)
      const unread = r.none || (r.bad || []).find((l) => /^the base .* could not be read/.test(l));
      if (unread) { undo(); return { code: 2, said: [`${name}: not pinned, nothing kept: ${unread}`] }; }
      if ((r.bad || []).length) said.push(`${name}: left as it is, ${r.bad.length} contract(s) neither derive accounts for: ${r.bad.join('; ')}`);
      if (!folders.length) continue;
      for (const f of folders) { const p = path.join(s, f, 'contract.json'); if (!written.has(p)) written.set(p, fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null); }
      const w = node(tool('component-contract/write.cjs'), s, '--only', ...folders);
      if (w.status !== 0) { undo(); return { code: 2, said: [`${name}: not pinned, nothing kept: write.cjs at ${short} failed on ${folders.join(', ')} (${String(w.stderr || w.stdout || '').trim().split('\n').pop()})`] }; }
      done.push(...folders.filter((f) => written.get(path.join(s, f, 'contract.json')) !== (() => { try { return fs.readFileSync(path.join(s, f, 'contract.json'), 'utf8'); } catch { return null; } })()).map((f) => path.join(s, f, 'contract.json')));
    }
  }
  const what = done.length ? `; contracts re-derived: ${done.map((p) => path.basename(path.dirname(p))).join(', ')}` : '';
  if (!hasHead) return { code: 0, said: [...said, `${head}${what}; ${repoTop ? 'the project has no commit yet' : 'not a git repo'}: written, nothing committed`] };
  const tracked = (pg('ls-files', '--', rel(file), ...done.map(rel)) || '').split('\n').filter(Boolean);
  const loose = done.filter((p) => !tracked.includes(rel(p)));
  if (loose.length) said.push(`${name}: ${loose.map(rel).join(', ')} re-derived, not tracked in the project: written, not committed`);
  const paths = [rel(file), ...done.map(rel)].filter((p) => tracked.includes(p));
  if (!paths.length) return { code: 0, said: [...said, `${head}${what}; snapshot.config.json is not tracked: written, nothing committed`] };
  const cm = spawnSync('git', ['-C', repoTop, 'commit', '-q', '-m', `Toolkit pinned at ${short}${was ? ` (was ${String(was).slice(0, 10)})` : ''}${done.length ? ', contracts re-derived at it' : ''}`, '-m', 'Toolkit: tools/project-check/pin.mjs', '--', ...paths], { encoding: 'utf8' });
  if (cm.status !== 0) { undo(); return { code: 2, said: [...said, `${name}: not pinned, nothing kept: the project commit was refused (${String(cm.stderr || cm.stdout || '').trim().split('\n').pop()})`] }; }
  return { code: 0, said: [...said, `${head}${what}; committed in the project (${pg('rev-parse', '--short', 'HEAD')}): push it`] };
}

/* `pin.mjs <repo> <commit|main>`: a tip a land checked whole only (its green tag on origin), so a project pins what a
   land vouched for; `main` is the newest. */
if (process.argv[1] && (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })() === fileURLToPath(import.meta.url)) {
  const [repoArg, want] = process.argv.slice(2);
  if (!repoArg || !want) { console.error('usage: pin.mjs <repo> <commit|main>'); process.exit(2); }
  const repo = path.resolve(repoArg), r = readRepoConfig(repo);
  if (r.error) { console.error(r.error); process.exit(2); }
  quietGit(TOOLKIT, ['fetch', '-q', 'origin'], { ms: fetchTimeoutMs() });
  const green = greens();
  if (!green) { console.error('the toolkit\'s origin could not be asked for its green tags: try again when it answers'); process.exit(2); }
  if (want === 'main' && !green.length) { console.error(`no land has tagged a tip ${tags().GREEN} on the toolkit's origin yet: the next bin/land that leaves nothing unjudged tags one`); process.exit(2); }
  let sha; try { sha = resolvePin(want === 'main' ? green[0].sha : want); } catch (e) { console.error(e.message); process.exit(2); }
  if (!sha) { console.error(`no commit ${want} in the toolkit or its origin`); process.exit(2); }
  if (tryGit(TOOLKIT, 'merge-base', '--is-ancestor', sha, 'origin/main') === null) { console.error(`${sha.slice(0, 10)} is not on the toolkit's origin/main: pin a landed commit`); process.exit(2); }
  if (!green.some((t) => t.sha === sha)) { console.error(`${sha.slice(0, 10)} is not a tip a land checked whole (no ${tags().GREEN} tag on origin)${green.length ? `: pin one that is, the newest ${green[0].sha.slice(0, 10)} (${green[0].tag}), or main` : ''}`); process.exit(2); }
  const b = await bump(repo, r.file, r.config, sha);
  for (const l of b.said) (b.code ? console.error : console.log)(l);
  process.exit(b.code);
}
