#!/usr/bin/env node
// tools/component-contract/coverage.mjs: every cell from its general source, classified by tags and waivers, and the
// guard red on what is neither. Run by bin/check.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { tally } from '../shared/count.mjs';
import { scratchRepo } from '../shared/scratch-repo.mjs';
import { cells, readTags, tagsIn, classify, table, editorRows, waiversFor, changesOf, startItems, featureItems, sourceItems } from './coverage.mjs';
import { COMPONENTS, A11Y_PAGES } from '../shared/kb-facts.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
let n = 0;
const ok = (name, cond, detail) => { n++; assert.ok(cond, `${name}${detail === undefined ? '' : `: ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`}`); console.log('ok', name); };

// a fixture toolkit: three capabilities (one each way), two CSS properties, one kind, one fact, one test file
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'coverage-'));
const { git, put: write } = scratchRepo(root);
write('tools/component-contract/capabilities.json', JSON.stringify([
  { id: 'gap', relation: 'same' }, { id: 'smoothing', relation: 'figma-only' }, { id: 'outline', relation: 'css-only' }]));
write('tools/component-contract/css-properties.json', JSON.stringify({ source: 'fixture', properties: ['color', 'speak'] }));
write(`${COMPONENTS}/switch.md`, '# Switch\n\n```kb-facts\n{"kind":"switch","parts":[],"sources":[]}\n```\n');
for (const [prefix, rel] of Object.entries(A11Y_PAGES)) write(rel, prefix === 'code-a11y' ? '# A\n\n## Names\n\n- [required] Name it. <!-- id: code-a11y.names.1 -->\n' : '# B\n');
write('tools/x/test-x.mjs', [
  '  // covers derive,to-code: gap',
  '  ok(\'a\', true);',
  '// covers surfaced as an exception (prose, not a tag)',
  '  // covers probe: color',
  '  // covers markup: switch',
  '  // covers kb: code-a11y.names.1',
  '  // covers walk: smoothing',
].join('\n'));
write('tools/x/helper.mjs', '// covers walk: gap\n');
// the scenario cells' evidence: a standard with two handles, a test file, a tool with a flag, a check with a step and a suite, an editor
write('standards/toolkit-standard.md', '## Part D\n\n### 27 · The source\n\n### C — Handles\n');
write('standards/code-standard.md', '1. **Markup stands.** x\n');
write('tools/x/test-s.mjs', "ok('a draft is saved as the official contract');\n// ok('only said in a comment');\nconst only = 'a string that is no test name';\n");
write('tools/x/test-chrome.mjs', "if (!chrome) process.exit(77);\nok('a draft opens in the browser');\n");
write('tools/x/measure.mjs', "// --count --project\n");
write('bin/check', 's_demo() {\n}\ntools/x/test-s.mjs    -\n');
write('tools/contract-editor/serve.mjs', "if (action === 'save-official') {}\nif (action === 'archive') {}\n");
write('tools/contract-editor/props.mjs', '');
write('tools/contract-editor/test-props.mjs', '');
write('tools/contract-editor/icons.mjs', '');
git('init', '-q');
git('add', '-A');
// a scratch test file nobody committed: its tags are never read, so it cannot turn the check green
write('tools/x/test-scratch.mjs', '// covers to-figma: gap\n');

const all = cells(root);
const SC = [...all.values()].filter((c) => c.family === 'scenario').length;
ok('the cells come from the sources: a capability on the legs it crosses, each CSS property, each kind, each fact',
  all.size === 7 + 4 + 4 + 2 + 1 + 1 + SC && all.has('derive:gap') && all.has('parity:gap') && all.has('walk:smoothing') && !all.has('to-code:smoothing')
  && all.has('to-code:outline') && !all.has('walk:outline') && all.get('probe:speak').family === 'css' && all.get('markup:switch').family === 'kb-kind' && all.get('kb:code-a11y.names.1').family === 'kb-fact');
const tags = readTags(root);
ok('tags are read from tracked test files only (a scratch one is not), prose that says "covers" is no tag, and one tag may name several legs',
  tags.length === 5 && tags.every((t) => t.file === 'tools/x/test-x.mjs') && tags[0].legs.join() === 'derive,to-code' && tags[0].line === 1);

const waivers = [{ date: '2026-12-04', reason: 'parity does not read it', cells: ['probe:speak'] }];
const r = classify(all, tags, waivers);
const row = (leg) => r.rows.find((x) => x.leg === leg);
ok('a tagged cell is covered, a listed one waived, any other unclassified',
  row('derive').covered === 1 && row('probe').covered === 1 && row('probe').waived === 1 && row('walk').covered === 1 && row('walk').unclassified === 1
  && r.unclassified.includes('walk:gap') && !r.unclassified.includes('probe:speak') && r.errors.length === 0, r);
ok('the table says each family and leg, and the family\'s sum', /capability walk +1 +0 +1 +2/.test(table(r)) && /capability all +3 +0 +12 +15/.test(table(r)), table(r));

// the scenario family: the matrix's rows, the editor's own, and each cell's four
const sc = (g, id) => all.get(`${g}:${id}`);
ok('the scenario cells are start x action, the rows the matrix names, and one per editor action, read from the editor\'s server and its tested modules',
  ['figma', 'contract', 'code'].every((g) => ['create', 'change', 'add-variant', 'remove-variant', 'add-prop', 'remove-prop', 'rename', 'delete'].every((a) => sc(g, a) && sc(g, a).family === 'scenario'))
  && ['concurrent:draft-official', 'library:update', 'screens:measured', 'source:default-contract', 'source:editor-default', 'contract:one-command', 'contract:graded-logged', 'code:tokens'].every((k) => all.has(k))
  && all.has('editor:save-official') && all.has('editor:archive') && all.has('editor:edit-props') && !all.has('editor:source-default') && !all.has('editor:edit-icons') && !all.has('editor:edit-serve') && all.has('editor:rename') && all.has('editor:delete'),
  editorRows(root));
// a quality check moved to a later stage is a cell: the live waiver file cannot drop one and stay green
{ const live = JSON.parse(fs.readFileSync(path.join(HERE, 'coverage.json'), 'utf8')), moved = ['keyboard-focus', 'accessibility-tree', 'unit-tests', 'figma-audits', 'screen-reader'].map((k) => `quality:${k}`);
  const without = (k) => classify(all, [], live.waivers.map((w) => ({ ...w, cells: w.cells.filter((c) => c !== k) })), undefined, { root, entries: {} }).unclassified.includes(k);
  const kept = classify(all, [], live.waivers, undefined, { root, entries: {} }).unclassified;
  ok('a quality check left to a later stage is a cell: its waiver taken out with nothing covering it leaves it unclassified', moved.every((k) => all.has(k) && without(k) && (!kept.includes(k) || live.scenarios[k])), { moved, kept: kept.filter((k) => moved.includes(k)) });
  const owes = Object.fromEntries(['S4', 'S6'].map((s) => [s, waiversFor(all, live.waivers, s)])), stageOf = { 'keyboard-focus': 'S4', 'accessibility-tree': 'S4', 'unit-tests': 'S6', 'figma-audits': 'S6', 'screen-reader': 'S6' };
  ok('…and while waived it is owed by the stage it was moved to, no later one', Object.entries(stageOf).every(([k, s]) => live.scenarios[`quality:${k}`] || owes[s].includes(`quality:${k}`)), owes); }
// Figma, the contract and code are equal starts: a change one start has, each has, carried to the outputs that are not it
{ const starts = ['figma', 'contract', 'code'], sides = ['figma', 'code'];
  const changes = (s) => [...all.values()].filter((c) => c.family === 'scenario' && c.leg === s).map((c) => c.id);
  const kinds = new Set(starts.flatMap((s) => changes(s).map((id) => (id.match(/^(.+)-(figma|code)$/) || [])[1]).filter(Boolean)));
  const lacks = starts.flatMap((s) => sides.filter((o) => o !== s).flatMap((o) => [...kinds].filter((k) => !changes(s).includes(`${k}-${o}`)).map((k) => `${s}:${k}-${o}`)));
  const left = 'code:delete-figma', tagged = classify(all, readTags(root), []).covered;
  write('tools/component-contract/coverage.json', JSON.stringify({ waivers: [{ date: '2026-12-22', reason: 'stage S4 builds it', cells: [...all.keys()].filter((k) => k !== left && !tagged.has(k)) }] }));
  const r1 = spawnSync(process.execPath, [path.join(HERE, 'coverage.mjs'), '--check'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_COVERAGE_ROOT: root } });
  ok('--check is red when one start lacks a change another start has, naming it', r1.status === 1 && r1.stdout.includes(`unclassified 1: ${left}`) && !/^error/m.test(r1.stdout), r1.stdout);
  ok('a change one start carries to the other side, every start carries to each side that is not it', kinds.size === 2 && lacks.length === 0, lacks); }
// a waiver excuses a feature from --check and never from the count
{ const one = [...all].find(([, c]) => c.family === 'capability')[0], of = (tags) => featureItems(classify(all, tags, [{ date: '2026-12-23', reason: 'x', cells: [one] }], undefined, { root, entries: {} }).covered, all).find((i) => i.what === one).bad;
  ok('a feature waived is counted as untested, and one a test covers is not', of([]) === 1 && of(tagsIn(`// covers ${one.split(':')[0]}: ${one.split(':')[1]}`, 'test-z.mjs')) === 0); }
{ const FIGMA = 'https://developers.figma.com/docs/plugins/api/FrameNode/', CSS = 'https://www.w3.org/TR/css-align-3/', bad = (e) => sourceItems([{ id: 'x', relation: 'same', ...e }]).filter((i) => i.bad).map((i) => i.what).join();
  ok('a feature is sourced once a page of each side\'s own maker is named', bad({ source: FIGMA, cssSource: CSS }) === '' && bad({ source: `${FIGMA} ${CSS}` }) === '');
  ok('…a side with no page of its own is counted, and a page of another site is none', bad({ source: FIGMA }) === 'x css' && bad({ source: 'https://example.com/a', cssSource: CSS }) === 'x figma' && bad({}) === 'x figma,x css');
  ok('…and a note that calls a side unverified counts it, whatever page is named; one that names no side counts both', bad({ source: FIGMA, cssSource: CSS, note: '(CSS side unverified: page not read)' }) === 'x css' && bad({ source: FIGMA, cssSource: CSS, note: 'Order unverified.' }) === 'x figma,x css');
  ok('…and one that names a side and says unverified once more, of no side, counts both', bad({ source: FIGMA, cssSource: CSS, note: 'Allowed in the UI (unverified in API). (CSS side unverified: page not read)' }) === 'x figma,x css');
  ok('…and a feature one side alone has is asked for that side\'s page only', bad({ relation: 'figma-only', source: FIGMA }) === '' && bad({ relation: 'css-only', cssSource: CSS }) === ''); }
// how evenly the starts are tested, each count 0 only when every start has every change and each is followed to every side it goes to
{ const starts = ['figma', 'contract', 'code'], whole = {};
  for (const c of all.values()) if (c.family === 'scenario' && starts.includes(c.leg) && changesOf(c.leg).includes(c.id)) whole[`${c.leg}:${c.id}`] = { reaches: starts.filter((s) => s !== c.leg) };
  const count = (out = []) => { const left = Object.fromEntries(Object.entries(whole).filter(([k]) => !out.includes(k))); return Object.values(startItems(new Set(Object.keys(left)), left)).map((i) => tally(i).n).join(); };
  ok('with every change of every start tested to both other sides, both counts are 0', count() === '0,0', count());
  ok('a change one start has no test for is counted, and is followed to neither side', count(['code:change']) === '1,2', count(['code:change']));
  ok('…once for each start that has none', count(starts.map((s) => `${s}:change`)) === '3,6', count(starts.map((s) => `${s}:change`)));
  const far = Object.fromEntries(Object.entries(whole).map(([k, e]) => [k, k.startsWith('code:') ? { reaches: ['contract'] } : e]));
  const unreached = (e) => startItems(new Set(Object.keys(e)), e).sides.filter((i) => i.bad).map((i) => i.what).join();
  ok('each change of a start followed to one side only is unreached on the other', unreached(far) === changesOf('code').map((id) => `code:${id} to figma`).join(), unreached(far));
  ok('…and one alone is, whatever the others of its start reach', unreached({ ...whole, 'figma:change': { reaches: ['contract'] } }) === 'figma:change to code');
  ok('a rename carried to one side is asked of that side alone', !startItems(new Set(), {}).sides.some((i) => i.what === 'contract:rename-figma to code')); }

const good = { rule: 'toolkit-standard §D 27', test: 'tools/x/test-s.mjs "a draft is saved as the official contract"', measure: 'node tools/x/measure.mjs --count --project acme', enforcer: 'check:s_demo' };
const withEntry = (e, ws = []) => classify(all, [], ws, undefined, { root, entries: { 'editor:save-official': e } });
const bad = (e, re) => { const c = withEntry(e); return c.errors.some((x) => re.test(x)) && c.unclassified.includes('editor:save-official'); };
{ const c = withEntry(good);
  ok('a scenario cell naming a resolving rule, test, measure and enforcer is covered', c.errors.length === 0 && !c.unclassified.includes('editor:save-official') && c.rows.find((x) => x.leg === 'editor').covered === 1, c); }
ok('a scenario cell missing any one of the four is red, naming it, and stays unclassified',
  ['rule', 'test', 'measure', 'enforcer'].every((f) => bad({ ...good, [f]: undefined }, new RegExp(`${f} is missing`))));
ok('a change of a start is red where its reaches is missing, empty, no list, its own start or no start, and green where it names another side',
  [undefined, [], 'code', ['figma'], ['code', 'figma'], ['code', 'editor']].every((reaches) => { const c = classify(all, [], [], undefined, { root, entries: { 'figma:change': { ...good, reaches } } }); return c.errors.some((x) => /figma:change.*reaches names none, or no side, of contract and code/.test(x)) && c.unclassified.includes('figma:change'); })
  && [['code'], ['contract', 'code']].every((reaches) => { const c = classify(all, [], [], undefined, { root, entries: { 'figma:change': { ...good, reaches } } }); return !c.errors.length && !c.unclassified.includes('figma:change'); }));
ok('a rule no standard has is red: a handle, a number, a standard missing',
  bad({ ...good, rule: 'toolkit-standard §D 99' }, /has no such handle/) && bad({ ...good, rule: 'code-standard rule 9' }, /has no such handle/) && bad({ ...good, rule: 'nope-standard rule 1' }, /no standard/) && bad({ ...good, rule: 'be good' }, /no handle/)
  && withEntry({ ...good, rule: 'toolkit-standard §C C' }).errors.length === 0 && withEntry({ ...good, rule: 'code-standard rule 1' }).errors.length === 0);
ok('a test that is not there is red: an assert name the file lacks or only a comment or a string says, a file that is no tracked test',
  bad({ ...good, test: 'tools/x/test-s.mjs "never written"' }, /not the name of an ok\(, test\( or it\( call in tools\/x\/test-s\.mjs/) && bad({ ...good, test: 'tools/x/test-s.mjs "only said in a comment"' }, /not the name of an ok/) && bad({ ...good, test: 'tools/x/test-s.mjs "a string that is no test name"' }, /not the name of an ok/) && bad({ ...good, test: 'tools/x/test-gone.mjs "a"' }, /no tracked test file/) && bad({ ...good, test: 'tools/x/measure.mjs "project"' }, /no tracked test file/) && bad({ ...good, test: 'a test' }, /is no <test file>/));
ok('a measure that is not there is red: a tool missing, a flag it lacks, a command that is no tool',
  bad({ ...good, measure: 'node tools/x/gone.mjs' }, /gone\.mjs is not there/) && bad({ ...good, measure: 'node tools/x/measure.mjs --count --invented' }, /has no --invented/) && bad({ ...good, measure: 'ls -l' }, /no node tools\/<tool> command/)
  && bad({ ...good, measure: 'node bin/measure.mjs --count' }, /no node tools\/<tool> command/) && bad({ ...good, test: 'x/test-s.mjs "a draft is saved as the official contract"' }, /no tracked test file under tools/)
  && bad({ ...good, measure: 'node tools/x/measure.mjs --count --project <label>' }, /placeholder/) && bad({ ...good, measure: 'node tools/x/measure.mjs --project acme' }, /is no count/));
ok('an enforcer that is not there is red: a step bin/check lacks, a suite it does not list, a form nobody reads',
  bad({ ...good, enforcer: 'check:s_gone' }, /no step s_gone/) && bad({ ...good, enforcer: 'check:suite tools/x/test-other.mjs' }, /lists no suite/) && bad({ ...good, enforcer: 'a gate' }, /no check:/)
  && withEntry({ ...good, enforcer: 'check:suite tools/x/test-s.mjs' }).errors.length === 0);
{ const chromed = { ...good, test: 'tools/x/test-chrome.mjs "a draft opens in the browser"' };
  const c = withEntry(chromed), w = withEntry(chromed, [{ date: '2026-12-05', reason: 'stage S4b', cells: ['editor:save-official'] }]);
  ok('a scenario cell whose test can exit 77 is not covered: counted as needing Chrome, not green, and a waiver takes it out', c.errors.length === 0 && c.chrome.join() === 'editor:save-official' && c.rows.find((x) => x.leg === 'editor').covered === 0 && c.rows.find((x) => x.leg === 'editor').chrome === 1
    && w.chrome.length === 0 && w.errors.length === 0 && /needs-chrome/.test(table(c)), c); }
ok('a scenario cell waived for a later stage passes, dated; with no "stage S<n>" named (a bare S4b is a guess), or no date, it is red; waived and covered, red',
  classify(all, [], [{ date: '2026-12-05', reason: 'the editor builds it (stage S4b', cells: ['editor:delete'] }]).errors.length === 0
  && classify(all, [], [{ date: '2026-12-05', reason: 'built at S4b', cells: ['editor:delete'] }]).errors.some((e) => /names the stage/.test(e))
  && classify(all, [], [{ date: '2026-12-05', reason: 'later', cells: ['editor:delete'] }]).errors.some((e) => /names the stage/.test(e))
  && classify(all, [], [{ reason: 'the editor builds it (stage S4b', cells: ['editor:delete'] }]).errors.some((e) => /no date/.test(e))
  && withEntry(good, [{ date: '2026-12-05', reason: 'stage S4b', cells: ['editor:save-official'] }]).errors.some((e) => /covered by its four now/.test(e)));
ok('an entry naming no scenario cell is red, and so is a tag on one',
  classify(all, [], [], undefined, { root, entries: { 'editor:gone': good } }).errors.some((e) => /editor:gone is no scenario cell/.test(e))
  && classify(all, tagsIn('// covers editor: delete', 'test-z.mjs'), []).errors.some((e) => /a scenario cell/.test(e)));
{ const waivers2 = [{ date: '2026-12-05', reason: 'stage S4b builds it', cells: ['editor:delete', 'editor:rename'] }, { date: '2026-12-05', reason: 'stage S4 builds it', cells: ['code:create'] }];
  ok('a stage\'s exit lists the cells still waived for it, and only its own', JSON.stringify(waiversFor(all, waivers2, 'S4b')) === '["editor:delete","editor:rename"]' && JSON.stringify(waiversFor(all, waivers2, 'S4')) === '["code:create"]' && waiversFor(all, waivers2, 'S2c').length === 0); }

const errs = (ts, ws) => classify(all, ts, ws).errors;
// a fact pointing at spec rules: covered once a test tags each pointer, never by a tag of some of them
{
  const pointed = new Map([...all, ['kb:code-a11y.names.2', { family: 'kb-fact', leg: 'kb', id: 'code-a11y.names.2', spec: ['axe:button-name', 'aria:checkbox.aria-checked'] }],
    ['kb:code-a11y.names.3', { family: 'kb-fact', leg: 'kb', id: 'code-a11y.names.3', spec: ['wcag:1.4.3'] }]]);
  const at = (text) => classify(pointed, tagsIn(text, 'test-s.mjs'), []);
  const one = at('// covers spec: axe:button-name'), both = at('// covers spec: axe:button-name aria:checkbox.aria-checked');
  ok('a fact pointing at spec rules is covered by tags of every one of them, and a spec tag names no cell of its own', one.unclassified.includes('kb:code-a11y.names.2') && !both.unclassified.includes('kb:code-a11y.names.2') && both.errors.length === 0, both);
  const r2 = fs.mkdtempSync(path.join(os.tmpdir(), 'coverage-cite-'));
  fs.cpSync(root, r2, { recursive: true });
  fs.writeFileSync(path.join(r2, A11Y_PAGES['code-a11y']), '# A\n\n## Names\n\n- [required] Name it. <!-- id: code-a11y.names.1 -->\n- [required] See WCAG 4.1.2. <!-- id: code-a11y.names.2 kind: cite -->\n');
  const c2 = cells(r2);
  ok('a citation-only line (kind: cite) is no cell; the fact beside it is', c2.has('kb:code-a11y.names.1') && !c2.has('kb:code-a11y.names.2'));
  fs.rmSync(r2, { recursive: true, force: true });
  ok('a spec tag of neither shape is an error', at('// covers spec: wcag412').errors.some((e) => /no pointer of the grammar/.test(e)));
  ok('a spec tag is resolved: one the pinned packages lack, or one no fact points at, is an error',
    at('// covers spec: axe:no-such-rule').errors.some((e) => /names no rule of the pinned axe-core/.test(e)) && at('// covers spec: axe:link-name').errors.some((e) => /axe:link-name, which no fact points at/.test(e)));
  const wc = at('// covers spec: axe:color-contrast'), direct = at('// covers spec: wcag:1.4.3'), other = at('// covers spec: axe:button-name');
  ok('a WCAG pointer is covered only through an axe rule tagged with its criterion that a test asserts on; tagged itself, an error; through another rule, unmeasured',
    !wc.unclassified.includes('kb:code-a11y.names.3') && wc.errors.length === 0 && direct.errors.some((e) => /never tagged itself/.test(e)) && other.unclassified.includes('kb:code-a11y.names.3'), { wc, direct });
}
ok('a tag naming no cell is an error: a typo, a leg the capability does not cross, a removed id',
  errs(tagsIn('// covers derive: gapp', 'test-y.mjs'), []).some((e) => /test-y\.mjs:1: covers derive:gapp, which is no cell/.test(e))
  && errs(tagsIn('// covers to-code: smoothing', 't'), []).length === 1 && errs(tagsIn('// covers probe: colour', 't'), []).length === 1);
ok('a waiver with no date or no reason is an error', errs([], [{ reason: 'x', cells: [] }]).some((e) => /no date/.test(e)) && errs([], [{ date: '2026-12-04', reason: ' ', cells: [] }]).some((e) => /no reason/.test(e)));
ok('a waiver on a cell a test now covers, on no cell, or twice is an error',
  errs(tags, [{ date: '2026-12-04', reason: 'x', cells: ['derive:gap'] }]).some((e) => /covered by a test now/.test(e))
  && errs([], [{ date: '2026-12-04', reason: 'x', cells: ['walk:gone'] }]).some((e) => /no cell now/.test(e))
  && errs([], [{ date: '2026-12-04', reason: 'x', cells: ['probe:speak'] }, { date: '2026-12-04', reason: 'y', cells: ['probe:speak'] }]).some((e) => /waived twice/.test(e)));
// the guard's exit: red on the fixture while a cell is unclassified, naming it, green once each is waived
const run = (env, ...a) => spawnSync(process.execPath, [path.join(HERE, 'coverage.mjs'), ...a], { encoding: 'utf8', env: { ...process.env, ...env } });
write('tools/component-contract/coverage.json', JSON.stringify({ waivers: [...waivers, { date: '2026-12-05', reason: 'all of it waits stage S4', cells: [...all.keys()].filter((k) => all.get(k).family === 'scenario') }], scenarios: {} }));
const stageRun = run({ TOOLKIT_COVERAGE_ROOT: root }, '--stage', 'S4');
ok('--stage S4 exits 1 while a cell is waived for it, naming one; a stage nothing waits on, 0; a stage that is no stage, 2',
  stageRun.status === 1 && /S4: \d+ scenario cells still waived for it: .*figma:create/.test(stageRun.stdout) && run({ TOOLKIT_COVERAGE_ROOT: root }, '--stage', 'S2c').status === 0 && run({ TOOLKIT_COVERAGE_ROOT: root }, '--stage', 'later').status === 2, stageRun.stdout);
write('tools/component-contract/coverage.json', JSON.stringify({ waivers, scenarios: { 'editor:save-official': { ...good, measure: 'node tools/x/gone.mjs --count' } } }));
const stageErr = run({ TOOLKIT_COVERAGE_ROOT: root }, '--stage', 'S2c');
ok('--stage prints the classification errors too, and is red on them though nothing waits on the stage', stageErr.status === 1 && /^error: .*gone\.mjs is not there/m.test(stageErr.stdout), stageErr.stdout);
write('tools/component-contract/coverage.json', JSON.stringify({ waivers }));
const red = run({ TOOLKIT_COVERAGE_ROOT: root }, '--check');
ok('--check exits 1 on an unclassified cell, naming it', red.status === 1 && new RegExp(`unclassified ${12 + SC}: .*walk:gap`).test(red.stdout), red.stdout);
// a new editor action: a cell no entry and no waiver names, so --check is red until it has a row
write('tools/contract-editor/serve.mjs', "if (action === 'save-official') {}\nif (action === 'archive') {}\nif (action === 'brand-new') {}\n");
const grown = run({ TOOLKIT_COVERAGE_ROOT: root }, '--check');
const count = (o) => +(o.match(/unclassified (\d+):/) || [])[1];
ok('a new editor action without a row is red: one more cell nothing names', grown.status === 1 && count(grown.stdout) === count(red.stdout) + 1 && /scenario +editor +0 +0 +6 +6/.test(grown.stdout), grown.stdout);
write('tools/contract-editor/serve.mjs', "if (action === 'save-official') {}\nif (action === 'archive') {}\n");
write('tools/component-contract/coverage.json', JSON.stringify({ waivers: [...waivers, { date: '2026-12-04', reason: 'no case yet stage S4', cells: r.unclassified }] }));
const green = run({ TOOLKIT_COVERAGE_ROOT: root }, '--check');
ok('…and 0 once every cell is covered or waived', green.status === 0 && !/error|unclassified \d/.test(green.stdout), green.stdout);
write('tools/component-contract/coverage.json', JSON.stringify({ waivers: [{ date: '2026-12-04', cells: r.unclassified }] }));
ok('…and 1 on an error, though nothing is unclassified', run({ TOOLKIT_COVERAGE_ROOT: root }, '--check').status === 1);
const inError = run({}, '--count', 'sides', '--root', root);
ok('…while a count of it is still a number, the error said beside it: a rule made stricter can count the tree from before it', inError.status === 0 && /^\d+ of \d+\n$/.test(inError.stdout) && /^error: /m.test(inError.stderr), inError.stdout + inError.stderr);
write('tools/component-contract/coverage.json', '{ not json');
const broken = run({ TOOLKIT_COVERAGE_ROOT: root }, '--check');
ok('…and 1 on a coverage.json that does not read, saying so', broken.status === 1 && /^error: coverage\.json: /m.test(broken.stdout), broken.stdout + broken.stderr);
const uncounted = run({}, '--count', 'sides', '--root', root);
ok('…a count of it too, on stderr, where who counts looks', uncounted.status === 1 && !uncounted.stdout && /^error: coverage\.json: /.test(uncounted.stderr), uncounted.stdout + uncounted.stderr);
fs.rmSync(path.join(root, 'tools/component-contract/coverage.json'));
const gone = run({ TOOLKIT_COVERAGE_ROOT: root }, '--check');
ok('…or none at all', gone.status === 1 && /^error: coverage\.json: /m.test(gone.stdout), gone.stdout + gone.stderr);
fs.rmSync(root, { recursive: true, force: true });

const counted = (...a) => run({}, '--count', ...a);
ok('--count says how many of how many, for each count', ['changes', 'sides'].every((c) => counted(c).status === 0 && /^\d+ of \d+\n$/.test(counted(c).stdout)), counted('changes').stderr);
ok('…of another tree with --root: one with no coverage.json gives no number', counted('changes', '--root', os.tmpdir()).status === 1);
ok('…and refuses a count it does not have', counted('others').status === 2 && counted().status === 2 && counted('changes', '--nope').status === 2);
// the toolkit's own cells: every one classified
const real = run({}, '--check');
ok('the toolkit\'s own cells are all classified: --check exits 0', real.status === 0, real.stdout.split('\n').filter((l) => /^error|^unclassified/.test(l)).join('\n'));
ok('an option nobody reads is refused', run({}, '--chek').status === 2);

console.log(`${n} passed`);
