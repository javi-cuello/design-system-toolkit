/*
 * What a land does to the projects after its push: their contracts re-derived, committed and pushed, each in a worktree
 * of its own (rederive). Called by land.mjs alone. Tested by test-land-projects.mjs, each refusal over stand-ins, and
 * test-land-contracts.mjs, the real pieces together.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { limiter, slots } from './lock.mjs';
import { mainOf, link, copied, temp, sweepTemp } from './worktree.mjs';
import { endsWithMe, runBeside } from './owned-run.mjs';

const { gitIn: git, quietEnv, fetchTimeoutMs, originTimeoutMs } = createRequire(import.meta.url)('./quiet-git.cjs');

/* After the push, the projects' contracts the landed derive rewrites, so the derive and what it makes move as one step:
   a project's files change only as the toolkit's output (toolkit-standard §D 2), and the land's check lets through
   exactly these, "re-derived at land" (snapshot/check-specs.cjs againstBase, whose kept reading of a store its check
   read this reuses). From the landed tree, over every registered store at once, each where its layout keeps it
   (projects.cjs stores), and every public root's under that root (projects.cjs roots --public: round-trip's outside
   libraries, whose repo has no remote, so their commit stays local, said): the folders it lists, and only those, are
   written (component-contract/write.cjs --only). All of it happens in a temporary worktree of the project's repo
   (worktree.mjs temp), at its remote's default branch just fetched, or its own main where it has no remote: what a
   person has open, saves or switches meanwhile is never read, committed or put back. There what the project builds from
   its library (`after.library` in its snapshot.config.json) is built again, on a copy of its installed packages, and
   the tracked files changed are committed, "Contracts re-derived after <subject of the last commit that moved a file
   derive reads>", with a Toolkit: trailer naming those files and those its hooks want (`commitTrailers`), and pushed by
   sha to that branch, never forced, never prompting. The checkout that has the branch out then follows by git's own
   fast-forward, or the command that settles it is said. A build, commit or push that fails has changed nothing outside
   the worktree, and is said with the command to run by hand; a worktree a killed land left is swept (sweepTemp).
   A project whose own branch holds commits its remote does not is said, nothing pushed over them.
   A store the branch does not hold is said, never written; a contract neither derive made is said on its own and left.
   A landing that moves no file the derive reads (check-specs.cjs --inputs) asks no project; every land says a re-derive
   commit still unpushed on a project's own branch, and leaves its push to the person.
   All of it, over every project, has one bound (after-steps.cjs stepsMs): past it the ones left are named in one line.
   `say`: the land's own line, handed over since land.mjs imports this file.
   Every line said is returned, for the outcome a waiter reads. Best effort: said, never a failed landing.
   2026-12-01: projects re-derived by hand and pushed ahead of their land turned every other session's land red.
   2026-12-24: written in the checkout itself, a save made during a build could be committed, or put back over. */
const RE_DERIVED = 'Contracts re-derived after ';
const pushMs = () => +process.env.TOOLKIT_LAND_PUSH_MS || 120000; // one push's limit: chosen 2026-12-24 (TOOLKIT_LAND_PUSH_MS: the tests')
export async function rederive(dir, base, sha, say) {
  const trees = [];
  try { return await rederiveIn(trees, dir, base, sha, say); } finally { for (const t of trees) t.remove(); }
}
async function rederiveIn(made, dir, base, sha, say) {
  const req = createRequire(import.meta.url), { configAbove, pinAbove, pinOf } = req('./toolkit-pin.cjs'), { expand, HOME } = req('../snapshot/projects.cjs');
  const said = [], tell = (l) => { said.push(l); say(l); };
  // (what is left of that bound caps each reading, fetch, build and push)
  const { runSteps, stepsMs } = req('../snapshot/after-steps.cjs'), bound = stepsMs(), until = Date.now() + bound;
  const within = (ms) => Math.max(1, Math.min(ms, until - Date.now())), over = () => Date.now() >= until;
  const tool = (rel) => path.join(dir, 'tools', ...rel.split('/'));
  if (!['snapshot/projects.cjs', 'snapshot/check-specs.cjs', 'component-contract/write.cjs'].every((t) => fs.existsSync(tool(t)))) return said;
  const run = (args, { cwd, timeout = 60000, env = process.env } = {}) => {
    try { return { ok: true, out: execFileSync(args[0], args.slice(1), { cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26, timeout }).trim() }; }
    catch (e) { return failed(e, e.code === 'ETIMEDOUT', timeout); }
  };
  const failed = (e, late, timeout) => {
    const why = late ? `stopped after ${Math.ceil(timeout / 1000)} s` : [e.stderr, e.message].map((s) => String(s || '').trim()).find(Boolean) || 'failed';
    // (the last line, but a refusal's own reason where there is one: the project-write guard ends on its hint)
    const lines = why.split('\n').map((l) => l.trim()).filter(Boolean);
    return { ok: false, out: String(e.stdout || '').trim(), err: lines.find((l) => /^refused: /.test(l)) || why.split('\n').pop(), whole: lines.join('; ') };
  };
  // (a toolkit script or a git that talks to a remote, stopped at its limit or with the land, what it started with it)
  const beside = async (file, args, timeout, env) => { const r = await runBeside(file, args, { env, timeout }); return r.status === 0 ? { ok: true, out: r.stdout.trim() } : { ...failed(r, r.over, timeout), late: r.over }; };
  const NODE_MS = 900000, nodeIn = (env, ...a) => beside(process.execPath, a, within(NODE_MS), env);
  const remoteGit = (cwd, args, ms, env = process.env) => beside('git', ['-C', cwd, ...args], ms, quietEnv(cwd, env));
  const node = (...a) => nodeIn(process.env, ...a);
  // (a store under a public root is read and written under that root, as its layout resolves there; `trees`, a line
  // "<label>=<folder>" for each project read from a worktree of it: projects.cjs worktreeOf)
  const envIn = (root, trees) => ({ ...process.env, ...(root && { TOOLKIT_PROJECTS_ROOT: root }), ...(trees && { TOOLKIT_WORKTREE: trees }) });
  const pg = (cwd, ...a) => run(['git', ...a], { cwd });
  // the branch a repo's contracts go to: its remote's default one, just fetched ({ remote, branch, tip }), or its own main
  // or master where it has no remote ({ branch, tip }); with `why`, and the step that settles it, where it may not be written
  const mainAt = async (top) => {
    const remotes = pg(top, 'remote').out.split('\n').filter(Boolean), remote = remotes.includes('origin') ? 'origin' : remotes[0];
    if (!remote) { const branch = ['main', 'master'].find((b) => pg(top, 'rev-parse', '--verify', '-q', `refs/heads/${b}`).ok); return branch ? { branch, tip: `refs/heads/${branch}` } : { why: 'it has no remote and no main or master', step: `git -C ${top} branch` }; }
    const f = await remoteGit(top, ['fetch', '-q', remote], within(fetchTimeoutMs()));
    // (the remote's HEAD as last fetched, else asked of the remote: a repo pushed from a `git init` has none recorded)
    const branch = pg(top, 'symbolic-ref', '-q', '--short', `refs/remotes/${remote}/HEAD`).out.slice(remote.length + 1)
      || /^ref: refs\/heads\/(\S+)\s+HEAD$/m.exec((await remoteGit(top, ['ls-remote', '--symref', remote, 'HEAD'], originTimeoutMs())).out)?.[1];
    const stands = !f.ok ? { why: `${remote} could not be fetched (${f.err}), so what it holds is not known`, step: `git -C ${top} fetch ${remote}` } : !branch && { why: 'its default branch is not known', step: `git -C ${top} remote set-head ${remote} --auto` };
    return { remote, branch, tip: branch && `refs/remotes/${remote}/${branch}`, ...stands };
  };
  // every registered store, where its layout puts it (projects.cjs stores: a repo's snapshot.config.json paths)
  const listOf = async (root, trees) => {
    const listed = await nodeIn(envIn(root, trees), tool('snapshot/projects.cjs'), 'stores');
    if (!listed.ok) { tell(`contracts not re-derived${root ? ` under ${root}` : ''}: the project list did not read (${listed.err})`); return null; }
    return listed.out.split('\n').filter(Boolean).map((l) => { const i = l.indexOf('\t'); return { label: l.slice(0, i), comps: l.slice(i + 1), root }; });
  };
  const there = (s) => path.isAbsolute(s.comps) && fs.existsSync(s.comps); // (a note, a store not read or not there, is bin/check's to say)
  const listedStores = (await listOf(null))?.filter(there);
  if (!listedStores) return said;
  // (a project that pins a toolkit commit keeps the contracts its pin derives: it moves to a later derive in its own
  // commit, pin.mjs bump, never at another's land; its pin is in the snapshot.config.json nearest above its store)
  // (one set but not a full commit is said, its contracts still left alone: the project asked to be pinned)
  // (asked of the checkout, and of the branch its contracts would go to: a checkout can be behind it, or on an older branch)
  const pinned = (s, p) => { if (p) tell(p.sha ? `${s.label}: pins the toolkit at ${p.sha.slice(0, 10)}: its contracts follow its pin, not re-derived here` : `${s.label}: ${p.why}: its contracts left alone, not re-derived here; set one with tools/project-check/pin.mjs`); return !!p; };
  // (the nearest config within a worktree: above it stands a person's checkout)
  const configIn = (dir, tree) => { const at = configAbove(dir); return at && !path.relative(tree, at).startsWith('..') ? at : null; };
  // what the project says of its own (the snapshot.config.json nearest above the store, in its worktree `tree`): what it
  // builds from its library, where, and the trailers its hooks want: { repo, steps, trailers }, with `why` where they cannot be run
  const buildsOf = (comps, tree) => {
    const repo = configIn(comps, tree);
    if (!repo) return { steps: [], trailers: [] };
    const { readRepoConfig, commitTrailers } = req('./repo-config.cjs');
    const { config, error } = readRepoConfig(repo);
    if (error) return { why: error };
    const steps = config.after?.library ?? [], { trailers, why } = commitTrailers(config);
    if (why) return { why: `snapshot.config.json: ${why}` };
    if (!Array.isArray(steps) || !steps.every((s) => typeof s?.run === 'string' && typeof s.label === 'string')) return { why: 'snapshot.config.json: after.library is not a list of { label, run }' };
    const toolkit = expand(String(config.toolkit || ''));
    // (a relative path names another folder from the worktree its builds run in)
    if (steps.length && !path.isAbsolute(toolkit)) return { repo, steps, why: `snapshot.config.json: its builds need "toolkit" as ~/ or a full path, not "${toolkit}"` };
    if (steps.length && !pg(toolkit, 'merge-base', '--is-ancestor', sha, 'HEAD').ok) return { repo, steps, why: `its builds run the toolkit at ${toolkit}, which does not hold ${sha.slice(0, 10)}, landed now (git -C ${toolkit} pull --ff-only)` };
    return { repo, steps, trailers };
  };
  // one store's contracts written, its project's builds run (snapshot/after-steps.cjs, the runner a delivery uses), both
  // committed and pushed, all in the worktree: whatever fails leaves it as it was, and the project's checkout untouched
  const rewrite = async ({ label, top, read, main: to, tree }, { own, names, folders, cmd, env, subject, moved }) => {
    const { dir: at } = tree, start = git(at, 'rev-parse', 'HEAD'), inTree = (...a) => run(['git', ...a], { cwd: at, env });
    const clear = () => { inTree('reset', '-q', '--hard', start); inTree('clean', '-q', '-fd'); };
    clear(); // (what another store of the repo, stopped by an error, left there)
    const stop = (why, then = cmd) => { clear(); tell(`${label}: ${why}: ${names} not re-derived, nothing committed; ${then}`); };
    // the checkout that has the branch out
    const heldAt = () => git(top, 'worktree', 'list', '--porcelain').split('\n\n').map((x) => x.split('\n')).find((x) => x.includes(`branch refs/heads/${to.branch}`))?.[0].replace(/^worktree /, '');
    // where that branch holds commits its remote does not, a push would part the two: stop's words, else null
    const unpushed = () => {
      const own = `refs/heads/${to.branch}`, count = (range) => { const r = pg(top, 'rev-list', '--count', range); return r.ok ? r.out : 'uncounted'; };
      const n = to.remote && pg(top, 'rev-parse', '--verify', '-q', own).ok ? count(`${to.tip}..${own}`) : '0';
      if (n === '0') return null;
      const held = heldAt(), here = held || top, on = `${to.remote} ${to.branch}`;
      const pull = count(`${own}..${to.tip}`) === '0' ? '' : `${held ? '' : `git -C ${here} switch ${to.branch} && `}git -C ${here} pull --rebase ${on} && `;
      return [`its ${to.branch} holds ${n} commit(s) ${to.remote} does not`, `once its session has pushed them (${pull}git -C ${here} push ${on}): ${cmd}`];
    };
    if (unpushed()) return stop(...unpushed());
    // (the project's installed packages, copied once a worktree, for its builds and its hooks)
    if (!tree.given) { for (const l of link(mainOf(top), at, null, false, copied)) console.error(`${label}: ${l}`); tree.given = true; }
    const ignored = () => git(at, 'ls-files', '-o', '-i', '--exclude-standard', '--directory').split('\n').filter(Boolean), had = ignored();
    const w = await nodeIn(env, tool('component-contract/write.cjs'), read, '--only', ...folders);
    if (!w.ok) return stop(`write.cjs failed (${w.err})`);
    inTree('add', '-A');
    const red = await runSteps(own.steps, own.repo, { env, until, held: endsWithMe, after: (step, r) => {
      if (r.status === 0) { inTree('add', '-A'); return; }
      if (step.required) return;
      inTree('checkout', '-q', '--', ':/'); inTree('clean', '-q', '-fd');
      tell(`${label}: its build "${step.label}" failed (${r.last || r.why}): what it wrote is dropped, the rest goes on`);
    } });
    if (red) return stop(`its required build "${red.step.label}" failed (${red.last || red.why})`, `once it passes: ${cmd}`);
    const staged = (filter) => git(at, 'diff', '--cached', '--name-only', '--no-renames', `--diff-filter=${filter}`, 'HEAD').split('\n').filter(Boolean);
    const fresh = staged('A'), loose = [...fresh, ...ignored().filter((f) => !had.includes(f))];
    if (loose.length) tell(`${label}: ${loose.join(', ')} written, not tracked in its repo: not committed, nor in its checkout; to have them there: ${cmd}`);
    // (a file built under a new name is one new and one gone: the new left out, a push would take the old away alone)
    const gone = staged('D'); if (fresh.length && gone.length) return stop(`its builds write ${fresh.join(', ')}, new to the repo, and remove ${gone.join(', ')}, which may be one move`, `to keep both, in its own session: ${cmd}`);
    if (fresh.length) inTree('--literal-pathspecs', 'reset', '-q', '--', ...fresh);
    const changed = staged('a');
    if (!changed.length) return;
    const trailers = [['Toolkit', moved.join(', ')], ...own.trailers];
    if (changed.some((f) => path.basename(f) !== 'contract.json') && !own.trailers.some(([k]) => k.toLowerCase() === 'knowledge')) trailers.push(['Knowledge', 'none — built from the contracts by the project\'s own steps, nothing designed']);
    const cm = inTree('commit', '-q', '-m', `${RE_DERIVED}${subject}`, '-m', trailers.map(([k, v]) => `${k}: ${v}`).join('\n'));
    if (!cm.ok) return stop(`its commit was refused (${cm.whole})`);
    if (unpushed()) return stop(...unpushed()); // (committed while its build ran)
    const now = git(at, 'rev-parse', 'HEAD');
    // (named, never the push default, and never forced)
    const ref = `refs/heads/${to.branch}`, p = to.remote ? await remoteGit(at, ['push', '-q', to.remote, `${now}:${ref}`], within(pushMs()), env) : { ok: true };
    // (one stopped at its limit may have reached the remote: asked, never guessed)
    if (p.late) {
      const asked = await remoteGit(top, ['ls-remote', to.remote, ref], originTimeoutMs());
      if (!asked.ok) { clear(); tell(`${label}: the push was ${p.err}, and ${to.remote} did not say whether it holds it (${asked.err}): git -C ${top} ls-remote ${to.remote} ${ref} names ${now.slice(0, 10)} if it does; if not: ${cmd}`); return; }
      if (asked.out.split(/\s/)[0] !== now) return stop(`the push was ${p.err}, and ${to.remote} does not hold it`);
    } else if (!p.ok) return stop(`the push was refused (${p.whole})`);
    // the checkout that has the branch out follows only by git's own fast-forward, which refuses over a person's work
    const held = heldAt();
    const ff = held ? pg(held, '-c', 'merge.autoStash=false', '-c', 'advice.diverging=false', 'merge', '-q', '--ff-only', now) : to.remote ? { whole: `${to.branch} is not checked out` } : pg(top, 'update-ref', `refs/heads/${to.branch}`, now, start);
    const dirty = held && pg(held, 'status', '--porcelain', '--untracked-files=no').out ? 'commit or drop the uncommitted changes, then ' : '';
    if (!to.remote) { if (ff.ok) tell(`${label}: ${names} re-derived and committed; no remote to push to`); else stop(`${to.branch} could not be moved to it (${ff.whole})`, `${dirty}${cmd}`); return; }
    const step = !held ? `git -C ${top} fetch ${to.remote} ${to.branch}:${to.branch}` : `${dirty}git -C ${held} pull ${pg(held, 'rev-list', '-1', `${now}..HEAD`).out ? '--rebase' : '--ff-only'} ${to.remote} ${to.branch}`;
    tell(`${label}: ${names} re-derived, committed and pushed${p.late ? ` (the push was ${p.err}, and ${to.remote} holds it)` : ''}${ff.ok ? '' : `; its checkout stays where it was (${ff.whole}): ${step}`}`);
  };
  // a re-derive commit still on a project's own branch, as a land once left one: its person's to push, so said; and the
  // worktrees a killed land left there swept
  for (const top of new Set(listedStores.map((s) => pg(s.comps, 'rev-parse', '--show-toplevel').out).filter(Boolean))) {
    sweepTemp(mainOf(top));
    const n = pg(top, 'log', '--format=%s', '@{u}..HEAD').out.split('\n').filter((l) => l.startsWith(RE_DERIVED)).length;
    if (n) tell(`${path.basename(top)}: ${n} commit(s) of re-derived contracts not pushed: git -C ${top} pull --rebase && git -C ${top} push`);
  }
  // only a landing that moved a file the derive reads re-derives
  const inputs = await node(tool('snapshot/check-specs.cjs'), '--inputs');
  const moved = inputs.ok ? pg(dir, 'diff', '--name-only', base, sha, '--', ...inputs.out.split('\n').filter(Boolean)).out.split('\n').filter(Boolean) : ['tools', 'standards'];
  if (!moved.length) return said;
  // and every public root's (round-trip's outside libraries, projects.cjs roots --public), each under its root, listed
  // only once derive moved: the land's reading gate holds them to the base's derive too (reading-gate.mjs judgeOutside),
  // so one left stale by a derive change turned every later land red on main's own state (report a450daac, 2026-12-20:
  // one atlassian and five material3)
  const pub = await node(tool('snapshot/projects.cjs'), 'roots', '--public');
  if (!pub.ok) tell(`public libraries' contracts not re-derived: their roots did not read (${pub.err})`);
  for (const root of pub.ok ? pub.out.split('\n').filter(Boolean) : []) listedStores.push(...(await listOf(root) || []).filter(there));
  if (!listedStores.length) return said;
  let derived = listedStores.filter((s) => !pinned(s, pinAbove(s.comps)));
  if (!derived.length) return said;
  const tops = new Map(), roots = [...new Set(derived.map((s) => s.root))], envs = new Map();
  // each store read, and written, in a worktree of its repo at the branch its contracts go to, never where a person works;
  // one that branch does not hold (untracked, ignored, in no repo) is read where it is and never written
  for (const s of derived) {
    if (over()) break;
    s.read = s.comps; s.top = pg(s.comps, 'rev-parse', '--show-toplevel').out;
    if (!s.top) continue;
    const real = fs.realpathSync(s.comps), segs = real.split(path.sep), i = segs.lastIndexOf(HOME), folder = i > 0 ? segs.slice(0, i).join(path.sep) : configAbove(real);
    try {
      if (!tops.has(s.top)) tops.set(s.top, { main: await mainAt(s.top) });
      const t = tops.get(s.top); s.main = t.main;
      s.held = !!t.main.tip && !!pg(s.top, 'ls-tree', t.main.tip, '--', path.relative(s.top, real)).out;
      if (!t.main.tip || !(s.held || folder)) continue;
      if (!t.tree) made.push(t.tree = temp(s.top, t.main.tip, () => []));
      s.tree = t.tree;
      s.line = `${s.label}=${path.join(s.tree.dir, path.relative(s.top, folder))}`;
    } catch (e) { s.why = `no worktree of its repo could be made (${String(e.stderr || e.message).trim().split('\n').pop()})`; }
  }
  for (const root of roots) {
    const mine = derived.filter((s) => s.root === root && s.tree), lines = (l) => l.map((s) => s.line).join('\n');
    const listed = mine.length ? await listOf(root, lines(mine)) || [] : [];
    // (its place as that branch's own layout gives it, which a checkout behind it may not know)
    for (const s of mine) {
      const at = listed.find((x) => x.label === s.label);
      if (at && there(at) && !path.relative(s.tree.dir, at.comps).startsWith('..')) s.read = at.comps;
      else if (s.held) s.why = `its store does not read at ${s.main.tip.replace(/^refs\/\w+\//, '')} (${at?.comps || 'not listed'})`;
      else s.tree = null; // (not on that branch)
    }
    envs.set(root, envIn(root, lines(mine.filter((s) => s.tree && !s.why))));
  }
  derived = derived.filter((s) => { const at = s.tree && !s.why && configIn(s.read, s.tree.dir); return !at || !pinned(s, pinOf(at)); });
  if (!derived.length) return said;
  // (one check per root, its stores read under it, side by side as the land holds its slot meanwhile, at most as many as
  // the lock has slots; report c5e778e3: one after another, each up to 15 minutes. Said, and then written, in the roots'
  // order, whichever answers first)
  const all = {}, limit = limiter(slots());
  const answers = await Promise.all(roots.map((root) => limit(() => nodeIn(envs.get(root), tool('snapshot/check-specs.cjs'), ...derived.filter((s) => s.root === root).map((s) => s.read || s.comps), '--against', base, '--contracts', '--json'))));
  for (const [i, root] of roots.entries()) {
    const c = answers[i];
    try { Object.assign(all, JSON.parse(c.out)); } catch { if (over()) continue; tell(`contracts not re-derived${root ? ` under ${root}` : ''}: the check gave no answer (${c.err || 'no output'})`); if (!root) return said; }
  }
  const subject = pg(dir, 'log', '-1', '--format=%s', `${base}..${sha}`, '--', ...moved).out || pg(dir, 'log', '-1', '--format=%s', sha).out;
  const unreached = [], under = (root) => (root ? `TOOLKIT_PROJECTS_ROOT=${root} ` : '');
  for (const s of derived) {
    const { label, root } = s, comps = s.tree ? path.join(s.top, path.relative(s.tree.dir, s.read)) : s.comps;
    // (past the bound: named below, but one whose answer is that nothing is to be written)
    if (over()) { const a = s.read && all[path.resolve(s.read)]; if (!a || a.none || a.rederive?.length) unreached.push(s); continue; }
    if (s.why) { tell(`${label}: ${s.why}: not re-derived, nothing written`); continue; }
    const r = all[path.resolve(s.read)] || all[fs.realpathSync(s.read)];
    if (!r) { tell(`${label}: contracts not re-derived: the check did not read its store`); continue; }
    if (r.none) { tell(`${label}: no answer: ${r.none}: its contracts not re-derived; ${under(root)}node tools/snapshot/check-specs.cjs ${comps} --against ${base.slice(0, 10)} asks again`); continue; }
    const folders = r.rederive || [];
    // a contract neither derive made is the project's to settle, said apart, never written over
    if (folders.length && r.bad.length) tell(`${label}: left as it is, ${r.bad.length} contract(s) the landed derive cannot account for: ${r.bad.join('; ')}`);
    else if (r.bad.length) tell(`${label}: ${r.bad.length} contract(s) the landed derive cannot account for, left as they are`);
    if (!folders.length) continue;
    const names = folders.join(', '), own = s.tree ? buildsOf(s.read, s.tree.dir) : {};
    const cmd = `${under(root)}node tools/component-contract/write.cjs ${comps} --only ${folders.join(' ')}${own.steps?.length ? ` && cd ${path.join(s.top, path.relative(s.tree.dir, own.repo))} && ${own.steps.map((x) => x.run).join(' && ')}` : ''}`;
    if (s.main?.why) { tell(`${label}: ${s.main.why}: not re-derived, nothing written: ${s.main.step}, then: ${cmd}`); continue; }
    if (!s.tree) { tell(`${label}: ${s.top ? `its store is not on ${s.main.branch} (untracked, ignored or on another branch)` : 'not in a git repo'}: ${names} not re-derived, nothing written: ${cmd}`); continue; }
    if (own.why) { tell(`${label}: ${own.why}: not re-derived, nothing written; once it is right: ${cmd}`); continue; }
    try { await rewrite(s, { own, names, folders, cmd, env: envs.get(root), subject, moved }); } catch (e) { tell(`${label}: ${names} not re-derived (${e.message.split('\n')[0]}): ${cmd}`); }
  }
  if (unreached.length) {
    const outside = [...new Set(unreached.map((s) => s.root).filter(Boolean))].map((root) => `${under(root)}before it for ${unreached.filter((s) => s.root === root).map((s) => s.label).join(', ')}`);
    tell(`not reached in the ${bound / 1000} s all projects share after a push: ${unreached.map((s) => s.label).join(', ')}: contracts not re-derived; node tools/snapshot/check-specs.cjs <components folder> --against ${base.slice(0, 10)} names each one's${outside.map((l) => `; ${l}`).join('')}`);
  }
  return said;
}
