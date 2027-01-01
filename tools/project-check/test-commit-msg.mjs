#!/usr/bin/env node
// node tools/project-check/test-commit-msg.mjs — the commit-msg hook holds a message to the push gate's trailers
// (report dfd8ec88), with the gate's own words, while the commit can still be fixed.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { messageProblems } from './commit-msg.mjs';

let n = 0;
const ok = (name, cond, why = '') => { n++; assert.ok(cond, `${name} ${why}`); console.log('ok', name); };
const msg = (trailers, body = 'A change\n\nWhat it does.') => `${body}\n\n${trailers}\n`;
const page = 'knowledge/ui/design/visual.md';

ok('a message with a Toolkit trailer naming a toolkit file passes', messageProblems(msg('Toolkit: tools/project-check/loop.mjs\nCo-Authored-By: X <x@x>'), ['src/a.js']).length === 0);
ok('…a "none" with its reason passes', messageProblems(msg('Toolkit: none — nothing here helps another project'), ['src/a.js']).length === 0);
const none = messageProblems(msg('Co-Authored-By: X <x@x>'), ['src/a.js']);
ok('no Toolkit trailer is refused, in the gate\'s words', none.length === 1 && /^no Toolkit: trailer/.test(none[0]), JSON.stringify(none));
const above = messageProblems('A change\n\nToolkit: tools/project-check/loop.mjs\n\nMore words here.\n', ['src/a.js']);
ok('a Toolkit line above the last paragraph is said as git not reading it', above.length === 1 && /does not read as a trailer/.test(above[0]), JSON.stringify(above));
const thin = messageProblems(msg('Toolkit: none'), ['src/a.js']);
ok('a "none" with no reason is refused', thin.some((x) => /three words/.test(x)), JSON.stringify(thin));
const ui = 'assets/components/button/_button.sass';
const noKb = messageProblems(msg('Toolkit: none — nothing here helps another project'), [ui]);
ok('a commit touching interface files with no Knowledge trailer is refused', noKb.some((x) => /no Knowledge: trailer/.test(x)), JSON.stringify(noKb));
const badKb = messageProblems(msg(`Toolkit: none — nothing here helps another project\nKnowledge: ui/design/visual.md`), [ui]);
ok('…one naming a page without knowledge/ is refused, as at push', badKb.some((x) => /^Knowledge: .*is not a page/.test(x)), JSON.stringify(badKb));
ok('…one naming a real page passes', messageProblems(msg(`Toolkit: none — nothing here helps another project\nKnowledge: ${page}`), [ui]).length === 0);
ok('a commit staging only exempt paths needs no trailer', messageProblems('content\n', ['content/posts/a.md'], { exempt: ['content/'] }).length === 0);
ok('a merge and a fixup are let through', messageProblems('Merge branch x\n', ['src/a.js'], { merging: true }).length === 0 && messageProblems('fixup! A change\n', ['src/a.js']).length === 0);
ok('git\'s own comment lines are not the message', messageProblems(`${msg('Toolkit: tools/project-check/loop.mjs')}# Please enter the commit message\n# Toolkit: nothing\n`, ['src/a.js']).length === 0);
{
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'commit-msg-'));
  try {
    execFileSync('git', ['init', '-q', repo]);
    fs.mkdirSync(path.join(repo, 'content')); fs.writeFileSync(path.join(repo, 'content/año.md'), 'x');
    fs.writeFileSync(path.join(repo, 'snapshot.config.json'), JSON.stringify({ check: { exempt: ['content/'] } }));
    fs.writeFileSync(path.join(repo, '.git/MSG'), 'A post\n');
    execFileSync('git', ['-C', repo, 'add', 'content']);
    const r = spawnSync('node', [path.join(path.dirname(fileURLToPath(import.meta.url)), 'commit-msg.mjs'), path.join(repo, '.git/MSG'), repo], { encoding: 'utf8' });
    ok('the hook run on an exempt file with a letter outside ASCII in its name asks no trailer', r.status === 0, r.stderr);
  } finally { fs.rmSync(repo, { recursive: true, force: true }); }
}
console.log(`${n}/${n} passed`);
