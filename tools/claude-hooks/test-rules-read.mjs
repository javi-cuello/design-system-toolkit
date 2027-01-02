#!/usr/bin/env node
// tools/claude-hooks/rules-read.mjs: a toolkit commit's Rules: trailer names rules that resolve, each one whose section
// the session opened, judged on the message git would write, in the checkout the commit runs in.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';
import { rulesUnread } from './rules-read.mjs';
import * as gates from './gates.mjs';
import { predates } from '../shared/gate-base.mjs';
import { gitIn } from '../shared/quiet-git.cjs';
const { isPush, joined, shellCommands } = gates; // (a name an older gates.mjs lacks fails its own case, never the whole suite: red-first.mjs runs this on the old code)

const TK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rules-read-'));
let n = 0, id = 0;
const ok = (name, cond, saw = '') => { n++; assert.ok(cond, saw ? `${name}: ${saw}` : name); console.log('ok', name); };
const TS = path.join(TK, 'standards/toolkit-standard.md');
const d0 = fs.readFileSync(TS, 'utf8').split('\n').findIndex((l) => l.startsWith('### 0 · ')) + 1;
const call = (name, input) => JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', id: `c${++id}`, name, input }] } });
const transcript = (...rows) => { const f = path.join(dir, `t${++id}.jsonl`); fs.writeFileSync(f, rows.join('\n') + '\n'); return f; };
const ruled = (r) => `git commit -m "x\n\nRules: ${r}"`;
const readD0 = () => transcript(call('Read', { file_path: TS, offset: d0, limit: 5 }));

ok('a Rules: trailer\'s rule counts once its section was opened: a Read reaching into it, a sed -n over it, a cat; a Read elsewhere in the file, or of another standard, does not',
  rulesUnread(ruled('toolkit-standard §D 0'), transcript(call('Bash', { command: `sed -n '${d0 + 3},${d0 + 9}p' standards/toolkit-standard.md` })), TK, TK).length === 0
  && rulesUnread(ruled('toolkit-standard §D 0'), transcript(call('Bash', { command: 'cat standards/toolkit-standard.md' })), TK, TK).length === 0
  && rulesUnread(ruled('toolkit-standard §D 0'), transcript(call('Read', { file_path: TS, offset: d0 - 2, limit: 5 })), TK, TK).length === 0
  && rulesUnread(ruled('toolkit-standard §D 0'), transcript(call('Read', { file_path: TS, offset: 1, limit: 20 })), TK, TK).length === 1
  && rulesUnread(ruled('toolkit-standard §D 0'), transcript(call('Read', { file_path: path.join(TK, 'standards/skill-standard.md') })), TK, TK).length === 1
  && rulesUnread(ruled('none — the rule on parts does not apply: skill-standard §A clause E'), transcript(call('Read', { file_path: path.join(TK, 'standards/skill-standard.md') })), TK, TK).length === 0);
ok('a commit outside the toolkit, a non-commit and one whose message is typed in an editor are not judged',
  rulesUnread(ruled('x'), transcript(), TK, '/tmp') === null && rulesUnread('git status', transcript(), TK, TK) === null && rulesUnread('git commit', transcript(), TK, TK) === null);

// review, 2026-12-13
const home = os.homedir();
const tilde = TK.startsWith(home + path.sep) ? '~' + TK.slice(home.length) : TK;
ok('the repo a commit runs in is read as the shell would: git -C ~/…, cd ~/… &&, (cd /abs && …), from any folder',
  rulesUnread(`git -C ${tilde} commit -m "x"`, readD0(), TK, '/tmp')?.join() === 'it has no Rules: trailer'
  && rulesUnread(`cd ${tilde} && git commit -m "x"`, readD0(), TK, '/tmp')?.join() === 'it has no Rules: trailer'
  && rulesUnread(`(cd ${TK} && git commit -m "x")`, readD0(), TK, '/tmp')?.join() === 'it has no Rules: trailer'
  && rulesUnread(`cd /tmp && git commit -m "x"`, readD0(), TK, TK) === null);
ok('separate -m flags are one message, joined as git joins them: a Rules: line followed by more body is no trailer',
  rulesUnread('git commit -m "x" -m "Rules: toolkit-standard §D 0"', readD0(), TK, TK).length === 0
  && rulesUnread('git commit -m "x" -m "Rules: toolkit-standard §D 0" -m "more body after it"', readD0(), TK, TK).join() === 'it has no Rules: trailer');
// a checkout whose copy of the standard has moved the rule: its lines are the ones the read must reach
const wt = path.join(TK, '.claude', 'worktrees', `rules-read-test-${process.pid}`);
try {
  fs.mkdirSync(path.join(wt, 'standards'), { recursive: true });
  fs.writeFileSync(path.join(wt, 'standards/toolkit-standard.md'), '\n'.repeat(500) + fs.readFileSync(TS, 'utf8'));
  ok('a rule\'s section is found in the commit\'s own checkout, not the hook\'s',
    rulesUnread(ruled('toolkit-standard §D 0'), readD0(), TK, wt).length === 1
    && rulesUnread(ruled('toolkit-standard §D 0'), transcript(call('Read', { file_path: path.join(wt, 'standards/toolkit-standard.md'), offset: d0 + 500, limit: 5 })), TK, wt).length === 0);
} finally { fs.rmSync(wt, { recursive: true, force: true }); }
ok('a branch begun before the gate landed is told warn-only, as gate-base.mjs reads it; a commit with nothing wrong is not',
  Boolean(rulesUnread(ruled('x'), readD0(), TK, TK).warnOnly) === predates(TK, 'tools/claude-hooks/rules-read.mjs')
  && !rulesUnread(ruled('toolkit-standard §D 0'), readD0(), TK, TK).length);
// report ff47615e, 2026-12-30: a here-doc whose text named a commit was refused for a missing Rules: trailer
const missing = (c, cwd = TK) => rulesUnread(c, readD0(), TK, cwd)?.join() === 'it has no Rules: trailer', unjudged = (c, cwd = TK) => rulesUnread(c, transcript(), TK, cwd) === null;
ok('a commit only mentioned is none: in an echo, a search, a comment, a here-doc body, one whose line begins with its closing word',
  ['echo "git commit -m x"', 'echo git commit -m x', 'grep -n git commit -m x a.mjs', 'ls # git commit -m x', "node - <<'E'\n// git commit -m x\nE", "python3 - <<'E'\nx\nE = 1\n# git commit -m x\nE"].every((c) => unjudged(c)));
ok('…and one beside a mention is judged, its own message read',
  ['echo git commit && git commit -m x', "node - <<'E'\nx\nE = \"it's\ngit commit\nE\ngit commit -m x", 'x="$(git commit -m x)"', 'x=`git commit -m x`', "sh -c 'git commit -m x'", "bash <<'E'\ngit commit -m x\nE", 'x="$(git commit -m "fix the thing")"', "/bin/bash -c 'git commit -m x'", 'git -C `pwd` commit -m x', "cat <<'E' | bash\ngit commit -m x\nE", 'cat << E\n$(git commit -m x)\nE', 'X=$(echo a) git commit -m x', 'git commit --date=$(date +%s) -m x', 'git commit --amend\ngit commit -m x', 'echo git commit -m x | bash', "{ cat <<'E'\ngit commit -m x\nE\n} | bash", "cat > r.sh <<'E'\ngit commit -m x\nE\nbash r.sh", 'D=/tmp; for D in . b; do git -C $D commit -m x; done', 'D=/tmp; while IFS= read -r D; do git -C $D commit -m x; done', "cat > r.sh <<'E'\ngit commit -m x\nE\n./r.sh", "T=$'a judge\\'s'\ngit commit -m x", 'if true; then git commit -m x; fi'].every((c) => missing(c)));
ok('a commit in the text a sed writes is none, one run beside it is (report 79477482)', unjudged(`sed -i '' 's/a/git commit -m "y"/' f`)
  && ['sed -n p f && git commit -m x', "sed -i '' 's/a/b/' f\ngit commit -m x", "echo a | sed 's/a/git commit -m x/' | sh", 'sed -n "$(git commit -m x)" f', "sed -n '1e git commit -m x' f", "sed 's/a/git commit -m x/e' f", "sed 's|a|git commit -m x|ge' f", "sed -n '\n$ e git commit -m x' f", "echo 'git commit -m x' | sed e"].every((c) => missing(c))
  && [`sed -i '' -e 's/a/git commit -m "y"/' f`, `sed -n -e '/e/p' -e 's/one/git commit -m x/p' some/file.mjs`].every((c) => unjudged(c)));
// report ffaa1f76, 2027-01-02: a report whose text named a commit was refused for a missing Rules: trailer
const TEXTS = ['git commit -F m.txt whose trailer names a page', 'the gate (§D 0) refused git commit -m x', 'first; git commit -m x', 'a && git commit -m x', 'line one\ngit commit -m x', "it's (a) git commit -m x", 'the gate refused \\`git commit -m x\\`'];
ok('a commit named in a report bin/report files is none', TEXTS.every((t) => unjudged(`bin/report open --new --repro "${t}"`) && unjudged(`cd ${TK} && bin/report open --repro "${t}" 2>&1 | tail -3`)) && unjudged(`${TK}/bin/report close x --why 'done; git commit -m y'`));
ok('…and one run beside it, or from inside its text, is judged',
  ["bin/report open --repro 'a (b)'; git commit -m x", 'bin/report open --repro "a; b"\ngit commit -m x', 'bin/report list && git commit -m x', 'bin/report open --repro "$(git commit -m x)"', 'bin/report open --repro "`git commit -m x`"', 'bin/report list > >(git commit -m x)', "bin/report open --repro it\\'s; git commit -m 'x'", "bin/report open --repro $'it\\'s'; git commit -m 'x'",
    "# what's staged\necho a && git commit -m x\n# let's see\necho b", "echo a # don't add b\ngit commit -m x # it's ok", 'echo a # note \\\ngit commit -m x', 'echo "$(echo "it\'s done")" && git commit -m x', 'echo "a (b) $(git commit -m x)"', 'echo a \\\\\ngit commit -m x', 'echo a \\\r\ngit commit -m x', 'echo "${x:-"it\'s"}"; git commit -m x; echo "${x:-"it\'s"}"', "echo 'a; b' \\\n&& git commit -m x", '(echo "a;b"; git commit -m x)', 'echo a; if true; then git commit -m x; fi',
    'echo a; for i in 1; do git commit -m x; done', 'f() { git commit -m x; }; echo a; f', "bin/report list <<'E'\na\nE\ngit commit -m x", 'echo a | xargs git commit -m x', `node -e "require('child_process').execSync('git commit -m x')"`, "echo a; python3 -c 'import os; os.system(\"git commit -m x\")'"].every((c) => missing(c) || (console.log('let by:', c), false)));
// report 6cba4883, 2027-01-02: a line that ended in two backslashes was joined to the next, which the shell ends there
const wordsOf = (c) => [...shellCommands(c, TK)].map((x) => x.words.join(' '));
ok('two backslashes at a line\'s end, or one before a CR, join no lines; one joins them, and so do three',
  wordsOf('echo a \\\\\nls b').length === 2 && wordsOf('echo a \\\r\nls b').length === 2 && wordsOf('echo a \\\nls b').length === 1 && wordsOf('echo a \\\\\\\nls b').length === 1, JSON.stringify(wordsOf('echo a \\\\\nls b')));
ok('a push or a commit split by a backslash at a line\'s end is judged, and one under a comment that ends in a backslash too',
  ['git \\\n  push', 'git pu\\\nsh', 'echo a \\\n&& git \\\n push', '# note \\\ngit push', 'echo a \\\n# note \\\ngit push', 'echo a\\\n# && \\git push', '\\git push', '"git" push', 'git pu""sh'].every((c) => isPush(c) || (console.log('let by:', c), false)) && ['git \\\n commit -m x', 'git com\\\nmit -m x', '# note \\\ngit commit -m x'].every((c) => missing(c) || (console.log('let by:', c, rulesUnread(c, readD0(), TK, TK)), false)));
ok('a here-doc\'s body is never joined, and a # in the quotes of a $( ) inside quotes opens no comment', joined("cat <<'E'\na \\\nE\nls \\\n-l") === "cat <<'E'\na \\\nE\nls -l"
  && joined('git commit -m "$(printf "fix #12")" \\\n -m "y"') === 'git commit -m "$(printf "fix #12")"  -m "y"' && !isPush("cat > f.md <<'E'\ngit push \\\nE\nls") && missing("pushd .; git commit -F - <<'E'\nTitle\nKey: v\nend \\\nE"));
/* Report 88b98b45: the readers of a shell line met only lines written by hand, and each review found one more that let a commit by.
   Here random lines, the same ones each run, are run in a real bash whose git only writes down what it was asked: each that commits
   or pushes must be judged. A line held that runs neither is no fault: the readers may hold what they cannot read. A new
   form a review finds joins PIECES. */
const PIECES = ['bin/report list ', 'bin/report open --repro ', 'echo ', 'cd . ', "'", '"', "'", '"', "\\'", '\\"', '; ', ' && ', '\n', ' | ', ' # ', "# it's ", ' \\\n', '$(', ')', '`', '(', ' a ', "it's ", '{ ', '; }', 'git commit -m x', 'git push', 'git \\\n commit -m x', 'git \\\n push', 'git pu\\\nsh', ' git commit -m x ', ' git push ', "git commit -m 'x'", "$'", ' -m "Fixes #12" ', " 'a #b' ",
  ' | tail -1', ' 2>&1', ' > /dev/null ', '<(', '&', '!', 'grep x ', 'sed s/a/b/ ', '\\', ' ${x} ', '||', ' \\\\\n', '${x:-"', '"}', '\\\r\n', '\\\\\\\n', 'a\\\n# ', 'a\\ # ', '\\git push'];
const shells = fs.mkdtempSync(path.join(os.tmpdir(), 'shell-lines-')), its = (...p) => path.join(shells, ...p);
fs.mkdirSync(its('w', 'bin'), { recursive: true }); fs.mkdirSync(its('bin'));
fs.writeFileSync(its('bin', 'git'), '#!/bin/bash\nprintf -v said "%q " "$@"; echo "$said" >> "$SAID"\n', { mode: 0o755 }); fs.writeFileSync(its('w', 'bin', 'report'), '#!/bin/bash\n', { mode: 0o755 });
let seed = 7; const pick = (a) => a[Math.floor((seed = (seed * 48271) % 2147483647) / 2147483647 * a.length)], LINES = [];
while (LINES.length < 600) { let c = pick(['bin/report open --repro ', 'echo ', 'cd . && bin/report list ', '', 'bin/report list; ']); for (let i = 2 + pick([0, 1, 2, 3, 4, 5, 6, 7, 8]); i--;) c += pick(PIECES); if (/git\b/.test(c)) LINES.push(c); }
// (the pipe is held by all it starts, so what it put in the background has ended too when it closes)
const asked = (c, i) => new Promise((end, no) => { const p = spawn('bash', ['-c', c], { cwd: its('w'), env: { PATH: `${its('bin')}:/usr/bin:/bin`, SAID: its(`said${i}`), HOME: shells }, stdio: ['ignore', 'ignore', 'ignore', 'pipe'] }); p.stdio[3].resume(); p.on('error', no); p.on('close', () => end(fs.existsSync(its(`said${i}`)) ? fs.readFileSync(its(`said${i}`), 'utf8') : '')); });
const did = { commit: 0, push: 0, joined: 0 }, missed = [], unlike = [], sorted = (said) => said.split('\n').sort().join('\n');
for (let i = 0; i < LINES.length; i += 8) for (const [k, said] of (await Promise.all(LINES.slice(i, i + 8).map((c, n) => asked(c, i + n)))).entries()) {
  const c = LINES[i + k];
  if (/^commit /m.test(said)) { did.commit++; if (unjudged(c)) missed.push(c); }
  if (/^push /m.test(said)) { did.push++; if (!isPush(c)) missed.push(c); }
}
// (joined, each does in the shell what it did: a reader may then take its lines one by one. Not asked of a line that ends in a lone
// backslash: bash 3.2 and zsh drop it, dash keeps it)
const CARRIED = LINES.filter((c) => joined(c) !== c && !/(?<!\\)(?:\\\\)*\\$/.test(c));
for (let i = 0; i < CARRIED.length; i += 8) await Promise.all(CARRIED.slice(i, i + 8).map(async (c, n) => { const [a, ...rest] = await Promise.all([c, joined(c), joined(c, { bare: true })].map((x, k) => asked(x, `j${i + n}-${k}`))); did.joined += a ? 1 : 0; if (rest.some((b) => sorted(a) !== sorted(b))) unlike.push([c, a, ...rest]); }));
fs.rmSync(shells, { recursive: true, force: true });
ok('a line joined, its comments kept or left out, does in a real shell what it did with its backslashes', did.joined > 9 && !unlike.length, JSON.stringify({ ran: did.joined, unlike }));
ok('of random lines run in a real shell, each that commits or pushes is judged', did.commit > 9 && did.push > 9 && !missed.length, JSON.stringify({ did, missed }));
// report 24f3fe15, 2026-12-31: only a command's first commit was judged, and a message behind -am was not seen
ok('each commit of a command is judged, the toolkit\'s after one elsewhere, and named where they are several', missing(`cd /tmp && git commit -m x; cd ${TK} && git commit -m y`)
  && rulesUnread(`${ruled('toolkit-standard §D 0')}; git commit -m "y"`, readD0(), TK, TK).join() === 'the commit "y": it has no Rules: trailer'
  && rulesUnread('git commit -m x && git commit -m y', readD0(), TK, TK).length === 2 && rulesUnread(`${ruled('toolkit-standard §D 0')}; git commit --amend --no-edit`, readD0(), TK, TK).length === 0);
ok('…a here-doc no line closes is the message to the end, its own alone', missing("git commit -F - <<'E'\nm\nE && ls") && missing("git commit -m \"$(cat <<'E'\nm\nE && ls") && missing("git commit -F - 2>&1 <<'E'\nm\nE && ls") && missing("git commit -F - -- 'a;b' \\\n <<'E'\nm\nE && ls") && unjudged('printf m | git commit -F -; x=$((1<<2))\nls'));
ok('…one with its message behind -am lets no later one by', rulesUnread('git commit -am "x\n\nRules: toolkit-standard §D 0"; git -C $NO_SUCH commit -m y', readD0(), TK, TK)?.some((x) => /no Rules: trailer/.test(x)));
fs.writeFileSync(path.join(dir, 'bare'), 'x\n');
ok('…and a message or a file closing a row of flags is read', ['git commit -am x', 'git commit -qamx', `git commit -aF ${path.join(dir, 'bare')}`].every((c) => missing(c))
  && rulesUnread('git commit -am "x\n\nRules: toolkit-standard §D 0"', readD0(), TK, TK).length === 0 && ['git commit -a', 'git commit -Cm', 'D=$(mktemp -d); cd "$D"; git init -q; git commit -qm one'].every((c) => unjudged(c)));
ok('a commit in a folder only the shell knows is not taken for one here', unjudged('git -C /p/$r commit -m x'));
ok('a cd in a subshell ends with it, and a pushd is one', missing(`pushd ${TK} && git commit -m x`, '/tmp') && missing(`cd ${TK} && (cd /tmp && ls); git commit -m x`, '/tmp') && unjudged(`cd /tmp && (cd ${TK} && ls); git commit -m x`));
fs.writeFileSync(path.join(dir, 'msg'), 'x\n\nRules: toolkit-standard §D 0\n');
ok('the message is the one its own here-doc or its -F file holds, a variable in the path read',
  rulesUnread("pushd . && git commit -F - <<'B'\nx\nB = 1\n\nRules: toolkit-standard §D 0\nB", readD0(), TK, TK).length === 0
  && rulesUnread("cat <<'A' > n.txt\nx\nA\ngit commit -F - <<'B'\nx\n\nRules: toolkit-standard §D 0\nB", readD0(), TK, TK).length === 0
  && rulesUnread("git commit -m \"$(cat <<'B'\nx\n\nRules: toolkit-standard §D 0\nB\n)\"", readD0(), TK, TK).length === 0
  && rulesUnread(`S=${dir}; git commit -F "$S/msg"`, readD0(), TK, TK).length === 0 && rulesUnread(`S=${dir}; git commit -F "$S/msg"`, transcript(), TK, TK).length === 1);
// report ebe00f9d, 2026-12-29: an amend put one session's change under the message of another's commit, and it was pushed
{ Object.assign(process.env, { TOOLKIT_TRANSCRIPTS: dir, CLAUDE_CODE_SESSION_ID: 'me' }); // (a made-up folder of logs, never this session's)
  const { amendsAnother } = await import('./rules-read.mjs'), repo = path.join(dir, 'shared'), URL = 'Claude-Session: https://claude.ai/code/';
  fs.mkdirSync(repo); gitIn(repo, 'init', '-q'); gitIn(repo, 'config', 'user.email', 't@t'); gitIn(repo, 'config', 'user.name', 't');
  const head = (body) => gitIn(repo, 'commit', '-q', '--allow-empty', '-m', `a change\n\n${body}`), at = (c, own = 'session_me') => amendsAnother(c, repo, own), AMEND = 'git commit -q --amend -F m.txt -- a.md';
  head(`${URL}session_you`);
  const said = spawnSync('node', [path.join(TK, 'tools/claude-hooks/hooks.mjs'), 'edit'], { input: JSON.stringify({ session_id: `amend-${process.pid}`, cwd: repo, transcript_path: '/nonexistent.jsonl', tool_name: 'Bash', tool_input: { command: AMEND } }), encoding: 'utf8', env: { ...process.env, CLAUDE_CODE_BRIDGE_SESSION_ID: 'session_me', TOOLKIT_GATES: '' } });
  ok('the hook denies an amend of a commit another session signed', /"permissionDecision":"deny"[^]*made by another session/.test(said.stdout));
  ok('an amend where git has no commit is left to git', amendsAnother(AMEND, dir, 'session_me') === null);
  ok('…of another session\'s is refused, the commit named', /amend "\w+ a change", made by another session/.test(at(AMEND)));
  ok('…from another folder, in a subshell, and before a further command, too', [`git -C ${repo} commit --amend --no-edit`, `(cd ${repo} && git commit --amend)`, `cd ${repo} && git commit -m x --amend; git push`].every((c) => amendsAnother(c, '/tmp', 'session_me')));
  ok('…while a new commit, a path or a message that says --amend, one searched for or printed, and a session with no id of its own pass',
    ['git commit -m "--amend"', 'git commit -m x -- --amend', 'grep "git commit --amend" .', 'git commit -m x; echo --amend'].every((c) => at(c) === null) && amendsAnother(AMEND, repo, '', 'me', () => '') === null);
  ok('…and a subshell\'s folder ends with it', /made by another session/.test(at('(cd /tmp && ls) && git commit --amend')));
  ok('…behind a lone &, env, timeout or then, and after a dry run, it is still judged', ['git add a & git commit --amend', 'env A=1 git commit --amend', 'timeout 5 git commit --amend', 'if true; then git commit --amend; fi', 'git commit \\\n  --amend 2>&1', 'git commit -m "say \\"hi\\"" --amend'].every((c) => /made by another session/.test(at(c))));
  ok('…a cd that throws its words away is a cd, and an amend after HEAD moved is asked for alone', /made by another session/.test(amendsAnother(`cd ${repo} 2>/dev/null && git commit --amend`, '/tmp', 'session_me')) && ['git checkout x && git commit --amend', 'git commit -m x || git commit --amend'].every((c) => /a command of its own/.test(at(c)))
    && ['git add merge.mjs && git commit --amend', 'git checkout -- a.md && git commit --amend'].every((c) => /made by another session/.test(at(c))));
  ok('…and a folder in a variable is asked for in full', ['cd "$W" && git commit --amend', 'git -C $W commit --amend'].every((c) => /write the folder out/.test(at(c.replace('W', 'NO_SUCH_FOLDER')))));
  fs.renameSync(repo, `${repo} one`);
  ok('…while one whose name holds a space, or that the command itself set, is read', [`git -C "${repo} one" commit --amend`, `cd '${repo} one' && git commit --amend`, `W="${repo} one"; cd "$W" && git commit --amend`].every((c) => /made by another session/.test(amendsAnother(c, '/tmp', 'session_me'))));
  fs.renameSync(`${repo} one`, repo);
  head(`${URL}session_me`); ok('an amend of this session\'s own commit passes', at(AMEND) === null);
  head('no trailer'); const by = (who) => amendsAnother(AMEND, repo, 'session_me', 'me', (sha, o) => (o.except === 'me' ? who : 'me'));
  ok('one no session signed is refused where another\'s transcript shows it, and passes where none does', /made by round-trip/.test(by('round-trip')) && by('') === null);
  head(`${URL}session_you`); ok('…and one signed, where this session has no id to compare', /made by round-trip/.test(amendsAnother(AMEND, repo, '', 'me', () => 'round-trip')));
  const ids = (...x) => () => new Set(x);
  ok('an amend of a commit this session signed with an earlier id of its own passes, and one none of its ids signed does not', amendsAnother(AMEND, repo, 'session_me', 'me', () => '', ids('me', 'you')) === null && /another session/.test(amendsAnother(AMEND, repo, '', 'me', () => '', ids('me', 'old'))));
  // (the commit first: a log last written in the second before it cannot hold it and is not opened, so the other order failed when the clock turned between the two)
  head('no trailer'); const shut = path.join(dir, 'logs'), log = path.join(shut, 'other.jsonl'); fs.mkdirSync(shut); fs.writeFileSync(log, '{"type":"user"}\n'); fs.chmodSync(log, 0);
  let told = ''; try { amendsAnother(AMEND, repo, 'session_me'); } catch (e) { told = e.message; } fs.rmSync(shut, { recursive: true });
  ok('a log that does not open is said, never that nobody made the commit', /could not be read/.test(told));
  head(`${URL}session_you`); ok('…a --git-dir apart from its folder, and a redirect against --amend, are read', [`git --git-dir ${repo}/.git commit --amend`, `git --git-dir=${repo}/.git commit --amend`, `cd ${repo} && git commit --amend>/dev/null`].every((c) => /made by another session/.test(amendsAnother(c, '/tmp', 'session_me')))); }
fs.rmSync(dir, { recursive: true, force: true });
console.log(`${n}/${n} passed`);
