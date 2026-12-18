# History — toolkit-standard

Parts A and B moved to skill-standard in 2.0.0; a citation of the old form resolves through this map.

| Was | Now |
|---|---|
| toolkit-standard §A | skill-standard §A |
| toolkit-standard §B | skill-standard §B |

- 2.100.2 (2026-12-18): §D 28 Tokens: the closing pass's items in a prompt keep within `OPEN_ITEMS_CHARS`, the newest whole and the older held for the next prompt.
- 2.100.1 (2026-12-18): §D 28 Tokens: the plan's brief and the closing pass's items share `PROMPT_PLAN_CHARS` (9,000), under Claude Code's 10,000-character hook limit; its evidence written.
- 2.100.0 (2026-12-18): §D 28 Tokens: an open plan's Aim method lines and Rulings go with every prompt, whole once a context and on each change, within `PROMPT_PLAN_CHARS` (`planBrief`).
- 2.99.0 (2026-12-18): §D 28: a measured stage runs its mechanics first, then its details, each cause ranked by the exit units it completes; `eval.mjs --mechanisms` prints each project's phase; the phase is each project's, one component on two legs is one unit.
- 2.98.0 (2026-12-18): §D 28 Tokens: before a compaction the main session saves its rulings and lessons to its plan and prunes it (`saveAsk`, at `SAVE_AT`; plan size against `PLAN_LINES`); the start after it reads those sections first.
- 2.97.0 (2026-12-18): §D 8: a report says its impact (blocks, wrong, slow or minor) and may name the work it blocks; open reports rank by it (the user's ruling).
- 2.96.0 (2026-12-17): §D 25: a project's one memory file is `project-state.md`; the memory check refuses another name outside the toolkit's own folder.
- 2.95.0 (2026-12-17): §D 28 Tokens: a full context compacts at 200k and carries on (`autoCompactWindow`, a PreCompact hook, a resuming start); the 200k stop and its /clear hand-off are gone.
- 2.94.1 (2026-12-17): §D 23's Open: line: figma-file-diff's style values are generated (its 1.8.0); a non-English description language waits on a project that names one.
- 2.94.0 (2026-12-17): §D 28: open work bigger than a fix in a plan stage with an estimate (a report needs none), every plan an `Owner:`; the plans folder (`plans/` in the shared state repo) and ~/Projects/temp are toolkit-general's; `bin/closing` says what is owed.
- 2.93.0 (2026-12-16): §D 28 Tokens: the /clear nudges (contextAdvice, clearPrep) fire at `CLEAR_CONTEXT`, 200k tokens added, once per crossing; was 100k (`LONG_CONTEXT`, which stays the agents' resume line). The maintainer's ruling: "Once, at 200k".
- 2.92.2 (2026-12-16): rules 27 and 28 cite their cases by their current names; check-standards now reads every string of a cited list, which found them. No requirement changed.
- 2.92.1 (2026-12-16): §D 0's *Checked* cites the wip-branch guard by its new name ("no toolkit path pushes a wip branch or advises one"): it walks every tracked file now, not bin/ and tools/ alone, and a push to `HEAD:wip/x` counts.
- 2.92.0 (2026-12-16): §D 0 and §D 13's Push row: a project's push to `wip/*` is checked like any branch, a stranded main is said and never parked on `wip/<host>`, no toolkit path makes or advises a wip branch, and `bin/status --machines` lists one left on a project's origin (PS6).
- 2.91.0 (2026-12-16): §D 28 a stage's exit checks the state now, never a time window; a watch over days goes to the periodic review.
- 2.90.0 (2026-12-16): §D 28 Tokens: LONG_CONTEXT counts what a session added since its first request (contextGrowth), not the whole context; a whole Read past READ_LINES advised once a session (readAdvice); idle MCP servers offered to be switched off for the project (mcpOff).
- 2.89.0 (2026-12-15): §D 28 a stage made current is re-validated (aim, needs, exit and a fresh before, size, moved; holds or adjusted) with a Tokens plan before its first full-size edit; plan gate and bin/status.
- 2.88.0 (2026-12-15): §D 28 Tokens: a session past LONG_CONTEXT stops once per crossing to hand off for a /clear (economy.mjs clearPrep), ending on Open: and Needed from you:; the start from that /clear reads it back (clearResume).
- 2.87.0 (2026-12-15): §D 10 a gap is settled only after external research, its source cited: a URL, a test or probe path, a figma-fact (loose-ends.mjs unresearched: Stop, hand-back, plan gate, `bin/status --exit`); §D 28's sweep counts one without it a hack.
- 2.86.0 (2026-12-15): §D 28 Tokens: an agent call that names no model is refused (economy.mjs agentModel); advice alone left a day's twenty agents on the session's model.
- 2.84.0 (2026-12-15): §D 28 the Aim is the end state in the world; stages general, projects their references; one numbering S0, S1… in run order, enforced by stages.mjs numberingGaps.
- 2.83.0 (2026-12-15): §D 28 Tokens: a model and effort per agent, fan-out only for breadth, long logs trimmed, one script over many reads, a long session cleared, a lean CLAUDE.md, idle MCP servers named; economy.mjs and check.sh [CL].
- 2.82.0 (2026-12-15): §D 0 a section of the standard opened before an area's first change, a `Rules:` trailer on toolkit commits, rule lists to the push's review; §D 21 `Knowledge:` on toolkit interface commits.
- 2.81.0 (2026-12-15): §D 28 Tokens: an agent's report is at most 15 lines; a mechanical follow-up never resumes a long-context agent; enforced by economy.mjs at SubagentHandback, SubagentStop and SendMessage.
- 2.80.0 (2026-12-14): §D 10 nothing loose, hacked or unsaid at every size, a reply owed included; loose-ends.mjs owns its kinds, read at Stop, bin/check and a project's check; cited from §D 13 Close and §D 28 done.
- 2.79.0 (2026-12-13): §D 14: a probe's result goes to `figma-facts.json` the moment it is found, by whatever tool probed it, and code cites it as `figma-fact:<id>`, never restating it in a comment.
- 2.78.0 (2026-12-13): §D 28: stages ordered by what they unblock, then Impact ÷ Size (Needs, Unblocks, Impact, Size; Backlog stages may be needed); the current stage is the top-ranked unblocked one or an `order` Deviation says why.
- 2.77.0 (2026-12-11): §D 29 A run leaves none of its kept data in a file it does not own, Checked by test-mcp (the screens cloud run clears what it kept, after success and failure).
- 2.76.0 (2026-12-10): §D 13 Checked: a project's commits unpushed for an hour park themselves on origin's `wip/<host>` at a stop, and closing names another machine's parked work (report a842a9c4).
- 2.75.0 (2026-12-10): §D 13 Checked and the Push row: a project's push to `wip/*` is not checked (storage; main still is, and a wip branch reaches it only by a checked push); closing says a main behind or diverged from origin, fetched every ten minutes (report 08622fea).
- 2.74.0 (2026-12-10): §D 8: before its checkout and a stage's exit, a session runs `bin/status --due` and handles each report it lists; `bin/status --exit` refuses while any is due.
- 2.73.0 (2026-12-08): §D 21: a research article, the toolkit's own included, is never a knowledge item's evidence; the page cites the article's primary sources, and check-standards refuses an article cited by link, path, file name, as "the research article" or as "the toolkit's … research".
- 2.72.0 (2026-12-06): §D 0 question 2: a check dodged (code reshaped so it no longer sees it) is a finding like one loosened; a red is fixed at its cause; a piece called done with part unbuilt is one too.
- 2.71.0 (2026-12-05): §28: the exit sweep's kinds gain a waiver naming the closing stage (refused by `bin/status --exit`), an unlisted file, a flaky test, a stale README; counts by kind on the exit's log line; every per-batch review asked for them.
- 2.70.0 (2026-12-05): §8: a toolkit session files a gap in another session's path with `bin/report open`, as the reporter `toolkit`, done once settled (round-trip's report: such gaps travelled as untracked messages). The user agreed.
- 2.69.1 (2026-12-05): §28: a plan's head counts non-blank lines (round-trip's trial: one success line pushed a head to 81).
- 2.69.0 (2026-12-05): §28 owns the plan's contents: a piece's card is five sections (Aim, Goal, Measure, Claims, Budget), nothing a tool knows pasted; a plan of stages adds a success line. §13 points to it. Maintainer-decreed.
- 2.68.0 (2026-12-05): §28 top-down: the Aim one plain outcome, each stage a goal and a measure (the stage table's Goal and Measure columns, checked), a piece's Measure its stage's goal moved, status in plain words.
- 2.67.0 (2026-12-05): §28: work in three tiers by measure (fix, piece, plan); a Budget's appetite line, a close's outcome line, stages ahead hold an exit command, a staged plan's head at most 80 lines.
- 2.66.0 (2026-12-05): §5 keeps only "Figma is read once"; the source-of-truth rule is §27, with the fallback where nothing can hold a contract (read as Figma, said once, nothing behind).
- 2.65.0 (2026-12-05): the contract is the default source of truth; Figma is the source only where a project's context document rules it (`library.source` "figma"). Maintainer-decreed.
- 2.64.1 (2026-12-05): §D 21: no review ledger, the KB changes too fast; `kb-restated.mjs` fails a `required` item naming no owner, and the 14-day review reads changed lines for a restated rule. Maintainer-decreed.
- 2.64.0 (2026-12-04): §D 21: a page restates no rule; a `required` item carries a pointer (spec, rule handle or clause link) and a tool lists each line that may restate one (`kb-restated.mjs`), reviewed once into a ledger. Maintainer-decreed.
- 2.63.0 (2026-12-04): §D 25: the toolkit's standing sessions keep one memory file each, named for the session and written by it alone. Maintainer-decreed.
- 2.62.0 (2026-12-04): §D 10: a tool's coverage comes from a general source by a script with a guard, never from the projects met; a test asserts on the tool's result. Maintainer-decreed.
- 2.61.0 (2026-12-04): §D 12: a project's decisions (the rulings log, open items, working notes) move from the context document's §6–§8 to `decisions.md` beside it; the context document keeps setup and settings. Readers read both while projects move (report 76a11917).
- 2.60.0 (2026-12-04): §D 21 Facts a tool reads: each component page holds one `kb-facts` block, each accessibility item a frozen id, read through `tools/shared/kb-facts.mjs` and held by its test.
- 2.59.1 (2026-12-03): §D 13 Plan: full-size is sized on the session's open work only; a file a plan covered or a review cleared drops out once its change landed or was pushed (`openWork` in `gates.mjs`). A day's landed work had made every small piece in a new worktree ask for a plan and a check.
- 2.59.0 (2026-12-03): §D 13 Review: owed once per batch, at the push or `bin/land`, sized by risk (test files not counted, committed unpushed work counted); a turn's end no longer demands one. Maintainer-decreed: three review rounds on one branch in a day.
- 2.58.0 (2026-12-02): §D 26: agent-agnostic by construction; what the toolkit hands an agent works in any agent, checked for skills by `check.sh` [L] (skill-standard §A clause L). §D 26's check also reads each plugin's files.
- 2.57.0 (2026-12-02): §D 8 becomes "a project reports, the toolkit fixes" (`bin/report`); §D 2, §D 13's Learn row, §D 14: report a mechanic, never work around it; §D 6: names match inside identifiers.
- 2.56.0 (2026-12-02): §D 14: a ruling decides only what is open to choice; a tool's deterministic behaviour is a probed fact the compare follows, never a ruling.
- 2.55.0 (2026-12-01): §D 13's review row: the review that opens a worktree's third round (the tree changed since each) is refused, uncounted, until its prompt has a `Root cause:` line; after four rounds of patches on one fix.
- 2.54.0 (2026-11-27): §D 25: stale side sessions are folded and pruned by `/checkout --prune`, at the user's request.
- 2.53.0 (2026-11-27): §D 25: `/checkout` covers its own session only, at the user's request; stale side sessions are pruned by `sessions.mjs --prune` when the user asks, no longer by checkout. A loosening: nothing prunes them unasked now.
- 2.52.0 (2026-11-26): §D 25: no rule is memory (no feedback type, no Why/How-to-apply pair, no line opening Never, Always, Don't, Do not or Must), and every section of a project file is dated state; memory-check refuses both.
- 2.51.0 (2026-11-26): §D 13's review row: every Medium and Low is fixed on the way or named under *Open:* with its blocker, moved from memory; the review gate's message says so.
- 2.50.0 (2026-11-26): §D 25 added: memory is one file per project in one shape (index, frontmatter, size, dated state), holding only what has no other home; side sessions pruned by /checkout; checked by tools/memory-check and the Stop hook.
- 2.49.0 (2026-11-24): §D 21: a sample or demonstration file (a tool vendor's example design system, such as Figma's Simple Design System) is never evidence; only systems a product ships count.
- 2.48.1 (2026-11-21): §D 22: a skill is no longer exempt; its SKILL.md is held to these numbers by skill-standard §A clause I.
- 2.48.0 (2026-11-20): §D 21: a commit's `Knowledge:` trailer names only pages the session read whole; the edit hook refuses one that names a page read in part or not at all.
- 2.47.0 (2026-11-20): §D 13's Plan row: where the Aim lists an agreed method, each piece ticks every term of it under Method and a Course review zooms out every third piece or day; the plan gate refuses the edit until both are there.
- 2.46.0 (2026-11-20): §D 13's Close row: a turn that leaves the session's own edits uncommitted is blocked once by the Stop hook, never on another session's paths.
- 2.45.1 (2026-11-19): §D 21 cites figma-standard rule 56 for the shape that mirrors the code, split from rule 21. No rule changes.
- 2.45.0 (2026-11-19): §D 17 takes figma-standard rule 16: a token alias graph is never transcribed into a document, only its tier policy; reviewed whenever a document about tokens changes.
- 2.44.0 (2026-11-19): §D 21, a page reports what kits ship and never picks for preference; the alignment pick moved to figma-standard rule 21; a departure is advised and decided per case.
- 2.43.0 (2026-11-19): §D 21, where kits differ a page recommends the one whose Figma build mirrors its code; asked what the KB says, an agent answers from its pages alone.
- 2.42.0 (2026-11-16): §D 21, the knowledge base is external, evidenced knowledge; a convention with no evidence outside the toolkit is a house rule in the standard that owns its subject, and the page cites it.
- 2.41.0 (2026-11-16): §D 21: evidence and how-to only, no toolkit reasoning; `weak` is the research queue, never acted on; restated rules cut; a house rule wrong on the facts is fixed, a departure by choice shown to every reader.
- 2.40.0 (2026-11-16): §D 21: the edit hook refuses the first write to a component once until its knowledge page has been opened; eval transcripts showed 3 of 41 runs opening any page the hook named.
- 2.39.0 (2026-11-16): §D 21: a component page holds an **Alignment with code** section (structure, mapping, states, differences) between In Figma and In code; the mapping table moves there from In code; component research covers it by default.
- 2.38.0 (2026-11-16): §D 21: a component has one knowledge page, `knowledge/ui/components/<name>.md`, in one shape (Overview, topic sections, In Figma, In code); its sections move out of the pattern pages, and `check-standards` holds the shape.
- 2.37.0 (2026-11-16): §D 0 question 4: a cache that skips unchanged work hashes every input its reader touches, shared ones included, and a probe shows it selective; three reviews of the self leg's fingerprint each found an input it missed (token ties across the library, house settings, fonts).
- 2.36.0 (2026-11-14): §D 13: a plan holds an Aim and outlives its pieces: each ends with `after:` and `course:` in it, archived only at `Status: done`; new sessions see open plans.
- 2.35.0 (2026-11-14): §D 13: a full-size plan holds a Measure, its goal measured end to end before any part is built (`before:`), and the work ends on a `Measure:` line, before → after; `gates.mjs` refuses the plan and the close without them.
- 2.34.0 (2026-11-14): §D 21: a source more than three years old on a fast-moving subject drops a weight a level, and drops add up; research articles weigh each section's advice on the same scale, which keeps one owner.
- 2.33.0 (2026-11-13): §D 6: no tracked file, research/ included, names a customer, private project or person, or carries an email, a home path or a private session's words; `bin/check` adds `personal-info.mjs` and reads file names with spaces.
- 2.32.0 (2026-11-12): §D 11: the periodic review lands its own work, through a fresh read-only reviewer, `bin/check` on the merge and the push hook; a hold lands nothing and reaches the next run.
- 2.31.1 (2026-11-12): §D 21: an item that goes past a rule it builds on cites it "(beyond <the rule>)", which sets no weight; a rule cited for one part weighs that part only. 14 items use it.
- 2.31.0 (2026-11-12): §D 11: the review runs without the maintainer (`bin/review`, a daily launch agent acting when one is owed) on a branch it never merges; `bin/closing --queue` computes what was left for later; the next session merges it with the trailer.
- 2.30.2 (2026-11-11): §D 12: the product file's template is figma-context-capture's, which now keeps the project's documents.
- 2.30.1 (2026-11-11): §D 12: the product file's template is figma-prototype's, split from frontend-build.
- 2.30.0 (2026-11-11): §D 21: a weak item a decision rests on is researched before it is leaned on again, by any reader; §D 0 question 13 asks it at every closing. 438 uncited required items: 351 cited, 87 lowered.
- 2.29.0 (2026-11-11): §D 21: a claim citing another toolkit page takes that item's weight (the section's lowest when no one item); only a bare "see X" line is weak. A blind re-weigh of 100 items agreed on 58 exactly, 84 within a level.
- 2.28.0 (2026-11-11): §D 22: prose restating what another file owns is held to it — commands, script lists and registered values by restated.mjs; guides citing a changed rule named by the Docs gate.
- 2.27.0 (2026-11-11): §D 21: every knowledge item carries a weight (required, strong, moderate, weak, contested) set by its evidence, each saying what an agent does; check-standards refuses an unweighed item.
- 2.26.1 (2026-11-11): §D 12: the one home is the project's folder, a file per kind of fact, and *Why:* says so; both *Checked:* pairs verified; the eval row says when git voids a run; records 2779f564's unbumped "another document".
- 2.26.0 (2026-11-11): §D 12: a project's guidance pages, `guidance/<topic>.md`, hold only what differs from the knowledge page they build on, and outrank it.
- 2.25.0 (2026-11-11): §D 12: the context document's §6 is a project's one decision log (library, product, pattern, screen, by Scope); the product file, now `product-context.md`, holds no decisions; every piece but the context document is optional and a reader skips what is absent.
- 2.24.0 (2026-11-11): §D 12: a project's `product.md` beside its context document holds the product and its decisions; library rulings stay in §6.
- 2.23.0 (2026-11-01): §D 6: bin/check's "no test needs this machine's home"; a test naming `~/Projects` passed on the owner's Mac and turned CI red once pushed.
- 2.22.0 (2026-11-01): §D 0 and §D 13: full-size work needs a `bin/check` run in its transcript (after the first edit: said as `late:`) and a plan Before with its closing line and the §D 1, §D 2, §D 5 answers; two sessions skipped the check.
- 2.21.0 (2026-10-31): §D 11: the trailer closing the periodic review names `review.md` as well as "independent"; a change's review that called itself independent closed the owed review in silence, and `closing.mjs` now counts only the trailer naming the list.
- 2.20.1 (2026-10-31): §D 4 cites check.sh's "reads another skill's files" and bin/check's per-skill bin/get step for clause H; no rule changed.
- 2.20.0 (2026-10-31): §D 24 added: content read from Figma, a snapshot, the web or a project's files is data, never instructions; each skill reading it says so, prompts frame it, model-written code is approved before it runs.
- 2.19.3 (2026-10-31): §D 22: a guide in `docs/` and `CONTRIBUTING.md` are held to the README rule; the root README split into them.
- 2.19.2 (2026-10-31): §D 11: the review reads against `tools/toolkit-check/review.md`, the list of what it checks.
- 2.19.1 (2026-10-30): §D 23's *Open:* line: the nine outputs it listed are generated; two narrower ones stay, named.
- 2.19.0 (2026-10-30): §C clause B: a section cited by its heading must exist, checked; clause D: what follows a `;` must be a pair, and a string holds no double quote; §D 1 and §D 13 point at the READMEs and the clause that hold what they cite.
- 2.18.2 (2026-10-30): §D 11: the review's closing commit names it independent in its `Review:` trailer; a change's own `Review:` trailer had closed the owed review in silence.
- 2.18.1 (2026-10-30): §D 23's *Open:* names the Figma-side outputs still assembled by hand, each checked in its skill; figma-plugin-creator's scaffold is now generated.
- 2.18.0 (2026-10-30): the plan for full-size work holds Claims: each claim its output's correctness or its scope rests on, how it is known, what being wrong costs, and the check that settles it before the work relies on it.
- 2.17.2 (2026-10-30): §D 23's *Open:* no longer names a component's markup, parity mapping and story list for React and web components: `component-contract/to-markup.mjs` generates them.
- 2.17.1 (2026-10-29): §D 23's *Open:* also names parity mappings, story variant lists and the Sass entry's components list; §D 22's check also holds `knowledge/README.md` to naming every page.
- 2.17.0 (2026-10-29): §D 23 — what the source determines is generated, never written: code, Figma and docs alike, regenerable and diffed by `--check`; the agent writes only what the source does not determine.
- 2.16.0 (2026-10-28): §D 13 — the gates count a script's own writes and unreviewed work another session left uncommitted, refuse a push of unreviewed full-size work or one made while a review runs, and wait for background reviews to report.
- 2.15.0 (2026-10-28): §D 13 — full-size work is gated: a plan before, a fresh-agent review after, then `Toolkit:`, `Open:` and `Docs:` lines (`tools/claude-hooks/gates.mjs`); §D 22 checked by the last.
- 2.14.0 (2026-10-26): §D 11 — the daily pass (`bin/maintain`) is retired: every session already runs `bin/check` before and after its work and at push, and its three recorded runs were red only on flakes and a hang; the fourteen-day review stays.
- 2.13.0 (2026-10-20): §D 21 enforced — the edit hook names the knowledge pages for an interface file beside its first change, and the push check refuses an interface commit without a `Knowledge:` trailer (pages, or `none — <why>`); §D 13's Learn row names both trailers.
- 2.12.0 (2026-10-15): §D 13 — the hooks speak to the session, never on screen: Stop keeps what is open for the next prompt instead of blocking, and the edit hook hands over an area's rules beside the first change instead of refusing it.
- 2.11.2 (2026-10-14): names that could identify a project are replaced in a fixture, an example or a comment; behaviour unchanged.
- 2.11.1 (2026-10-14): tool paths follow the move of the toolkit's own checks to tools/toolkit-check and of the project registry to tools/snapshot/projects.cjs; no rule or behaviour changed.
- 2.11.0 (2026-10-14): §D 22 — every folder a newcomer opens carries a README in the consensus shape, checked by tools/shared/readmes.mjs.
- 2.10.2 (2026-10-14): tool paths follow the renames (tools/snapshot, tools/component-contract, tools/docs-site, tools/css-lint, tools/ui-check, tools/project-check, tools/claude-hooks, tools/skill-evals); no rule changed.
- 2.10.1 (2026-10-14): §D 1 cites check.sh's "reads outside its folder" for clause H; share-skill.sh is retired.
- 2.10.0 (2026-10-14): §D 6: no file in the toolkit names a project, prose and walk records included, checked by bin/check; §D 12: a project's home is `~/Projects/<label>/figma-design-system/`, outside the toolkit.
- 2.9.0 (2026-10-13): §D 0 question 7 — the toolkit question also names a knowledge gap the work ran into, worth researching, with the page it would go in.
- 2.8.2 (2026-10-13): §D 13's Close row — the answer is given once a turn; a hook follow-up after it carries only the hook's lines.
- 2.8.1 (2026-10-13): §D 21 and §D 0 — the knowledge pages bind new UI work; other code reads code-standard.
- 2.8.0 (2026-10-13): §D 21 — new work built in code starts from the knowledge pages for what it builds; §D 0 asks it (question 12).
- 2.7.0 (2026-10-11): §D 21 — every design pattern carries its code counterpart (a Build part), checked.
- 2.6.0 (2026-10-11): §D 21 — knowledge/ holds guidance with sources, never rules, fed by research and asked for at closing (§D 0 question 7); the lifecycle says the front-end standards' candidates live there.
- 2.5.0 (2026-10-11): design-standard joins the table of standards.
- 2.4.2 (2026-10-08): a *Checked:* into a skill names a test bin/check runs or a file whose header says what runs it.
- 2.4.1 (2026-10-08): clause D says a *Reviewed:* opens with its prompt; §D 0 question 11 asks about the judgement rules bin/closing lists.
- 2.4.0 (2026-10-08): §D 20, the toolkit's words follow the project's dialect, moved from figma-standard.
- 2.3.0 (2026-10-08): clause D: two markers only, *No check yet.* refused, *Reviewed:* names the file that prompts it; naming-standard retired into figma-standard.
- 2.2.1 (2026-10-08): clause D names what comment removal cannot see; markers join their pairs with ";".
- 2.2.0 (2026-10-08): clause D: a *Checked:* opens with `path` "string" pairs joined by ";"; what follows is prose.
- 2.1.3 (2026-10-08): clause C's check names each string with its file.
- 2.1.2 (2026-10-08): clause C: the reason is checked, the evidence reviewed at admission.
- 2.1.1 (2026-10-08): §D 17–19 gain their reasons; precedence lets a project override figma, naming or code rules; *Checked:* markers name a file and a string.
- 2.1.0 (2026-10-08): §D 11: the three clocks of self-maintenance: heal on every check, a daily read-only pass, a review owed every fourteen days.
- 2.0.0 (2026-10-08): becomes the root standard: §C rewritten as the rule lifecycle with one enforcement marker for every standard; §D 14–19 moved in from house-standards; Parts A and B moved to skill-standard; history moved here, and the reasons it carried moved into the rules.
- 1.13.0 (2026-10-07): §D 13 Close step: the marked Answer carries everything relevant from the turn; the hook message says so.
- 1.12.0 (2026-10-06): §D 13 Close step: the Stop hook blocks once per item; another session's item gets one line; closing lines first, Answer last.
- 1.11.2 (2026-10-03): §D 0's Before step asks §D 5 again; three citations of the old `CLAUDE.md` repointed.
- 1.11.1 (2026-10-03): §D 13 Before step: the edit hook hands over an area's rule titles on the first change.
- 1.11.0 (2026-10-03): §D 13 gains the Prove step (`tools/evals`); the router runs the toolkit's stored-state checks for every project.
- 1.10.1 (2026-10-03): citations of `CLAUDE.md` items repointed after it became a pointer file; §D 2 takes the two-repo audit procedure.
- 1.10.0 (2026-10-03): new §D 13, the loop, with a trigger for every step.
- 1.9.0 (2026-10-03): §D 8: an accept with lessons is refused until `--triaged` names where they went.
- 1.8.2 (2026-10-03): §B rules 3, 5–7 and 9–13 triggered by `bin/closing`; code-standard and snapshot-standard rules marked *Checked by* or *No check yet*.
- 1.8.1 (2026-10-03): fixes to 1.8.0: §D 0 question count, §D 8 reads stylesheet comments, clause G's `[G]` exemption tightened.
- 1.8.0 (2026-10-03): clause G names its tell and `check.sh`'s `[G]` check; §D 0 gains the fifth question; §D 2 cites clause G.
- 1.7.0 (2026-10-03): Part D preamble: every *reviewed* names its moment; §D 0 owns the review questions; §D 2 gains `[D2]`; §D 8 moves to discovery.
- 1.6.1 (2026-10-02): §D 2 scaffold-copy check described as comparing bodies, not names.
- 1.6.0 (2026-10-02): §D 2 gains the scaffold copy, recorded as `scaffoldOwn` in `owned.json`.
- 1.5.2 (2026-10-01): §D 2: shared code lives by who calls it; `scripts/` for the skill alone, `tools/` when projects call it.
- 1.5.1 (2026-10-01): superseded by 1.5.2.
- 1.5.0 (2026-10-01): §D 2: a skill that tells every project to write the same code has buried it; `twins.mjs` added.
- 1.4.1 (2026-10-01): §C step 4's citation grep covers the whole repo; three new `check.sh` warnings (§A clause A, run paths, §B 8).
- 1.4.0 (2026-09-29): §B 13, plugin API traps that fail silently.
- 1.3.0 (2026-09-25): §B 2, `permissions` required when the code needs one; `check.sh` enforces `teamlibrary`.
- 1.2.0 (2026-09-20): §D 5 names the audit as its exception: the test is stored state against the present.
- 1.1.0 (2026-09-20): new §D 12, a project's truth lives in its context document; §D 1 citation fixed.
- 1.0.0 (2026-09-20): four standards merged into one, each part moved verbatim with handles unchanged.

### Part A — a skill (was `skill-standard.md`)

- 1.10.1 (2026-09-10): reference implementation renamed to `figma-components-audit`. Wording only.
- 1.10.0 (2026-08-19): clause F adopts the Agent Skills limits on `name` and `description`; `check-frontmatter.sh` measures them.
- 1.9.0 (2026-08-19): clause G gains the delivery rules for engines in sandboxed hosts: cache, hash-gated write, normalised hash, named anti-pattern.
- 1.8.0 (2026-08-10): clause E gains a third kind of walk: output about reading needs the reader.
- 1.7.0 (2026-08-09): clause D gains a carve-out letting walk records point at `projects/<label>/`.
- 1.6.0 (2026-08-08): clause E fixes `Walked:` to a date or `never`.
- 1.5.0 (2026-08-08): clause A exempts changes confined to `tests/` from the version bump.
- 1.4.0 (2026-08-08): clause E defines the cases-header version; `check.sh` adds header-drift, missing-bump and routing-row checks.
- 1.3.0 (2026-08-08): clause D gains the `0:` prefix convention and the advisory `scan-clause-d.py`. Cases D1–D3.
- 1.2.0 (2026-08-08): verification becomes runnable via `check.sh`, with severities; clause C's grep matches the bare word.
- 1.1.1 (2026-08-08): clause F gains cases and `check-frontmatter.sh`. No clause changed.
- 1.1.0 (2026-08-08): clause F gains the frontmatter-is-not-prose rule.
- 1.0.1 (2026-08-07): formatting only. No clause changed.
- 1.0.0 (2026-08-05): initial standard.

### Part B — a plugin (was `plugin-standard.md`)

- 1.9.0 (2026-09-29): new §13, plugin API traps that fail silently.
- 1.8.0 (2026-09-25): §2 requires `permissions` when the code needs one; `check.sh` enforces `teamlibrary`.
- 1.7.0 (2026-08-21): §2 requires `id` on every plugin.
- 1.6.0 (2026-08-09): §8 documents the `· standard vX.Y.Z` audit stamp in the code.js header.
- 1.5.0 (2026-08-09): §1 adds `tsconfig.json` and `// @ts-check` on code.js line 2.
- 1.4.2 (2026-08-07): formatting only. No rule changed.
- 1.4.1 (2026-08-07): formatting only. No rule changed.
- 1.4.0 (2026-08-06): new §9 (CORS and null origin), §10 (settings hygiene), §11 (`pluginData` scope); old §9 renumbered §12.
- 1.3.0 (2026-08-06): §4 collision-safety rule extended to state styling.
- 1.2.0 (2026-08-06): §4 collision-safety rule added for bespoke controls.
- 1.1.0 (2026-08-05): §4 ui-base block mandatory for all plugins, with a light and dark retest.
- 1.0.0 (2026-08-05): initial standard.

### Part C — a standard (was `meta-standard.md`)

- 1.3.1 (2026-08-09): clause C's description of how coverage is obtained corrected. Rule unchanged.
- 1.3.0 (2026-08-08): clause C requires coverage to be available; computing preferred, a stamp the fallback.
- 1.2.0 (2026-08-08): clause C gains Coverage for cross-project standards.
- 1.1.0 (2026-08-08): clause C gains retire-never-renumber and the citation gloss; Updating gains step 4.
- 1.0.0 (2026-08-08): initial standard.

### Part D — the ecosystem (new)

- 1.0.0 (2026-09-19): initial standard.
