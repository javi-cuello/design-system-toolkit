# Changelog — checkout

- 2.6.2 (2026-12-24): step 1 holds a report only for a stage still to run, with its repro as run today (toolkit-standard §D 8 2.133.0).
- 2.6.1 (2026-12-17): step 2 names the project's one memory file, `project-state.md` (toolkit-standard §D 25 2.96.0).
- 2.6.0 (2026-12-16): step 2 keeps the memory file current: a section says where its thread stands now, never an entry per /clear; done and pointer-only threads are deleted; the user's and parked items each one section; newest first. C11 added.
- 2.5.0 (2026-12-10): step 1 runs `bin/status --due` and handles each report it lists before closing (toolkit-standard §D 8 2.74.0): reports routed to a session sat 8 days after /clears. C10 added.
- 2.4.0 (2026-12-04): step 2 folds into the memory file named for this session where the folder keeps one (toolkit-standard §D 25 2.63.0). C9 added.
- 2.3.2 (2026-12-04): a ruling goes to the project's decisions.md, not the context document (report 76a11917).
- 2.3.1 (2026-12-02): marked host-bound to Claude Code (skill-standard §A clause L): it closes Claude Code sessions, their memory and plans.
- 2.3.0 (2026-12-02): step 1 prunes this session's own older copies (`sessions.mjs --own`): the `/clear` the report asks for left one under the same name, and only `--prune` removed it. C8 added.
- 2.2.0 (2026-11-28): `--prune` also deletes older copies of a session name (a `/clear` keeps the name), keeping the newest; folded first like any stale session.
- 2.1.0 (2026-11-27): `/checkout --prune` (step 3, before the memory check) lists the project's sessions, folds each stale one's open items, then prunes; the default is unchanged. C3 and C4 live again, for that mode.
- 2.0.0 (2026-11-27): this session only: step 1 acts on its own items; the memory check reads its project's folder; session pruning and unregistered worktrees dropped. C3, C4 retired; C6 added.
- 1.1.0 (2026-11-26): step 2 sends how the user likes to work to CLAUDE.md, never memory (§D 25 2.52.0); the report ends by asking for /clear.
- 1.0.0 (2026-11-26): the end-of-session housekeeping: bin/closing, the session folded into memory, every memory folder checked (§D 25), stale side sessions folded and pruned, worktrees and the plan settled.
