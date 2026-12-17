# Memory check

Claude Code keeps a memory folder and session transcripts for each project, under `~/.claude/projects/<folder>/`. Nothing else in the toolkit checks them. This folder holds the memory folders to one shape, toolkit-standard §D 25. It also lists a project's sessions and, with `--prune`, deletes the stale side ones, for `/checkout --prune`.

## Use

```sh
node tools/memory-check/check.mjs [--root <dir>] [--today YYYY-MM-DD]
node tools/memory-check/sessions.mjs [--folder <dir>] [--keep <session id>] [--own] [--prune]
```

`check.mjs` checks every memory folder and prints one line per finding. It exits 1 on any error. A dated section past its age is a warning: re-check it, nothing refuses it. So is a missing path: one in backticks, absolute or under `~/`, two folders deep. It names a plan or file that moved or went, or one only the other machine holds.

`sessions.mjs` lists a project's sessions: named or not, live or not, and their age. With `--prune` it deletes the side sessions: unnamed, not live, older than a week. It also deletes older copies of a name, which a `/clear` leaves, so each main session needs a name of its own. It never deletes the current session, the newest of a name, a live one or a memory file.

A session writes its exit records (cost and data-flow lines) when it ends. So a pruned or cleared transcript can come back holding only those lines. Such a stub goes at any age unless it is open, with `--own` too, and so does an unnamed headless run's (`claude -p`), which no person resumes.

A plain `/checkout` passes `--own`, which narrows `sessions.mjs` to the `--keep` session's older copies of its own name.

The Stop hook calls `checkWritten()`. When a session writes a memory file into a folder that breaks the standard, the hook blocks the stop once with the findings.

| File | What it is |
|---|---|
| `check.mjs` | the memory check, and `checkWritten()` for the Stop hook |
| `limits.json` | the values it checks against, with where each comes from |
| `sessions.mjs` | the session lister and pruner |
| `test-check.mjs`, `test-sessions.mjs` | the tests, over throwaway folders |
