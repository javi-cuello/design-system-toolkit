#!/usr/bin/env node
/*
 * Every fix has a case that was red before it (toolkit-standard §D 0). A fix is a commit that settles a report (its
 * `Report:` trailer, read by reports.mjs); its red run is a record in red-cases/, written only after the run.
 *
 *   node tools/toolkit-check/red-first.mjs                 each fix with no red run on record
 *   node tools/toolkit-check/red-first.mjs --count [--items] [--root <dir>]   how many have none, of all
 *   node tools/toolkit-check/red-first.mjs --prove <commit> --test <file> --case "<its name>"   runs the case, writes the record
 *
 * --prove puts the commit's tests and fixtures on the code before it, in a copy, where the test must fail naming the
 * case (one that dies before the case proves nothing), then runs the test at the commit, where it must pass. The record
 * may be amended into the fix or follow it: a fix is known by its report and its author date. A squash, or a pick that sets
 * the date anew, leaves the record's date on no fix: it then stands for one, the first later fix of that report whose own
 * tests hold the case.
 * The count reads the record and that a test still holds the case; it reruns nothing, so a record written by hand passes
 * it, and so does a case since weakened under its name. A fix that names no report is not seen. A fix of prose alone has
 * no code to test, and one of several commits is proven at those that touch a test.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { counting, countRoot, sayCount } from '../shared/count.mjs';
import { readMain } from '../claude-hooks/reports.mjs';
import { RECORD, allowed } from './step-times.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OWN = 'tools/toolkit-check/red-first.mjs', RECORDS = 'tools/toolkit-check/red-cases';
const TEST = new RegExp(JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/claude-hooks/loose-ends.json'), 'utf8')).files.test);
// (ten minutes, or what the check allows the suite where that is more, its recorded time and measured spread: a six-minute
// suite passed ten under load, 2026-12-24, and its fix could not be proven)
const runMs = (test) => Math.max(10 * 60 * 1000, allowed(JSON.parse(fs.readFileSync(path.join(ROOT, RECORD), 'utf8')), `s_suite ${test}`) || 0);
const git = (root, ...a) => execFileSync('git', ['-C', root, ...a], { encoding: 'utf8', maxBuffer: 1 << 28 });
const idOf = (report, at) => `${report}@${at}`;

export function read(root) {
  if (git(root, 'rev-parse', '--is-shallow-repository').trim() === 'true') throw new Error(`${root} has no whole history, so its fixes cannot be read`);
  const { commits, unread } = readMain(root, 'HEAD');
  if (unread || !commits.length) throw new Error(unread || `no commit under ${root} settles a report`);
  const dir = path.join(root, RECORDS), records = new Map();
  for (const f of fs.existsSync(dir) ? fs.readdirSync(dir).filter((x) => x.endsWith('.json')) : []) { const r = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); records.set(idOf(r.report, r.at), r); }
  const tests = records.size ? git(root, 'ls-files', '-z').split('\0').filter((f) => TEST.test(f) && fs.existsSync(path.join(root, f))).map((f) => fs.readFileSync(path.join(root, f), 'utf8')) : [];
  // the records whose own commit is gone, squashed or dated anew: each goes to one fix, oldest first, so a second fix of a report still needs its own
  const dated = new Set(commits.flatMap((c) => c.ids.map((report) => idOf(report, c.authored))));
  const holdsCase = (c, name) => git(root, 'diff-tree', '-r', '--root', '--no-commit-id', '--name-only', '--no-renames', '--diff-filter=d', '-z', c.sha).split('\0').some((f) => TEST.test(f) && git(root, 'show', `${c.sha}:${f}`).includes(name));
  for (const r of [...records.values()].filter((x) => x.case && !dated.has(idOf(x.report, x.at))).sort((a, b) => a.at - b.at)) {
    const c = commits.filter((x) => x.tests && !x.prose && x.ids.includes(r.report) && x.authored >= r.at && !records.has(idOf(r.report, x.authored))).sort((a, b) => a.authored - b.authored).find((x) => holdsCase(x, r.case));
    if (c) records.set(idOf(r.report, c.authored), r);
  }
  const tested = new Set(commits.filter((c) => c.tests && !c.prose).flatMap((c) => c.ids)), items = new Map(), why = [];
  for (const c of commits) for (const report of c.ids) {
    const id = idOf(report, c.authored), r = records.get(id);
    const lack = c.prose || (!c.tests && tested.has(report)) ? '' : !c.tests ? 'changes code and no test' : !r ? 'no red run on record'
      : !(r.test && r.case && /^20\d\d-\d\d-\d\d$/.test(r.red)) ? 'its record names no test, case or day' : !tests.some((t) => t.includes(r.case)) ? `no test holds its case any more: "${r.case}"` : '';
    if (items.has(id)) continue; // (one commit picked twice into this history)
    items.set(id, { file: OWN, id, bad: lack ? 1 : 0 });
    if (lack) why.push(`${id} (${c.sha}): ${lack}`);
  }
  return { items: [...items.values()], why };
}

/* Runs `test` with the commit's tests on the code before it, then at the commit → the record, or throws saying why not. */
function prove(root, commit, test, name) {
  const sha = git(root, 'rev-parse', '--verify', `${commit}^{commit}`).trim();
  const fix = readMain(root, sha).commits.find((c) => sha.startsWith(c.sha));
  if (!fix) throw new Error(`${commit} settles no report: its message has no Report: trailer`);
  const changed = git(root, 'diff', '--name-only', '--no-renames', '--diff-filter=d', `${sha}^`, sha).split('\n').filter((f) => TEST.test(f) || /(^|\/)fixtures?\//.test(f));
  if (!changed.includes(test)) throw new Error(`${test} is no test this commit changed: ${changed.join(', ') || 'it changed none'}`);
  if (!name.trim() || !git(root, 'show', `${sha}:${test}`).includes(name)) throw new Error(`${test} holds no case named "${name}" at ${commit}`);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'red-first-')), copy = path.join(tmp, 'repo');
  const run = () => {
    const env = { ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(TOOLKIT_|NODE_TEST|GIT_)/.test(k))), TOOLKIT_STATE_DIR: path.join(tmp, 'state'), TOOLKIT_REPORTS_FETCH: 'off', NO_COLOR: '1' };
    const r = spawnSync(test.endsWith('.sh') ? 'bash' : test.endsWith('.py') ? 'python3' : process.execPath, [test], { cwd: copy, env, encoding: 'utf8', timeout: runMs(test), maxBuffer: 1 << 28 });
    if (r.error) throw new Error(`${test} did not run to its end: ${r.error.message}`);
    return { status: r.status, out: r.stdout + r.stderr };
  };
  try {
    fs.mkdirSync(path.join(tmp, 'state'));
    git(root, 'clone', '-q', '--shared', '--no-checkout', root, copy);
    git(copy, 'checkout', '-q', '--detach', `${sha}^`);
    for (const p of git(copy, 'ls-files', '*package.json').split('\n').filter(Boolean)) { const at = path.join(path.dirname(p), 'node_modules'); if (fs.existsSync(path.join(root, at)) && !fs.existsSync(path.join(copy, at))) fs.symlinkSync(path.join(root, at), path.join(copy, at)); }
    git(copy, 'checkout', '-q', sha, '--', ...changed);
    const before = run();
    if (before.status === 0) throw new Error(`${test} passes on the code before ${commit}: the case was never red`);
    if (!before.out.split('\n').some((l) => l.includes(name) && !/^\s*(ok\b|✔|PASS\b)/.test(l))) throw new Error(`${test} fails on the code before ${commit}, and not at "${name}":\n${before.out.trim().split('\n').slice(-12).join('\n')}`);
    git(copy, 'checkout', '-q', '-f', '--detach', sha);
    const after = run();
    if (after.status !== 0) throw new Error(`${test} fails at ${commit} too:\n${after.out.trim().split('\n').slice(-12).join('\n')}`);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  const red = new Date().toISOString().slice(0, 10);
  return fix.ids.map((report) => ({ report, at: fix.authored, test, case: name, red }));
}
function record(root, records) {
  fs.mkdirSync(path.join(root, RECORDS), { recursive: true });
  return records.map((r) => { const f = `${RECORDS}/${idOf(r.report, r.at)}.json`; fs.writeFileSync(path.join(root, f), `${JSON.stringify(r, null, 1)}\n`); return f; });
}

const isMain = (() => { try { return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } })();
if (isMain) {
  const root = countRoot(ROOT), flag = (n) => { const i = process.argv.indexOf(n); return i < 0 ? '' : process.argv[i + 1] || ''; };
  if (process.argv.includes('--prove')) {
    try { console.log(`red before, green after: ${record(root, prove(root, flag('--prove'), flag('--test'), flag('--case'))).join(', ')}`); } catch (e) { console.error(e.message); process.exit(1); }
  } else {
    const { items, why } = read(root);
    if (counting()) sayCount(items);
    else console.log([...why, `${why.length} of ${items.length} fixes have no red run on record`].join('\n'));
  }
}
