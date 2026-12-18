# Claude Code hooks

These hooks make Claude Code follow the toolkit's working loop ([toolkit-standard](../../standards/toolkit-standard.md) §D 13). At a session's start they say what is left open. Before an area's first change, they hand over its rules and wait for its standard to be opened. Most only speak to the session; the gates refuse.

## Status

In use since 2026-10-28 in the toolkit and every registered project. A gate that throws says so and blocks nothing. The known limits are under [Status and known limits](REFERENCE.md#status-and-known-limits).

## Install

Register these hooks per machine in `~/.claude/settings.json`, and the window ([Compaction](REFERENCE.md#compaction)):

```json
"SessionStart": [{ "hooks": [{ "type": "command", "command": "node ~/Projects/toolkit/tools/claude-hooks/hooks.mjs start", "timeout": 30 }] }],
"Stop": [{ "hooks": [{ "type": "command", "command": "node ~/Projects/toolkit/tools/claude-hooks/hooks.mjs stop", "timeout": 30 }] }],
"UserPromptSubmit": [{ "hooks": [{ "type": "command", "command": "node ~/Projects/toolkit/tools/claude-hooks/hooks.mjs prompt", "timeout": 10 }, { "type": "command", "command": "node ~/Projects/toolkit/tools/claude-hooks/hooks.mjs brief", "timeout": 10 }] }],
"PreToolUse": [{ "matcher": "Edit|Write|MultiEdit|NotebookEdit|Bash|Agent|Task|Skill|Workflow|Read|Grep|Glob|SubagentHandback|SendMessage", "hooks": [{ "type": "command", "command": "node ~/Projects/toolkit/tools/claude-hooks/hooks.mjs edit", "timeout": 15 }] }],
"SubagentStop": [{ "hooks": [{ "type": "command", "command": "node ~/Projects/toolkit/tools/claude-hooks/hooks.mjs subagent-stop", "timeout": 10 }] }],
"PreCompact": [{ "hooks": [{ "type": "command", "command": "node ~/Projects/toolkit/tools/claude-hooks/hooks.mjs precompact", "timeout": 10 }] }]
```

```json
"autoCompactWindow": 200000
```

They act only inside the toolkit or a project repo ([Where they act](REFERENCE.md#where-they-act)).

## The plan beside every ask

While a session's plan is open (no `Status: done`), every prompt carries the plan's agreed method and the person's rulings, so a mid-run ask is checked against them, not answered from chat alone. That is the Aim's lines that open with `method`, `execution`, `exits` or `success` and a colon or bracket, and each ruling of the Rulings section in the plan's head. They are kept whole, within `PROMPT_PLAN_CHARS` (9,000 characters, about 2.3k tokens), under Claude Code's 10,000 characters a hook string, past which the hook's text is filed away behind a 2,000-character preview. The brief is its own UserPromptSubmit entry (`hooks.mjs brief`), apart from the closing pass's open items (`hooks.mjs prompt`), because the limit is per string: each gets the whole room. The items keep within `OPEN_ITEMS_CHARS` (9,000), the newest whole and the older counted and held for the next prompt; a start says when the `brief` entry is missing. The Aim goes first, then the newest rulings, and what is left out is named. They come headed by one line: check the ask against these, and name the ruling or Aim line it falls under, or say it is new (`planBrief` in [`gates.mjs`](gates.mjs)). They go whole once a context and again whenever they change; an unchanged repeat is that line alone, pointing back (`planBriefAgain`), and each session start, a compaction's included, sends them whole again. A scheduled prompt, such as a sweep, carries them too, since it acts on the plan. A machine notice, such as a task's result or an agent's message, does not (`machinePrompt`): it is a result, not an ask.

## The gates, for full-size work

Small work committed as it goes meets no gate. Full-size work is measured by the files and lines written since the work began whose change is still open. Planned or reviewed work that landed or was pushed leaves the count. The limits are `FILES`, `LINES`, `WIDE` and `WIDE_LINES` in [`gates.mjs`](gates.mjs).

| When | What clears it |
|---|---|
| The edit that makes work full-size | a plan in the state folder |
| A commit naming a knowledge page not read whole | reading every line of it |
| The first write to a component without its knowledge page | opening the page |
| A push or `bin/land` of full-size work (tests not counted) | one fresh review of the batch, reported |
| A third review round of one worktree | a `Root cause:` line in its prompt |
| The end of reviewed work | the plan updated with its end lines |

Each gate in full: [Full-size work](REFERENCE.md#full-size-work).

At every stop the hooks check four more things, each blocking the turn once. First, a memory file the session wrote that breaks toolkit-standard §D 25 (`tools/memory-check`).

Second, the session's uncommitted files. See [The session's own edits](REFERENCE.md#the-sessions-own-edits-committed-before-a-turn-ends). Third, in a project with a built docs site, the turn's code goes through the system's checker. See [The system's checker](REFERENCE.md#the-systems-checker-at-the-end-of-a-turn).

Fourth, a writing turn ends with an `Open:` line, held against what the session left. See [The turn's last message](REFERENCE.md#the-turns-last-message).

## Reports from projects

A project session reports a gap it finds in a toolkit tool, never working around it in its own code (toolkit-standard §D 8). A toolkit session reports a gap in a path another session owns the same way.

```sh
bin/report open --where tools/parity/diff.mjs:40 --repro "<command>" --expected "…" --actual "…" --impact wrong
```

| Step | Who | Command |
|---|---|---|
| Report the gap | the project | `bin/report open …` |
| Take it up | the toolkit session it is routed to | `bin/report claim <id>` |
| Wait on another session | that session | `bin/report hold <id> --why "…"` |
| Fix it with a test | that session | a `Report: <id>` trailer, landed |
| Rerun the repro | the project | `bin/report confirm <id>` |
| Hand a report to another session | the session it is routed to | `bin/report route <id> <session>` |
| Before a checkout or a stage exit | every session | `bin/status --due`; `--exit` refuses while any is due |

The tool is read from the file. The Stop hook leaves a held claim alone for a day. A report on a file that already has one asks which it is: `--same <id>` joins it, `--new` opens another. The session start lists what waits on each side, and `bin/closing` counts it. The header of [`reports.mjs`](reports.mjs) has the rest.

A project's start also says, once, each reading a land moved in it on purpose: a `Reading:` trailer naming its alias.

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
| `economy.mjs` | the token rules and advice (§D 28 Tokens) |
| `standards-read.mjs` | which rules govern a file |
| `opened.mjs` | what a session has read |
| `knowledge-read.mjs` | the commit gate for unread knowledge pages |
| `rules-read.mjs` | the `Rules:` commit gate |
| `stop-items.mjs` | hands each open item over once |
| `owners.mjs` | which session owns a path or commit |
| `validate-turn.mjs` | the system's checker at a stop |
| `state-dir.mjs` | where plans and gate state live |
| `stages.mjs` | a staged plan's stage table, current stage, logged exits and order (`stageOrder`: what each unblocks, then impact for size) |
| `impact.mjs` | who reads the files a change touches |
| `reports.mjs` | the reports projects file for the toolkit to fix (`bin/report`) |
| `state.mjs` | the reports log and each project's memory, shared between machines through a private git repo (`bin/state`) |
| `clear-prune.mjs` | keeps one session per name: other idle copies of a name, and stubs with no message, go to the Trash |
| `loose-ends.mjs` | loose ends: a change's, a message's, a session's |
| `token-measure.mjs` | token use before vs after (`--before`, `--after`, `--project`) |

Each file's full job is under [What each file does](REFERENCE.md#what-each-file-does). A plan's Claims weigh who reads the touched files; this command lists them:

```sh
node tools/claude-hooks/impact.mjs <file>...
node tools/claude-hooks/loose-ends.mjs --check [--base origin/main]   # bin/check's step: what this branch adds
node tools/claude-hooks/loose-ends.mjs --all                           # bin/check's full run: the whole tree
node tools/claude-hooks/loose-ends.mjs --messages <git range>       # messages-check.sh's: deferrals in commit messages
node tools/claude-hooks/loose-ends.mjs --replay --since <date> [--ref main] [--repo <dir>] --bench
```

## How it fits

- [REFERENCE.md](REFERENCE.md) holds the detail: each gate, the stop checks and the known limits.
- [tools/skill-evals](../skill-evals/README.md) runs with the gates off, since an eval measures a skill, not the process.
- [tools/system-mcp](../system-mcp/README.md) owns the checker the stop runs.

## Test

```sh
node tools/claude-hooks/test-hooks.mjs
node tools/claude-hooks/test-standards-read.mjs
node tools/claude-hooks/test-stop-items.mjs
node tools/claude-hooks/test-validate-turn.mjs
node tools/claude-hooks/test-gates.mjs
node tools/claude-hooks/test-economy.mjs
node tools/claude-hooks/test-knowledge-read.mjs
node tools/claude-hooks/test-opened.mjs
node tools/claude-hooks/test-rules-read.mjs
node tools/claude-hooks/test-reports.mjs
node tools/claude-hooks/test-state.mjs
node tools/claude-hooks/test-loose-ends.mjs
```

`test-hooks.mjs` runs the whole loop end to end. See [The end-to-end test](REFERENCE.md#the-end-to-end-test).
