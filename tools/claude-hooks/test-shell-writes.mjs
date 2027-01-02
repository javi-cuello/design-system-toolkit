// The suite of what a shell command writes, where it runs, and whether it only reads (gates.mjs shellWrites, shellDir, readOnlyShell).
import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { bareShell, readOnlyShell, shellDir, shellWrites } from './gates.mjs';
import { TOOLKIT } from './gates-bench.mjs';

test('a shell command writes only where it redirects, tees or edits in place, never inside quotes', () => {
  assert.deepEqual(shellWrites(`node -e "import('x').then(({a})=>a)"`, TOOLKIT), []);
  assert.deepEqual(shellWrites(`awk '{ if ($2>400) big++ }' f`, TOOLKIT), []);
  assert.deepEqual(shellWrites('ls 2>/dev/null; cmd 2>&1', TOOLKIT), []);
  assert.deepEqual(shellWrites("sed -i '' 's|a|b|' x.md\ngit diff --stat; node t.mjs 2>&1 | tail -1", TOOLKIT), [path.join(TOOLKIT, 'x.md')], "a sed's file ends at its line, not the next command's last word");
  assert.deepEqual(shellWrites("sed -i '' 's|a|b|' y.mjs\nnode y.mjs 2>&1 | tail -1", TOOLKIT), [path.join(TOOLKIT, 'y.mjs')], 'nor is a redirect a file');
  const T = (f) => path.join(TOOLKIT, f);
  for (const [cmd, want, why] of [
    ["sed -i '' 's/a/b/' x.md 2>&1 | tail -1", ['x.md'], 'a redirect after the file leaves the file'],
    ["sed -i '' 's/a/b/' x.md >/dev/null", ['x.md'], 'so does one to /dev/null'],
    ["sed -i '' \\\n  -e 's/a/b/' \\\n  x.md", ['x.md'], 'a backslash continuation joins the lines'],
    ["sed -i '' -e \"s/color: #fff/red/\" \\\n  x.md", ['x.md'], 'a # inside quotes is no comment, so the next line is still its own'],
    ["sed -i '' 's/a/b/' a.md b.md c.md", ['a.md', 'b.md', 'c.md'], 'every file of several'],
    ["sed -E -i 's/a/b/' x.md", ['x.md'], 'a flag before -i'],
    ["sed --in-place -e 's/a/b/' -e 's/c/d/' x.md", ['x.md'], '--in-place, and -e scripts'],
    ["sed -i.bak 's/a/b/' x.md", ['x.md'], 'a GNU suffix'],
    ["sed 's/a/b/' x.md > y.md", ['y.md'], 'a sed without -i writes only its redirect'],
    ["(cd sub && sed -i '' 's/a/b/' x.md)", ['sub/x.md'], 'a subshell\'s paren is not part of the file'],
    ["sed -i -e's/a/b/' x.md", ['x.md'], 'a script stuck to -e'],
    ["sed -i -fscript.sed x.md", ['x.md'], 'or to -f'],
    ["/usr/bin/sed -i 's/a/b/' x.md", ['x.md'], 'sed by its path'],
    ["echo `sed -i 's/a/b/' x.md`", ['x.md'], 'sed in backticks'],
    ["sed -i .bak 's/a/b/' x.md", ['x.md'], 'a BSD dot suffix'],
    ["sed -i 's/a/b/' x.md # tidy", ['x.md'], 'a comment is no file'],
    ["sed -e s/a/b/ -i .env", ['.env'], 'a dot word after the script is a file, not a suffix'],
    ["sed -i .env -e s/a/b/", ['.env'], 'so is one with no file after it'],
    ["sed -i .bak -e s/a/b/ x.md", ['x.md'], 'while one with a file after it is the suffix'],
    ["\\sed -i s/a/b/ x.md", ['x.md'], 'a sed past its alias'],
    ["sed -i -e 's/a/b/' -- -x.md", ['-x.md'], 'every word after -- is a file'],
  ]) assert.deepEqual(shellWrites(cmd, TOOLKIT), want.map(T), why);
  assert.deepEqual(shellWrites('echo hi > notes/a.md', TOOLKIT), [path.join(TOOLKIT, 'notes/a.md')]);
  assert.deepEqual(shellWrites("cd /tmp && sed -i '' 's/a/b/' x.txt", TOOLKIT), ['/tmp/x.txt']);
  // each write is read in the folder its own command runs in, not the first `cd`'s or the session's
  assert.deepEqual(shellWrites('cd /tmp; echo hi > x.txt\ncd "/opt/a b" && echo hi > y.txt', TOOLKIT), ['/tmp/x.txt', '/opt/a b/y.txt']);
  assert.deepEqual(shellWrites('(cd /tmp && echo hi > x.txt); echo hi > notes/a.md', TOOLKIT), ['/tmp/x.txt', path.join(TOOLKIT, 'notes/a.md')]);
  for (const [c, want] of [
    // (review of 2026-12-22: each was placed in a folder the write is not in, so the gate missed it)
    ['for d in skills/*; do cd "$d"; ls; cd ..; done; echo hi > notes/a.md', 'notes/a.md'], ['cd /tmp; ls; cd -; echo hi > notes/a.md', 'notes/a.md'],
    ['ls # see; cd /tmp\necho hi > notes/a.md', 'notes/a.md'], ['cd /tmp | cat; echo hi > notes/a.md', 'notes/a.md'], ['cd /tmp & echo hi > notes/a.md', 'notes/a.md'],
    ['f() { cd /tmp; }; echo hi > notes/a.md', 'notes/a.md'], ['cd "$D"; cd /tmp && echo hi > a.md', '/tmp/a.md'], ['cd /tmp || exit 1\necho hi > a.md', '/tmp/a.md'],
  ]) assert.deepEqual(shellWrites(c, TOOLKIT), [path.resolve(TOOLKIT, want)], c);
  // where a whole call runs, and where one command in it does: past any cd, not only a leading `cd X &&`
  for (const [c, want, re] of [['cd /tmp; python3 gen.py', '/tmp'], ['cd "/tmp"\npython3 gen.py', '/tmp'], ['ls; cd /tmp; ls', TOOLKIT], ['cd /tmp && a && cd /opt && b', '/tmp'],
    ['cd /tmp\ngit push', '/tmp', /git push/], ['cd /tmp && ls; cd /opt; git push', '/opt', /git push/], ['(cd /tmp && ls); git push', TOOLKIT, /git push/]])
    assert.equal(shellDir(bareShell(c), TOOLKIT, re ? bareShell(c).match(re).index : null), want, c);
  // a folder the command names itself, in a variable it sets once to a literal, is followed (a9ee3e9d)
  const at = (c) => shellWrites(c, TOOLKIT).map((f) => (f.startsWith(TOOLKIT + path.sep) ? path.relative(TOOLKIT, f) : f));
  for (const c of ['L=/opt/lab; cd $L\necho a > t.out', 'L=/opt/lab\ncd "$L" && echo a > t.out', 'export L="/opt/lab"\ncd ${L}\necho a > t.out', '# the lab\nS=/tmp; L=/opt && cd $L/lab && echo a > t.out', 'L=/opt/lab; ls ${L} "$L/x"; cd $L; echo a > t.out'])
    assert.deepEqual(at(c), ['/opt/lab/t.out'], `a variable set in the command is its folder: ${c}`);
  assert.deepEqual(at('L=~/lab; cd $L; echo a > t.out'), [path.join(os.homedir(), 'lab/t.out')]);
  for (const c of ['cd $L; echo a > t.out; L=/opt/lab; ls', 'test -d x &&\nL=/opt/lab\ncd $L; echo a > t.out', 'ls |\nL=/opt/lab\ncd $L; echo a > t.out', 'L=/opt/lab; . ./env; cd $L; echo a > t.out', 'L=/opt/lab; source ./env; cd $L; echo a > t.out', 'L=/opt/lab; eval "$X"; cd $L; echo a > t.out', 'PWD=/opt/lab; ls; cd $PWD; echo a > t.out', "L=/opt/lab; cd '$L'; echo a > t.out", 'L="/opt/a b"; cd $L; echo a > t.out', 'L=/opt/*; cd $L; echo a > t.out', 'L="~/lab"; cd $L; echo a > t.out', 'L=/opt/lab; cd $L[1]; echo a > t.out', 'L=/opt/lab; cd $L:h; echo a > t.out', 'L=/opt/lab; IFS=/; cd $L; echo a > t.out', 'L=/opt/lab; cd \\$L; echo a > t.out', 'L=/opt/lab; cd "\\$L"; echo a > t.out',
    'L=/opt/lab; printf -v L %s .; cd $L; echo a > t.out', 'L=/opt/lab; printf -v "L" %s .; cd $L; echo a > t.out', 'L=/opt/lab; L[0]=.; cd $L; echo a > t.out', 'L=/opt/lab; declare -n M=L; M=.; cd $L; echo a > t.out', 'L=$(pwd); cd $L; echo a > t.out', 'L=/opt/lab; L=/tmp; cd $L; echo a > t.out', 'test -d x && L=/opt/lab; cd $L; echo a > t.out', '(L=/opt/lab; true); cd $L; echo a > t.out', '(ls\nL=/opt/lab\n); cd $L; echo a > t.out',
    'if x; then\nL=/opt/lab\nfi\ncd $L; echo a > t.out', 'L=/opt/lab; for L in a b; do cd $L; echo a > t.out; done', 'L=/opt/lab; read L; cd $L; echo a > t.out', 'L=/opt/lab ls; cd $L; echo a > t.out', "echo 'L=/opt/lab; '; cd $L; echo a > t.out"])
    assert.deepEqual(at(c), ['t.out'], `a variable only the shell knows is where the call began: ${c}`);
  assert.deepEqual(shellWrites('cd "$D" && echo hi > notes/a.md', TOOLKIT), [path.join(TOOLKIT, 'notes/a.md')], 'a folder it cannot read never loosens the gate');
  assert.deepEqual(shellWrites('python3 - <<EOF\nopen("a.md","w") > 1\nEOF', TOOLKIT), []);
});

test('a shell write into another repo is seen when its path is quoted or it is a cp or mv', () => {
  const other = path.resolve(TOOLKIT, '../other');
  assert.deepEqual(shellWrites(`echo hi > "${other}/a b.md"`, TOOLKIT), [path.join(other, 'a b.md')]);
  assert.deepEqual(shellWrites(`echo hi | tee '${other}/c.md'`, TOOLKIT), [path.join(other, 'c.md')]);
  assert.deepEqual(shellWrites(`cp -R notes/x.md "${other}/y.md"`, TOOLKIT), [path.join(other, 'y.md')]);
  assert.deepEqual(shellWrites(`mv a.md b.md ${TOOLKIT}/tools`, TOOLKIT), [path.join(TOOLKIT, 'tools/a.md'), path.join(TOOLKIT, 'tools/b.md'), path.join(TOOLKIT, 'a.md'), path.join(TOOLKIT, 'b.md')], 'into a folder: each source by name, and each source is taken away');
  assert.deepEqual(shellWrites('echo hi > "$OUT"', TOOLKIT), [], 'a variable cannot be resolved');
  assert.deepEqual(shellWrites('cp a.md ../other/x.md\nnpm test', TOOLKIT), [path.join(other, 'x.md')], 'a newline ends the command');
  assert.deepEqual(shellWrites('cp a.md b.md 2>/dev/null', TOOLKIT), [path.join(TOOLKIT, 'b.md')], 'a redirect is not an operand');
  assert.deepEqual(shellWrites('cp a b # copy into place', TOOLKIT), [path.join(TOOLKIT, 'b')], 'a comment is not an operand');
  assert.deepEqual(shellWrites('mv ../other/a.md .', TOOLKIT), [path.join(TOOLKIT, 'a.md'), path.join(other, 'a.md')], "mv also changes its source's repo");
  assert.deepEqual(shellWrites('mv a.md x.md && mv b.md y.md', TOOLKIT), [path.join(TOOLKIT, 'x.md'), path.join(TOOLKIT, 'y.md')], 'two renames in place are two files, not four');
  assert.deepEqual(shellWrites('grep -rn cp tools/ skills/', TOOLKIT), [], 'cp as a word, not a command, writes nothing');
  assert.deepEqual(shellWrites('npm test # then cp a b', TOOLKIT), [], 'nor in a comment');
  assert.deepEqual(shellWrites('git mv a.md docs/b.md', TOOLKIT), [path.join(TOOLKIT, 'docs/b.md'), path.join(TOOLKIT, 'a.md')], 'git mv is a move');
  assert.deepEqual(shellWrites('mv standards/code.md archive/code.md', TOOLKIT), [path.join(TOOLKIT, 'archive/code.md'), path.join(TOOLKIT, 'standards/code.md')], 'a move out of a folder takes its source away (a standard, a README), even inside the folder the command runs in');
  assert.deepEqual(shellWrites('mv toolkit/a.md other/a.md', path.dirname(TOOLKIT)), [path.join(path.dirname(TOOLKIT), 'other/a.md'), path.join(path.dirname(TOOLKIT), 'toolkit/a.md')], 'from a parent folder, both repos');
  for (const c of ['sudo cp a ../other/x.md', 'if true; then cp a ../other/x.md; fi', 'for f in a; do cp "$f" ../other/x.md; done', 'env X=1 cp a ../other/x.md', 'time cp a ../other/x.md', 'command cp a ../other/x.md'])
    assert.deepEqual(shellWrites(c, TOOLKIT), [path.join(other, 'x.md')], `after a word that runs the next: ${c}`);
  assert.deepEqual(shellWrites('ls | xargs mv -t ../other', TOOLKIT), [other], 'xargs mv -t: the target folder');
  assert.deepEqual(shellWrites('for f in *.md; do mv "$f" ../other/; done', TOOLKIT), [other], 'a loop variable into a folder: the folder');
  assert.deepEqual(shellWrites('ls | xargs -I{} mv {} ../other/', TOOLKIT), [other], "xargs's {} into a folder: the folder");
  assert.deepEqual(shellWrites('cp --target-directory ../other a.md', TOOLKIT), [path.join(other, 'a.md')], '--target-directory with a space');
});

test('readOnlyShell: a call that only reads, and one that may write (report 42e49d14)', () => {
  // a long word with a `$` is refused at once: the word pattern backtracked exponentially on it (27 characters, 453 ms)
  const t0 = Date.now();
  assert.equal(readOnlyShell('ls ' + 'a'.repeat(28) + '$'), false);
  assert.ok(Date.now() - t0 < 50, `a 29-character word took ${Date.now() - t0} ms`);
  for (const c of ['git status --porcelain && git log --oneline -3', 'cd /x && git -C /y diff HEAD | head -5', 'ls ~/a; grep -n foo bar.js 2>/dev/null', 'sed -n 1,20p f.js', 'find . -name "*.md" | wc -l'])
    assert.equal(readOnlyShell(c), true, c);
  for (const c of ['sed -i "" s/a/b/ f.js', 'echo hi > f.txt', 'node script.mjs', 'git commit -m x', 'find . -name x -delete', 'cat a | tee b', 'git branch -D x', 'python3 - <<EOF\nprint(1)\nEOF', 'ls $(pwd)', 'git config user.name x', 'bin/land', 'grep x f >> log',
    "grep -n x f  # it's quick\nnpm run build", 'echo "<<EOF"\ntouch o', 'cat <<<EOF\ntouch o', 'ls () ( touch o ); ls', "x='$'\"(touch o)\"; echo ${(e)x}", "ls *(e:'touch o':)", 'cat =(touch o)', 'GIT_EXTERNAL_DIFF=touch git diff', 'X="touch o" git --config-env=core.fsmonitor=X status', `git grep -O'sh -c x' -e x`, 'git --namespace log reset --hard HEAD~1', 'git --work-tree status checkout -- .', `p='1p;w o'; sed -n "$p" f`, 'sed -n 1p -i f', 'sed -n 1p f -e w', 'echo hi >&ls', 'file -C -m f', 'LESSOPEN="|touch o %s" less f',
    'git fetch --upload=touch .', 'git fetch -q origin', "echo 'x; cat ' >OUT ';ls'", "echo 'x| cat ' >OUT '|ls'", "git diff --'output'=OUT", "git diff --out'put'=OUT", "find . '-delete'", "find . -name x '-exec' rm '{}' '+'", "sed -n 1p f '-i'", "echo 'open",
    'echo "$(touch f)"', 'echo "`touch f`"', 'grep -n "x\\"" a.js; npm run build; grep "y" b', "awk '{print > \"o\"}' f", "sed -n 'w o' f", "sed 's/a/b/w o' f", 'sort -o o f', 'uniq in out', 'git diff --output=o', 'find . -fls o', 'git -c core.pager=sh show'])
    assert.equal(readOnlyShell(c), false, c);
});
