// tools/project-check/split-decisions.mjs over throwaway project homes (TOOLKIT_PROJECTS_ROOT). Run by bin/check.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SCRIPT = path.join(HERE, 'split-decisions.mjs');
const contract = createRequire(import.meta.url)('../snapshot/projects.cjs');
let pass = 0, fail = 0;
const ok = (name, c, detail = '') => { if (c) { pass++; console.log('ok', name); } else { fail++; console.log('FAIL', name + (detail ? '\n  ' + detail : '')); } };

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'split-decisions-'));
const env = { ...process.env, TOOLKIT_PROJECTS_ROOT: root, TOOLKIT_WRITE_PROJECT: '1' };
const run = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { env, encoding: 'utf8' });
const home = (label) => path.join(root, label, 'figma-design-system');
const put = (label, md, dec) => {
  fs.mkdirSync(home(label), { recursive: true });
  fs.writeFileSync(path.join(home(label), 'design-system-context.md'), md);
  if (dec !== undefined) fs.writeFileSync(path.join(home(label), 'decisions.md'), dec);
};
const read = (label, f) => fs.readFileSync(path.join(home(label), f), 'utf8');

// The old shape: settings in §1–§5, a fenced block holding a line that looks like a heading, then §6–§8. The log's
// last row sits under a `---` divider, and an Overrides line is in §5.
const OLD = ['# Design System Context — Acme', '', '## 1 · Overview', '', 'Acme in one page. See §6 for why.', '',
  '## 5 · Skill configuration', '', '```md', '## 6 · not a heading inside a fence', '```', '', '- **Overrides:** figma-standard rule 1 — Role first.', '', '---', '',
  '## 6 · Rulings log (append-only; newest last)', '', '| Date | Scope | Ruling | Why |', '|---|---|---|---|',
  '| 2026-10-01 | Web | **Keep the fill** | because | ', '| 2026-10-02 | Web | ~~Old rule~~ | retired | ', '| 2026-10-03 | Core | Last row | why |', '---', '',
  '## 7 · Open items', '', '- Button sizes: 3 or 4?', '', '## 8 · Working notes', '', '- the bridge drops on sleep', ''].join('\n');
put('acme', OLD);
const doc = path.join(home('acme'), 'design-system-context.md');
const rulingsBefore = contract.rulings(doc).map((r) => r.key);

let r = run('--dry-run');
ok('a dry run lists what would move and writes nothing', r.status === 0 && /acme\t6 · Rulings log, 7 · Open items, 8 · Working notes\t/.test(r.stdout) && /would split/.test(r.stdout)
  && read('acme', 'design-system-context.md') === OLD && !fs.existsSync(path.join(home('acme'), 'decisions.md')), r.stdout + r.stderr);
ok('…with the lines moved and the document\'s length before and after', /\t13\t32 → 17\t/.test(r.stdout), r.stdout);

r = run('acme');
const ctx = read('acme', 'design-system-context.md'), dec = read('acme', 'decisions.md');
ok('the split writes decisions.md and the document keeps §1–§5', r.status === 0 && !/^## 6 · Rulings|^## 7 |^## 8 /m.test(ctx) && /^## 5 · Skill configuration/m.test(ctx), r.stdout + r.stderr);
ok('a heading inside a fenced block is never a section', ctx.includes('## 6 · not a heading inside a fence'));
ok('decisions.md is titled for the project, its sections unnumbered and in order', /^# Decisions — Acme\n/.test(dec)
  && dec.indexOf('## Rulings log (append-only; newest last)') < dec.indexOf('## Open items') && dec.indexOf('## Open items') < dec.indexOf('## Working notes') && !/^## \d/m.test(dec));
ok('every moved line is in decisions.md word for word', ['| 2026-10-01 | Web | **Keep the fill** | because | ', '- Button sizes: 3 or 4?', '- the bridge drops on sleep'].every((l) => dec.includes(l)));
ok('the rulings read back the same, the row under the divider included', JSON.stringify(contract.rulings(doc).map((x) => x.key)) === JSON.stringify(rulingsBefore) && rulingsBefore.length === 2, JSON.stringify(rulingsBefore));
ok('the Overrides line stays in the document, and the document ends pointing at decisions.md', ctx.includes('- **Overrides:** figma-standard rule 1') && /`decisions\.md` beside this file[^\n]*\n$/.test(ctx));
ok('the project\'s own "§6" in its prose is counted, not rewritten', ctx.includes('See §6 for why.') && /acme\t[^\n]*\t1\tsplit/.test(r.stdout), r.stdout);
ok('a ruling is now written to decisions.md', contract.rulingsDocOf(doc) === path.join(home('acme'), 'decisions.md'));

r = run('acme');
ok('a second run finds it split and changes nothing', r.status === 0 && /\tsplit$/m.test(r.stdout) && read('acme', 'decisions.md') === dec && read('acme', 'design-system-context.md') === ctx, r.stdout);

// decisions.md there and a §6 still in the document: never merged by the script
put('both', OLD, '# Decisions — Both\n\n## Rulings log\n');
r = run('both');
ok('decisions.md beside a document that still holds a log is refused, both untouched', r.status === 1 && /refused: decisions\.md exists/.test(r.stdout) && read('both', 'design-system-context.md') === OLD, r.stdout);

// a document with nothing to move
put('bare', '# Design System Context — Bare\n\n## 1 · Overview\n');
r = run('--dry-run', 'bare');
ok('a document with no log, open items or notes has nothing to move', r.status === 0 && /bare\t—\t0\t[^\n]*nothing to move/.test(r.stdout), r.stdout);

// uncommitted changes in the document: said in the dry run, refused in the write
put('dirty', OLD);
const g = (...a) => execFileSync('git', ['-C', path.join(root, 'dirty'), ...a], { encoding: 'utf8' });
g('init', '-q'); g('add', '.'); g('-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qm', 'x');
fs.appendFileSync(path.join(home('dirty'), 'design-system-context.md'), '\n- one more note\n');
r = run('--dry-run', 'dirty');
ok('a dry run says a project has uncommitted changes', /would split; uncommitted changes/.test(r.stdout), r.stdout);
r = run('dirty');
ok('…and the write refuses it, nothing written', r.status === 1 && /refused: uncommitted/.test(r.stdout) && !fs.existsSync(path.join(home('dirty'), 'decisions.md')), r.stdout);

// headings and fences: a name later in a heading is not the section; a ``` line inside a ```` block does not close it
{
  const { split } = await import(SCRIPT);
  const md = ['# Design System Context — Edge', '', '## 3 · Conventions (see the rulings log)', '', '````md', '```', '## 6 · a heading inside the outer fence', '```', '````', '',
    '## Open items', '', '- one', ''].join('\n');
  const e = split(md, 'Edge');
  ok('a heading that names the log after its own name stays in the document', /^## 3 · Conventions \(see the rulings log\)/m.test(e.context) && e.moved.join() === '## Open items', JSON.stringify(e.moved));
  ok('a ``` line inside a ```` block does not close it: the heading in it is text', e.context.includes('## 6 · a heading inside the outer fence') && !e.decisions.includes('inside the outer fence'));
  const crlf = split(OLD.replace(/\n/g, '\r\n'), 'Acme');
  ok('a CRLF document is written back in CRLF, both files, no bare LF', [crlf.context, crlf.decisions].every((t) => /\r\n/.test(t) && !/[^\r]\n/.test(t)));
}

r = run('--dry-run', 'nobody');
ok('an unknown label is refused by name', r.status === 2 && /no project nobody/.test(r.stderr), r.stderr);

fs.rmSync(root, { recursive: true, force: true });
console.log(`${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
