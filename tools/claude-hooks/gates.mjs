/*
 * tools/claude-hooks/gates.mjs — the steps of the loop that were written down
 * and skipped: a plan before full-size work, an independent review after it
 * (and before a push), a root cause named before a tree's third review round,
 * and, at its end, the toolkit question answered and
 * what stays open named (toolkit-standard §D 13).
 *
 * Every other hook here informs; these refuse, because informing was tried.
 * The maintainer had to ask for the review on 3 Oct ("I don't want to repeat
 * this"), and on 28 Oct an agent asked whether it had reviewed its work
 * answered "partly"; the maintainer's word for the job this replaces is
 * "nanny". A CLAUDE.md line is a guideline the model may judge does not apply
 * (Anthropic's best-practices page); a hook is not.
 *
 * Size is measured, never asked: the agent that treats a review as optional
 * also judges its own change small. Measured on the transcripts (the session's
 * and its subagents'), on disk for what a script writes, and with what an
 * earlier session left uncommitted, so a gate never asks whether a step was
 * done; it looks.
 * Half of the toolkit's commits since 1 Sep fall under the line.
 */
import { HEREDOC } from './heredoc.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { stateDir, planPath, hasTranscript, inFolder } from './state-dir.mjs';
import { planDone, inFlight, phaseGaps, currentStages, headText, progressGaps, lessonGaps, logProgress, appetiteMs, pieceStart, pieceEnd, openPiece, pieceOf, outcomeLines, section, shown as shownText } from './stages.mjs';
import { ONLY_READ, isToolkit, movesGaps, readsGaps, READER_LINE, keepPromise, movesOwed, movesBrief, answered, unanswered, setQuestions, NOTHING, numbers, counter, SHAPE, TEST_FILE, ANSWER, principleList, principleAnswers, principleGaps, principlesBrief, judged, openStages, hearHunt, huntOwed, REPORT_HOW, NO_LIST } from './moves.mjs';
import { unresearched } from './loose-ends.mjs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { written, asksBackground, backgroundId, backgroundEnds, resultText, transcriptBlocks } from './stop-items.mjs';
import { realPath, expandHome } from '../shared/real-path.mjs';
import { overFronts, overSaid } from '../shared/worktree.mjs';
import { merged } from '../toolkit-check/leftovers.mjs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { rulesOf, citations } from '../toolkit-check/rules.mjs';
import { holder, describe, sessionName } from '../shared/lock.mjs';
import { areas, areaKey, areaTitle, ruleIndex } from './standards-read.mjs';
import { note } from './refusals.mjs';
// the toolkit as a message names it: this checkout, ~ for the home folder
const HERE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SHOWN = HERE.startsWith(os.homedir() + path.sep) ? '~' + HERE.slice(os.homedir().length) : HERE;

// Full-size work: more files or lines than this, or a standard or shared tool
// changed by more than WIDE_LINES (a typo there is small work). Drawn from the
// toolkit's history (293 commits since 1 Sep: 147 under it, 14 over 400 lines).
export const FILES = 3;
export const LINES = 100;
export const WIDE_LINES = 10;
export const WIDE = /^(standards|tools\/shared)\//;
// A shell call running code it is handed: an interpreter, in a command's place, fed a heredoc, stdin (-) or code in a
// flag (-c, -e, -p, perl's and ruby's -pe / -i -pe, --eval), with only flags before it: a script file's own arguments
// (`x.py -c cfg`, `server.js -p 3000`) and a heredoc of data fed to a script file are not inline code. The heredoc
// forms are read in the command's own lines, its heredoc bodies and quoted text left out (bareShell drops a heredoc
// whole, its opening `<<` with it): the interpreter's own line opening one, or a heredoc piped straight into it.
const INTERP_NAME = String.raw`(?:[^\s;&|()]*\/)?(?:python3?(?:\.\d+)?|node|ruby|perl|deno|bun)`;
const INTERP = String.raw`(?:^|[;&|(]|&&|\|\|)\s*(?:[A-Za-z_]\w*=\S*\s+)*(?:(?:env|sudo|time|exec|xargs)\s+)*` + INTERP_NAME + String.raw`(?=\s|$)`;
const FLAGS = String.raw`(?:\s+-[^\s<]*)*?`;
export const INLINE_SCRIPT = new RegExp(INTERP + FLAGS + String.raw`\s+(?:-[A-Za-z]*[cep]|--eval|-)(?=[\s'"]|$)`, 'm');
const HEREDOC_SCRIPT = new RegExp(INTERP + FLAGS + String.raw`\s*<<(?!<)|<<(?!<)[^\n|]*\|\s*` + INTERP_NAME + FLAGS + String.raw`\s*(?:$|[;&|>])`, 'm');
// the command's own lines: each heredoc body dropped, its opening line kept, quoted text emptied
const ownLines = (cmd) => String(cmd || '').replace(HEREDOC, (doc) => doc.slice(0, doc.indexOf('\n'))).replace(/'[^'\n]*'|"[^"\n]*"/g, "''");
export const inlineScript = (cmd) => INLINE_SCRIPT.test(bareShell(cmd || '')) || HEREDOC_SCRIPT.test(ownLines(cmd));
// Bookkeeping that a change of any size carries; counting it made every
// skill edit "full" (version, changelog, cases).
// A worktree under a repo (.claude/worktrees/<name>) is a repo of its own: its tree, branch, size, check and
// review are its own (one worktree per piece of work, tools/shared/worktree.mjs). agent-<id> ones are background
// subagents' (Claude Code's isolation), counted when their branch is merged.
const IN_WORKTREE = /^\.claude\/worktrees\/([^/]+)(?:\/|$)/;
const subagentTree = (w) => !!w?.worktree && w.worktree.startsWith('agent-');
// A worktree a background subagent writes in that it made itself (bin/worktree: diag-<cause>) is the agent's work: its
// writes count as ever, so its landing (bin/land, the push gate) needs their review, but the session's own gate (the
// plan gate) leaves that tree to the agent, which is still at work (2026-11-21: counted as the
// session's, those gates fired on agents mid-work and on shelved branches: six reviews of unfinished diffs, five forced
// WIP commits in one night; counting it only at landing let a branch land unreviewed, so it is counted as written).
// (never a tree the session writes in itself: a fork or helper in the session's own worktree leaves it the session's)
// a review's prompt names a tree by its whole path (never diag-x for diag-x-2): followed by a separator, a quote,
// a sentence's full stop or its end
const named = (said, repo) => new RegExp(`${repo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?!\\.*[\\w-])`).test(said);
// a worktree a subagent works in that the session does not: where its pre-review work is still judged by its tree
const agentsDir = (st, f, repos) => { const w = where(f, repos); return !!w?.worktree && !(st.ownTrees || []).includes(w.repo); };
const agentsTree = (st, f, repos) => { const w = where(f, repos); return !!w?.worktree && (st.agentTrees || []).includes(w.repo) && !(st.ownTrees || []).includes(w.repo); };
const sessionsOwn = (st, a, repos) => { const files = Object.fromEntries(Object.entries(a.files).filter(([f]) => !agentsTree(st, f, repos))); return { files, wide: a.wide.filter((f) => files[f] !== undefined) }; };
/* When a review was last launched (st.reviewed: { <worktree>: its time, '': the last that named none }): of any tree, or
   about the tree `f` is in, any review being about a file in no worktree or in one that is gone. */
const lastReview = (st) => Object.values(st.reviewed).sort().pop() || '';
const reviewedAt = (st, f, repos) => { const w = where(f, repos); return w?.worktree && fs.existsSync(w.repo) ? [st.reviewed[''] || '', st.reviewed[w.repo] || ''].sort().pop() : lastReview(st); };
const BOOKKEEPING = /(^|\/)(CHANGELOG\.md|README\.md)$|(^|\/)tests\/cases\.md$|^standards\/changelog\//;
/* A piece's card (toolkit-standard §D 28): what it is for, how success is shown, what may break it, what it may spend.
   What a tool knows (the check's run, read from the transcript; the readers of a file, impact.mjs) is never pasted. */
export const PLAN = ['Aim', 'Goal', 'Measure', 'Claims', 'Budget'];

/* Unreviewed work a session left uncommitted, kept for the next session in
   the same repo: two small halves in two sessions are one full-size change. */
export const carryPath = () => path.join(stateDir(), 'toolkit-gates-carry.json');

const KEPT = /^toolkit-(plan-.+\.md|gates-.+\.json|pending-.+)$/;
/* At a session's start: what an older gate left in $TMPDIR moves here, never over a file already here (copied where the
   two are on different volumes), and finished plans (by when they finished, the time in their name), the state and the
   handed-over items of sessions gone a month are removed, since no reboot sweeps this folder. A session idle longer
   than that starts its gates afresh; its open plan is kept, though the start stops listing it after two weeks. */
export { stateDir };
export function sweepState(from = os.tmpdir(), to = stateDir(), days = 30) {
  const list = (d) => { try { return fs.readdirSync(d); } catch { return []; } };
  if (path.resolve(from) !== path.resolve(to)) for (const n of list(from).filter((n) => KEPT.test(n))) {
    const a = path.join(from, n), b = path.join(to, n);
    try {
      if (fs.existsSync(b)) continue;
      try { fs.renameSync(a, b); } catch (e) { if (e.code !== 'EXDEV') throw e; fs.copyFileSync(a, b); const st = fs.statSync(a); fs.utimesSync(b, st.atime, st.mtime); fs.rmSync(a); }
    } catch { /* busy: the next start */ }
  }
  const cut = Date.now() - days * 864e5;
  for (const n of list(to)) {
    const done = n.match(/^toolkit-plan-.+-(\d{12,})\.done\.md$/);
    if (!done && !/^toolkit-gates-(?!carry).+\.json$|^toolkit-pending-|^toolkit-proc-/.test(n)) continue;
    try { if ((done ? Number(done[1]) : fs.statSync(path.join(to, n)).mtimeMs) < cut) fs.rmSync(path.join(to, n)); } catch { /* gone already */ }
  }
}
const WEEK = 7 * 24 * 3600 * 1000;

export const off = () => process.env.TOOLKIT_GATES === 'off' || !!process.env.TOOLKIT_EVAL_COPY;
export { planPath, section };
export const statePath = (session) => path.join(stateDir(), `toolkit-gates-${session || 'none'}.json`);

const empty = () => ({ files: {}, wide: [] });
const VERSION = 4;
// A state of a version listed here is carried forward; any other is read afresh, from the
// transcript's start, which on a long session outlasts the hook's timeout (2026-11-01 review).
const CARRIES = [3, VERSION];
const fresh = () => ({ version: VERSION, closedAt: '', offsets: {}, total: empty(), since: empty(), docs: [], owed: false, measured: {}, denied: [], counted: {}, shell: {}, pre: {}, reviewing: [], checks: {}, checkedAt: {}, firstEdit: {}, inherited: empty(), cleared: [], reviewed: {}, unread: empty(), from: {}, wrote: {}, rounds: {}, rootless: [], held: {}, pushes: {} });
// Read afresh, the work a closed plan already ended stays ended: its edits are not counted again.
const closedBefore = (session) => { try { const pre = path.basename(planPath(session)).replace(/\.md$/, '-'); return fs.readdirSync(stateDir()).map((f) => f.startsWith(pre) && Number(f.slice(pre.length).replace(/\.done\.md$/, ''))).filter(Boolean).reduce((a, b) => Math.max(a, b), 0); } catch { return 0; } };
const load = (session) => {
  try {
    const st = JSON.parse(fs.readFileSync(statePath(session), 'utf8'));
    // 3 kept one check for the session, 4 one per repo; a round of an older shape is dropped
    if (CARRIES.includes(st.version)) return { ...fresh(), ...(st.reviewedAt && { reviewed: { '': st.reviewedAt } }), from: { ...st.firstEdit, ...st.unreadFrom }, ...st, ...(st.version < 4 && { checks: {}, checkedAt: {}, firstEdit: {} }), ...(st.answers && { answers: perTree(st.answers, Object.keys(st.since?.files || {})) }), rounds: Object.fromEntries(Object.entries(st.rounds || {}).filter(([, r]) => isRound(r))), version: VERSION };
  } catch { /* none yet */ }
  const at = closedBefore(session);
  return { ...fresh(), closedAt: at ? new Date(at).toISOString() : '' };
};
/* The push gate's review rounds of a session, read only (bin/train ready asks it): { <tree's real path>: { n, last, sig,
   diff, ids } }, each within the day the gate keeps a round (a lapsed one, not yet pruned, is none), its sig the tree's state
   as the round opened (treeSig), its diff a hash of what it changes against origin/main then (diffSig), its ids the review calls in the round (loose-ends.mjs failureCheck ties a result to its tree by them). */
export function reviewRounds(session, now = Date.now()) {
  try { return Object.fromEntries(Object.entries(JSON.parse(fs.readFileSync(statePath(session), 'utf8')).rounds || {}).filter(([, r]) => isRound(r) && now - Date.parse(r.last) < DAY).map(([t, r]) => [t, { n: r.n, last: r.last, sig: r.sig, diff: r.diff || '', ids: r.ids || [] }])); } catch { return {}; }
}
const save = (session, st) => { try { fs.writeFileSync(statePath(session), JSON.stringify(st)); } catch { /* read-only tmp: recomputed next call */ } };

/* A review is a fresh agent whose job is reviewing (its description says
   so) of the read-only Explore type, the code-review skill, or a review workflow. A fork
   shares the reasoning that wrote the code, and an implementer can describe
   itself as applying a review, so neither is one. */
export function isReview(c) {
  const i = c.input || {};
  // read-only by type, so "apply the review's fixes" (an implementer) is not one
  if (c.name === 'Agent' || c.name === 'Task') return /review/i.test(i.description || '') && i.subagent_type === 'Explore';
  if (c.name === 'Skill') return /review/i.test(i.skill || '');
  if (c.name === 'Workflow') return /review/i.test(`${i.name || ''} ${i.scriptPath || ''} ${(i.script || '').slice(0, 400)}`);
  return false;
}

/* An agent launched as a review the push gate would not count, refused at launch rather than at the land: its
   description names a review as its work (the word, not "preview", and not a review as its object: tests, docs, a plan
   or a gate of reviews), its type is a general one (general-purpose, unset, fork, claude), and it names no fix (an
   implementer of a review's findings says fix, apply, address, implement, update or rework). Refused once: the same
   description again in the session goes through (hooks.mjs). 2026-12-20 (report 7afa35a0): a general-purpose review
   ran, the land was refused, and the review ran twice. */
export function reviewLaunch(input = {}) {
  const d = String(input.description || ''), type = input.subagent_type || 'general-purpose';
  if (!/\breview(s|ing)?\b/i.test(d) || !['general-purpose', 'fork', 'claude'].includes(type)) return null;
  if (/\b(fix\w*|appl(y|ies|ying|ied)|address\w*|build\w*|implement\w*|updat\w*|rework\w*)\b/i.test(d)) return null;
  if (/\breview(s|ing)?\s+(gate|test|tests|docs|workflow|setup|plan|rounds?)\b|\b(test|tests|docs|plan|setup)\b.*\breview/i.test(d)) return null;
  return `This agent's description says review, but the push gate counts only a fresh read-only reviewer: subagent_type Explore with "review" in its description (toolkit-standard §D 13), so this one (${type}) would not count and the land would be refused. Launch the review as Explore; an agent that builds a review's findings says fix, apply or address in its description. Not a review: launch it again as it is, refused once.`;
}

/* Review rounds, per reviewed tree. One fix went through four review rounds, each finding a new Medium or High in the
   same area and each answered with another patch, before the session stepped back and fixed the design flaw two layers
   down: rounds 3 and 4 were wasted (2026-12-01). So the review that would open a tree's third round is refused, and
   never counted as a review, until its prompt carries a "Root cause:" line: what the earlier rounds' findings share,
   and why the change now addresses it. Refused rather than said, as every gate here: a note beside the call is read and
   passed, as the rounds' own findings were.
   It carries a "Class:" line too (CLASS below): fixes made in the session itself have no fix brief to ask for one, and
   three reviews in a row each found the mirror of the fix before it (2026-12-22, report a26788bc).
   A round opens with the tree's state read from the tree itself (treeSig: its HEAD, its status and the content of each
   changed file, one git call), and a later review opens the next round only if that state has changed since: a failed
   edit, a refused call, a script's write, a subagent's and a commit are all seen or not as the tree shows them, never
   pieced together from the transcript (2026-12-01, the second review: three Mediums from transcript timestamps).
   Reviewers launched in one assistant message are one round, whatever lands between them.
   A tree is a worktree that exists (a .claude/worktrees/<name> folder in a repo, or a branch worktree-<name> that git
   worktree list shows), keyed by its path, so one name in two repos is two trees. A review counts against the tree its
   prompt names (the innermost, where one sits inside another); where it names several, only those changed since their
   round, a tree with no round counting as changed, so one named for comparison and unchanged is not counted; where
   none of them changed, all of them, each joining its open round. A review naming none counts against the worktrees
   its work since the last review is in, a subagent's tree left out. Work in a main checkout is not counted (unrelated
   pieces there in one day would add up). A tree's rounds lapse a day after its last review.
   Every untracked file counts, by size, time and inode, never read, so a file of any size costs one stat and an agent's
   new file in its own tree is seen, whoever wrote it.
   Known limits: a log or a test's output written into a tree opens a round (the lesser error: it errs toward review);
   a state read afresh from the transcript's start replays every review at once against the tree as it is now, so
   earlier rounds collapse into one; a commit moves HEAD and so opens a round though no line changed. The branch's
   ahead/behind count (# branch.ab) is left out: a fetch is not a change to the tree. */
export const ROUNDS = 2;
const DAY = 24 * 3600 * 1000;
const ROOT_CAUSE = /^[ \t>*_#-]*root cause[ \t*_]*:[ \t*_]*\S.{30,}/im;
const TREE = /\.claude\/worktrees\/([\w.-]*[\w-])(?![\w.-]*\/\.claude\/worktrees\/)|(?<![\w/.-])worktree-([\w.-]*[\w-])/g;
const promptOf = (c) => Object.values(c.input || {}).filter((v) => typeof v === 'string').join('\n');
// the worktrees git lists for a repo, by branch: a branch named in a prompt is a tree only if one is checked out
function branches(repo) {
  const g = spawnSync('git', ['-C', repo, 'worktree', 'list', '--porcelain'], { encoding: 'utf8' });
  const out = {};
  for (const b of (g.stdout || '').split('\n\n')) { const w = b.match(/^worktree (.+)$/m), r = b.match(/^branch refs\/heads\/(.+)$/m); if (w && r) out[r[1]] = realPath(w[1]); }
  return out;
}
/* A tree's state, from one git call: its HEAD (the status header), its status, the content of every tracked file the
   status lists and the stat of every untracked one, so a commit, a change, a new file or a further change all move it. */
export function treeSig(dir) {
  const g = spawnSync('git', ['-C', dir, 'status', '--porcelain=v2', '--branch', '-uall', '-z'], { encoding: 'utf8', maxBuffer: 1 << 26 });
  if (g.status !== 0) return '';
  const h = createHash('sha1');
  const parts = g.stdout.split('\0');
  for (let i = 0; i < parts.length; i++) {
    const e = parts[i], f = e.split(' ');
    if (e.startsWith('? ')) {
      // untracked: by its stat, never read
      const file = path.join(dir, e.slice(2));
      h.update(`\0${e}\0`);
      try { const t = fs.statSync(file); h.update(`${t.size}:${t.mtimeMs}:${t.ino}`); } catch { h.update('-'); }
      continue;
    }
    if (e.startsWith('# branch.ab ')) continue; // ahead/behind its upstream: moves with a fetch, not with the tree
    h.update(`\0${e}\0`);
    if (e.startsWith('2 ')) { i++; h.update(`${parts[i]}\0`); } // a rename's old path follows
    const p = e.startsWith('1 ') ? f.slice(8).join(' ') : e.startsWith('2 ') ? f.slice(9).join(' ') : e.startsWith('u ') ? f.slice(10).join(' ') : null;
    if (p === null) continue; // the header: HEAD and branch
    try { h.update(fs.readFileSync(path.join(dir, p))); } catch { h.update('-'); }
  }
  return h.digest('hex');
}
/* What a tree changes against origin/main, as a sha256 of its working tree's diff from its
   merge-base with origin/main: a commit, an amend of the message alone or a rebase onto a later main leave it as it was,
   a change to what the diff holds moves it. '' where it cannot say: no origin/main, nothing changed, or an untracked
   file, which no diff holds (bin/train ready: a front whose diff is the one reviewed needs no new round, 2026-12-18). */
export function diffSig(dir) {
  const run = (a, input) => spawnSync('git', ['-C', dir, ...a], { encoding: 'utf8', input, maxBuffer: 1 << 28 });
  if (run(['ls-files', '--others', '--exclude-standard']).stdout?.trim()) return '';
  const base = run(['merge-base', 'origin/main', 'HEAD']);
  if (base.status !== 0) return '';
  const d = run(['diff', '--no-ext-diff', '--no-color', '--no-renames', '--binary', base.stdout.trim()]);
  if (d.status !== 0 || !d.stdout) return '';
  // the diff's own bytes, hashed: patch-id drops whitespace, so a string's or an indent's change kept its id (review of
  // 6c7b7a6d); only each file's blob ids and each hunk's line numbers, which a rebase onto a later main moves, are dropped
  const text = d.stdout.split('\n').filter((l) => !l.startsWith('index ')).map((l) => (l.startsWith('@@') ? l.replace(/^@@ [^@]*@@/, '@@') : l)).join('\n');
  return createHash('sha256').update(text).digest('hex');
}
// a tree changed since its round opened, read from the tree (sigs: what this call has read already)
const moved = (st, key, sigs) => { const r = st.rounds[key]; if (!r) return true; sigs[key] ??= treeSig(key); return sigs[key] !== r.sig; };
// the worktrees a prompt names, by path or branch
function namedTrees(c, repos) {
  const said = promptOf(c);
  const roots = repos.map(realPath), keys = new Set();
  let listed = null;
  for (const m of said.matchAll(TREE)) {
    const name = m[1] || m[2];
    const there = roots.map((r) => path.join(r, '.claude', 'worktrees', name)).filter((d) => fs.existsSync(d));
    if (m[1]) { const exact = there.filter((d) => said.includes(d)); for (const d of exact.length ? exact : there) keys.add(d); continue; }
    if (there.length) { for (const d of there) keys.add(d); continue; }
    listed ||= Object.assign({}, ...roots.map(branches));
    // git still lists a folder deleted without `git worktree remove` (prunable): only one that is there is a tree
    if (listed[`worktree-${name}`] && fs.existsSync(listed[`worktree-${name}`])) keys.add(listed[`worktree-${name}`]);
  }
  return keys;
}
export function reviewedTrees(st, c, repos, sigs = {}, all = false) {
  const keys = namedTrees(c, repos);
  // one, or every one named when all (a fix brief: naming a second tree never hides the first, review of 6f9d9e03)
  if (keys.size === 1 || (all && keys.size)) return [...keys];
  // several: those changed; none changed, all of them, each joining its open round
  if (keys.size) { const changed = [...keys].filter((k) => moved(st, k, sigs)); return changed.length ? changed : [...keys]; }
  // none named: the worktrees its work is in, never a subagent's tree it did not name
  // a worktree since removed (landed) is no tree: its folder gone, it would read as changed for ever
  return [...new Set(Object.keys(st.since.files).filter((f) => !agentsTree(st, f, repos)).map((f) => { const w = where(f, repos); return w?.worktree && w.repo; }).filter((t) => t && fs.existsSync(t)))];
}
// the review joins the tree's open round: it is in it, launched in the same message, or the tree has not changed since
const joins = (st, t, c, msg, sigs) => { const r = st.rounds[t]; return !!r && ((c.id && r.ids.includes(c.id)) || (msg && r.msgs.includes(msg)) || !moved(st, t, sigs)); };
/* A review past the Root-cause round says whether the approach itself stays. Six readings went to one small piece, each
   finding the next hole of a way of telling a fact the worktree already held, under one outcome of land (report b914f568). */
const APPROACH = /^[ \t>*_#-]*approach[ \t*_]*:[ \t*_`]*(?:kept|dropped)[*_`]*[ \t]*(?:—|–|--?|:)(?![ \t]*<wh)[^\p{L}\n]{0,4}\p{L}.{18,}/imu; // (its reason opens with a word, the template's own <what …> aside)
// the trees whose third (or later) round this review would open, its prompt lacking its root cause or its class, or past that round its approach
export function rootless(st, c, trees, msg, sigs = {}) {
  const said = promptOf(c), most = ROOT_CAUSE.test(said) && CLASS.test(said) ? (APPROACH.test(said) ? Infinity : ROUNDS) : ROUNDS - 1; // (the rounds a tree may have had for what the prompt says)
  return trees.filter((t) => st.rounds[t]?.n > most && !joins(st, t, c, msg, sigs));
}
/* Why this review may open no round, and of which trees, or null. Asked where a review is counted (advance, its call often
   in the transcript before its own hook runs) and where it is refused, so neither lets by what the other stops. After the
   Root-cause round, none until the plan settles the piece (§D 28); a settled one still has its lines to give. */
function noRound(st, c, trees, msg, sigs, session) {
  const over = trees.filter((t) => st.rounds[t]?.n > ROUNDS && !joins(st, t, c, msg, sigs)), plan = planPath(session), text = over.length && fs.existsSync(plan) ? fs.readFileSync(plan, 'utf8') : null;
  // (the piece's start record first, whoever's call asks: with none, an earlier piece's outcome would settle this one)
  if (text !== null) pieceStart(text, plan, section(text, 'Goal'), section(text, 'Budget'));
  if (over.length && !(text !== null && settled(text, plan))) return { trees: over, why: `${reviewCap(over)}${earlierOutcome(text, plan)} Where the plan has said so since this call was written, launch it again.` };
  const held = rootless(st, c, trees, msg, sigs);
  return held.length ? { trees: held, why: rootCause(held, over.length > 0) } : null;
}
/* A fix brief after a tree's second review round names the fact's whole class. Four review rounds on one fact
   (currentColor provenance) each found a sibling path, because each fix brief fixed only the one path its review named
   (report 06c3bbee). So once a tree has had ROUNDS rounds, an agent briefed to fix (an Agent or Task call, not a review
   and not an Explore agent, whose description says fix, fixes, apply the findings or address the findings) naming that
   tree among any others is refused until its prompt carries a "Class:" line: every reader of the fact, found by grep,
   each fixed or ruled out. Its trees are read as a review's (reviewedTrees), every one it names counted; a first round's
   fix brief and an agent that names no fix are untouched. */
const CLASS = /^[ \t>*_#-]*class[ \t*_]*:[ \t*_]*\S.{20,}/im;
// word-bounded verbs: fix\w* read "fixtures" and address\w* "IP address" (review of 6f9d9e03); an Explore agent is
// read-only, never a fixer
export const fixBrief = (c) => (c.name === 'Agent' || c.name === 'Task') && !isReview(c) && c.input?.subagent_type !== 'Explore'
  && /\b(fix|fixes|apply the findings|address the findings)\b/i.test(c.input?.description || '');
export const classless = (st, c, trees) => (CLASS.test(promptOf(c)) ? [] : trees.filter((t) => st.rounds[t]?.n >= ROUNDS));
// (git cannot say where one piece ends and the next begins, and the worktree does: a piece has its own, §D 13 Work in parallel)
const NEW_PIECE = 'Rounds are counted by worktree, one piece of work in each: where the earlier rounds were another piece\'s, take the new one to a worktree of its own (in the toolkit, bin/worktree <name>), and its first round opens there. ';
export const classNeeded = (trees) => `Fix brief after ${ROUNDS} review rounds of ${shown(trees)}: each round's fix mended the one path its review named, and the next round found a sibling (report 06c3bbee, toolkit-standard §D 13). `
  + NEW_PIECE + 'Before this agent runs, grep for every reader of the fact the findings are about and put a line "Class: <the fact; each reader, file:line, and whether this brief fixes it or why not>" in its prompt, all on that one line, no list under it; or "Class: none — <why the findings share no fact>". Until then the brief is refused.';
// a credited review joins its trees' open round, or opens the next with the tree's state now; each round's open time is
// kept (opens), so a piece counts only the rounds opened since it started (stages.mjs lessonGaps)
function countRound(st, c, trees, msg, at, sigs) {
  for (const t of trees) {
    const r = st.rounds[t];
    if (joins(st, t, c, msg, sigs)) { if (c.id && !r.ids.includes(c.id)) r.ids.push(c.id); if (msg && !r.msgs.includes(msg)) r.msgs.push(msg); if (at > r.last) r.last = at; continue; }
    sigs[t] ??= treeSig(t);
    st.rounds[t] = { n: (r?.n || 0) + 1, last: at, opens: [...(Array.isArray(r?.opens) ? r.opens : r?.last ? [r.last] : []), at], sig: sigs[t], diff: diffSig(t), ids: [c.id || ''], msgs: msg ? [msg] : [] };
  }
}
/* The assistant message a call came in, from the transcript's end: a call whose line is still being written is not read
   by advance yet, and its siblings in the message are one round with it. */
export function messageOf(transcript, id) {
  if (!id || !transcript) return '';
  try {
    const fd = fs.openSync(transcript, 'r');
    try {
      const size = fs.fstatSync(fd).size, n = Math.min(size, 1 << 22), buf = Buffer.alloc(n);
      fs.readSync(fd, buf, 0, n, size - n);
      const lines = buf.toString('utf8').split('\n');
      for (let i = lines.length - 1; i >= 0; i--) {
        if (!lines[i].includes(id)) continue;
        try { const rec = JSON.parse(lines[i]); if ((rec.message?.content || []).some((x) => x.type === 'tool_use' && x.id === id)) return rec.message.id || ''; } catch { /* a line cut by the window */ }
      }
    } finally { fs.closeSync(fd); }
  } catch { /* no transcript */ }
  return '';
}
// a round as this version keeps it; an older shape (a list of reviews) is dropped, never read as one
const isRound = (r) => !!r && !Array.isArray(r) && Number.isFinite(r.n) && Array.isArray(r.ids) && Array.isArray(r.msgs) && typeof r.sig === 'string';
const shown = (keys) => [...new Set(keys.map((k) => path.basename(k)))].join(', ');
export const rootCause = (trees, past = false) => `${past ? 'Review past the third round' : 'Third review round'} of ${shown(trees)}: ${past ? 'several' : ROUNDS} rounds already reviewed it, the tree changed after each, and a defect each round finds anew in the same area is the sign of a flaw beneath the patches (toolkit-standard §D 13). `
  + NEW_PIECE + 'Before this review, step back: name the root cause the findings share (a design flaw, not a patch), test a different design if the findings point to one, and put a line "Root cause: <what the findings share, and why the change now addresses it>" in this review\'s prompt. Under it put a line "Class: <the fact the findings are about; each reader or state of it, file:line, and whether it is fixed or why not; for a comparison, every pair of its two sides\' states>", found by grep, whoever made the fixes; or "Class: none — <why the findings share no fact>". Each on one line that starts with its label, no list under it. '
  + (past ? 'This one comes after the Root-cause round, so the approach itself may be what cannot work: grep for what already holds the fact, drop the approach if something does, and put a third line, "Approach: kept — <what was weighed in its place, and why this one can hold>" or "Approach: dropped — <what holds the fact now>", its reason a clause or more. ' : '')
  + `Until it has ${past ? 'all three' : 'both'}, the review is refused and never counted as one.`;
// a held review refused at its own hook: the push has nothing more to say of it
const unheld = (st, id) => { delete st.held[id]; st.rootless = st.rootless.filter((r) => r.id !== id); };
// the refused reviews' trees, those of the repo a push names
const rootNote = (st, repo) => { const r = st.rootless.findLast((x) => x.trees.includes(repo)); return r ? ` A review launched on ${shown([repo])} was not counted: ${r.why || rootCause([repo])}` : ''; };
/* The plan's brief is its own UserPromptSubmit entry (hooks.mjs brief): where prompt is wired and brief not, a start
   says so, since nothing else would. */
export function briefHookGap(files) {
  let prompt = false;
  for (const f of files) {
    let j; try { j = JSON.parse(fs.readFileSync(f, 'utf8')); } catch { continue; }
    const cmds = (j?.hooks?.UserPromptSubmit || []).flatMap((e) => (e.hooks || []).map((h) => h.command || ''));
    if (cmds.some((c) => /hooks\.mjs"?\s+brief\b/.test(c))) return '';
    if (cmds.some((c) => /hooks\.mjs"?\s+prompt\b/.test(c))) prompt = true;
  }
  return prompt ? `The plan's brief has no UserPromptSubmit entry, so an open plan's Aim method lines and Rulings do not go with each prompt: add \`{ "type": "command", "command": "node ${path.join(HERE, 'tools/claude-hooks/hooks.mjs')} brief", "timeout": 10 }\` beside the prompt entry (tools/claude-hooks/README.md).` : '';
}
/* For the start hook: the gate refuses a review only where the edit hook sees Agent calls; elsewhere it can only leave
   the review uncounted. Says so when a settings file runs hooks.mjs edit and none of them matches Agent. */
export function reviewHookGap(files) {
  let found = false;
  for (const f of files) {
    let j; try { j = JSON.parse(fs.readFileSync(f, 'utf8')); } catch { continue; }
    for (const e of j?.hooks?.PreToolUse || []) {
      if (!(e.hooks || []).some((h) => /hooks\.mjs"?\s+edit\b/.test(h.command || ''))) continue;
      found = true;
      let ok; try { ok = !e.matcher || e.matcher === '*' || new RegExp(`^(?:${e.matcher})$`).test('Agent'); } catch { ok = false; }
      if (ok) return '';
    }
  }
  return found ? 'The edit hook\'s PreToolUse matcher leaves out Agent, so a third review round without its "Root cause:" and "Class:" lines, or a later one without its "Approach:" line, is not refused, only left uncounted (gates.mjs rootless). Add Agent|Task|Skill|Workflow to its matcher, as tools/claude-hooks/README.md (Install) shows.' : '';
}

const lineCount = (s) => (s ? String(s).split('\n').length : 0);
/* Lines a rewrite changes: those in one version and not the other. */
export function lineDiff(a, b) {
  const count = new Map();
  for (const l of String(a).split('\n')) count.set(l, (count.get(l) || 0) + 1);
  let added = 0;
  for (const l of String(b).split('\n')) { const n = count.get(l) || 0; if (n) count.set(l, n - 1); else added++; }
  const removed = [...count.values()].reduce((n, x) => n + x, 0);
  return Math.max(added, removed);
}
function changed(c, measured = {}) {
  if (c.id && measured[c.id] !== undefined) return measured[c.id];
  const i = c.input || {};
  // the lines that differ, not the anchor: a typo fixed inside a 20-line old_string is one line
  if (c.name === 'Edit') return lineDiff(i.old_string || '', i.new_string || '');
  if (c.name === 'MultiEdit') return (i.edits || []).reduce((n, e) => n + lineDiff(e.old_string || '', e.new_string || ''), 0);
  if (c.name === 'Write') return lineCount(i.content); // a new file; a rewrite is measured before it lands
  if (c.name === 'NotebookEdit') return lineCount(i.new_source);
  return 0; // a shell write: the file counts, its lines cannot be read from the call
}

/* Which ecosystem repo a file is in, and its path there; null outside.
   On-disk spelling: a shell that entered through ~/projects names ~/Projects
   files in lower case, and a new file (or folder) has no spelling yet: its
   nearest existing ancestor does. */
function disk(f) {
  let head = path.resolve(f), tail = '';
  while (!fs.existsSync(head) && path.dirname(head) !== head) { tail = path.join(path.basename(head), tail); head = path.dirname(head); }
  return path.join(realPath(head), tail);
}
function where(raw, repos) {
  const file = disk(raw);
  const r = repos.map(realPath).find((d) => file === d || file.startsWith(d + path.sep));
  if (!r) return null;
  const m = path.relative(r, file).match(IN_WORKTREE);
  if (!m) return { repo: r, rel: path.relative(r, file), file };
  const repo = path.join(r, '.claude', 'worktrees', m[1]);
  return { repo, rel: path.relative(repo, file), file, worktree: m[1] };
}

// a bare command with its comments blanked, every offset kept
const uncomment = (bare) => bare.replace(/(^|\s)(#[^\n]*)/g, (_, a, b) => a + ' '.repeat(b.length));
/* A shell text with the lines a backslash carries on made one, as the shell makes them: two backslashes are one of the line's
   own, one before a CR joins nothing, one that ends the text is dropped, a comment ends with its line whatever it ends in, and
   single quotes keep what they hold. A # opens a comment only where a word starts: never inside quotes, nor after a joined line
   that left its word open, which only a walk from the start knows. One between backticks ends at the closing one. A here-doc's
   body is left as it stands, and a $( ) inside double quotes is theirs, its own quotes too. `bare`: its comments left out. */
const QUOTED = String.raw`"(?:[^"\\$]|\\[^]|\$(?!\()|\$\((?:[^()"\\]|\\[^]|"(?:[^"\\]|\\[^])*")*\))*"`;
const PART = String.raw`${QUOTED}|\$'(?:[^'\\]|\\[^])*'|'[^']*'|"(?:[^"\\]|\\[^])*"|\\(?:[^]|$)|[\w./=-]+|[^]`, IN_WORD = new RegExp(PART, 'y'), AT_WORD = new RegExp(`#[^\\n]*|${PART}`, 'y'), IN_TICKS = new RegExp(`#[^\\n\`]*|${PART}`, 'y');
const carried = (text) => text.replace(/\\([^]|$)/g, (two, next) => (next === '\n' || !next ? '' : two));
export function joined(whole, { bare = false } = {}) {
  const docs = [], text = whole.replace(HEREDOC, (doc) => { const end = doc.indexOf('\n') + 1; return `${doc.slice(0, end)}\x01${docs.push(doc.slice(end)) - 1}\x01`; });
  let out = '', start = true, ticks = false;
  for (let i = 0; i < text.length;) {
    const next = !start ? IN_WORD : ticks ? IN_TICKS : AT_WORD; next.lastIndex = i;
    const [part] = next.exec(text), comment = start && part[0] === '#';
    i += part.length;
    if (!(comment && bare)) out += /^["\\]/.test(part) ? carried(part) : part;
    if (part === '`') ticks = !ticks;
    if (part !== '\\\n') start = /^[ \t\n;&|()<>`]$/.test(part);
  }
  return docs.length ? out.replace(/\x01(\d+)\x01/g, (_, n) => docs[n]) : out;
}
/* What a shell command writes, read strictly: quoted text and heredoc bodies
   removed first, so code inside them (a `=>`, an awk `$2>400`) is never a
   target. stop-items' written() is looser on purpose; a gate that refuses
   cannot be. A write it cannot see (a script's own open()) is found on disk
   after the call (scriptWrites). */
export const bareShell = (cmd) => joined(String(cmd || '').replace(HEREDOC, '$2'))
  .replace(/(\bcd[ \t]+)(['"])([^'"$`\s;&|()]+)\2/g, '$1$3').replace(/'[^']*'|"[^"]*"/g, "''");
/* Whether a shell call only reads: every command in it (split at ; & | and line ends, a leading `cd` and VAR=value
   assignments aside) one that writes nothing, and no redirect but to /dev/null or a stream. Unknown is a write.
   (Report 42e49d14: a read-only call's window credited the session with another session's writes, three turns
   blocked asking it to commit them.) */
const READS = /^(ls|cat|head|tail|wc|grep|egrep|fgrep|echo|printf|pwd|true|test|stat|du|df|which|date|cut|tr|diff|cmp|basename|dirname|realpath|readlink|column|nl|fold|tac)$/;
const GIT_READS = /^(status|diff|log|show|rev-parse|rev-list|cherry|merge-base|ls-files|ls-tree|cat-file|blame|describe|shortlog|for-each-ref|show-ref|name-rev)$/;
/* A word the shell takes as it is: plain characters, or a quoted literal holding nothing the shell expands. One character
   a step, never a run inside the repeat: a nested `+` backtracked exponentially on a long word with a `$` (27 characters
   took 453 ms, each one more doubling it), and every Bash, Edit and Stop hook waited on it. */
const PLAIN = /^(?:[A-Za-z0-9_./:@%+,=~^-]|'[^'\n]*'|"[^"$`\\!\n]*")+$/;
/* A command's parts and words as the shell reads them: split at ; & | and line ends outside quotes only; each word
   { raw, text } (text: its quotes taken off), and with `brackets` each unquoted ( and ) a part of its own. Null where a
   quote is left open. */
function shellParts(cmd, { brackets = false } = {}) {
  const parts = [[]];
  let word = null, q = null;
  const end = () => { if (word) parts[parts.length - 1].push(word); word = null; };
  for (let i = 0; i < cmd.length; i++) {
    const ch = cmd[i];
    // (a backslash takes the next character as it is; in double quotes only one of these)
    if (ch === '\\' && q !== "'" && (q ? /["\\$`]/ : /[^\n]/).test(cmd[i + 1] || '')) { word ||= { raw: '', text: '' }; word.raw += ch + cmd[i + 1]; word.text += cmd[++i]; continue; }
    if (q) { if (ch === q) q = null; else word.text += ch; word.raw += ch; continue; }
    if (ch === "'" || ch === '"') { word ||= { raw: '', text: '' }; word.raw += ch; q = ch; continue; }
    if (/[;&|\n]/.test(ch)) { end(); parts.push([]); continue; }
    if (brackets && /[()]/.test(ch)) { end(); parts.push([{ raw: ch, text: ch }], []); continue; }
    if (/\s/.test(ch)) { end(); continue; }
    word ||= { raw: '', text: '' }; word.raw += ch; word.text += ch;
  }
  if (q) return null;
  end();
  return parts.filter((p) => p.length);
}
/* What one rm's words empty of it, from `dir`, or null. */
function wiped(args, dir, at) {
  const end = args.indexOf('--'), flags = args.filter((a, i) => a.startsWith('-') && (end < 0 || i < end));
  if (!flags.some((f) => /^-[a-zA-Z]*[rR]|^--recursive$/.test(f))) return null;
  for (const a of args.filter((x) => !flags.includes(x) && x !== '--')) {
    let to = at(dir, a);
    while (to && /^[*?.{},]*[*?][*?.{},]*$/.test(path.basename(to))) to = path.dirname(to);
    if (to && SCRATCH_ROOT.test(to)) return to;
  }
  return null;
}
/* The scratch folder a shell command empties, or null: a recursive rm of a session's scratchpad, of a folder above it
   under Claude Code's own (claude-<uid>), or of a glob that names nothing in it (`*`, `.*`). Every agent of a session
   shares that folder (report 453d727d: one's `rm -rf <it>/*` took every other's files). Words are read as the shell
   splits them, each cd and VAR=value before the rm followed, a subshell's ending with it. Not read: a folder only the shell knows,
   a script's, `bash -c`'s or find's own delete, one behind pushd, a glob that spells its letters. */
const SCRATCH_ROOT = /\/claude-\d+(?:(?:\/[^/]+){0,2}|(?:\/(?!scratchpad\/)[^/]+)+\/scratchpad)$/;
export function scratchWipe(cmd, cwd) {
  for (const { words: [c, ...args], dir, at } of shellCommands(cmd, cwd)) if (/^(?:\S*\/)?rm$/.test(c || '')) { const to = wiped(args, dir, at); if (to) return to; }
  return null;
}
/* The git call that starts at word `g`: its subcommand, the words after it, and the folder its own options move it to. */
export const gitCall = (words, from, at, g = 0) => {
  if (!/^(?:\S*\/)?git$/.test(words[g] || '')) return null;
  let k = g + 1, dir = from;
  for (; /^-/.test(words[k] || ''); k++) if (/^(?:-[Cc]|--(?:git-dir|work-tree|namespace))$/.test(words[k])) { if (/^(?:-C|--git-dir)$/.test(words[k++])) dir = at(dir, words[k] || ''); } else if (words[k].startsWith('--git-dir=')) dir = at(dir, words[k].slice(10));
  return { sub: words[k], args: words.slice(k + 1), dir, at: g, end: k };
};
// …and each one among the words, in one pass: a word an option took starts none
export function* gitCalls(words, from, at) {
  for (let g = 0; g < words.length; g++) { const c = gitCall(words, from, at, g); if (c) { yield c; g = Math.max(g, c.end - 1); } }
}
/* Each command of a shell line but a cd: { words, dir, at }, its words as the shell splits them, what only leads in to it left out; the
   folder it runs in, null where only the shell knows it; `at(dir, to)`, a path from there, null alike; and `heredoc`, the text fed to it, or null. */
export function* shellCommands(cmd, cwd) {
  // (each here-doc's body is held aside, its place in the words marked)
  const docs = [], mark = /\0(\d+)\0/g;
  const text = joined(String(cmd || '').replace(/\0/g, '').replace(HEREDOC, (_, w, rest, body) => ` \0${docs.push(body) - 1}\0 ${rest}`));
  let vars = { ...process.env };
  const full = (w) => expandHome(w.replace(/\$(?:\{(\w+)(?::?\?[^}]*)?\}|(\w+))/g, (m, a, b) => vars[a || b] ?? m));
  const at = (dir, to) => (to.includes('$') || !(dir || path.isAbsolute(to)) ? null : path.resolve(dir || '/', to));
  let dir = cwd; const outer = [];
  // (an apostrophe in a comment leaves a quote open: read again with the comments off)
  for (const q of shellParts(text, { brackets: true }) || shellParts(text.replace(/(^|\s)#[^\n]*/g, '$1'), { brackets: true }) || []) {
    const fed = q.flatMap((w) => [...w.text.matchAll(mark)].map((x) => docs[x[1]])), p = q.map((w) => ({ raw: w.raw.replace(mark, ''), text: w.text.replace(mark, '') })).filter((w) => w.raw);
    if (!p.length) continue;
    if (p[0].raw === '(') { outer.push([dir, { ...vars }]); continue; }
    if (p[0].raw === ')') { if (outer.length) [dir, vars] = outer.pop(); continue; }
    const words = (p[0].raw === '{' ? p.slice(1) : p).map((w) => full(w.text));
    for (const w of words) { const set = w.match(/^(\w+)=(.*)$/s); if (set) vars[set[1]] = set[2]; else if (w !== 'export') break; }
    const first = words.findIndex((w) => !LAND_LEAD.test(w) && !/^(?:sudo|command)$/.test(w)), its = words.slice(Math.max(0, first));
    if (its[0] === 'cd') { const to = its.slice(1).find((a) => !/^-./.test(a)); dir = to === '-' ? null : at(dir, to ?? os.homedir()); }
    else yield { words: its, dir, at, heredoc: fed.at(-1) ?? null };
  }
}
export function readOnlyShell(cmd) {
  // (a strict plain form, not a model of the shell: words, simple quoted literals, pipes, && || ; and a stream sent to
  // /dev/null; anything else, a comment, a heredoc, an expansion, a glob, a subshell, a function, a prefix assignment,
  // another redirect, is read as a write. Words are split and unquoted as the shell does, so a quote never carries a
  // separator or hides an option. Report 42e49d14, three reviews: every regex model of the shell had a gap)
  const raw = String(cmd || '').replace(/\s+\d?>\s*\/dev\/null(?=\s|$)|\s+2>&1(?=\s|$)/g, ' ');
  const parts = shellParts(raw);
  if (!parts) return false;
  for (const p of parts) {
    if (!p.every((w) => PLAIN.test(w.raw))) return false;
    const [c, ...rest] = p.map((w) => w.text);
    if (c === 'cd') continue;
    if (c === 'git') {
      // (only -C before the subcommand: every other global option can name another tree, run a command, or hide the subcommand)
      let k = 0;
      while (rest[k] === '-C') k += 2;
      const sub = rest[k], args = rest.slice(k + 1);
      if (!GIT_READS.test(sub || '') || args.some((w) => /^(-O|--open-files-in-pager|--output|--ext-diff|--config-env|--exec|--upload-pack|--receive-pack)/.test(w))) return false;
      continue;
    }
    if (c === 'sed') { if (!(rest[0] === '-n' && /^\d+(,\d+)?p$/.test(rest[1] || '') && rest.slice(2).every((w) => !w.startsWith('-')))) return false; continue; }
    if (c === 'find') { if (rest.some((w) => w.startsWith('-') && !/^-(name|iname|path|type|maxdepth|mindepth|newer|mtime|size|not|o|a|print)$/.test(w))) return false; continue; }
    if (!READS.test(c)) return false;
  }
  return true;
}
/* The folder a command runs in: what starts at offset `at`, else its first command that is not itself a cd. */
export const shellDir = (bare, cwd, at = null) => {
  const parts = inDirs(bare, cwd);
  if (at !== null) return parts.findLast((p) => p.from <= at).dir;
  return (parts.find((p) => /\w/.test(p.text.replace(/^\s*cd\s+[^\s;&|()]+/, ''))) || parts.at(-1)).dir;
};
/* The files an in-place sed edits, each command read as words: a line (a
   backslash continuation joined) or ; & | ends it; a redirect and its target
   are not operands (the redirect matcher reads those); the script is -e/-f's
   or the first operand, and every operand after it is a file. BSD's `-i ''`
   holds the empty suffix. Several files, flags before -i and --in-place are
   all read: a write missed loosens the gate. */
function sedFiles(bare, held) {
  const files = [];
  // by any path (`/usr/bin/sed`, Homebrew's gsed), in a subshell or backticks; a comment is no operand
  for (const m of bare.replace(/(^|\s)#[^\n]*/g, '$1').matchAll(/(?:^|[;&|(`\s/\\])g?sed\s+([^;&|()`\n]*)/gm)) {
    const words = m[1].replace(/\d?(?:>>?|<)&?\s*[^\s<>]*/g, ' ').trim().split(/\s+/).filter(Boolean);
    let inPlace = false, script = false, dot = null;
    const ops = [];
    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      if (w === '--') { ops.push(...words.slice(i + 1)); break; }
      // a script stuck to its flag (-e's/a/b/, -fscript.sed) is the script, read before -i could take it
      if (/^-[a-zA-Z]*?[ef]./.test(w) && !/^-[a-zA-Z]*?i/.test(w.slice(0, w.search(/[ef]/) + 1))) script = true;
      else if (w === '--in-place' || w.startsWith('--in-place=') || /^-[^-]*i/.test(w)) {
        inPlace = true;
        // BSD: `-i ''` or `-i .bak` (a held quote or a dot word) is the suffix, not the script
        if (/^-[^-]*i$/.test(w) && (/^\0\d+\0$/.test(words[i + 1] || '') ? !held[words[i + 1].slice(1, -1)] : !script && /^\.\w+$/.test(words[i + 1] || '') && (dot = words[i + 1]))) i++;
        if (/^-[^-]*e$|^-[^-]*f$/.test(w)) { script = true; i++; }
      } else if (/^-[^-]*[ef]$|^--(?:expression|file)$/.test(w)) { script = true; i++; }
      else if (/^--(?:expression|file)=/.test(w)) script = true;
      else if (!w.startsWith('-')) ops.push(w);
    }
    // a dot word taken for BSD's suffix with no file left was GNU's file (`sed -i .env -e …`)
    const named = script ? ops : ops.slice(1);
    if (inPlace) files.push(...(named.length || !dot ? named : [dot]));
  }
  return files;
}
export function shellWrites(cmd, cwd) {
  // a quoted word is held as one opaque token, so a target written in quotes
  // (another repo's path, a name with spaces) is still read, and code inside
  // quotes still never is (2026-10-30 review)
  // (a $ in single quotes is a letter, kept as the \$ it is out of them)
  const held = [];
  const bare = joined(String(cmd || '').replace(HEREDOC, '$2'))
    .replace(/'([^']*)'|"([^"]*)"/g, (_, a, b) => `\0${held.push(a?.replace(/\$/g, '\\$') ?? b) - 1}\0`);
  const word = (t) => t.replace(/\0(\d+)\0/g, (_, k) => held[k]).replace(/^\$HOME(?=$|\/)/, '~');
  return inDirs(bare, cwd, word).flatMap((p) => writesIn(p.text, p.dir, held, word));
}
/* The variables a command opens with, each set to a literal in a statement of its own: { name: value }. Only there: further in, a
   pipe, a condition or a bracket before it decides whether it was set. To set one again a command must name it, so one named anywhere
   else but as $L or ${L}, inside quotes too, is left out, as is one the shell sets by itself, and all where the command runs a text. */
const SHELL_SETS = /^(?:_|PWD|OLDPWD|REPLY|OPTARG|OPTIND|RANDOM|SECONDS|LINENO)$/;
function setFirst(text, word) {
  const vars = {}, whole = word(text);
  if (/(?:^|[;&|({\n])[ \t]*\.[ \t]|\b(?:eval|source|IFS)\b/.test(text)) return vars;
  for (const m of text.matchAll(/\s*(?:export[ \t]+)?(\w+)=([^\s;&|()'"]+)[ \t]*(?:;|\n|&&)/gy)) {
    // (a value of plain letters alone: a space, a glob or a brace is split or widened where $L stands bare, a quoted ~ is no home)
    if (/^[\w./@%+,-]+$/.test(word(m[2].replace(/^~\//, ''))) && !SHELL_SETS.test(m[1]) && [...whole.matchAll(new RegExp(`(?<![\\w$]|\\$\\{)${m[1]}\\b`, 'g'))].length === 1) vars[m[1]] = word(m[2]);
  }
  return vars;
}
/* A command cut at each `cd`, each part with the folder it runs in and where it starts. A cd ends with its subshell; one
   in a comment, a pipe, the background or a function's body moves nothing after it. A folder only the shell knows
   (`cd "$D"`) is read as `cwd`, and so is every relative cd after it, until an absolute one: a write is then never
   placed in a folder it may not be in. One the command opens by setting is known (setFirst). Offsets are `bare`'s own: what is
   blanked keeps its length. */
function inDirs(bare, cwd, word = (t) => t) {
  const text = uncomment(bare).replace(/\(\)\s*\{[^}]*/g, (b) => b.replace(/\bcd(?=\s)/g, '::'));
  const parts = [], outer = [];
  let dir = cwd, last = cwd, lost = false, from = 0;
  const cut = (at) => { parts.push({ text: text.slice(from, at), dir, from }); from = at; };
  for (const m of text.matchAll(/[()]|(?<=^|[;&(\n{]|\|\||\b(?:then|do|else))[ \t]*cd[ \t]+([^\s;&|()]+)(?![^\n;&|()]*(?:\|(?!\|)|&(?!&)))/g)) {
    if (m[0] === '(') outer.push([dir, last, lost]);
    else if (m[0] === ')') { if (outer.length) { cut(m.index); [dir, last, lost] = outer.pop(); } }
    else {
      cut(m.index);
      const named = word(m[1]), vars = named.includes('$') ? setFirst(text, word) : {};
      const to = expandHome(named.replace(/(?<!\\)\$(?:\{(\w+)\}|(\w+)(?![[:\w]))/g, (all, a, b) => vars[a || b] ?? all));
      if (to === '-') [dir, last] = [last, dir];
      else if (/[$`']|^-/.test(to)) { last = dir = cwd; lost = true; }
      else if (path.isAbsolute(to) || !lost) { [last, dir] = [dir, path.resolve(dir, to)]; lost = false; }
    }
  }
  cut(text.length);
  return parts;
}
function writesIn(bare, base, held, word) {
  const out = [...bare.matchAll(/(?:^|[\s;&|(])\d?>>?\s*([^\s;&|()<>]+)/g)].map((m) => m[1]);
  for (const m of bare.matchAll(/\btee\s+(?:-a\s+)?([^\s;&|]+)/g)) out.push(m[1]);
  out.push(...sedFiles(bare, held));
  const files = out.map(word);
  // cp and mv, where a command starts (a line, after ; & | ( or git, or a word that runs the next:
  // sudo, xargs, then, do, else, time, env X=1, command, nohup, exec), write their target (the last
  // operand, or -t's), or each source by name inside it when it is a folder; mv also takes away each
  // source, except a rename in place (its source's folder is its target's), counted once.
  // Operands end at a newline, a comment or a redirect (its fd digit too)
  for (const m of bare.replace(/(^|\s)#[^\n]*/g, '$1').matchAll(/(?:^|[;&|(]|\b(?:sudo|xargs|then|do|else|time|command|nohup|exec|env))(?:\s+-\S+)*(?:\s+\w+=\S*)*\s*(?:git\s+)?\b(cp|mv)\s+([^;&|()<>\n#]+)/gm)) {
    const args = m[2].replace(/\s\d$/, '').trim().split(/\s+/);
    const t = args.findIndex((a) => a === '-t' || a.startsWith('--target-directory'));
    const target = t < 0 ? null : args[t].includes('=') ? args.splice(t, 1)[0].split('=')[1] : args.splice(t, 2)[1];
    const ops = args.filter((a) => !a.startsWith('-')).map(word);
    if (target) ops.push(word(target) + '/');
    if (ops.length < 2 && !target) continue;
    const to = ops.pop(), dir = path.resolve(base, expandHome(to));
    let isDir = to.endsWith('/');
    try { isDir ||= fs.statSync(dir).isDirectory(); } catch { /* a new name */ }
    // a source that is not a name ($f in a loop, xargs's {}), or none: the folder itself
    files.push(...(isDir && ops.length ? ops.map((s) => (/[$]|\{\}/.test(s) ? to : path.join(to, path.basename(s)))) : [to]));
    if (m[1] === 'mv') files.push(...ops.filter((o) => isDir || path.dirname(path.resolve(base, expandHome(o))) !== path.dirname(dir)));
  }
  return files.filter((f) => f && !/^(\/dev\/|&)|\$/.test(f) && /[\w.-]/.test(f)).map((f) => path.resolve(base, expandHome(f)));
}
// git (by any path), its own options (-C dir, -c k=v, --git-dir x, --no-pager, -p), then push; a dry run sends nothing
const PUSH = /(?:^|[;&|(]\s*|\s)(?:\S*\/)?git((?:\s+(?:-[Cc]\s+\S+|--(?:git-dir|work-tree|namespace)\s+\S+|--[\w-]+(?:=\S+)?|-[pP]))*)\s+push\b([^;&|(\n]*)/;
/* Every push in the command that sends: a dry run beside it, or a -n in a comment or on the next line, is not its own,
   and one a comment, an echo, a search or a sed's own text only mentions is none (reports ff47615e, 79477482). A command with a backslash, a ${ }, a
   $(( )) or a quote in a comment, whose comments may be misread, is read whole: a mention held is better than a push missed. */
export const MENTIONS = /^\s*(?:\S*\/)?(?:echo|printf|e?grep|fgrep|rg|sed|bin\/report)\s/;
// …and nothing is only mentioned where the command runs a shell, an eval, a source, a ./script or what a $( )
// prints, anywhere: the text may be what it reads; nor where a sed runs its own (GNU's e command, and the e flag of its s)
export const RUNS_TEXT = /(?:^|[\s/|;&({'"])(?:(?:ba|z|da|k|fi)?sh|\$\{?SHELL|eval|source)(?![\w.-])|(?:^|[;&|({\n])[ \t]*(?:\.\s|\.\/|\$\()|\bsed(?=\s)[^]*?(?:[\s'";{}\d$\/!,]e(?=[\s'"]|$)|[\/|#,@!%:+~][gpIiMm\d]*e[gpIiMm\d]*(?=[\s'";}]|$))/;
export const mentioned = (before) => MENTIONS.test(before.split(/[;&|()`\n]/).at(-1));
const sends = (cmd, bare) => {
  const whole = RUNS_TEXT.test(cmd) || /\\|\$\{|\$\(\(|(?:^|\s)#[^\n]*['"`]/.test(cmd), text = whole ? bare : uncomment(bare);
  return [...text.matchAll(new RegExp(PUSH, 'g'))].filter((m) => !/\s(?:--dry-run|-n)(?![\w-])/.test(m[2].replace(/\s#.*$/, ''))
    && (whole || !mentioned(text.slice(0, m.index + m[0].indexOf('git')))));
};
// bin/land is the push of a worktree's branch (tools/shared/land.mjs): the same review holds it
const LAND = /(?:^|[\n;&|(]\s*)(?:[^\s;&|()]*\/)?bin\/land(?![\w.-])(?:[ \t]+(?!\d*[<>])([^\s;&|()<>-][^\s;&|()<>]*))?/; // (a redirect is no branch: `bin/land 2>&1` was read as the tree "2>")
// bin/train ready marks a front for the train, and bin/train run lands the batch (tools/shared/train.mjs): the same review holds both
const TRAIN = /(?:^|[\n;&|(]\s*)(?:[^\s;&|()]*\/)?bin\/train[ \t]+(?:ready|run)(?![\w.-])/;
/* A bin/land in one command segment that sends: not one that only withdraws (`--withdraw` anywhere) or lists the
   queue (`--queue` first), as land.mjs dispatches. Read word by word: redirects dropped before the split (so
   `2>&1 --withdraw` stays one segment), comments dropped, quotes and backslashes taken off a word, and the words a
   command runs through (`{`, `!`, if/then/do, exec, env, xargs, timeout, nice, a shell or node, VAR=value, a flag, a
   number) skipped; land.mjs run directly is bin/land. bareShell does not read an escaped
   quote, so a command with a backslash never earns the exemption (report 0ff417e7: a withdraw was refused as a push;
   the --queue test read the whole string, so `bin/land --queue; bin/land` passed; an independent review found
   `bin/land''`, `2>\'; echo \' --withdraw` and `{ bin/land; }` too). Not read: a quoted name (`'bin/land'`) and a `<<` bareShell takes for a here-doc;
   the gate holds an agent's slip, not a command written to get past it. */
const LAND_LEAD = /^(?:\{|!|if|then|do|else|exec|env|xargs|time|timeout|nice|nohup|sh|bash|zsh|node|\w+=\S*|-\S*|\d+[smhd]?)$/;
const NODE_NO_SCRIPT = /^(?:-c|--check|-e|--eval|-p|--print|-v|--version|-h|--help)(?:=.*)?$/;
const landSends = (seg, escaped) => {
  const w = seg.replace(/(?:^|\s)#.*$/, '').replace(/['"\\]/g, '').trim().split(/\s+/);
  const isLand = (x) => /^(?:\S*\/)?(?:bin\/land|tools\/shared\/land\.mjs)$/.test(x || '');
  let i = 0, node = false;
  while (i < w.length && LAND_LEAD.test(w[i])) {
    // node that checks, evaluates or prints runs no script: `node --check tools/shared/land.mjs` only parses it (report 587d6582)
    if (node && NODE_NO_SCRIPT.test(w[i])) return false;
    node ||= w[i] === 'node';
    i += /^-\w$/.test(w[i]) && !isLand(w[i + 1]) ? 2 : 1; // a short flag takes a value (`env -u X`)
  }
  if (!isLand(w[i])) return false;
  const a = w.slice(i + 1);
  return escaped || (!a.includes('--withdraw') && a[0] !== '--queue');
};
const landsIn = (cmd, b) => b.replace(/\d*(?:&>|[<>]+&?)[ \t]*[^\s;&|()`]*/g, ' ').split(/[\n;&|()`]/).some((seg) => landSends(seg, /\\/.test(cmd)));
/* The folders the shell reader finds for a push, and with `lands` for a land: a quoted -C, a cd through a variable the
   command sets, a land behind another word. They are judged beside the pattern's own, never in their place. */
const shellPushes = (cmd, cwd, repos, lands) => [...shellCommands(cmd, cwd)].flatMap(({ words, dir, at }) => {
  if (MENTIONS.test(`${words[0]} `)) return [];
  const l = lands ? words.findIndex((w) => /bin\/land$|land\.mjs$/.test(w)) : -1, to = words[l + 1];
  if (l >= 0) return [dir && landDir([words[l], /^[^-<>\d]/.test(to || '') ? to : undefined], dir, repos)];
  return [...gitCalls(words, dir, at)].filter((c) => c.sub === 'push' && !c.args.some((a) => /^(?:--dry-run|-n)$/.test(a))).map((c) => c.dir);
});
// (the patterns read git's name bare; a quoted or escaped one, `\git push`, is the shell reader's to find)
export const isPush = (cmd) => { const b = bareShell(cmd); return landsIn(cmd, b) || TRAIN.test(b) || sends(cmd, b).length > 0 || shellPushes(joined(String(cmd || ''), { bare: true }), '/').length > 0; };
/* The folder of each push in the command, a git push first, then a land, then a train, then those the shell reader
   finds: its -C folder, else where it runs. */
const pushDirs = (cmd, cwd, repos = []) => {
  const bare = bareShell(cmd), all = (re) => [...bare.matchAll(new RegExp(re, 'g'))], of = (m) => { const c = (m?.[1] || '').match(/-C\s+(\S+)/); return path.resolve(shellDir(bare, cwd, m?.index ?? null), expandHome(c ? c[1] : '.')); };
  const dirs = [...sends(cmd, bare).map(of), ...(landsIn(cmd, bare) ? all(LAND).map((l) => landDir(l, shellDir(bare, cwd, l.index), repos)) : []), ...all(TRAIN).map((t) => shellDir(bare, cwd, t.index)), ...shellPushes(cmd, cwd, repos, landsIn(cmd, bare)).filter(Boolean)];
  return dirs.length ? dirs : [of()];
};
const pushDir = (...a) => pushDirs(...a)[0];
// the repos a command's pushes send, each once; undefined where one is no known repo's
const pushRepos = (cmd, cwd, repos) => [...new Set(pushDirs(cmd, cwd, repos).map((d) => where(d, repos)?.repo))];
// the tree a bin/land run in `d` lands: `d` itself, or the one its argument names
const landDir = (l, d, repos) => {
    if (!l[1]) return d;
    const asPath = path.resolve(d, expandHome(l[1]));
    if (fs.existsSync(asPath) || /^[/~.]/.test(l[1])) return asPath;
    // a branch name: the worktree git has it checked out in, else its work name's folder under the main checkout
    const wl = spawnSync('git', ['-C', d, 'worktree', 'list', '--porcelain'], { encoding: 'utf8' });
    let at = null; for (const x of (wl.status === 0 ? wl.stdout : '').split('\n')) { if (x.startsWith('worktree ')) at = x.slice(9); else if (x === `branch refs/heads/${l[1]}`) return at; }
    const home = repos.filter((r) => d === r || d.startsWith(r + path.sep)).sort((a, b) => b.length - a.length)[0] || d.replace(/\/\.claude\/worktrees\/.*$/, '');
    return path.join(home, '.claude', 'worktrees', l[1].replace(/^worktree-/, ''));
};

/* The one tree a command ships, or null where it may ship another's work: a closed form, one bare bin/land or one git
   push of the tree's own branch, from the folder it runs in or a plain absolute path; no config that sends more than
   that branch; and none of the files it changes since origin/main among those another tree's review answers for (kept
   with the answers: a commit can be amended, squashed, picked or copied, a folder can go; the file it changed stays).
   Answered or not, a tree whose files go along is settled by that push. What is not known is null. */
const PLACE = String.raw`(?:\/(?!\.\.)[\w.-]+)+\/?`;
const ALONE = new RegExp(String.raw`^\s*(?:cd[ \t]+${PLACE}[ \t]*&&[ \t]*)?(?:bin\/land|git(?:[ \t]+-C[ \t]+${PLACE})?[ \t]+push(?:[ \t]+-q)?(?:[ \t]+origin(?:[ \t]+HEAD(?::main)?)?)?)[ \t]*(?:2>&1[ \t]*)?(?:\|[ \t]*tail[ \t]+-(?:n[ \t]*)?\d+)?\s*$`);
const LOOSE = [['diff', '--name-only', '--no-renames', 'HEAD'], ['ls-files', '--others', '--exclude-standard']]; // what no commit has
// what a tree holds beyond origin/main: committed, changed and new files; null when git cannot say, and its debt's files stay unknown
const holds = (tree, asks = [['diff', '--name-only', '--no-renames', 'origin/main...HEAD'], ...LOOSE]) => {
  const all = [];
  for (const a of asks) {
    const r = fs.existsSync(path.join(tree, '.git')) && spawnSync('git', ['-C', tree, '--no-optional-locks', '-c', 'core.quotePath=off', ...a], { encoding: 'utf8', maxBuffer: 1 << 26 });
    if (!r || r.status !== 0) return null;
    all.push(...r.stdout.split('\n').filter(Boolean));
  }
  return all;
};
const shipsAlone = (cmd, cwd, repos, st) => {
  if (!ALONE.test(cmd)) return null;
  const d = pushDir(cmd, cwd, repos), repo = fs.existsSync(d) ? where(d, repos)?.repo : null;
  if (!repo) return null;
  const git = (at, ...a) => { const r = spawnSync('git', ['-C', at, ...a], { encoding: 'utf8', maxBuffer: 1 << 26 }); return r.status === 0 || (r.status === 1 && a[0] === 'config') ? r.stdout.trim() : null; }; // (config ends 1 when nothing matches; one killed has no status and is no answer)
  const sends = git(repo, 'config', '--get-regexp', String.raw`^(push\.default|remote\..*\.(push|mirror))$`);
  if (sends === null || sends.split('\n').some((l) => l && !/^push\.default (simple|current|upstream)$/.test(l))) return null;
  const others = Object.entries(st.answers || {}).filter(([t]) => t !== repo);
  if (!others.length) return repo;
  const ships = git(repo, '-c', 'core.quotePath=off', 'diff', '--name-only', '--no-renames', 'origin/main...HEAD');
  if (ships === null || others.some(([, a]) => !a.files?.length || ships.split('\n').some((f) => a.files.includes(f)))) return null;
  return repo;
};

/* A removed worktree whose work is on origin/main: no answer about it can be given any more, so its review's questions
   are let go. Its work is the last commit of its own seen in it (ownCommit), and its branch too (bin/worktree's name for
   it) while that is there. A branch proves nothing by itself, gone or standing where it began: where no commit was kept,
   only what was pushed to the door under its name after the last review does (report cb744bf7). */
const landedAway = (tree, st) => {
  const [, main, name] = tree.match(/^(.*)\/\.claude\/worktrees\/([^/]+)$/) || [];
  if (!main || fs.existsSync(tree)) return false;
  const git = (...a) => spawnSync('git', ['-C', main, ...a], { encoding: 'utf8' }), branch = `refs/heads/worktree-${name}`, door = `refs/remotes/origin/door/${name}`;
  const there = git('show-ref', '--verify', '--quiet', branch).status; // (1 is a branch that is gone; anything else but 0 is git failing, and no answer)
  if (there !== 0 && there !== 1) return false;
  const { own, on, open } = st.answers?.[tree] || st.stood?.[tree] || {}, work = there === 0 ? [branch] : [];
  if (open) return false;
  if (own && on === own) return !work.length || merged(main, branch, 'origin/main');
  if (own) work.push(own); else {
    const [, at] = (git('reflog', 'show', '-1', '--date=unix', '--format=%gd %gs', door).stdout || '').match(/@\{(\d+)\} update by push$/m) || [];
    const last = [st.reviewed?.[''] || '', st.reviewed?.[tree] || ''].sort().pop(); // (one that named no tree is every tree's)
    if (!at || !last || at * 1000 <= Date.parse(last)) return false;
    work.push(door);
  }
  return work.every((w) => merged(main, w, 'origin/main'));
};
/* The commit an owing tree stands at, where it is one main lacks: kept before each shell call and ExitWorktree, so before what
   removes the tree and its branch. One main has is where the work began, or where it landed, and says nothing of it. */
const ownCommit = (tree) => (fs.existsSync(path.join(tree, '.git')) && spawnSync('git', ['-C', tree, 'rev-list', '-1', 'origin/main..HEAD'], { encoding: 'utf8' }).stdout?.trim()) || null;

/* The uncommitted files among these: { file: true }. A repo git cannot read
   holds nothing uncommitted. */
function dirty(files) {
  const out = {};
  const byRepo = new Map();
  for (const f of files) {
    // the repo is the nearest folder holding .git: one git call per repo, not per folder
    let top = path.dirname(f);
    while (!fs.existsSync(path.join(top, '.git')) && path.dirname(top) !== top) top = path.dirname(top);
    if (fs.existsSync(path.join(top, '.git'))) byRepo.set(top, (byRepo.get(top) || []).concat(path.relative(top, f)));
  }
  for (const [repo, list] of byRepo) {
    const g = spawnSync('git', ['-C', repo, '-c', 'core.quotePath=off', 'status', '--porcelain', '-z', '--', ...list.map((r) => `:(literal)${r}`)], { encoding: 'utf8', maxBuffer: 1 << 26 });
    if (g.status !== 0) continue;
    const entries = g.stdout.split('\0');
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      if (e.length < 4) continue;
      if (e[0] === 'R' || e[0] === 'C') i++;
      out[path.join(realPath(repo), e.slice(3))] = true;
    }
  }
  return out;
}

/* Lines each tracked file in a repo differs from its last commit by, from
   one git call (renames off, so a moved file is its two halves). */
function diffs(repo) {
  const lines = {};
  const g = spawnSync('git', ['-C', repo, '-c', 'core.quotePath=off', 'diff', '--numstat', '--no-renames', '-z', 'HEAD'], { encoding: 'utf8', maxBuffer: 1 << 26 });
  for (const e of (g.stdout || '').split('\0')) { const m = e.match(/^(\d+|-)\t(\d+|-)\t(.+)$/); if (m) lines[path.join(repo, m[3])] = Math.max(+m[1] || 0, +m[2] || 0); }
  return { repo, lines };
}

/* What a shell call's own code wrote (a python or node script's open(), a
   generator, a formatter): the repo's uncommitted files whose time on disk
   falls inside the call, each by what its diff grew beyond the snapshot the
   edit hook took before the call ran. A review launched after the call
   covers it, a subagent's call too (its file is read after the session's). Another session writing the same repo
   in the same seconds is counted too, the error toward a review, unless the call only reads (readOnlyShell). */
function scriptWrites(st, win, repos) {
  const before = win.pre;
  const repo = before?.repo || where(win.dir, repos)?.repo;
  if (!repo) return;
  const g = spawnSync('git', ['-C', repo, 'status', '--porcelain', '-uall', '-z'], { encoding: 'utf8', maxBuffer: 1 << 26 });
  if (g.status !== 0) return;
  const entries = g.stdout.split('\0');
  let now;
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    if (e.length < 4) continue;
    if (e[0] === 'R' || e[0] === 'C') i++; // a rename's old name follows
    const rel = e.slice(3), file = path.join(repo, rel);
    let t;
    try { t = fs.statSync(file).mtimeMs; } catch { try { t = fs.statSync(path.dirname(file)).mtimeMs; } catch { continue; } } // deleted: its folder changed
    // from the snapshot taken as the call began (a Write in the same message lands before it), else the call's record
    if (t < (before ? before.at : win.start - 1000) || t > win.end) continue;
    // kept across closes, bookkeeping included: the Stop hook's own-uncommitted check reads it (scriptWritten)
    // (a subagent's script in a worktree it writes is the agent's: never the session's to commit, gated at its landing)
    const agents = win.sub && agentsDir(st, file, repos);
    if (agents && !(st.agentTrees ||= []).includes(repo)) st.agentTrees.push(repo);
    if (!agents) (st.wrote ||= {})[file] = Math.max(st.wrote[file] || 0, t);
    if (path.basename(rel) === 'README.md' && !st.docs.includes(file)) st.docs.push(file);
    if (BOOKKEEPING.test(rel)) continue;
    now ||= diffs(repo).lines;
    let lines = now[file];
    if (lines === undefined) try { lines = lineCount(fs.readFileSync(file, 'utf8')); } catch { lines = 0; } // untracked: all of it
    // an untracked file that was there before has no count to start from: all of it, toward a review
    const n = Math.max(0, lines - (before?.lines[file] || 0));
    if (n) firstAt(st, repo, new Date(t).toISOString());
    for (const a of [st.total, st.since]) {
      a.files[file] = (a.files[file] || 0) + n;
      if (WIDE.test(rel) && !a.wide.includes(file)) a.wide.push(file);
    }
  }
}

/* The carry file: { session: { at, files: { file: lines }, wide } }, each
   session's own unreviewed, uncommitted lines. Written whole and renamed, so a
   reader never sees half of it; two sessions stopping in the same instant can
   still lose one's update, which its next stop writes again. */
function readCarry() {
  try {
    const all = JSON.parse(fs.readFileSync(carryPath(), 'utf8'));
    for (const [id, c] of Object.entries(all)) {
      const ok = c && c.files && typeof c.files === 'object' && !Array.isArray(c.files) && Object.values(c.files).every(Number.isFinite) && Array.isArray(c.wide) && Date.now() - c.at < WEEK;
      if (!ok) delete all[id];
    }
    return all && typeof all === 'object' && !Array.isArray(all) ? all : {};
  } catch { return {}; }
}
function writeCarry(all) {
  const tmp = `${carryPath()}.${process.pid}`;
  try { fs.writeFileSync(tmp, JSON.stringify(all)); fs.renameSync(tmp, carryPath()); } catch { /* read-only tmp */ }
}

/* What other sessions left unreviewed and still uncommitted in the repo this
   session works in (a hook runs in the session's folder), read afresh at each
   gate so work another session has since reviewed or committed drops out.
   It is measured with this session's own work, never pushed by it. */
function inherit(st, session, repos, cwd) {
  st.inherited = empty();
  const here = where(cwd, repos);
  if (!here) return;
  const theirs = Object.entries(readCarry()).filter(([id]) => id !== session)
    .flatMap(([, c]) => Object.keys(c.files).filter((f) => where(f, repos)?.repo === here.repo).map((f) => [f, c]));
  if (!theirs.length) return;
  const open = dirty([...new Set(theirs.map(([f]) => f))]);
  for (const [f, c] of theirs) {
    if (!open[f]) continue;
    st.inherited.files[f] = (st.inherited.files[f] || 0) + c.files[f];
    if (c.wide.includes(f) && !st.inherited.wide.includes(f)) st.inherited.wide.push(f);
  }
}
/* Whose unreviewed work, inherited, counts in this session's size: each session by name and its files, so it can be
   messaged rather than its work reviewed or committed here. */
function theirs(st, session) {
  const inherited = Object.keys(st.inherited?.files || {});
  if (!inherited.length) return '';
  const by = [];
  for (const [id, c] of Object.entries(readCarry())) {
    if (id === session) continue;
    const fs_ = Object.keys(c.files).filter((f) => inherited.includes(f));
    if (fs_.length) by.push(`${sessionName(id)}: ${fs_.map((f) => path.basename(f)).join(', ')}`);
  }
  return by.length ? ` Part of this is another session's uncommitted work, counted here; message it (SendMessage to its name) to review or commit its own — ${by.join('; ')}.` : '';
}
const sift = (a, keep) => ({ files: Object.fromEntries(Object.entries(a.files).filter(([f]) => keep(f))), wide: a.wide.filter(keep) });
/* `since` is what this piece changed since its last review: it sizes the piece, and empties at a review or a close. What
   leaves it with no review about its tree waits in `unread`, until a review about its tree or its push: only the push
   gate counts it. Whatever takes lines from `since` (a push, a file put back, a failed call) takes them there too. */
const unread = (st, lines) => { st.unread = plus(st.unread, lines); };
// a repo's first edit, whichever file is read first: of this piece (firstEdit), and of every line still waiting (from, which a close leaves)
const firstAt = (st, repo, at) => { for (const a of [st.firstEdit, st.from]) if (!(a[repo] <= at)) a[repo] = at; };
// …which goes with the repo's last waiting line, before the next edit is read; a worktree's are its own, not the checkout's whose folder holds it, and one that no repo places (the registry unreadable) lets none go
const prune = (st, repos) => { const has = new Set(Object.keys({ ...st.since.files, ...st.unread.files }).map((f) => where(f, repos)?.repo)); if (!has.has(undefined)) for (const r of Object.keys(st.from)) if (!has.has(r)) delete st.from[r]; };
// a state whose writes are counted in `unread` alone: a subagent's, read after a review they came before that was not about their tree
const aside = (st) => ({ ...st, total: empty(), since: st.unread, firstEdit: {}, docs: [], wrote: {}, agentTrees: [...(st.agentTrees || [])] });
const plus = (a, b) => {
  const files = { ...a.files };
  for (const [f, n] of Object.entries(b.files)) files[f] = (files[f] || 0) + n;
  return { files, wide: [...new Set([...a.wide, ...b.wide])] };
};

/* At each stop: this session's own unreviewed lines are kept, and what its
   reviews covered (its own and what it inherited) leaves every entry. */
function carry(session, st) {
  const all = readCarry();
  const before = JSON.stringify(all);
  for (const c of Object.values(all)) for (const f of st.cleared) delete c.files[f];
  st.cleared = [];
  // committed work leaves every entry
  const open = dirty([...new Set([...Object.keys(st.since.files), ...Object.values(all).flatMap((c) => Object.keys(c.files))])]);
  for (const c of Object.values(all)) for (const f of Object.keys(c.files)) if (!open[f]) delete c.files[f];
  const files = Object.fromEntries(Object.entries(st.since.files).filter(([f, n]) => open[f] && n > 0));
  if (Object.keys(files).length) all[session] = { at: Date.now(), files, wide: st.since.wide.filter((f) => files[f] !== undefined) };
  else delete all[session];
  for (const [id, c] of Object.entries(all)) if (!Object.keys(c.files).length) delete all[id];
  if (JSON.stringify(all) !== before) writeCarry(all);
}

const writes = (c, cwd) => (c.name === 'Bash' ? shellWrites(c.input?.command, cwd) : written(c, cwd));

/* Count a call's writes; returns [file, lines] for each, so a failed call can be taken back. */
// read once per file in a hook's run: a replay reaches the same files again and again. A folder that is not its own
// git checkout (a worktree whose .git is gone) is never asked, since git would answer for the repo above it.
const ignoredSeen = new Map();
const ignored = (w) => {
  const k = w.repo + '\0' + w.rel;
  if (!ignoredSeen.has(k)) ignoredSeen.set(k, fs.existsSync(path.join(w.repo, '.git')) && spawnSync('git', ['-C', w.repo, 'check-ignore', '-q', '--', w.rel]).status === 0);
  return ignoredSeen.get(k);
};
function add(st, c, cwd, repos, sub = false) {
  const got = [];
  for (const f of writes(c, cwd)) {
    const w = where(f, repos);
    // a background agent's edits in its own worktree are counted when its branch is merged, not as it writes them;
    // the session's own edits in a worktree count like any other
    if (w && sub && subagentTree(w)) continue;
    if (w && sub && w.worktree && !(st.agentTrees ||= []).includes(w.repo)) st.agentTrees.push(w.repo);
    if (w && !sub && w.worktree && !(st.ownTrees ||= []).includes(w.repo)) st.ownTrees.push(w.repo);
    if (w && path.basename(w.rel) === 'README.md' && !st.docs.includes(w.file)) st.docs.push(w.file);
    // a file its repo ignores (a checkout's settings.local.json, a build's output) is no one's work, as the sweep
    // holds: counting it took the file's whole length (271 lines) and made a one-line change full-size. A tracked file
    // under .claude (a repo's hook script, its shared settings) is work like any other.
    if (!w || BOOKKEEPING.test(w.rel) || /^\.git(\/|$)/.test(w.rel) || ignored(w)) continue;
    const n = changed(c, st.measured);
    got.push([w.file, n]);
    for (const a of [st.total, st.since]) {
      a.files[w.file] = (a.files[w.file] || 0) + n;
      if (WIDE.test(w.rel) && !a.wide.includes(w.file)) a.wide.push(w.file);
    }
  }
  return got;
}

/* The READMEs that describe the work's files and were not touched with them:
   the nearest README.md above each file, inside its repo. A README the work
   left alone may still be right; the agent says so or fixes it (§D 22). */
export function staleDocs(st, repos) {
  // a worktree is a root of its own, found before the repo that holds it
  const roots = [...new Set([...Object.keys(st.total.files).map((f) => where(f, repos)?.repo).filter(Boolean), ...repos].map(realPath))].sort((a, b) => b.length - a.length);
  const out = new Set();
  for (const f of Object.keys(st.total.files)) {
    const root = roots.find((d) => f.startsWith(d + path.sep));
    for (let dir = path.dirname(f); root && dir.startsWith(root); dir = path.dirname(dir)) {
      const readme = path.join(dir, 'README.md');
      if (!fs.existsSync(readme)) { if (dir === root) break; continue; }
      if (!st.docs.includes(readme)) out.add(readme);
      break;
    }
  }
  // a guide it could not read is not worth blocking the turn over: the README list above still stands
  for (const root of roots) try { for (const f of citing(st, root)) out.add(f); } catch { /* skip */ }
  return [...out];
}

/* The guides and READMEs that cite a rule the work changed: a standard's text
   moved under them, and a gloss of it is checked by nobody else (§D 22). The
   rules changed are those whose lines differ from the commit before the work's
   first edit, committed or not. */
const GUIDES = /(^|\/)(README|CONTRIBUTING|CLAUDE)\.md$|^docs\/.*\.md$/;
export function citing(st, root) {
  const git = (...a) => { const r = spawnSync('git', ['-C', root, ...a], { encoding: 'utf8', maxBuffer: 64 << 20 }); return r.status === 0 ? r.stdout : ''; };
  const at = st.firstEdit?.[root] || Object.entries(st.firstEdit || {}).find(([r]) => realPath(r) === root)?.[1];
  const base = at && git('rev-list', '-1', `--before=${at}`, 'HEAD').trim();
  if (!base) return [];
  const changed = {};
  for (const f of Object.keys(st.total.files)) {
    const m = f.startsWith(root + path.sep) && f.slice(root.length + 1).match(/^standards\/([a-z]+-standard)\.md$/);
    if (!m || !fs.existsSync(f)) continue;
    const rules = rulesOf(m[1], fs.readFileSync(f, 'utf8'));
    if (!rules) continue;
    const text = fs.readFileSync(f, 'utf8');
    const lineOf = (i) => text.slice(0, i).split('\n').length;
    // the label a reader would search for: a part and handle in a parted standard, a bare number in a numbered one
    const spans = rules.map((r) => [r.handle, lineOf(r.index), lineOf(r.index + r.block.length - 1), (r.part.match(/^Part ([A-Z])\b/) || [])[1]]);
    for (const h of git('diff', '--no-ext-diff', '--no-color', '-U0', base, '--', m[0]).matchAll(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/gm)) {
      const from = +h[1], to = from + Math.max(1, h[2] === undefined ? 1 : +h[2]) - 1;
      for (const [handle, a, b, part] of spans) if (from <= b && to >= a) (changed[m[1]] ||= new Map()).set(handle, part ? `§${part} ${handle}` : `rule ${handle}`);
    }
  }
  if (!Object.keys(changed).length) return [];
  const out = [];
  for (const rel of git('ls-files', '-z').split('\0').filter((x) => GUIDES.test(x))) {
    const file = path.join(root, rel);
    if (st.docs.includes(file) || st.total.files[file] !== undefined || !fs.existsSync(file)) continue;
    const hits = citations(fs.readFileSync(file, 'utf8')).filter((c) => changed[c.std]?.has(c.handle));
    if (hits.length) out.push(`${file} (cites ${[...new Set(hits.map((c) => `${c.std} ${changed[c.std].get(c.handle)}`))].join(', ')})`);
  }
  return out;
}

function uncount(st, id) {
  // what is left to take back, null when nothing is
  const take = (a, f, n) => {
    const had = a.files[f];
    if (had === undefined) return n;
    a.files[f] -= n;
    if (a.files[f] <= 0) { delete a.files[f]; a.wide = a.wide.filter((x) => x !== f); }
    return had < n ? n - had : null;
  };
  for (const [f, n, late] of st.counted[id]) {
    if (!late) take(st.total, f, n);
    const left = late ? n : take(st.since, f, n);
    if (left !== null) take(st.unread, f, left);
  }
  delete st.counted[id];
}

// a test's own lines carry no risk of their own: what they test is counted where it changed (the review is sized by
// risk, 2026-12-03: three review rounds on one branch, each for a fix that was mostly its test). Only a test by its
// name: a tests/ folder also holds scripts the checks run (standards/tests/check.sh), which are shipped code
export { TEST_FILE };
export function size(a) {
  const risky = Object.entries(a.files).filter(([f]) => !TEST_FILE.test(f));
  const files = risky.length;
  const lines = risky.reduce((n, [, x]) => n + x, 0);
  const wide = a.wide.some((f) => !TEST_FILE.test(f) && (a.files[f] || 0) > WIDE_LINES);
  const why = [files > FILES && `${files} files`, lines > LINES && `${lines} lines`, wide && 'a standard or shared tool'].filter(Boolean);
  return { files, lines, full: why.length > 0, why };
}

/* A person's message, as opposed to the harness's: a background task's
   notification, a reminder or a Stop block's feedback arrives as a user record
   too, and only the harness's notification closes a review it names. */
const SYSTEM = /^\s*(<(task-notification|system-reminder|agent-message)|Another Claude session|Stop hook feedback|\[Request interrupted)/;
function personSpoke(rec) {
  if (rec.type !== 'user' || rec.isMeta || rec.isCompactSummary) return false;
  // the harness marks a person's prompt; the rest (a Stop block's feedback, a skill's body, an image) are its own
  if (rec.origin !== undefined) return rec.origin?.kind === 'human';
  const c = rec.message?.content;
  const text = typeof c === 'string' ? c : Array.isArray(c) ? c.filter((x) => x.type === 'text').map((x) => x.text).join('\n') : '';
  return !!text && !SYSTEM.test(text);
}

/* A reviewer's words (its result, its notification, its answer when asked again): the set questions they answer, per
   toolkit tree reviewed: { <tree>: { by: <the reviews' calls and agents>, got: <the questions answered> } }. A push that
   plainly ships one tree (shipsAlone) waits for that tree's answers and settles those; any other waits for every tree's. */
function heard(st, by, text) { for (const [tree, a] of Object.entries(st.answers || {})) if (a.by.some(by)) a.got = [...new Set([...a.got, ...answered(text, [fs.existsSync(tree) ? tree : HOME])])]; } // (a tree that is gone: its lines are read where its work went)
// (a state kept before the answers had a tree: each tree its files stand in owes what all did, and the main checkout where none is known)
const HOME = HERE.replace(/\/\.claude\/worktrees\/.*$/, '');
const treeOf = (f) => { for (let d = path.dirname(f); d !== path.dirname(d); d = path.dirname(d)) if (fs.existsSync(path.join(d, '.git'))) return d; return f.match(/^(.*\/\.claude\/worktrees\/[^/]+)\//)?.[1] || null; };
const perTree = (a, files) => { if (!Array.isArray(a.by)) return a; const trees = a.trees || files.map(treeOf).filter(isToolkit); return Object.fromEntries((trees.length ? trees : [HOME]).map((t) => [t, { by: [...a.by], got: [...(a.got || [])] }])); };
const owing = (st, alone) => unanswered(st, alone ? [alone] : Object.keys(st.answers || {}));
const owers = (st, alone) => (alone ? [alone] : Object.keys(st.answers || {})).filter((t) => unanswered(st, [t]).length).join(', ');
/* …and each principle they answer, per repo reviewed: { <repo>: { by: <the reviews' calls and agents>, got: { <letter>:
   true, or the answers that do not stand }, hunt: the shortcuts they found (moves.mjs hearHunt) } }. Judged as heard, in the tree as reviewed; one that did not stand is judged
   again at the push, where the plan's stages are known. */
function heardPrinciples(st, by, text) {
  for (const [repo, p] of Object.entries(st.principles || {})) {
    const who = p.by.filter(by);
    if (!who.length && !p.others?.some(by)) continue;
    if (p.hunt) hearHunt(p.hunt, text, repo, who, p.by); // (none on a review launched before the hunt was asked)
    if (!who.length) continue; // (another tree's reviewer: its rows in this one, no more)
    for (const [id, said] of Object.entries(principleAnswers(text))) if (p.got[id] !== true) p.got[id] = said.some((t) => !judged(t, { trees: [repo] })) || [...(p.got[id] || []), ...said].slice(-3);
  }
  // (a tree that owes nothing yet: what its reviewer finds is kept, as read then, for when it does)
  const owed = Object.keys(st.principles || {}).map(realPath);
  for (const [t, r] of Object.entries(st.readers || {})) { const who = r.by.filter(by); if (who.length && !owed.includes(t) && fs.existsSync(t)) hearHunt(r.hunt, text, t, who, r.by); }
}

function record(st, line, repos, sub, session) {
  if (!line) return;
  let rec;
  try { rec = JSON.parse(line); } catch { return; }
  if (!sub && personSpoke(rec)) return; // a person's words are never the harness's records: a notification pasted closes no review
  const content = rec.message?.content;
  if (st.closedAt && rec.timestamp && rec.timestamp < st.closedAt) return; // work a closed plan ended
  // a background review is running until its notification names its call; one that
  // arrives mid-turn is a queued attachment (or queue record), not a user message
  const note = rec.type === 'user' ? (typeof content === 'string' ? content : Array.isArray(content) ? content.map((x) => (typeof x.text === 'string' ? x.text : '')).join('\n') : '')
    : rec.type === 'attachment' ? String(rec.attachment?.prompt || '') : rec.type === 'queue-operation' ? String(rec.content || '') : '';
  if (note) heard(st, (id) => note.includes(id), note);
  if (note) heardPrinciples(st, (id) => note.includes(id), note);
  if (note.includes('<task-notification>')) {
    const text = note;
    // a resumed review's notice names the resume's call, never its launch's: its agent id, the task id, closes it too
    const tasks = backgroundEnds(text).map((e) => e.task).filter(Boolean);
    st.reviewing = st.reviewing.filter((r) => !r.agent || !tasks.includes(r.agent));
    for (const m of text.matchAll(/<tool-use-id>([^<]+)<\/tool-use-id>/g)) {
      st.reviewing = st.reviewing.filter((r) => r.id !== m[1]);
      if (m[1] in st.checks && /<status>completed<\/status>|exit code (?:\d|[1-9]\d|1[01]\d|12[0-7])\b/.test(text)) checked(st, m[1], rec); // over 127 a signal ended it: no run
    }
    // (a background job ends with its notification: stop-items.mjs backgroundEnds, the one reader)
    if (st.bg) { const ended = backgroundEnds(text).map((e) => e.use); st.bg = st.bg.filter((id) => !ended.includes(id)); }
  }
  if (rec.type === 'user' && Array.isArray(content)) {
    for (const r of content) {
      if (r.type !== 'tool_result') continue;
      // a call that failed or was refused changed nothing: take back what it added
      if (r.is_error && st.counted[r.tool_use_id]) uncount(st, r.tool_use_id);
      // (a job refused never runs; one the tool sent to the background later runs on, as if asked to)
      if (r.is_error && st.bg) st.bg = st.bg.filter((id) => id !== r.tool_use_id);
      // (only a shell call's own reply: a read whose output quotes these words is no background job)
      if (!r.is_error && st.shell[r.tool_use_id] && backgroundId('Bash', resultText(r)) && !(st.bg ||= []).includes(r.tool_use_id)) st.bg.push(r.tool_use_id);
      const sh = st.shell[r.tool_use_id];
      // a subagent's call that ended before the session's last review is that review's
      // (a call that only reads wrote nothing: files changed in its window are another writer's)
      const late = sh && sub && rec.timestamp < lastReview(st) && !agentsDir(st, sh.dir, repos);
      if (sh && !sh.ro && !st.denied.includes(r.tool_use_id) && !(late && rec.timestamp < reviewedAt(st, sh.dir, repos))) scriptWrites(late ? aside(st) : st, { ...sh, pre: st.pre[r.tool_use_id], end: Date.parse(rec.timestamp) || Date.now() }, repos);
      if (sh) { delete st.shell[r.tool_use_id]; delete st.pre[r.tool_use_id]; }
      // a push or land that went through shipped its repo's committed work: it leaves the review window (a failed one shipped nothing)
      const sent = st.pushes?.[r.tool_use_id], { repo: pushed, alone } = typeof sent === 'string' ? { repo: sent } : sent || {}; // (a string: a state of before)
      if (sent !== undefined) {
        delete st.pushes[r.tool_use_id];
        if (!r.is_error && pushed) {
          const its = Object.keys({ ...st.since.files, ...st.unread.files }).filter((f) => where(f, repos)?.repo === pushed), open = dirty(its), gone = its.filter((f) => !open[f]);
          // (alone, the trees still owing keep their debt; one answered in full is done, and its next batch opens its own)
          if (alone && st.answers) { for (const t of Object.keys(st.answers)) if (t === pushed || !unanswered(st, [t]).length) delete st.answers[t]; } else if (isToolkit(pushed)) delete st.answers; // shipped: the next batch's review answers for itself
          if (st.principles) delete st.principles[pushed];
          if (st.readers) delete st.readers[realPath(pushed)];
          for (const k of ['since', 'unread']) st[k] = sift(st[k], (f) => !gone.includes(f));
          prune(st, repos);
        }
      }
      // a foreground review is done when its result comes back; a background one only says it was launched
      const out = resultText(r);
      // the repo's check, run and its closing line come back (a background run's comes with its notification, and so
      // does a foreground run sent to the background, by a timeout, its length, a message or the person, each worded differently, after any output so far)
      if (r.tool_use_id in st.checks) { if (CHECK_END.test(out)) checked(st, r.tool_use_id, rec); else if (backgroundId('Bash', out) === null) delete st.checks[r.tool_use_id]; }
      const agent = backgroundId('Agent', out), self = agent || out.match(/^agentId: ([\w-]+)/m)?.[1]; // (a foreground one is named at its report's end, and asked again by that name)
      for (const o of [...Object.values(st.answers || {}), ...Object.values(st.principles || {}), ...Object.values(st.readers || {})]) for (const ids of [o.by, o.others || []]) if (self && ids.includes(r.tool_use_id)) ids.push(self);
      if (!agent) heard(st, (id) => id === r.tool_use_id, out);
      if (!agent) heardPrinciples(st, (id) => id === r.tool_use_id || id === self, out);
      if (agent === null) st.reviewing = st.reviewing.filter((x) => x.id !== r.tool_use_id);
      else if (agent) for (const x of st.reviewing) if (x.id === r.tool_use_id) x.agent = agent;
    }
    return;
  }
  if (rec.type !== 'assistant' || !Array.isArray(content)) return;
  // (this message's background shell jobs first: a read beside one in the same message is not read-only)
  if (rec.type === 'assistant' && Array.isArray(content)) for (const c of content) if (asksBackground(c) && c.id) (st.bg ||= []).push(c.id);
  for (const c of content) {
    if (c.type !== 'tool_use' || st.denied.includes(c.id)) continue;
    // a subagent's own reviews are not the session's; its edits are
    if (!sub && isReview(c)) {
      const sigs = {}, msg = rec.message?.id || '', trees = reviewedTrees(st, c, repos, sigs), held = noRound(st, c, trees, msg, sigs, session), stamp = rec.timestamp || new Date().toISOString();
      // held: refused at its own hook whatever a sibling clears; rootless: what the push gate says until a review that may open its round runs
      if (held) { const at = Date.parse(stamp); if (c.id) st.held[c.id] = { ...held, at }; if (!st.rootless.some((r) => c.id && r.id === c.id)) st.rootless.push({ id: c.id || '', ...held, at }); continue; }
      countRound(st, c, trees, msg, stamp, sigs);
      st.rootless = st.rootless.filter((r) => !r.trees.some((t) => trees.includes(t))); // a review that opens its round clears the one refused
      // an agent's tree the review never named keeps its lines: they are still owed a review before its branch lands
      const said = JSON.stringify(c.input || {});
      const agents = (f) => agentsTree(st, f, repos) && !named(said, where(f, repos).repo), kept = Object.keys(st.since.files).filter(agents);
      // the trees it is about: the worktrees it names, and every tree when it names none; a tree that is no worktree, or is gone, is every review's
      const its = new Set([...namedTrees(c, repos)].map(realPath)), about = (t) => !its.size || !where(t, repos)?.worktree || !fs.existsSync(t) || its.has(realPath(t));
      // (who read a tree before it owed anything is its reviewer still, and is heard when asked again: report d4f0121b)
      const before = (t) => [...(st.readers?.[realPath(t)]?.by || [])];
      // (what it found is owed with it, in an answer sent back too; its letters and the files it read were the smaller change's)
      const rowsOf = (t) => { const h = st.readers?.[realPath(t)]?.hunt; return h?.rows ? { said: false, read: [], odd: [], heard: h.heard, rows: [...h.rows, ...(h.refused || []).map(({ at, what, fix, was }) => ({ at, what, fix, was }))] } : {}; };
      const hears = (t) => !!c.id && about(t), read = (f) => about(where(f, repos)?.repo || '');
      if (size(sessionsOwn(st, st.since, repos)).full) {
        st.owed = true; // (a tree it does not name owes too, however small: its lines leave the count here with the rest)
        for (const t of new Set(Object.keys(st.since.files).filter((f) => !kept.includes(f)).map((f) => where(f, repos)?.repo).filter(isToolkit))) (st.answers ||= {})[t] ||= { by: before(t), got: [], files: [] };
      }
      for (const [t, a] of Object.entries(st.answers || {})) if (hears(t)) { a.by.push(c.id); if (fs.existsSync(t)) { delete a.own; delete a.on; } } // (what it reads may be a new piece: the last one's commit says nothing of it)
      // each repo whose own work is full-size is answered for, letter by letter; a later review of any adds to it
      // (lines waiting unread too, save a tree's that is gone, which nobody can answer for, and an agent's it did not name)
      const all = plus(plus(st.since, sift(st.unread, (f) => read(f) && !agents(f) && fs.existsSync(where(f, repos)?.repo || ''))), st.inherited), seen = Object.keys(all.files).filter((f) => !kept.includes(f));
      for (const repo of new Set(seen.map((f) => where(f, repos)?.repo).filter(Boolean))) {
        const own = seen.filter((f) => where(f, repos).repo === repo);
        if (size({ files: Object.fromEntries(own.map((f) => [f, all.files[f]])), wide: all.wide.filter((f) => own.includes(f)) }).full) (st.principles ||= {})[repo] ||= { by: before(repo), got: {}, hunt: rowsOf(repo) };
        if (st.principles?.[repo] && isToolkit(repo)) (st.answers ||= {})[repo] ||= { by: [...before(repo), ...(hears(repo) ? [c.id] : [])], got: [], files: [] }; // (an agent's full-size tree too)
      }
      // the files each review answers for: those counted, and what git says the tree holds (a debt kept before they were has none, and stays unknown)
      for (const [t, a] of Object.entries(st.answers || {})) {
        const mine = seen.filter((f) => f.startsWith(t + path.sep)).map((f) => path.relative(t, f)), more = trees.includes(t) || mine.length ? holds(t) : [];
        if (a.files && more) a.files = [...new Set([...a.files, ...mine, ...more])]; else delete a.files;
      }
      for (const [t, p] of Object.entries(st.principles || {})) if (c.id) (hears(t) ? p.by : (p.others ||= [])).push(c.id); // others: the reviews of other trees
      if (c.id) for (const t of its.size ? its : new Set(seen.map((f) => where(f, repos)?.repo).filter(Boolean).map(realPath))) ((st.readers ||= {})[t] ||= { by: [], hunt: {} }).by.push(c.id); // (one naming none read every tree with lines then)
      const keep = { files: Object.fromEntries(kept.map((f) => [f, st.since.files[f]])), wide: st.since.wide.filter((f) => kept.includes(f)) };
      settle(st, Object.keys(st.since.files).filter((f) => !kept.includes(f)));
      st.cleared.push(...Object.keys({ ...st.since.files, ...st.unread.files, ...st.inherited?.files }).filter((f) => !kept.includes(f) && read(f))); st.inherited = empty();
      unread(st, sift(st.since, (f) => !kept.includes(f))); st.unread = sift(st.unread, (f) => !read(f)); st.since = keep; prune(st, repos);
      for (const t of its.size ? its : ['']) st.reviewed[t] = rec.timestamp || new Date().toISOString();
      if (c.id) st.reviewing.push({ id: c.id, at: Date.parse(rec.timestamp) || Date.now() });
      continue;
    }
    // a shell call's own code may write anything: its span is checked on disk when its result is in
    // the repo's own check, run in that repo: a run elsewhere is that repo's
    // a subagent's run counts as the session's (a background agent that spans turns ran it), except in its own
    // worktree, whose tree is not the repo's
    if (c.name === 'Bash' && c.id && CHECK_RUN.test(bareShell(c.input?.command))) { const d = checkDir(bareShell(c.input?.command), rec.cwd || process.cwd()); const w = d && where(d, repos); if (!(sub && subagentTree(w))) st.checks[c.id] = w?.repo || ''; }
    if (c.name === 'Bash' && c.id && isPush(c.input?.command)) { const at = rec.cwd || process.cwd(), repo = where(pushDir(c.input.command, at, repos), repos)?.repo || ''; (st.pushes ||= {})[c.id] ||= { repo, alone: !!repo && shipsAlone(c.input.command, at, repos, st) === repo }; }
    // (a call that only reads, while none of this session's background shell jobs runs: one polling a background build
    // still credits what the build writes, as before)
    if (c.name === 'Bash' && c.id) st.shell[c.id] = { start: Date.parse(rec.timestamp) || Date.now(), dir: shellDir(bareShell(c.input?.command), rec.cwd || process.cwd()), sub, ...(!st.bg?.length && readOnlyShell(c.input?.command) && { ro: true }) };

    if (c.id && st.counted[c.id]) continue; // counted when the plan gate saw it pending
    // a subagent's edit the session's review already covered (one in a worktree is judged by its tree: the review may not have named it)
    const its = writes(c, rec.cwd || process.cwd()), late = sub && rec.timestamp < lastReview(st) && !its.some((f) => agentsDir(st, f, repos));
    if (late && its.every((f) => rec.timestamp < reviewedAt(st, f, repos))) continue;
    const to = late ? aside(st) : st, got = add(to, c, rec.cwd || process.cwd(), repos, sub);
    // a subagent's file is read after the session's, so an edit it made before the person spoke is not this turn's
    for (const [f] of got) { const r = where(f, repos)?.repo; if (r) firstAt(to, r, rec.timestamp || new Date().toISOString()); }
    if (got.length && c.id) st.counted[c.id] = late ? got.map((g) => [...g, true]) : got;
  }
}

/* Read a transcript from where the last call stopped, so a hook on every edit
   stays cheap on a session of hundreds of MB. */
function readFrom(st, file, repos, sub, persist, session) {
  let from = st.offsets[file] || 0;
  const size = fs.statSync(file).size;
  if (size < from) from = 0; // a new file under the same name
  st.offsets[file] = from;
  // nothing new: the file is not opened, so a call on a session of thousands of subagent logs stats them and reads none (W1.7)
  if (size === from) return;
  for (const b of transcriptBlocks(fs, file, from)) {
    for (const line of b.lines) record(st, line, repos, sub, session);
    st.offsets[file] = b.end; persist(); // a hook killed mid-read resumes here, not at 0; a line still being written is read next time
  }
}

/* The session's transcript and its subagents': work a subagent does is the
   session's work, and leaving it out was the widest way round every gate. */
export function advance(session, transcript, repos, st = load(session, repos)) {
  if (!hasTranscript(fs, transcript)) return st;
  const persist = () => save(session, st);
  readFrom(st, transcript, repos, false, persist, session);
  const subs = path.join(transcript.replace(/\.jsonl$/, ''), 'subagents');
  for (const f of inFolder(fs, subs).filter((n) => n.endsWith('.jsonl'))) readFrom(st, path.join(subs, f), repos, true, persist, session);
  restored(st, repos);
  // a review that never reported back (killed with its session) stops being waited on after a day
  st.reviewing = st.reviewing.filter((r) => Date.now() - r.at < 24 * 3600 * 1000);
  for (const [t, r] of Object.entries(st.rounds)) if (!(Date.now() - Date.parse(r.last) < DAY)) delete st.rounds[t];
  st.rootless = st.rootless.filter((r) => Date.now() - r.at < DAY);
  for (const [id, h] of Object.entries(st.held)) if (!(Date.now() - h.at < DAY)) delete st.held[id];
  for (const [id, sh] of Object.entries(st.shell)) if (Date.now() - sh.start > 24 * 3600 * 1000) { delete st.shell[id]; delete st.pre[id]; }
  for (const [id, p] of Object.entries(st.pre)) if (!st.shell[id] && Date.now() - p.at > 24 * 3600 * 1000) delete st.pre[id];
  save(session, st);
  return st;
}

/* Files this session changed and then put back: nothing uncommitted, and no commit touching them since the session's
   first edit in their repo. They are not work: counting them held a one-line fix for a review of a 198-line report a
   check had rewritten and the session had restored (20 Nov 2026). */
function restored(st, repos) {
  const all = Object.keys({ ...st.since.files, ...st.unread.files });
  prune(st, repos);
  if (!all.length) return;
  // a repo whose files, index, HEAD and reflog are as they were when the last look found nothing put back is not asked
  // git again: three git calls a repo at every hook call took 12 s under load (2027-01-02, W1.7)
  const mine = {};
  for (const f of all) { const w = where(f, repos); if (w && st.from[w.repo]) (mine[w.repo] ||= []).push(f); }
  const sigs = {}, files = [];
  for (const [repo, list] of Object.entries(mine)) { sigs[repo] = restoreSig(repo, list, st.from[repo]); if ((st.restoreSig ||= {})[repo] !== sigs[repo]) files.push(...list); }
  for (const repo of Object.keys(st.restoreSig || {})) if (!mine[repo]) delete st.restoreSig[repo];
  if (!files.length) return;
  const open = dirty(files);
  const byRepo = {};
  for (const f of files) {
    if (open[f] || !fs.existsSync(f)) continue; // a file gone or never written is not one put back
    const w = where(f, repos);
    if (w && st.from[w.repo]) (byRepo[w.repo] ||= []).push([f, w.rel]);
  }
  for (const repo of Object.keys(sigs)) if (files.includes(mine[repo][0])) st.restoreSig[repo] = sigs[repo];
  // two git calls a repo, not one a file: this runs at every hook call
  for (const [repo, list] of Object.entries(byRepo)) {
    const g = (...a) => { const r = spawnSync('git', ['-C', repo, '--literal-pathspecs', ...a], { encoding: 'utf8', maxBuffer: 64 << 20 }); return r.status === 0 ? r.stdout : null; };
    const tracked = g('ls-files', '-z', '--', ...list.map(([, r]) => r));
    // git dates are whole seconds: a commit in the second of the first edit counts as after it
    const since = g('log', '-z', `--since=${new Date(Date.parse(st.from[repo]) - 2000).toISOString()}`, '--name-only', '--format=', '--', ...list.map(([, r]) => r));
    if (tracked === null || since === null) { delete st.restoreSig[repo]; continue; }
    const isTracked = new Set(tracked.split('\0')), committed = new Set(since.split(/[\0\n]/));
    for (const [f, rel] of list) {
      if (!isTracked.has(rel) || committed.has(rel)) continue; // untracked: not known to be put back; committed since: work
      for (const a of [st.since, st.unread, st.total]) { delete a.files[f]; a.wide = a.wide.filter((x) => x !== f); }
      delete st.restoreSig[repo]; // its file list moved: looked at afresh next call
    }
  }
}

/* What restored() reads of a repo, in stats alone: each file's size and time, the git index, HEAD and its reflog. */
function restoreSig(repo, files, from) {
  const st = (f) => { try { const s = fs.statSync(f); return `${s.size}:${s.mtimeMs}`; } catch { return 'x'; } };
  let git = path.join(repo, '.git');
  try { if (fs.statSync(git).isFile()) git = path.resolve(repo, fs.readFileSync(git, 'utf8').replace(/^gitdir:\s*/, '').trim()); } catch { return null; }
  let head = ''; try { head = fs.readFileSync(path.join(git, 'HEAD'), 'utf8'); } catch { /* unread: stats say it */ }
  return [from, head, st(path.join(git, 'index')), st(path.join(git, 'logs', 'HEAD')), ...[...files].sort().map((f) => `${f}=${st(f)}`)].join('|');
}

/* The session's open work: what the plan gate sizes and asks a check for, never st.total itself, which the Stop gate
   reads whole (its READMEs and the guides citing a changed rule cover landed work too). A file drops out only where
   its change is on its repo's upstream AND a plan covered or a review cleared its lines (st.settled: the lines counted
   when that happened): what was neither keeps adding up, so a repo edited in slices under the line and pushed each
   time still meets the plan once the slices are full-size; a settled file edited since counts what it grew since.
   On the upstream: in a worktree, a file that no longer differs from where its branch left origin/main (committed on
   the branch, or in its tree); a worktree now gone, only if its branch (worktree-<name>) is in origin/main or its review was let go as landed (st.landed), bin/land
   resetting a landed branch to the landed commit (a tree parked or removed unlanded keeps its files); in a main
   checkout, a file neither dirty nor committed past its upstream. Where git cannot say (no upstream, no origin/main,
   not a checkout), every file counts, toward a plan. A file absent from disk and from the branch's diff is landed
   only if the history before the base holds it (a deletion that landed).
   (2026-12-03: the gate sized a whole day's landed work, 13 files and 265 lines, and refused every 10-line piece in a
   new worktree for a plan and a check of its own.) */
function landedFiles(st, repos) {
  const byRepo = {}, out = new Set();
  for (const f of Object.keys(st.total.files)) {
    if (!(f in (st.settled || {}))) continue; // never planned nor reviewed: it counts whether it landed or not, no git asked
    const w = where(f, repos); if (w) (byRepo[w.repo] ||= { w, list: [] }).list.push([f, w.rel]);
  }
  for (const [repo, { w, list }] of Object.entries(byRepo)) {
    if (!fs.existsSync(repo)) {
      if (!w.worktree) continue;
      const main = repo.slice(0, -path.join('.claude', 'worktrees', w.worktree).length - 1);
      if (st.landed?.[repo] || spawnSync('git', ['-C', main, 'merge-base', '--is-ancestor', `refs/heads/worktree-${w.worktree}`, 'origin/main']).status === 0) for (const [f] of list) out.add(f);
      continue;
    }
    if (!fs.existsSync(path.join(repo, '.git'))) continue;
    const g = (...a) => spawnSync('git', ['-C', repo, '-c', 'core.quotePath=off', '--literal-pathspecs', ...a], { encoding: 'utf8', maxBuffer: 1 << 26 });
    const mb = g('merge-base', w.worktree ? 'origin/main' : '@{upstream}', 'HEAD');
    if (mb.status !== 0) continue;
    const base = mb.stdout.trim();
    const diff = g('diff', '--name-only', '--no-renames', '-z', base), status = g('status', '--porcelain', '-uall', '-z');
    if (diff.status !== 0 || status.status !== 0) continue;
    const open = new Set(diff.stdout.split('\0').filter(Boolean));
    const entries = status.stdout.split('\0');
    for (let i = 0; i < entries.length; i++) { const e = entries[i]; if (e.length < 4) continue; if (e[0] === 'R' || e[0] === 'C') i++; open.add(e.slice(3)); }
    const absent = list.filter(([f, rel]) => !open.has(rel) && !fs.existsSync(f));
    const known = absent.length ? new Set(g('log', '--format=', '--name-only', '-z', base, '--', ...absent.map(([, rel]) => rel)).stdout?.split(/[\0\n]/) || []) : new Set();
    for (const [f, rel] of list) if (!open.has(rel) && (fs.existsSync(f) || known.has(rel))) out.add(f);
  }
  return out;
}
function openWork(st, repos) {
  const gone = landedFiles(st, repos);
  if (!gone.size) return st.total;
  const files = {};
  for (const [f, n] of Object.entries(st.total.files)) {
    if (!gone.has(f)) { files[f] = n; continue; }
    if (n > st.settled[f]) files[f] = n - st.settled[f]; // grown since it was settled: that part is unplanned
  }
  // a repo whose work all landed: its next piece's first edit is its own, unless a review's close still reads it
  if (!st.owed) for (const r of new Set([...gone].map((f) => where(f, repos)?.repo))) if (r && !Object.keys(files).some((f) => where(f, repos)?.repo === r)) delete st.firstEdit[r];
  return { files, wide: st.total.wide.filter((f) => files[f] !== undefined) };
}
// a plan covered, or a review cleared, a file's lines counted so far
const settle = (st, list) => { st.settled ||= {}; for (const f of list) if (st.total.files[f] !== undefined) st.settled[f] = Math.max(st.settled[f] || 0, st.total.files[f]); };

/* What the plan lacks: a missing section, a Measure without `before:`, a Budget without `appetite:`, a staged plan
   without its `success:` line, or a bin/check run in the transcript. */
// each repo's check ends on one of these: the toolkit's ("green…", "== N FAILED…"), and the projects' own
// ("== all green", "== FAILURES above", "RED")
// (a project's bin/check, tools/project-check/check.mjs, closes "toolkit gates: green" or "toolkit gates: N RED")
// (bin/check also closes "RED: the commit messages above" when a commit message would be refused)
// the closing lines' alternatives, written once in what JS and sed -E both read, so the credit and the advised filter
// cannot drift (review of 5f6360ff: the filter dropped the RED ending, so that run earned no credit)
const CHECK_ENDS = '(toolkit gates: )?(green|all green|[1-9][0-9]* FAILED|FAILURES above|([1-9][0-9]* )?RED)';
const CHECK_END = new RegExp(`^[\\s>*\`=-]*${CHECK_ENDS}\\b`, 'm');
// run as a command, not named as an argument (`cat bin/check` reads it)
// the sed address that keeps a bin/check run from its closing line on (CHECK_ENDS): `tail -2` lost
// `== N FAILED` under two or more failures, and the plan gate kept refusing a run it had asked for (2026-12-20)
export const CHECK_TAIL = `^[ >*=-]*${CHECK_ENDS}`;
const CHECK_RUN = /(^|[\n;&|(]\s*)(?:[^\s;&|()]*\/)?bin\/check(?![\w.-])/;
/* The repo a check ran in: the folder its path names (`~/Projects/x/bin/check`), else the
   last `cd` or `pushd` before it, joined by `&&`, `;` or inside `( )`, else the call's own folder; null, so no repo
   is credited, when that folder cannot be read (`cd "$X"`, `cd -`). */
function checkDir(bare, cwd) {
  const m = bare.match(/(^|[\n;&|(]\s*)((?:[^\s;&|()]*\/)?)bin\/check(?![\w.-])/);
  let dir = cwd;
  for (const [, d] of bare.slice(0, m ? m.index : 0).matchAll(/(?:^|[\s;&|(])(?:cd|pushd)\s+([^\s;&|()]+)/g)) {
    if (d === "''" || d === '-' || d.includes('$')) return null;
    dir = path.resolve(dir, expandHome(d));
  }
  return m && m[2] ? path.resolve(dir, expandHome(m[2])) : dir;
}
/* A check whose closing line came back: it counts for the repo it ran in, once per piece of work. */
function checked(st, id, rec) {
  const repo = st.checks[id]; delete st.checks[id];
  if (repo !== undefined && !st.checkedAt[repo]) st.checkedAt[repo] = rec.timestamp || new Date().toISOString();
}
// a repo whose check has a quick mode (the toolkit's): the one named before the work
const quickOf = (r) => { try { return fs.readFileSync(path.join(r, 'bin', 'check'), 'utf8').includes('--quick'); } catch { return false; } };
const planGaps = (text, st = {}, work = [], changed = Infinity, file = '', keep = {}, tree = work.find(isToolkit)) => [
  // a plan kept from a piece already closed: reviewed for this one before it starts (its Goal for this piece, its Impact on
  // the files this one touches, its Measure), or marked done and a new one written
  ...(st.closedAt && changed < Date.parse(st.closedAt) ? [`a review of the kept plan for this piece: it was written for work closed at ${st.closedAt}; update its Goal, Measure and Claims for this piece under the same Aim (or, if this work serves another aim, mark it "Status: done" and write a new plan)`] : []),
  ...PLAN.filter((h) => !new RegExp(`^#+\\s*${h}\\b`, 'im').test(shownText(text))).map((h) => `the ${h} section`),
  ...work.filter((r) => !st.checkedAt?.[r] && fs.existsSync(path.join(r, 'bin', 'check'))).map((r) => `a bin/check run in ${r} whose closing line came back (${quickOf(r) ? `\`cd ${r} && bin/check --quick 2>&1 | sed -En '/${CHECK_TAIL}/,$p'\`: its closing line and every failure it names, which a fixed tail cuts off past one failure; under a minute, no measuring lock, enough before the work; ${fs.existsSync(path.join(r, "bin", "land")) ? "bin/land" : "the push"} runs the full one; ` : ''}pasted text alone is not a run; output redirected to a file, or cut to a preview, hides that line; run it as the command, not behind time or env)`),
  // top-down: the whole goal is measured before a part is built, so parts are chosen by what the measure says (14 Nov)
  ...(/^\W*before\W*:[ \t*_`"(-]*(?!(?:tbd|todo|later|n\/a)(?![a-z0-9]))[a-z0-9]/im.test(section(text, 'Measure')) ? [] : ['a "before:" line under Measure: the goal measured end to end before any part is built — the command and what it said']),
  // the principles' numbers a toolkit piece moves, from what to what, before its first edit (§D 0)
  ...(planDone(text) || st.sub ? [] : movesGaps(text, { plan: file, measure: section(text, 'Measure'), budget: section(text, 'Budget'), root: tree, keep })),
  ...(planDone(text) || st.sub ? [] : readsGaps(section(text, 'Claims'), tree)),
  // the piece's appetite, fixed before it starts: what it may spend (time, review rounds, usage) before it is split, parked or
  // killed rather than extended (toolkit-standard §D 28; Shape Up's appetite and circuit breaker)
  ...(APPETITE.test(section(text, 'Budget')) ? [] : ['an "appetite:" line under Budget: what this piece may spend (time, review rounds, usage %) before it is split, parked or killed rather than extended (§D 28)']),
  ...methodGaps(text),
  // a plan of stages says what success is for the whole, measurable and shown by a command (§D 28)
  ...(currentStages(text).length && !/^\W*success\W*:[ \t*_`"(-]*[a-z0-9]/im.test(section(text, 'Aim')) ? ['a "success:" line under Aim: what success is for the whole plan, in plain words, and the command that shows it (§D 28)'] : []),
  // a staged plan (one "Current stage:" line): the piece serves that stage, and a stage passed has a logged exit 0
  ...phaseGaps(text, section(text, 'Goal'), file),
  // a gap the plan sets aside, names or puts to the person cites its research on the line (§D 10; the person,
  // 2026-12-15: "implement this on the plan"): the head only, as every reader reads it, its history left out
  ...unresearched(headText(text)).map((h) => `a source cited (a URL) on line ${h.line}, which settles a gap ("${h.phrase}") with none: research it first, the API's docs, the published code or the spec, or reword it as still open (§D 10): ${h.text.slice(0, 100)}`)];

/* A method agreed with the person, kept by the gate rather than by memory (2026-11-19, "make the method mechanical"):
   an Aim that lists one (a line starting "Method", then bullets) has each bullet's lead term ("Top-down:") ticked by
   every piece, in a line under Method starting with the piece's label (the Goal's first line, up to its colon), and a
   Course review, a zoom-out, at least every third course line or once a day. A plan whose Aim lists none is untouched. */
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const plain = (s) => s.replace(/[*_`]/g, '');
// "course: …" and "course (2026-11-19, Phase 14): …" alike
const COURSE = /^\W*course\b[^:\n]{0,80}:/im;
export const methodTerms = (aim) => {
  const m = aim.match(/^\W*method\b\s*[,:(\u2014-][^\n]*\n((?:[ \t]*\n)*(?:[ \t]*(?:[-*]|\d+[.)])[^\n]*(?:\n|$))+)/im);
  return m ? [...m[1].matchAll(/^[ \t]*(?:[-*]|\d+[.)])\s+([^:\n]{1,40}):[*_`]*(?=\s|$)/gm)].map((x) => plain(x[1]).trim()).filter(Boolean) : [];
};
const localDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function methodGaps(raw, today = new Date()) {
  const text = shownText(raw); // (as `section` gives it, so the Aim is found in it below)
  const aim = section(text, 'Aim');
  const terms = methodTerms(aim);
  if (!terms.length) return [];
  // the Aim may list its method under its own "### Method": the piece's Method section is read from the rest
  const rest = aim ? text.replace(aim, '\n') : text;
  const gaps = [];
  const goal = section(rest, 'Goal');
  const label = plain((goal.split('\n').map((l) => l.trim()).find((l) => l && !COURSE.test(l)) || '').split(':')[0].replace(/^[\s>#-]+/, '')).trim();
  const ticks = label ? section(rest, 'Method').split('\n').map((l) => plain(l).replace(/^[\s>#-]+/, '')).filter((l) => l.startsWith(label) && /^\s*:/.test(l.slice(label.length))) : [];
  const unmet = (l) => terms.filter((t) => !new RegExp(`(?<![\\w-])${esc(t)}\\s*:`, 'i').test(l.slice(label.length + 1)));
  const missing = ticks.map(unmet).sort((a, b) => a.length - b.length)[0] || terms;
  if (missing.length) gaps.push(`a tick line under a Method section for this piece: one line starting "${label || 'the Goal\'s first piece label'}:" that answers each method term the Aim lists (${missing.map((t) => `"${t}:"`).join(', ')}): how this piece kept it, or why not`);
  const courses = (goal.match(new RegExp(COURSE.source, 'gim')) || []).length;
  const last = [...section(rest, 'Course review').matchAll(/(\d{4}-\d{2}-\d{2})[^\n]*?\bafter\s+(\d+)/gi)].map((x) => ({ date: x[1], n: Number(x[2]) })).sort((a, b) => b.n - a.n || b.date.localeCompare(a.date))[0];
  const day = localDay(today);
  if (!last || last.n > courses || courses - last.n >= 3 || (last.date < day && courses > last.n)) gaps.push(`a Course review entry, "${day}, after ${courses}: …" (${courses} is the course lines under Goal now): zoom out before the next edit, as the Aim's method asks — the measure's trend across pieces, whether the method still holds, and what to stop (${last ? `the last was ${last.date}, after ${last.n}` : 'none yet'}; one is due every third course line or once a day)`);
  return gaps;
}

/* The files a shell call's own code wrote this session (found on disk, as scriptWrites finds them), with when: the
   transcript shows only redirects and sed -i, so a python or cp edit is known here alone. { file: ms } */
export function scriptWritten(session) {
  try { return JSON.parse(fs.readFileSync(statePath(session), 'utf8')).wrote || {}; } catch { return {}; }
}

/* A refused shell call is refused whole: what else it carried did not run either (a plan's end lines were lost with a
   refused push on 2026-11-20). */
export const compound = (call) => call.name === 'Bash' && bareShell(call.input?.command).replace(/\\;/g, '').trim().split(/&&|\|\||;|\n/).filter((x) => x.trim()).length > 1
  ? ' None of this command\'s other parts ran: it was refused whole, so run them again on their own.' : '';

/* PreToolUse: measures a rewrite against the file it replaces, then refuses
   the call that makes the session's work full-size until the plan exists. */
/* A repo that lands through bin/land is edited in a worktree, one per piece of work, never in its main checkout:
   sessions sharing one working tree waited on and blocked one another all day (20 Nov 2026). A session that edited the
   main checkout before this rule finishes its work there. The worktrees this session made are named, so a session
   that moves between pieces of work goes back to the right one. TOOLKIT_WORKTREES=off turns it off. */
function intoMain(st, call, cwd, repos, session) {
  if (process.env.TOOLKIT_WORKTREES === 'off') return null;
  for (const f of writes(call, cwd)) {
    const w = where(f, repos);
    if (!w || w.worktree || /^\.git(\/|$)/.test(w.rel) || !fs.existsSync(path.join(w.repo, 'bin', 'land'))) continue;
    if (ignored(w)) continue; // an ignored file is no one's work, as add() counts it
    if (st.firstEdit?.[w.repo]) continue;
    let mine = [];
    try { mine = JSON.parse(fs.readFileSync(path.join(w.repo, '.git', 'worktree-sessions.json'), 'utf8'))[session] || []; } catch { /* none yet */ }
    const have = mine.filter((n) => fs.existsSync(path.join(w.repo, '.claude', 'worktrees', n)));
    return `${w.repo} is worked on in a worktree, one per piece of work, never in its main checkout, which other sessions share. `
      + `Make or reopen the one for this work, named for the work (e.g. check-cache): ${path.join(w.repo, 'bin', 'worktree')} <work-name> — it prints its folder. `
      + `Then write ${path.join('<folder>', w.rel)} instead, run checks there, commit on its branch, and land with bin/land from the folder.`
      + (have.length ? ` This session's worktrees: ${have.join(', ')}.` : '');
  }
  return null;
}

/* A worktree made by hand, outside .claude/worktrees, in a repo with bin/land: the sweep cannot tell its owner or park
   it, and one session made fifteen such, one per attempt, then combined them by hand (2026-11-20). bin/worktree makes
   one per piece of work where the sweep looks, and bin/land batches several branches into one check. A subagent's
   isolation worktree is made by Claude Code, never by a shell call, so a subagent's call is held the same way.
   TOOLKIT_WORKTREES=off turns it off. */
const WT_ADD = /(?:^|[\n;&|({]\s*)(?:\w+=\S*\s+)*git((?:\s+-[Cc]\s+\S+|\s+--(?:git-dir|work-tree)\s+\S+|\s+--[\w-]+(?:=\S+)?)*)\s+worktree\s+add\b([^\n;&|]*)/;
/* Where a shell call's `git worktree add` runs: { m, at, home }, home the main checkout, if one with bin/land. */
function addsWorktree(call, cwd, repos) {
  if (call.name !== 'Bash') return null;
  const bare = bareShell(call.input?.command || ''), m = bare.match(WT_ADD);
  if (!m) return null;
  const d = shellDir(bare, cwd, m.index), to = /\s-C\s+(\S+)/.exec(m[1])?.[1], at = to ? path.resolve(d, expandHome(to)) : d;
  const w = where(at, repos);
  const home = w && (w.worktree ? w.repo.replace(/\/\.claude\/worktrees\/[^/]+$/, '') : w.repo);
  return home && fs.existsSync(path.join(home, 'bin', 'land')) ? { m, at, home } : null;
}
function strayWorktree(call, cwd, repos) {
  const add = process.env.TOOLKIT_WORKTREES === 'off' ? null : addsWorktree(call, cwd, repos);
  if (!add) return null;
  const { m, at, home } = add;
  // the folder: the first argument that is neither an option nor an option's value, read from the command as written
  // (the bare form blanks quoted text, and a quoted path is still a path)
  const raw = String(call.input?.command || '').match(WT_ADD);
  const args = ((raw && raw[2]) || m[2]).match(/"[^"]*"|'[^']*'|\S+/g) || []; let folder = null;
  for (let i = 0; i < args.length; i++) { if (/^(-[bB]|--reason)$/.test(args[i])) { i++; continue; } if (args[i].startsWith('-')) continue; folder = args[i].replace(/^["']|["']$/g, ''); break; }
  const real = (p) => { try { return fs.realpathSync(p); } catch { return p; } };
  const layout = path.join(home, '.claude', 'worktrees'), into = folder && path.resolve(at, expandHome(folder));
  if (into && (into.startsWith(layout + path.sep) || real(path.dirname(into)) === real(layout))) return null;
  return `Not made: a worktree in ${home} is made with ${path.join(home, 'bin', 'worktree')} <work-name>, one per piece of work, in .claude/worktrees where the sweep finds it, never by hand elsewhere. `
    + 'Several attempts at one piece of work are commits on its one branch; several pieces each get a worktree and land with bin/land, which checks them together, so nothing is combined by hand.';
}

// what a review of a repo reads: a worktree's work is mostly committed on its branch, so its diff runs from where the
// branch left main
const reviewDiff = (d, repos) => (IN_WORKTREE.test(path.relative(repos.map(realPath).find((r) => d.startsWith(r + path.sep)) || d, d)) ? `git -C ${d} diff $(git -C ${d} merge-base origin/main HEAD)` : `git -C ${d} diff`);

/* What the review of a push is handed beside the diff (toolkit-standard §D 0, §D 13): the rule index of each area the
   pushed files sit in, and the Rules: lines of the commits it sends, so each reviewer names a rule that applies and no
   Rules: line lists. Commits with no Rules: line are named too. */
export function rulesBrief(repo, files, repos) {
  const found = new Map();
  const projects = repos.filter((r) => realPath(r) !== realPath(HERE));
  for (const f of files) for (const a of areas(f, HERE, projects)) found.set(areaKey(a), a);
  if (!found.size) return '';
  const index = [...found.values()].map((a) => `  ${areaTitle(a)}: ${ruleIndex(HERE, a).join('; ')}`).join('\n');
  // a project's commits carry no Rules: line (only the toolkit's do): its review gets the rules alone
  if (!isToolkit(repo)) return `\nThe reviewers also get the rules of the areas this push touches, and each names every rule below that applies to the diff and the change did not keep (toolkit-standard §D 0):\n${index}`;
  const g = (...a) => spawnSync('git', ['-C', repo, ...a], { encoding: 'utf8' });
  const base = (g('merge-base', 'origin/main', 'HEAD').stdout || g('merge-base', '@{upstream}', 'HEAD').stdout || '').trim();
  const log = base ? (g('log', '--no-merges', '--format=%h%x01%(trailers:key=Rules,valueonly,separator=%x02)%x01', `${base}..HEAD`).stdout || '') : '';
  const commits = log.split('\x01\n').filter((r) => r.trim()).map((r) => r.replace(/^\n/, '').split('\x01'));
  const said = commits.flatMap(([, v]) => (v || '').split('\x02').map((x) => x.trim()).filter(Boolean));
  const none = commits.filter(([, v]) => !(v || '').trim()).map(([h]) => h);
  return `\nThe reviewers also get the rules of the areas this push touches and the Rules: lines of its commits, and each names every rule below that applies to the diff and no Rules: line lists (toolkit-standard §D 0):\n${index}\n  Rules: ${said.length ? [...new Set(said)].join(' | ') : '(none given)'}${none.length ? `\n  commits with no Rules: line: ${none.join(' ')}` : ''}`;
}

/* What the last call the plan gate let through goes on without, in words ('' for nothing): the hook says it beside the call. */
export const wentOn = { line: '' };

// every verdict goes to the refusal ledger (refusals.mjs): a refusal, and a retry of one that changed only its form (§D 28)
export function planGate(session, transcript, repos, call, cwd, sub = false) {
  if (off()) return null;
  const reason = planGateRun(session, transcript, repos, call, cwd, sub);
  const st = load(session), was = JSON.stringify(st.refusals || []);
  // a refusal carries the plan and its open piece, so a piece's refusals are counted at its close (lessonGaps)
  let piece = null;
  if (reason) { const plan = planPath(session); try { const p = openPiece(plan, section(fs.readFileSync(plan, 'utf8'), 'Goal')); if (p) piece = { plan: p.plan, at: p.at }; } catch { /* no plan: no piece */ } }
  note(st, call, reason, Date.now(), undefined, piece);
  if (JSON.stringify(st.refusals) !== was) save(session, st); // a second save only when the ledger's kept refusals moved
  return reason;
}

function planGateRun(session, transcript, repos, call, cwd, sub) {
  let h;
  const st = load(session);
  // what a shell call's repo holds before it runs, so its script's writes are measured from here
  if (call.name === 'Bash' && call.id) { const r = where(shellDir(bareShell(call.input?.command), cwd), repos); if (r) st.pre[call.id] = { ...diffs(r.repo), at: Date.now() }; }
  if (call.name === 'Write' && call.id) {
    const f = call.input?.file_path;
    try { if (f && fs.existsSync(f)) st.measured[call.id] = lineDiff(fs.readFileSync(f, 'utf8'), call.input.content || ''); } catch { /* unreadable: counted whole */ }
  }
  const plan = planPath(session);
  advance(session, transcript, repos, st);
  // (asked before a shell call and before ExitWorktree: no other pushes, commits or removes a tree. One let go is kept as landed, for the size of what comes after)
  for (const t of Object.keys(st.landed || {})) if (fs.existsSync(t)) delete st.landed[t]; // (a new piece of its name)
  for (const t of Object.keys(st.readers || {})) if (!fs.existsSync(t)) delete st.readers[t]; // (who read a tree that is gone read nothing of the next one of its name)
  // (a tree a plan covered and no review is owed for is kept beside them, in `stood`, so what it landed leaves the size too: report cf1c8bff)
  const sized = new Set(Object.keys(st.settled || {}).map((f) => where(f, repos)).filter((w) => w?.worktree && !st.landed?.[w.repo]).map((w) => w.repo));
  if (call.name === 'Bash' || call.name === 'ExitWorktree') for (const t of new Set([...Object.keys(st.answers || {}), ...sized])) {
    if (!st.answers?.[t] && !st.stood?.[t] && !fs.existsSync(t)) continue; // (gone before a commit of its own was seen: no git asked at every call after)
    if (landedAway(t, st)) { for (const k of ['answers', 'stood']) if (st[k]) delete st[k][t]; (st.landed ||= {})[t] = true; continue; }
    const own = ownCommit(t); if (own && sized.has(t)) (st.stood ||= {})[t] ||= {};
    // (`on`: the commit seen on main while the tree stood; asked once it is gone, a later edit of the same lines would hide it. `open`: work uncommitted over
    // the last commit at the last look is a later piece's, and no commit says it landed; asked afresh at each call, so a file since removed holds nothing back)
    const kept = [st.answers?.[t], st.stood?.[t]].filter(Boolean);
    if (own) for (const a of kept) a.own = own;
    if (!kept.some((a) => a.own) || !fs.existsSync(t)) continue;
    const open = holds(t, LOOSE)?.length !== 0; // (a tree git cannot read counts as holding some)
    for (const a of kept) { a.open = open; if (!own && !open && a.own && a.on !== a.own && merged(t, a.own, 'origin/main')) a.on = a.own; }
  }
  const away = intoMain(st, call, cwd, repos, session) || strayWorktree(call, cwd, repos);
  if (away) { if (call.id) { st.denied.push(call.id); delete st.pre[call.id]; } save(session, st); return away; }
  const planText = fs.existsSync(plan) ? fs.readFileSync(plan, 'utf8') : null;
  // a piece past its appetite starts no new run (an agent, a worktree) until its plan says land or park (§D 28)
  // a run already started (counted, reviewing, in a round) is judged again only when the hook sees it twice: never refused
  const begun = call.id && (st.counted[call.id] || st.reviewing.some((r) => r.id === call.id) || Object.values(st.rounds).some((r) => r.ids.includes(call.id)));
  const spent = !sub && planText !== null ? appetiteSpent(planText, plan) : '';
  // (a worktree made by hand counts where it is made: one in a scratch repo is no new run here)
  const starts = !begun && (!madeByHand(call) || addsWorktree(call, cwd, repos));
  if (spent && starts && spawns(call)) { if (call.id) { st.denied.push(call.id); delete st.pre[call.id]; unheld(st, call.id); } save(session, st); return spent; }
  // a branch holding too many unlanded commits: nothing that builds starts until it lands (§D 28, report bdaeed5f), from an
  // agent of this session too. bin/worktree refuses its own (capRefusal), which alone knows a folder it reopens
  const full = starts && builds(call) ? repos.map((r) => overFronts(r, session)[0]).find(Boolean) : null;
  if (full) { if (call.id) { st.denied.push(call.id); delete st.pre[call.id]; } save(session, st); return overSaid(full); }
  // a third review of one tree waits for its root cause and its class, a later one for its outcome and its approach too (the call may be in the transcript already, judged the same way)
  if (!sub && isReview(call)) {
    const was = call.id && st.held[call.id];
    const counted = call.id && Object.values(st.rounds).some((r) => r.ids.includes(call.id));
    const sigs = {}, msg = counted || was ? '' : messageOf(transcript, call.id), trees = was || counted ? [] : reviewedTrees(st, call, repos, sigs);
    const held = was || (counted ? null : noRound(st, call, trees, msg, sigs, session));
    if (held) { if (call.id) { st.denied.push(call.id); unheld(st, call.id); } save(session, st); return held.why || rootCause(held.trees); }
  }
  // a fix brief after a tree's second review round names every reader of the fact (report 06c3bbee)
  if (!sub && fixBrief(call)) { const held = classless(st, call, reviewedTrees(st, call, repos, {}, true)); if (held.length) { if (call.id) st.denied.push(call.id); save(session, st); return classNeeded(held); } }
  // the repos the work is in: those its files are in, and the one this call writes
  // the repos whose check the plan needs: the session's own work, never an agent's tree it left to the agent
  // the open work, asked of git only for a call that writes a repo (or may: an inline script): a read never pays for it
  const live = writes(call, cwd).some((f) => where(f, repos)) || (call.name === 'Bash' && inlineScript(call.input?.command)) ? openWork(st, repos) : st.total;
  const work = [...new Set([...Object.keys(sessionsOwn(st, live, repos).files), ...writes(call, cwd).filter((f) => !sub || !agentsTree(st, f, repos))].map((f) => where(f, repos)?.repo).filter(Boolean))];
  // the trees asked their check: those this call names as written, each other at its own next write (one finished and waiting
  // its turn held a two-line edit elsewhere for 23 minutes); all of them where an inline script may write unnamed
  const into = writes(call, cwd).map((f) => where(f, repos)?.repo), asked = into.some(Boolean) && !(call.name === 'Bash' && inlineScript(call.input?.command)) ? work.filter((r) => into.includes(r)) : work;
  // the toolkit tree this call works in, before any other the session works in: a counter its branch adds is counted there
  const tree = [...writes(call, cwd), ...(call.name === 'Bash' ? [shellDir(bareShell(call.input?.command), cwd)] : [])].map((f) => where(f, repos)?.repo).find(isToolkit) || work.find(isToolkit);
  const keep = {}, gaps = planText !== null ? planGaps(planText, sub ? { ...st, sub } : st, asked, fs.statSync(plan).mtimeMs, plan, keep, tree) : null;
  const planned = gaps !== null && !gaps.length;
  wentOn.line = (planned && keep.late) || '';
  delete keep.late; // (said once, never kept with the piece)
  if (planned) keepPromise(plan, keep);
  inherit(st, session, repos, cwd);
  // a push carries the work out of reach of the review: unreviewed full-size work stays home
  const sent = call.name === 'Bash' && isPush(call.input?.command) ? pushRepos(call.input.command, cwd, repos) : [];
  for (const repo of sent) {
    // only the pushed repos' work, each on its own: unreviewed work elsewhere does not hold this one back
    // another session's unreviewed work left uncommitted in this repo is measured with this one's, and named
    const all = plus(plus(st.since, st.unread), st.inherited);
    const files = Object.fromEntries(Object.entries(all.files).filter(([f]) => repo && where(f, repos)?.repo === repo));
    const s = size({ files, wide: all.wide.filter((f) => files[f] !== undefined) });
    const why = s.full ? `${s.why.join(', ')} changed since the last independent review` : st.reviewing.length ? 'a review is still running' : '';
    if (why) {
      if (call.id) { st.denied.push(call.id); delete st.pre[call.id]; }
      save(session, st);
      // what the next review must cover: the edits since the last one credited (a review is credited when launched)
      const since = Object.entries(files).sort((a, b) => b[1] - a[1]).map(([f, n]) => `${path.relative(repo, f)} (${n})`);
      const list = s.full ? ` Changed since the last review${reviewedAt(st, repo, repos) ? ` (launched ${reviewedAt(st, repo, repos).slice(0, 16).replace('T', ' ')})` : ''}, lines: ${since.slice(0, 10).join(', ')}${since.length > 10 ? ` and ${since.length - 10} more` : ''}.` : '';
      return `Not pushed: ${why}, and full-size work is reviewed once per batch, before it leaves the machine (toolkit-standard §D 13).${list} ${s.full ? `Run the checks, then fresh read-only reviewers (Explore, never a fork, "review" in the description) on the diff (${reviewDiff(repo, repos)}) and the plan at ${planPath(session)}, one area each, each also asked for the exit sweep's hacks and loose ends (toolkit-standard §D 28), which a diff alone hides. Fix what is real, Mediums and Lows too (or name them under Open: with what blocks them); repeat until no new High, then push. End with "Measure:" (before → after), "Toolkit:", "Open:" and "Docs:" lines.${rulesBrief(repo, Object.keys(files), repos)}${isToolkit(repo) ? movesBrief(plan, section(planText || '', 'Measure')) : ''}${principlesBrief()}` : 'Wait for its report, fix what is real, then push.'}${rootNote(st, repo)}${theirs(st, session)}${compound(call)}`;
    }
  }
  for (const repo of sent) {
    // the review that lets this repo's work through answered every principle (the person, 2026-12-23)
    const said = st.principles?.[repo], list = principleList();
    const gaps = said ? principleGaps(said.got, { trees: [repo], stages: openStages(planText, plan) }, list) : [], hunt = said?.hunt ? huntOwed(said.hunt, repo) : '';
    if (said && (gaps.length || !list.length || hunt)) {
      const two = isToolkit(repo) ? owing(st, shipsAlone(call.input.command, cwd, repos, st)) : [];
      if (call.id) { st.denied.push(call.id); delete st.pre[call.id]; }
      save(session, st);
      if (list.length && !gaps.length) return `Not pushed: ${hunt}`;
      return list.length ? `Not pushed: the review of ${repo} answered ${list.length - gaps.length} of the ${list.length} principles (toolkit-standard §D 0):\n${gaps.map((g) => `  ${g.id} · ${g.name}: ${g.why}`).join('\n')}\nAsk its reviewer again (SendMessage), or a fresh one whose prompt names it, for these alone, then push. Each answer is a line of its own, its paths from ${repo} or whole: ${ANSWER}. One not met is fixed first, or a report is opened for it, from that repo: ${REPORT_HOW}${two.length ? `\nNor these two, of the reviewer of ${owers(st, shipsAlone(call.input.command, cwd, repos, st))}, each at a file:line the change touched (${NOTHING}):\n${setQuestions(two)}` : ''}${hunt && `\nAnd ${hunt}`}` : `Not pushed: ${NO_LIST}`;
    }
  }
  if (sent.some(isToolkit)) {
    // the piece's own promise is judged here as at its close; one closed was judged there
    const piece = !sub && planText !== null && pieceOf(plan), goal = piece ? section(planText, 'Goal') : '';
    const owed = piece ? movesOwed(plan, { text: planText, measure: section(planText, 'Measure'), budget: section(planText, 'Budget'), landed: LANDED.test(goal) && outcomeLines(goal) !== piece.outcomes, root: sent.find(isToolkit) }) : [];
    if (owed.length) {
      if (call.id) { st.denied.push(call.id); delete st.pre[call.id]; }
      save(session, st);
      return `Not pushed: the plan at ${plan} owes ${owed.join('; ')} (toolkit-standard §D 13).`;
    }
    const alone = shipsAlone(call.input.command, cwd, repos, st), left = owing(st, alone);
    if (call.id && !left.length) (st.pushes ||= {})[call.id] = { repo: sent[0] || '', alone: !!alone }; // as judged before it ran: after it, the tree may be gone (the first repo alone: whether a second push went through the call's one result does not say, so its lines wait on)
    if (left.length) {
      if (call.id) { st.denied.push(call.id); delete st.pre[call.id]; }
      save(session, st);
      return `Not pushed: the review answered no ${left.map((k) => `"${k}:"`).join(' and no ')} line naming a file:line that is a line the change touched (${NOTHING}; toolkit-standard §D 0). Ask the reviewer of ${owers(st, alone)} again (SendMessage), or a fresh one whose prompt names it, then push:\n${setQuestions(left)}`;
    }
  }
  if (planned) {
    // the plan covers the work counted so far, this call's lines too: once landed, they leave the size
    settle(st, Object.keys(st.total.files));
    if (!(call.id && st.counted[call.id])) for (const f of writes(call, cwd)) if (where(f, repos)) st.settled[where(f, repos).file] = Math.max(st.settled[where(f, repos).file] || 0, (st.total.files[where(f, repos).file] || 0) + changed(call, st.measured));
    save(session, st); return null;
  }
  // the call may already be in the transcript (it is written before its hook runs): then it is counted, and judged as it stands
  const pending = { ...st, total: plus(live, st.inherited), since: empty(), docs: [...st.docs] };
  const already = call.id && st.counted[call.id];
  // an inline script (python, node, … fed a heredoc, -c or -e) writes what its code opens, which no reading of the
  // command sees: it is counted once it ran (scriptWrites), so the call that crossed the line passed. The next one in a
  // repo is held while the work counted so far is full-size and unplanned (2026-12-02: a session built two features
  // through python heredocs and was never asked for a plan; only the Stop review fired). A heredoc is read in the raw
  // command, since bareShell drops it whole. Judged on the session's own counted work, never lines inherited from
  // other sessions, so a fresh session's first `| python3 -c` parse is never held. A subagent's script is not held: its
  // writes are counted once it ran, as before.
  const inline = call.name === 'Bash' && !sub && inlineScript(call.input?.command) && !!where(shellDir(bareShell(call.input?.command), cwd), repos);
  const found = already || add(pending, call, cwd, repos, sub).length > 0;
  if (!found && !inline) { save(session, st); return null; }
  // a subagent writing a worktree is the agent's own work, gated when its branch lands
  // (a file outside every repo, a scratch file, is nobody's work: it never makes the call the session's)
  if (sub && writes(call, cwd).every((f) => { const w = where(f, repos); return !w || (w.worktree && !(st.ownTrees || []).includes(w.repo)); })) { save(session, st); return null; }
  const s = size(sessionsOwn(pending, found ? pending.total : live, repos));
  if (!s.full) { save(session, st); return null; }
  if (call.id) { st.denied.push(call.id); delete st.pre[call.id]; if (st.counted[call.id]) uncount(st, call.id); } // a refused call never ran, so it never counts
  save(session, st);
  // the session's own, never an agent's tree: those this call writes, those in a worktree still open and those not committed
  const own = Object.keys(sessionsOwn(pending, pending.total, repos).files), writing = writes(call, cwd).map((f) => where(f, repos)?.file), loose = dirty(own);
  const files = own.filter((f) => writing.includes(f) || (fs.existsSync(f) && (where(f, repos)?.worktree || loose[f])));
  // counted only for an ask that has no moves: line to go on: a line that names a wrong number is told it in the gap
  const today = tree && !sub && (!gaps || gaps.some((g) => g.includes(SHAPE))) ? counter.run(tree) : null;
  return `This work is full-size (${s.why.join(', ')}), so it is planned before it is built (toolkit-standard §D 13).${theirs(st, session)} ${gaps ? `The plan at ${plan} lacks ${gaps.join(' and ')}; complete it` : `Write the plan to ${plan}`}, then retry this call. Sections, each a heading:\n`
    + `  ## Aim — the main goal this work serves, as agreed with the person, kept as it is from piece to piece unless they agree to change it: what every Goal and course is held to\n`
    + `  ## Goal — what done means, in plain words; in a staged plan, a \"Stage: Sx\" line naming the stage it moves\n`
    + `  ## Measure — "before:" the goal measured end to end, before any part is built: the command that runs the whole path and what it said (a count, a pass rate); the parts are chosen from what it shows, and the work ends by running it again\n`
    + (today ? `    and "moves: <id> to <n>", the principles' numbers this piece lowers, or "moves: none — <why>" (what each counts: node ${SHOWN}/tools/toolkit-check/principles.mjs). Today: ${numbers(today)}\n` : '')
    + (files.length ? `  (who reads the files it touches, for Claims: node ${SHOWN}/tools/claude-hooks/impact.mjs ${files.map((f) => JSON.stringify(f)).join(' ')})\n` : '')
    + `  ## Claims — what the result rests on, checked or only believed, and what nearby is broken and left (named, with why)\n`
    + (tree && !sub ? `    and ${READER_LINE}: what this piece reads, and the function that reads it now\n` : '')
    + `  ## Budget — "appetite:" what the piece may spend (time, review rounds, usage %) before it is split, parked or killed, never extended (§D 28)\n`
    + `Then tell the user the plan in a few lines and carry on: it is the work's contract, not a request for approval.${compound(call)}`
    + (asked.some((r) => !st.checkedAt?.[r] && fs.existsSync(path.join(r, 'bin', 'check'))) && (h = holder({ first: true })) ? `\nbin/check waits for the measuring lock, now held by ${describe(h)}.` : '');
}

/* A closed piece of work: its window empties; its plan is kept for the next piece, which reviews it first, and put
   aside only once it says Status: done. */
function close(session, st, keepSince = false) {
  if (!keepSince) { unread(st, st.since); st.since = empty(); }
  st.total = empty(); st.docs = []; st.settled = {};
  st.checks = {}; st.checkedAt = {}; st.firstEdit = {}; // the next piece of work runs its own check
  st.closedAt = new Date().toISOString();
  // the plan outlives a piece of work: it is put aside only once it says its whole goal is met (Status: done), so
  // each piece reviews and re-measures the same plan rather than starting a blank one (14 Nov)
  const plan = planPath(session);
  // every piece close ends its appetite clock, so the next piece starts its own (§D 28)
  try { if (fs.existsSync(plan)) pieceEnd(fs.readFileSync(plan, 'utf8'), plan); } catch { /* unreadable: the clock stays open */ }
  try { if (fs.existsSync(plan) && planDone(fs.readFileSync(plan, 'utf8'))) fs.renameSync(plan, plan.replace(/\.md$/, `-${Date.now()}.done.md`)); } catch { /* left in place: it still holds */ }
}
/* What goes with every prompt of a session whose plan is open (hooks.mjs brief): the Aim's lines that carry the agreed
   method (a line opening with method, execution, exits or success and a colon or a bracket, whole, and the body of an
   Aim sub-heading so named), then the head's Rulings section, each ruling whole (a top-level item with the lines under
   it), the whole within PROMPT_PLAN_CHARS, its own hook string (hooks.mjs brief) under Claude Code's 10,000
   characters a string: the Aim first, then the rulings newest first by their stamp, those that do
   not fit left out, and what is left out is named with where to read it. A plan read only at the start and a
   compaction let a mid-run ask be answered from chat alone: the Aim's agreed execution strategy was missed and a fresh
   one proposed (the person, 2026-12-18). Null where the plan is done or holds neither. */
export const PROMPT_PLAN_CHARS = 4000; // (2026-12-24, 98104b9d: a prompt hands over what changed, and the plan is in the context already)
export const PROMPT_PLAN_ASK = 'Before answering, check the ask against these; name the ruling or Aim line it falls under, or say it is new.';
const METHOD_WORD = '(?:method|execution|exits|success)';
const METHOD_LINE = new RegExp(`^[\\s>*_\`+-]*(?:\\d+[.)]\\s*)?[*_\`]*${METHOD_WORD}[*_\`]*\\s*[:(]`, 'i');
const METHOD_HEAD = new RegExp(`^#+\\s*[*_\`]*${METHOD_WORD}\\b`, 'i');
// a ruling's stamp, "2026-12-18 11:45" at its start, after the item's marker (a "≤" before the time kept out), or ''
// where it has none, a date later in the line included: the oldest (review of a31c1596)
const stamp = (l) => { const m = l.match(/^[\s>*_`+\-|]*(?:\d+[.)]\s*)?[*_`]*(\d{4}-\d{2}-\d{2})(?:[ T,]+[≤<~]?\s*(\d{1,2}:\d{2}))?/); return m ? `${m[1]} ${(m[2] || '').padStart(5, '0')}` : ''; };
// a ruling is a list item with every line under it that opens no item: indented, or wrapped at the margin; a table
// row and a heading are each their own
function rulingsOf(head) {
  const rulings = [];
  for (const l of section(head, 'Rulings').split('\n').filter((x) => x.trim())) {
    if (rulings.length && !/^(([-*+]|\d+[.)])\s|\s*\||#)/.test(l)) rulings.at(-1).push(l); else rulings.push([l]);
  }
  return rulings;
}
/* The head's rulings that name a front (its worktree's name, as a whole word), each whole with its dated sub-lines:
   said at the first call in that worktree (hooks.mjs edit), once an agent and a context, and again when one of them changes. A parked front
   reopened in the session that parked it ran 25 minutes on an approach its ruling's sub-line had taken back
   (report bd85ff2b). Null where the plan is done or none names it. */
const FRONT_RULINGS_CHARS = 3000; // (2026-12-24, 98104b9d: carried by every worktree's first call, in each context)
export function frontRulings(text, name, plan) {
  if (!text || planDone(text)) return null;
  // its branch's name too (worktree-<name>), in any case or emphasis; never a longer name or a file's
  const named = new RegExp(`(?<![a-z0-9-])(?:worktree-)?${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z0-9-]|\\.\\w)`, 'i');
  const hits = rulingsOf(headText(text)).filter((r) => named.test(r.join('\n')));
  if (!hits.length) return null;
  let used = 0;
  const kept = hits.filter((r) => { const n = r.join('\n').length + 1; if (used + n > FRONT_RULINGS_CHARS) return false; used += n; return true; });
  const left = hits.length - kept.length;
  return [`The plan's rulings that name ${name} (${plan}). A dated line under a ruling replaces what it says above: check that this change follows the latest.`, ...kept.flat(),
    ...(left ? [`… ${left} more too long to show here: search the plan's Rulings for ${name} and read them before going on.`] : [])].join('\n');
}
export function planBrief(text, plan) {
  const cap = PROMPT_PLAN_CHARS;
  if (!text || planDone(text)) return null;
  const head = headText(text);
  let sub = false;
  const aim = section(head, 'Aim').split('\n').filter((l) => {
    if (/^#+\s/.test(l)) sub = METHOD_HEAD.test(l);
    return l.trim() && (sub || METHOD_LINE.test(l));
  }).map((l) => [l]);
  const rulings = rulingsOf(head);
  if (!aim.length && !rulings.length) return null;
  const lead = [PROMPT_PLAN_ASK, `From the plan at ${plan}:`];
  const len = (e) => e.join('\n').length + 1;
  // the labels and the closing note are counted before any entry, so the whole stays within the cap
  const note = (a, r) => `… not shown: ${[a && `${a} of the Aim's method lines`, r && `${r} of the rulings that did not fit`].filter(Boolean).join(' and ')}; read them in ${plan} before answering.`;
  let used = len(lead) + len(['Aim (its method lines):', 'Rulings:']) + len([note(aim.length, rulings.length)]);
  const kept = new Set();
  const order = [...aim, ...rulings.map((e, i) => ({ e, i })).sort((x, y) => stamp(y.e[0]).localeCompare(stamp(x.e[0])) || x.i - y.i).map((x) => x.e)];
  for (const e of order) if (used + len(e) <= cap) { kept.add(e); used += len(e); }
  const shown = (list, label) => { const k = list.filter((e) => kept.has(e)); return k.length ? [label, ...k.flat()] : []; };
  const out = [...lead, ...shown(aim, 'Aim (its method lines):'), ...shown(rulings, 'Rulings:')];
  const leftA = aim.filter((e) => !kept.has(e)).length, leftR = rulings.filter((e) => !kept.has(e)).length;
  if (leftA || leftR) out.push(note(leftA, leftR));
  return out.join('\n') + '\n';
}
/* The same, once already handed over in this context and unchanged: one line pointing back at it. */
export const planBriefAgain = (plan) => `${PROMPT_PLAN_ASK} The plan's Aim method lines and Rulings were handed over earlier in this context, unchanged since (${plan}).\n`;
/* A notice the harness hands in as a prompt (a background task's result, an agent's or a teammate's message, a
   reminder, a local command's output): a result, never an ask. */
const NOTICE = /^\s*<(teammate-message|local-command-(stdout|stderr|caveat)|bash-(input|stdout|stderr))>?/;
export const machinePrompt = (text) => SYSTEM.test(String(text || '')) || NOTICE.test(String(text || ''));

// a plan that measured its piece again: an "after:" line under Measure, written since the piece began
const remeasured = (text) => /^\W*after\W*:[ \t*_`"(-]*[a-z0-9]/im.test(section(text, 'Measure'));
// and the course re-assessed from it: a "course:" line under Goal, what the measure says of the direction (kept, corrected, why)
const reassessed = (text) => /^\W*course\W*:[ \t*_`"(-]*[a-z0-9]/im.test(section(text, 'Goal'));
// and the piece's outcome, one of four (§D 28): landed, split into pieces, parked with its fix and what reopens it, or killed
// a list of choices (land | park, land, park) is no outcome; an outcome followed by its why (land, waits on F4) is one;
// a park counts only with its plan back, PARK_SHAPE: a bare park, or one with only a why, is no outcome
export const PARK_SHAPE = 'outcome: park — fix: <approach>; reopens: <what frees it>';
const PARKS = String.raw`(?:park|parked)(?=[ \t*_\x60"]*[—–:,-]?[ \t]*fix\W*:[ \t]*[^;\s][^;\n]*;[ \t]*reopens\W*:[ \t]*\S)`;
const outcomeOf = (words) => new RegExp(String.raw`^\W*outcome\W*:[ \t*_\x60"]*(${words}|${PARKS})(?![-\w])(?!\s*[|/])(?!\s*,\s*(?:land|landed|split|park|parked|kill|killed)\b)`, 'im');
export const OUTCOME = outcomeOf('land|landed|split|kill|killed');
// an outcome line that parks without PARK_SHAPE: refused, naming the shape it wants
const BARE_PARK = /^\W*outcome\W*:[ \t*_`"]*park(?:ed)?(?![-\w])/im;
export const parkGap = (goal) => BARE_PARK.test(goal) && !OUTCOME.test(goal) ? `its "outcome:" line parks with no plan to come back: write it as "${PARK_SHAPE}" (§D 28)` : '';
const concluded = (text) => OUTCOME.test(section(text, 'Goal'));
export const APPETITE = /^\W*appetite\W*:[ \t*_`"(-]*[a-z0-9]/im;
// an outcome that settles a piece past its appetite or its review cap: it lands or it parks, never extended (§D 28)
export const SETTLED = outcomeOf('land|landed');
const LANDED = /^\W*outcome\W*:[ \t*_`"]*land(?:ed)?(?![-\w])/im;
// a call that starts a new run: an agent, a workflow of them, or a worktree
const WORKTREE_RUN = /(^|[\n;&|(]\s*)(?:[^\s;&|()]*\/)?bin\/worktree(?![\w.-])/;
const AGENTS = new Set(['Agent', 'Task', 'Workflow']);
const madeByHand = (c) => c.name === 'Bash' && WT_ADD.test(bareShell(c.input?.command || ''));
const spawns = (c) => AGENTS.has(c.name) || madeByHand(c) || (c.name === 'Bash' && WORKTREE_RUN.test(bareShell(c.input?.command || '')));
// of those, the ones that build: an agent of a kind that writes no file (Claude Code's own list) reads, reviews or looks up
const READERS = new Set([...ONLY_READ, 'claude-code-guide', 'web-fetch']);
const builds = (c) => madeByHand(c) || (AGENTS.has(c.name) && !READERS.has(c.input?.subagent_type) && !isReview(c));
/* Piece appetite (§D 28): once the Budget's appetite duration is spent, timed from the piece's start record
   (stages.mjs pieceStart), the piece starts no new run until its Goal's outcome says land or park; a run already
   started and every edit go on, so the work in hand finishes. '' while within it, settled, done or untimed. */
export function appetiteSpent(text, plan, now = Date.now()) {
  if (planDone(text)) return '';
  const budget = section(text, 'Budget'), piece = pieceStart(text, plan, section(text, 'Goal'), budget, now), ms = appetiteMs(budget);
  if (!piece || now - piece.at <= ms || settled(text, plan)) return '';
  return `Appetite spent: this piece passed its Budget's appetite (${Math.round((now - piece.at) / 60000)} of ${Math.round(ms / 60000)} min, §D 28), so it starts no new agent or worktree until the plan at ${plan} has an "outcome:" line under Goal saying land or park ("${PARK_SHAPE}").${earlierOutcome(text, plan)}`;
}
/* The Goal's outcome says land or park for this piece: an outcome line the open piece's start record already saw is an
   earlier piece's. A plan with no appetite keeps no start record, so any land or park outcome counts there. */
export function settled(text, plan) {
  const goal = section(text, 'Goal');
  if (!SETTLED.test(goal)) return false;
  const piece = openPiece(plan, goal);
  return !piece || outcomeLines(goal) !== piece.outcomes;
}
/* An outcome that says land or park and still settles nothing is an earlier piece's: a refusal that asks for the line
   without saying so names one the reader can see is there (report b0a5d041). '' when there is none, or it settles. */
const earlierOutcome = (text, plan) => (text && SETTLED.test(section(text, 'Goal')) && !settled(text, plan)
  ? ' The one there was written before this piece began, so it does not count: write this piece\'s own, in new words.' : '');
export const reviewCap = (trees) => `Review cap: ${shown(trees)} had its Root-cause round, so no further review until the plan's "outcome:" line under Goal says land or park ("${PARK_SHAPE}"); fix in place the findings that move the measure and file the rest with bin/report open (§D 28). ${NEW_PIECE.trim()}`;

/* Plans other sessions left open (no Status: done), oldest first: each is taken up, revised or marked done. */
export function openPlans(session, dir = stateDir()) {
  let names = [];
  try { names = fs.readdirSync(dir); } catch { return []; }
  return names.filter((f) => /^toolkit-plan-.+\.md$/.test(f) && !f.endsWith('.done.md') && f !== path.basename(planPath(session)))
    .map((f) => { const p = path.join(dir, f); try { const text = fs.readFileSync(p, 'utf8'); return planDone(text) ? null : { path: p, at: fs.statSync(p).mtime, title: (text.match(/^#\s+(.+)$/m) || [])[1] || f }; } catch { return null; } })
    .filter((p) => p && inFlight(p.at)).map((p) => ({ ...p, live: live(p.path, dir) })).sort((a, b) => a.at - b.at);
}
// a plan whose session wrote its state within the hour may be in use there: it is listed, marked, never offered to move
const live = (plan, dir) => { const id = path.basename(plan).replace(/^toolkit-plan-|\.md$/g, ''); try { return Date.now() - fs.statSync(path.join(dir, `toolkit-gates-${id}.json`)).mtimeMs < LIVE_FOR; } catch { return false; } };
const LIVE_FOR = 3600 * 1000; // "within the hour" (the line above): chosen, no measure recorded
// a file system that keeps mtimes to the second can stamp a write just after an edit as before it
const SLACK = 2000;


/* Stop: work a review closed ends with the toolkit question answered and what
   stays open named. A turn's end never demands a review: it is owed once per
   batch, before the work leaves the machine, and the push gate asks for it. */
export function stopGate(session, transcript, repos, lastMessage, cwd = process.cwd(), stopHookActive = false) {
  if (off()) return null;
  const st = advance(session, transcript, repos);
  // what other sessions left here, so a review launched next clears it with this session's (advance)
  inherit(st, session, repos, cwd);
  // a review still running has not closed the work: launching one is not finishing (28 Oct, the gate's first run)
  if (st.owed && !st.reviewing.length) {
    const stale = staleDocs(st, repos);
    const missing = ['Measure', 'Toolkit', 'Open', ...(stale.length ? ['Docs'] : [])].filter((k) => !new RegExp(`^\\W*${k}\\W*:`, 'im').test(lastMessage || ''));
    if (missing.length) {
      carry(session, st); save(session, st);
      return `Reviewed full-size work ends with ${missing.map((k) => `a line starting "${k}:"`).join(' and ')} (§D 13): `
        + `"Measure:" the plan's end-to-end measure, before → after, run again now; `
        + `"Toolkit:" what goes back to the toolkit, or "nothing"; "Open:" what is left and why, or "nothing"`
        + (stale.length ? `; "Docs:" whether each of these READMEs is updated or still right: ${stale.join(', ')}` : '') + '.';
    }
    // the plan stays: this piece's measure is written into it, and its goal reviewed, before the piece closes
    const plan = planPath(session);
    const began = Math.min(...Object.values(st.firstEdit || {}).map((t) => Date.parse(t)).filter(Number.isFinite));
    let text = null, changed = 0;
    try { text = fs.readFileSync(plan, 'utf8'); changed = fs.statSync(plan).mtimeMs; } catch { /* no plan: nothing to update */ }
    // a staged plan's piece says what it moved of its stage's Exit, and three that moved nothing replan (§D 28)
    // and a piece that closes on evidence of a mistake that would repeat writes its lesson to its home (§D 28, Bounded work)
    const goal = text !== null ? section(text, 'Goal') : '';
    const owes = text === null ? [] : [...(!planDone(text) ? progressGaps(text, goal, plan) : []), ...lessonGaps(st, text, goal, openPiece(plan, goal), { session }), ...movesOwed(plan, { text, measure: section(text, 'Measure'), budget: section(text, 'Budget'), landed: LANDED.test(goal), said: lastMessage || '', root: Object.keys(st.firstEdit || {}).find(isToolkit) })];
    if (text !== null && (!remeasured(text) || (!planDone(text) && !reassessed(text)) || !concluded(text) || (Number.isFinite(began) && changed + SLACK < began))) {
      carry(session, st); save(session, st);
      if (remeasured(text) && !concluded(text) && parkGap(goal)) return `The plan at ${plan} ${parkGap(goal)}. Then end again with the "Measure:", "Toolkit:", "Open:" and "Docs:" lines.`;
      if (planDone(text) && remeasured(text) && !concluded(text)) return `The plan at ${plan} is marked done but says no outcome: add an "outcome:" line under Goal, one of land, split, park ("${PARK_SHAPE}") or kill (§D 28). Then end again with the "Measure:", "Toolkit:", "Open:" and "Docs:" lines.`;
      return `The plan at ${plan} stays open after this piece (§D 13): measure again and write it under Measure as an "after:" line (the command and what it said now); then re-assess the course from it against the Aim and write a "course:" line under Goal (what the measure says of the direction toward the Aim: kept or corrected, and why), and an \"outcome:\" line under Goal, one of land, split, park (\"${PARK_SHAPE}\") or kill (§D 28); update the Goal to match (what is done, what changed, what is next); mark it "Status: done" only when the whole goal is met. Then end again with the "Measure:", "Toolkit:", "Open:" and "Docs:" lines.` + (owes.length ? ` It also owes ${owes.join('; ')}.` : '');
    }
    if (owes.length) { carry(session, st); save(session, st); return `The plan at ${plan} owes ${owes.join('; ')}. Then end again.`; }
    if (text !== null && !planDone(text)) logProgress(text, section(text, 'Goal'), plan);
    // the work is closed: the next full-size piece reviews the kept plan before it starts
    st.owed = false; close(session, st);
  }
  // small work that is committed closes its piece, so a day of small fixes never adds up to a plan; its lines stay in the
  // review window, since committed is not shipped: they leave it on a review or a push that went through (record)
  if (!size(st.since).full && Object.keys(st.since.files).length && !Object.keys(dirty(Object.keys(st.since.files))).length) close(session, st, true);
  // after any close, so closed work is not handed on as unreviewed
  carry(session, st);
  save(session, st);
  // a report this session claimed and neither settled nor released (reports.mjs, §D 8): once a turn
  // loaded here, inside a try: a broken reports.mjs costs this note, never the gates (require of an ES module, Node 22.12+)
  if (stopHookActive) return null;
  try { return createRequire(import.meta.url)('./reports.mjs').claimNote(session, HERE); } catch (e) { process.stderr.write(`toolkit gates: the claim check (reports.mjs) did not run: ${String(e?.message ?? e).split('\n')[0]}\n`); return null; }
}
