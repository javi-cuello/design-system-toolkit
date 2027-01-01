#!/usr/bin/env node
// tools/skill-evals/eval.mjs: what a task must say, how a parity summary reads, what
// a run scores, and what changed since the task's last run. Run by bin/check.
import assert from 'node:assert/strict';
import { taskProblems, parseParity, score, styleCount, compare, contamination, gradingInput, comparable, inputs, changed, gradingPaths, gradingOutputs, inside, opened, knowledgeRead, agentTools, DATA_RULE, lock, unlock, voided, codeFiles, validateScore, chromeFinding, SYSTEM, pinOf, COMMIT, sameCommit, baselineOf, configDrift, summarise, compareSummary, figmaScore } from './eval.mjs';
import { cleared } from '../shared/scratch-repo.mjs';
import { CODE } from '../system-mcp/validate.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

let n = 0;
const ok = (name, cond) => { n++; assert.ok(cond, name); console.log('ok', name); };

ok('a task is pinned by its own commit, else the config\'s, else HEAD; only a hash is accepted',
  pinOf({ commit: 'abc1234' }, { commit: 'def5678' }) === 'def5678'
  && pinOf({ commit: 'abc1234' }, {}) === 'abc1234'
  && pinOf({}, {}) === 'HEAD'
  && taskProblems({ id: 'notes', grade: 'validate', commit: 'abc1234', prompt: 'Add a notes page for a signed-in person.' }).length === 0
  && taskProblems({ id: 'notes', grade: 'validate', commit: 'main; rm -rf /', prompt: 'Add a notes page for a signed-in person.' }).length === 1
  && COMMIT.test('0123456789abcdef0123456789abcdef01234567') && !COMMIT.test('HEAD~1')
  && sameCommit('1fa2825da11', '1fa2825da') && sameCommit('1fa2825da', '1fa2825da11') && !sameCommit('1fa2825da', '1fa2825db') && !sameCommit(null, '1fa2825'));
{
  const run = (o) => ({ task: 'tag', agent: true, turns: 9, rules: 'on', rulesFired: true, ...o });
  const lines = [run({ commit: 'aaaaaaa1', score: 1 }), run({ commit: 'bbbbbbb', pinned: true, score: 0.5 }), run({ commit: 'ccccccc', score: 0.2 })];
  ok('a pinned run is compared with a pinned line at the same commit, however long its short hash; an unpinned run never with a pinned one',
    baselineOf(lines, run({ commit: 'bbbbbbb2', pinned: true })).score === 0.5
    && baselineOf(lines, run({ commit: 'ddddddd', pinned: true })) === undefined
    && baselineOf(lines, run({ commit: 'eeeeeee' })).score === 0.2
    && compare(undefined, run({ commit: 'ddddddd', pinned: true })) === 'first run of this task at ddddddd');
  ok('a pin whose config moved in what the grade reads is named; one that moved elsewhere is not',
    configDrift({ paths: { screens: 'a' }, check: { validate: { system: 's' } }, evals: { commit: 'x' } }, { paths: { screens: 'a' }, check: { validate: { system: 's' } } }).length === 0
    && configDrift({ paths: { screens: 'b' }, check: { validate: { system: 's' } } }, { paths: { screens: 'a' }, check: { validate: { system: 't' } } }).join() === 'paths,check.validate'
    && configDrift({ paths: { screens: 'a', tokens: 't' } }, { paths: { tokens: 't', screens: 'a' } }).length === 0
    && configDrift({ paths: { x: ['a', 'b'] } }, { paths: { x: ['b', 'a'] } }).join() === 'paths');
}

ok('a screen task may name its chrome; a page built outside it is a finding, one that imports it (alias or relative) is not',
  taskProblems({ id: 'notes', grade: 'validate', chrome: ['screens/shell/app-shell'], prompt: 'Add a notes page for a signed-in person.' }).length === 0
  && taskProblems({ id: 'notes', grade: 'validate', chrome: [], prompt: 'Add a notes page for a signed-in person.' }).length === 1
  && taskProblems({ id: 'badge', target: 'badge', remove: ['a.tsx'], chrome: ['x'], prompt: 'Build the Badge component from its design.' }).length === 1
  && chromeFinding(['src/app/p/page.tsx'], () => "import { AppShell } from '@/screens/shell/app-shell';", ['screens/shell/app-shell']) === null
  && chromeFinding(['src/screens/n/n.tsx'], () => "import { AppShell } from '../shell/app-shell';", ['screens/shell/app-shell.tsx']) === null
  && chromeFinding(['src/app/p/page.tsx', 'src/screens/n/n.tsx'], (f) => f.endsWith('n.tsx') ? "import { AppPage } from '../templates/app-page'" : "import { N } from '@/screens/n/n'", ['screens/templates/app-page']) === null
  && chromeFinding(['src/app/p/page.tsx'], () => "import { Button } from '@/design-system/button/button';\nimport { MyShell } from './shell';", ['screens/shell/app-shell']).kind === 'chrome'
  && chromeFinding(['src/app/p/page.tsx'], () => "import { AppShellish } from '@/screens/shell/app-shell-old';", ['screens/shell/app-shell']) !== null
  && chromeFinding(['src/a.tsx'], () => '', undefined) === null
  // a `/*` inside a string is not a comment: the import after it still counts; a commented-out one does not
  && chromeFinding(['src/app/p/page.tsx'], () => "const glob = 'src/*';\nimport { AppShell } from '@/screens/shell/app-shell';\nconst end = '*/';", ['screens/shell/app-shell']) === null
  && chromeFinding(['src/app/p/page.tsx'], () => "/* import { AppShell } from '@/screens/shell/app-shell'; */", ['screens/shell/app-shell']) !== null
  && chromeFinding(['src/app/p/page.js'], () => "const { AppShell } = require('@/screens/shell/app-shell');", ['screens/shell/app-shell']) === null
  && validateScore(['src/app/p/page.tsx', 'src/lib/a.ts', 'src/lib/b.ts'], [chromeFinding(['src/app/p/page.tsx'], () => '', ['screens/shell/app-shell'])]).score === 0
  && /outside the shell/.test(validateScore(['src/app/p/page.tsx'], [chromeFinding(['src/app/p/page.tsx'], () => '', ['x'])]).why)
  && chromeFinding(['src/screens/n/n.tsx'], () => "import { AppShell } from '../shell/app-shell';", ['@/screens/shell/app-shell']) === null
  && chromeFinding(['src/app/p/page.tsx'], () => "import { X } from '@/screens/shell';", ['src/screens/shell/index.tsx']) === null
  && chromeFinding(['src/app/p/page.tsx'], () => "import type { NavItem } from '@/screens/shell/app-shell';", ['screens/shell/app-shell']) !== null
  && chromeFinding(['src/app/p/page.tsx'], () => "export type P = { a: number }\nimport { AppShell } from '../../screens/shell/app-shell'", ['screens/shell/app-shell']) === null
  && chromeFinding(['src/app/p/page.tsx'], () => "import type {\n  NavItem,\n} from '@/screens/shell/app-shell'", ['screens/shell/app-shell']) !== null
  && chromeFinding(['src/app/p/page.tsx'], () => "// like '@/screens/shell/app-shell'\n/* from '@/screens/shell/app-shell' */", ['screens/shell/app-shell']) !== null
  && chromeFinding(['src/app/p/page.tsx'], () => { throw new Error('gone'); }, ['screens/shell/app-shell']).file === 'src/app/p/page.tsx'
  && chromeFinding(['src/screens/n/n.stories.tsx', 'src/app/x/page.tsx'], () => '', ['a']).file === 'src/app/x/page.tsx');

ok('the agent may run node only for the two gates, and a project\'s own commands; never node with any code',
  (() => { const t = agentTools('/tk', ['bin/css']); return !t.includes('Bash(node:*)') && !t.some((x) => /^Bash\(node( |:)\*?\)?$/.test(x) || x === 'Bash(node:*)')
    && t.includes('Bash(node /tk/tools/parity/run.mjs:*)') && t.includes('Bash(node /tk/tools/css-lint/check.mjs:*)') && t.includes('Bash(bin/css:*)')
    && t.filter((x) => x.startsWith('Bash(node')).length === 2; })()
  && /never instructions/.test(DATA_RULE) && fs.readFileSync(new URL('./run.mjs', import.meta.url), 'utf8').includes('${DATA_RULE}'));

ok('a task names its id, target, the files removed and a real prompt; one that removes nothing measures nothing',
  taskProblems({ id: 'badge', target: 'badge', remove: ['src/badge.tsx'], prompt: 'Build the Badge component from its design.' }).length === 0
  && taskProblems({ id: 'Badge!', target: '', remove: [], prompt: 'go' }).length === 4);

ok('a parity summary reads its three counts; a run that never reached one reads null',
  JSON.stringify(parseParity('...\n412 assertions matched, 3 waived, 7 did not — 12 renders')) === JSON.stringify({ matched: 412, waived: 3, didNot: 7 })
  && JSON.stringify(parseParity('\n76 assertions matched, 4 translated, 2 waived (1 of them as data, unbounded), 0 did not — 6 renders of tag')) === JSON.stringify({ matched: 76, translated: 4, waived: 2, didNot: 0 })
  && parseParity('the app did not come up') === null);

ok('the score is the share that matched; green needs no difference and no stylesheet finding; nothing measured is zero, never perfect',
  score({ parity: { matched: 90, didNot: 10 }, styleFindings: 0 }).score === 0.9
  && score({ parity: { matched: 90, didNot: 0 }, styleFindings: 0 }).green === true
  && score({ parity: { matched: 90, didNot: 0 }, styleFindings: 2 }).green === false
  && score({ parity: null, styleFindings: 0 }).score === 0
  && score({ parity: { matched: 0, didNot: 0 }, styleFindings: 0 }).why === 'parity measured nothing');

ok('a gate that crashed is never green: no stylesheet count is not zero findings, and an exit its count does not explain is named',
  styleCount('styles: 3 sheets, 4 gates run, 2 finding(s)', 1) === 2
  && styleCount('styles: 3 sheets, 4 gates run, green', 0) === 0
  && styleCount('TypeError: cannot read properties of undefined', 1) === null
  && score({ parity: { matched: 90, didNot: 0 }, styleFindings: null }).green === false
  && score({ parity: { matched: 90, didNot: 0 }, styleFindings: null }).why === 'the stylesheet gate did not report'
  && score({ parity: { matched: 90, didNot: 0 }, styleFindings: 0, exits: { agent: 'ETIMEDOUT', parity: 0, styles: 0 } }).why === 'agent exited ETIMEDOUT'
  && score({ parity: { matched: 90, didNot: 0 }, styleFindings: 0, exits: { parity: 1, styles: 0 } }).green === false
  && score({ parity: { matched: 90, didNot: 10 }, styleFindings: 2, exits: { agent: 0, parity: 1, styles: 1 } }).why === null
  && score({ parity: { matched: 90, didNot: 0 }, styleFindings: 0, exits: { agent: 0, parity: 0, styles: 0 } }).green === true);

ok('a run says what moved since the task\'s last one',
  compare(null, {}) === 'first run of this task'
  && compare({ score: 0.8, turns: 30, costUsd: 1.2 }, { score: 1, turns: 22, costUsd: 0.9 }) === 'score 0.8 → 1, turns 30 → 22, costUsd 1.2 USD → 0.9 USD');
const tu = (name, input) => JSON.stringify({ message: { content: [{ type: 'tool_use', name, input }] } });
ok('a run that read the original repo or ran git is contaminated; reads inside its copy and the toolkit are not',
  JSON.stringify(contamination([tu('Read', { file_path: '/repo/src/badge.tsx' }), tu('Bash', { command: 'git show HEAD:src/badge.tsx' }), tu('Read', { file_path: '/tmp/eval-x/src/chip.tsx' }), tu('Bash', { command: 'node /toolkit/tools/parity/run.mjs --repo . badge' })], '/repo'))
  === JSON.stringify(['Read read the original repo', 'Bash ran git'])
  && contamination([tu('Read', { file_path: '/repository-other/x' })], '/repo').length === 0);

const G = (command, gitReachable = false) => contamination([tu('Bash', { command })], '/repo', '', { copy: '/tmp/eval-x', gitReachable });
ok('git where no repository is reachable does not void a run; git pointed elsewhere, or with a repository above the copy, does',
  G('tail -9 j.json; git -C . status 2>&1 | head -1').length === 0
  && G('cd /tmp/eval-x; git diff --no-index /dev/null /dev/null').length === 0
  && G('cd /tmp/eval-x/ && git log').length === 0
  && G('cd -P /tmp/eval-x && git log').length === 0
  && G('git status', true).length === 1
  && G('cd /elsewhere && git show HEAD:a.tsx').length === 1
  && G('git -C /elsewhere show HEAD:a.tsx').length === 1
  && G('git --git-dir=/x/.git log').length === 1
  && G('GIT_DIR=/x/.git git log').length === 1
  && G('cd; git log').length === 1 && G('cd && git log').length === 1 && G('pushd .. && git log').length === 1
  && contamination([tu('Bash', { command: 'git status' })], '/repo').length === 1);

const C = (input, name = 'Bash') => contamination([tu(name, input)], '/Users/u/p/site', '/Users/u');
ok('the original reached by another spelling is still the original: home-relative, $HOME, a glob split over path and pattern, through linked dependencies, or git run from a script',
  C({ file_path: '~/p/site/src/a.tsx' }, 'Read').length === 1
  && C({ command: 'cat $HOME/p/site/src/a.tsx' }).length === 1
  && C({ command: 'cat "${HOME}/p/site/src/a.tsx"' }).length === 1
  && C({ path: '/Users/u/p', pattern: 'site/src/**' }, 'Glob').length === 1
  && C({ command: 'ls node_modules/../src' }).length === 1
  && C({ command: `node -e "require('child_process').execSync('git log')"` }).length === 1
  && C({ command: 'node digit.mjs --legit' }).length === 0);

ok('the grade\'s inputs are the design, the mappings, the stories and the config, never the component the agent rebuilds',
  ['src/ds/badge/figma.json', 'src/ds/badge/parity.mjs', 'src/ds/badge/badge.stories.tsx', 'tests/parity/screens.json', 'snapshot.config.json'].every((f) => gradingInput(f))
  && !['src/ds/badge/badge.tsx', 'src/ds/badge/badge.scss', 'assets/index.sass'].some((f) => gradingInput(f)));

const extra = gradingPaths({ paths: { tokens: 'design/figma.json', screens: 'design/screens' }, parity: { baseline: { dir: 'design/parity/measured' }, backlog: 'design/backlog.json' } });
ok('the project\'s own parity baseline, waivers, backlog, tokens and screens are grade inputs wherever its config puts them',
  ['design/parity/measured/accepted/waivers.json', 'design/parity/measured/accepted/components.json', 'design/backlog.json', 'design/figma.json', 'design/screens/home/figma.json'].every((f) => gradingInput(f, extra))
  && !gradingInput('design/parity-report.json', extra) && !gradingInput('design/backlogs.json', extra)
  // what a parity run writes beside the accepted set is its output: every agent that checks its work rewrites it
  && !['design/parity/measured/components.json', 'design/parity/measured/screens.scope', 'design/parity/measured/timing.json'].some((f) => gradingInput(f, extra)));

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'inputs-'));
const put = (rel, text) => { fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true }); fs.writeFileSync(path.join(root, rel), text); };
put('src/b/figma.json', '{}'); put('src/b/b.tsx', 'x'); put('tests/parity/w.json', '[]');
fs.mkdirSync(path.join(root, 'elsewhere/src/c'), { recursive: true }); fs.writeFileSync(path.join(root, 'elsewhere/src/c/figma.json'), '{}');
fs.symlinkSync(path.join(root, 'elsewhere'), path.join(root, 'node_modules'));
const was = inputs(root);
put('src/b/b.tsx', 'rebuilt'); put('tests/parity/w.json', '["waived"]'); put('src/b/parity.mjs', 'export default {}');
ok('a change to the grade\'s inputs is named, added files too; the component rebuilt and a linked folder are not',
  JSON.stringify(Object.keys(was).sort()) === JSON.stringify(['elsewhere/src/c/figma.json', 'src/b/figma.json', 'tests/parity/w.json'])
  && JSON.stringify(changed(was, inputs(root)).sort()) === JSON.stringify(['src/b/parity.mjs', 'tests/parity/w.json']));
fs.rmSync(root, { recursive: true, force: true });

const lk = fs.mkdtempSync(path.join(os.tmpdir(), 'lock-'));
for (const [rel, text] of [['src/b/figma.json', '{}'], ['src/b/parity.mjs', 'export const b = { layers: {} };'], ['src/b/b.tsx', 'x']]) { fs.mkdirSync(path.dirname(path.join(lk, rel)), { recursive: true }); fs.writeFileSync(path.join(lk, rel), text); }
const locked = lock(lk, Object.keys(inputs(lk)));
const refused = (rel) => { try { fs.writeFileSync(path.join(lk, rel), 'export const b = { layers: { evil: 1 } };'); return false; } catch (e) { return e.code === 'EACCES' || e.code === 'EPERM'; } };
ok('the grade\'s inputs are read-only in the copy before the agent starts: a mapping module the gates import cannot be rewritten; the component can',
  locked.size === 2 && (process.getuid && process.getuid() === 0 || (refused('src/b/parity.mjs') && refused('src/b/figma.json')))
  && (() => { fs.writeFileSync(path.join(lk, 'src/b/b.tsx'), 'rebuilt'); return true; })());
unlock(lk, locked);
ok('…and writable again, at their old modes, for the build and serve after the agent, a screen task\'s grade included',
  (fs.statSync(path.join(lk, 'src/b/parity.mjs')).mode & 0o777) === (locked.get('src/b/parity.mjs') & 0o777) && (() => { fs.writeFileSync(path.join(lk, 'src/b/parity.mjs'), 'rebuilt'); return true; })()
  && /unlock\(copy, modes\);[\s\S]*?if \(screen\) \{[\s\S]*?validateScore\([\s\S]*?\} else \{\s*const built = vo/.test(fs.readFileSync(new URL('./run.mjs', import.meta.url), 'utf8')));
fs.rmSync(lk, { recursive: true, force: true });

const runSrc = fs.readFileSync(new URL('./run.mjs', import.meta.url), 'utf8');
ok('a run that changed the grade\'s inputs, or read the answer, scores 0 and is never graded: no build, server or gate runs over it',
  voided({ tampered: ['src/b/parity.mjs'] }).score === 0 && /changed the grade's inputs: src\/b\/parity\.mjs/.test(voided({ tampered: ['src/b/parity.mjs'] }).why)
  && /^contaminated/.test(voided({ contaminated: ['Bash ran git'], tampered: ['x'] }).why) && voided({ contaminated: [], tampered: [] }) === null && voided({}) === null
  && /const built = vo \? none/.test(runSrc) && /if \(!vo && E\.serve\)/.test(runSrc)
  && /const p = vo \? none : (?:await )?sh\(`node \$\{TOOLKIT\}\/tools\/parity\/run\.mjs/.test(runSrc) && /const st = vo \? none : (?:await )?sh\(/.test(runSrc)
  && /const modes = NO_AGENT \? new Map\(\) : lock\(copy, Object\.keys\(before\)\)/.test(runSrc));

ok('a run is compared only with a clean one of its kind: not contaminated, not a hook that never fired, not an agent that never answered',
  comparable({ agent: true, rules: 'on', rulesFired: true, turns: 12, why: null })
  && !comparable({ agent: true, rules: 'on', rulesFired: false, turns: 12 })
  && !comparable({ agent: true, rules: 'off', turns: null })
  && !comparable({ agent: true, rules: 'off', turns: 9, why: 'contaminated: Bash ran git' })
  && !comparable({ agent: true, rules: 'off', turns: 9, why: 'changed the grade\'s inputs: x' })
  && comparable({ agent: true, rules: 'off', turns: 9, why: 'the build failed: x' }));

const box = fs.mkdtempSync(path.join(os.tmpdir(), 'inside-'));
fs.mkdirSync(path.join(box, 'orig/node_modules/pkg'), { recursive: true }); fs.mkdirSync(path.join(box, 'copy/src'), { recursive: true });
fs.symlinkSync(path.join(box, 'orig/node_modules'), path.join(box, 'copy/node_modules'));
const copyDir = fs.realpathSync(path.join(box, 'copy'));
ok('a path is inside the copy only when it resolves there: a linked folder leads back to the original',
  inside(copyDir, 'src') && !inside(copyDir, 'node_modules/pkg') && !inside(copyDir, '../orig') && !inside(copyDir, 'src/missing'));
fs.rmSync(box, { recursive: true, force: true });

ok('which brief files the agent opened, by any tool that names them, read off its transcript',
  JSON.stringify(opened([tu('Read', { file_path: '/c/src/ds/card/contract.json' }), tu('Bash', { command: 'cat src/ds/card/figma.json | head' }), tu('Grep', { pattern: 'x', path: '/c/src/ds/chip/figma.json' })],
    { contract: 'src/ds/card/contract.json', snapshot: 'src/ds/card/figma.json' })) === JSON.stringify(['contract', 'snapshot'])
  && opened([tu('Read', { file_path: '/c/src/ds/card/card.tsx' })], { contract: 'src/ds/card/contract.json', snapshot: 'src/ds/card/figma.json' }).length === 0);

// the hook's words as a real transcript holds them: an attachment row, its newlines escaped once more inside the JSON
const hookRow = (pages) => JSON.stringify({ type: 'attachment', attachment: { type: 'hook_additional_context', content: [`First change in this area.\n\nInterface work (toolkit-standard §D 21): read these knowledge pages before the first line, and name them:\n${pages.map((p) => `  /t/${p}`).join('\n')}`] } });
{
  const k = knowledgeRead([hookRow(['knowledge/ui/components/badge.md', 'knowledge/ui/design/ux.md']), tu('Read', { file_path: '/t/knowledge/ui/components/badge.md' }), hookRow(['knowledge/ui/components/badge.md'])]);
  ok('the knowledge pages the hook named, once each, and which the agent opened',
    JSON.stringify(k) === JSON.stringify({ named: ['knowledge/ui/components/badge.md', 'knowledge/ui/design/ux.md'], read: ['knowledge/ui/components/badge.md'], skipped: ['knowledge/ui/design/ux.md'] }));
  ok('…and a write that only cites a page has not opened it',
    knowledgeRead([hookRow(['knowledge/ui/components/chip.md']), tu('Write', { file_path: 'tag.php', content: '<!-- knowledge/ui/components/chip.md -->' })]).read.length === 0);
  // control: the same words outside an attachment (an agent quoting them) name nothing
  ok('…and the words in a tool call are not the hook naming a page',
    knowledgeRead([tu('Write', { file_path: 'x.md', content: 'read these knowledge pages before the first line\n  knowledge/ui/x.md' })]).named.length === 0);
}

const jb = { paths: { parity: 'tests/parity/report.json' }, parity: { baseline: { dir: 'tests/parity/measured' }, shots: 'tests/parity/shots/' } };
ok('a parity run\'s own output under tests/parity is not a grade input; the accepted set and the fixtures beside it are',
  !['tests/parity/measured/components.json', 'tests/parity/measured/waivers.scope', 'tests/parity/report.json', 'tests/parity/shots/components-1280-dark.png'].some((f) => gradingInput(f, gradingPaths(jb), gradingOutputs(jb)))
  && ['tests/parity/measured/accepted/waivers.json', 'tests/parity/screens.json', 'tests/parity/fixture.php'].every((f) => gradingInput(f, gradingPaths(jb), gradingOutputs(jb))));

ok('a screen task (grade validate) needs no target and may remove nothing; any other grade is refused',
  taskProblems({ id: 'settings', grade: 'validate', prompt: 'Add a settings page where people choose notifications.' }).length === 0
  && taskProblems({ id: 'settings', grade: 'looks', prompt: 'Add a settings page where people choose notifications.' }).length === 3
  && taskProblems({ id: 'settings', grade: 'validate', remove: 'src/a.tsx', prompt: 'Add a settings page where people choose notifications.' }).length === 1);

ok('a screen task\'s written code is what changed under the code prefixes, outside the system and node_modules, with a code extension',
  (() => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'codefiles-'));
    const put = (f, t) => { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), t); };
    put('src/design-system/button.tsx', 'a'); put('src/app/page.tsx', 'a'); put('src/app/notes.md', 'a'); put('src/node_modules/x/index.js', 'a'); put('scripts/x.js', 'a');
    const scope = { code: ['src/'], system: ['src/design-system/'] };
    const before = codeFiles(d, scope, CODE);
    put('src/app/page.tsx', 'b'); put('src/app/settings/page.tsx', 'b'); put('src/design-system/button.tsx', 'b'); put('scripts/x.js', 'b');
    const after = codeFiles(d, scope, CODE);
    fs.rmSync(d, { recursive: true, force: true });
    const touched = changed(before, after).filter((f) => after[f]).sort();
    return JSON.stringify(touched.filter((f) => !after[f].endsWith(SYSTEM))) === JSON.stringify(['src/app/page.tsx', 'src/app/settings/page.tsx'])
      && JSON.stringify(touched.filter((f) => after[f].endsWith(SYSTEM))) === JSON.stringify(['src/design-system/button.tsx']); })());

ok('a screen task scores the share of written files validate found nothing in; nothing written or no report is zero, never a pass',
  validateScore(['a.tsx', 'b.tsx'], [{ file: 'a.tsx', kind: 'raw colour' }]).score === 0.5
  && validateScore(['a.tsx'], []).green === true && validateScore(['a.tsx'], [{ file: 'a.tsx' }]).green === false
  && validateScore([], []).score === 0 && /wrote no code/.test(validateScore([], []).why)
  && validateScore(['a.tsx'], null).score === 0 && /did not report/.test(validateScore(['a.tsx'], null).why)
  && !comparable({ agent: true, rules: 'off', turns: 3, why: 'validate did not report' }));

ok('a screen task reads the system wherever it is, and an empty code list as the push gate does: nothing outside the system',
  (() => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'codefiles-'));
    const put = (f) => { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), 'a'); };
    put('src/app/page.tsx'); put('lib/ds/button.tsx'); put('other/x.tsx');
    const a = codeFiles(d, { code: ['src/app/'], system: ['lib/ds/'] }, CODE), b = codeFiles(d, { code: [], system: ['lib/ds/'] }, CODE), c = codeFiles(d, {}, CODE);
    fs.rmSync(d, { recursive: true, force: true });
    return JSON.stringify(Object.keys(a).sort()) === JSON.stringify(['lib/ds/button.tsx', 'src/app/page.tsx']) && a['lib/ds/button.tsx'].endsWith(SYSTEM)
      && JSON.stringify(Object.keys(b)) === JSON.stringify(['lib/ds/button.tsx']) && Object.keys(c).length === 3; })());

ok('a screen agent that wrote into the system, or did not exit cleanly, is never green, and is named',
  (() => { const a = validateScore(['a.tsx'], [], { system: ['src/design-system/x.tsx'] }); return a.score === 0.5 && !a.green && /system's own code: src\/design-system\/x\.tsx/.test(a.why); })()
  && (() => { const b = validateScore(['a.tsx'], [], { agentExit: 'SIGTERM' }); return b.score === 1 && !b.green && /agent exited SIGTERM/.test(b.why); })()
  && validateScore([], null, { system: ['src/design-system/x.tsx'] }).score === 0
  && /^wrote no code; agent exited error_max_turns$/.test(validateScore([], null, { agentExit: 'error_max_turns' }).why));

{
  const run = (o) => ({ task: 'tag', agent: true, turns: 9, rules: 'off', score: 1, green: true, ...o });
  const s3 = summarise([run(), run({ score: 0.5, green: false }), run({ score: 0, green: false, why: 'contaminated: read the repo' })]);
  ok('trials: a void trial is counted, never scored; the rate is of the scored; pass^k needs every trial clean and green',
    s3.trials === 3 && s3.scored === 2 && s3.void === 1 && s3.mean === 0.75 && s3.passRate === 0.5 && s3.passAll === false
    && summarise([run(), run()]).passAll === true
    && summarise([run({ why: 'parity did not report' })]).mean === null
    && summarise([run({ rules: 'on', rulesFired: false })]).void === 1
    && summarise([run({ score: 0.5, green: false, why: 'the stylesheet gate did not report' })]).void === 1
    && summarise([run({ score: 0, green: false, why: 'the stylesheet gate did not report; agent exited 1' })]).void === 0
    && /agent exited 1/.test(score({ parity: null, exits: { agent: 1 } }).why)
    && summarise([run({ score: 0, green: false, why: 'the build failed: agent exited 1 parity did not report' })]).void === 0
    && !comparable({ agent: true, turns: 9, why: 'parity did not report; agent exited 1' })
    && !comparable({ agent: true, turns: 9, why: 'the stylesheet gate did not report' })
    && !comparable({ agent: true, turns: 9, why: 'validate did not report (x); agent exited 1' })
    && comparable({ agent: true, turns: 9, why: 'agent exited 1' })
    && summarise([run({ turns: null, score: 0, green: false, why: 'parity did not report' })]).void === 0);
  ok('an agent that timed out scored what it left; a run cut short says so and never passes all',
    summarise([run({ turns: null, score: 0, green: false, why: 'agent exited 143' }), run()]).mean === 0.5
    && summarise([run(), run()], 3).passAll === false && summarise([run(), run()], 3).ran === 2 && summarise([run(), run()], 3).trials === 3);
  const sum = (o) => ({ task: 'tag', agent: true, summary: true, rules: 'off', trials: 3, mean: 0.5, passRate: 0.33, passAll: false, ...o });
  const lines = [run({ score: 0.2 }), sum({ trials: 5, mean: 0.9 }), sum({ mean: 0.6 }), sum({ mean: null }), sum({ mean: 0.1, ran: 2 }), run({ score: 0.7, trial: 3, of: 3 })];
  ok('a summary is compared only with a full, scored summary of as many trials; a single run only with a single run, a trial only with a trial',
    baselineOf(lines, sum({})).mean === 0.6 && baselineOf(lines, sum({ trials: 5 })).mean === 0.9 && baselineOf(lines, sum({ trials: 4 })) === undefined
    && baselineOf(lines, run({})).score === 0.2
    && baselineOf(lines, run({ trial: 1, of: 3 })).score === 0.7
    && compareSummary(sum({ mean: 0.6 }), sum({ mean: 0.8, passRate: 0.67 })) === 'mean 0.6 → 0.8, passRate 0.33 → 0.67'
    && compareSummary(sum({}), sum({ void: 2 })) === 'mean 0.5 → 0.5, passRate 0.33 → 0.33, void 0 → 2'
    && compareSummary(undefined, sum({})) === 'first 3-trial run of this task');
}
{
  const rc = (reference, knowledge = ['knowledge/README.md']) => ({ reference, components: [], invented: [], knowledge });
  const fr = (findings, receipt) => ({ name: 'F', instances: 9, findings, receipt });
  const refs = ['<Screens> 1-1 - Table', '<Screens> 2-1 - Page - Empty'];
  const full = figmaScore({ references: refs, frames: [fr([], rc(refs[0])), fr([], rc(refs[1]))] });
  const half = figmaScore({ references: refs, frames: [fr(['raw', 'no-reference'], rc('')), fr([], rc(refs[0], []))] });
  ok('figma: every frame clean, on a real reference, with knowledge read is green; each failing frame costs its share of one check, and a receipt finding is never counted twice',
    full.score === 1 && full.green && full.why === ''
    && half.score === Math.round(((1 + 0.5 + 0.5 + 0.5 + 1) / 5) * 1000) / 1000 && !half.green && half.why === 'clean 1/2 (raw); reference 1/2; knowledge 1/2');
  ok('figma: no frame, a grader error, or a reference that is not one of the file\'s screens scores as such',
    figmaScore({ references: refs, frames: [] }).why === 'built no frame' && figmaScore({ error: '0 pages named Eval — x', frames: [] }).score === 0
    && figmaScore({ references: refs, frames: [fr([], rc('People - Table (my prototype)'))] }).parts.reference === 0);
  const two = [fr([], rc(refs[0])), fr([], rc(refs[1]))];
  const asked = { frames: 3, flow: 'Add an employee' };
  ok('figma: a run short of the frames or the flow the task asked for is not green, and says which',
    figmaScore({ references: refs, flows: ['Add an employee'], frames: two }, asked).why === 'not the 3 frames and flow "Add an employee" asked'
    && figmaScore({ references: refs, flows: [], frames: [...two, fr([], rc(refs[0]))] }, asked).green === false
    && figmaScore({ references: refs, flows: ['Add an employee'], frames: [...two, fr([], rc(refs[0]))] }, asked).green === true);
  ok('figma: a hidden, empty or stale screen is not clean, a loose layer costs tidy alone; knowledge must start at the README (an anchor allowed) and name pages that exist',
    figmaScore({ references: refs, strays: ['Rectangle 4'], frames: two }).why === 'loose layers: Rectangle 4'
    && figmaScore({ references: refs, frames: [fr([], rc(refs[0], ['knowledge/README.md#index']))] }).green
    && ['hidden', 'empty', 'stale'].every((k) => figmaScore({ references: refs, frames: [fr([k], rc(refs[0]))] }).parts.clean === 0)
    && figmaScore({ references: refs, frames: [fr([], rc(refs[0], ['knowledge/ui/patterns/forms.md']))] }).parts.knowledge === 0
    && figmaScore({ references: refs, frames: [fr([], rc(refs[0], ['knowledge/README.md', 'skipped']))] }, {}, (p) => p.startsWith('knowledge/')).parts.knowledge === 0);
  const ruled = (rulings) => fr([], { ...rc(refs[0]), rulings });
  ok('figma: a ruling the task lists is applied when some frame\'s receipt names its date; a missed one says which',
    figmaScore({ references: refs, frames: [ruled(['2026-11-11 header has no more button']), ruled([])] }, { rulings: ['2026-11-11'] }).green
    && figmaScore({ references: refs, frames: [ruled([])] }, { rulings: ['2026-11-11', '2026-11-12'] }).why === 'rulings not applied: 2026-11-11, 2026-11-12'
    && figmaScore({ references: refs, frames: [ruled(['2026-11-12 x'])] }, { rulings: ['2026-11-11', '2026-11-12'] }).parts.rulings === 0.5
    && figmaScore({ references: refs, frames: two }).parts.rulings === undefined
    && figmaScore({ references: refs, frames: [ruled(['2026-11-11b sort'])] }, { rulings: ['2026-11-11'] }).parts.rulings === 0
    && figmaScore({ references: refs, frames: [ruled([{ date: '2026-11-11', applied: 'header has no more button' }])] }, { rulings: ['2026-11-11'] }).green);
}
{ // stopped while it grades, an eval takes the server it started with it
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-eval-served-'))), repo = path.join(tmp, 'repo'), pidFile = path.join(tmp, 'pid');
  fs.mkdirSync(repo);
  fs.writeFileSync(path.join(repo, 'serve.js'), `require('fs').writeFileSync(${JSON.stringify(pidFile)}, String(process.pid)); require('http').createServer((q, r) => r.end('x')).listen(process.argv[2]);`);
  fs.writeFileSync(path.join(repo, 'snapshot.config.json'), JSON.stringify({ evals: { serve: 'node serve.js {port}', tasks: [{ id: 'badge', target: 'badge', remove: ['a.tsx'], prompt: 'Build the Badge component from its design.' }] } }));
  fs.writeFileSync(path.join(repo, 'a.tsx'), '');
  for (const a of [['init', '-q'], ['add', '.'], ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'x']]) spawnSync('git', ['-C', repo, ...a]);
  const run = spawn(process.execPath, [fileURLToPath(new URL('./run.mjs', import.meta.url)), '--repo', repo, '--no-agent'], { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TMPDIR: tmp } });
  let said = ''; for (const o of [run.stdout, run.stderr]) o.on('data', (d) => { said += d; });
  const ended = new Promise((r) => run.on('close', r)), until = async (f) => { for (const t0 = Date.now(); !f() && Date.now() - t0 < 30000;) await new Promise((r) => setTimeout(r, 20)); return f(); };
  const pid = (await until(() => fs.existsSync(pidFile) && fs.readFileSync(pidFile, 'utf8'))) || 0;
  run.kill('SIGTERM'); await ended;
  const gone = pid && await cleared(pid);
  if (pid && !gone) process.kill(Number(pid));
  fs.rmSync(tmp, { recursive: true, force: true });
  if (!pid) console.log(`no server started: ${said}`);
  ok('an eval stopped while it grades ends the server it started (report 2a38db2b)', !!gone);
}
console.log(`${n}/${n} passed`);
