# bin reference

Detail moved from [README.md](README.md).

## The commands in full

### bin/check

The toolkit's own check: the standards, the scanners and every test a skill or tool ships. Run it before and after a change; the pre-push hook runs it too, so a push cannot carry a red toolkit.

- By default it also heals what it safely can. It may rewrite a project setting that only repeats a house default.
- `--no-fix` changes no tracked file (in a worktree it may still link the main checkout's `node_modules` in).
- `--quick` skips the test suites.
- `--mac` runs only the steps marked to run on the Mac alone (`MAC_STEPS` in bin/check): those reading this machine's projects, libraries and reference copies. `bin/after-main` runs it at main's tip.
- In a worktree, however it was made (`bin/worktree`, the land tree, an agent harness's `.claude/worktrees/agent-*`), it first gives each package folder its `node_modules`: a link to the main checkout's where the lockfile is the same, an install in the worktree (`pnpm install --frozen-lockfile` or `npm ci`) where it differs; under `--no-fix` it only links, never installs. The main checkout's own folders are never written.

Each step prints how long it took. The full run is long because it runs every test suite, several in Chrome, and takes the contract editor and every skill from a fresh `bin/get` checkout. `--quick` is the one to run while working, the full one before a push (the push hook runs it anyway).

### bin/worktree

`bin/worktree <work>` makes or reopens the worktree for one piece of work, and prints its folder ([tools/shared](../tools/shared/README.md) `worktree.mjs`). It is the toolkit's, wherever it is asked from; `--repo <folder>` makes a project's.

- The worktree is `.claude/worktrees/<work>`, on branch `worktree-<work>` from `origin/main`.
- The main checkout's installs are linked in; a package folder whose lockfile differs is installed in the worktree instead.
- Work is done there, never in the main checkout, which other sessions share.

### bin/status

`bin/status [--plan <file>]` prints a staged plan's status tables ([tools/shared](../tools/shared/README.md) `status.mjs`).

- The plan is the session's own unless `--plan` names one.
- The tables read stored files only: the plan, and each project's `round-trip/rounds.jsonl`; they measure nothing (`--machines` alone reads origins, below). Each move (▲n/▼n) is from the ledger's previous reading of that leg, so a rerun with nothing measured between shows the same move.
- Projects come from the default projects root, and from `TOOLKIT_PROJECTS_ROOT` where it names another.
- `--machines` reads each registered project's origin instead (`git ls-remote`, bounded, prompts off): its `wip/*` branches holding commits its main lacks, named by the project's alias unless its root is public. Exit 0 at none, 1 with any, 2 when an origin was not read and none is listed.
- `--exit <stage> --sweep "<counts>"` runs the stage's exit command and logs its code in the state folder, with the exit sweep's counts by kind (refused without them, and without the plan's `### Principles review of <stage> at <commit> (<date>)`, the commit on origin/main, a line for each principle toolkit-standard §D 0 lists: `met — <counter id, test or file:line>`, taken only with every number of the letter at 0 or set at another commit's door (below), or `not met — report <id>`; and without its `### Exit sweep of <stage> at <commit> (<date>)`, a line for each of hacks, code, tests, docs, changelogs, commits and waivers: `<area>: clean — read by agent <id>: <what was read>`, or `<area>: <n> left — read by agent <id>: <find>; <find>`, the finds together its reader's own line; where a read found something or a commit came after it, then `fixes at <commit>: clean — read by agent <id>: <what was read>`, by a fresh reader whose task holds `sweep of <stage> at <commit> since <commit>`, `fixes` and each find; more work after the full read than it read refuses, past a round of fixes). The stage's commits are those of the plan's sessions, by its file's name, the names it had, and `Signed: <session> <id>: <reason>`. The plan's `Reports of <stage> (closed <yyyy-mm-dd>): <id>, <id>` (or `none`) in its head says which reports hold the exit and `--checkout`. One found since is added as `Reports of <stage>: <id> shows <criterion id>`, a criterion of `phases.json` (the stage's Exit command where it has no record there). One is taken off as `Reports of <stage>: <id> off, ruled by <who> (<yyyy-mm-dd>): <why>`, the ruling's day and why written on another line too. Every other open one is counted, the log line's `left`, and named where it blocks or is wrong; the log line's `others` counts the commits other sessions made after the sweep's last read. With no such line, each report the session has holds it. A stage has one block of each: a second, a line that does not read, or an answer under a later heading refuses. A stage of the plan `coverage.json`'s `mission` names also needs, in that review, `<id>: true — <who tried what, and what they saw>` for each statement it claims, every scenario row of it tested; that review holds no other line; one an earlier exit of that plan logged true, now said false or short of a test, refuses it too. An exit that passes while a tracked JSON line in the toolkit still names `stage <id>` (any case, a whole word) is logged 1, the lines named; a grep that fails logs 1 too.
  - A number another session's commit moved is set at that commit's door in the review: `<counter>: moved by <sha> — <why it is not this stage's>`. It is then printed as said by the review, not checked, and not held against the stage, save a new fault in a file one of the stage's own commits changed, by the name the file has now where a later commit renamed it. Where the number was not 0 when the stage began, its letter still says `not met — report <id>`, for what was open already. The exit asks facts alone: the number is worse than when the stage began, main has the sha, and took it after the stage began (the plan's last exit before it, or with none the plan's first commit in its own git); a session that is not the plan's signed it; and the review's one line `Its commits: <shas>|none` does not name it. That line lists all the stage's work on main, a patch handed over and landed by another session too, by its landed sha. The exit prints it again, for the reviewer answers for it. Without these lines every number holds.
  - A plan that owns a list left for later (`plans/<plan>/later.md`) is refused while that list's last reading is missing, read with a signal unread, past its count or older than what it reads, or while `later.md` is not saved in git or git cannot read it (git's own word is printed). It owns the list where its file stands in that folder, or its head's `Source:` line names it. Nothing is run to read the list.

### bin/after-main

`bin/after-main` runs the Mac's job at main's tip ([tools/shared](../tools/shared/README.md) `after-main.mjs`). The door merges a piece on GitHub, where the steps that read this Mac's projects and libraries cannot run; this runs them on main afterwards.

- It takes the measuring lock, fetches origin and runs `bin/check --mac --no-fix` at origin/main's tip in a temporary worktree, removed whatever happens. The gates judge the tip from the last green tag's commit (`TOOLKIT_CHECK_BASE`, narrowed by gate-base.mjs `checkBase`); with no green tag on main (a fresh clone, a fork) it judges from the tip's first parent and says so. A step warned (a red the same at that base) is never tagged.
- It lets the lock go, then runs the round trip's m1 suite, which needs the Figma bridge and never blocks the tag, and prints a table of each step not green, and m1's.
- `bin/check` said green with nothing failed or skipped: it tags the tip `green/<UTC time>` on origin, as `bin/land` does. A red: it files a report (`bin/report open`) naming the failed steps and the commits since the last green tag, or joins its own while that is open. A skipped step: neither, said.
- A tip already tagged green is left. `bin/ship` starts it detached when its piece merges, its log `after-main.log` in the git common dir; a merge made without `bin/ship` is covered by the next run.

### bin/land

`bin/land [<branch or folder>]` lands a worktree's branch on main ([tools/shared](../tools/shared/README.md) `land.mjs`). It prints the list each plan leaves for later, as last read, and never refuses on it.

- It joins one queue.
- Whoever holds the measuring lock replays every queued branch onto main, runs one full check of the batch and pushes.
- `bin/land --queue` lists the queue.

### bin/train

`bin/train` ships reviewed fronts to main on a cadence ([tools/shared](../tools/shared/README.md) `train.mjs`); `bin/land` does the checking, blaming and landing.

- A front runs `bin/train ready` once its independent review ran and its findings are built: the push gate's review round of its worktree is the proof. Its eval processes are stopped. It refuses a front whose trial copy reads any component worse than main's readings on the S2 legs (more rows, a row where main has none, no combination compared, a new assisted rule, more unsaid, predicted or cut, a field not compared, a tier lost; a component main never read held to 0), or holds readings stale or unread under the front's code, naming each and the eval command that reads it again. One not strict is refused too where main's reading cannot hold it: stale under main's code, read from other specs or tokens than the copy's, or of a library main's root no longer holds it in. Main's reading of no combination holds no front that compared some. A front that moves readings is refused too with no trial copy, a copy that reads no component, main's checkout behind origin/main or with tracked edits, main's eval.mjs that does not load, main's readings that cannot be read, or an ask past its timeout (`TOOLKIT_TRAIN_STANDING_TIMEOUT_S`, 1200 s). What it could not check (no contract leg, a library the copy lacks, a copy naming no source root, main's eval.mjs without `--reader-only`) it says.
- `bin/train run` replays up to five ready fronts onto origin/main, as `bin/land` does. A front that does not replay, or holds a merge commit, is squashed onto origin/main when its merge is clean; otherwise skipped. Two fronts that conflict: the later waits for the next run, the pair named.
- The rest go to `bin/land`, one branch each, gathered under the lock's first slot so one land takes them together. Each front's outcome is `bin/land`'s.
- `--watch` keeps running until nothing is ready or queued, bounded.
- After a land, the plan's current stage's Measure and Exit commands (the first in backticks in each cell) run in the main checkout, after a reader batch lands or daily.
- Each run is a line of `runs.jsonl` in the state folder.
- `bin/train status` says what is ready, what ran and what to do next; `bin/status` shows its one line. `bin/train next` names the top unclaimed cause.

### bin/check-lib.sh

Sourced by `bin/check`, not run: its step helpers and the closing summary. The summary names every step that failed, so the last lines of a run say what blocked it.

### bin/get

`bin/get [--list] <folder>` takes one tool from the toolkit, for someone who wants only it.

- It works in a clone made with `git clone --filter=blob:none --sparse`.
- It sets git's sparse checkout to the tool's folder and every toolkit folder its code imports or names, followed until nothing new is named.
- A skill also brings the tools, standards and knowledge pages its `SKILL.md` and references name by repo path. An orchestrator also brings the skills it runs.
- The code is git's checkout, never a copy; `git pull` updates it.
- A kept folder with packages of its own is named on stderr with its `pnpm install --frozen-lockfile`.
- A file it used but could not check out, or a toolkit path a skill names that does not exist, is said there too.
- `bin/check` runs the contract editor and takes every skill from a checkout this made.

### bin/closing

The end-of-work pass: what is uncommitted, unpushed, or behind origin across the toolkit and every project, and the questions no script can answer ([toolkit-standard](../standards/toolkit-standard.md) §D 13).

- `--brief` prints the open items alone (the session hooks read it).
- `--queue` prints, as JSON, what was left for later since the last periodic review.
- `--judgement <standard>… [--prompt <file>]` prints those standards' judgement rules, by handle and title. With `--prompt`, only those whose *Reviewed:* names that file.

### bin/report

A thin wrapper over `tools/claude-hooks/reports.mjs`, whose header gives every subcommand. A project session files what it found wrong in a toolkit tool with `open`, naming the toolkit file that is wrong (its tool is read from it), the command that shows it, and what it should give against what it gives; the toolkit session it is routed to claims it (and holds it, `hold <id> --why "stage S<n>: …" --proven "<run> → <what it printed>"`, while the stage its fix waits for is still to run in an open plan), fixes it with a test, and lands it with a `Report: <id>` trailer; the project reruns the repro and runs `confirm`. A toolkit session files a gap in a path another session owns the same way, as the reporter `toolkit`, done once settled. A `ruling` triage sends it back to the project as a decision of its own. A report names a toolkit tool folder and a file the toolkit has, and is known by them and a random part, never its wording; an id from before that shape still finds its report. Where one already sits on that tool and file, `open` lists them and asks for `--same <id>` (join it, or reopen it once settled) or `--new`.

### bin/review

The periodic independent review ([toolkit-standard](../standards/toolkit-standard.md) §D 11), run without the maintainer.

1. It makes a `review/<date>` branch in its own worktree.
2. It runs `bin/check`, reads the queue (`bin/closing`'s `--queue`), and runs one headless agent over [`review.md`](../tools/toolkit-check/review.md).
3. A fresh read-only reviewer then judges the branch.
4. With no High issue and `bin/check` green on the merge, it is pushed to `main`. Otherwise it is held, with the reason handed to the next run.

Options: `--if-owed` (what the daily launch agent passes), `--dry-run` (everything but the agent), `--budget <usd>` (default 20).

### bin/audit

`bin/audit <project> [fileKey]` runs the session's stages of a project's Figma audit from a Claude session, with no API key ([tools/figma-audit](../tools/figma-audit/README.md)).

- The stages are those `skills/figma-project-audit/scripts/stages.json` gives the `session` runner: today the file (foundations), components, variables and styles (tokens), and icons.
- It runs them through the project's audit service, and writes a payload for the session to judge.
- `bin/audit --file <payload>` shows what filing it would add and close, and `--write` files it.
- The page's **Audit** also runs the validator, the token-link stages and, where the project has code, the design-and-code stage. From a session, run those skills: [component-validator](../skills/component-validator/SKILL.md) and [figma-variable-audit](../skills/figma-variable-audit/SKILL.md).

### bin/deploy

`bin/deploy <project> --public` or `--password` publishes a project's built docs site to Cloudflare ([tools/docs-site](../tools/docs-site/README.md)). It needs `npx wrangler login --device` once.

### bin/set-key

`bin/set-key [name] [--again]`. macOS only. The one command that writes the toolkit's keys.

| Key | Name |
|---|---|
| Figma | `figma` |
| Anthropic | `audit` |
| OpenAI, for the audit service where no Anthropic key is set | `audit-openai` (a keys.conf made earlier needs its two lines from keys.conf.example) |
| any OpenAI-compatible service, for the audit service where neither is set | `audit-ai`, after setting its prefix in your keys.conf (tools/figma-audit/REFERENCE.md) |
| the agent's own Figma account, optional | `figma-claude`, which figma-prototype's feedback replies post as |

- It writes one file each in `~/.config/keys/`.
- `keys.conf` sits beside them, saying each key's prefix and who else must hear of it. It is copied from `keys.conf.example` on the first run.
- With a name, it waits for the key on the clipboard, tests it, saves it 600 and hands it on. So the key never passes through a chat.
- With no name, it says which keys work.
- The usage and the `keys.conf` line format are in the script's header ([set-key](set-key)) and [keys.conf.example](keys.conf.example).
- A `keys.conf` written before 2026-10-31 keeps working: see [Moving a keys.conf from the old set-key](#moving-a-keysconf-from-the-old-set-key) below.

## Tests

Tests sit beside the commands as `test-<command>.mjs`, run by `bin/check` by discovery.

- `test-set-key.mjs` runs in a temp `HOME` with fake keys, and with `pbpaste`, `pbcopy`, `curl`, `launchctl` and `sleep` stubbed. It covers that a key its test rejects, or with no network, is never saved, that a copied key with another prefix is said and never shown, and the steps' refusals.
- `test-deploy.mjs` runs with `npx` stubbed. It covers its refusals, both flags at once and an unknown flag beside a valid one among them, and the wrangler call it would make. Nothing is published.

## Moving a keys.conf from the old set-key

Until 2026-10-31 `bin/set-key` also tested Brave (`BSA`), ElevenLabs (`sk_`) and Resend (`re_`) keys itself, and had an `ssh <host> <config path>` step that copied a key to a server and made its PHP config read it. Both came out: the toolkit keeps only its own keys. A `keys.conf` that relies on them is told so, never half-run:

- **A line with `ssh`** stops before any key is asked for, and set-key prints the line that replaces it, `<name> <prefix> run ~/.config/keys/hooks/ssh-php-config <host> <config path>`, with where to get the hook if it is not there yet (the old step, from git history).
- **A key whose prefix it no longer tests** is saved and said to be untested, and set-key prints the `test` line that runs the old test from your `keys.conf`.
- **A file where a `link` goes** (a `~/.figma-dashboard-key` written by hand, as the old setup said) is left alone and named; move it aside and run `bin/set-key <name> --again`.
