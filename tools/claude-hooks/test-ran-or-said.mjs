import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
// the hooks' shared-state sync (state.mjs) never runs from a test: it would reach this machine's repo
process.env.TOOLKIT_STATE_SYNC = 'off';
const HERE = path.dirname(fileURLToPath(import.meta.url)), TOOLKIT = path.resolve(HERE, '../..');
const DIR = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-ran-or-said-')));
process.env.TOOLKIT_STATE_DIR = DIR; // never the real plans
process.on('exit', () => fs.rmSync(DIR, { recursive: true, force: true }));

let n = 0;
/* A shell call and its result, as a transcript holds them; `refused`, what a hook answered in its place. */
const bash = (command, refused = '') => { const id = `t${++n}`; return [{ type: 'assistant', message: { role: 'assistant', content: [{ type: 'tool_use', id, name: 'Bash', input: { command } }] } },
  { type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, content: refused || 'Exit code 1\nred', is_error: true }] } }]; };
const write = (file, rows) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, rows.map((r) => JSON.stringify(r) + '\n').join('')); return file; };
const transcript = (commands, agents = [], more = []) => {
  const file = write(path.join(DIR, `s${++n}.jsonl`), [{ type: 'user', message: { role: 'user', content: 'Go on' } }, ...commands.flatMap((c) => bash(...[c].flat())), ...more]);
  agents.forEach((c, i) => write(path.join(file.replace(/\.jsonl$/, ''), 'subagents', `agent-${i}.jsonl`), c.flatMap((x) => bash(x))));
  return file;
};
const unran = async (message, commands, agents) => (await import('./ran-or-said.mjs')).neverRan(message, transcript(commands, agents)).map((u) => u.name);

test('a reply that tells a check as passed, with no run of it, is sent back by the Stop hook until it says it did not run', () => {
  const end = (last_assistant_message) => spawnSync('node', [path.join(HERE, 'hooks.mjs'), 'stop'], { encoding: 'utf8', input: JSON.stringify({ session_id: `test-${process.pid}-${++n}-ran`, cwd: TOOLKIT, transcript_path: transcript(['ls']), last_assistant_message, stop_hook_active: false }), env: { ...process.env, TMPDIR: DIR, TOOLKIT_CLOSING: 'off', TOOLKIT_EVAL_COPY: '', TOOLKIT_GATES: '', TOOLKIT_LOOSE: '', TOOLKIT_VALIDATE: 'off' } }).stdout;
  assert.match(end('It is mended, and test-planted-piece.mjs passes.'), /test-planted-piece\.mjs is told as passed and no command of this session or its agents ran it/);
  assert.doesNotMatch(end('It is mended; test-planted-piece.mjs did not run.'), /told as passed/);
});
/* A folder whose node, npm and the like only write down the files they are given, so that a form's truth is the shell's. */
function stands() {
  const d = path.join(DIR, 'shell'), bin = path.join(d, 'bin'), w = path.join(d, 'w'), ran = path.join(d, 'ran');
  for (const x of [bin, path.join(w, 'x')]) fs.mkdirSync(x, { recursive: true });
  const put = (f, text) => fs.writeFileSync(f, `#!/bin/bash\n${text}\n`, { mode: 0o755 });
  for (const p of ['node', 'tsx']) put(path.join(bin, p), `for a in "$@"; do case "$a" in --check|--help) exit 0;; esac; done\nfor a in "$@"; do if [ -d "$a" ]; then ls "$a"; else echo "$a"; fi; done >> ${ran}`);
  for (const p of ['npm', 'vitest', 'jest', 'pytest']) put(path.join(bin, p), `[ "$1" = --version ] || echo test-a.mjs >> ${ran}`); put(path.join(bin, 'python3'), `[ "$2" = pytest ] && echo test-a.mjs >> ${ran}`); put(path.join(bin, 'npx'), '"$@"'); put(path.join(bin, 'pnpm'), 'shift\n"$@"'); put(path.join(bin, 'timeout'), 'shift\n"$@"');
  for (const f of ['test-a.mjs', 'test-b.mjs', 'other.mjs']) put(path.join(w, 'x', f), `echo ${f} >> ${ran}`);
  return (command) => { fs.rmSync(ran, { force: true }); spawnSync('bash', ['-c', command], { cwd: w, env: { HOME: d, PATH: `${bin}:/usr/bin:/bin` } }); return fs.existsSync(ran) && /(^|\/)test-a(\.mjs)?$/m.test(fs.readFileSync(ran, 'utf8')); };
}
test('what counts as a run is what a shell starts: each form is run there, and the two agree', async () => {
  const started = stands();
  const T = 'x/test-a.mjs', forms = [
    `node ${T}`, `cd x && node test-a.mjs | tail -1`, `LOG=1 timeout 60 node --test ${T}`, `./${T}`, `"./${T}"`, `for i in 1 2; do node ${T}; done`, `for f in ${T} x/test-b.mjs; do node $f; done`, 'for t in a b; do node x/test-$t.mjs; done', 'for t in b c; do node x/test-$t.mjs; done',
    'for f in x/test-*.mjs; do node "$f" || true; done', 'node --test x/test-?.mjs', 'node --test x/test-{a,b}.mjs', 'node --test x/test-{b,c}.mjs', 'node x/{test-a,other}.mjs', `if node ${T}; then echo ok; fi`, `! node ${T}`, `env A=1 nohup node ${T}`, `bash -c "node ${T}"`, `sh -c 'cd x; node test-a.mjs'`, `ls ${T} | xargs node`, 'ls x/test-*.mjs | xargs -n1 node',
    `find x -name 'test-*.mjs' -exec node {} \\;`, `find x -name 'test-a.mjs' | xargs node`, 'for f in $(ls x/test-*.mjs); do node $f; done', 'ls x/test-*.mjs | while read f; do node $f; done', `echo "$(node ${T})"`, `echo "$(node ${T} 2>&1 | tail -1) done"`, `printf '%s' "$(node ${T})"`, `x=$(node ${T}); echo $x`, 'echo `node ' + T + '`', `T=${T}; node $T`, `F="x/test-b.mjs ${T}"; for f in $(echo $F); do node $f; done`, `npx tsx ${T}`, `node --test x`, `node --test x/`, 'npm test', 'npm t > out.txt', 'npm test -- --watch=false', 'node --test x 2>&1 | tail -5', 'node --test x/ > out.txt 2>&1; tail -5 out.txt', 'pnpm exec vitest run', 'pytest 2>&1', 'env A=1 npm test', 'time npm test', 'bash -c "npm test"', 'npm --prefix x test', 'npm run test:unit', 'python3 -m pytest -q 2>&1 | tail -3', 'if npm test; then echo ok; fi', 'time node --test x', 'x=$(npm test)', 'bash -c "cd x && npm test"', 'npm run -s test', 'node --import tsx --test x', 'npm run test', 'npx vitest run x/test-a', 'jest x', `(cd x && node test-a.mjs)`, `{ node ${T}; }`, `node ${T} > out.txt 2>&1; cat out.txt`, `time node ${T}`, `node x/other.mjs && node ${T}`, `node ${T} & wait`, `while :; do node ${T}; break; done`, `case a in a) node ${T};; esac`, `run() { node "$1"; }; run ${T}`, `bash <<'E'\nnode ${T}\nE`, `cat <<E\n$(node ${T})\nE`, `set -e\n# a note, don't mind\nnode ${T}`, `node \\\n  ${T}`, `[ -f ${T} ] && node ${T}`, `test -f ${T} && node ${T}`,
    // …and what only names it
    'vitest --version', 'echo "npm test"', 'grep -n pytest x/other.mjs', `cat ${T}`, `grep -n x ${T}`, `echo "x; node ${T}"`, `echo 'node ${T}'`, `cat > r.sh <<'E'\nnode ${T}\nE`, `cat ${T}; node x/other.mjs`, `node x/other.mjs # ${T}`, `git add ${T}`, `ls x/test-*.mjs`, `ls x/test-*.mjs; node x/other.mjs`, `wc -l ${T}`, `node --check ${T}`, `node ${T} --help`, `[ -f ${T} ] && echo yes`, `test -f ${T}`, `sort ${T}`, `sed -n 1p ${T}`, `head -3 x/test-{a,b}.mjs`, `for f in x/test-*.mjs; do wc -l $f; done`, `for f in x/test-*.mjs; do cat $f; done`, `node x/test-b.mjs`, `cp ${T} y.mjs`, `# node ${T}`, `chmod +x ${T}`, `ls x | grep test-a.mjs`, `find x -name 'test-a.mjs'`, `echo "$(cat ${T})"`, `x=$(cat ${T})`, `diff ${T} x/other.mjs`, `cat ${T} | head -1`];
  // (asked of the whole road, a session's transcript to the answer, as the Stop hook asks it)
  const wrong = []; for (const c of forms) if (started(c) === (await unran('test-a.mjs passes.', [c])).length > 0) wrong.push(c);
  assert.deepEqual(wrong, []);
});
test('a run counts from an agent of the session and from a hook after an edit; a call refused, or another name, is none', async () => {
  assert.deepEqual(await unran('test-a.mjs passes.', ['ls'], [['node tools/x/test-a.mjs']]), []);
  assert.deepEqual(await unran('test-a.mjs passes.', [['node test-a.mjs', 'PreToolUse:Bash hook error: no']]), ['test-a.mjs']);
  assert.deepEqual(await unran('bin/check is green.', ['cd /r && bin/check --quick 2>&1 | tail -3']), []);
  assert.deepEqual(await unran('bin/check is green.', ['bin/land x']), []);
  assert.deepEqual(await unran('bin/check is green.', ['cat bin/check', 'bin/checkout', 'npm test']), ['bin/check']);
  for (const c of ['node test-a.mjs.bak', 'node tools/x/my-test-a.mjs', "python3 - <<'E'\nopen('test-a.mjs', 'w')\nE", 'npx eslint x/*']) assert.deepEqual(await unran('test-a.mjs passes.', [c]), ['test-a.mjs'], c);
  const { neverRan } = await import('./ran-or-said.mjs'), hooked = (message, said) => neverRan(message, transcript(['ls'], [], [{ type: 'attachment', attachment: { type: 'hook_additional_context', hookEvent: 'PostToolUse', content: [said] } }])).map((u) => u.name);
  assert.deepEqual([hooked('test-a.mjs passes.', 'The check is still red:\ntest-a.mjs: no such name'), hooked('bin/check is green.', 'ran bin/check --quick: green')], [[], []]);
  for (const said of ['lint: check the types', 'see tools/toolkit-check/x.mjs', 'bin/checkout']) assert.deepEqual(hooked('bin/check is green.', said), ['bin/check'], said);
  assert.deepEqual(hooked('test-a.mjs passes.', 'my-test-a.mjs: green'), ['test-a.mjs']);
});
test('only a pass told of a named check is judged: one asked, awaited, denied or quoted as code is not', async () => {
  for (const m of ['Run test-a.mjs until it passes.', 'test-a.mjs did not pass.', 'It ships once bin/check is green.', 'The tests pass.', 'test-a.mjs is new. All is green.', '```\ntest-a.mjs passed\n```', 'CI ran bin/check and it passed.', 'checkbox.js is clean.']) assert.deepEqual(await unran(m, ['ls']), [], m);
  assert.deepEqual(await unran('a.test.ts passed with no warnings.', ['ls']), ['a.test.ts']);
  assert.deepEqual(await unran('test-never-a.mjs passes; test-pass.mjs is new.', ['ls']), ['test-never-a.mjs']); // (the words of a name tell nothing)
  assert.deepEqual(await unran('test-a.mjs and check-b.cjs both passed.', ['node test-a.mjs']), ['check-b.cjs']);
});
