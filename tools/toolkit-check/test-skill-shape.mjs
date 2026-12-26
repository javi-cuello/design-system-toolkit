// The skill clauses standards/tests/check.sh and scan-clause-d.py hold, over a planted skills folder: each is red on the
// clause broken and quiet on it kept (skill-standard §A clauses B, D and J).
//   node tools/toolkit-check/test-skill-shape.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-shape-'));
let passed = 0, failed = 0;
const ok = (name, cond, got) => { if (cond) { passed++; console.log('ok   ' + name); } else { failed++; console.log(`FAIL ${name}\n  got ${JSON.stringify(got)}`); } };

let n = 0;
/** A copy of the checkers over one planted skill: what each says, and how it ends. */
function over(slug, files) {
  const root = path.join(tmp, String(n++)), skill = path.join(root, 'skills', slug);
  fs.mkdirSync(path.join(root, 'standards'), { recursive: true });
  fs.cpSync(path.join(REPO, 'standards/tests'), path.join(root, 'standards/tests'), { recursive: true });
  fs.copyFileSync(path.join(REPO, 'standards/skill-standard.md'), path.join(root, 'standards/skill-standard.md'));
  for (const [f, text] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(skill, f)), { recursive: true }); fs.writeFileSync(path.join(skill, f), text); }
  const run = (cmd, script) => { const r = spawnSync(cmd, [path.join(root, 'standards/tests', script)], { cwd: root, encoding: 'utf8' }); return { code: r.status, out: r.stdout + r.stderr }; };
  const shape = run('bash', 'check.sh');
  return { errors: shape.out.split('\n').filter((l) => /^ERROR\s+\[[BJ]\]/.test(l)), data: run('python3', 'scan-clause-d.py') };
}
const skill = (slug, body, block = true) => ({ 'SKILL.md': `---\nname: ${slug}\ndescription: A planted skill.\n---\n\n# Planted\n\n**Version 1.0.0** — history in CHANGELOG.md.\n\n${block ? '## Project context first\n\nIt is authoritative.\n\n' : ''}${body}\n`, 'CHANGELOG.md': '# Changelog — x\n\n- 1.0.0 (2026-01-01): first.\n' });

try {
  const bare = over('reads-a-project', skill('reads-a-project', '## Steps\n\n1. Read the file.', false));
  ok('[B] a skill with no context block and no reason on the list is refused by name', bare.errors.length === 1 && /^ERROR\s+\[B\] reads-a-project /.test(bare.errors[0]), bare.errors);
  const kept = over('reads-a-project', skill('reads-a-project', '## Steps'));
  ok('[B] one that carries the block is not', kept.errors.length === 0, kept.errors);
  const listed = over('humanizer', skill('humanizer', '## Steps', false));
  ok('[B] one on the list, with its reason, is not', listed.errors.length === 0, listed.errors);
  const idle = over('humanizer', skill('humanizer', '## Steps'));
  ok('[B] a listed skill that carries the block is refused: its line on the list is stale', idle.errors.length === 1 && /humanizer/.test(idle.errors[0]), idle.errors);

  const off = over('reads-notes', skill('reads-notes', 'Read the notes with `figma_get_annotations`.'));
  ok('[J] a bridge tool outside the core set with no enable call is refused, with its toolset', off.errors.length === 1 && /\[J\] reads-notes .*figma_get_annotations.*docs/.test(off.errors[0]), off.errors);
  const wrong = over('reads-notes', skill('reads-notes', 'Run `figma_enable_toolsets({ toolsets: ["inspect"] })`, then `figma_get_annotations`.'));
  ok('[J] …and so is one whose call names another toolset', wrong.errors.length === 1, wrong.errors);
  const on = over('reads-notes', { ...skill('reads-notes', 'See the reference; core tools like `figma_execute` need nothing.'), 'references/read.md': '# Read\n\nRun `figma_enable_toolsets({ toolsets: ["inspect", "docs"] })`, then `figma_get_annotations`.\n' });
  ok('[J] one enabled in the skill\'s own files is not', on.errors.length === 0, on.errors);
  const called = over('reads-notes', skill('reads-notes', 'Send `figma_get_annotations` through `figma_call({ tool, arguments })`.'));
  ok('[J] nor is a read sent through figma_call', called.errors.length === 0, called.errors);
  const write = over('writes-notes', skill('writes-notes', 'Send `figma_set_annotations` through `figma_call({ tool, arguments })`.'));
  ok('[J] a write sent through figma_call is refused: it runs none', write.errors.length === 1 && /figma_set_annotations/.test(write.errors[0]), write.errors);

  const sets = over('makes-tokens', skill('makes-tokens', 'Make them with `figma_batch_create_variables`.'));
  ok('[J] a variables tool with its toolset never enabled is refused', sets.errors.length === 1 && /figma_batch_create_variables.*"variables"/.test(sets.errors[0]), sets.errors);
  const nowhere = over('makes-tokens', skill('makes-tokens', 'Run `figma_enable_toolsets({ toolsets: ["variables"] })`, then `figma_paint_everything`.'));
  ok('[J] a tool on neither of the clause\'s lists is refused, whatever is enabled', nowhere.errors.length === 1 && /figma_paint_everything, which is neither/.test(nowhere.errors[0]), nowhere.errors);
  const banned = over('reads-notes', skill('reads-notes', 'Never call `figma_get_comments`. Do not use `figma_diff_versions` or `figma_get_annotations` here. Any `figma_set_` tool writes.'));
  ok('[J] a tool the skill says never to call is not a use of it', banned.errors.length === 0, banned.errors);
  const once = over('reads-notes', skill('reads-notes', 'Never call `figma_get_comments` before the file is open.\n\nNever call `figma_diff_versions`; later, `figma_diff_versions` gives the rest.'));
  ok('[J] one it says when not to call, or calls elsewhere, is', once.errors.length === 2, once.errors);

  const real = over('one', skill('one', 'The set is `84:' + '668`, its key `Label text#84:' + '5`.'));
  ok('[D] a node id and a property key off the 0: prefix are refused, each with its place', real.data.code === 1 && /^2 candidate/.test(real.data.out) && /skills\/one\/SKILL\.md:\d+/.test(real.data.out), real.data);
  const clean = over('one', skill('one', 'The set is `0:668`, at 14:32, on http://127.0.0.1:9231/, `Label text#0:5`.'));
  ok('[D] an illustrative one, a clock and a local address are not', clean.data.code === 0 && /no ID-shaped candidates/.test(clean.data.out), clean.data);
  const anywhere = over('one', { ...skill('one', 'Fine.'), 'tests/test-one.mjs': "const id = '84:" + "668';\n", 'assets/run.zsh': '# 84:' + '669\n' });
  ok('[D] a file is read whatever its name ends in: a test\'s, a script\'s', anywhere.data.code === 1 && /test-one\.mjs:1/.test(anywhere.data.out) && /run\.zsh:1/.test(anywhere.data.out), anywhere.data);
  const lockfile = over('one', { ...skill('one', 'Fine.'), 'pnpm-lock.yaml': 'integrity: sha512-' + 'aB3'.repeat(7) + 'a/' + 'aB3'.repeat(7) + 'a==\n' });
  ok('[D] a lockfile\'s checksum is no key', lockfile.data.code === 0, lockfile.data);
  const bare22 = over('one', { ...skill('one', 'Fine.'), 'notes.yaml': 'file: ' + 'aB3'.repeat(7) + 'a\n' });
  ok('[D] …and a key of its own in the same kind of file is', bare22.data.code === 1, bare22.data);
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(`${failed ? 'FAIL' : 'pass'} — ${passed} passed, ${failed} failed`);
process.exitCode = failed ? 1 : 0;
