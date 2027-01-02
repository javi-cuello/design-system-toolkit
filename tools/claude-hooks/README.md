# Claude Code hooks

These hooks make Claude Code follow the toolkit's working loop ([toolkit-standard](../../standards/toolkit-standard.md) §D 13). At a session's start they say what is left open. Before an area's first change, they hand over its rules and wait for its standard to be opened. Most only speak; the gates refuse.

## Status

In use since 2026-10-28 in the toolkit and every registered project. A gate that throws says so and blocks nothing. See [Status and known limits](REFERENCE.md#status-and-known-limits).

## Install

Register these hooks per machine in `~/.claude/settings.json`, and the window ([Compaction](REFERENCE.md#compaction)):

```json
"SessionStart": [{ "hooks": [{ "type": "command", "command": "node ~/Projects/toolkit/tools/claude-hooks/hooks.mjs start", "timeout": 30 }] }],
"Stop": [{ "hooks": [{ "type": "command", "command": "node ~/Projects/toolkit/tools/claude-hooks/hooks.mjs stop", "timeout": 30 }] }],
"UserPromptSubmit": [{ "hooks": [{ "type": "command", "command": "node ~/Projects/toolkit/tools/claude-hooks/hooks.mjs prompt", "timeout": 10 }, { "type": "command", "command": "node ~/Projects/toolkit/tools/claude-hooks/hooks.mjs brief", "timeout": 10 }] }],
"PreToolUse": [{ "matcher": "Edit|Write|MultiEdit|NotebookEdit|Bash|Agent|Task|Skill|Workflow|Read|Grep|Glob|SubagentHandback|SendMessage|ExitWorktree", "hooks": [{ "type": "command", "command": "node ~/Projects/toolkit/tools/claude-hooks/hooks.mjs edit", "timeout": 15 }] },
  { "matcher": "mcp__.*[Ff]ig(ma|jam).*", "hooks": [{ "type": "command", "command": "node ~/Projects/toolkit/tools/claude-hooks/figma-calls.mjs", "timeout": 10 }] }],
"SubagentStop": [{ "hooks": [{ "type": "command", "command": "node ~/Projects/toolkit/tools/claude-hooks/hooks.mjs subagent-stop", "timeout": 10 }] }],
"PreCompact": [{ "hooks": [{ "type": "command", "command": "node ~/Projects/toolkit/tools/claude-hooks/hooks.mjs precompact", "timeout": 10 }] }]
```

```json
"autoCompactWindow": 350000
```

They act only inside the toolkit or a project repo ([Where they act](REFERENCE.md#where-they-act)).

## The plan beside every ask

Prompts carry an open plan's rulings ([The plan brief](REFERENCE.md#the-plan-brief)).

## The gates, for full-size work

Small work meets no gate. Full-size work is measured by the files and lines written since it began whose change is still open. Planned or reviewed work that landed or was pushed leaves the count. The limits are `FILES`, `LINES`, `WIDE` and `WIDE_LINES` in [`gates.mjs`](gates.mjs).

| When | What clears it |
|---|---|
| The edit that makes work full-size | a plan in the state folder |
| A commit naming a knowledge page not read whole | reading every line of it |
| The first write to a component without its knowledge page | opening the page |
| A push or `bin/land` of full-size work | one fresh review, reported; in the toolkit, its two set answers and promised numbers |
| A third review round | `Root cause:` and `Class:` lines; later, `Approach:` |
| A fix brief after round two | a `Class:` line |
| The end of reviewed work | the plan updated with its end lines |

Each gate in full: [Full-size work](REFERENCE.md#full-size-work).

Every stop checks, once each:

- a memory file the session wrote that breaks toolkit-standard §D 25 (`tools/memory-check`)
- [the session's uncommitted files](REFERENCE.md#the-sessions-own-edits-committed-before-a-turn-ends)
- with a built docs site, the turn's code, through [the system's checker](REFERENCE.md#the-systems-checker-at-the-end-of-a-turn)
- what the turn leaves open, named once under `Open:` with its blocker ([the turn's last message](REFERENCE.md#the-turns-last-message))

## Reports from projects

A project session reports a toolkit tool's gap, never working around it in its own code (toolkit-standard §D 8). A toolkit session reports a gap in a path another session owns the same way.

```sh
bin/report open --where tools/parity/diff.mjs:40 --repro "<command>" --expected "…" --actual "…" --impact wrong
```

| Step | Who | Command |
|---|---|---|
| Report the gap | the project | `bin/report open …` |
| Take it up | the toolkit session it is routed to | `bin/report claim <id>` |
| Wait for a later stage | that session | `bin/report hold <id> --why "stage S3: …" --proven "<command> → <what it printed>"` |
| Fix it with a test | that session | a `Report: <id>` trailer, landed |
| Rerun the repro | the project | `bin/report confirm <id>` |
| Hand a report to another session | the session it is routed to | `bin/report route <id> <session>` |
| Before a checkout or a stage exit | every session | `bin/status --due`; `--exit` refuses with no closed list, a listed report open, or no review |

A report on a file that already has one asks: `--same <id>` joins it, `--new` opens another. The rest: [`reports.mjs`](reports.mjs)'s header.

A project's start says, once, each reading a land moved in it on purpose: a `Reading:` trailer naming its alias.

## Switches

| Variable | Turns off |
|---|---|
| `TOOLKIT_GATES=off` | the gates and the stop's checks |
| `TOOLKIT_VALIDATE=off` | the system's checker |
| `TOOLKIT_LOOSE=off` | the message check |
| `TOOLKIT_RULES=off` | the rule list `edit` hands over |
| `TOOLKIT_WORKTREES=off` | the worktree rule in the main checkout |

`TOOLKIT_STATE_DIR` moves the state folder from `~/.claude/toolkit-state/`.

## What is in the folder

| File | Job |
|---|---|
| `hooks.mjs` | the entry point: `start`, `stop`, `prompt`, `edit` and `subagent-stop` |
| `gates.mjs` | the plan, review, push and feedback gates |
| `moves.mjs` | `moves:` numbers and the review's answers (§D 13) |
| `economy.mjs` | token rules and advice (§D 28) |
| `progress.mjs` | the progress table (§D 28) |
| `deadline.mjs` | ends a subagent's `agent:` minutes |
| `ended-read.mjs` | has an ended command's output read first |
| `events.mjs` | failures the Stop hook reads |
| `refusals.mjs` | gate cost, ranked by `bin/review` (§D 28) |
| `standards-read.mjs` | which rules govern a file |
| `opened.mjs` | what a session has read |
| `heredoc.mjs` | where a here-doc ends |
| `knowledge-read.mjs`, `facts-read.mjs` | commit gates: unread knowledge pages, facts |
| `rules-read.mjs` | the `Rules:` and amend gate |
| `stop-items.mjs` | hands each open item over once |
| `owners.mjs` | which session owns a path or commit |
| `figma-calls.mjs` | asks before a connector writes in Figma |
| `figma-bridge-tools.mjs` | records the bridge's tools for it |
| `validate-turn.mjs` | the system's checker, at stops |
| `state-dir.mjs` | where plans and gate state live |
| `stages.mjs` | a staged plan's stage table, current stage, logged exits and order (`stageOrder`) |
| `impact.mjs` | who reads the files a change touches |
| `reports.mjs` | the reports projects file (`bin/report`) |
| `state.mjs` | the reports log and each project's memory, shared between machines through a private git repo (`bin/state`) |
| `clear-prune.mjs` | keeps one session per name: other idle copies of a name, and stubs with no message, go to the Trash |
| `gates-bench.mjs`, `hook-answers.mjs` | what suites share |
| `loose-ends.mjs`, `loose-ends-history.mjs`, `ran-or-said.mjs`, `said-text.mjs`, `rulings.mjs` | loose ends in changes and messages |
| `token-measure.mjs` | token use before vs after (`--before`, `--after`, `--project`) |

Each file's full job is under [What each file does](REFERENCE.md#what-each-file-does). For a plan's Claims, list who reads the touched files:

```sh
node tools/claude-hooks/impact.mjs <file>...
node tools/claude-hooks/loose-ends.mjs --check [--base origin/main]   # bin/check's step: what this branch adds
node tools/claude-hooks/loose-ends.mjs --all                           # bin/check's full run: the whole tree (--count: how many)
node tools/claude-hooks/loose-ends.mjs --messages <git range>       # messages-check.sh's: deferrals and shortcuts in messages
node tools/claude-hooks/loose-ends-history.mjs --replay --since <date> [--ref main] [--repo <dir>] --bench
```

## How it fits

- [REFERENCE.md](REFERENCE.md) holds the detail: each gate, the stop checks and the known limits.
- [tools/skill-evals](../skill-evals/README.md) runs with the gates off, since an eval measures a skill, not the process.
- [tools/system-mcp](../system-mcp/README.md) owns the checker the stop runs.

## Test

```sh
node tools/claude-hooks/test-hooks.mjs
node tools/claude-hooks/test-deadline.mjs
node tools/claude-hooks/test-ended-read.mjs
node tools/claude-hooks/test-hooks-loop.mjs
node tools/claude-hooks/test-standards-read.mjs
node tools/claude-hooks/test-stop-items.mjs
node tools/claude-hooks/test-validate-turn.mjs
node tools/claude-hooks/test-gates.mjs
node tools/claude-hooks/test-shell-writes.mjs
node tools/claude-hooks/test-answers.mjs
node tools/claude-hooks/test-landed-size.mjs
node tools/claude-hooks/test-stages.mjs
node tools/claude-hooks/test-plan-text.mjs
node tools/claude-hooks/test-economy.mjs
node tools/claude-hooks/test-knowledge-read.mjs
node tools/claude-hooks/test-facts-read.mjs
node tools/claude-hooks/test-opened.mjs
node tools/claude-hooks/test-rules-read.mjs
node tools/claude-hooks/test-reports.mjs
node tools/claude-hooks/test-state.mjs
node tools/claude-hooks/test-loose-ends.mjs
node tools/claude-hooks/test-ran-or-said.mjs
```

`test-hooks-loop.mjs` runs the whole loop end to end. See [The end-to-end test](REFERENCE.md#the-end-to-end-test).
