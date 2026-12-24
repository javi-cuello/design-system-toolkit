#!/usr/bin/env node
// tools/shared/kb-restated.mjs: the candidate listing, and --check failing a [required] knowledge line that names no owner.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PATTERNS, candidates, ownerless } from './kb-restated.mjs';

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
const here = path.join(HERE, 'kb-restated.mjs');
const check = (root) => spawnSync('node', [here, '--check', '--root', root], { encoding: 'utf8' });

const samples = {
  wcag_sc: 'See 1.4.3 for it.', wcag_level: 'Level AA applies.', aria_req: 'A tab requires aria-selected.', axe: 'axe flags it.',
  normative: 'It MUST name itself.', standards: 'Follow code-standard rule 4.', spec_name: 'Per WAI-ARIA 1.2.', required_weight: '- [required] Do it.',
};
ok('each of the eight patterns matches its sample line and the right name', Object.keys(PATTERNS).join() === Object.keys(samples).join()
  && Object.entries(samples).every(([k, t]) => PATTERNS[k].test(t)));

const bare = fixture({ 'knowledge/ui/a.md': '# A\n\n- [strong] Fine.\n- [required] Names itself. <!-- id: a.1 -->\n- [required] Another bare one.\n' });
const r = check(bare);
ok('a [required] line with no owner fails, naming file:line', r.status === 1 && /knowledge\/ui\/a\.md:4\b/.test(r.stdout) && /knowledge\/ui\/a\.md:5\b/.test(r.stdout));

const owned = fixture({ 'knowledge/ui/a.md': [
  '- [required] Contrast is 4.5:1. <!-- id: a.1 spec: wcag:1.4.3 -->',
  '- [required] Name it, per code-standard rule 4. <!-- id: a.2 -->',
  '- [required] Keep one owner (toolkit-standard §D 21). <!-- id: a.3 -->',
  '- [required] Follow the [clause](https://www.w3.org/TR/wcag/). <!-- id: a.4 -->',
  '- [required] Follow https://example.com/law for it. <!-- id: a.5 -->',
  '- [required] 1.4.4 Resize Text holds for it. <!-- id: a.7 -->',
].join('\n') + '\n' });
const o = check(owned);
ok('each owner form passes: a spec pointer, a rule handle, a section handle, a link, a resolving WCAG number', o.status === 0 && ownerless(owned).length === 0);

const linked = fixture({ 'knowledge/ui/a.md': '- [required] Follow [the dialog page](dialog.md).\n- [required] Follow [the dialog page](dialog.md).\n- [required] Per [HTML](https://html.spec.whatwg.org/).\n' });
const count = (...a) => spawnSync('node', [here, '--count', ...a, '--root', linked], { encoding: 'utf8' }).stdout.trim();
ok('a [required] line that only links a toolkit page names no owner, and is counted', ownerless(linked).length === 2 && count() === '2 of 3');
ok('…each line an item of its own, two alike told apart', new Set(JSON.parse(count('--items')).map((i) => i.what)).size === 3);
ok('…and --check, which refuses a line pointing at nothing, says how many they are', check(linked).status === 0 && /2 rest on another toolkit page/.test(check(linked).stdout));

const fake = fixture({ 'knowledge/ui/a.md': '- [required] Version 1.9.9 holds.\n' });
ok('a number that does not resolve in wcag-sc.json is no owner', check(fake).status === 1 && ownerless(fake).length === 1);

const other = fixture({
  'knowledge/ui/a.md': '- [strong] A tab requires aria-selected.\n- It MUST hold, see 1.4.3.\n- [weak] Level AA.\n```\n- [required] fenced\n```\n# [required] heading\n',
  'knowledge/README.md': '- [required] Left out.\n',
});
ok('lines without [required] never fail, however they match a pattern; fences, headings and README are left out', check(other).status === 0 && candidates(other).length >= 2);
ok('without --check it lists the candidates and exits 0', spawnSync('node', [here, '--root', bare], { encoding: 'utf8' }).status === 0);
{ const r = spawnSync('node', [here, '--root', bare, '--help'], { encoding: 'utf8' });
  ok('an option it does not know is refused with its usage, never read as a bare run', r.status === 2 && /usage:/.test(r.stderr) && r.stdout === ''); }
// --since: only the candidates on lines changed since a revision (review.md point 7)
{
  const page = 'knowledge/ui/page.md';
  const before = '# Page\n\n- [strong] Uses WCAG AA contrast.\n- [strong] Cites code-standard rule 1.\n';
  const repo = fixture({ [page]: before });
  const git = (...a) => spawnSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8' });
  git('init', '-q'); git('add', '-A'); git('commit', '-qm', 'base');
  fs.writeFileSync(path.join(repo, page), before.replace('Cites code-standard rule 1.', 'Cites code-standard rule 2.') + '- [strong] New, per WCAG 1.4.3.\n');
  const listed = spawnSync('node', [here, '--root', repo, '--since', 'HEAD'], { encoding: 'utf8' }).stdout.trim().split('\n').map((l) => l.split(' ')[0]);
  ok('--since lists the changed and added candidate lines, never an unchanged one', listed.join() === `${page}:4,${page}:5` && candidates(repo).length === 3);
  ok('--since with no revision, or one git does not know, exits 2', spawnSync('node', [here, '--root', repo, '--since'], { encoding: 'utf8' }).status === 2 && spawnSync('node', [here, '--root', repo, '--since', 'no-such-rev'], { encoding: 'utf8' }).status === 2);
}
for (const d of made) fs.rmSync(d, { recursive: true, force: true });
console.log(`${n} passed`);
