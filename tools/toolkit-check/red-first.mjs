#!/usr/bin/env node
/*
 * Every fix has a case that was red before it (toolkit-standard §D 0). A fix is a commit that settles a report (its
 * `Report:` trailer, read by reports.mjs); its red run is a record in red-cases/, written only after the run.
 *
 *   node tools/toolkit-check/red-first.mjs                 each fix with no red run on record
 *   node tools/toolkit-check/red-first.mjs --count [--items] [--root <dir>]   how many have none, of all
 *   node tools/toolkit-check/red-first.mjs --prove <commit> --test <file> --case "<its name>"   runs the case, writes the record
 *       --report <id>                                    that report's record alone, where a commit settles several
 *       --report <id> --from <later commit>              the case is that commit's, for a fix whose own tests cannot show it
 *       --reversed <later commit> --own "<its case>"     the fix's case was turned round there, in the same test
 *       --code <file>                                    the fix is in this file, which lies among the tests: a judge they judge
 *
 * --prove puts the commit's tests and fixtures on the code before it, in a copy, where the test must fail naming the
 * case (one that dies before the case proves nothing), then runs the test at the commit, where it must pass. The record
 * may be amended into the fix or follow it: a fix is known by its report and its author date. A squash, or a pick that sets
 * the date anew, leaves the record's date on no fix: it then stands for one, the first later fix of that report whose own
 * tests hold the case.
 * --from puts the later commit's one test, with the fixtures it reads, on the code before the fix and at the fix, and reads that case alone: red, then
 * passed. A case that dies on something the old code has not (an export, a module) shows no behaviour and is refused, so it
 * asks through what the old code had. The record says which commit the case came from.
 * --reversed runs both sides of the later commit: the fix's case passed before it and is red at it, and its own case was red
 * before it and passes at it. The record keeps that own case, and it is the one a test must hold today.
 * --code leaves that one file, changed by the commit, as it was before the fix, where a file among the tests is otherwise the
 * commit's own on both sides (report 84c85109). It is never the test that holds the case, nor a fixture; the record names it.
 * A record counts under its own name alone, <report>@<its at>.json: one that says inside it is another fix's stands for neither, and the list names it.
 * The count reads the record and that a test still holds the case; it reruns nothing, so a record written by hand passes
 * it, and so does a case since weakened under its name. A fix that names no report is not seen. A fix of prose alone has
 * no code to test, and one of several commits is proven at those that touch a test.
 * counts less (2026-12-25, E2): a fix whose case a later commit turned round is held by that commit's own case, which the older count cannot read
 * counts less (2026-12-25, E2): a case is found where its quotes are escaped in the test's string, as a run prints it without them
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { counting, countRoot, sayCount } from '../shared/count.mjs';
import { importClosure } from '../shared/import-closure.mjs';
import { readMain } from '../claude-hooks/reports.mjs';
import { DEFAULT_CEILING_MS } from './ceiling.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OWN = 'tools/toolkit-check/red-first.mjs';
/* Where red runs are recorded, and the report one of its files is of (null for any other path): asked by whoever reads
   them by path, as rules-unproved.mjs does. */
export const RECORDS = 'tools/toolkit-check/red-cases';
export const recordOf = (f) => (path.posix.dirname(f) === RECORDS && /^([0-9a-f]{8})@\d+\.json$/.exec(path.posix.basename(f))?.[1]) || null;
const TEST = new RegExp(JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/claude-hooks/loose-ends.json'), 'utf8')).files.test);
const git = (root, ...a) => execFileSync('git', ['-C', root, ...a], { encoding: 'utf8', maxBuffer: 1 << 28 });
const idOf = (report, at) => `${report}@${at}`;
/* The record a file of that name holds, or null where what it says inside is another report or date than its name. */
export const recordIn = (f, text) => {
  let r; try { r = JSON.parse(text); } catch (e) { throw new Error(`the red record ${f} is no JSON: ${e.message}`); }
  return path.posix.basename(f, '.json') === idOf(r?.report, r?.at) ? r : null;
};
/* Whether a record says what ran red: its test, its case and the day. */
export const saysRed = (r) => !!(r.test && r.case && /^20\d\d-\d\d-\d\d$/.test(r.red));
const FIXTURE = /(^|\/)fixtures?\//;
const today = (r) => (r.reversed ? r.reversed.case || '\0' : r.case); // the case a test must still hold: a reversed fix's is the one that turned it round

export function read(root) {
  if (git(root, 'rev-parse', '--is-shallow-repository').trim() === 'true') throw new Error(`${root} has no whole history, so its fixes cannot be read`);
  const { commits, unread } = readMain(root, 'HEAD');
  if (unread || !commits.length) throw new Error(unread || `no commit under ${root} settles a report`);
  const dir = path.join(root, RECORDS), records = new Map(), misfiled = [];
  for (const f of fs.existsSync(dir) ? fs.readdirSync(dir).filter((x) => recordOf(`${RECORDS}/${x}`)) : []) { const r = recordIn(f, fs.readFileSync(path.join(dir, f), 'utf8')); if (r) records.set(idOf(r.report, r.at), r); else misfiled.push(f); }
  const tests = records.size ? git(root, 'ls-files', '-z').split('\0').filter((f) => TEST.test(f) && fs.existsSync(path.join(root, f))).map((f) => fs.readFileSync(path.join(root, f), 'utf8')) : [];
  // the records whose own commit is gone, squashed or dated anew: each goes to one fix, oldest first, so a second fix of a report still needs its own
  const dated = new Set(commits.flatMap((c) => c.ids.map((report) => idOf(report, c.authored))));
  const holdsCase = (c, name) => git(root, 'diff-tree', '-r', '--root', '--no-commit-id', '--name-only', '--no-renames', '--diff-filter=d', '-z', c.sha).split('\0').some((f) => TEST.test(f) && names(git(root, 'show', `${c.sha}:${f}`), name));
  for (const r of [...records.values()].filter((x) => x.case && !dated.has(idOf(x.report, x.at))).sort((a, b) => a.at - b.at)) {
    const c = commits.filter((x) => x.tests && !x.prose && x.ids.includes(r.report) && x.authored >= r.at && !records.has(idOf(r.report, x.authored))).sort((a, b) => a.authored - b.authored).find((x) => holdsCase(x, r.case));
    if (c) records.set(idOf(r.report, c.authored), r);
  }
  const days = new Set(records.size ? git(root, 'log', '--format=%at').split('\n') : []), unknown = (r) => [r.from, r.reversed].some((x) => x && !days.has(String(x.at)));
  const tested = new Set(commits.filter((c) => c.tests && !c.prose).flatMap((c) => c.ids)), items = new Map(), why = [];
  for (const c of commits) for (const report of c.ids) {
    const id = idOf(report, c.authored), r = records.get(id);
    const lack = c.prose || (!c.tests && tested.has(report)) ? '' : !c.tests ? 'changes code and no test' : !r ? 'no red run on record'
      : !saysRed(r) ? 'its record names no test, case or day' : unknown(r) ? 'its record names a later commit by a day no commit was written' : !tests.some((t) => names(t, today(r))) ? `no test holds its case any more: "${today(r)}"` : '';
    if (items.has(id)) continue; // (one commit picked twice into this history)
    items.set(id, { file: OWN, id, bad: lack ? 1 : 0 });
    if (lack) why.push(`${id} (${c.sha}): ${lack}`);
  }
  return { items: [...items.values()], why, misfiled };
}

/* Whether a test's text holds the case a run prints as `name`: as typed, or with its quotes escaped as its string needs. */
const names = (text, name) => text.includes(name) || text.replace(/\\(['"`\\])/g, '$1').includes(name);

/* What a run says of one case: 'red' where a line that is no pass names it, 'green' where only a pass does, else ''. A
   suite prints the line of code it died at, ok('…, which is neither. */
function saidOf(out, name) {
  const lines = out.split('\n').filter((l) => l.includes(name));
  return lines.some((l) => !/^\s*(ok\b|✔|PASS\b)/.test(l)) ? 'red' : lines.some((l) => /^\s*(ok|✔|PASS)[\s:]/.test(l)) ? 'green' : '';
}
/* What the old code has not, named: a missing name, never a behaviour. A file or a property not there can be the fault itself, so those are not refused.
   (a name nothing declares can be the fault too, `x is not defined` thrown by the old code itself: refused with the rest, as a run cannot tell whose name it is, and that fix then needs a case that asks what the reader of it got) */
const LACKS = /is not a function|is not defined|is not a constructor|does not provide an export named|ERR_MODULE_NOT_FOUND|MODULE_NOT_FOUND|ERR_PACKAGE_PATH_NOT_EXPORTED/;
const tail = (out) => out.trim().split('\n').slice(-12).join('\n');
/* A test at a commit and the fixtures it reads there, straight or through another, imported or its file named to be read: what a test stands on, never the code it judges. */
const withFixtures = (root, sha, test) => {
  const at = new Set(git(root, 'ls-tree', '-r', '--name-only', sha).split('\n')), name = (f) => path.relative(root, f), ours = (f) => at.has(name(f)) && (name(f) === test || FIXTURE.test(name(f)));
  const read = (f) => git(root, 'show', `${sha}:${name(f)}`), near = [...at].filter((f) => FIXTURE.test(f)), all = new Set([path.join(root, test)]);
  for (let size = 0; size !== all.size;) {
    size = all.size;
    for (const f of importClosure([...all], new Set(), { exists: ours, isFile: ours, read })) all.add(f);
    const said = [...all].map(read).join('\n');
    for (const f of near) if (said.includes(path.basename(f))) all.add(path.join(root, f));
  }
  return [...all].map(name);
};
const holds = (root, sha, test, name) => name.trim() && git(root, 'ls-tree', '--name-only', sha, '--', test).trim() === test && names(git(root, 'show', `${sha}:${test}`), name);

/* A copy of the repository to run one test in: run(code, tests, files) → { status, out }, the code at one commit and the
   files at another. */
function inCopy(root, test, work) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'red-first-')), copy = path.join(tmp, 'repo');
  const run = (code, tests, files) => {
    git(copy, 'checkout', '-q', '-f', '--detach', code);
    for (const p of git(copy, 'ls-files', '*package.json').split('\n').filter(Boolean)) { const at = path.join(path.dirname(p), 'node_modules'); if (fs.existsSync(path.join(root, at)) && !fs.existsSync(path.join(copy, at))) fs.symlinkSync(path.join(root, at), path.join(copy, at)); }
    if (files.length) git(copy, 'checkout', '-q', tests, '--', ...files);
    const env = { ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(TOOLKIT_|NODE_TEST|GIT_)/.test(k))), TOOLKIT_STATE_DIR: path.join(tmp, 'state'), TOOLKIT_REPORTS_FETCH: 'off', NO_COLOR: '1' };
    const r = spawnSync(test.endsWith('.sh') ? 'bash' : test.endsWith('.py') ? 'python3' : process.execPath, [test], { cwd: copy, env, encoding: 'utf8', timeout: DEFAULT_CEILING_MS, maxBuffer: 1 << 28 });
    if (r.error) throw new Error(`${test} did not run to its end: ${r.error.message}`);
    return { status: r.status, out: r.stdout + r.stderr };
  };
  try {
    fs.mkdirSync(path.join(tmp, 'state'));
    git(root, 'clone', '-q', '--shared', '--no-checkout', root, copy);
    return work(run);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

/* Runs `test` with the commit's tests (or --from's one) on the code before it, then at the commit → the records, or throws saying why not. */
function prove(root, commit, { test, name, report, from, reversed, own, code }) {
  if (code && (from || reversed)) throw new Error('--code goes with neither --from nor --reversed');
  const shaOf = (c) => git(root, 'rev-parse', '--verify', `${c}^{commit}`).trim();
  const sha = shaOf(commit);
  const fix = readMain(root, sha).commits.find((c) => sha.startsWith(c.sha));
  if (!fix) throw new Error(`${commit} settles no report: its message has no Report: trailer`);
  if (report && !fix.ids.includes(report)) throw new Error(`${commit} does not settle ${report}: it settles ${fix.ids.join(', ')}`);
  const ids = report ? [report] : fix.ids, day = () => new Date().toISOString().slice(0, 10);
  const later = (c) => { const l = shaOf(c); if (l === sha || spawnSync('git', ['-C', root, 'merge-base', '--is-ancestor', sha, l]).status !== 0) throw new Error(`${c} is not later than ${commit}`); return l; };
  const cameFrom = (l) => ({ at: Number(git(root, 'log', '-1', '--format=%at', l)) }); // its day of writing, which a rebase or an amend keeps, never its sha
  const changedBy = (c) => git(root, 'diff', '--name-only', '--no-renames', '--diff-filter=d', `${c}^`, c).split('\n').filter((f) => TEST.test(f) || FIXTURE.test(f));
  if (from) {
    if (!report) throw new Error(`--from proves one report: name it with --report (${fix.ids.join(', ')})`);
    const l = later(from);
    if (!TEST.test(test) || !holds(root, l, test, name)) throw new Error(`${test} holds no case named "${name}" at ${from}`);
    const files = withFixtures(root, l, test);
    inCopy(root, test, (run) => {
      const before = run(`${sha}^`, l, files), was = saidOf(before.out, name);
      if (was === 'green') throw new Error(`${test} passes "${name}" on the code before ${commit}: the case was never red`);
      if (was !== 'red') throw new Error(`${test} fails on the code before ${commit}, and not at "${name}":\n${tail(before.out)}`);
      const lack = before.out.split('\n').find((x) => LACKS.test(x));
      if (lack) throw new Error(`${test} dies on what the code before ${commit} has not, so it shows no behaviour: ${lack.trim()}`);
      const after = run(sha, l, files);
      if (saidOf(after.out, name) !== 'green') throw new Error(`${test} does not pass "${name}" at ${commit}:\n${tail(after.out)}`);
    });
    return [{ report, at: fix.authored, test, case: name, red: day(), from: cameFrom(l) }];
  }
  const changed = changedBy(sha);
  if (!changed.includes(test)) throw new Error(`${test} is no test this commit changed: ${changed.join(', ') || 'it changed none'}`);
  if (!holds(root, sha, test, name)) throw new Error(`${test} holds no case named "${name}" at ${commit}`);
  if (code && (code === test || FIXTURE.test(code) || !changed.includes(code))) throw new Error(`--code ${code} is ${code === test ? 'the test that holds the case' : FIXTURE.test(code) ? 'a fixture' : 'no file among the tests that this commit changed'}, so it is not the code under test`);
  if (code && !git(root, 'ls-tree', '--name-only', `${sha}^`, '--', code).trim()) throw new Error(`--code ${code} is not in the code before ${commit}: a test red for want of it shows no behaviour`);
  const l = reversed && later(reversed), theirs = l ? changedBy(l) : [];
  if (l && !holds(root, l, test, own)) throw new Error(`${test} holds no case named "${own}" at ${reversed}: name its own case with --own`);
  if (l && holds(root, l, test, name)) throw new Error(`${test} still holds "${name}" at ${reversed}: it is not reversed`);
  inCopy(root, test, (run) => {
    const before = run(`${sha}^`, sha, changed.filter((f) => f !== code)), lacks = code && before.out.split('\n').find((x) => LACKS.test(x));
    if (lacks) throw new Error(`${test} dies on what ${code} before ${commit} has not, so it shows no behaviour: ${lacks.trim()}`);
    if (before.status === 0) throw new Error(`${test} passes on the code before ${commit}: the case was never red`);
    if (saidOf(before.out, name) !== 'red') throw new Error(`${test} fails on the code before ${commit}, and not at "${name}":\n${tail(before.out)}`);
    const after = run(sha, sha, []);
    if (after.status !== 0) throw new Error(`${test} fails at ${commit} too:\n${tail(after.out)}`);
    if (!l) return;
    for (const [code, tests, files, which, want, where] of [[`${l}^`, sha, changed, name, 'green', 'before'], [l, sha, changed, name, 'red', 'at'], [`${l}^`, l, theirs, own, 'red', 'before'], [l, l, [], own, 'green', 'at']]) {
      const r = run(code, tests, files), got = saidOf(r.out, which), lack = want === 'red' && r.out.split('\n').find((x) => LACKS.test(x));
      if (lack) throw new Error(`${reversed} does not reverse it: "${which}" dies on a name that is not there, which shows no behaviour: ${lack.trim()}`);
      if (got !== want) throw new Error(`${reversed} does not reverse it: "${which}" is ${got || 'not reached'} ${where} ${reversed}, not ${want}:\n${tail(r.out)}`);
    }
  });
  return ids.map((id) => ({ report: id, at: fix.authored, test, case: name, red: day(), ...(code && { code }), ...(l && { reversed: { ...cameFrom(l), case: own } }) }));
}
function record(root, records) {
  fs.mkdirSync(path.join(root, RECORDS), { recursive: true });
  return records.map((r) => { const f = `${RECORDS}/${idOf(r.report, r.at)}.json`; fs.writeFileSync(path.join(root, f), `${JSON.stringify(r, null, 1)}\n`); return f; });
}

const isMain = (() => { try { return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } })();
if (isMain) {
  const root = countRoot(ROOT), flag = (n) => { const i = process.argv.indexOf(n); return i < 0 ? '' : process.argv[i + 1] || ''; };
  if (process.argv.includes('--prove')) {
    try { console.log(`red before, green after: ${record(root, prove(root, flag('--prove'), { test: flag('--test'), name: flag('--case'), report: flag('--report'), from: flag('--from'), reversed: flag('--reversed'), own: flag('--own'), code: flag('--code') })).join(', ')}`); } catch (e) { console.error(e.message); process.exit(1); }
  } else {
    const { items, why, misfiled } = read(root);
    if (counting()) sayCount(items);
    else console.log([...why, ...misfiled.map((f) => `${RECORDS}/${f}: what it holds is not the record of that name, so it counts for no fix`), `${why.length} of ${items.length} fixes have no red run on record`].join('\n'));
  }
}
