#!/usr/bin/env node
/* Testing the runtime rules milestone 2 holds beside its marks (REFERENCE.md, Beside the marks), on hand-made plants: the
   plan's runtime rules due at milestone 2. Each sound fake passes in silence and each plant is named. Exit 0 when every one is
   judged as it should be. Written by the test's hand. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadCase, differ, overBudget, factsOf } from './case.mjs';
import { judged } from './m1-button.mjs';
import { towardsPageMissing, limitsRed, questionsLine, exitOf, keepsQuestions } from './runtime.mjs';

const c = loadCase();
let bad = 0;
const check = (name, ok, said) => { if (ok) console.log(`${name}: ${said}`); else { bad++; console.log(`${name}: MISJUDGED (${said})`); } };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'round-trip-runtime-'));

try {
/* facts' stdout is read whole (REFERENCE.md, The interface the builder must meet): JSON alone passes; text before or after it is named. */
{
  const sound = factsOf('{"facts": []}\n');
  check('facts: JSON alone', Array.isArray(sound.facts), sound.why || 'read');
  const before = factsOf('taking the start\n{"facts": []}\n');
  check('facts: text before its JSON', /text before its JSON/.test(before.why || ''), before.why || 'accepted');
  const after = factsOf('{"facts": []}\ndone\n');
  check('facts: text after its JSON', /no JSON alone/.test(after.why || ''), after.why || 'accepted');
}
/* By the plan's rule that the original is the judge: Figma shut, the figma leg is not checked and the milestone cannot be ready. */
{
  const shut = judged(c, { name: 'figma', unchecked: 'Figma is shut: no scratch file was reached' });
  check('Figma shut', !shut.holds && /not checked/.test(shut.line), shut.line);
}
/* m2's exit is judged from every line it prints (exitOf): all holding is 0; each line beside the marks planted red, and the
   picture step not built yet, is 1. */
{
  const sound = ['m2 button: 6 of 6 marks hold', '2a every fact has a home: holds', 'capabilities: holds: every entry is held', 'pictures: holds', 'towards the page: holds: each is listed', 'the same twice: holds', 'times: take 0.20 s; budgets 1 s, draw 10 s', 'questions: 1 asked, 3 the last time', 'limits.md: holds'];
  check('every line holds', exitOf(sound) === 0, `exit ${exitOf(sound)}`);
  const plants = {
    'capabilities: fails: 2 entries neither held nor named': 'capabilities:', 'capabilities: not checked: Chrome did not start': 'capabilities:',
    "pictures: not checked: milestone 3's comparer does not exist yet": 'pictures:', 'towards the page: fails: facts.json lists no event': 'towards the page:',
    'the same twice: fails: x.json: bytes differ': 'the same twice:', 'times: take 1.50 s; budgets 1 s, draw 10 s; fails: take 1.50 s, over its 1 s': 'times:',
    'questions: fails: 3 asked, 1 the last time': 'questions:', 'limits.md: fails: 1 rows: C: no next (a limit)': 'limits.md:', 'limits.md: not checked: no limits.md': 'limits.md:',
  };
  for (const [line, label] of Object.entries(plants)) {
    const lines = sound.map((l) => (l.startsWith(label) ? line : l));
    check(`${line.slice(0, 40)}… planted`, exitOf(lines) === 1, `exit ${exitOf(lines)}`);
  }
}
/* By the plan's rule on what a component does towards its page: facts.json holds all four; each taken out is named. */
check('the four towards the page', !towardsPageMissing(c.facts).length, 'facts.json holds each');
for (const [what, out] of [['event', (f) => f.kind === 'event'], ['form', (f) => f.kind === 'role' && f.value?.type === 'submit'], ['spoken name', (f) => f.kind === 'spoken'], ['attributes', (f) => f.kind === 'attribute']]) {
  const gone = towardsPageMissing(c.facts.filter((f) => !out(f)));
  check(`no ${what} planted`, gone.length === 1 && gone[0] === what, `named ${JSON.stringify(gone)}`);
}
/* By the plan's rule of the same bytes and the budgets: two runs' folders compared byte for byte; a time over its budget is named, one within it is not. */
{
  const a = path.join(tmp, 'a'), b = path.join(tmp, 'b');
  for (const d of [a, b]) { fs.mkdirSync(d); fs.writeFileSync(path.join(d, 'x.json'), '{"v":1}\n'); }
  check('two runs the same', !differ(a, b).length, 'silent');
  fs.writeFileSync(path.join(b, 'x.json'), '{"v":1} \n');
  const d = differ(a, b);
  check('one byte differs', d.length === 1 && d[0] === 'x.json: bytes differ', `named ${JSON.stringify(d)}`);
  const over = overBudget([{ verb: 'take', s: 1.5 }, { verb: 'draw', s: 9 }, { verb: 'facts', s: 0.2 }]);
  check('a run over its budget', over.length === 1 && over[0] === 'take 1.50 s, over its 1 s', `named ${JSON.stringify(over)}`);
}
/* By the plan's rule that a limit is a thing to get past: a row with no next, or no owner in later-owners, is named; the questions are printed beside the last count. */
{
  const head = '| From | The limit found | What should get past it | The stronger way, first work of its stage | Next |\n|---|---|---|---|---|\n';
  const owners = '| source | row | owner | why |\n|---|---|---|---|\n| limits | A | S0 M6 | x |\n| limits | C | S0 M2 | x |\n| BUILD-LIST | B | S0 M3 | x |\n';
  check('a sound limit', !limitsRed(`${head}| A | a limit | a way | old stage | SW16 |\n`, owners).length, 'silent');
  const red = limitsRed(`${head}| B | a limit | a way | X20 | SW16 |\n| C | a limit | a way | X20, S6 |  |\n`, owners);
  check('no owner, no next', red.length === 2 && red[0] === 'B: no owner in later-owners (a limit)' && red[1] === 'C: no next (a limit)', `named ${JSON.stringify(red)}`);
  check('no row', limitsRed(head, owners).length === 1, 'named');
  const f = path.join(tmp, 'questions.tsv');
  const first = questionsLine('m2 button', 3, { file: f, keep: true }), second = questionsLine('m2 button', 1, { file: f }), more = questionsLine('m2 button', 4, { file: f });
  check('questions beside the last count', first.line === 'questions: 3 asked, no count before' && second.line === 'questions: 1 asked, 3 the last time', `${first.line}; ${second.line}`);
  check('more questions than the last time', more.line === 'questions: fails: 4 asked, 3 the last time', more.line);
}
/* The questions are kept only when exit.mjs says so with the nonce it wrote for that run: a hand-set value is refused. */
{
  const f = path.join(tmp, 'keep-questions-1.nonce'), nonce = 'a'.repeat(32);
  check('a hand-set "1" keeps nothing', !keepsQuestions('1', f), 'refused');
  check('a nonce with no file keeps nothing', !keepsQuestions(nonce, f), 'refused');
  fs.writeFileSync(f, `${nonce}\n`);
  check("exit.mjs's nonce, beside its file, keeps the count", keepsQuestions(nonce, f), 'kept');
  check('another nonce keeps nothing', !keepsQuestions('b'.repeat(32), f), 'refused');
}
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(bad ? `test-runtime: ${bad} plant(s) misjudged` : 'test-runtime: every sound fake silent and every plant named (the plan\'s runtime rules)');
process.exitCode = bad ? 1 : 0;
