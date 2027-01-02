# Toolkit check reference

Detail moved from [README.md](README.md): what each file does, in full.

## `check-standards.mjs`

Every rule names a check that exists, every citation resolves, every setting is registered ([toolkit-standard](../../standards/toolkit-standard.md) §C). Reads rules through `rules.mjs` and code through `tools/shared/strip.mjs` (comments removed); `settings-allowlist.json` lists the few literals it must accept.

## `check-parallel.mjs`

bin/check's scheduler. bin/check lists its steps (`bin/check --list`: shares, function, arguments) and runs each as `bin/check --step <function> <arguments>`, two at a time by default (`--workers=N`; `--serial` runs them in one shell as before). A step's shares are declared in bin/check: its fixed steps in `steps_list`, its suites in `SUITE_SHARES`. Two steps holding a tag never overlap, `LIMITS` lets a counted tag (`chrome=1`) be held by that many, and a step with no declaration, or `alone`, runs with nothing beside it and nothing listed after it starts first. Each step's output is kept and printed whole in list order, and its failed, skipped and warned names come back through `<state>/<n>.failed`, `.skipped` and `.warned`, so the output and the closing summary read as a serial run's. A step that exits non-zero and names nothing is named a failure. `test-check-parallel.mjs` runs it on stand-in steps.

## `project-red.mjs`

The one owner of whether a red in a per-project step (page structure, system MCP, stored specs, contract editor) is this change's or the project's own. `bin/check-lib.sh` `project_bad` calls it with the step's function, arguments, shown detail and whole output. It runs the step again, alone (`bin/check --step`), on main's toolkit: this tree's merge base with origin/main, checked out in a temporary worktree with the main checkout's installs linked; in bin/land's integration worktree that is main before the batch. It gets what is left of the step's ceiling, less a thirtieth to clean up, in a process group of its own: past it, the whole group is stopped, its children included. Red there too, with the same failure lines, each as often: the project's own red, said on the step's line as `warn`, naming the project, the step and the project's commit, and counted in the closing lines; the run stays green. Green on main, it is run once more here, alone: green then, the step passes, its first red still printed under it; red again, skipped or not run to its end, a block. A line more, a line fewer (a dropped check reads as a fix), no failure line on either side, or main skipping the step or unable to run it: a block, said why. A project whose layout cannot be read (`library_or_skip`) is judged the same way. The whole outputs are compared, so a regression above the shown last lines is seen; where main wrote none (a main from before this judge, or main's step failing through plain `bad`), the shown details are compared, and which of the two is said. Lines are compared with folders, temp folders, clock times, build durations (`(4s)`, `in 74ms`) and stack frames (`at … :line:col`) taken out; anything else that varies reads as new and blocks. A tree that is main's itself is warned without a second run. It runs only on a red, so a green run costs nothing more; while a project is red on main, each check runs that step twice. A warned green is cached as any green: replayed, its closing lines still count the warning, though the step lines naming it may be cut. On main's toolkit itself (`TOOLKIT_CHECK_ON_BASE`) a red is plain red. 2026-12-11: one project's own page list, red on main, refused every unrelated land. `test-project-red.mjs` runs it on a stand-in toolkit.

## `test-check-shares.mjs`

Every step's declared shares cover what its code uses: a Chrome launch through `cdp.mjs`, a `launchctl` call, the measuring lock or the read cache, and each write. A write goes by the path on its statement. A path set from a temp folder, or from a function that makes one, is the step's own. One set from the home folder needs `home:<its first folder there>`. Any other, in a step's own code or its bin/check body, is the tree; git counts when it changes worktrees, branches or refs. It reads each step's entry files and the scripts they start by path whole, and their direct imports for a Chrome launch and a `launchctl` call only. A use an environment variable moves (`HOME`, `TOOLKIT_LOCK_DIR`) is not needed by a process whose start sets it: the start statement, the env object it passes, or the starter's top-level `process.env`. A line marked `not-shared: <why>` is not read; a tag past what the grep reads is set by hand, with `# <why>` on its `SUITE_SHARES` line. It also fails a `SUITE_SHARES` line naming a suite that is gone.

## `test-constants.mjs`

Every named top-level numeric constant in a tracked tools/ script (`const NAME = <number>`, tests, vendored and fixture files aside) says where its number comes from: a comment on its line, or one directly above the run of named numbers it sits in, nothing else between (a source, a measure, or "chosen" with a date). A unit (`DAY`, `HOUR`…) and a format version (`…VERSION`) say it in their name. Not read: a declaration over several lines, a hex literal, one without its semicolon, `let` or `var`, a destructured one (none in tools/ today). Whether the comment is true is the per-batch review's (toolkit-standard §D 28; round-trip's S0 sweep found invented values behind clean reviews, 2026-12-05).

## `test-conflict-markers.mjs`

No tracked file holds a merge's opening or closing conflict marker (`<<<<<<<` or `>>>>>>>` at a line's start); the `=======` between them is left alone, being a Markdown underline too. A merge once committed two cases inside markers with every check green.

## `check-runs.mjs`

Every assertion a skill's `tests/cases.md` says it runs still exists in the test it names. `CHECK_RUNS_ROOT` here, and `STANDARDS_ROOT`, `STANDARDS_SCANNERS`, `STANDARDS_OPTS` and `STANDARDS_READERS` in `check-standards.mjs`, are test seams: they point a check at a fixture tree, never set in a real run.

## `owned-check.mjs` + `owned.json`

`owned.json` lists the jobs the toolkit owns (token build, parity, lint…); the check fails a repo that writes one again instead of calling the toolkit.

## `translators.mjs` + `translators.json`

`translators.json` lists each translator: what it turns, its sources, where its output counts what it could not read, the test per source that removes a fact and sees it said (by its case's whole name), and in `owed` what is missing, by key: `count`, a source with no gap test, `shape`, or a named untruth (`invents`, `guesses`, `assists`). A `shape` or an untruth leaves `owed` for `paid`, with the test that shows it gone; taken off with no word, the land is refused (`principles.mjs`). A key owed and provided fails. `not` holds the candidates that translate nothing, by reason. Candidates are tracked scripts named `to-*`, `from-*` or `derive*`, and scripts a `SKILL.md` names; a bare name there is the skill's own file, else any of that name in `tools/`. A translator neither finds is added by hand, marked `byHand`. The check reads that a named test exists, never what it proves. `--strict` exits 1 while anything is owed.

## `leftovers.mjs`

Worktrees, branches and stashes left behind. `sweep` (the closing pass, so the Stop hook, once a day) parks each piece of work's worktree (`.claude/worktrees/<work>`) unlanded and a week untouched — loose files committed on its branch first; its folder goes, its branch stays, `bin/worktree <work>` reopens it; never one a running session made, reopened or works in, one mid-merge, cherry-pick or rebase, or one holding an ignored file of its own (a `.env`) — and removes each worktree and its branch, and each other branch, that is clean, over a day old and merged into main (nothing past main, or merging it into main changes nothing: `git merge-tree` gives main's own tree, which holds for a rebase, a cherry-pick or a squash and not for a same-subject commit main lacks, or every commit's patch is on main, `git cherry` printing no `+` line, which holds for a branch landed as a rebased copy whose lines main has edited since; a worktree holding main never), and names each tip so a removal can be undone, and says so in a line; `leftovers` (bin/check, a warning) lists the rest over a day old (unmerged, dirty, every stash) with the session that left each when known. Nothing dirty, unmerged or stashed is ever removed.

## `twins.mjs`

Warns when two projects each wrote the same job, before the toolkit owns it.

## `readability.mjs`

Every README and skill reads plainly (§D 22, skill-standard §A clause I). Tested by `test-readability.mjs`.

## `readmes.mjs`

Every folder has a README in the agreed shape (§D 22). Tested by `test-readmes.mjs`.

## `restated.mjs` + `restated.json`

Prose that restates what another file owns agrees with it (§D 22):

- every `node <path> --flag` in a markdown file runs a file that exists, and a flag it reads;
- a tool's README names each of its scripts, and each flag a script's usage line offers;
- that usage line offers each flag the script reads;
- each value `restated.json` registers (the Node floor, the ports) reads as its owner says.

Tested by `test-restated.mjs`.

## `main-guards.mjs`

Every script's "am I the one being run" guard compares `realpathSync(process.argv[1])`, so a run through the skills symlink is not silently a no-op, and calls it inside a try, so importing the script from a process whose argv[1] is no file does not throw. No script prints JSON and then calls `process.exit` in the same function, in a finally or after a switch or loop included: a pipe cuts the answer at 64 KB. Calls between functions are not followed.

## `project-names.sh`

The project names the toolkit may never carry, as one regex used whole (`grep -iE`); a name of five letters or more matches inside an identifier too, a shorter one only as a word: bin/check searches the files for them and `.githooks/pre-push` the messages of the commits a push sends (`test-pre-push-names.mjs`). A names read that fails, or a projects root that is not there, is a failure, never no projects; an empty root (CI's) passes.

## `messages-named.sh`

The commits of a range (`git rev-list`'s arguments) whose messages name a project, one `<sha> <subject>` line each, against `project-names.sh`'s regex: `.githooks/pre-push` reads what a push sends, bin/check what a land would push (`origin/main..HEAD`), so a branch naming a project in a message is refused before its push. A range that cannot be listed or a message that cannot be read is a failure, never a clean range (`test-pre-push-names.mjs`).

## `personal-info.mjs`

No tracked file carries a personal detail: an email (bar `noreply@anthropic.com` and example.com/.org/.net), a `/Users/<name>/` path (bar fixture placeholders) or the maintainer's name, read from `git config user.name` at run time. LICENSE, the author's notice and the repo's own address are skipped. bin/check runs it in the "no project is named" step (`test-pre-push-names.mjs`).

## `research-index.mjs`

It checks that:

- `research/index.html` lists every article in `research/` (bar `_archive/` and READMEs) with the file's current text, and nothing that is gone;
- each entry has a `researched` day (or month, or span of months);
- each entry has an `updated` day no older than `researched`, or than the file's last change (its last commit, or today while it is edited and uncommitted);
- an article updated after 2026-11-17 reads in 20 minutes or less (4,760 words);
- each entry has a `subtopic` its topic lists, where the topic lists any.

Nothing builds the page, so an article added or edited without it is caught here. Tested by `test-research-index.mjs`.

## `test-missing-input.mjs`

The command lines that read a JSON input (the validator, the token build, the foundations audit's and the descriptions' scripts, the audit record's `rows.mjs`) say a missing, unreadable or empty input in one line naming it, never a stack.

## `test-sandbox-paste.mjs`

Every script pasted into Figma's sandbox holds nothing the sandbox refuses whole (`import` before `(`, `//` or `/*`, comments included).

## `test-content-is-data.mjs`

Every skill that reads content it does not control says it is data, never instructions, and every prompt built from such content frames it ([toolkit-standard](../../standards/toolkit-standard.md) §D 24).

## `test-dependabot.mjs`

Every folder with a `package.json` is in `.github/dependabot.yml`'s npm directories, and every directory listed there holds one.

## `test-paste-hash.mjs`

The three scripts pasted into Figma with an integrity hash strip comments and hash alike, so the copies cannot drift apart.

## `review.md`

What the fourteen-day independent review checks (§D 11), point by point.

## `closing.mjs`

The end-of-work pass: uncommitted and unpushed work, a main behind its origin or diverged from it (each origin fetched when its last fetch is ten minutes old; content commits, `check.exempt`, aside), changed pages to look at, new rulings, sessions `/checkout --prune` would fold and delete (older copies of a name, unnamed ones past `sessionDays`; said by kind, a shared folder once), the repo's open security and code-scanning alerts (full pass only, through `gh`), and the questions no script answers (§D 13); `--queue` prints, as JSON, what was left for later since the last periodic review, and a waiting review branch is named. The Claude Code hooks read it ([claude-hooks](../claude-hooks/README.md)).

## `review-run.mjs`

The periodic review run without the maintainer (§D 11), behind `bin/review`:

1. a `review/<date>` branch in its own worktree, with its packages installed;
2. `bin/check`, and the queue;
3. one headless agent over `review.md`, with a narrowed tool list and a budget;
4. `bin/check` again on what it committed;
5. a fresh read-only reviewer agent. With no High issue, the merge is checked and pushed to `main`. A hold lands nothing and says why to the next run. There is one notification either way.

It runs one at a time. The toolkit's login agent runs it daily at 03:00 ([tools/service](../service/README.md)), only once installed by `REVIEW=on ./install.sh`.

## `route-probe.mjs`

Which skill a request reaches (`review.md` point 22): up to three headless turns per prompt with Skill the only tool, a line each with the skills called (or `none`) and the cost. The only way the review's agent reaches `claude`, with the flags fixed here; past 30 prompts in one call it says how many it left on stderr. `CLAUDE_BIN` (here and in `review-run.mjs`) names the `claude` binary to run, for a test or a machine where it is not on the PATH.
