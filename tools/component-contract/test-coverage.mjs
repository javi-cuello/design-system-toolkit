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
import { cells, readTags, tagsIn, classify, table, editorRows, waiversFor, changesOf, startItems, featureItems, sourceItems, wrongIn, codeOnly, platformFieldsFrom, platformFieldsJson, yamlOf, factLists, sidesOf, cssValuesFrom, cssValuesJson, cssFiles, vendorFrom } from './coverage.mjs';
import { contractFieldsJson } from './contract-fields.mjs';
import { worse } from '../toolkit-check/principles.mjs';
import { scratchRepo } from '../shared/scratch-repo.mjs';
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
// (a feature the contract holds and CSS cannot state: to-code, which reads the contract, owes its cell, page named or not; the page read named, every code tool does; one the contract does not hold owes none)
const CAPS = 'tools/component-contract/capabilities.json', capsOf = fs.readFileSync(path.join(root, CAPS), 'utf8');
const lone = { figma: [{ on: 'BlurEffectProgressive', field: 'blurType' }], css: [], contract: [{ at: 'shadow.layers', field: 'blurType' }], source: 'https://developers.figma.com/docs/plugins/api/Effect/' }, cssPage = 'https://www.w3.org/TR/filter-effects-1/';
write(CAPS, JSON.stringify([{ id: 'grown', cssSource: cssPage, ...lone }, { id: 'guide', ...lone }, { id: 'unheld', cssSource: cssPage, ...lone, contract: [] }]));
const codeCells = [...cells(root).keys()].filter((k) => /^(to-code|from-code|parity):/.test(k)).sort().join();
write(CAPS, capsOf);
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
write('standards/toolkit-standard.md', '### 0 · Before\n\n- **A · Derived.** x\n- **H · Simple.** x\n\n### 27 · The source\n\n### C — Handles\n');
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

const waivers = [{ date: '2026-12-04', reason: 'no stage: parity does not read it', cells: ['probe:speak'] }];
const r = classify(all, tags, waivers);
const row = (leg) => r.rows.find((x) => x.leg === leg);
ok('a tagged cell is covered, a listed one waived, any other unclassified',
  row('derive').covered === 1 && row('probe').covered === 1 && row('probe').waived === 1 && row('walk').covered === 1 && row('walk').unclassified === 1
  && r.unclassified.includes('walk:gap') && !r.unclassified.includes('probe:speak') && r.errors.length === 0, r);
ok('the table says each family and leg, and the family\'s sum', /capability walk +1 +0 +1 +2/.test(table(r)) && /capability all +3 +0 +12 +15/.test(table(r)), table(r));

// (a mission of one statement, for the runs that say something else: every waiting row names it)
const mission = { says: 'x', plan: 'Plan', goals: { 1: 'x' }, statements: { 1.1: { goal: '1', says: 'a change starts anywhere', principles: ['A'] } }, rules: { H: 'how we work' }, stages: { S6: ['1.1'] } }, named = ['1.1'], waitOf = (ks) => Object.fromEntries(ks.filter((k) => all.get(k).family === 'scenario').map((k) => [k, named]));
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
  const owes = Object.fromEntries(['S16', 'S17'].map((s) => [s, waiversFor(all, live.waivers, s)])), stageOf = { 'keyboard-focus': 'S16', 'accessibility-tree': 'S16', 'unit-tests': 'S17', 'figma-audits': 'S17', 'screen-reader': 'S17' };
  ok('…and while waived it is owed by the stage it was moved to, no later one', Object.entries(stageOf).every(([k, s]) => live.scenarios[`quality:${k}`] || owes[s].includes(`quality:${k}`)), owes); }
// Figma, the contract and code are equal starts: a change one start has, each has, carried to the outputs that are not it
{ const starts = ['figma', 'contract', 'code'], sides = ['figma', 'code'];
  const changes = (s) => [...all.values()].filter((c) => c.family === 'scenario' && c.leg === s).map((c) => c.id);
  const kinds = new Set(starts.flatMap((s) => changes(s).map((id) => (id.match(/^(.+)-(figma|code)$/) || [])[1]).filter(Boolean)));
  const lacks = starts.flatMap((s) => sides.filter((o) => o !== s).flatMap((o) => [...kinds].filter((k) => !changes(s).includes(`${k}-${o}`)).map((k) => `${s}:${k}-${o}`)));
  const left = 'code:delete-figma', tagged = classify(all, readTags(root), []).covered;
  write('tools/component-contract/coverage.json', JSON.stringify({ mission, waiting: waitOf([...all.keys()].filter((k) => k !== left)), waivers: [{ date: '2026-12-22', reason: 'stage S4 builds it', cells: [...all.keys()].filter((k) => k !== left && !tagged.has(k)) }] }));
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
  ok('a feature the contract holds and CSS cannot state, its CSS page named, owes each code tool a case and is sourced on both sides; one with no page is counted, and one with no contract field owes from-code and parity no case',
    codeCells === 'from-code:grown,parity:grown,to-code:grown,to-code:guide' && sourceItems([{ id: 'grown', cssSource: cssPage, ...lone }, { id: 'guide', ...lone }]).map((i) => i.what).join() === 'grown figma,grown css,guide figma', codeCells);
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
{ // (2026-12-24: 46 kinds waived to "S3" and 198 facts waived to nothing were owed to S3, and its exit, which reads "stage S3", saw none until the last day)
  const said = (reason) => errs([], [{ date: '2026-12-24', reason, cells: ['probe:speak'] }]).filter((e) => /its reason/.test(e)).length;
  ok('a waiver of any family says the stage it waits for as an exit reads it, or that no stage will close it', JSON.stringify(['generated markup: S3', 'stage S3, and S4', 'nobody reads it', 'no stage: stage S3 has it', 'stage S3 builds it', 'stage S3, then stage S4b', 'no stage: Chrome has no such property'].map(said)) === '[1,1,1,1,0,0,0]');
  ok('…and each stage named owes the cell, whatever its family', ['S3', 'S4b'].every((x) => waiversFor(new Map([['probe:speak', { family: 'property' }]]), [{ reason: 'stage S3, then stage S4b', cells: ['probe:speak'] }], x).length === 1));
}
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
  stageRun.status === 1 && /S4: \d+ cells still waived for it: .*figma:create/.test(stageRun.stdout) && run({ TOOLKIT_COVERAGE_ROOT: root }, '--stage', 'S2c').status === 0 && run({ TOOLKIT_COVERAGE_ROOT: root }, '--stage', 'later').status === 2, stageRun.stdout);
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
write('tools/component-contract/coverage.json', JSON.stringify({ mission, waiting: waitOf(r.unclassified), waivers: [...waivers, { date: '2026-12-04', reason: 'no case yet, stage S4', cells: r.unclassified }] }));
const green = run({ TOOLKIT_COVERAGE_ROOT: root }, '--check');
ok('…and 0 once every cell is covered or waived', green.status === 0 && !/error|unclassified \d/.test(green.stdout), green.stdout);
write('tools/component-contract/coverage.json', JSON.stringify({ mission, waiting: waitOf(r.unclassified), waivers: [{ date: '2026-12-04', cells: r.unclassified }] }));
ok('…and 1 on an error, though nothing is unclassified', run({ TOOLKIT_COVERAGE_ROOT: root }, '--check').status === 1);
// the mission: each statement is named by a row with a test or by a dated waiver, each row names one, each principle has its place
{
  const kept = 'editor:save-official', gapped = r.unclassified.filter((k) => k !== kept);
  const says = ({ over = {}, entry = {}, wait = waitOf(gapped), owed = [] } = {}) => { write('tools/component-contract/coverage.json', JSON.stringify({ mission: { ...mission, ...over }, scenarios: { [kept]: { ...good, statements: named, ...entry } },
    waiting: wait, waivers: [...waivers, { date: '2026-12-04', reason: 'no case yet, stage S4', cells: gapped }, ...owed] })); const x = run({ TOOLKIT_COVERAGE_ROOT: root }, '--check'); return { status: x.status, out: x.stdout, errors: x.stdout.split('\n').filter((l) => /^error/.test(l)) }; };
  const only = (x, re) => x.status === 1 && x.errors.length === 1 && re.test(x.errors[0]);
  const two = { statements: { ...mission.statements, 3.4: { goal: '1', says: 'a change can be undone' } }, stages: { S6: ['1.1', '3.4'] } }, owe = (w) => [{ date: '2026-12-23', reason: 'owed: undo', statements: ['3.4'], cells: [], ...w }];
  const whole = says(), bare = says({ over: two }), dated = says({ over: two, owed: owe() }), undated = says({ over: two, owed: owe({ date: undefined }) });
  ok('a statement no row tests and no waiver names is red, naming it', whole.status === 0 && only(bare, /statement 3\.4 \(a change can be undone\): no scenario row tests it and no dated waiver names it/), bare.out);
  ok('…green once a dated waiver names the test owed, and red again with no date', dated.status === 0 && only(undated, /no date/) && /^3\.4 .* 0 of 0 rows +no test$/m.test(dated.out), dated.out + undated.out);
  const mute = says({ entry: { statements: undefined } }), silent = says({ wait: {} });
  ok('a scenario row naming no statement is red, one with a test and one waived alike', only(mute, /editor:save-official names no statement/) && silent.status === 1 && silent.errors.length === SC - 1 && silent.errors.some((e) => /figma:create names no statement/.test(e)), mute.out + silent.out);
  ok('a row or a waiver naming a statement there is not is red', only(says({ entry: { statements: ['1.1', '9.9'] } }), /editor:save-official names statement 9\.9, which the mission has not/) && only(says({ owed: owe() }), /waiver 3 names statement 3\.4, which the mission has not/));
  ok('a row said to wait that no waiver names, or that has its test, is red', only(says({ wait: { ...waitOf(gapped), [kept]: named } }), /waiting: editor:save-official is no scenario that waits now/));
  ok('a principle under no statement and not among the rules on how we work, or there with no why, is red; so is a letter the standard has not',
    only(says({ over: { rules: {} } }), /principle H is under no statement/) && only(says({ over: { rules: { H: ' ' } } }), /principle H is under no statement/) && only(says({ over: { rules: { ...mission.rules, Z: 'x' } } }), /names principle Z, which/));
  ok('a statement no stage claims is red, and so is a claim on one there is not', only(says({ over: { stages: {} } }), /statement 1\.1 .*no stage of the mission's `stages` claims it/) && only(says({ over: { stages: { S6: ['1.1', '9.9'] } } }), /stage S6 names statement 9\.9, which the mission has not/));
  const set = says({ entry: { statements: undefined, setup: 'before any change' } });
  ok('a row that only sets the round trip up says why in place of a statement, and raises no count; blank, or beside a statement, it is red', set.status === 0 && new RegExp(`^1\\.1 .* 0 of ${SC - 1} rows +no test$`, 'm').test(set.out)
    && only(says({ entry: { statements: undefined, setup: ' ' } }), /editor:save-official is setup with no why/) && only(says({ entry: { setup: 'x' } }), /editor:save-official is setup and names a statement/), set.out);
  ok('a mission that names no plan is red: its stages would be read as any plan\'s', only(says({ over: { plan: undefined } }), /the mission names no `plan`/));
  const line = (x, id) => (x.out.match(new RegExp(`^${id.replace('.', '\\.')} .*$`, 'm')) || [''])[0], done = says({ over: two, entry: { statements: ['3.4'] } });
  ok('each statement is printed with its rows: tested where every one has a test, part where some have or a test is still owed, no test where none has', / 1 of 1 rows +tested$/.test(line(done, '3.4')) && / 0 of \d+ rows +no test$/.test(line(done, '1.1'))
    && new RegExp(` 1 of ${SC} rows +part$`).test(line(whole, '1.1')) && / 1 of 1 rows +part$/.test(line(says({ over: two, entry: { statements: ['3.4'] }, owed: owe() }), '3.4')), done.out);
  write('tools/component-contract/coverage.json', JSON.stringify({ waivers: [...waivers, { date: '2026-12-04', reason: 'no case yet, stage S4', cells: r.unclassified }] }));
  ok('a coverage.json with no mission is red, saying so', /^error: coverage\.json: no mission/m.test(run({ TOOLKIT_COVERAGE_ROOT: root }, '--check').stdout));
  write('tools/component-contract/coverage.json', JSON.stringify({ mission, waiting: waitOf(r.unclassified), waivers: [{ date: '2026-12-04', cells: r.unclassified }] }));
}
// a feature in data form is held to the published lists; one still in prose is counted, and the count only falls
{
  const lists = factLists(), whole = { id: 'case', family: 'text', figma: [{ on: 'TEXT', field: 'textCase' }], css: [{ property: 'font-variant-caps' }], contract: [{ at: 'part', field: 'textCase' }], rows: [['SMALL_CAPS', 'small_caps', 'small-caps']], source: 'https://a.example/x', cssSource: 'https://b.example/y', note: '' };
  const says = (over, re) => { const w = wrongIn({ ...whole, ...over }, lists); return w.length === 1 && re.test(w[0]); };
  ok('a feature whose every name and word is in the lists has nothing wrong', wrongIn(whole, lists).length === 0, wrongIn(whole, lists));
  ok('a misspelt Figma field is refused by its name', says({ figma: [{ on: 'TEXT', field: 'textCse' }], rows: [] }, /TEXT has no field "textCse"/));
  ok('…and a node type Figma does not have', says({ figma: [{ on: 'TXT', field: 'textCase' }], rows: [] }, /"TXT" is no node type/));
  ok('a value of another field\'s list is refused', says({ rows: [['UNDERLINE', null, 'small-caps']] }, /TEXT\.textCase takes no "UNDERLINE"/));
  ok('…and a true or false where the field takes words', says({ rows: [[true, null, 'small-caps']] }, /textCase is no true or false/));
  ok('an unknown CSS property is refused', says({ css: [{ property: 'font-variant-cap' }], rows: [] }, /no property "font-variant-cap"/));
  ok('…and an unknown selector, at-rule, function and unit', ['selector', 'atRule', 'function', 'unit'].every((k) => says({ css: [{ [k]: 'nope' }], rows: [] }, new RegExp(`no ${k} "nope"`))));
  ok('a word the property does not take is refused', says({ rows: [['SMALL_CAPS', null, 'tiny-caps']] }, /font-variant-caps takes no "tiny-caps"/));
  // a row's side that names several fields says one value for each, by its name
  const two = { figma: [{ on: 'FRAME', field: 'layoutMode' }, { on: 'FRAME', field: 'layoutWrap' }], css: [{ property: 'white-space' }, { property: 'text-overflow' }], contract: [{ at: 'layout', field: 'direction' }, { at: 'layout', field: 'wrap' }] };
  const each = [{ layoutMode: 'HORIZONTAL', layoutWrap: 'WRAP' }, { direction: 'row', wrap: true }, { 'white-space': 'nowrap', 'text-overflow': 'ellipsis' }];
  const but = (i, v) => ({ ...two, rows: [each.map((x, j) => (i === j ? v : x))] });
  ok('a row\'s side may say one value per name, each held to that field or property alone', wrongIn({ ...whole, ...two, rows: [each] }, lists).length === 0, wrongIn({ ...whole, ...two, rows: [each] }, lists));
  ok('…a word of the other field is refused, on either side', says(but(0, { layoutMode: 'WRAP' }), /FRAME\.layoutMode takes no "WRAP"/) && says(but(2, { 'white-space': 'ellipsis' }), /white-space takes no "ellipsis"/));
  ok('…and a name the feature does not list, on each side', says(but(0, { layoutGrow: 1 }), /Figma side says "layoutGrow", which it does not list/) && says(but(1, { gap: 'x' }), /contract side says "gap", which it does not list/) && says(but(2, { color: 'red' }), /CSS side says "color", which it does not list/));
  ok('…and one that says nothing', says(but(0, {}), /Figma side names nothing/) && says(but(2, []), /CSS side names nothing/));
  // (grid-child-align's rows: one word both its fields take)
  ok('a plain value on a side of several fields is each one\'s, so one of them not taking it is refused', says({ ...two, rows: [['WRAP', null, null]] }, /FRAME\.layoutMode takes no "WRAP"/)
    && wrongIn({ ...whole, figma: ['gridChildHorizontalAlign', 'gridChildVerticalAlign'].map((field) => ({ on: 'FRAME', field })), css: [{ property: 'justify-self' }, { property: 'align-self' }], rows: [['MIN', null, 'start']] }, lists).length === 0);
  ok('an HTML element is held to HTML\'s own', wrongIn({ ...whole, css: [{ element: 'a' }], rows: [] }, lists).length === 0 && says({ css: [{ element: 'anchor' }], rows: [] }, /HTML has no element "anchor"/));
  ok('…an attribute to HTML\'s, and a member of the document\'s nodes to the DOM\'s', wrongIn({ ...whole, css: [{ attribute: 'class' }, { dom: 'textContent' }, { dom: 'childNodes' }], rows: [] }, lists).length === 0
    && says({ css: [{ attribute: 'variant' }], rows: [] }, /HTML has no attribute "variant"/) && says({ css: [{ dom: 'text' }], rows: [] }, /the DOM's Node has no "text"/));
  ok('a property mdn-data marks experimental is said as one, and is no standard one; a standard one is not experimental', wrongIn({ ...whole, css: [{ experimental: 'position-anchor' }], rows: [[null, null, 'auto']] }, lists).length === 0
    && says({ css: [{ property: 'position-anchor' }], rows: [] }, /no property "position-anchor"/) && says({ css: [{ experimental: 'color' }], rows: [] }, /marks no property "color" experimental/) && says({ css: [{ experimental: 'position-anchor' }], rows: [[null, null, 'centre']] }, /position-anchor takes no "centre"/));
  ok('a field only Figma\'s REST API has is said as REST\'s, its words held to it', wrongIn({ ...whole, figma: [{ on: 'FRAME', field: 'scrollBehavior', api: 'rest' }], rows: [['STICKY_SCROLLS', null, null]] }, lists).length === 0
    && says({ figma: [{ on: 'FRAME', field: 'scrollBehavior' }], rows: [] }, /FRAME has no field "scrollBehavior"/) && says({ figma: [{ on: 'FRAME', field: 'scrollBehaviour', api: 'rest' }], rows: [] }, /REST FRAME has no field "scrollBehaviour"/)
    && says({ figma: [{ on: 'FRAME', field: 'scrollBehavior', api: 'rest' }], rows: [['STICKY', null, null]] }, /REST FRAME\.scrollBehavior takes no "STICKY"/));
  ok('…one the plugin has too is not, nor an API or a node type there is none of', says({ figma: [{ on: 'FRAME', field: 'opacity', api: 'rest' }], rows: [] }, /plugin has FRAME\.opacity too/) && says({ figma: [{ on: 'FRAME', field: 'opacity', api: 'web' }], rows: [] }, /"web" is no API/) && says({ figma: [{ on: 'Paint', field: 'opacity', api: 'rest' }], rows: [] }, /"Paint" is no node type of Figma's REST/));
  { const spec = yamlOf(['openapi: 3.1.0', '# a note', 'scopes:', '  user:read: Read it, whole', 'info:', '  version: 1.2.3', 'components:', '  schemas:', '    Held:', '      type: object', '      description: Its words, one:', '        two', '      properties:',
      '        type:', '          type: string', '        a:', '          oneOf:', '            - type: string', '              enum:', '                - ONE', '            - $ref: "#/components/schemas/Word"',
      '        b:', '          type: object', '          properties:', '            c:', '              type: number', '        d:', '          type: number', '          enum:', '          - 0', '          - 1', '        e: {}',
      '    Word:', '      type: string', '      enum:', "        - 'TWO'", '        - "THREE"', ...['Box', 'Other'].flatMap((n) => [`    ${n}Node:`, '      allOf:', '        - type: object', '          properties:', '            type:', '              enum:', `                - ${n.toUpperCase()}`, '        - $ref: "#/components/schemas/Held"'])].join('\n'));
    const idl = 'interface NodeList {\n  getter Node? item(unsigned long index);\n};\ninterface Node : EventTarget {\n  const unsigned short ELEMENT_NODE = 1;\n  readonly attribute DOMString nodeName;\n  [SameObject] readonly attribute NodeList childNodes;\n  [CEReactions, NewObject] Node cloneNode(optional boolean subtree = false);\n};\n';
    const got = platformFieldsFrom(spec, idl, ['BOX']);
    ok('REST\'s fields are read through the schemas a node is joined to, its own over theirs, only a field of words with its words, never a number\'s; the DOM\'s without its constants', JSON.stringify(got) === JSON.stringify({ rest: { BOX: { a: ['ONE', 'TWO', 'THREE'], b: null, d: null, e: null, type: ['BOX'] } }, members: ['childNodes', 'cloneNode', 'nodeName'] }), got); }
  ok('a custom property goes by mdn-data\'s name for it', wrongIn({ ...whole, css: [{ property: '--*' }], rows: [] }, lists).length === 0, wrongIn({ ...whole, css: [{ property: '--*' }], rows: [] }, lists));
  ok('currentcolor is a word of a property that takes a colour, in any case, and of no other', wrongIn({ ...whole, css: [{ property: 'border-top-color' }], rows: [[null, null, 'currentcolor'], [null, null, 'currentColor']] }, lists).length === 0 && says({ rows: [[null, null, 'currentcolor']] }, /font-variant-caps takes no "currentcolor"/));
  ok('a contract field is held to the ones derive writes, at the place it writes them', wrongIn({ ...whole, contract: [{ at: 'part', field: 'opacity' }, { at: 'text part', field: 'typography' }, { at: 'layout.padding', field: 'top' }, { at: 'prop', field: 'default' }], rows: [] }, lists).length === 0
    && says({ contract: [{ at: 'part', field: 'opacty' }], rows: [] }, /the contract has no "opacty" at part/) && says({ contract: [{ at: 'layout', field: 'opacity' }], rows: [] }, /the contract has no "opacity" at layout/) && says({ contract: [{ at: 'lay', field: 'gap' }], rows: [] }, /the contract has no "gap" at lay/));
  ok('…or to the ones css.mjs writes CSS from and derive never writes, listed as code\'s alone; one no tool writes or reads is refused', ['part cornerShape', 'border borderStyle', 'layout.grid gridTemplateAreas'].every((x) => { const [at, field] = x.split(' '), c = { ...whole, contract: [{ at, field }], rows: [] }; return wrongIn(c, lists).length === 0 && codeOnly([c], lists).join() === `${whole.id} ${at}.${field}`; })
    && codeOnly([{ ...whole, contract: [{ at: 'part', field: 'opacity' }] }], lists).length === 0 && says({ contract: [{ at: 'part', field: 'zIndexed' }], rows: [] }, /the contract has no "zIndexed" at part/) && says({ contract: [{ at: 'layout', field: 'cornerShape' }], rows: [] }, /the contract has no "cornerShape" at layout/), lists.read);
  ok('…and a contract side that is no list, or a row\'s word with no field to be of, is refused', says({ contract: 'opacity', rows: [] }, /contract is no list/) && says({ contract: [], rows: [['SMALL_CAPS', 'small_caps', 'small-caps']] }, /contract value "small_caps" has no field/));
  ok('…and with no list to ask, it is said, never passed', wrongIn(whole, { ...lists, contract: null }).some((w) => /no contract-fields\.json/.test(w)));
  { const made = contractFieldsJson(), file = fs.readFileSync(path.join(HERE, 'contract-fields.json'), 'utf8');
    ok('contract-fields.json is what derive writes over its own cases and css.mjs reads besides over its (made again by contract-fields.mjs)', made === file, 'made again, it differs: node tools/component-contract/contract-fields.mjs'); }
  ok('a doubt that says nothing, or with no CSS to doubt, is refused', says({ doubt: '' }, /its doubt says nothing/) && says({ doubt: 'no', css: [], rows: [] }, /its doubt says nothing/) && wrongIn({ ...whole, doubt: 'the grammar lacks it' }, lists).length === 0);
  ok('a side with no page named is refused', says({ cssSource: '' }, /cssSource names no page/));
  ok('the sides of a feature are the same said either way', JSON.stringify([sidesOf(whole), sidesOf({ ...whole, css: [] }), sidesOf({ ...whole, figma: [] })]) === JSON.stringify(['same', 'figma-only', 'css-only'].map((relation) => sidesOf({ relation }))));
  const st = (syntax) => ({ syntax, status: 'standard' });
  const data = { properties: { a: st("<two> | <'b'> | <length [0,∞]>"), b: st('fit(<length> | inner) | <color>'), '-x-c': st('no'), '--*': st('<any>'), d: { syntax: 'no', status: 'experimental' } }, syntaxes: { two: { syntax: 'one | <two> | <color>' }, color: { syntax: '<named> | now' }, named: { syntax: 'red' } }, selectors: { ':is()': st(''), 'A B': st('') }, atRules: { '@media': st('') }, functions: { 'fit()': st('') }, units: { px: st('') } }, v = cssValuesFrom(data);
  ok('CSS\'s words are read through the syntaxes a property names, a colour and a length as types, a function\'s own left out', JSON.stringify(v) === JSON.stringify({ color: ['now'], properties: { '--*': ['<any>'], a: ['<color>', '<length>', 'one'], b: ['<color>'] }, experimental: { d: ['no'] }, selectors: [':is()'], atRules: ['@media'], functions: ['fit()'], units: ['px'] }), v);
  // (the same data listed in another order is the same input: a package's order is no fact)
  { const other = Object.fromEntries(Object.entries(data).map(([k, o]) => [k, Object.fromEntries(Object.entries(o).reverse())]));
    ok('…the file made twice is the same, byte for byte, whatever order the data comes in', cssValuesJson(data, '1', ['initial']) === cssValuesJson(data, '1', ['initial']) && cssValuesJson(other, '1', ['initial']) === cssValuesJson(data, '1', ['initial'])); }
  // the lists made from what others publish are made again from the published files, kept in vendor/ with their licences
  const css = cssFiles(), stored = (f) => fs.readFileSync(path.join(HERE, f), 'utf8');
  ok('css-properties.json is what mdn-data says (coverage.mjs --css-from)', css['css-properties.json'] === stored('css-properties.json'));
  ok('css-values.json is what mdn-data says (coverage.mjs --css-from)', css['css-values.json'] === stored('css-values.json'));
  ok('platform-fields.json is what the published files say (coverage.mjs --fields-from)', platformFieldsJson() === stored('platform-fields.json'));
  // the published files are the release vendor/package.json names (sources.json, each file's release and content): a version raised
  // there over the old files, a file changed by hand, one nobody recorded or a package left out is refused, never made into a list
  { const from = path.join(HERE, 'vendor'), at = path.join(root, 'vendor-copy'), refused = (make) => { try { make(at); return ''; } catch (e) { return e.message; } };
    const fresh = () => { fs.rmSync(at, { recursive: true, force: true }); fs.cpSync(from, at, { recursive: true }); }, edit = (f, a, b) => { const t = fs.readFileSync(path.join(at, f), 'utf8'); assert.ok(t.includes(a), `${f} holds ${a}`); fs.writeFileSync(path.join(at, f), t.replace(a, b)); };
    const named = JSON.parse(fs.readFileSync(path.join(from, 'package.json'), 'utf8')).devDependencies;
    fresh(); ok('the vendored files are the release their package.json names', refused(cssFiles) === '' && refused(platformFieldsJson) === '');
    const raised = [['mdn-data', cssFiles], ['@webref/idl', platformFieldsJson], ['@figma/rest-api-spec', platformFieldsJson]].map(([name, make]) => { fresh(); const f = path.join(at, 'package.json'), p = JSON.parse(fs.readFileSync(f, 'utf8')); p.devDependencies[name] = '999.0.0'; fs.writeFileSync(f, JSON.stringify(p)); return refused(make); });
    ok('…a version raised in package.json over the old files is refused, both releases named', raised.every((m, i) => m.includes('999.0.0') && m.includes(Object.values({ a: named['mdn-data'], b: named['@webref/idl'], c: named['@figma/rest-api-spec'] })[i])), raised);
    fresh(); edit('mdn-data/css/units.json', '{', '{ '); const changed = refused(cssFiles); fresh(); fs.writeFileSync(path.join(at, 'mdn-data/css/more.json'), '{}'); const added = refused(cssFiles); fresh(); fs.rmSync(path.join(at, 'webref-idl/dom.idl')); const gone = refused(platformFieldsJson);
    ok('…and so is a file whose content is not the recorded one, one nobody recorded, and one that is gone', /units\.json/.test(changed) && /more\.json/.test(added) && /dom\.idl/.test(gone), [changed, added, gone]);
    // a new release is put there from its own unpacked package, which says its version: none is typed
    fresh(); const pkg = path.join(root, 'unpacked'); fs.mkdirSync(path.join(pkg, 'css'), { recursive: true }); fs.writeFileSync(path.join(pkg, 'package.json'), JSON.stringify({ name: 'mdn-data', version: '999.0.0' }));
    fs.copyFileSync(path.join(from, 'mdn-data/LICENSE'), path.join(pkg, 'LICENSE')); for (const f of fs.readdirSync(path.join(from, 'mdn-data/css'))) fs.copyFileSync(path.join(from, 'mdn-data/css', f), path.join(pkg, 'css', f));
    vendorFrom(pkg, at); ok('a release put there from its unpacked package is recorded at the version that package says', refused(cssFiles) === '' && cssFiles(at)['css-values.json'].includes('mdn-data 999.0.0'));
    const spec = path.join(root, 'unpacked-spec'); fs.mkdirSync(path.join(spec, 'openapi'), { recursive: true }); fs.writeFileSync(path.join(spec, 'package.json'), JSON.stringify({ name: '@figma/rest-api-spec', version: '999.0.0' })); fs.writeFileSync(path.join(spec, 'LICENSE'), 'MIT');
    fs.writeFileSync(path.join(spec, 'openapi/openapi.yaml'), 'openapi: 3.1.0\ninfo:\n  title: T\n  contact:\n    email: a@example.com\n  version: 999.0.0\n'); vendorFrom(spec, at);
    const kept = fs.readFileSync(path.join(at, 'figma-rest-api-spec/openapi.yaml'), 'utf8'); ok('…and the REST specification\'s contact address is left out, its other lines as published', !/contact:|example\.com/.test(kept) && /\n  title: T\n  version: 999\.0\.0\n$/.test(kept) && /as published but for its contact address/.test(kept), kept); }
  const file = path.join(root, 'tools/component-contract/capabilities.json'), kept = fs.readFileSync(file, 'utf8'), proseOf = (list) => { fs.writeFileSync(file, JSON.stringify(list)); return { items: JSON.parse(run({}, '--count', 'prose', '--root', root, '--items').stdout) }; };
  const prose = { id: 'case', relation: 'same', figma: 'textCase', css: 'x' }, before = proseOf([whole]), after = proseOf([prose]);
  ok('a feature put back in prose is worse than the base, and one made data is not', worse({ A7: before }, { A7: after }).length === 1 && worse({ A7: after }, { A7: before }).length === 0, worse({ A7: before }, { A7: after }));
  ok('…and one added in prose is worse', worse({ A7: before }, { A7: proseOf([whole, { ...prose, id: 'new' }]) }).length === 1);
  for (const f of ['figma-nodes.json', 'css-values.json', 'platform-fields.json', 'contract-fields.json']) fs.copyFileSync(new URL(f, import.meta.url), path.join(root, 'tools/component-contract', f));
  fs.writeFileSync(file, JSON.stringify([{ ...whole, css: [{ property: 'nope' }], rows: [] }, prose]));
  const said = run({ TOOLKIT_COVERAGE_ROOT: root }, '--check').stdout;
  ok('--check says the wrong word and how many are still in prose', /CSS has no property "nope"/.test(said) && /^1 of 2 still in prose$/m.test(said), said);
  { fs.rmSync(path.join(root, 'tools/component-contract/platform-fields.json')); fs.writeFileSync(file, JSON.stringify([{ ...whole, figma: [{ on: 'FRAME', field: 'scrollBehavior', api: 'rest' }], css: [{ dom: 'textContent' }], rows: [] }, prose]));
    const older = run({}, '--count', 'sides', '--root', root);
    ok('a tree from before platform-fields.json is still counted, the missing list said', older.status === 0 && /^\d+ of \d+\n$/.test(older.stdout) && (older.stderr.match(/no platform-fields\.json/g) || []).length === 2, older.stdout + older.stderr); }
  fs.writeFileSync(file, kept);
}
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
{ const { mission: live, waivers: held } = JSON.parse(fs.readFileSync(path.join(HERE, 'coverage.json'), 'utf8')), ids = Object.keys(live?.statements || {});
  ok('the mission holds its ten statements, each with its goal and who shows it, and each printed once', ids.join() === '1.1,1.2,1.3,2.1,2.2,2.3,3.1,3.2,3.3,3.4' && ids.every((id) => { const s = live.statements[id]; return live.goals[s.goal] && id.startsWith(`${s.goal}.`) && s.says && s.agent && s.someoneElse && real.stdout.split('\n').filter((l) => l.startsWith(`${id} ${s.says} `)).length === 1; }), real.stdout);
  // (a refused second edit is not both edits kept; a change taken from Figma is not compared with the rest)
  for (const id of ['2.2', '3.3']) ok(`statement ${id}, whose rows do not show the whole of it, is owed a test, so its rows alone never print it tested`, held.some((w) => w.date && /^owed: /.test(w.reason) && !w.cells.length && w.statements?.includes(id))); }
ok('an option nobody reads is refused', run({}, '--chek').status === 2);

console.log(`${n} passed`);
