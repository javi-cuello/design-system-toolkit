#!/usr/bin/env node
// tools/shared/kb-restated.mjs: the lines that may restate a rule, the ledger of reviewed ones, and the
// warn-only line that keeps the check from blocking until the KB audit lands. Run by bin/check.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PATTERNS, candidates, check, hashOf, warnNote } from './kb-restated.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
let n = 0;
const ok = (name, cond) => { n++; assert.ok(cond, name); console.log('ok', name); };
const made = [];
function fixture(pages) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-restated-'));
  made.push(root);
  for (const [rel, text] of Object.entries(pages)) { fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true }); fs.writeFileSync(path.join(root, rel), text); }
  return root;
}

const samples = {
  wcag_sc: 'See 1.4.3 for it.', wcag_level: 'Level AA applies.', aria_req: 'A tab requires aria-selected.', axe: 'axe flags it.',
  normative: 'It MUST name itself.', standards: 'Follow code-standard rule 4.', spec_name: 'Per WAI-ARIA 1.2.', required_weight: '- [required] Do it.',
};
ok('each of the eight patterns matches its sample line and the right name', Object.keys(PATTERNS).join() === Object.keys(samples).join()
  && Object.entries(samples).every(([k, t]) => PATTERNS[k].test(t)));

const root = fixture({
  'knowledge/ui/a.md': '# A\n\n## Use\n\n- [required] A tab requires aria-selected. <!-- id: a.use.1 -->\n- [strong] Fine, plain guidance on spacing.\n```\nWCAG 1.4.3 in a fence\n```\n- [required] See WCAG 1.4.3. <!-- id: a.use.2 kind: cite -->\n- [required] Contrast is 4.5:1. <!-- id: a.use.3 spec: wcag:1.4.3 -->\n## WCAG 2.2 heading\n',
  'knowledge/README.md': '- [required] MUST be left out.\n',
  'knowledge/code/b.md': '- Group the related fields in one fieldset with a visible legend so people find them quickly.\n',
  'knowledge/ui/c.md': '- Group the related fields in one fieldset with a visible legend so people find them quickly and move on.\n',
});
const c = candidates(root);
ok('a line matching a pattern is a candidate; fences, headings, README, plain lines, `spec:` and `kind: cite` lines are not',
  c.filter((x) => x.kind === 'pattern').length === 1 && c.find((x) => x.kind === 'pattern').line === 5 && c.find((x) => x.kind === 'pattern').patterns.join() === 'aria_req,required_weight');
ok('near-duplicate items on two pages are dup candidates, one entry each', c.filter((x) => x.kind === 'dup').map((x) => x.file).sort().join() === 'knowledge/code/b.md,knowledge/ui/c.md');
ok('the hash ignores spacing', hashOf('a  b ') === hashOf(' a b'));

const r0 = check(root, { entries: [] });
const some = r0.unreviewed[0];
const r1 = check(root, { entries: [{ hash: some.hash, class: 'guidance', date: '2026-12-04' }, { hash: 'deadbeef0000', class: 'cited', date: '2026-12-04' }] });
ok('a candidate not in the ledger is unreviewed; a reviewed one is not; a ledger hash no line has is stale',
  r0.unreviewed.length === 3 && r1.unreviewed.length === 2 && r1.stale.join() === 'deadbeef0000');

ok('the module carries a dated WARN-ONLY line saying why', /^2026-12-04: blocking from the KB audit's land/.test(warnNote() || ''));
const run = (script) => spawnSync('node', [script, '--check', '--root', root], { encoding: 'utf8' });
const here = path.join(HERE, 'kb-restated.mjs');
const warned = run(here);
ok('with the line, --check lists the candidates and warns, exit 0', warned.status === 0 && /^warn: 3 to settle of 3 candidates/.test(warned.stdout) && /unreviewed /.test(warned.stdout));
const copy = path.join(fixture({}), 'kb-restated.mjs');
fs.writeFileSync(copy, fs.readFileSync(here, 'utf8').split('\n').filter((l) => !/^ \* WARN-ONLY /.test(l)).join('\n'));
const blocked = run(copy);
ok('with the line removed, the same --check exits 1 and names the unreviewed', blocked.status === 1 && !/^warn/.test(blocked.stdout) && /unreviewed /.test(blocked.stdout));
const green = path.join(path.dirname(copy), 'kb-restated-reviewed.json');
fs.writeFileSync(green, JSON.stringify({ entries: r0.unreviewed.map((x) => ({ hash: x.hash, class: 'guidance', date: '2026-12-04' })) }));
ok('with the line removed and every candidate in the ledger, --check exits 0; a stale entry makes it exit 1',
  run(copy).status === 0 && (fs.writeFileSync(green, JSON.stringify({ entries: [...r0.unreviewed.map((x) => ({ hash: x.hash, class: 'guidance', date: '2026-12-04' })), { hash: 'aaaaaaaaaaaa', class: 'cited', date: '2026-12-04' }] })), run(copy)).status === 1);
for (const d of made) fs.rmSync(d, { recursive: true, force: true });
console.log(`${n} passed`);
