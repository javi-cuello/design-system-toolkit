#!/usr/bin/env node
// tools/toolkit-check/rules-unproved.mjs: a commit that gives a rule a check names the report whose red run is on record.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ok, passed } from '../shared/fixtures/checks.mjs';
import { scratchRepo } from '../shared/scratch-repo.mjs';

const MESSAGES = fileURLToPath(new URL('./messages-check.sh', import.meta.url)), SCAN = fileURLToPath(new URL('./rules-unproved.mjs', import.meta.url));
const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'rules-unproved-')));
try {
  const { git, put } = scratchRepo(dir); git('init', '-q');
  const CHECKED = '*Checked:* `tools/a.mjs` "a fault".', READ = '*Reviewed:* `tools/a.mjs` "a line".';
  const rule = (k, by, says = `Rule ${k} of these`) => `${k}. **${says}.** Text.\n\n    *Why:* a reason. ${by}\n\n`, one = rule(1, CHECKED), two = rule(2, CHECKED), three = rule(3, CHECKED);
  const commit = (msg, text, more = {}) => { put('standards/code-standard.md', `# Code standard\n\n${text}`); for (const [f, body] of Object.entries(more)) put(f, body); git('add', '-A'); git('commit', '-q', '--allow-empty', '-m', msg); };
  const scan = (range = 'HEAD~1..HEAD') => { const r = spawnSync('node', [SCAN, range], { cwd: dir, encoding: 'utf8' }); return r.status ? `exit ${r.status} ${r.stderr}` : r.stdout.trim(); };
  const clean = (name) => ok(name, scan() === '', scan());
  commit('start', one);
  commit('a rule', one + two);
  const all = spawnSync('sh', [MESSAGES, 'HEAD~1..HEAD'], { cwd: dir, encoding: 'utf8' });
  ok('a rule added with a check and no report is named, and refused, at the one entry every gate calls (report 5dc72384)', all.status === 1 && /gives code-standard 2 a check with no Report:/.test(all.stdout), all.stdout + all.stderr);
  ok('…by its commit and its handle', /^\w+ a rule — gives code-standard 2 a check with no Report: trailer$/.test(scan()), scan());
  commit('the rule out', one); git('revert', '--no-edit', 'HEAD');
  clean('…a revert that brings it back is not');
  commit('moved', one, { 'standards/design-standard.md': `# Design standard\n\n${rule(7, CHECKED, 'Rule 2 of these')}` });
  clean('…nor a rule moved to another standard, under another number');
  commit('three', rule(1, CHECKED, 'Alpha') + rule(2, READ, 'Beta') + rule(3, CHECKED, 'Gamma'));
  commit('renumbered', rule(1, READ, 'Beta') + rule(2, CHECKED, 'Gamma'));
  clean('…nor one renumbered to where a rule a review reads stood');
  commit('put in before', rule(1, READ, 'Beta') + rule(2, CHECKED, 'Delta') + rule(3, CHECKED, 'Gamma'));
  ok('…but a new rule put in at the number of one that moved on is, alone', /gives code-standard 2 a check with no Report: trailer$/.test(scan()), scan());
  commit('a word in passing', one + rule(8, READ, 'Naming') + 'Touch targets are named here.\n');
  commit('named before', one + rule(9, CHECKED, 'Touch targets') + rule(10, CHECKED, 'Naming'));
  ok('…but a rule whose first words only stood in prose, or in a rule a review read, is', /gives code-standard 9, code-standard 10 a check with no Report: trailer$/.test(scan()), scan());
  commit('another\n\nReport: 1234abcd', one + three, { 'tools/test-a.mjs': '1' });
  clean('…nor one that names its report and brings a test');
  commit('read', one + rule(3, `${CHECKED} More.`) + rule(4, READ));
  clean('…nor a rule a review reads, nor one whose words alone changed');
  commit('now checked', one + three + rule(4, CHECKED));
  ok('a rule a review read, given a check, is', /gives code-standard 4 a check with no Report: trailer$/.test(scan()), scan());
  commit('an id of no report\n\nReport: 1234abcd-foo', one + three + rule(4, CHECKED) + rule(5, CHECKED), { 'tools/test-a.mjs': '2' });
  ok('…and one naming what is no report id', /gives code-standard 5 a check with no Report: trailer$/.test(scan()), scan());
  const id = '5678abcd';
  commit(`words alone\n\nReport: ${id}`, one + three + rule(6, CHECKED));
  ok('a commit of words alone, which red-first.mjs excuses, needs that report\'s red run on record', /gives code-standard 6 a check with no test, and no red run of report 5678abcd on record$/.test(scan()), scan());
  const named = (x) => `tools/toolkit-check/red-cases/${x}@1.json`, at = named(id), other = '1234abcd', ran = { at: 1, test: 'test-a.mjs', case: 'a', red: '2026-12-31' };
  commit('another\'s record under its name', one + three + rule(6, CHECKED), { [at]: JSON.stringify({ ...ran, report: other }), [named(other)]: JSON.stringify({ ...ran, report: other }) });
  ok('…which another report\'s record is not, under that name or its own', /no red run of report 5678abcd on record$/.test(scan('HEAD~2..HEAD')), scan('HEAD~2..HEAD'));
  commit('a record of no run', one + three + rule(6, CHECKED), { [at]: JSON.stringify({ report: id, at: 1 }) });
  ok('…nor one that names no test, case or day', /no red run of report 5678abcd on record$/.test(scan('HEAD~3..HEAD')), scan('HEAD~3..HEAD'));
  commit('no record', one + three + rule(6, CHECKED), { [at]: '{' });
  ok('…and one that is no JSON is named', /^exit 2 .*the red record \S*5678abcd@1\.json is no JSON/.test(scan('HEAD~4..HEAD')), scan('HEAD~4..HEAD'));
  commit('its record', one + three + rule(6, CHECKED), { [at]: JSON.stringify({ ...ran, report: id }) });
  ok('…and passes once it is, by the range\'s last commit', scan('HEAD~5..HEAD') === '', scan('HEAD~5..HEAD'));
  ok('commits it cannot read end it at 2', /^exit 2 the commits could not be read: /.test(scan('no-such..HEAD')), scan('no-such..HEAD'));
} finally { fs.rmSync(dir, { recursive: true, force: true }); }
passed();
