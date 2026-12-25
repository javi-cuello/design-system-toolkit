// The suite of how a plan's and a review's text is read (stages.mjs shownLines and its readers, moves.mjs readReview, reviewBlock
// and readerOf): what a comment, a fence or a mark hides is no answer, and a line that does not read is said.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { planGate, planPath } from './gates.mjs';
import { stageOrder, currentStages, currentSection, section, headText, stageText, deviates } from './stages.mjs';
import { principleList, principleAnswers, principleGaps, readReview, reviewBlock, readerOf } from './moves.mjs';
import { gatesBench, TOOLKIT, REPOS, user, PLAN_TEXT, ANSWERS, edit, review, withId, checkResult } from './gates-bench.mjs';

const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-plan-text-')));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
process.env.TOOLKIT_STATE_DIR = tmp; // never the real plans
process.env.TOOLKIT_LOCK_DIR = path.join(tmp, 'toolkit-measure.lock'); // never the real lock
const { session } = gatesBench(tmp);

const FORM = [{ id: 'A', name: 'Derived' }, { id: 'B', name: 'Same' }], HEAD = '### Principles review of S0 at abcdef1 (2026-12-10)', SEEN = 'an agent changed it and saw it';
test('a review\'s letters: each form accepted reads, each form refused is said by its line', () => {
  const of = (t) => principleAnswers(t, FORM);
  for (const t of ['A: met — x:1', '- A: met — x:1', '* A: met — x:1', 'A · Derived: met — x:1', '**A**: met — x:1', '**A:** met — x:1', '- **A · Derived**: met — x:1', '<result>A: met — x:1</result>', 'Two findings.\nA: met — x:1', 'A: met — x:1\nClass: y:2', 'A: met — x:1\n1.1: true — y:2', 'A: met — x:1\n### More y:2', 'A: met — x:1\n\ny:2', 'use `<!--` there\nA: met — x:1', 'an <!-- opener\nA: met — x:1', '<!-- a -->\nA: met — x:1', '```\na\n```\nA: met — x:1', '```\nA: met — old:1\n```\nA: met — x:1']) assert.deepEqual(of(t), { A: ['met — x:1'] }, t);
  for (const [t, why, n = 1] of [['A:met — x:1', 'no space after the colon'], ['A:not met — S3', 'no space after'], ['~~A: met — x:1~~', 'struck'], ['> A: met — x:1', 'not written'], ['#### A: met — x:1', 'not written'], ['A met — x:1', 'not written'], ['a: met — x:1', 'not written'], ['A: Met — x:1', 'not written'], ['1. A: met — x:1', 'not written'], ['A · Same: met — x:1', 'A is "Derived"'], ['\n<!--\nA: met — x:1\n-->', 'inside an HTML comment', 3], ['<!-- A: met — x:1 -->', 'inside an HTML comment'], ['<!--\nA: met — x:1', 'inside an HTML comment', 2], ['```\nA: met — x:1\n```', 'inside a code fence', 2], ['~~~md\n```\nA: met — x:1\n~~~', 'inside a code fence', 3], ['A: met — x:1\nA:met — y:1', 'no space after', 2], ['A: met — x:1\nA: fails, x:2', 'not written', 2], ['A: met — x:1\nA — not met, x:2', 'not written', 2], ['A: met — x:1\n**A · Derived** — broken at x:2', 'not written', 2], ['A: met — x:1\nA not met, x:2', 'not written', 2], ['A: met — x:1\n| A | not met | x:2 |', 'not written', 2], ['A: met — x:1\nPrinciple A: not met', 'not written', 2], ['A: met — x:1\nPrinciple A: fails, x:2', 'not written', 2], ['A: met — x:1\nA is not met: x:2', 'not written', 2], ['A: met — x:1\nB: met — x:1\nA and B: not met', 'not written', 3], ['- ```\n- ```\nA: met — x:1', 'inside a code fence', 3]]) assert.match(of(t).A?.join() || '', new RegExp(`^unread: line ${n}, "[^]*: ${why}`), t);
  assert.deepEqual(of('A reader has met its limit: met\nI met a case\nZ: none'), {}, 'prose sets out to answer nothing');
  for (const l of ['The rule §D 28 is not met by a note, and I said so', 'A case that is not met stays open', 'In B the check fails', 'I failed to break it', '- tests: 113 passed']) assert.deepEqual(of(`A: met — x:1\n\n${l}`), { A: ['met — x:1'] }, l);
  // (an answer that does not read unsettles its letter, however it is marked, and two on one line settle neither)
  for (const l of ['1. **A**: not met — a hack', '* **A** — not met: a hack', '2) A: fails', 'A is only partly met: a hack left', 'A isn’t met: a hack left', 'A: met in part — x:1', 'A: met except for two doors — x:1']) assert.match(of(`A: met — x:1\n\n${l}`).A[0], /^unread:/, l);
  { const two = of('A: met — x:1; B: not met — a hack\n\nB: met — x:1'); for (const id of ['A', 'B']) assert.match(two[id][0], /^unread: [^]*two letters answered in one line/, id); }
  for (const both of ['A and B', 'A, B', 'A, and B', 'A & B', 'A or B', 'A–B', 'A-B', 'A to B']) { const two = of(`A: met — x:1\nB: met — x:1\n\n${both}: not met — a hack left`); for (const id of ['A', 'B']) assert.match(two[id][0], /^unread:/, `${id}, of two answered as "${both}"`); }
  assert.match(of('A: met —\nx:1').A[0], /^met —\s+x:1$/, 'an answer wrapped after its dash');
  assert.deepEqual(of('A: met — x:1, where B is not met by S3\n\nA fail-closed reader is kept'), { A: ['met — x:1, where B is not met by S3'] }, 'a letter named on the way is prose');
  assert.match(of('A: met — bin/check:1\nA: not met — a hack left').A[0], /^unread: met and not met/, 'one report that says both has not answered');
  const on = { trees: [TOOLKIT] };
  assert.match(principleGaps(of('A: met — bin/check:1\nZ: met — bin/check:1'), on, FORM)[0].why, /^no answer; unread: line 2, "Z: met[^]*Z is no principle's letter/);
});
test('a stage table: a marked id is a stage, a row that names none is said, and a Deviation nobody sees waives nothing', () => {
  for (const m of ['1. ', '12) ', '- 1. ', '+ ']) assert.deepEqual(currentStages(`${m}\`\`\`\n   # c\n   \`\`\`\n## Current stage: S2\n`), ['S2'], `a fence opened on a list's line "${m}" ends where it closes`);
  const T = (rows, more = '') => `# P\n## Stages\n| Stage | Exit |\n|---|---|\n${rows}\n\n${more}`, of = (t) => { const o = stageOrder(t, '/p.md', [], () => null); return [o.stages.map((s) => `${s.id} ${s.done}`), o.gaps.length]; };
  assert.deepEqual(of(T('| **S0** base | `true` |\n| `S1` | `true` |')), [['S0 false', 'S1 false'], 0]);
  assert.deepEqual(of(T('| S0 | `true` |\n| Stage one | `true` |')), [['S0 false'], 1]);
  assert.deepEqual(of(`\`\`\`\n${T('| S9 | `true` |')}\n\`\`\`\n${T('| S0 | `true` |')}`), [['S0 false'], 0], 'a table in a fence is no table');
  const W = 'Deviation (2026-12-24): exit S0: ruled';
  assert.deepEqual([W, `<!-- ${W} -->`, `~~${W}~~`, `\`\`\`\n${W}\n\`\`\``].map((w) => of(T('| S0 | `true` |', w))[0][0]), ['S0 true', 'S0 false', 'S0 false', 'S0 false']);
});
test('a review\'s block: every line of it reads or is said, and it has one start and one end', () => {
  const read = (t) => readReview(t, { list: FORM, statements: ['1.1', '1.2'], first: 5 });
  const good = read(`A: met — x:1\n\n- B · Same: not met — S3\n1.1: true — ${SEEN}\n- 1.2: not shown — no one could open it`);
  assert.deepEqual([good.errors, good.letters, good.statements.map((s) => [s.id, s.answer, s.n])], [[], { A: ['met — x:1'], B: ['not met — S3'] }, [['1.1', 'true', 8], ['1.2', 'not shown', 9]]]);
  for (const [l, why] of [['A:met — x:1', 'no space after'], ['Z: met — x:1', 'Z is no principle'], ['A: partly met — x:1', 'not written'], ['**A**: met — x:1', 'not plain'], ['~~A: met — x:1~~', 'not plain'], [`A: met — x:1, though 1.1: false — ${SEEN}`, 'a second answer'], [`1.1:true — ${SEEN}`, 'not written .*no space after'], ['1.2: not shown', 'not written'], [`1.1: False — ${SEEN}`, 'not written'], [`1.1: true - ${SEEN}`, 'not written'], ['1.1: true — ok', 'its reason says nothing'], [`1.7: true — ${SEEN}`, '1.7 is no statement'], [`1.1: true — ${SEEN}, though 1.2: false`, 'a second answer'], [`#### 1.1: false — ${SEEN}`, 'a heading inside'], [`<!-- 1.1: true — ${SEEN} -->`, 'inside an HTML comment'], ['a note', 'neither']]) {
    const r = read(`B: met — x:1\n${l}`);
    assert.deepEqual([r.errors.length, r.errors[0]?.n, r.letters, r.statements], [1, 6, { B: ['met — x:1'] }, []], l); assert.match(r.errors[0].why, new RegExp(`^${why}`), l);
  }
  assert.deepEqual(read(`\`\`\`\n1.1: true — ${SEEN}\n\`\`\``).statements, []);
  assert.deepEqual(read('A: met — x:1; B: not met — a hack').errors.map((e) => e.id), ['A', 'B'], 'two letters in one line answer neither');
  const block = (t) => { const r = reviewBlock(t, 'S0'); return [r.block?.body.trim() ?? null, r.errors.map((e) => `${e.n} ${e.why.slice(0, 20)}`)]; };
  for (const [t, body, errors, why] of [
    [`# Log\n${HEAD}\nA: met\n### Notes\nit went well`, 'A: met', [], 'a heading as high ends it, and notes go under it'],
    [`${HEAD}\nA: met\n## Next\n`, 'A: met', [], 'so does a higher one'],
    [`${HEAD}\nA: met\n#### Notes\nB: met`, 'A: met\n#### Notes\nB: met', [], 'a deeper one is a line of it'],
    [`${HEAD}\nA: met\n### 1.1: false — lost\nB: met`, 'A: met\n### 1.1: false — lost\nB: met', [], 'nor does one that holds an answer'],
    [`${HEAD}\nA: met\n\`\`\`\n# sh\n\`\`\`\nB: met`, 'A: met\n```\n# sh\n```\nB: met', [], 'nor a line of a fence'],
    [`${HEAD}\nA: met\n### More\n1.1: false — lost`, 'A: met', ['4 an answer in no revi'], 'an answer past the end is said'],
    [`<!--\n${HEAD}\nA: met\n-->`, null, ['2 a review inside an H'], 'a block commented out'],
    [`\`\`\`\n${HEAD}\nA: met\n\`\`\``, null, ['2 a review inside a co'], 'a block in a fence'],
    [`${HEAD.replace('review', 'Review')}\nA: met`, null, ["1 a review's heading i"], 'a heading that does not read'],
    [`${HEAD.replace('S0', 'S1')}\nA: met`, null, [], "another stage's"],
    [`${HEAD}\nA: met\n${HEAD.replace('10)', '09)')}\nB: met`, 'A: met', ['3 a second review of S0'], 'of two, the second is said, whatever its date'],
    [`${HEAD.replace('-10)', '-99)')}\nA: met`, null, ["1 a review's heading i"], 'a day no calendar has'],
  ]) assert.deepEqual(block(t), [body, errors.map((e) => e.slice(0, e.indexOf(' ') + 21))], why);
});
test('the push gate reads a reviewer\'s report by the one reader: hidden and misformed answers hold it, by their line', () => {
  const s = session([user('build it'), edit('a.mjs', 200)]), [a, b, c] = principleList(), rest = ANSWERS.split('\n').filter((l) => ![a, b, c].some((p) => l.startsWith(`${p.id}: `))).join('\n');
  fs.writeFileSync(planPath(s.id), PLAN_TEXT);
  const push = (id) => String(planGate(s.id, s.file, REPOS, { id, name: 'Bash', input: { command: 'git push' } }, TOOLKIT)), add = (id, text) => fs.appendFileSync(s.file, [withId(review(), id), checkResult(id, text)].map((x) => JSON.stringify(x)).join('\n') + '\n');
  try {
    add('c1', `${a.id}:met — bin/check:1\n<!--\n${b.id}: met — bin/check:1\n-->\n\`\`\`\n${c.id}: met — bin/check:1\n\`\`\`\n${rest}`);
    const said = push('c2');
    for (const [p, why] of [[a, 'line 1, [^\\n]*no space after the colon'], [b, 'line 3, [^\\n]*inside an HTML comment'], [c, 'line 6, [^\\n]*inside a code fence']]) assert.match(said, new RegExp(`\\n  ${p.id} · ${p.name}: unread: ${why}`));
    add('c3', [a, b, c].map((p) => `${p.id}: met — bin/check:1`).join('\n'));
    assert.doesNotMatch(push('c4'), /of the \d+ principles/, 'asked again and answered, it holds nothing');
  } finally { s.clean(); }
});

test('a table: one a stage has two rows of says the second, and a log\'s own table of times is no stage table', () => {
  const T = (rows, more = '') => `# P\n## Stages\n| Stage | Exit |\n|---|---|\n${rows}\n\n${more}`, of = (t) => { const o = stageOrder(t, '/p.md', [], () => null); return [o.stages.map((s) => s.id), o.gaps]; };
  const [ids, gaps] = of(T('| S0 | `true` |\n| S0 | `false` |'));
  assert.deepEqual(ids, ['S0']); assert.match(gaps.join(), /^one row for S0: "\| S0 \| `false` \|" is a second/);
  assert.deepEqual(of(T('| S0 | `true` |', '# Log\n| Stage | Time |\n|---|---|\n| build | 3s |')), [['S0'], []]);
  assert.equal(of(T('| Stage one | `true` |'))[1].length, 1, 'a plan whose one stage table names no stage is told');
});
test('a waiver is a line of its own that a reader sees: never one quoted, in code, or in a comment opened within a sentence', () => {
  const W = 'Deviation (2026-12-24): exit S0: ruled', yes = (t) => deviates(t, 'exit S0');
  for (const t of [W, `- ${W}`, `**Deviation (2026-12-24):** exit S0: ruled`, `Note <!-- half\n\n${W}`]) assert.equal(yes(t), true, t);
  for (const t of [`\`${W}\``, `> ${W}`, `~~${W}~~`, `    ${W}`, `Note <!--\n${W}\n-->`, `Note <!-- a -->\n<!--\n${W}\n-->`]) assert.equal(yes(t), false, t);
});
test('every reader of a plan reads what it shows: a stage, a section and the head pass over what a comment or a fence holds', () => {
  const t = '# P\n<!--\nCurrent stage: S9\n## Aim\nhidden\n-->\n## Aim\nseen\n```\n# no heading\ncmd\n```\n## Current stage: S0\nits line\n<!-- - F1 gone -->\n```\nCurrent stage: S3\n```\n# Log\nold\n';
  assert.deepEqual(currentStages(t), ['S0']);
  assert.equal(section(t, 'Aim'), 'seen\n```\n# no heading\ncmd\n```\n', "a fence's own lines are the section's, and none is a heading");
  assert.match(currentSection(t), /^its line/); assert.doesNotMatch(currentSection(t), /F1|S3/);
  assert.match(headText(t), /cmd/); assert.doesNotMatch(headText(t), /hidden|S9|old/);
  assert.match(stageText(t, 'S0'), /its line/); assert.equal(headText(t).split('\n').length, t.split('\n').length, 'the lines keep their numbers');
});
test('a review\'s block: an answer under any heading after it is said, and so is a heading of its own written another way', () => {
  const own = `${HEAD}\nA: met — x:1\n`, says = (t) => reviewBlock(t, 'S0').errors.map((e) => e.why.split(',')[0]);
  assert.deepEqual(says(`${own}### Notes\nfine\n### More\nB: not met — S3`), ['an answer in no review']);
  assert.deepEqual(says(`${own}### Principles review of S1 at abcdef1 (2026-12-10)\nB: met — x:1\n`), [], "another stage's block is its own");
  for (const t of [`${own}# Next\nB: met — x:1`, `### Review of S0\nB: not met — S3\n${own}`, `### What was found\nB: not met — S3\n${own}`, `B: not met — S3\n${own}`]) assert.deepEqual(says(t), ['an answer in no review'], t);
  for (const t of [`### Principles review, again\nfine\n${own}`, `${own}### Principles review\nfine`]) assert.match(says(t).join(), /^a review's heading is/, t);
  assert.deepEqual(says(`### Review of S1\nB: not met — S3\n${own}`), [], "another stage's, however it is headed, is that stage's to say");
  assert.match(says(`### Principles review for S0\nB: not met — S3\n${own}`).join(), /^a review's heading is/);
  for (const h of ['Principle review of S0', 'Review of the principles of S0', 'S0: principles reviewed', 'Review of S0 at abcdef1 (2026-12-10)']) assert.match(says(`### ${h}\nB: not met — S3\n${own}`).join(), /^a review's heading is/, h);
  for (const t of ['Notes on S0, for a reviewer\nfine', 'Notes on the sweep of S0\n- tests: 113 passed', 'Notes\nA — the first way; B — the second\nthe limit is not met in I/O']) for (const title of [undefined, 'Exit sweep']) assert.deepEqual(reviewBlock(`### ${t}\n${own}`, 'S0', title).errors, [], t);
  for (const l of ['A is not met: x:2', '| A | not met |', '**B** not met']) assert.deepEqual(says(`### Notes\n${l}\n${own}`), ['an answer in no review'], l);
});
test('the agent a sweep names: found by its id among what Claude Code keeps, with its kind, its task and when it was sent it', () => {
  const at = path.join(tmp, 'kept', 'proj', 'sess', 'subagents'); fs.mkdirSync(at, { recursive: true });
  fs.writeFileSync(path.join(at, 'agent-abc12345.jsonl'), '{"type":"attachment","timestamp":"2026-12-24T19:00:00.000Z"}\n{"type":"user","timestamp":"2026-12-24T20:00:00.000Z","message":{"content":"Read the docs of S7"}}\n{"type":"user","timestamp":"2026-12-24T21:00:00.000Z"}\n'); fs.writeFileSync(path.join(at, 'agent-abc12345.meta.json'), '{"agentType":"Explore"}');
  fs.writeFileSync(path.join(at, 'agent-def12345.jsonl'), 'torn');
  assert.deepEqual(['abc12345', 'def12345', 'aaaaaaaa'].map((id) => readerOf(id, path.join(tmp, 'kept'))), [{ kind: 'Explore', began: '2026-12-24T20:00:00.000Z', asked: 'Read the docs of S7', reports: [] }, { kind: '', began: '', asked: '', reports: [] }, null]);
  // (each report it handed back that was taken, one refused by a hook being none; its last plain words only where it handed none back)
  const line = (type, ...content) => `${JSON.stringify({ type, message: { content } })}\n`, hand = (id, message) => line('assistant', { type: 'tool_use', id, name: 'SubagentHandback', input: { message } }), back = (id, is_error) => line('user', { type: 'tool_result', tool_use_id: id, is_error, content: 'docs: clean' });
  fs.writeFileSync(path.join(at, 'agent-fed12345.jsonl'), hand('1', 'docs: clean, long') + back('1', true) + hand('2', 'docs: 2 left') + back('2', false) + line('assistant', { type: 'text', text: 'done' }));
  assert.deepEqual(readerOf('fed12345', path.join(tmp, 'kept')).reports, ['docs: 2 left']);
  fs.writeFileSync(path.join(at, 'agent-fee12345.jsonl'), line('assistant', { type: 'text', text: 'docs: 1 left' }) + line('assistant', { type: 'text', text: 'done' }));
  assert.deepEqual(readerOf('fee12345', path.join(tmp, 'kept')).reports, ['done']);
});
