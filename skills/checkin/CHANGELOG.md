# Changelog — checkin

- 1.3.0 (2026-12-17): every plan a thread names is read wherever it lives (the shared plans folder too) and named in that row with its stage, never folded into a count.
- 1.2.0 (2026-12-16): the table's rows are the memory file's threads in its order, none merged, split or added; a plan's items go in its thread's row.
- 1.1.0 (2026-12-05): reads only this session's own memory file and plans (named for it, else the project's one file); several files and no match: names them and asks.
- 1.0.1 (2026-12-02): marked host-bound to Claude Code (skill-standard §A clause L): it reads Claude Code's session memory, hooks and plans.
- 1.0.0 (2026-11-28): the start of a session, the counterpart of /checkout: reads the project's memory whole, checks it against git and the open plans, reports each thread's state and next step with the recommended one first; read-only.
