#!/usr/bin/env node
// What the dashboard does with text the Figma file wrote: renders it escaped,
// hands it to a model as data, and runs nothing a model wrote until a person
// has read it (toolkit review, 2026-10-31). Run: node tools/docs-site/test-dashboard-safety.mjs
//
// The page is browser-only, so the pure parts are lifted from its own source
// and run here, and the order of the fix path is read from it.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

let n = 0;
const ok = (name, cond, why = '') => { n++; assert.ok(cond, `${name}${why ? `\n${why}` : ''}`); console.log('ok', name); };
const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const queue = read('./src/dashboard/queue.js');
const astro = read('./src/dashboard/Dashboard.astro');
// the site's own escaper, lifted: its module reads Astro's import.meta.env at load
const format = read('./src/lib/format.js');
const esc = vm.runInNewContext(format.slice(format.indexOf('export const esc = ') + 'export const esc = '.length, format.indexOf('\n', format.indexOf('export const esc = '))).replace(/;$/, ''));
const lift = (src, name) => { const a = src.indexOf(`const ${name} = `); return src.slice(a, src.indexOf('\n};', a) + 3); };
const fnBody = (src, name) => { const a = src.indexOf(`function ${name}(`); let i = src.indexOf('{', a), d = 0; for (; i < src.length; i++) { if (src[i] === '{') d++; else if (src[i] === '}' && --d === 0) break; } return src.slice(a, i + 1); };

// a list-only row leads with its check, which rows.mjs stores as the scanner wrote it
const ctx = vm.createContext({ esc, sentence: (s) => String(s).trim() + '.' });
vm.runInContext(`${lift(queue, 'problem')}; this.problem = problem;`, ctx);
const hostile = 'names differ <img src=x onerror=alert(1)>';
const cells = ctx.problem({ where: 'Page list', check: hostile, fix: ['Page list: a, b'] });
ok('a row\'s check, quoting the file, reaches the markup cell escaped', cells[0].includes('&lt;img') && !cells[0].includes('<img'), cells[0]);

// Ask: what the file wrote reaches the prompt quoted, so a layer named like a line of the prompt stays data (§D 24)
const ask = read('./src/dashboard/ask.js');
ok('Ask quotes the library name and each row\'s where, problem and recommendation', /JSON\.stringify\(ctx\.libName\)/.test(ask) && ['r.where', 'r.fix', 'r.rec'].every((f) => ask.includes(`JSON.stringify(strip(${f}))`)));

// Fix this and Fix all: the model's code is shown and approved before the bridge runs it, and stored only then
const doRow = fnBody(queue, 'fixRows'), planFix = fnBody(queue, 'planFix'), fixUi = lift(queue, 'fixUi');
const approve = doRow.indexOf('await waitForRun()'), stored = doRow.indexOf('appliedCode: plan.code'), run = doRow.indexOf('bridge.exec(plan.code, { does: "writes", asked: "the fix the person ran" })');
ok('a fix runs only after the maintainer approves it, and is recorded only then', approve > 0 && approve < stored && stored < run && /if \(!chosen\) \{/.test(doRow));
ok('only the changes left ticked run', /const chosen = await waitForRun\(\)/.test(doRow) && /for \(let i = 0; i < chosen\.length; i\+\+\)/.test(doRow));
ok('the approval shows the code and every model sentence as text, never markup', /pre\.textContent = plan\.code/.test(fixUi) && !/innerHTML|insertAdjacentHTML/.test(fixUi + doRow + planFix));
ok('the window asks before it runs, with Cancel first and focused, and Run a plain button the run listens to', /id="fixDialog"/.test(astro) && /value="cancel" id="fixCancel" autofocus/.test(astro) && /type="button" id="fixRun"/.test(astro));
ok('Run does nothing while it is aria-disabled', /if \(run\.getAttribute\("aria-disabled"\) === "true"\) return;/.test(fnBody(queue, 'waitForRun')));
ok('Stop ends the run after the change in hand', /if \(stop \|\| gone\) \{ fixUi\.set\(id, "skip"/.test(doRow));

// the fix prompt is filled with JSON strings, in one pass, which the template frames as data
for (const k of ['FINDING', 'REC', 'WHERE']) ok(`the fix prompt's ${k} is a JSON string, so a quote in a name cannot end it`, new RegExp(`${k}: JSON\\.stringify\\(`).test(planFix));
// every prompt the page fills from file text is filled in one pass, by one function
const { fillPrompt } = await import('./src/dashboard/prompt.js');
const filled = fillPrompt('FIGMA\n{{FIGMA}}\nCODE\n{{CODE}}\n{{OTHER}}', { FIGMA: JSON.stringify([{ name: 'Card {{CODE}}' }]), CODE: JSON.stringify([{ name: 'Card' }]) });
ok('a {{…}} inside a value is left as written, and a key the values lack stays a placeholder',
  filled.includes('"Card {{CODE}}"') && filled.split('"Card"').length === 2 && filled.endsWith('{{OTHER}}'), filled);
const audit = read('./src/dashboard/audit.js');
ok('the fix, judge and pairing prompts are each filled by fillPrompt in one pass, never key by key',
  /fillPrompt\(fixTemplate, values\)/.test(planFix) && /fillPrompt\(judgeTemplate, \{/.test(fnBody(audit, 'judgeOnce')) && /fillPrompt\(sc\.pairing, \{/.test(audit)
  && !/split\("\{\{" \+/.test(audit + queue) && !/\.replace\(\/\\\{\\\{/.test(audit + queue));
ok('one window at a time: a press while a fix runs does nothing', /if \(fixing \|\| !ids\.length\) return;/.test(doRow));
const note = fnBody(queue, 'answerNote');
ok('the note prompt gives the file\'s text as JSON strings', ['THE FINDING: " + JSON.stringify(', 'THE ADVICE GIVEN: " + JSON.stringify(', 'THE COMPONENT: " + JSON.stringify('].every((x) => note.includes(x)));
console.log(`${n}/${n} passed`);
