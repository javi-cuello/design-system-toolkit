#!/usr/bin/env node
/*
 * tools/project-check/check.mjs — every gate the toolkit holds a project to, run
 * the same way in every project (toolkit-standard §D 13). A project's own
 * bin/check calls this once, beside the steps that are genuinely its own:
 *
 *   node tools/project-check/check.mjs --repo <dir> [--no-browser] [--plan]
 *
 * Until 2026-10-03 each project called the toolkit's gates one by one, and
 * the two had drifted: one ran the markup, overflow and pinned-snapshot gates,
 * the other none of them, and nothing said so. A gate added here now reaches
 * every project on its next check.
 *
 * A gate a project cannot feed is a failure, not a silence: either the
 * project supplies the fact it needs, or it rules the gate out with a reason
 * in `check.without` of its snapshot.config.json, where the ruling is read
 * like any other. A project whose project block says `"design": "none"` (code
 * only) has no snapshot and no Figma file: a gate that reads either says "not
 * applicable: no design", which is neither ok nor RED (snapshot-standard rule 18). `--plan` lists what would run and what would not, and runs
 * only the gates that cost nothing — the trailers, the hook, validate, the
 * verdicts, the Sass entry (bin/closing reads it).
 *
 * The project's facts, in `check` of snapshot.config.json:
 *   exempt   path prefixes no gate reads (content): a commit touching only
 *            these needs no Toolkit: or Knowledge: trailer, and a push of only these is let
 *            through (pre-push.mjs)
 *   renders  path prefixes a rendered page follows: with a base to compare
 *            against (CHECK_BASE, set by pre-push.mjs), the browser gates
 *            skip a push that changed none of them, and say so
 *   without  { gate: reason } — a gate this project rules out
 *   validate { system, from?, code? } — what the `validate` gate needs: `system`, the
 *            path prefixes of the design system's own code (left out: it is the
 *            system); `from`, the import prefixes its components come from; `code`,
 *            the path prefixes held (default: every changed code file). A finding
 *            that must stay is waived by a ruling (decisions.md) scoped `validate` whose text
 *            names its file and what was found, exactly as the gate printed them,
 *            each as a whole word (`#fff` does not waive `#ffffff`)
 *   agentCopy  the folder, from the repo's root, holding a copy of the docs site's
 *            api/ shipped beside the code for agents (system-mcp's DOCS_DIR reads
 *            it): the `agentCopy` gate holds that api/ to the built site's
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { isDeepStrictEqual } from 'node:util';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { handOff } from './pin.mjs';
// a project's pinned toolkit runs its gates (PS4), before any other toolkit module of this checkout is loaded; --plan
// runs none and is read by closing within 10 s, which killed a first pin copy being made every session: the live plan
if (!process.argv.includes('--plan')) await handOff(process.argv.includes('--repo') ? path.resolve(process.argv[process.argv.indexOf('--repo') + 1] || '.') : null, 'tools/project-check/check.mjs');
const { pushHookProblem } = await import('../shared/push-hook.mjs');
const { freePort } = await import('../shared/free-port.mjs');
const { undeclared, renderChanged, pipedVerdicts, trailerReport, unread, knowledgeReport } = await import('./loop.mjs');
const { realPath } = await import('../shared/real-path.mjs');
// the loose ends a branch adds (toolkit-standard §D 10): the one owner, as the toolkit's own bin/check reads it
const { checkBranch, howTo, said } = await import('../claude-hooks/loose-ends.mjs');
// a shipped copy of the docs site's api/ and the site's own, compared by the one rule the build hashes it with
const { apiFiles } = await import('../docs-site/agent-copy.mjs');
// code the validate gate reads: what an agent writes a screen in
const { inScope, unwaived } = await import('../system-mcp/validate.mjs');
// the Sass entry's generated components list, as frontend-build's scaffold writes it (code-standard 23)
const sassEntry = await import('../../skills/frontend-build/scripts/sass-entry.mjs');

// run from a git hook, git exports where the repo is, and a step that makes a scratch
// repo would write into the project's instead (toolkit's bin/check clears the same)
const kept = createRequire(import.meta.url)('../shared/quiet-git.cjs').ownRepoEnv();
for (const v of Object.keys(process.env)) if (!(v in kept)) delete process.env[v];

const TOOLKIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const argv = process.argv.slice(2);
const arg = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
// the on-disk spelling, so a shell that entered through ~/projects still matches the registry
const REPO = realPath(arg('--repo') || '.');
// the project's own gates write inside its repo whatever branch the toolkit checkout is on: the project-write guard
// (shared/trial.cjs) lets this one repo through, and only it, for this run and the gates it starts
process.env.TOOLKIT_WRITE_REPO = REPO;
const PLAN = argv.includes('--plan');
// --quick: every gate but those that measure (a browser, or the measuring lock), so work can start on a check that takes under a minute; the push runs them all
const QUICK = argv.includes('--quick');
const config = createRequire(import.meta.url)('../shared/repo-config.cjs').repoConfig(REPO, 'check');
const C = config.check || {};
const req = createRequire(import.meta.url);
const knowledge = req('../shared/project-knowledge.cjs');
const { tagHookMissing } = req('../shared/green-tags.cjs');
const contract = req('../snapshot/projects.cjs');
const { tokenFor } = req('../snapshot/version.cjs');
const T = (p) => path.join(TOOLKIT, p);
const git = (args) => { try { return execFileSync('git', ['-C', REPO, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; } };

// set only here, for this run and the gates it starts: a value inherited from a parent never redirects a main checkout
delete process.env.TOOLKIT_WORKTREE;
let inWorktree = false;
let label = (contract.projects().list.find((p) => p.repo && realPath(p.repo) === REPO) || {}).name;
// a git worktree of a registered project is that project: found by its main checkout, and every
// tool the gates run is pointed at the worktree (projects.cjs worktreeOf), so none measures the main checkout
if (!label) {
  const common = git(['rev-parse', '--path-format=absolute', '--git-common-dir']);
  const main = common ? realPath(path.dirname(common)) : null;
  const of = main && main !== REPO && contract.projects().list.find((p) => p.repo && realPath(p.repo) === main);
  if (of) {
    label = of.name; inWorktree = true; process.env.TOOLKIT_WORKTREE = `${label}=${REPO}`;
    // parity measures whatever answers on the app's port, the main checkout's server included: a worktree takes a free one
    if (!process.env.PARITY_APP_PORT) {
      process.env.PARITY_APP_PORT = String(await freePort());
    }
    // parity's accepted measurements are gitignored, so a new worktree has none: it starts from the main
    // checkout's last accepted run, copied once and never written back
    const dir = ((config.parity || {}).baseline || {}).dir;
    const from = dir && path.join(main, dir, 'accepted'), to = dir && path.join(REPO, dir, 'accepted');
    if (!PLAN && from && fs.existsSync(from) && !fs.existsSync(to)) fs.cpSync(from, to, { recursive: true });
  }
}
// where the snapshot stored things: the canonical layout where `paths` is silent
const where = req('../snapshot/store.cjs').paths(REPO, config.paths || {});

// the browser gates: run unless asked not to, or unless a push changed nothing a render follows
const BASE = process.env.CHECK_BASE || '';
let noBrowser = argv.includes('--no-browser') ? 'asked for' : QUICK ? '--quick; the push runs it' : null;
if (!noBrowser && BASE && C.renders) {
  const hit = renderChanged(REPO, BASE, C.renders);
  if (hit === null) noBrowser = `nothing a render follows changed since ${BASE.slice(0, 10)}`;
}

// a worktree's branch with no upstream, before its first push, counts from origin's default branch
const origin = inWorktree ? ['origin/HEAD', 'origin/main'].find((r) => git(['rev-parse', '--verify', '-q', `refs/remotes/${r}`])) : null;
const upstream = git(['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}']) || origin || '';
const range = BASE ? `${BASE}..HEAD` : upstream ? `${upstream}..HEAD` : null;

/* Each gate: what it needs (null when fed, else the missing fact) and how it runs. */
const V = C.validate || {};
let site = label ? contract.layout(null, label).site : null;
// the docs site is built in the main checkout only, from the project folder and the snapshot's store: a
// worktree reads that build while those paths match the main checkout's commit and neither tree has changed them
if (site && inWorktree && !fs.existsSync(path.join(site, 'api/index.json'))) {
  const main = realPath(path.dirname(git(['rev-parse', '--path-format=absolute', '--git-common-dir'])));
  const inputs = [contract.layout(null, label).projectDir, path.join(REPO, 'snapshot.config.json'), ...['tokens', 'components', 'icons', 'graphics', 'previews', 'screens', 'changes', 'index'].map((k) => where[k])]
    .filter((p) => typeof p === 'string').map((p) => path.relative(REPO, p)).filter(Boolean);
  // an input outside the repo cannot be compared, so the main checkout's build is not trusted for it
  const inside = inputs.every((p) => !p.startsWith('..') && !path.isAbsolute(p));
  const run = (dir, args) => { try { return { out: execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(), ok: true }; } catch { return { ok: false }; } };
  const head = run(main, ['rev-parse', 'HEAD']).out;
  const same = head && run(REPO, ['diff', '--quiet', head, 'HEAD', '--', ...inputs]).ok;
  const clean = (dir) => { const r = run(dir, ['status', '--porcelain', '--', ...inputs]); return r.ok && !r.out; };
  if (inside && same && clean(REPO) && clean(main)) site = path.join(main, path.relative(REPO, site));
}
const noSite = () => (!site || !fs.existsSync(path.join(site, 'api/index.json')) ? 'no built docs site with its api (the docs service builds it after a snapshot)' : null);
// a code-only project: the gates that read a snapshot or a Figma file do not apply to it
const noDesign = () => (label && contract.layout(null, label).design === 'none' ? 'no design' : null);
// a project its context document's project block says is in its design phase: no code yet, so the gates that read code
// do not apply to it until its phase moves to build (said, never the default a missing block reads as: that stays held)
const noCode = () => (label && contract.layout(null, label).phaseStated === 'design' ? 'no code yet (phase design in its context document)' : null);
const noDesignOrCode = () => noDesign() || noCode();
// an archived project (no longer designed or built): what is out of date in it owes nothing, so every gate that reads
// Figma, a snapshot, a reading or code is not applicable; the gates on its commits (owned, lessons, knowledge, looseEnds,
// hook, verdicts) still run, a commit there being a commit like any other
const archived = () => (label && contract.archived(contract.layout(null, label)) ? 'archived (its context document\'s phase)' : null);
// a copy upgrade-notices judges: no push runs from it and it has no upstream, so there is no hook to ask for and no commit
// of a branch to count; those gates judge the project's own pushes, never what the toolkit's tag changes
// (a copy has no upstream and is never pushed: the variable left set in a live project's shell exempts nothing on a push or a branch with an upstream)
const judgedCopy = () => (process.env.TOOLKIT_JUDGED_COPY === '1' && !range && process.env.GIT_PUSHING !== '1' ? 'a copy upgrade-notices judges, which no push runs from' : null);
const or = (...fs) => () => fs.reduce((r, f) => r || f(), null);
// the tracked entries carrying sass-entry.mjs's begin marker, read once
// (a git that cannot list them is an error, never an empty list read as not applicable; a tracked path that is not a
// file, a symlinked folder or a submodule, is no entry)
let sassFound;
const sassEntries = () => {
  if (sassFound) return sassFound;
  let out;
  try { out = execFileSync('git', ['-C', REPO, 'ls-files', '-z', '--', '*.sass', '*.scss'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }); }
  catch (e) { return (sassFound = { error: `git could not list the Sass files: ${String(e.stderr || e.message).trim().split('\n')[0]}` }); }
  const isFile = (f) => { try { return fs.statSync(path.join(REPO, f)).isFile(); } catch { return false; } };
  return (sassFound = out.split('\0').filter((f) => f && isFile(f) && fs.readFileSync(path.join(REPO, f), 'utf8').split(/\r?\n/).some((l) => l.trim() === sassEntry.BEGIN)));
};
const changedCode = () => {
  // three dots: what this branch changed since it left its base, not what the base did since;
  // a moved file counts (R), and -z keeps a path as git wrote it
  // read untrimmed, and a range git cannot read is a failure, never an empty push read as green
  let out;
  try { out = execFileSync('git', ['-C', REPO, 'diff', '-z', '--name-only', '--diff-filter=AMR', range.replace('..', '...')], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }); }
  catch (e) { return { error: `git could not read ${range}: ${String(e.stderr || e.message).trim().split('\n')[0]}` }; }
  return out.split('\0').filter((f) => f && inScope(f, V) && fs.existsSync(path.join(REPO, f)));
};

const GATES = [
  { id: 'styles', na: or(archived, noCode), name: 'the stylesheet rules no measurement can see', rule: 'code-standard, as tools/css-lint/README.md lists',
    needs: () => (config.styles ? null : 'no `styles` in snapshot.config.json'), 
    // (with no branch to count from, what is committed stands and only what is not yet is the change)
    cmd: () => ['node', T('tools/css-lint/check.mjs'), '--repo', REPO, '--since', range ? range.split('..')[0] : 'HEAD'], show: /^warn / },
  { id: 'tokens', name: 'the front-end standard holds', rule: 'code-standard 51-55',
    na: () => archived() || (!fs.existsSync(path.join(REPO, 'bin/tokens')) && (noDesign() ? 'no design and no bin/tokens' : noCode() ? `${noCode()} and no bin/tokens` : null)),
    needs: () => null, cmd: () => ['node', T('tools/tokens/check.mjs'), '--repo', REPO] },
  // every tracked .sass or .scss entry carrying sass-entry.mjs's markers, scaffolded or not: a component folder added or
  // removed without its list is refused at push, not only in a project whose own bin/css --check runs it
  { id: 'sassEntry', na: () => archived() || noCode() || (sassEntries().error || sassEntries().length ? null : 'no Sass entry with the generated components list'),
    name: 'each Sass entry lists exactly its component folders', rule: 'code-standard 23', needs: () => null, fn: () => {
      if (sassEntries().error) return sassEntries().error;
      const why = (f) => { try { return sassEntry.generate(path.join(REPO, f)) === fs.readFileSync(path.join(REPO, f), 'utf8') ? null : `run node ${JSON.stringify(T('skills/frontend-build/scripts/sass-entry.mjs'))} ${JSON.stringify(f)}; a generated list is never edited by hand`; } catch (e) { return e.message.replace(/\n\s*/g, ' '); } };
      const bad = sassEntries().map((f) => [f, why(f)]).filter(([, w]) => w);
      return bad.length ? `${bad.length} entry list(s) not what their component folders generate\n${bad.map(([f, w]) => `  ${f}: ${w}`).join('\n')}` : null;
    } },
  { id: 'componentStyles', na: or(archived, noDesignOrCode), name: 'each component\'s stylesheet is its contract, generated', rule: 'code-standard 23',
    needs: () => (config.paths && config.paths.componentStyles ? null : 'no `paths.componentStyles`: where tools/component-contract/to-code.mjs writes the component stylesheets'),
    cmd: () => ['node', T('tools/component-contract/to-code.mjs'), '--repo', REPO, '--check'] },
  { id: 'roundTrip', na: or(archived, noDesign), measures: true, name: 'a component read back from code or Figma is the contract it was, no worse than accepted', rule: '§D 23',
    needs: () => (!label ? 'not a registered project (no figma-design-system/ context document)' : contract.layout(null, label).error ? `its layout: ${contract.layout(null, label).error}` : fs.existsSync(path.join(contract.layout(null, label).projectDir, 'round-trip', 'accepted.json')) ? null : 'no accepted round-trip counts: node tools/component-contract/eval.mjs --project <label> --accept, once'),
    // (a push, pre-push.mjs's GIT_PUSHING, holds each reading to the toolkit commit it was read on: only the project's own
    // inputs stale it, the toolkit moved since said as pinned; run by hand, today's toolkit judges them)
    cmd: () => ['node', T('tools/component-contract/eval.mjs'), '--project', label, '--check', ...(process.env.GIT_PUSHING === '1' ? ['--pinned'] : [])],
    show: /^ {2}\d+ pinned, the project's own inputs unchanged/ },
  { id: 'specs', na: or(archived, noDesign), name: 'component specs resolve and compact to themselves', rule: 'snapshot-standard',
    needs: () => (fs.existsSync(where.components) ? null : `no stored components at ${path.relative(REPO, where.components)}`), cmd: () => ['node', T('tools/snapshot/check-specs.cjs'), where.components] },
  { id: 'owned', name: 'no job the toolkit owns is written again here', rule: 'code-standard 59, §D 1',
    needs: () => null, cmd: () => ['node', T('tools/toolkit-check/owned-check.mjs'), '--repo', REPO] },
  { id: 'pinned', na: or(archived, noDesign), name: 'the snapshot is at the published library', rule: 'snapshot-standard',
    needs: () => (!label ? 'not a registered project (no figma-design-system/ context document)' : tokenFor(REPO, config) ? null : 'no Figma token: FIGMA_TOKEN, the project\'s `figmaToken` command, or the machine\'s ~/.config/figma/token (bin/set-key figma)'), cmd: () => ['node', T('tools/snapshot/deliver.cjs'), label, '--pinned'] },
  { id: 'lessons', na: judgedCopy, name: 'every commit says where its lesson went', rule: '§D 8, §D 13',
    needs: () => (range ? null : 'no upstream branch to count commits from'), fn: () => {
      const bad = undeclared(REPO, range, C.exempt || [], TOOLKIT);
      return trailerReport(bad, range);
    } },
  { id: 'knowledge', na: judgedCopy, name: 'every interface commit names the knowledge it followed', rule: '§D 21',
    needs: () => (range ? null : 'no upstream branch to count commits from'), fn: () => knowledgeReport(unread(REPO, range, C.exempt || [], TOOLKIT), range) },
  { id: 'looseEnds', na: judgedCopy, name: 'no loose end added on this branch', rule: '§D 10',
    needs: () => (range ? null : 'no upstream branch to count commits from'), fn: () => {
      // (what the push lands on, or the branch's upstream: commits authored before the gate are warned in its window)
      const base = range.split('..')[0];
      let r;
      try { r = checkBranch(REPO, { base, committed: !!BASE }); } catch (e) { return `the loose-ends check could not read ${base}: ${String(e.message || e).split('\n')[0]}`; }
      for (const h of r.warned) console.log(`  warn (${h.where === 'message' && process.env.CHECK_SAVING === '1' ? 'saved on a branch: the default branch refuses it' : 'authored before the gate'}) ${said(h)}`);
      return r.refused.length ? `${r.refused.length} loose end(s) added since ${base.slice(0, 12)}\n${r.refused.map((h) => `  ${said(h)}`).join('\n')}\n  Close each, or waive it on its line with keep(<kind>): <reason> — <owner> (an open report, a stage, or person <date>)${howTo(r.refused) && `\n  ${howTo(r.refused)}`}` : null;
    } },
  // (a copy upgrade-notices.mjs judges, a clone or a frozen root, has no hook: the hook is the live checkout's fact)
  { id: 'hook', name: 'a push runs this check', rule: '§D 13',
    na: judgedCopy,
    needs: () => null, fn: () => { const lacks = tagHookMissing(REPO); if (lacks) console.log(`  warn ${lacks}`); return pushHookProblem(REPO, /tools\/project-check\/pre-push\.mjs/, 'run tools/project-check/init.mjs --repo <dir>, which writes the shim and sets core.hooksPath (two projects\' own hooks had drifted apart: one skipped content-only pushes and cached a green tree, the other did neither)'); } },
  // (a copy has no branch to count and no built site; a `check.validate.system` not stated is the project's own fact, held there too)
  { id: 'validate', na: or(() => (V.system ? judgedCopy() : null), archived, noDesignOrCode), name: 'changed code uses the system\'s components and tokens', rule: '§D 15, knowledge/code/agent-prototyping.md',
    needs: () => (!V.system ? 'no `check.validate.system`: the path prefixes of the design system\'s own code'
      : !range ? 'no upstream branch to count commits from' : noSite()),
    fn: () => {
      const files = changedCode();
      if (files.error) return files.error;
      if (!files.length) return null;
      const r = spawnSync(process.execPath, [T('tools/system-mcp/validate.mjs'), ...files.map((f) => path.join(REPO, f)), '--api', path.join(site, 'api'), '--json', ...(V.from || []).flatMap((f) => ['--from', f])], { encoding: 'utf8', maxBuffer: 1 << 28 });
      if (r.error) return `validate could not run over ${files.length} file(s): ${r.error.message}`;
      let found;
      try { found = JSON.parse(r.stdout); } catch { const t = `${r.stdout}${r.stderr}`.trim().split('\n'); return `validate did not answer: ${t.find((l) => /error/i.test(l)) || t[0]}`; }
      // waived only by a ruling that names the very finding (validate.mjs unwaived)
      const rel = (f) => path.relative(REPO, f.file);
      const open = unwaived(found, contract.rulings(contract.layout(null, label).doc || ''), rel);
      if (!open.length) return null;
      return `${open.length} finding(s)${found.length > open.length ? `, ${found.length - open.length} waived by a ruling` : ''}\n${open.map((f) => `  ${rel(f)}:${f.line}  ${f.kind}: ${f.found}${f.use ? `  → ${f.use}` : ''}`).join('\n')}\n  Fix each in the code: a finding is never judged away. One that must stay is waived by a ruling (decisions.md) scoped \`validate\` naming its file and what was found.`;
    } },
  { id: 'agentCopy', na: () => (C.agentCopy ? archived() : 'no copy of the docs site\'s api is shipped (`check.agentCopy`)'), name: 'the shipped copy of the docs data is the built site\'s', rule: '§D 23',
    needs: noSite, fn: () => {
      const built = path.join(site, 'api'), copy = path.join(REPO, C.agentCopy, 'api'), shown = path.join(C.agentCopy, 'api');
      const refresh = `  Refresh it: mkdir -p "${copy}" && rsync -a --delete "${built}/" "${copy}/"`;
      if (!fs.existsSync(copy)) return `no ${shown} in the repo\n${refresh}`;
      // a site built before the last snapshot or decision is no measure of the copy: its data's date, its change log and its knowledge are the project's own
      const stored = (f, none) => (typeof f === 'string' && fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : none), of = (f) => JSON.parse(fs.readFileSync(path.join(built, f), 'utf8'));
      const took = (stored(where.tokens, {})._meta || {}).snapshotAt || null, shows = (of('index.json').snapshot || {}).at || null;
      if (took !== shows || !isDeepStrictEqual(stored(where.changes, []), of('changes.json'))) return `the built site is not of the stored snapshot (built from ${shows || 'none'}, stored ${took || 'none'}${took === shows ? ', their change logs differ' : ''}): build the docs site again, then compare the copy`;
      const { doc } = contract.layout(null, label);
      if (doc && !isDeepStrictEqual(JSON.parse(JSON.stringify(knowledge.read(path.dirname(doc), doc))), of('knowledge.json'))) return 'the built site is older than the project\'s product file, decisions or guidance: build the docs site again, then compare the copy';
      // read from the files, never from the hash index.json carries: a copy edited by hand keeps that one
      const ours = apiFiles(built), theirs = apiFiles(copy);
      const off = [...new Set([...ours.keys(), ...theirs.keys()])].sort().filter((f) => ours.get(f) !== theirs.get(f))
        .map((f) => `  ${path.join(shown, f)}: ${!theirs.has(f) ? 'missing' : !ours.has(f) ? 'not in the built site' : 'differs'}`);
      return off.length ? `${off.length} file(s) of ${shown} are not the built site's\n${off.slice(0, 40).join('\n')}${off.length > 40 ? `\n  and ${off.length - 40} more` : ''}\n${refresh}` : null;
    } },
  { id: 'verdicts', name: 'a check\'s verdict reaches whoever runs it', rule: 'code-standard 49',
    needs: () => null, fn: () => {
      const files = ['bin', '.githooks'].flatMap((d) => { const p = path.join(REPO, d); return fs.existsSync(p) ? fs.readdirSync(p).map((f) => path.join(p, f)).filter((f) => fs.statSync(f).isFile()) : []; })
        .filter((f) => /^#!.*\b(sh|bash|zsh)\b/.test(fs.readFileSync(f, 'utf8').split('\n')[0]));
      const bad = files.flatMap((f) => pipedVerdicts(fs.readFileSync(f, 'utf8')).map((l) => `  ${path.relative(REPO, f)}:${l}`));
      return bad.length ? `${bad.length} check(s) piped on, whose status is then the pipe's:\n${bad.join('\n')}` : null;
    } },
  { id: 'parity', na: or(archived, noDesignOrCode), name: 'parity: every gate, components and screens against Figma', rule: 'design-code-parity', browser: true,
    needs: () => (config.parity ? null : 'no `parity`'), cmd: () => ['node', T('tools/parity/run.mjs'), '--repo', REPO],
    show: /assertions matched|^time:|warning: slower/ },
  { id: 'structure', na: or(archived, noCode), name: 'the markup keeps its structural contract', rule: 'code-standard 1', browser: true,
    needs: () => (config.parity && (config.parity.pages || config.parity.app) ? null : 'no `parity.pages` (where the pages are served) and no `parity.app`'), cmd: () => ['node', T('tools/parity/pages.mjs'), '--repo', REPO, 'structure'] },
  { id: 'axe', na: or(archived, noCode), name: 'axe: WCAG 2.2 A and AA on the pages', rule: 'code-standard 81', browser: true,
    needs: () => (config.parity && (config.parity.pages || config.parity.app) ? null : 'no `parity.pages` (where the pages are served) and no `parity.app`'), cmd: () => ['node', T('tools/parity/pages.mjs'), '--repo', REPO, 'axe'] },
  { id: 'overflow', na: or(archived, noCode), name: 'nothing is drawn outside its box', rule: 'design-code-parity', browser: true,
    needs: () => (config.parity && (config.parity.pages || config.parity.app) ? null : 'no `parity.pages` (where the pages are served) and no `parity.app`'), cmd: () => ['node', T('tools/parity/pages.mjs'), '--repo', REPO, 'overflow'] },
];

const without = C.without || {};
const stale = Object.keys(without).filter((id) => !GATES.some((g) => g.id === id));
let failed = 0;
const line = (name, verdict) => console.log(`${name.padEnd(60)}${verdict}`);
for (const g of GATES) {
  // a gate that could not finish, whichever part of it threw, is red with its reason, and the gates after it still run
  let na, missing; try { na = g.na && g.na(); missing = na ? null : g.needs(); } catch (e) { line(g.name, `RED — could not finish: ${e.message}`); failed++; continue; }
  if (na) { line(g.name, `not applicable: ${na}`); continue; }
  if (without[g.id]) {
    if (!missing) { line(g.name, `RED — ruled out in check.without, but its facts are here: run it, and drop the ruling`); failed++; }
    else line(g.name, `not run — ruled out: ${without[g.id]}`);
    continue;
  }
  if (missing) { line(g.name, `RED — not run: ${missing}; supply it, or rule the gate out in check.without with a reason`); failed++; continue; }
  if (g.browser && noBrowser) { line(g.name, `skipped (${noBrowser})`); continue; }
  if (g.measures && QUICK) { line(g.name, 'skipped (--quick; the push runs it)'); continue; }
  if (PLAN && !g.fn) { line(g.name, 'runs'); continue; }
  const t0 = Date.now();
  let out = '', ok;
  if (g.fn) {
    let why; try { why = g.fn(); } catch (e) { why = `could not finish: ${e.message}`; }
    ok = !why; out = why || '';
  }
  else {
    let r; try { const [run, ...args] = g.cmd(); r = spawnSync(run, args, { encoding: 'utf8', maxBuffer: 1 << 28 }); } catch (error) { r = { error }; }
    out = `${r.stdout || ''}${r.stderr || ''}${r.error ? `\ncould not finish: ${r.error.message}` : ''}`; ok = r.status === 0;
  }
  const s = `(${((Date.now() - t0) / 1000).toFixed(0)}s)`;
  if (g.id === 'pinned' && /^skipped/.test(out)) { line(g.name, `RED — not run: ${out.split('\n')[0]}`); failed++; continue; }
  line(g.name, ok ? `ok ${s}` : `RED ${s}${g.fn ? ` — ${out.split('\n')[0]}` : ''}`);
  if (!ok) { failed++; if (g.fn) out = out.split('\n').slice(1).join('\n'); console.log(out.split('\n').filter((l) => l.trim()).slice(-60).map((l) => `  ${l}`).join('\n')); }
  if (g.show) for (const l of out.split('\n').filter((x) => g.show.test(x))) console.log(`  ${l}`);
}
if (stale.length) { console.log(`check.without names no gate: ${stale.join(', ')} — the gates are ${GATES.map((g) => g.id).join(', ')}`); failed++; }
console.log(`toolkit gates: ${failed ? `${failed} RED` : 'green'}`);
process.exit(failed ? 1 : 0);
