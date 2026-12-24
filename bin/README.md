# bin

The commands you run from the repo root. Each is a short script that hands over to the tool doing the work.

## Try it

```sh
bin/check            # everything
bin/check --quick    # the standards, the scanners and the cheap install suites: about two minutes
```

Every command needs Node 22.12 or later. `bin/deploy` also needs `npx wrangler login --device` once.

## The commands

| Command | What it does |
|---|---|
| `bin/check` | The toolkit's own check: the standards, the scanners and every test a skill or tool ships. Run it before and after a change. The pre-push hook runs it too, so a push cannot carry a red toolkit. |
| `bin/worktree <work>` | Makes or reopens the worktree for one piece of work, and prints its folder. Work is done there, never in main. It refuses a session a third front unless its plan carries `Deviation (<today>): <why>`, and any past 30 unlanded commits (§D 28). A front is the session's worktree with unlanded commits, not marked parked in the plan. The cap needs `CLAUDE_CODE_SESSION_ID` and counts only worktrees `bin/worktree` made. |
| `bin/status [--plan <file>]` | Prints a staged plan's status tables from stored readings: its stages, fronts, legs, and each exit count's move. A stage with no stored measure says "not measured". |
| `bin/status --exit <stage> --sweep "<counts>"` | Runs that stage's exit command, the backticked text in its Exit cell, and logs the exit code with the exit sweep's counts by kind. The plan gate takes a stage as done only on a logged 0. It refuses while a report is due, or without the stage's principles review (§D 28). |
| `bin/status --progress [--plan <file>]` | Draws the plan's `## Progress` rows as one table, a bar each. Exits 2 with no rows, or a row it cannot read. |
| `bin/status --machines` | Lists project origins' `wip/*` branches holding commits main lacks. Exits 1 while any. |
| `bin/status --due` | Lists the reports this session still has to handle before its checkout: claimed by it, or routed to its name with no one on it. Exits 1 while any is due. |
| `bin/land [<branch or folder>]` | Lands a worktree's branch on main. A quick check, its own suites and those reading its changes run first (red: not queued). Then one queue is checked and pushed as a batch. A red batch is split by which branch its failed steps cover. |
| `bin/train ready · run --max --min --now --watch --plan · measure --stopped · stop · status · next --rank · claim · unclaim · replanned` | Lands reviewed branches together. |
| `bin/check-lib.sh` | Sourced by `bin/check`, not run: its step helpers and the closing summary. |
| `bin/get [--list] <folder>` | Takes one tool from the toolkit, for someone who wants only it, with every toolkit folder it uses. |
| `bin/closing` | The end-of-work pass: what is left uncommitted, unpushed or behind origin, and the questions no script can answer. |
| `bin/state init <url>` | Shares the reports log and each project's memory between machines through a private git repo. Also `link` (moves this machine's reports log and each project's memory into that repo and links them back), `sync` (`--if-changed`), `clone` and `status`. |
| `bin/report open …` | Files a gap a project found in a toolkit tool, for the toolkit to fix. `bin/report list` shows the open ones. Its other subcommands, `claim · release · hold · route · triage · confirm · close · migrate`, are each said in the header of tools/claude-hooks/reports.mjs. |
| `bin/review` | The periodic independent review, run without the maintainer. |
| `bin/audit <project> [fileKey]` | Runs the session's stages of a project's Figma audit from a Claude session, with no API key. |
| `bin/deploy <project> --public` or `--password` | Publishes a project's built docs site to Cloudflare ([tools/docs-site](../tools/docs-site/README.md)). |
| `bin/set-key [name] [--again]` | macOS only. The one command that writes the toolkit's keys. |
| `bin/relay [--on <host>] <session> <text>` | Messages a Claude Code session on the other machine or under another Claude account, which built-in messaging cannot reach. A one-shot headless session there delivers it. |
| `bin/host-bound` | Not a command: says whether a skill works in one agent host only, from its `**Host:**` line. `install.sh` and the standards check both read it. |
| `bin/keys.conf.example` | Not a command: the `keys.conf` `bin/set-key` starts from, with the format of a line. |

[REFERENCE.md](REFERENCE.md) says what each command does in full.

## Options

| Option | What it does |
|---|---|
| `bin/check --no-fix` | changes nothing. By default the check heals what it safely can. |
| `bin/check --quick` | skips the test suites, save three cheap ones (dependabot, the skills installs) |
| `bin/land --queue` | lists the queue |
| `bin/land --again` | checks once more a commit that was red before, for a red a rerun may pass (a flake) |
| `bin/land --after <sha or subject>` | queues now; it lands after that commit, in the batch carrying it (a subject: the start of one) |
| `bin/get --list` | prints the folders and changes nothing |
| `bin/closing --brief` | prints the open items alone. The session hooks read it. |
| `bin/closing --queue` | prints, as JSON, what was left for later since the last periodic review |
| `bin/closing --judgement <standard>… [--prompt <file>]` | prints those standards' judgement rules, by handle and title. With `--prompt`, only those whose *Reviewed:* names that file. |
| `bin/review --if-owed` | what the daily launch agent passes |
| `bin/review --dry-run` | everything but the agent |
| `bin/review --budget <usd>` | the spending limit, default 20 |
| `bin/audit --target <component>` | scans that component alone; repeatable |
| `bin/audit --file <payload>` | shows what filing the payload would add and close |
| `bin/audit --write` | files it |
| `bin/set-key <name> --again` | hands the saved key on again, after a hand-on that failed (the script's header) |

## Test

Each step of `bin/check` prints how long it took. The full run is long: it runs every test suite, several in Chrome. Run `--quick` while working and the full one before a push; the push hook runs it anyway.

Tests sit beside the commands as `test-<command>.mjs`, and `bin/check` finds them by discovery. [REFERENCE.md](REFERENCE.md#tests) says what each stubs.
