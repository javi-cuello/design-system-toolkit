#!/usr/bin/env node
/*
 * Parity's pages, as a reader sees them: the formatting rules in
 * src/lib/parity.js, and check-parity-pages.mjs, which holds every built
 * Parity › Visual page to the rules a person set for it on 2026-10-06, run on
 * fixture roots only (bin/check runs it on the real projects, as a warning).
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { colour, shown, props, componentTitle, brief } from './src/lib/parity.js';

let n = 0;
const ok = (name, cond) => { n++; assert.ok(cond, name); console.log('ok', name); };

{
  const c = { props: [{ prop: 'size', figma: 'Size', findings: [{ kind: 'missing', detail: 'code does not offer xs' }, { kind: 'renamed', detail: 'size in design, scale in code' }] }, { prop: 'tone', figma: 'Tone', findings: [{ kind: 'not-in-code', detail: '' }] }],
    groups: [{ verdict: 'differs', element: 'root/labelText', field: 'color', token: 'Color/Text/primary', count: 2, of: 4, where: { every: false, shared: { disabled: true } }, seen: [{ want: 'rgb(17, 17, 17)', got: 'rgb(34, 34, 34)' }] }, { verdict: 'looks-same', element: 'root', field: 'background', seen: [] }] };
  const b = brief('Button', c);
  ok('a brief asks the code for what it lacks and each value it draws otherwise, where it shows; never a rename to undo, nor what looks the same',
    b === 'Button: make the code match Figma\n- Size: code does not offer xs\n- Tone: add a prop that does this; the code has none\n- Label text color: Color/Text/primary (#111111) in Figma, #222222 in code; 2 of 4 combinations (disabled)'
    && brief('X', { ...c, props: [], suspect: ['doubt'] }) === null);
}

ok('a paint with no colour reads as nothing, never as an object', shown('border-color', {}) === 'nothing');

ok('one way to write a colour, whatever each side wrote: hex, and the opacity where there is one',
  colour('rgb(94, 0, 7)') === '#5e0007' && colour('rgba(22, 22, 22, 0.075)') === '#161616 7.5%' && colour('rgb(22 22 22 / 0.644)') === '#161616 64.4%'
  && colour('color(srgb 0.0553322 0.0553322 0.0553322 / 0.111529)') === '#0e0e0e 11.2%' && colour('#c40d22') === '#c40d22');
ok('a gradient paint reads as its kind and stops, never as an object',
  shown('border-color', { color: { type: 'GRADIENT_ANGULAR', transform: [[0, 1, 0], [-1, 0, 1]], stops: [{ position: 0, color: 'Color/Stroke/AI/fade' }, { position: 0.17, color: 'rgb(94, 0, 7)' }] } }) === 'angular gradient (Color/Stroke/AI/fade 0%, #5e0007 17%)');
ok('a length in px, a weight as a number, nothing drawn said so', shown('radius', 8) === '8px' && shown('font-weight', 500) === '500' && shown('radius', null) === 'nothing');
ok("a combination names only what it changes from the contract's defaults; a text prop never",
  props({ labelText: 'Label', feedback: 'danger', state: 'hover', disabled: false }, { feedback: 'neutral', state: 'rest', disabled: false }) === 'feedback danger, state hover'
  && props({ feedback: 'neutral' }, { feedback: 'neutral' }) === 'Default');
ok('a component\'s title drops its folder and status marker, never the words after a " / " in its own name',
  componentTitle('x', { figma: 'Stepper/Stepper - Step item / Vertical' }) === 'Stepper - Step item / Vertical' && componentTitle('x', { figma: 'Accordion/🚧 Accordion' }) === 'Accordion');

// The built pages, check-parity-pages.mjs, run here on fixture roots: a project's live built site and report are its
// own state, and one built before its newest report never fails this suite; bin/check runs it on the real projects as a
// warning. The suite itself reads no project: its root is a stand-in holding one broken project, so a read of the
// projects slipped back in here goes red at once.
const script = path.join(path.dirname(fileURLToPath(import.meta.url)), 'check-parity-pages.mjs');
const roots = fs.mkdtempSync(path.join(os.tmpdir(), 'parity-pages-')); // projects-path: the run's own roots
process.on('exit', () => fs.rmSync(roots, { recursive: true, force: true }));
const standIn = (name, { report, table = true, verdict = 'Code differs' } = {}) => {
  const home = path.join(roots, name, 'sample', 'figma-design-system');
  fs.mkdirSync(path.join(home, 'site', 'parity', 'visual'), { recursive: true });
  fs.writeFileSync(path.join(home, 'design-system-context.md'), '# Sample\n\n```json snapshot-routing\n' + JSON.stringify({ files: { library: { key: 'KEY1', id: 'doc1', roles: ['components'] } } }) + '\n```\n');
  const css = '<style>' + ['what', 'where', 'design', 'code', 'verdict'].map((k) => `.diffs__${k}{inline-size:18%}`).join('') + '.diffs__details{inline-size:10%}</style>';
  const rows = '<tr><th>Label color</th><td>root</td><td>#111111</td><td>#222222<br><span>Color/Text/primary</span></td><td>' + verdict + '</td></tr>'
    + '<tr><th>Radius</th><td>root</td><td>-</td><td>-</td><td>Not compared</td><td>×2</td></tr>';
  fs.writeFileSync(path.join(home, 'site', 'parity', 'visual', 'index.html'), css + (table ? `<table class="table diffs">${rows}</table>` : '<p>No audit yet</p>'));
  if (report !== undefined) { fs.mkdirSync(path.join(home, 'parity')); fs.writeFileSync(path.join(home, 'parity', 'report.json'), report); }
  return path.join(roots, name);
};
const gaps = (k) => JSON.stringify({ components: { button: { notCompared: Array.from({ length: k }, (_, i) => `v${i}`) } } });
process.env.TOOLKIT_PROJECTS_ROOT = standIn('broken', { report: gaps(3) });
const run = (root) => spawnSync(process.execPath, [script], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: root } });
const none = run(fs.mkdtempSync(path.join(roots, 'none-')));
ok('no project: a skip, said, and no page passed as checked', none.status === 0 && /^skip: no project has a built Parity page/m.test(none.stdout));
const bare = run(standIn('bare', { table: false }));
ok('a Visual page with no table yet is said, not checked', bare.status === 0 && /-- sample: its Visual page has no table yet/.test(bare.stdout) && /^skip:/m.test(bare.stdout));
const good = run(standIn('good', { report: gaps(2) }));
ok('a page that says every gap its report holds passes, and says what it read', good.status === 0 && /sample: 2 rows, 1 differing, 2 not compared, 1 pages/.test(good.stdout) && /1 built Parity pages checked, 0 problems/.test(good.stdout));
const newer = run(process.env.TOOLKIT_PROJECTS_ROOT);
ok("a report newer than the built site is the project's problem the check names, never this suite's red", newer.status === 1 && /^sample: 2 values not compared on the page, 3 in the report/m.test(newer.stdout));
const unread = run(standIn('unread', { report: '{"components": ' }));
ok('a report that does not parse is named, never a crash', unread.status === 1 && /^sample: its parity report does not parse/m.test(unread.stdout) && !/at .*check-parity-pages/.test(unread.stderr));
const retired = run(standIn('worded', { report: gaps(2), verdict: 'Missing in code' }));
ok('no Parity page uses a retired verdict word: one that does is named by the check', retired.status === 1 && /^sample: a Parity page uses a retired verdict word: site\/parity\/visual\/index.html/m.test(retired.stdout));
console.log(`${n}/${n} passed`);
