#!/usr/bin/env node
// tools/claude-hooks/owners.mjs over fixture transcripts: which session owns a path, a commit, a worktree. The push
// refusal and the plan gate name the session to message from it, and nothing tested it (review of 2026-12-10).
// Run: node tools/claude-hooks/test-owners.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { transcripts, ownersOf, unreadLine, lastWrites, commitOwner, signsWith, worktreeOwner } from './owners.mjs';
import { commitPaths, written } from './stop-items.mjs';
import { shellParts } from './loose-ends.mjs';
import { target } from './refusals.mjs';
import { windDownCommand } from './deadline.mjs';
import { inlineScript } from './gates.mjs';

// what a commit took, as the house writes it (git commit -- <paths>), from a cd, with -C, or none named
assert.deepEqual(commitPaths('git commit -q -m "x -- y" -- a.md tools/b.mjs', '/r'), ['/r/a.md', '/r/tools/b.mjs'], 'the paths after --');
// report d5191156: a line that sets a variable of the closing word's name ended the here-doc, and the rest was read as shell
{ const doc = (head, inside) => `${head} <<'E'\nx\nE = 1\nE.append(1)\n${inside}\nE\nls`, name = 'a here-doc ends at its closing word, not at a variable of that name, for each hook that reads one';
  assert.deepEqual(written({ name: 'Bash', input: { command: doc('cat > a.py', 'x > b.mjs') } }, '/w'), ['/w/a.py'], name);
  assert.deepEqual(commitPaths(doc('cat', 'git commit -m x -- b.mjs'), '/w'), [], name);
  assert.deepEqual(shellParts(doc('cat', 'git branch y'), '/w').map((p) => p.text), ['cat', 'ls'], name);
  assert.equal(target({ name: 'Bash', input: { command: doc('cat', 'a word') } }), target({ name: 'Bash', input: { command: doc('cat', 'another') } }), name);
  assert.equal(inlineScript(doc('cat', 'python3 - <<X')), false, name);
  // an empty one hides nothing after it, and each ends as the shell has it
  assert.deepEqual(written({ name: 'Bash', input: { command: "cat > a.py <<'E'\nE\ncat x > b.mjs\ncat > c.py <<-'E'\n\tx > d\n\tE\nls > e" } }, '/w'), ['/w/a.py', '/w/b.mjs', '/w/c.py', '/w/e'], name);
  assert.deepEqual(written({ name: 'Bash', input: { command: "cat > a.sh <<'E'\ncat <<-E\n\tx\n\tE\nx > b\nE\nls > e" } }, '/w'), ['/w/a.sh', '/w/e'], name);
  assert.equal(windDownCommand("git add a <<'E'\nx\nE = 1\nrm b\nE"), false, name);
  assert.equal(windDownCommand("git commit -F - <<'E'\nx\nE.g. this\nE"), true, name);
  assert.equal(windDownCommand("git commit -F - <<'E' && rm b\nx\nE"), false, name);
  // what stands after the opener on its line is the command's own
  assert.deepEqual(written({ name: 'Bash', input: { command: "cat <<'E' > a.py\nx\nE" } }, '/w'), ['/w/a.py'], name);
  console.log(`ok ${name}`); }
assert.deepEqual(commitPaths('cd /r/sub && git commit -- a.md', '/x'), ['/r/sub/a.md'], 'against a leading cd');
assert.deepEqual(commitPaths('git -C /r commit -m x -- a.md; ls', '/x'), ['/r/a.md'], 'against -C, the next command not read');
assert.deepEqual(commitPaths('git commit -am x', '/r'), [], 'a commit naming no path says nothing');

const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'owners-')));
try {
  const root = path.join(tmp, 'projects'), proj = path.join(root, '-repo');
  fs.mkdirSync(proj, { recursive: true });
  const A = 'aaaaaaaa-1111-4111-8111-111111111111', B = 'bbbbbbbb-2222-4222-8222-222222222222', OLD = 'cccccccc-3333-4333-8333-333333333333';
  const file = path.join(tmp, 'repo', 'notes.md'), kept = path.join(tmp, 'repo', 'kept.md');
  const use = (id, name, input, at) => JSON.stringify({ timestamp: at, cwd: path.join(tmp, 'repo'), message: { content: [{ type: 'tool_use', id, name, input }] } });
  const said = (text) => JSON.stringify({ message: { content: [{ type: 'tool_result', tool_use_id: 'x', content: text }] } });
  // A edits notes.md and commits it, then edits kept.md and leaves it; B edits notes.md after A's commit
  fs.writeFileSync(path.join(proj, `${A}.jsonl`), [
    use('a1', 'Edit', { file_path: file }, '2026-12-10T10:00:00Z'),
    use('a2', 'Bash', { command: `git commit -- ${file}` }, '2026-12-10T10:01:00Z'),
    said('[review/x 1a2b3c4d] a fix'),
    use('a3', 'Write', { file_path: kept }, '2026-12-10T10:02:00Z'),
  ].join('\n') + '\n');
  fs.writeFileSync(path.join(proj, `${B}.jsonl`), use('b1', 'Edit', { file_path: file }, '2026-12-10T11:00:00Z') + '\n');
  // an old transcript is out of the window, whatever it wrote
  const old = path.join(proj, `${OLD}.jsonl`);
  fs.writeFileSync(old, use('c1', 'Edit', { file_path: kept }, '2026-11-01T10:00:00Z') + '\n');
  const week = (Date.now() - 7 * 864e5) / 1000; fs.utimesSync(old, week, week);

  const ids = transcripts(root).map((t) => t.id).sort();
  assert.deepEqual(ids, [A, B].sort(), 'the transcripts of the last three days, an old one left out');
  assert.deepEqual(transcripts(path.join(tmp, 'none')), [], 'no transcripts folder reads as none, never a crash');

  const owners = await ownersOf([file, kept], { root });
  assert.equal(owners[file]?.length, 1, `notes.md is B's alone: A committed it (${JSON.stringify(owners)})`);
  assert.match(owners[file][0], /bbbbbbbb/, 'named by its session');
  assert.match((owners[kept] || [])[0] || '', /aaaaaaaa/, 'kept.md is A\'s, written and not committed');
  assert.deepEqual(await ownersOf([kept], { root, except: A }), {}, 'the asking session is never its own blocker');
  // (report 4d206ad0) grep's exit over one log it cannot read lost every other log's answer
  const shut = path.join(proj, 'dddddddd-4444-4444-8444-444444444444.jsonl'); fs.writeFileSync(shut, '{}', { mode: 0 });
  assert.match((await ownersOf([kept], { root }))[kept]?.[0] || '', /aaaaaaaa/, 'a log beside that cannot be read hides no owner');
  fs.writeFileSync(path.join(root, '.DS_Store'), ''); transcripts(root);
  assert.match(unreadLine(), /not judged: 1 .*dddddddd/, 'and it is named, so a missing owner is not read as none');
  fs.rmSync(shut);

  const last = await lastWrites([file], { root });
  assert.equal(last[file], Date.parse('2026-12-10T11:00:00Z'), 'the last write of any session is B\'s');
  assert.equal((await lastWrites([file], { root, except: B }))[file], Date.parse('2026-12-10T10:00:00Z'), 'leaving B out, A\'s');

  assert.match(commitOwner('1a2b3c4d', { root }), /aaaaaaaa/, 'a commit is the session whose transcript shows git printing it');
  const own = transcripts(root).find((t) => /aaaaaaaa/.test(t.id)).id;
  assert.equal(commitOwner('1a2b3c4d', { root, except: own }), null, 'one\'s own is told apart from nobody\'s');
  assert.equal(commitOwner('1a2b3c4d', { root, since: Date.now() + 6e4 }), '', 'a log not written since the commit is not opened');
  const long = path.join(proj, 'long.jsonl'), cut = (1 << 26) - 5; fs.writeFileSync(long, Buffer.concat([Buffer.alloc(cut, 'x'), Buffer.from('[main 5e6f7a8b] over the edge')]));
  assert.equal(transcripts(root).some((t) => t.id === 'long') && commitOwner('5e6f7a8b', { root }) !== '', true, 'a commit across two pieces of a long log is found'); fs.rmSync(long);
  assert.equal(signsWith('nobody', root), null, 'a session with no transcript has no ids to tell');
  const signer = path.join(proj, 'signer.jsonl'); fs.writeFileSync(signer, '{"bridgeSessionId":"cse_one"}\n{"bridgeSessionId":"cse_two"}\n');
  assert.deepEqual([...signsWith('signer', root)], ['one', 'two'], 'every id a session signed with is told'); fs.rmSync(signer);
  assert.equal(commitOwner('deadbeef', { root }), '', 'a commit no transcript shows is unknown, never guessed');

  fs.mkdirSync(path.join(proj, A, 'subagents'), { recursive: true });
  fs.writeFileSync(path.join(proj, A, 'subagents', 'agent-a5f00d.jsonl'), '');
  assert.match(worktreeOwner(path.join(tmp, '.claude', 'worktrees', 'agent-a5f00d'), root), /aaaaaaaa/, 'a worktree is the session whose subagent it is');
  assert.equal(worktreeOwner(path.join(tmp, 'worktrees', 'piece'), root), '', 'a worktree no agent made has no owner');
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log('ok owners: paths, last writes, commits and worktrees named by the session that made them');
