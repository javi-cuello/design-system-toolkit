// The suite of how a reviewer's answers and a plan's moves line are read, and its numbers counted (moves.mjs principleAnswers, judged, answered, movesOf, counter).
import test from 'node:test';
import assert from 'node:assert/strict';
import { answered, counter, judged, movesOf, principleAnswers, principleList } from './moves.mjs';
import { TOOLKIT, hunted, realCount } from './gates-bench.mjs';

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
