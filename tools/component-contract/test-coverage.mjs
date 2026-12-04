#!/usr/bin/env node
// tools/component-contract/coverage.mjs: every cell from its general source, classified by tags and waivers, and the
// guard red on what is neither. Run by bin/check.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { cells, readTags, tagsIn, classify, table } from './coverage.mjs';
import { COMPONENTS, A11Y_PAGES } from '../shared/kb-facts.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
let n = 0;
const ok = (name, cond, detail) => { n++; assert.ok(cond, `${name}${detail === undefined ? '' : `: ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`}`); console.log('ok', name); };

// a fixture toolkit: three capabilities (one each way), two CSS properties, one kind, one fact, one test file
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'coverage-'));
const write = (rel, text) => { fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true }); fs.writeFileSync(path.join(root, rel), text); };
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
execFileSync('git', ['init', '-q'], { cwd: root });
execFileSync('git', ['add', '-A'], { cwd: root });
// a scratch test file nobody committed: its tags are never read, so it cannot turn the check green
write('tools/x/test-scratch.mjs', '// covers to-figma: gap\n');

const all = cells(root);
ok('the cells come from the sources: a capability on the legs it crosses, each CSS property, each kind, each fact',
  all.size === 7 + 4 + 4 + 2 + 1 + 1 && all.has('derive:gap') && all.has('parity:gap') && all.has('walk:smoothing') && !all.has('to-code:smoothing')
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
write('tools/component-contract/coverage.json', JSON.stringify({ waivers }));
const red = run({ TOOLKIT_COVERAGE_ROOT: root }, '--check');
ok('--check exits 1 on an unclassified cell, naming it', red.status === 1 && /unclassified 12: .*walk:gap/.test(red.stdout), red.stdout);
write('tools/component-contract/coverage.json', JSON.stringify({ waivers: [...waivers, { date: '2026-12-04', reason: 'no case yet', cells: r.unclassified }] }));
const green = run({ TOOLKIT_COVERAGE_ROOT: root }, '--check');
ok('…and 0 once every cell is covered or waived', green.status === 0 && !/error|unclassified \d/.test(green.stdout), green.stdout);
write('tools/component-contract/coverage.json', JSON.stringify({ waivers: [{ date: '2026-12-04', cells: r.unclassified }] }));
ok('…and 1 on an error, though nothing is unclassified', run({ TOOLKIT_COVERAGE_ROOT: root }, '--check').status === 1);
write('tools/component-contract/coverage.json', '{ not json');
const broken = run({ TOOLKIT_COVERAGE_ROOT: root }, '--check');
ok('…and 1 on a coverage.json that does not read, saying so', broken.status === 1 && /^error: coverage\.json: /m.test(broken.stdout), broken.stdout + broken.stderr);
fs.rmSync(path.join(root, 'tools/component-contract/coverage.json'));
const gone = run({ TOOLKIT_COVERAGE_ROOT: root }, '--check');
ok('…or none at all', gone.status === 1 && /^error: coverage\.json: /m.test(gone.stdout), gone.stdout + gone.stderr);
fs.rmSync(root, { recursive: true, force: true });

// the toolkit's own cells: every one classified
const real = run({}, '--check');
ok('the toolkit\'s own cells are all classified: --check exits 0', real.status === 0, real.stdout.split('\n').filter((l) => /^error|^unclassified/.test(l)).join('\n'));
ok('an option nobody reads is refused', run({}, '--chek').status === 2);

console.log(`${n} passed`);
