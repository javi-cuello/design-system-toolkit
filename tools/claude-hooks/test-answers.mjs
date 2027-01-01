// The suite of what a review is, how a reviewer's answers and a plan's moves line are read, and its numbers counted (gates.mjs isReview; moves.mjs principleAnswers, judged, answered, movesOf, counter, hearHunt, huntOwed).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { answered, counter, hearHunt, huntOwed, judged, movesOf, principleAnswers, principleList } from './moves.mjs';
import { isReview, planGate, reviewLaunch, statePath } from './gates.mjs';
import { REPOS, TOOLKIT, checkResult, edit, gatesBench, gitIn, hunted, realCount, realTouched, review, row, touched, user, withId } from './gates-bench.mjs';

const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-answers-')));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
process.env.TOOLKIT_STATE_DIR = tmp; // never the real plans
process.env.TOOLKIT_LOCK_DIR = path.join(tmp, 'toolkit-measure.lock'); // never the real lock
const { session } = gatesBench(tmp);

test('an answer on a principle or a class ends where the hunt\'s begins', () => {
  const [a] = principleList(), hunt = hunted(['gone dir/x.mjs:3']);
  assert.deepEqual(principleAnswers(`${a.id}: met — bin/check:1\n${hunt}`), { [a.id]: ['met — bin/check:1'] });
  assert.deepEqual(answered(`Class: a reader that skips rows\n${hunted(['bin/check:1'])}`, [TOOLKIT]), []);
});

test('a principle\'s answer: only "met" or "not met" opens one, and a report that is not open owns nothing', () => {
  const [a, b] = principleList(), of = (t) => principleAnswers(t);
  for (const t of ['unmet', 'partly met']) assert.match(of(`${a.id}: ${t} — bin/check:1`)[a.id].join(), /^unread: line 1, .*: not written "<letter>: met/, t);
  assert.deepEqual(of(`${a.id}: met —\n  bin/check:1\n${b.id}: not met — S3\n\nbin/check:2`), { [a.id]: ['met —\n  bin/check:1'], [b.id]: ['not met — S3'] });
  const on = (r) => ({ trees: [TOOLKIT], stages: [], report: () => r });
  assert.equal(judged('not met — report 1a2b3c4d', on('open')), '');
  assert.match(judged('not met — report 1a2b3c4d', on('missing')), /1a2b3c4d is not open/);
  assert.match(judged('not met — later', on('open')), /no open report and no stage/);
  assert.match(judged('met — at 10:30, https://x.dev/a.mjs:1', on()), /names no file:line/, 'a time and an address are no file');
});

test('moves: the line and the answers are read as written, and the real tree gives numbers', () => {
  assert.deepEqual(movesOf('before: x\n**moves:** `A1` to 2; C1 to 0'), { to: { A1: 2, C1: 0 } });
  assert.deepEqual(movesOf('- moves: none — only docs change'), { none: 'only docs change' });
  assert.equal(movesOf('before: x'), null);
  assert.deepEqual(answered('**Class:** a reader that skips\n\nbin/check:3\nReplaced: the second reader there bin/check:4', [TOOLKIT]), ['Replaced'], 'a file:line past the answer\'s own paragraph is not its');
  assert.deepEqual(answered(`<result>Class: a reader that skips ${TOOLKIT}/bin/check:1</result>`, [TOOLKIT]), ['Class'], 'an answer on its tag\'s line, its path whole');
  const asked = ['A1', 'C1', 'D1', 'H1'], got = realCount(TOOLKIT, false, asked); // (every number is counted by the check's own principles step: a slow machine has no room for all of them here)
  assert.ok(asked.every((id) => Number.isInteger(got[id]?.n) && got[id].of > 0), JSON.stringify(got));
});

test('counter: the counts of one hook share one limit, and each tree is counted once', () => {
  const ms = counter.ms;
  try {
    counter.ms = 1;
    assert.deepEqual(realCount(TOOLKIT, false, ['A1']), { '*': { late: true, why: 'the count took over 0.001 s' } });
    counter.ms = 60000;
    const got = realCount(TOOLKIT, false, ['A1']);
    assert.ok(got.A1.of > 0, JSON.stringify(got));
    counter.ms = 1;
    assert.equal(realCount(TOOLKIT, false, ['A1']), got, 'counted once');
    assert.ok(realCount(TOOLKIT, true, ['A1'])['*'].late, 'the time is spent');
  } finally { counter.ms = ms; }
});

test('a review is a read-only reviewer: an implementer applying review fixes, or a fork, is not one', () => {
  assert.equal(isReview({ name: 'Agent', input: { description: 'Review gate logic', subagent_type: 'Explore' } }), true);
  assert.equal(isReview({ name: 'Agent', input: { description: 'Apply review fixes', subagent_type: 'general-purpose' } }), false);
  assert.equal(isReview({ name: 'Agent', input: { description: 'Review it', subagent_type: 'fork' } }), false);
  // report 7afa35a0: a review the gate would not count is refused at launch; an Explore review and an implementer pass
  assert.match(String(reviewLaunch({ description: 'review front-size commit', subagent_type: 'general-purpose' })), /counts only .*Explore/);
  assert.match(String(reviewLaunch({ description: 'Review it', subagent_type: 'fork' })), /\(fork\) would not count/);
  assert.match(String(reviewLaunch({ description: 'review the diff' })), /\(general-purpose\)/);
  assert.equal(reviewLaunch({ description: 'review waits ledger fix', subagent_type: 'Explore' }), null);
  assert.equal(reviewLaunch({ description: 'Fix front-size review findings', subagent_type: 'general-purpose' }), null);
  assert.equal(reviewLaunch({ description: 'Apply review fixes', subagent_type: 'general-purpose' }), null);
  assert.equal(reviewLaunch({ description: 'Build the pnpm guard', subagent_type: 'general-purpose' }), null);
  for (const d of ['Preview the docs site', 'Reviewer setup', 'Write review gate tests', 'Implement review feedback', 'Addressing review notes', 'Updated after review', 'Rework per review', 'Applying the review'])
    assert.equal(reviewLaunch({ description: d, subagent_type: 'general-purpose' }), null, d);
  assert.equal(reviewLaunch({ description: 'Plan the review gate', subagent_type: 'Plan' }), null, 'a typed agent is its own work');
  assert.equal(isReview({ name: 'Agent', input: { description: 'Build it', prompt: 'then review', subagent_type: 'Explore' } }), false);
  assert.equal(isReview({ name: 'Agent', input: { description: 'Review the plan', subagent_type: 'Plan' } }), false, 'only Explore, as the push gate says');
  assert.equal(isReview({ name: 'Agent', input: { description: 'Review it', subagent_type: 'code-reviewer' } }), false, 'a custom type may write');
  assert.equal(isReview({ name: 'Skill', input: { skill: 'code-review' } }), true);
});

/* A repo whose change touches a.mjs, and what the push still waits for: `run(owed, put, dir)`, where owed hears each
   [<reviewer>, <text>], or a text alone by "r1", and calls each function between them. r1 and r2 are launched at the start. */
const heardAs = (name, run) => test(`the hunt's answer: ${name}`.replace("'", ''), () => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'heard-'))), stub = { ...touched }, report = (id) => (id === '1a2b3c4d' ? 'open' : 'missing');
  const put = (text, f = 'a.mjs') => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), text); };
  Object.assign(touched, realTouched);
  try {
    gitIn(dir, 'init', '-q'); put('base\n'); put('base\n', 'b.mjs'); gitIn(dir, 'add', '.'); gitIn(dir, 'commit', '-qm', 'base'); gitIn(dir, 'update-ref', 'refs/remotes/origin/main', 'HEAD');
    run((...heard) => {
      put('one\ntwo\n');
      const hunt = {}, all = ['r1', 'r2'];
      for (const h of heard) { if (typeof h === 'function') { h(); continue; } const [by, text] = [h].flat().length > 1 ? h : ['r1', h]; if (!all.includes(by)) all.push(by); hearHunt(hunt, text, dir, [by], all, report); }
      return huntOwed(hunt, dir);
    }, put, dir);
  } finally { Object.assign(touched, stub); fs.rmSync(dir, { recursive: true, force: true }); }
});
const NONE = hunted(['a.mjs:1']), FOUND = hunted(['a.mjs:1'], [row('a.mjs:1', 'the timeout is raised')]), closing = (by, at = 'a.mjs:1', what = 'the timeout is raised') => hunted([], [], [{ at, what, by }]);

heardAs('one JSON object after the word, on its line or under it, fenced or wrapped', (owed, put, dir) => {
  const json = NONE.slice('Shortcuts: '.length), wrapped = JSON.stringify(JSON.parse(json), null, 2);
  for (const t of [NONE, `Shortcuts (0): ${json}`, `## 3. Shortcuts\n\n` + '```json\n' + wrapped + '\n```\nAnd more words.', `**Shortcuts:**\n${wrapped}`, `- Shortcuts: \`${json}\``, `<result>${NONE}</result>\n<usage>9 tokens</usage>`, hunted([`${dir}/a.mjs:1`]), hunted(['./a.mjs:2'])]) assert.equal(owed(t), '', t);
  assert.match(owed(FOUND.replace('timeout is raised', 'timeout\n   is raised')), /left 1 shortcut[^]*"what":"the timeout is raised"/, 'a wrapped value');
  assert.equal(owed(`Shortcuts are few here.\n\n${NONE}\n\nShortcuts were looked for in f() { }.`), '', 'a sentence beside a whole answer is a sentence');
});
heardAs('what is not whole is said back with its reason, and only a row that says where and what is kept', (owed) => {
  const f = [row('a.mjs:1', 'a sleep')];
  for (const [t, why] of [
    ['Shortcuts: none found, a.mjs:1', 'no whole JSON'], ['## Shortcuts\n\n- a.mjs:1: a sleep', 'no whole JSON'], [NONE.slice(0, -1), 'no whole JSON'],
    [NONE + ' but the retry stays', 'words stand beside'], [NONE.replace(': {', ': one, the retry {'), 'words stand beside'],
    [NONE.replace('{', '{"note": "a retry", '), '"note" is no key'], ['Shortcuts: {"read": ["a.mjs:1"], "found": []}', '"closed" is no key of the form, or is missing'], [hunted(['a.mjs:1'], ['a sleep']), 'is no key'],
    [hunted([], [{ ...f[0], fix: ' ' }]), '"fix" is no key'], [hunted([], [{ ...f[0], how: 'x' }]), '"how" is no key'], [hunted([]), 'all three lists are empty'],
    [NONE.replace('"found"', '"found": [{"at": "a.mjs:1", "what": "a sleep", "fix": "wait"}], "found"'), 'a key stands twice'],
    [hunted(['a.mjs:9']), 'no line the change touched'], [hunted(['a.mjs:1', 'b.mjs:1']), '"read" names "b.mjs:1"'], [closing('report 1a2b3c4d'), 'which is no row found'],
  ]) {
    const said = owed(t);
    assert.ok(said.includes(why) && said.includes(t.split('\n').at(-1)) && !/shortcut\(s\) open/.test(said), `${t}\n→ ${said}`);
    const held = /"fix" is no key|"how" is no key/.test(why);
    if (held) assert.match(owed(t, NONE), /held a\.mjs:1, "a sleep"/, t); else assert.equal(owed(t, NONE), '', t);
    assert.match(owed(t, ['r2', NONE]), /not in the form/, 'another reviewer already out does not answer for it');
    if (held) assert.match(owed(t, ['r3', NONE]), /^(?![^]*not in the form)[^]*left 1 shortcut[^]*a sleep/, t); else assert.equal(owed(t, ['r3', NONE]), '', 'a fresh one does');
  }
  assert.match(owed(NONE, ['r2', '## Shortcuts\n\none: the retry']), /not in the form[^]*one: the retry/, 'a second reviewer\'s odd heading');
  const both = `${NONE}\n\nShortcuts: {"read": []}`;
  assert.match(owed(both, both), /not in the form/, 'a broken answer beside a whole one, delivered twice');
});
heardAs('every fault of an answer is told at once, and a removed file asks for its old line (3eaa3da4)', (owed, put, dir) => {
  const said = owed(FOUND, `Shortcuts: ${JSON.stringify({ read: ['a.mjs:9', 'b.mjs:1'], found: [{ at: 'a.mjs:2', what: 'a copy' }], closed: [{ at: 'a.mjs:1', what: 'the timeout is raised', how: 'a.mjs:1' }, { at: 'a.mjs:7', what: 'none', by: 'a.mjs:1' }] })}`);
  for (const why of ['"fix" is no key of the form, or is missing or empty in "found" row 1', '"how" is no key of the form, or is missing or empty in "closed" row 1', '"by" is no key of the form, or is missing or empty in "closed" row 1', '"read" names "a.mjs:9"', '"read" names "b.mjs:1"', '"closed" names a.mjs:7']) assert.ok(said.includes(why), `${why}\n→ ${said}`);
  assert.ok(said.includes('"closed", "by" filled in: {"at":"a.mjs:1","what":"the timeout is raised","by":""}'), said);
  const twice = owed(NONE.replace('{', '{"note": "x", ').replace('"found"', '"found": [], "found"').replace('a.mjs:1', 'a.mjs:9'));
  for (const why of ['"note" is no key', 'a key stands twice', '"read" names "a.mjs:9"']) assert.ok(twice.includes(why), `${why}\n→ ${twice}`);
  assert.match(owed(hunted(['a.mjs:1'], ['a sleep'])), /:\n {2}- "at" is no key[^\n]*"what" is no key[^\n]*"fix" is no key/, 'a row that is a string lacks its keys, and its letters are no keys');
  assert.doesNotMatch(owed(hunted(['a.mjs:1'], [{ at: 'a.mjs:2', what: 'a copy' }], [{ at: 'a.mjs:2', what: 'a copy', by: 'a.mjs:2' }])), /no row found/, 'found there, only not whole');
  const hunt = {}; hearHunt(hunt, FOUND, dir, ['r1'], ['r1']); // (another tree's reviewer: its "read" is not judged, its form is)
  hearHunt(hunt, hunted([{ file: 'x.mjs:1' }], [], [{ at: `${dir}/a.mjs:1`, what: 'the timeout is raised', by: 'withdrawn: it is fine really' }]), dir, [], ['r1']);
  assert.match(huntOwed(hunt, dir), /left 1 shortcut/);
  // (found there again after its end, it is open again; the same message twice is one)
  const theirs = hunted(['x.mjs:1'], [row(`${dir}/a.mjs:1`, 'the timeout is raised')]), open = () => hunt.rows.filter((r) => !r.closed).length;
  hunt.rows[0].closed = true; hearHunt(hunt, theirs, dir, [], ['r1']); assert.equal(open(), 1);
  hunt.rows.at(-1).closed = true; hearHunt(hunt, theirs, dir, [], ['r1']); assert.equal(open(), 0);
  const gone = () => fs.rmSync(path.join(dir, 'b.mjs'));
  assert.match(owed(NONE, gone), /- b\.mjs \(it is removed, so name one of its old lines\)/);
  put('base\n', 'b.mjs'); assert.match(owed(gone, hunted(['a.mjs:1', 'b.mjs:7'])), /"read" names "b\.mjs:7", which is no line the change touched: it is removed/);
  put('base\n', 'b.mjs'); assert.equal(owed(gone, hunted(['a.mjs:1', 'b.mjs:1'])), '');
});
heardAs('the whole form is printed before the review, and names files, never a line to copy (3eaa3da4)', (owed, put, dir) => {
  put('one\n'); fs.rmSync(path.join(dir, 'b.mjs'));
  const door = (tree) => spawnSync(process.execPath, [fileURLToPath(new URL('./moves.mjs', import.meta.url)), '--form', ...[tree].flat()], { encoding: 'utf8', cwd: dir }).stdout, form = door(dir);
  for (const { id, name } of principleList()) assert.ok(form.includes(`  ${id} · ${name}`), id);
  assert.ok(/Shortcuts: \{"read"/.test(form) && /\n {2}- a\.mjs\n {2}- b\.mjs \(it is removed/.test(form) && !/[ab]\.mjs:1\n/.test(form.slice(form.indexOf('The changed code files'))), form);
  assert.doesNotMatch(form, /Replaced:/, 'a project is not asked the toolkit\'s two');
  fs.mkdirSync(path.join(dir, 'sub')); assert.deepEqual([door('sub'), door([]), door(path.dirname(dir))], [form, form, ''], 'from a folder in it, from where it stands, and from no repo');
  assert.match(door(TOOLKIT), /\n {2}Class: [^]*\n {2}Replaced: /);
});
heardAs('a row is closed by a line changed since it was heard, an open report or a withdrawal, and by nothing else', (owed, put) => {
  const fix = () => put('ONE\ntwo\n');
  for (const by of ['a.mjs:2', 'fixed, a.mjs:1', 'a.mjs:1, though the race stays', 'a.mjs:1 a.mjs:1', 'report 5a5a5a5a', 'report 1a2b3c4d soon', 'withdrawn: no shortcut', 'withdrawn']) assert.match(owed(FOUND, fix, closing(by)), /does not close a\.mjs:1[^]*left 1 shortcut/, by);
  assert.match(owed(FOUND, closing('a.mjs:1')), /does not close/, 'nothing changed since');
  for (const by of ['a.mjs:1', 'report 1a2b3c4d', 'withdrawn: the limit is the API\'s own']) assert.equal(owed(FOUND, fix, closing(by)), '', by);
  assert.equal(owed(FOUND, closing('a.mjs:1'), fix, closing('a.mjs:1')), '', 'the same answer once the line changed');
});
heardAs('a row first said in an answer refused on its form is closed by a line changed since then (1853edf7)', (owed, put) => {
  const fix = () => put('ONE\ntwo\n'), bad = FOUND.replace('"read": ["a.mjs:1"]', '"read": ["a.mjs:9"]').replace('"read":["a.mjs:1"]', '"read":["a.mjs:9"]');
  assert.notEqual(bad, FOUND);
  assert.match(owed(bad), /^(?![^]*left \d)[^]*not in the form/, 'refused, it opens no row');
  assert.equal(owed(bad, fix, FOUND, closing('a.mjs:1')), '', 'fixed between the refused answer and the whole one');
  assert.equal(owed(bad, fix, bad, FOUND, closing('a.mjs:1')), '', 'refused twice: the first counts');
  assert.match(owed(fix, bad, FOUND, closing('a.mjs:1')), /does not close/, 'changed before it was first said');
  assert.match(owed(bad, fix, ['r3', FOUND], ['r3', closing('a.mjs:1')]), /does not close/, 'a later reviewer finds it still there: that line did not fix it');
  const again = hunted(['a.mjs:1'], [row('a.mjs:1', 'the timeout is raised', 'another fix')]);
  assert.match(owed(FOUND, bad, fix, closing('a.mjs:1'), again, closing('a.mjs:1')), /does not close/, 'said again while open, and found anew after its fix');
  assert.match(owed(bad, fix, hunted(['a.mjs:1'], [row('a.mjs:1', 'another')]), closing('a.mjs:1', 'a.mjs:1', 'another')), /does not close/, 'another row at that line is as new');
});
heardAs('a row of a refused answer is closed as one found, and told where the next answer leaves it out (b59d0232)', (owed, put) => {
  const fix = () => put('ONE\ntwo\n'), bad = FOUND.replace('a.mjs:1', 'a.mjs:9'), empty = /"found" of a refused answer held a\.mjs:1, "the timeout is raised"/;
  assert.equal(JSON.parse(bad.slice('Shortcuts: '.length)).found[0].at, 'a.mjs:1');
  const shut = (by) => hunted(['a.mjs:1'], [], [{ at: 'a.mjs:1', what: 'the timeout is raised', by }]);
  assert.equal(owed(bad, fix, shut('a.mjs:1')), '', 'by the line that fixed it');
  assert.equal(owed(bad, shut('withdrawn: the limit is the API\'s own')), '', 'withdrawn');
  assert.match(owed(bad, shut('a.mjs:1')), /does not close a\.mjs:1/, 'nothing changed since');
  assert.match(owed(bad, fix, NONE), empty, 'left out, it is told');
  assert.equal(owed(bad, fix, NONE, shut('a.mjs:1')), '', 'and closed after that');
  assert.equal(owed(bad, fix, FOUND, closing('a.mjs:1'), NONE), '', 'once closed it is not asked again');
  assert.equal(owed(FOUND, fix, closing('a.mjs:1'), FOUND), '', 'a closed row\'s message delivered again is no new one');
  assert.match(owed(FOUND, fix, closing('a.mjs:1'), bad, FOUND), /left 1 shortcut/, 'found again in an answer sent back, it is');
  assert.match(owed(FOUND, fix, closing('a.mjs:1'), ['r3', FOUND]), /left 1 shortcut/, 'and by a reviewer who came after its end');
  const later = FOUND.replace('"a.mjs:1"]', '"a.mjs:2"]'), both = (by) => hunted(['a.mjs:1'], [row('a.mjs:1', 'the timeout is raised')], [{ at: 'a.mjs:1', what: 'the timeout is raised', by }]);
  assert.notEqual(later, FOUND);
  assert.match(owed(FOUND, fix, ['r2', closing('a.mjs:1')], later), /left 1 shortcut/, 'and by its own first finder, in another answer');
  assert.match(owed(FOUND, fix, ['r3', later], closing('a.mjs:1')), /does not close a\.mjs:1/, 'found again while open, after a change: that change did not end it');
  assert.equal(owed(FOUND, fix, closing('a.mjs:1'), later, () => put('once\ntwo\n'), closing('a.mjs:1')), '', 'and its second end, in the words of the first, is heard');
  assert.equal(owed(FOUND, fix, both('a.mjs:1'), both('withdrawn: it was never one')), '', 'an answer that closes what it says was found opens nothing');
  assert.equal(owed(FOUND, fix, hunted(['a.mjs:1'], [row('a.mjs:1', 'the timeout is raised', 'said otherwise')], [{ at: 'a.mjs:1', what: 'the timeout is raised', by: 'a.mjs:1' }])), '', 'its fix in other words too');
  assert.equal(owed(bad, fix, FOUND, closing('a.mjs:1'), bad, NONE), '', 'a refused answer delivered again holds nothing anew');
  assert.match(owed(bad, fix, ['r3', bad], ['r3', shut('a.mjs:1')]), /does not close a\.mjs:1/, 'found again after a change, that change did not end it');
  assert.match(owed('Shortcuts: {"read": ["a.mjs:1"], "found": [{"at": "a.mjs:1", "what": "the timeout is raised"}], "closed": []}', NONE), empty, 'a row refused for its missing fix is held too');
  assert.match(owed(bad, ['r3', NONE]), /^(?![^]*not in the form)[^]*left 1 shortcut[^]*the timeout is raised/, 'a fresh reviewer\'s own answer stands, and what the first found stays open');
  assert.equal(owed(bad, fix, ['r3', NONE], ['r3', shut('a.mjs:1')]), '', 'until it is closed');
  assert.equal(owed(bad, fix, ['r3', shut('a.mjs:1')]), '', 'which the fresh one may do at once');
  assert.match(owed(bad, ['r3', shut('a.mjs:1')]), /does not close a\.mjs:1/, 'with nothing changed it may not');
  assert.match(owed(FOUND, fix, closing('a.mjs:1'), bad, shut('nonsense')), /does not close a\.mjs:1/, 'closed, then found again: closed anew by a real end alone');
});
heardAs('rows add up over reviewers, one heard twice is one, and an answer closes the one row it names', (owed) => {
  const other = hunted([], [row('./a.mjs:1', 'a sleep'), row('a.mjs:2', 'a copy')]), done = closing('report 1a2b3c4d'), shouted = hunted([], [row('a.mjs:2', 'a <b> copy')]);
  assert.match(owed(FOUND, FOUND, ['r2', other]), /left 3 shortcut/);
  assert.match(owed(FOUND, ['r2', other], done, FOUND), /left 2 shortcut[^]*a sleep[^]*a copy/, 'the other row at that line stays open, and a row delivered again is not opened again');
  assert.equal(owed(NONE, shouted, closing('report 1a2b3c4d', 'a.mjs:2', 'a <b> copy'), shouted.replace('<b>', '&lt;b&gt;')), '', 'nor one whose marks come back as entities');
});
heardAs('every changed code file, as it is at the push, is named by a line read in it', (owed, put, dir) => {
  const odd = 'app/(site)/[slug]+x/my page.mjs';
  const add = () => { put('n\n', 'new.mjs'); put('# R\n', 'README.md'); put('n\n', odd); };
  const said = owed(NONE, add);
  assert.ok(/no line read in 2 changed code file\(s\)/.test(said) && said.includes(`\n  - ${odd}\n`) && /\n {2}- new\.mjs\n/.test(said) && !/- README/.test(said), said);
  assert.match(owed(FOUND, add, closing('report 1a2b3c4d')), /no line read in 2/, 'rows found or not');
  assert.equal(owed(NONE, add, ['r2', hunted([`${odd}:1`, 'new.mjs:1'], [row(`${odd}:1`, 'a guess')])], () => put('done\n', odd), closing(`${odd}:1`, `${dir}/${odd}:1`, 'a guess')), '', 'read over two reviewers');
});
heardAs('the change is told from the branch origin names as its own', (owed, put, dir) => {
  put('x\n', 'c.mjs'); gitIn(dir, 'add', '.'); gitIn(dir, 'commit', '-qm', 'landed on dev'); gitIn(dir, 'update-ref', 'refs/remotes/origin/dev', 'HEAD'); gitIn(dir, 'symbolic-ref', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/dev');
  try { put('one\ntwo\n'); assert.equal(owed(NONE), '', 'main lacks c.mjs, and the change did not touch it'); } finally { gitIn(dir, 'symbolic-ref', '-d', 'refs/remotes/origin/HEAD'); }
});
heardAs('an older version\'s state is one not yet answered', (owed, put, dir) => {
  for (const old of [{ said: true, rows: {} }, { said: false, odd: ['n/a'], read: ['a.mjs'], unread: [], rows: { 'a.mjs:1': { was: 'x', open: ['a.mjs:1: a guess'], by: [] } } }]) {
    assert.match(huntOwed(structuredClone(old), dir), /answered no "Shortcuts:" line/);
    put('one\ntwo\n'); hearHunt(old, NONE, dir, ['r1'], ['r1']);
    assert.match(huntOwed(old, dir), /^(?!.*left \d)/); assert.doesNotMatch(huntOwed(old, dir), /answered no/);
  }
});

test('answers: "nothing" with its reason is one, and a cited line is one the change touched', () => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'answers-'))), g = (...a) => assert.equal(spawnSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a]).status, 0, a.join(' '));
  fs.writeFileSync(path.join(dir, 'a.mjs'), 'one\ntwo\nthree\nfour\n'); fs.writeFileSync(path.join(dir, 'gone.mjs'), 'x\ny\n'); fs.writeFileSync(path.join(dir, 'README.md'), '# r\n');
  g('init', '-q'); g('add', '.'); g('commit', '-qm', 'base'); g('update-ref', 'refs/remotes/origin/main', 'HEAD');
  fs.writeFileSync(path.join(dir, 'a.mjs'), 'one\nTWO\nthree\n'); fs.rmSync(path.join(dir, 'gone.mjs')); g('commit', '-qam', 'change');
  assert.deepEqual([...realTouched.of(dir, 'HEAD~1', 'HEAD')].sort(), ['a.mjs:2', 'a.mjs:4', 'gone.mjs:1', 'gone.mjs:2'], 'between two commits');
  assert.equal(realTouched.of(dir, 'HEAD', 'HEAD').size, 0, 'an empty range touched nothing');
  fs.writeFileSync(path.join(dir, 'new.mjs'), 'n\n');
  const stub = touched.of, says = (t) => answered(t, [dir]).join();
  touched.of = realTouched.of;
  try {
    for (const at of ['a.mjs:2', `${dir}/a.mjs:2`, 'a.mjs:4', 'gone.mjs:1', 'new.mjs:1']) assert.equal(says(`Class: a guess nobody checked, ${at}`), 'Class', `${at}: changed, removed or new`);
    for (const at of ['README.md:1', 'a.mjs:1', 'a.mjs:3', 'a.mjs:22', 'new.mjs:2', 'b/a.mjs:2']) assert.equal(says(`Class: a guess nobody checked, ${at}`), '', `${at}: not of this change`);
    for (const t of ['Replaced: nothing — the check is new and no script did its job', '**Replaced:** nothing, because the check is new, README.md:1', 'Replaced: none — the check is new here', 'Replaced: nothing was removed — the gate is new, a.mjs:2', 'Replaced: nothing in a.mjs: the gate is new']) assert.equal(says(t), 'Replaced', t);
    for (const t of ['Replaced: nothing', 'Replaced: nothing removed', 'Replaced: nothing — README.md:1', 'Replaced: nothing — n/a', 'Replaced: nothing, a.mjs:2', 'Replaced: none, a.mjs:2', 'Replaced: a.mjs:2', 'Replaced: x a.mjs:2', 'Class: a.mjs:2', 'Class: x, a.mjs:2', 'Class: tools/shared/lock.mjs and bin/check, a.mjs:2', 'Replaced: nothing — tools/shared/lock.mjs', 'Class: nothing — there is no class of fault here']) assert.equal(says(t), '', t);
    const two = 'Replaced: the second reader of the list, a.mjs:2';
    for (const t of [`Class:\n${two}`, `Class: tbd\n**${two}`, `- Class:\n- ${two}`]) assert.equal(says(t), 'Replaced', `${t}: the next answer's words are not this one's`);
    assert.equal(says(`Replaced:\nClass: a guess nobody checked, a.mjs:2`), 'Class', 'either way round');
    assert.equal(says(`Class: a guess\nnobody checked, a.mjs:2\n${two}`), 'Class,Replaced', 'an answer over two lines is whole');
  } finally { touched.of = stub; fs.rmSync(dir, { recursive: true, force: true }); }
});

test('a reviewer who read a tree before it owed anything is its reviewer once it does (report d4f0121b)', () => {
  const R = fs.mkdtempSync(path.join(tmp, 'repo-')), A = path.join(R, '.claude/worktrees/a'), B = path.join(R, '.claude/worktrees/b');
  const add = (d) => assert.equal(gitIn(R, 'worktree', 'add', '-q', '--detach', d).status, 0), remove = (d) => gitIn(R, 'worktree', 'remove', '--force', d);
  gitIn(R, 'init', '-q'); gitIn(R, 'commit', '-q', '--allow-empty', '-m', 'x'); for (const d of [A, B]) add(d);
  const work = (d, n) => edit(path.relative(TOOLKIT, path.join(d, 'x.mjs')), n), all = [...REPOS, R];
  // A is read while small; then it grows, and B's review makes both owe
  const readers = (prompt, between = () => {}) => {
    const s = session([user('build it'), work(A, 5), withId(review({ prompt }), 'ra'), checkResult('ra', 'No High.\nagentId: aa11bb22')]);
    const gate = (id) => { planGate(s.id, s.file, all, { id, name: 'Bash', input: { command: 'ls' } }, TOOLKIT); return JSON.parse(fs.readFileSync(statePath(s.id), 'utf8')); };
    between(gate);
    fs.appendFileSync(s.file, [work(A, 200), work(B, 200), withId(review({ prompt: `Review ${B}` }), 'rb')].map((x) => JSON.stringify(x)).join('\n') + '\n');
    const st = gate('m9'); s.clean();
    return [st.principles[A].by, st.principles[B].by];
  };
  // (what it found then is owed too)
  for (const sent of ['x.mjs:1', 'gone.mjs:1']) { fs.writeFileSync(path.join(A, 'x.mjs'), 'x\n'); // (in an answer sent back too)
    const s = session([user('build it'), work(A, 5), withId(review({ prompt: `Review ${A}` }), 'ra'), checkResult('ra', hunted([sent], [row('x.mjs:1', 'a sleep')])), work(A, 200), work(B, 200), withId(review({ prompt: `Review ${B}` }), 'rb')]);
    planGate(s.id, s.file, all, { id: 'm1', name: 'Bash', input: { command: 'ls' } }, TOOLKIT);
    const { said, read, rows } = JSON.parse(fs.readFileSync(statePath(s.id), 'utf8')).principles[A].hunt; s.clean(); fs.rmSync(path.join(A, 'x.mjs'));
    assert.deepEqual([said, read, rows.map((r) => [r.at, r.what, !!r.closed])], [false, [], [['x.mjs:1', 'a sleep', false]]], 'its finding stands, and it still answers for the grown tree'); }
  const both = (a) => [a, ['rb']];
  assert.deepEqual(readers(`Review ${A}`), both(['ra', 'aa11bb22']), 'one that named it');
  assert.deepEqual(readers('Review the work'), both(['ra', 'aa11bb22']), 'and one that named no tree');
  assert.deepEqual(readers(`Review ${A}`, (gate) => { gate('m1'); remove(A); gate('m2'); add(A); }), both([]), 'a tree removed and made again is a new one');
});
