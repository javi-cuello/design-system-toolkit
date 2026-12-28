#!/usr/bin/env node
/* plan-gaps.mjs: a plan is ready for the person only when each gap's way was judged to work (toolkit-standard §D 10), on made-up folders. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ok, passed } from './fixtures/checks.mjs';

const tool = fileURLToPath(new URL('plan-gaps.mjs', import.meta.url)), root = fs.mkdtempSync(path.join(os.tmpdir(), 'plan-gaps-'));
let made = 0;
// (a file whose text is null is a folder)
const run = (files, ...args) => {
  const dir = path.join(root, String(++made));
  fs.mkdirSync(dir);
  for (const [f, text] of Object.entries(files)) if (text === null) fs.mkdirSync(path.join(dir, f)); else fs.writeFileSync(path.join(dir, f), text);
  const r = spawnSync(process.execPath, [tool, dir, ...args], { encoding: 'utf8' });
  return { code: r.status, lines: (r.stdout.trimEnd() || r.stderr).split('\n') };
};
const READ = 'to be read by a hand that made none of the proofs: each ran on the cases that failed and as many new ones, no way that broke twice is kept, each number says what its answers do, and nothing is left open in other words';
const gaps = (...rows) => ['# Limits', '', '| Gap | Found | Way | Next |', '|---|---|---|---|', ...rows].join('\n');
const trials = (...rows) => ['# Trials', '', '| Id | Claim | Standing | Result |', '|---|---|---|---|', ...rows].join('\n');
const T1 = '| T1 | fast | judged missed | 3 s |', T2 = '| T2 | cached | judged met | 0.4 s |', G1 = '| T1 | slow | cache it | T2 |';
const plan = (over = {}) => ({ 'limits.md': gaps(G1), 'trials.md': trials(T1, T2), 'draft-1.md': '# Plan\nBuild the cache.', ...over });
const same = (name, got, code, lines) => ok(name, got.code === code && JSON.stringify(got.lines) === JSON.stringify(lines), got);
const count = (shown, of, numbered = 0) => `ways shown: ${shown} of ${of}, ${numbered} more rest on a number`;
// at the end: green, or red with these lines and what is left to read; `always`: a red the plain run says too
const ready = (name, files, ...n) => same(name, run(files, '--final'), 0, [count(...n), READ]);
const waits = (name, files, n, ...lines) => { same(name, run(files, '--final'), 1, [count(...n), ...lines, READ]); same(`${name}: only counted before the end`, run(files), 0, [count(...n)]); };
const always = (name, files, n, ...lines) => { const r = run(files); same(name, r, 1, [count(...n), ...lines]); ok(`${name}: at the end too`, run(files, '--final').code === 1); };

ready('a plan whose every gap has a way judged to work is ready', plan(), 1, 1);

// the trials' standing: one word of a closed list, the whole cell
const standing = (word, result = '') => plan({ 'trials.md': trials(T1, `| T2 | cached | ${word} | ${result} |`) });
for (const word of ['idea', 'running']) waits(`a gap whose way is only an idea is refused by name (${word})`, standing(word), [0, 1], 'T1: the way to close it is not shown yet (T2)');
waits("a way met by its maker's count is refused", standing('made', 'MET, JUDGED by me'), [0, 1], "T1: the way to close it has its maker's count only, no judge's (T2)");
ready('a standing is read in any case, and the result\'s words are not read', standing('Judged Met', 'NOT the first time, PARTLY by luck'), 1, 1);
for (const word of ['MET, never JUDGED', 'JUDGED and MET', 'judged met, nearly', 'met', '']) always(`a standing off the list is refused: "${word}"`, standing(word), [0, 1], `trials.md:6: T2's standing is "${word.toLowerCase()}", not one of idea, running, made, judged met, judged missed, number`);
always('a trials table with no Standing column is refused', plan({ 'trials.md': '| Id | Claim | Result |\n|---|---|---|\n| T1 | fast | NO |\n| T2 | cached | JUDGED, MET |' }), [0, 1], 'trials.md:1: the trials table has no Standing column');
always('a missed trial with no gap row is refused', plan({ 'trials.md': trials(T1, T2, '| T4 | small | judged missed | 9 MB |') }), [1, 1], 'trials.md:7: T4 missed its mark and has no row in the gaps table');

// one row an id, whole, under a header that is read
always('a trial on two rows is refused, whatever they say', plan({ 'trials.md': trials('| T1 | fast | judged missed | |', '| T2 | cached | judged missed | |', T2), 'limits.md': gaps(G1, '| T2 | big | cut it | T2 |') }), [0, 2],
  'trials.md:7: T2 has a row already, at trials.md:6', 'limits.md:5: T1: every next try has missed too: a new idea is due', 'limits.md:6: T2: every next try has missed too: a new idea is due');
always('a gap on two rows is refused', plan({ 'limits.md': gaps(G1, '| T1 | big | cut it | T2 |') }), [1, 1], 'limits.md:6: T1 has a row already, at limits.md:5');
always('a stray pipe is refused: a row has as many cells as its header', plan({ 'limits.md': gaps(G1, '| T3 | a|b | cut it | T2 |') }), [1, 1], 'limits.md:6: 5 cells under 4 headings, so the row is not read');
always('a short row is refused', plan({ 'trials.md': trials(T1, T2, '| T3 | small | idea |') }), [1, 1], 'trials.md:7: 3 cells under 4 headings, so the row is not read');
always('a row with no pipe at its start is a row', plan({ 'limits.md': `${gaps(G1)}\nT3 | big | T2` }), [1, 1], 'limits.md:6: 3 cells under 4 headings, so the row is not read');
always('a row whose first cell is no id is refused', plan({ 'limits.md': gaps(G1, '| T3 and T4 | big | cut it | T2 |') }), [1, 1], 'limits.md:6: "T3 and T4" is no id, so the row is not read');
ready('a pipe set as text is no cell', plan({ 'limits.md': gaps('| T1 | a \\| b | cache it | T2 |') }), 1, 1);
ready('an id may end in a letter', plan({ 'limits.md': gaps(G1, '| T1b | big | cut it | T2 |') }), 2, 2);
always('a second table of another heading is said', plan({ 'limits.md': `${gaps(G1)}\n\n| Gap | Found | Next try |\n|---|---|---|\n| T3 | big | T9 |` }), [1, 1], 'limits.md:7: a table of another heading, so none of it is read (gap | found | next try)');
always('…in a file of its own too', plan({ 'more.md': '| Gap | Found | Next step |\n|---|---|---|\n| T7 | slow | an idea |' }), [1, 1], 'more.md:1: a table of another heading, so none of it is read (gap | found | next step)');
always('a row under no header is said', plan({ 'limits.md': `${gaps(G1)}\n\n## Later\n| T3 | big | cut it | T2 |` }), [1, 1], 'limits.md:8: a row under no header, so it is not read');
ready('rows after a line of prose are still read, and a second table of the same heading', plan({ 'limits.md': `${gaps(G1)}\n\nLater:\n\n| T3 | big | cut it | T2 |\n\n${gaps('| T5 | dull | paint it | T2 |')}` }), 3, 3);
ready('a table inside a code fence is not read', plan({ 'limits.md': `${gaps(G1)}\n\n\`\`\`\n| T3 | big | cut it | T9 |\n\`\`\`` }), 1, 1);
ready('another file\'s tables are its own', plan({ 'notes.md': '| Id | What |\n|---|---|\n| T1 | x |' }), 1, 1);

// a gap's last cell: ids of trials, and nothing else
const T3 = '| T3 | small | judged met | 1 MB |', T4 = '| T4 | neat | judged met | yes |';
const next = (cell) => plan({ 'limits.md': gaps(`| T1 | slow | cache it | ${cell} |`), 'trials.md': trials(T1, T2, T3, T4) });
ready('two ways, both shown', next('T2, T3'), 1, 1);
for (const [cell, ...odd] of [['T2–T4', 'T2–T4'], ['T3 (unlike T2)', 'T3 (unlike T2)'], ['t3', 't3'], ['S3', 'S3'], ['T2, then we see', 'then we see'], ['NOT SOLVED', 'NOT SOLVED'], ['T2 T3', 'T2 T3']]) {
  always(`a last cell that is no list of trials is refused: ${cell}`, next(cell), [0, 1], ...odd.map((o) => `limits.md:5: T1 names "${o}", which is no trial`));
}
for (const cell of ['', 'T2,']) always(`a last cell with nothing where a trial belongs is refused: "${cell}"`, next(cell), [0, 1], 'limits.md:5: T1 names nothing where a trial belongs');
always('a way that missed is replaced', next('T1'), [0, 1], 'limits.md:5: T1: every next try has missed too: a new idea is due');
waits('two ways, one of them shown, wait for the other', plan({ 'limits.md': gaps('| T1 | slow | both | T2, T3 |'), 'trials.md': trials(T1, T2, '| T3 | small | idea | |') }), [0, 1], 'T1: the way to close it is not shown yet (T3)');

// the draft
const draft = (text, more = {}) => plan({ 'draft-1.md': `# Plan\n${text}`, ...more });
for (const line of ['The cache is under test.', 'Under judgement', 'the queue, not tried', 'Is it still open?', 'TODO: the queue', '| queue | NOT SOLVED |', 'Size: to be decided', 'Size: TBD']) {
  waits(`a draft line still open is refused: ${line}`, draft(line), [1, 1], `draft-1.md:2 still open: ${line}`);
}
for (const line of ['A user who has not yet signed in sees the form.', 'The mastodon stays.']) ready(`an honest line passes: ${line}`, draft(line), 1, 1);
ready('only the newest draft is read, by its number, and no table in a draft', draft('TBD', { 'draft-2.md': 'TBD', 'draft-10.md': '| Must | Next |\n|---|---|\n| fly | T9 |', 'draft-11-answers.md': 'TBD', 'draft-9-to-read.md': 'TBD' }), 1, 1);
for (const f of ['Draft-3.md', 'draft.md', 'draft-3.txt', 'draft_3.md', 'draft-03.md', 'DRAFT final.md']) waits(`a draft of another shape is named: ${f}`, plan({ [f]: 'TBD' }), [1, 1], `${f} is no draft-<n>.md and no draft-<n>-<word>.md, so it is not read`);
waits('a folder named as a draft is named', plan({ 'draft-4.md': null }), [1, 1], 'draft-4.md is no draft-<n>.md and no draft-<n>-<word>.md, so it is not read');
ready('a folder whose name ends in .md is no file to read', plan({ 'old.md': null }), 1, 1);

// a trial only the finished thing can answer
const number = (line, word = 'number') => plan({ 'limits.md': gaps('| T1 | slow | cache it | T2, T5 |'), 'trials.md': trials(T1, T2, `| T5 | how fast in use | ${word} | |`), 'draft-1.md': `# Plan\n${line}` });
ready('a trial that only gives a number holds no gap, which is counted apart', number('T5 is not tried: under 1 s ship, over it cut the list.'), 0, 1, 1);
waits('…and holds it where it does not stand so', number('Build it.', 'idea'), [0, 1], 'T1: the way to close it is not shown yet (T5)');
for (const line of ['The queue is not tried.', 'T5 tells the speed; T2 is not tried.','T51 is not tried.', 'T5 is still open.', 'T5 is under test, the queue TBD.']) waits(`a number excuses its own line, for "under test" and "not tried" alone: ${line}`, number(line), [0, 1, 1], `draft-1.md:2 still open: ${line}`);

ready('an empty gaps table is a plan that knows no gap', plan({ 'limits.md': gaps(), 'trials.md': trials() }), 0, 0);
same('a plan with none of these files is not ready, and says nothing was checked', run({}, '--final'), 1, ['no gaps table: nothing checked', 'no gaps table (a header ending in Next), so no gap was checked', 'no draft-<n>.md, so no line of the proposal was read', READ]);
same('…and is no red before then', run({ 'notes.md': 'TBD' }), 0, ['no gaps table: nothing checked']);
ok('a folder that is not there, or an option it does not know, is a usage error', spawnSync(process.execPath, [tool, path.join(root, 'none')]).status === 2 && spawnSync(process.execPath, [tool, root, '--fast']).status === 2);
fs.rmSync(root, { recursive: true });
passed();
