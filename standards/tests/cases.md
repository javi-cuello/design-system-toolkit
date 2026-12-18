# Eval cases — the standards in `standards/`

Cases for the standards themselves, not for any one skill (toolkit-standard §C clause E). Prefixes name what they test: `F` frontmatter (skill-standard §A clause F), `D` project data (§A clause D), `G` deterministic work (§A clause G), `P` plugins (skill-standard §B), `S` the structural checks of `check.sh` and `bin/check`, `M` a standard's shape (toolkit-standard §C), `R` rules, citations, history and settings (`tools/toolkit-check/check-standards.mjs`), `C` code-standard.

Three scripts live in this directory, all run from the repo root: `check-frontmatter.sh` (clause F), `check.sh` (skills, plugins, markdown shape and each standard's scope line, delegating clause F), and `scan-clause-d.py` (advisory: clause D needs a read). Rules, citations, histories and settings are `tools/toolkit-check/check-standards.mjs`'s, run by `bin/check`.

**Walked: 2026-12-18, for toolkit-standard 2.100.0** — §D 28 Tokens, the plan's method lines and Rulings beside every prompt: S40 added and walked (test-hooks 17 passed, the case seen failing before `planBrief` existed, and on its first version after an independent review).

**Walked: 2026-12-18, for toolkit-standard 2.97.1** — §D 28's mechanics and detail phases: S38 added and walked (test-eval 566 passed, its two cases each seen failing with the rule taken out); check-standards clean.

**Walked: 2026-12-15, for toolkit-standard 2.89.0** — §D 28's re-validation of a stage made current, with its token plan: S36 added and walked (test-gates 69 passed, test-status 81, each seen failing first); after an independent review, a moved plan's first sight owes the lines (the re-validation test seen failing without it).

**Walked: 2026-12-15, for toolkit-standard 2.88.0** — §D 28's stop for a /clear and its read-back, after an independent review: S37 added and walked (`node tools/claude-hooks/test-economy.mjs` 15 pass; with the fix taken out, the three /clear tests fail).

**Walked: 2026-12-15, for toolkit-standard 2.87.0** — §D 10: a gap is settled only after external research. Its checkable half is cased in `node --test tools/claude-hooks/test-loose-ends.mjs` (52 pass; with `unresearched` returning nothing, its two tests fail), over the five lines that settled gaps that day; §D 28's exit sweep hack kind is read. Run with the hooks' other suites and `tools/shared/test-status.mjs`: 149 pass. Then the plan gate and `bin/status --exit` (`test-gates.mjs`, `test-status.mjs`, each failing with its call removed) and the describing lines (`test-loose-ends.mjs` "a line that only describes the rule settles nothing", failing with `describes` emptied): test-loose-ends 53, test-gates 68, test-status 80 pass.

**Walked: 2026-12-15, for toolkit-standard 2.86.0** — §D 28 Tokens: a call to a built-in agent that names no model is refused, whatever its work (economy.mjs agentModel): S35's case text corrected and walked (`node tools/claude-hooks/test-economy.mjs` 15 pass).

**Walked: 2026-12-13, for toolkit-standard 2.79.0** — §D 14: a probe's result goes to `figma-facts.json` and is cited, never restated in a comment. A judgement rule, reviewed at the closing pass, so no new case (§C clause E); the citation half is checked by `node tools/component-contract/test-figma-facts.mjs` (every `figma-fact:<id>` resolves): clean.

**Walked: 2026-12-07, for figma-standard 2.37.1** — rule 39's Reviewed line edited, no check changed: `node tools/toolkit-check/check-standards.mjs` clean.

**Walked: 2026-12-07, for figma-standard 2.37.0** — rules 32 and 39 extended, 61 and 62 added: figma-components-audit case A150 walked (`node skills/figma-components-audit/tests/test-audit.mjs` 185 pass, each check broken in turn failing its assertions; `node skills/figma-components-audit/tests/test-from-snapshot.mjs` 31 pass); `node tools/toolkit-check/check-standards.mjs` resolves the new *Checked:* strings.

**Walked: 2026-12-07, for figma-standard 2.36.0** — rules 26 and 32 take their numbers from the project's `a11yTarget`: figma-components-audit case A149 walked (`node skills/figma-components-audit/tests/test-audit.mjs` 167 pass, the AAA assertion failing with the scanner's own 4.5 and 3; `node --test tools/snapshot/test-router.mjs` the a11yTarget test passing, failing with the level fixed at AA); `node tools/toolkit-check/check-standards.mjs` clean; the rules' citations in `knowledge/` read true at the AA default.
**Walked: 2026-12-04, for toolkit-standard 2.62.0** — §D 10 gains: a tool's coverage comes from a general source by a script with a guard, never from the projects met; a test asserts on the tool's result. A judgement rule with no script yet (§C), so no new case; its guards are built flow by flow (the battery against the plugin typings, the generated-markup battery against the knowledge pages' kinds), each landing with its own failing-first test. Existing §D 10 cases unaffected: the `say how they were walked` count still reads.
**Walked: 2026-12-04, for code-standard 1.42.0** — rule 62's disabled link also takes `role="link"`: a judgement rule with no script for it, so no new case (§C clause E); read against HTML-AAM (`a` with no `href` is `generic`) and WAI-ARIA 1.2 (`aria-disabled` is defined on `link`, not `generic`).

**Walked: 2026-12-04, for toolkit-standard 2.60.0** — §D 21's facts a tool reads: `node tools/shared/test-kb-facts.mjs` 12 passed (a missing or doubled block, a block off the shape or off the WAI-ARIA and MDN lists, JSON that is not an object, CRLF, an item without an id, an id used twice or renumbered, the script through a symlink, and the toolkit's own 28 pages and 245 ids sound); exit 0.

**Walked: 2026-12-03, for toolkit-standard 2.59.0** — §D 13's Review row, one review per batch at the push or `bin/land`, test files not counted: `node tools/claude-hooks/test-gates.mjs` 58 pass (the nine tests that checkpointed at the Stop review demand now observe the push, the plan gate or the closing block; new: a full-size turn ends with no demand, its push is refused until a review, a change made only of test files is small; after review, each failing first on the change before it: small committed turns add up until a push that went through, a `tests/` script counts, another session's work counts at the push), `test-hooks.mjs` 9 pass. `check-standards.mjs`: clean.

**Walked: 2026-12-05, for toolkit-standard 2.71.0** — §D 28's exit sweep kinds: S33 added and walked (test-status 26 passed; test-constants green over 241 files); the review brief's added clause read against S30 and §D 13: neither asserts the brief's wording.

**Walked: 2026-12-05, for toolkit-standard 2.70.0** — §D 8, a toolkit session reports too: S30's 2.70.0 line walked (`node tools/claude-hooks/test-reports.mjs`: all pass, the toolkit open and the toolkit-filed settle asserted; the project's own-file refusal unchanged).

**Walked: 2026-12-03, for snapshot-standard 2.29.2** — rule 26's calls cut to what they reach and sent in parts past 40,000 characters: `node tools/snapshot/test-mcp.mjs` 99 pass, a function nothing reaches cut and a reached one kept, a part not kept or kept by another version of the code refused, and the whole run's three calls joined into what one whole walk gives on a stand-in file.

**Walked: 2026-12-02, for toolkit-standard 2.58.0 and skill-standard 1.14.0** — §D 26 and §A clause L, agent-agnostic: S31 added and walked (planted breaches in type-scale, `install.sh` into a temp home); no other case asserts a host's name.

**Walked: 2026-12-02, for toolkit-standard 2.57.0** — §D 8 becomes "a project reports, the toolkit fixes": S30 added and walked (test-reports 19 passed; test-pre-push-names 25); §D 2's and §D 14's added sentence and §D 13's Learn row read against S30 and the `[D2]` case: neither asserts where a project's lesson is written, so both hold. `check-standards.mjs`: clean.

**Walked: 2026-11-28, for code-standard 1.38.1** — rule 52's same-values ruling within one collection: `node tools/tokens/test-check.mjs` 17 pass (an equal pair, local or another library's, builds one property and both are listed; a differing pair is refused); `node tools/tokens/test-from-snapshot.mjs` 31 pass.

**Walked: 2026-11-28, for code-standard 1.38.0 and snapshot-standard 2.29.1** — rule 52's same-named style and its two rulings: `node tools/tokens/test-check.mjs` 16 pass (a style bound to its variable written once; one name in several collections one token in the same modes at the same values, else one per collection; swapped and unequal modes; another library's copy; two names of one property in one collection refused; the ruling dropping only the style a variable is written as). Rule 26's two calls: `node tools/snapshot/test-mcp.mjs` 51 pass, both calls under the cap and joined into what one whole walk gives on a stand-in file.

**Walked: 2026-11-27, for toolkit-standard 2.54.0** — §D 25 names `/checkout --prune` as the pruner; the memory-check case asserts `--prune` deleting the stale one, not who calls it, so it holds; test-sessions 3 of 3.

**Walked: 2026-11-27, for toolkit-standard 2.53.0** — §D 25: `/checkout` covers its own session; stale side sessions are pruned by `sessions.mjs --prune` when the user asks. The §D 25 memory-check case asserts the check and `--prune`, not who runs it, so it holds; test-check 11 of 11, test-sessions 3 of 3.

**Walked: 2026-11-27, for skill-standard 1.13.0** — §A clause K, checked by `check.sh` (case S29); §B 14, a judgement rule with no script, so no new case (§C clause E). F, D, G and P cases read against it: none asserts what a skill's scripts call, so each holds.

**Walked: 2026-11-26, for skill-standard 1.12.0** — §A clause J: a skill names the enable call for a bridge tool outside the core set; a judgement rule with no script, so no new case (§C clause E). F, D and G cases read against it: none asserts which bridge tools a skill names, so each holds.

**Walked: 2026-11-26, for skill-standard 1.11.0** — §B 13 gains two traps (a style detached by binding, a remote component cloned when import by key hangs); a judgement rule with no script, so no new case (§C clause E). P1–P7 read against it: none asserts §B 13's list, so each holds.

**Walked: 2026-11-24, for toolkit-standard 2.49.0** — §D 21 says a sample or demonstration file is never evidence; a judgement rule with no script, so no new case (§C clause E). S22 read against it: it asserts weights and sources, not which systems count, so it holds. `knowledge/` grep for "Simple Design System", "figma/sds", "SDS": 0. `check-standards.mjs`: clean.

**Walked: 2026-11-20, for toolkit-standard 2.48.0** — §D 21 gains the commit gate on a `Knowledge:` trailer naming pages not read whole; its cases are the five in `tools/claude-hooks/test-knowledge-read.mjs` (5/5), and S22 and the closing pass's question 12 read against it: neither asserts what a trailer proves, so both hold. `check-standards.mjs`: clean.

**Walked: 2026-11-20, for toolkit-standard 2.46.0** — §D 13's Close row gains the Stop block on a session's own uncommitted edits; its cases are the five new ones in `tools/claude-hooks/test-gates.mjs` (45 passed), and S21 re-walked for bin/check's scans now reading untracked files. No other case reads §D 13's Close row.

**Walked: 2026-11-16, for toolkit-standard 2.41.0, design-standard 1.5.0, code-standard 1.34.0 and figma-standard 2.24.0** — S22 re-run (`node tools/toolkit-check/check-standards.mjs`: clean) after §D 21's new bar and the cut of one line restated on 21 component pages; S18 reads §D 0 question 13's new wording through `closing.mjs`. The four facts fixed (code-standard rules 3, 9 and 18, figma-standard rule 2) and rule 1's slot renamed read against the cases citing them (none asserts the old wording) and against the knowledge pages applying them: four lines calling every band a landmark and fourteen component pages pairing Disabled with Rest alone were corrected in the same change.

**Walked: 2026-11-12, for toolkit-standard 2.31.1** — §D 21's "(beyond <rule>)" clause read against S22: it adds a citation form, not a weight; S22's fixture holds (`grep -rn '(beyond ' knowledge` lists 14 items, none `[required]`).

**Walked: 2026-11-11, for toolkit-standard 2.27.0 and design-standard 1.4.0** — S22 added for §D 21's weights (the fixture run, 93 passed); rule 14's weight clause is walked in frontend-build's T13. Others read against the change, none affected.

**Walked: 2026-11-11, for toolkit-standard 2.24.0–2.26.1, figma-standard 2.21.0–2.22.1, snapshot-standard 2.24.0–2.25.1, code-standard 1.32.1 and skill-standard 1.7.0** (records written in the seven-day review) — no case here reads §D 12's files, rule 25's notes, rule 50, rule 65 or rule 18, so each holds as written; their checks run in `bin/check` (`check-standards.mjs` resolves every *Checked:* pair, rule 50's two tests among them, 117 of 117 in `test-audit.mjs`). skill-standard 1.7.0: P4 extended to the FigUI3 blocks and walked as above; P1–P3 re-read against §B 4's FigUI3 window, unchanged.

**Walked: 2026-11-05, for code-standard 1.32.0** — rule 55 admits `templates`: `node tools/tokens/check.mjs` on the repo that carries one reads no rule 55 finding, and `node tools/tokens/test-check.mjs` still refuses a `css` key.

**Walked: 2026-11-01, for toolkit-standard 2.23.0** — S21: the fixture in a throwaway clone, each assertion observed; `bin/check`'s step passes on the repo.

**Walked: 2026-10-31, for toolkit-standard 2.21.0** — §D 11's record: `node tools/toolkit-check/test-cadence.mjs` 5 passed, the new case (a merge's trailer saying "independent" leaves the review owed) failing against the old grep; the repo's own closing commit still counts.

**Walked: 2026-10-31, for skill-standard 1.6.2** — §B 4's example markers read `vN`; wording only, `standards/tests/check.sh` passes, no case reads the example.

**Walked: 2026-11-01, for snapshot-standard 2.21.0** — rule 17's shared-name lines: `node tools/snapshot/test-router.mjs` 63 pass. One new test warns of a shared collection, text, paint and effect style, never of the file under its other id or re-snapshotted, and has the last writer's dropped name go and the other source restore it with its own values, while a name another source wrote later stays when this file drops it (all on one day, ordered by the entries' `seq`; failing with the write order ignored); it fails with the warning removed, with the identity exclusion narrowed, and with the drop kept while another source lists it. The moved-file test now also asserts no self-warning before routing settles, failing with only settled orphans skipped; `node tools/toolkit-check/check-standards.mjs` resolves the new *Checked:* name.

**Walked: 2026-11-01, for toolkit-standard 2.22.0** — the plan row's Before: `node tools/claude-hooks/test-gates.mjs` 36 pass, twenty-one new assertions: no run in the transcript, a check said but not pasted, the line under another heading, a missing question, §D 13 read as §D 1, and a run after the first edit not said `late:` are refused; a red line, a background run, a subheading and a quoted paste pass; another repo's run, and reading `bin/check-lib.sh`, are not this repo's run; a project's own closing line (`== all green`, `== FAILURES above`, `RED`) counts; a run by its path or after `cd X;` or `(cd X; …)` is that repo's, and reading the check (`cat bin/check`) or a run after `cd "$X"` or `cd -` is no repo's; the work's first edit is the earliest, a subagent's included; the last version's state is carried forward, not re-read (a live 76 MB session: 32–54 s re-read against well under a second carried, the hook's timeout 15 s), and a fresh read skips work a closed plan ended. Before that, **Walked: 2026-10-31, for skill-standard 1.5.0 and toolkit-standard 2.20.1** — clause H's new reach: S20 added and walked by hand; `standards/tests/check.sh` exits 0 on the repo for clause H; `node tools/toolkit-check/check-standards.mjs` resolves §D 4's new citations. Before that, **Walked: 2026-10-31, for toolkit-standard 2.20.0** — S19 added for §D 24: `node tools/toolkit-check/test-content-is-data.mjs` 7 pass; `node tools/toolkit-check/check-standards.mjs` clean on the repo. Before that, **Walked: 2026-10-30, for toolkit-standard 2.19.1** — §D 23's *Open:* line edited, no rule changed: `node tools/toolkit-check/check-standards.mjs` is clean. Before that, **for toolkit-standard 2.19.0, skill-standard 1.4.5, snapshot-standard 2.19.1 and figma-standard 2.20.2** — R1 and R3's new assertions: `node tools/toolkit-check/test-check-standards.mjs` 87 pass, seven new, six failing on HEAD's check; S7 loses its unchecked (c); `node tools/toolkit-check/check-standards.mjs` clean on the repo. Before that, **for toolkit-standard 2.18.2** — §D 11's trailer: `node tools/toolkit-check/test-cadence.mjs` 4 pass, one new; on this repo `bin/closing` names the review owed again (last 2026-10-14). Before that, **for toolkit-standard 2.18.1** — §D 23's *Open:* line edited, no rule changed: `node tools/toolkit-check/check-standards.mjs` is clean. Before that, **for snapshot-standard 2.18.0** — rule 26 (the MCP route): `node tools/snapshot/test-mcp.mjs` 12 pass, `node plugins/design-system-snapshot/tests/test-walk.mjs` 27 pass, `node tools/snapshot/test-router.mjs` 54 pass, one new; and the rule's evidence re-run on one library version both ways. Before that, **for toolkit-standard 2.18.0** — the plan row's Claims section: `node tools/claude-hooks/test-gates.mjs` passes with the plan text carrying it, and a plan without it is refused naming "the Claims section". Before that, **for toolkit-standard 2.17.2** — §D 23's *Open:* line edited, no rule changed: `standards/tests/check.sh` exits 0 and `node tools/toolkit-check/check-standards.mjs` is clean on the repo. And snapshot-standard 2.17.1 (the router's cap on a post): `node tools/snapshot/test-router.mjs` 52 pass, one new, a 257 MB post answered 413. And code-standard 1.31.0 (rule 6's component class): read against to-code's class naming, which generates exactly the root and part classes the rule now allows.

**Walked: 2026-10-08, for the split of the standards** — `node tools/toolkit-check/test-check-standards.mjs` 27 passed; `standards/tests/check.sh` exits 0; `node tools/toolkit-check/check-standards.mjs` clean on the repo. Earlier walks are in git history.

---

## F1 · Intact frontmatter passes
Fixture: a `SKILL.md` whose frontmatter carries `name:` and `description:` on separate lines.
Assert: the check reports pass and exits 0.

## F2 · Folded frontmatter is caught (the regression case)
Fixture: a `SKILL.md` whose `name:` and `description:` have been folded onto one line, as a prose reflow that does not hold the `---` block out verbatim will produce.
Assert: the check reports FAIL naming the file, and exits non-zero. This is the bug that shipped once: five skills with folded frontmatter, all loading with no description.
Assert also: a content diff that ignores whitespace is **not** accepted as evidence of an intact reflow. It cannot see this failure, because collapsing a newline is itself a whitespace change. Any procedure that reflows a `SKILL.md` and verifies only with such a diff fails this case regardless of the file's actual state.

## F3 · A colon inside a description is not mistaken for a folded key (negative case)
Fixture: a `SKILL.md` whose `description:` value legitimately contains `": "` — e.g. `description: "Use when: the user asks. Triggers: audit, review."` — on a single line.
Assert: the check reports pass and exits 0. It must not flag folding merely because `": "` appears in a value; keys are read only at line start, inside the frontmatter block. A check that cannot tell these apart is useless, because real descriptions in this repo contain colons.

## F4 · A `version:` key is rejected
Fixture: a `SKILL.md` whose frontmatter adds `version: 1.0.0` alongside the two permitted keys.
Assert: the check reports FAIL listing the unexpected keys, and exits non-zero. Clause F bans the key because it breaks `.skill` packaging, and the version lives in the body instead.

## F5 · Every installed skill currently conforms
Fixture: the repo as committed, no arguments passed.
Assert: the check discovers every `skills/*/SKILL.md`, reports pass for all of them, and exits 0. A skill added without conforming frontmatter fails this case on the next run.

## F6 · `name` must match its directory, and the charset is not advisory
Fixture: three planted skill folders — one conforming, one whose `name:` reads `not-the-dir` inside `bad-name/`, and one named `Bad--Name` (uppercase and a doubled hyphen) matching its directory exactly.
Assert: the conforming one passes and exits 0; the mismatch FAILs naming both the value and the directory; the charset violation FAILs saying which rule it broke. The two must report differently — a name that disagrees with its folder and a name that is malformed have different fixes, and one message for both sends a reader to the wrong one.
Assert the negative: the check must not merely test the charset, or the mismatch case passes (`not-the-dir` is perfectly well-formed).
Walked 2026-08-19 against planted fixtures, all three directions observed by exit code.

## F7 · The 1024-character description cap is measured, not assumed
Fixture: the two skills as committed at `269a72a` — `figma-doc-generator` and `figma-library-audit` — whose descriptions had sat at 1202 and 1111 characters for several versions.
Assert: both FAIL with the measured length, and the trimmed versions pass. This is the regression case for the whole clause-F addition: the repo was conformant on every other rule the specification states, and failed only on the one nothing measured.
Assert the measurement folds a multi-line plain scalar the way YAML does — continuation lines joined with a single space, indent stripped — since a raw byte count of the block over-reports by the indent and would fail a conforming file.
Assert it counts **characters, not bytes**. A first cut used awk's `length()`, which counts bytes on this platform, and reported 1210 for a 1202-character description: an em dash is three bytes, and this repo's descriptions are full of them. A byte count is silently stricter than the specification near the cap.
Walked 2026-08-19, all four directions: both pre-trim files FAIL with the exact lengths, both trimmed files pass inside the 18-file repo run, a folded multi-line fixture measures correctly, and the byte-vs-character error was caught by comparing the checker against an independent count.

## S1 · Clause F errors, A/C/E only warn
Fixture: a skill with a folded frontmatter and, separately, a skill missing its version line, its changelog, and its cases file.
Assert: the folded frontmatter reports as `ERROR [F]` and forces exit 1; the A/C/E violations report as `warn` and, alone, exit 0. The severities must not be equal: F breaks a skill at load time, A/C/E leave it working. A build that refuses to install over a missing `cases.md` leaves the maintainer with no toolkit rather than an imperfect one, which is the worse failure.

## S2 · `--strict` promotes warnings to errors
Fixture: a temporary skill carrying clause A and E violations — no version line and no `tests/cases.md`. Planted, never ambient: a fixture that *is* the current repo stops testing anything the moment the repo improves.
Assert: the default run exits 0 and says `pass with debt`; `--strict` on the same input exits 1 and counts those same violations as errors. Both numbers must agree — `--strict` changes severity only, never what is detected.
Assert also, against the repo as committed: with zero warnings, both the default run and `--strict` exit 0 and the summary reports a clean pass. `--strict` must not invent a failure when there is nothing to promote.

## S3 · Clause C matches the bare word, not any string containing it (negative case)
Fixture: a `SKILL.md` containing `clientStorage` (a Figma API name) and no bare use of the word.
Assert: no clause C warning is raised. `grep -ic 'client'`, the check the standard shipped before v1.2.0, fails this case — it flagged `figma-plugin-creator` on every run. A check that cries wolf gets ignored, which is worse than no check at all.
Assert also: a `SKILL.md` containing "we deliver this to the client" **is** flagged, so the case cannot be passed by disabling clause C.

## S4 · Clause B reports, never fails
Fixture: the repo, where some skills legitimately carry no `## Project context first` block because they read no per-project configuration.
Assert: they are listed as information under `[B]`, contribute zero warnings and zero errors, and the run still reports pass. Whether clause B applies depends on what a skill reads, which no grep can decide; a check that guessed would train the maintainer to ignore it.

## S5 · Standing debt is visible on every install, and never blocks it
Fixture: `./install.sh` with a temporary skill present that has no `tests/cases.md`.
Assert: the offending skill is printed before any linking happens, and linking still proceeds to every skill including that one. Conformance debt should be impossible to forget and unnecessary to fix before working, per S1's severity rule.
Assert also, against the repo as committed: with no debt, the run prints no debt list and links every skill. Silence here must mean "nothing owed", which it can only mean if the list is genuinely absent rather than empty-but-printed.

**Walking this case links the fixture.** `install.sh` links every skill it finds, so the temporary skill lands in `~/.claude/skills` as a real symlink and is left dangling when the fixture directory is deleted. Remove `~/.claude/skills/<fixture-name>` as part of the teardown and verify with `find ~/.claude/skills -maxdepth 1 -type l ! -exec test -e {} \; -print`. This happened on the walk of 2026-08-08 — the case that proves installs are never blocked is, unavoidably, the one that mutates the live install.

## D1 · The clause D scanner catches every banned shape
Fixture: a `SKILL.md` with a component ID (`84:668`), a property key (`Label text#84:5`) and a Figma URL carrying a file key planted in it.
Assert: all three are reported, each with file, line and surrounding context, and the run exits 1. Removing them returns the run to exit 0.
Assert also: the report says each hit needs a read. A scanner for a clause the standard calls unmechanisable must not present its output as a verdict.

## D2 · Conforming placeholders are silent (negative case)
Fixture: the repo as committed, where every illustrative ID uses the `0:` page prefix.
Assert: no ID-shaped candidates are reported and the run exits 0. A tool that lists a dozen known-fine hits on every run gets ignored, and then the real one is ignored with it — which is why the placeholders were renumbered rather than allowlisted.
Assert also: contrast ratios in prose (`3:1`, `4.5:1`) are never reported. Node IDs are distinguished by a multi-digit suffix.

## D3 · Soft matches are separated from actionable ones
Fixture: the repo, which uses the word "Foundations" both as a genre descriptor ("a Foundations-style file") and inside a changelog entry quoting a collection name that was removed.
Assert: both appear under a clearly-labelled soft-match list, contribute nothing to the exit code, and are suppressed by `--quiet`. Whether a proper noun is one project's naming or an ordinary word cannot be decided by a regex, and mixing the two into one list would make the actionable list untrustworthy.

## M1 · A standard quoting the shapes it mandates is not a violation (the regression case)
Fixture: `standards/skill-standard.md` as committed, whose clause A shows a `# Changelog` file and a version line inside fenced examples, and whose clause E shows an `## A1 · …` case heading inside another.
Assert: `check.sh` and `check-standards.mjs` report nothing for those examples and exit 0: fenced blocks are blanked before any count or citation is read. The fix is in the checkers, never in the standard: rewriting a standard to dodge a count destroys the illustration it depends on.

## M3 · A scopeless H1 is caught
Fixture: a temporary standard whose H1 is a bare title (`# Colour rules`) with no ` — <scope>` after it.
Assert: a `[B]` warning names it. This is the clause whose evidence is live: `CLAUDE.md` asserted "`plugins/` has no formal standard yet" while `toolkit-standard.md` sat at v1.4.2 governing that directory, and nothing read the claim back.

## M4 · The judgement half of clause C is never reported on (negative case)
Fixture: a temporary standard carrying a numbered rule with a marker but no reason and no evidence.
Assert: neither checker reports the missing reason or evidence and both exit 0. Whether a stated reason is a real reason is not decidable by grep, and a script that guessed would cry wolf; that half of clause C needs a read. What clause C's *Checked:* covers is the mechanical half: a citation must resolve (R3).

## S6 · The install gate reports everything and blocks on little
Fixture: `./install.sh` on a repo carrying a markdown or clause warning and no load-time failure.
Assert: the warning is printed and linking still proceeds; a documentation defect never leaves the maintainer with no toolkit. Citations and rule markers are `bin/check`'s (R1–R4), which gates a push, not an install.
Assert what does block: folded frontmatter, an unparseable manifest, a wrong `documentAccess`, and ui-base rules differing from canonical — each stops the thing working rather than merely being untidy.

## P1 · A manifest that cannot run is an error; conformance debt only warns
Fixture: a plugin whose manifest sets `documentAccess: "page"`, gives `editorType` as a string, and ships `enableProposedApi`.
Assert: `documentAccess` and `enableProposedApi` report as `ERROR` and force exit 1; the `editorType` shape, missing files, and a missing `code.js` version header report as `warn`. The split is the house pattern — only what stops the plugin working, or must never be published, blocks. Assert against the repo as committed: all four plugins pass clean.

## P2 · An unparseable manifest reports once, not as a cascade
Fixture: a plugin whose `manifest.json` is malformed JSON.
Assert: one error naming the parse failure, and the per-field checks are skipped for that plugin rather than reporting seven "missing field" warnings for fields that may well be present. A checker that turns one fault into nine makes the real fault harder to find.

## P3 · The version header and package.json must agree
Fixture: a plugin whose `code.js` header reads `v1.2.0` while `package.json` says `9.9.9`, and one whose `package.json` omits `private: true`.
Assert: both warn, naming both values so the disagreement is visible without opening either file. Two version numbers that can drift apart will, and the header is what a maintainer reads while the package is what tooling reads.

## D4 · A skill's systems/ cache is never committed and never scanned
Fixture: `skills/figma-library-audit/systems/project-a.md` containing a real file key.
Assert two things. `.gitignore` covers `skills/*/systems/`, so a cache cannot be committed into the shareable unit. And `scan-clause-d.py` skips the directory, so a legitimate cache does not report a hit on every run — the pre-1.2.0 clause C lesson.
Assert the third route is now a human step: handing a skill folder to a project means checking it carries no `systems/` cache, no project data and no read into a sibling skill. A script did that between 2026-08-08 and its removal the same day; it was deleted for never having been used, and the check moved into `README.md`'s hand-over note (now `docs/how-it-fits.md`) rather than being automated ahead of a hand-over that has not happened.

## S7 · Drift that used to need remembering is now checked
Fixture: (a) a skill edited in the working tree whose `**Version**` still matches HEAD; (b) a skill whose cases header names an older version than its `SKILL.md`. (A third, a skill with no ds-model-routing row, was listed here with no check behind it; removed 2026-10-30, the row is read when a skill is added, skill-standard *Verifying a skill*.)
Assert: each warns and none errors. Both are derivable from the repo, so they are checked rather than remembered — which is the point: they replace manual upkeep instead of adding a rule to keep.
Assert (b) is a **warning by design**, not a failure. The header records the SKILL.md revision the cases were last *reviewed against*, so a mismatch means "decide whether a case should have moved too", and the honest answer is sometimes no — a patch changing a citation needs no new case. Six of thirteen headers disagreed when the check was written.
Assert the bump guard **exempts changes confined to `tests/`**. Without that exemption the two checks chase each other: reviewing a cases file demands a bump, the bump moves the version the header must match, and the header check re-breaks — forever. Verified by clearing six real header mismatches and watching the guard fire on all six.
Assert a third: a file declaring a version with no matching `- <version> ` line in its changelog warns. This is the one invariant a fenced block cannot hide, and it is there because stripping fences — which is what lets a standard quote the shapes it mandates, case M1 — is also what let three real changelog entries sit inside `toolkit-standard.md`'s own example while the file declared a version its changelog had never reached. Every structural check in this repo reads unfenced content, so anything inside a fence is invisible to all of them; checking the version against the changelog catches that without needing to see in. It catches the ordinary miss too: bumping a version and forgetting the line.
Assert the negative that this case was written for: `$d` carries a trailing slash, so `"$d/SKILL.md"` yields `skills/x//SKILL.md`. The filesystem tolerates the doubled separator and `git show HEAD:path` does not — it returns nothing, so the bump guard **failed open** and reported a clean tree on an unbumped edit. A guard that fails silently open is worse than no guard, because it answers the question wrongly rather than declining to answer.

## S8 · Markdown structure a diff stat cannot show
Fixture: two shapes, both taken from real damage done on 2026-08-08 rather than invented — (a) a five-row table flattened onto one 674-character line by a prose reflow, replayed verbatim from the commit that carried it; (b) a fenced block deleted by line range, leaving its opening ``` without a closing one.
Assert: (a) warns `[MD] … table separator inside a longer line`, naming the file and line; (b) warns `[MD] … code fences, unbalanced`. Assert the negative on both: a correctly formed table and a correctly closed fence are silent, and the repo's current tree reports neither.
Both were injected into the real tree and removed again, not only tested against fixtures — the point is that every other check in this file passed while the damage was present. That is the whole reason the case exists: the content parsed, the diff stat looked like an ordinary deletion, and what broke was the structure *around* the change.
Deliberately narrow to those two shapes. A general markdown linter would report style, and style is not what went wrong.

**(c) added and walked 2026-09-22 — the third `[MD]` check counted nothing.** The cell-count and escaped-pipe check gathered its hits into `$hits` and then read them with `printf '%s' "$hits" | while … warn`. A pipeline runs in a subshell, so `warn` incremented a copy of the counter that died with it, and `printf '%s'` writes no trailing newline, so `read` dropped the last hit as well. Both proven in isolation before the change: two hits through the pipe counted **0** and read **1**; the same two through a heredoc counted **2** and read **2**. The rule is stated verbatim in a comment eight lines below the violation.
Assert: a file with a pipe-damaged table row raises the total warning count, not only a printed line; and `--strict` **refuses** a tree where that check is the only finding. Assert the last hit is reported — a fixture whose final line is a hit must warn on it.
This is why it matters and why it went unseen: `--strict` is the documented release gate, and it reported "pass … clean" on a tree carrying these. Turning the counter on surfaced **7 findings that had been printing for as long as the check existed**, two of them real broken tables — `projects/project-b/design-system-context.md:587` (7 cells against a 6-cell header) and `projects/project-a/design-system-context.md:252` (6 against 4) — in the document class that outranks the toolkit's design and naming rules. A check whose warnings nobody counts is a check nobody has.

## S9 · A version is changelogged once
Fixture: a standard or `SKILL.md` with two `- X.Y.Z ` entries under one heading.
Assert: `check.sh` warns `[A] <name> — two changelog entries for X.Y.Z`. Negative: a history file with sections may repeat a number across them, and is silent, because the count is per heading.
Why: a second entry under a version already shipped is a change released without a bump; `figma-components-audit` carried two 1.60.0 entries and no check saw them.
Assert also: a suffixed label counts against its `X.Y.Z` — `- 1.0.0+1` beside `- 1.0.0` warns for 1.0.0. The first fix for the real hit relabelled the second entry `1.60.0+1`, and the old `X.Y.Z ` pattern stopped seeing it.

## S10 · A command a doc tells you to run exists
Fixture: `node tools/<missing>.mjs` or `./bin/<missing>` in `README.md`, `CLAUDE.md`, a standard or a skill's `tests/cases.md`.
Assert: `check.sh` warns `[CMD] <file> — runs <path>, which does not exist`. Negative: a bare `bin/tokens` (a project repo's bin) and a path with a placeholder (`<name>`, `*`, `$`) are silent — skipped whole, never cut at the placeholder: `node tools/parity/test-*.mjs` was once checked as `tools/parity/test-` and warned.
Why: a case pointed at `tools/figma-audit/check.mjs` after it moved; a walk that runs a missing path fails at the walk, or is skipped as unrunnable.

## S11 · A job written in two projects is named before the toolkit owns it — WALKED 2026-10-01
Fixture: the registered project repos as they are (`~/Projects/*/figma-design-system/design-system-context.md` → each repo).
Assert: `node tools/toolkit-check/twins.mjs` lists every code file name two project repos both carry, minus `owned.json`'s `projectOwn` and `scaffoldOwn`, and exits 1; with nothing left, exits 0. `bin/check` shows it as a warning.
Walked: first run listed 8 (`check`, `graphics`, `parity`, `tokens`, `adapt.js`, `diff.js`, `schema.js`, `spec.js`); the four entry points were read — `bin/tokens` execs the toolkit's build in both, `bin/check` runs the toolkit's gates, `bin/parity` is judged by the engine files, `graphics` is two different jobs — and ruled with reasons, leaving the four engine files, which are the two parity engines toolkit-standard 1.5.0 §D 2 is about. A name check over function definitions was tried first and found two hits, both wrappers over the toolkit's own: dropped.
Why: `check.mjs` sees only a job the toolkit already owns; two parity engines grew where it could not look.
Assert also: names compare extension-stripped within one family (stylesheet, script, PHP, shell, Python, bin), stylesheets included, and a file carrying the token build's banner is not a twin. Walked 2026-10-02: the old whole-basename, scripts-only run was green over a hairline mixin written in both projects; the new run lists exactly two — `_hairline (style)` and `_fonts (style)` (one project generates its font faces, the other writes them by hand). Stripping without families first gave 17, of which 12 shared a name across languages (ten a component's stylesheet against another project's PHP template, plus `index` and `route`) and 3 were the token build's own output: the families and the banner cut those. That walk recorded two left; the run listed three (`_focus (style)` too), which a review found (R15).
Assert also: a ruling names the key as printed, family included (`parity (bin)` does not silence a `parity.mjs`); a partial's leading underscore is stripped, and a component's own sheet in a folder of its name (`button/_button.sass`) is skipped; a ruling that matches nothing is listed; a `scaffoldOwn` copy whose mixins differ from its source's, bodies and defaults included, is listed. Walked 2026-10-02: stripping the underscore alone gave 17, ten of them each project's own component sheet (`button`, `checkbox`, `text-input` …), which the folder rule cuts to 7 — the four bin entry points and `fonts`, `focus`, `hairline` — all ruled, so the run exits 0 with "scaffold copies match"; the old rulings, keyed without a family, were each listed as matching nothing. Project C's hairline set back to `@mixin below` (its shape before ee73282fec) is listed as `has below(), the scaffold below(width)` and exits 1; restored, 0.
Assert also: the comparison sets aside comments (line and block), module lines (`@use`, `@forward`, `@import`), SCSS against indented Sass, a signature split over lines and custom property names, and nothing else — a rule placed before the first `@mixin` is drift too (walked 2026-10-03, `tools/toolkit-check/test-twins.mjs` 8: both planted on a copy of 1a629251's `twins.mjs`, the block comment listed as drift and the leading rule invisible; both right now); a folder below the repo root carrying its own `LICENSE`/`LICENCE`/`COPYING` is not read. Walked 2026-10-02 (`tools/toolkit-check/test-twins.mjs`): the review's two plants on a hairline copy, an `inset 0 -1px 0 0` body and a `$width: 2px` default, each fail the names-only comparison's test and are listed now; the real copies still match. With the named `kirby` skip removed and no licence rule, the run lists `eslint.config (script)` from the CMS's own panel; with the licence rule, exit 0.

## S12 · A change left uncommitted for over a day is named, once, at its real age — WALKED 2026-10-02
Fixture: a scratch repo holding a modified tracked file, a staged rename, and a file copied in with `cp -p` from one dated months back; the step's Python run with the clock moved two days on, and at the real clock.
Assert: `bin/check`'s "nothing left uncommitted for over a day" lists the modified file, the rename's new path and the copied file at 2d with the clock moved, and nothing at the real clock. Negative: the rename's source path is never read as a change (it is a separate `-z` field), and a preserved mtime does not make a new file read old — age is the inode's change time.
Walked: HEAD's step at the real clock reported `274d copied.txt`; with the clock moved it also listed `a-src.txt`, an ignored file whose name the rename source's `[3:]` slice produced. The new step: silent at the real clock; with the clock moved, the three real changes at 2d and nothing else.
Why: the step cites a real six-day event and had no case; review 38 found both faults by reading.

## G1 · Executable code at the skill root is reported
Fixture: a skill carrying `generate.js` beside its `SKILL.md` rather than in `scripts/`.
Assert: warns `[G] … executable file(s) at the skill root`, with the count. Assert the negative: a skill whose code is entirely under `scripts/` and `tests/` is silent. Both were observed against the repo as it stood — two skills at the root, two conforming — rather than planted.

## G2 · Filenames are kebab-case
Fixture: a skill carrying `build_matrix_script.py` and `test_matrix.py` — planted. These were real files in `figma-contrast-matrix` when the case was written and were migrated to kebab-case on 2026-08-08, so the case is now planted rather than observed, per this file's rule that a case must not expire when the repo improves.
Assert: one warning per snake_case file, naming it. Assert the negative: `test-docgen.js`, `figma-helpers.js` and `verify.js` produce nothing. The convention is not arbitrary — every other name in this repo is kebab, and the three exceptions were the only ones.

## G3 · Clause G is debt, never a block
Fixture: the repo with five clause-G non-conformances present.
Assert: `check.sh` exits 0 and `install.sh` still links. Moving a documented entry point breaks every invocation in that skill's own `SKILL.md`, so migration is a decision a maintainer makes per skill, not something a gate forces. Assert also that `--strict` promotes them, so a release gate can still refuse.

## G4 · An engine that cannot reach its runtime
Fixture: observed, not planted — `figma-doc-generator` on 2026-08-19, against the two Figma files it documents. The skill ships a three-file engine, a documented load protocol and a hash gate; neither target file had ever been seeded, and seeding meant ~87KB of transcription through the model with no cheaper way to verify it.
Assert, on the standard: clause G requires a skill whose engine runs in a sandboxed host to (a) cache the source in host storage and document **where**, (b) gate the write on the hash rather than reporting after it, and (c) hash comment-stripped, whitespace-insensitive source. Assert the negative: a skill whose engine runs under plain `node`/`python3` needs none of this and the clause must not ask for it.
Assert, on behaviour, which is the half a grep cannot see: **the failure mode is the agent routing around the load, not the load failing.** Faced with the paste, the run hand-wrote the cell logic instead — turning a handful of scripted calls into many round-trips and re-introducing by hand a class of defect the engine does not have. A case that only checked the protocol *existed* would have passed throughout, because it did exist.
Walked both directions on the same day. Forward: the three scripts were pasted comment-stripped (87KB → 59KB), and the gate **refused** the first one — computed `2319cc71` against an expected `9a5ff502` — over a single mis-typed character class in 22KB, then accepted it once corrected; the bootstrap was then proven by deleting the globals and restoring the whole API from plugin data alone. Backward: the nicer channels were tested and do not exist — a plugin `fetch` to a localhost file server returns `Failed to fetch` (the host honours only its manifest's network allowlist), and no tool on the bridge carries arbitrary code.

## G5 · The prose tell sees every code fence, not only the tagged script languages
Fixture: planted 2026-11-11 in `skills/humanizer/references/` — a 9-line `bash` fence with a `for … in` loop, a 9-line untagged fence defining `function score`, and a 9-line `bash` fence that is one long `python3 scripts/x.py` command with its flags.
Assert: `[G] humanizer — 2 fenced code block(s) of 8+ lines`: the loop and the untagged definition count; the long command does not (calling a shipped script is not an engine). Assert the negative on the repo as it stands: no skill gains a count, because English lines in untagged fences ("for each mode…") are not shell loops, and a fence of any other language (php, yaml, json) is paired and skipped rather than read as an untagged opener. Before the fix the check knew only `js|javascript|mjs|python` fences and saw neither planted engine.
Walked: 2026-11-11 — the fixture above, observed; the repo's count, 0 before and after.

## G6 · An awk, ruby or perl fence is a script fence; a project's own language is an example
Fixture: planted 2026-11-12 in `skills/humanizer/references/` — a 9-line `awk` fence (a counting engine) and a 9-line `php` fence defining two functions and looping.
Assert: `[G] humanizer — 1 fenced code block(s) of 8+ lines`: the awk engine counts, the php block does not (php, jsx, html and css are what a project writes into its own code, as kirby-cms's 23 php templates are). The repo's count stays 0. Before the fix an awk engine was paired and skipped like any other language.
Walked: 2026-11-12 — the fixture above, observed; the repo's count, 0 before and after.

## P4 · The inlined ui-base is checked against the source it names
Fixture: a plugin whose inlined ui-base block has (a) a changed CSS rule, and separately (b) only reworded comment text.
Assert: (a) is an **ERROR** and exits 1 — a real rendering difference between a plugin and the baseline it claims to inline. (b) is **information** and exits 0 — the guidance text drifts as the baseline is revised, and failing on wording would make the check noise.
Assert the distinction is the point. The block's own first line reads `canonical: plugins/_shared/ui-base.css` and nothing verified it; three of four plugins had drifted when this was added, and the drift was **entirely comment** — the CSS rules were byte-identical. Reporting that as a rendering defect would have been wrong, and syncing it blindly would have been acting without knowing which. What the three were missing was the collision-safety CAUTION paragraph, and one of them was `lucide-icon-importer`, whose focus-ring report produced that lesson in the first place.
Assert the **scaffolder's** copy is checked too. `figma-plugin-creator/assets/ui-base.css` is a third copy of the baseline, and it cannot be removed — a skill is self-contained and must not read `plugins/_shared/`. It is the worst-placed duplication in the repo: drift there does not affect any existing plugin, it silently makes every newly scaffolded one start stale, and nothing else in the repo would notice.
Assert the **FigUI3 blocks** are held the same way (skill-standard 1.7.0 §B 4 makes them mandatory): the `figui3` CSS and `figui3-js` blocks are copies of `plugins/_shared/figui3/`, so `node plugins/_shared/sync.mjs --check` names a plugin whose block differs (walked 2026-11-11: one character planted in a plugin's `figui3-js` banner was named, then restored), and conformance §5 names a plugin with no FigUI3 block (`skills/figma-plugin-creator/tests/test-conformance.mjs` "§5: a missing or drifted FigUI3 block is named").
Assert the fixture uses the **minified** rule text (`*{box-sizing:border-box}`, no space). A first attempt searched for `box-sizing: border-box` with a space, matched nothing, changed no file, and the unchanged run was misread as the check failing to fire — a vacuous fixture reports the same as a broken check.

## P5 · The no-build type-check pair is checked, and its position is the point
Fixture: a plugin whose `code.js` carries `// @ts-check` on line 5 rather than line 2, behind a rationale comment; and separately a plugin missing `tsconfig.json`.
Assert: both are **warnings**, not errors — a displaced pragma is conformance debt, not a plugin Figma refuses to load, and clause P1's split between "cannot run" and "not yet tidy" applies here too.
Assert the check distinguishes **displaced** from **absent**, and says which. They have different fixes and different meanings: absent means type-checking was never on, displaced means someone turned it on and a later edit pushed it down. Reporting both as "no @ts-check" would send a reader looking for a pragma that is already there.
Assert the negative, because this is where the check could be vacuous: on the conforming repo it must produce **nothing at all**. It was control-passed both ways when added — silent across all four plugins, then fired on exactly one line when a comment was inserted above the pragma in a single plugin, and silent again when that was reverted.
Why the position is worth checking rather than just the presence: TypeScript honours the pragma anywhere in the leading comment block, so a displaced one still *works*. What it costs is findability — a reviewer has to read the whole header to learn whether checking is on. One plugin sat at line 5 for two versions and no check saw it; it was found by reading four files by hand during a conformance sweep, which is exactly the labour a checkable rule should not require.


## P6 · A gated API is checked against the permission it needs — WALKED 2026-09-25
Fixture: `plugins/theme-switcher`, whose `code.js` calls `figma.teamLibrary`, with and without `"permissions": ["teamlibrary"]` in its manifest.
Assert: without the permission the run is an **ERROR** naming the plugin, the API and §B 2; with it, silence. Both were walked on the day the check was added — the error fired on exactly one line, and restoring the manifest silenced it.
Assert this is an error rather than a warning: unlike a displaced `@ts-check`, the plugin loads and then throws on every call to that API, in the file, in front of the user.
Why it is worth a check at all. The plugin shipped **three versions** and passed two live test runs in real Figma files with this missing. Every `figma.teamLibrary` call threw `"teamlibrary" permission not specified in manifest.json`, and the plugin's own timeout guard caught the rejection and returned an empty list — so the symptom was "this file has no library collections", which is indistinguishable from a file that genuinely has none. It was found only when Figma put the error on screen in a third file. The guard now reports the first error it swallows, which is the other half of the fix: a check in this repo cannot see a plugin silencing itself at runtime.

## P7 · A plugin README does not carry its own version
Fixture: a plugin README with `**Version X.Y.Z**` that differs from its `package.json`.
Assert: `check.sh` warns `[8] <plugin> — README says vX, package.json vY (skill-standard §B 8)`. A README with no version line, or one that matches, is silent.
Why: §B 8 names package.json the source; two READMEs had drifted (2.0.0 against 2.0.3, 1.0.0 against 1.11.0).

## C1 · Every code-standard rule carries its reason and its evidence
Fixture: `standards/code-standard.md` as committed.
Assert: the count of numbered rules (`^[0-9]+\. \*\*`) equals the count of `*Why:*` lines and the count of `*Evidence:*` lines (toolkit-standard §C clause C). Each rule's enforcement marker is R1's.

## C2 · A candidate never carries a handle
Fixture: `knowledge/code/candidates.md`, where code-standard's candidates live since 2026-10-11 (toolkit-standard §D 21).
Assert: no line begins with a number followed by a dot. A candidate is not a rule and nothing may cite it as one; a numbered candidate would be citable, which is the failure. Walked 2026-08-21: 0 numbered items; 2026-08-22 at 1.3.0 and 1.4.0: 0 (the three candidates are bullets); 2026-10-11 against the knowledge page: 0.

## C3 · A rule about a file convention names every marker the reference file uses — WALKED 2026-09-07
Fixture: figma-standard rule 11 before 1.18.0 ("pages grouped into named categories", component pages `❖`/`🚧`) and a reader asked to restructure a 27-page library to it, with a registered reference file at hand that draws `🔷 CATEGORY` headers, `---` dividers and `AUXILIARY` last.
Assert: the rule as written lets the reader produce `❖ CAPITALS` headers with no dividers and no catch-all, and the audit detector of the day (§3.8b, `^❖`) passes that result and would have classified the reference file's `🔷` headers as furniture — the rule underspecified the convention it claimed to state.
Assert: 1.18.0 names the header marker, the divider and the pinned catch-all, and §3.8b reads `🔷` as a header.
Assert: the meta-lesson is recorded where a reader will meet it before acting: apply a file convention from a registered file's own page list, and read the rule as the summary of it, never the reverse.

## S13 · A skill that tells a project to write its own engine is named — WALKED 2026-10-03
Fixture: `skills/design-code-parity/SKILL.md` as it stood before 1.45.0 (`git show 20cbd42b^:skills/design-code-parity/SKILL.md`), which says "A second project writes its own scripts to this contract"; and every SKILL.md at HEAD.
Assert: `standards/tests/check.sh` warns `[D2]` naming the file, the line and the sentence for the old text, and warns nothing at HEAD (toolkit-standard §D 2). A sentence quoting the old wording as history ("until 1.5.x", "for a month") is not a hit.
Walked 2026-10-03: the grep the check runs, applied to the old file, hits its line 10 ("…A second project writes its own scripts to this contract…"); over HEAD's skills it hits nothing; `check.sh` exits 0 with no `[D2]` line.

## S14 · bin/check says how long each step took — WALKED 2026-10-03
Fixture: `bin/check` run over the toolkit.
Assert: every step's verdict carries its duration in seconds, so a step that got slow is visible without anyone looking for it (toolkit-standard §D 0's third question); durations are printed, never gated — nothing has fired on real content yet.
Walked 2026-10-03: `bin/check --quick` printed a duration beside every verdict.

## S15 · Deterministic work in a skill's prose is named — WALKED 2026-10-03
Fixture: every skill's `SKILL.md` and `references/*.md` at HEAD; `figma-component-descriptions`, whose fenced blocks name functions `scripts/verify.js` defines.
Assert: `standards/tests/check.sh` warns `[G]` once per skill with the count of fenced `js`/`python` blocks of eight lines or more in its prose (skill-standard §A clause G, 1.8.0); a block whose first `function`/`const` is defined under the skill's `scripts/` is not counted; a skill with none warns nothing.
Walked 2026-10-03: the sweep that preceded the check counted 59 blocks in 10 skills by hand; the check names 8 skills and 57 blocks (`figma-components-audit` 29, `figma-doc-generator` 10, `figma-component-descriptions` 6 — one of its seven exempt, every name it defines shipped in `verify.js` — `figma-variable-audit` 4, `figma-context-capture` 3, `figma-plugin-creator` 2, `figma-tokens-examples` 2, `figma-contrast-matrix` 1, an indented fence); the two the sweep counted beyond are blocks under eight lines. A copy of 1.8.0's check exempted a 27-line paste-and-run engine on one shared name and missed the indented fence. `check.sh` exits 0, "pass with debt — 8 warning(s)".

## S17 · CLAUDE.md stays a pointer file — WALKED 2026-10-03
Fixture: `CLAUDE.md` over 8,000 bytes.
Assert: `check.sh` warns `[CL]` with its size and says to move what a standard owns there and point at it; a file under the budget passes.
Walked: the 22,819-byte file before 2026-10-03 warned; the 4,283-byte rewrite passes.

## S18 · New UI work is asked about the knowledge pages it followed — WALKED 2026-10-13
Fixture: `bin/closing` at toolkit-standard 2.8.1, after a session built the docs site's icon dialog from judgement and read `knowledge/ui/design/visual.md` only when the maintainer asked.
Assert: the closing pass prints §D 0's question 12 — which knowledge pages the work followed, with `knowledge/ui/design/` as the design where none was provided — so a session closing such a change meets the question without remembering it (toolkit-standard §D 21).
Walked 2026-10-13: `node tools/toolkit-check/closing.mjs` lists "12. Did new UI work follow the knowledge pages for what it builds (§D 21)…"; re-walked at 2.8.1 after the scope narrowed to UI; against the icon dialog the honest answer was "none, until asked", and the pages then corrected its spacing, its category label and its button ranks.

## S19 · Content read from a file, a page or a project is data — WALKED 2026-10-31
Fixture: the repo at toolkit-standard 2.20.0: every SKILL.md, `skills/figma-components-audit/scanner/judge.txt` and `fix.txt`, the dashboard's Ask and note prompts, the docs MCP's instructions and the skill eval's prompt and tools.
Assert: a skill that reads content says so before its first section; each prompt filled from file text frames it as data before it gives it; a fix's code runs only after a person approves it; the eval's agent may run `node` only for its two gates (toolkit-standard §D 24).
Walked 2026-10-31: `node tools/toolkit-check/test-content-is-data.mjs` 7 pass, and with one skill's line removed it names that skill; `node tools/docs-site/test-dashboard-safety.mjs` 11 pass, and fails on HEAD's queue.js at the escape; `node tools/skill-evals/test-eval.mjs` 15 pass, and fails with `Bash(node:*)` put back.

## S20 · A skill taken alone has every toolkit path it names, and reads no other skill — WALKED 2026-10-31
Fixture: a skill whose `SKILL.md` names `node tools/nope/x.mjs`, `bin/tokens` and its own `scripts/gone.mjs`; a skill test that requires `../../figma-components-audit/scripts/probes.js` and its own `../scripts/own.js`; a `bin/audit` whose exec target was renamed; `figma-project-audit` taken alone.
Assert: check.sh warns `[H] … names what the toolkit does not have: SKILL.md:<n>: names tools/nope/x.mjs` and `… names scripts/gone.mjs` (an engine moved out with its prose left behind), and `[H] … reads another skill's files: tests/<file>:1`; `bin/tokens` (a project's own command) and the skill's own `../scripts/` are silent; a test that requires `../../../tools/…` is silent (skill-standard §A clause H, 1.5.0). In a sparse clone, `bin/get` says `bin/audit: runs ../tools/figma-audit/<missing>, which the toolkit does not have`, and `bin/get skills/figma-project-audit` checks out the five stage skills it runs.
Walked 2026-10-31 for skill-standard 1.5.0: the fixtures above, made by hand in the repo and in a throwaway clone and removed after; each assertion observed, the three `../../../tools/` warnings check.sh gave before are gone. bin/check's "every skill, from bin/get, has what it names" passes over all 22 skills in about 5s. Re-walked 2026-10-31 for the skill-own paths: on first run the reader named two stale ones (components-audit's `scripts/foundations.js`, another skill's file, and an `assets/` page it no longer ships), both reworded; with the moves of phase 4 it names every root path not yet committed, and none once they are.

## S21 · No test needs this machine's home — WALKED 2026-11-01
Fixture: in a throwaway clone, a tracked `test-*` file holding `command: 'cd ~/Projects/toolkit && bin/check'` (the line that reached CI red), `/Users/me/Projects/y`, `/Users/first.last/Projects/y`, `$HOME/Projects/z`, `${HOME}/Projects/z`, `"$HOME"/Projects/z` and `~/projects/toolkit`, a comment naming `~/Projects`, a line carrying `machine-path:`; and `~/Projects` in a tracked file not named `test-*`.
Assert: bin/check's "no test needs this machine's home" fails on those seven lines and no others; on the repo itself it passes.
Walked 2026-11-01 for toolkit-standard 2.23.0: the fixture above, each assertion observed, then removed with the clone.
Walked 2026-11-20 for 2.46.0: the scans read untracked files too (`git ls-files -co --exclude-standard`); an untracked `tools/zz-probe/probe.mjs` building `path.join(home, 'projects')` failed "no tool builds a project's path itself" on `bin/check --quick`, then was removed. Before the change owners.mjs passed untracked and failed at the push.

## S22 · Every knowledge item carries a weight — WALKED 2026-11-11
Fixture: a knowledge page with a weighed item, a bold-led item with no weight, one starting with a word that is not a weight, a *Cases* bullet and a fenced bullet.
Assert: the bare item and the wrong word are refused with file and line; the weighed item, the case and the fenced line pass (toolkit-standard §D 21). On the repo before the sweep it listed all 5,908 items, the count the sweep's own finder gave.
Walked 2026-11-11 for toolkit-standard 2.27.0: the fixture above, each assertion observed in the test run (93 passed).
Walked 2026-11-11 for 2.29.0: a blind re-weigh of 100 items (20 per weight) matched 58, 84 within a level; contested least (3 of 20). The 69 contested items rechecked: 7 changed after review. Pointer clause ruled by the maintainer.
Walked 2026-11-11 for 2.30.0: the 438 required items citing nothing were rechecked; 351 now cite their spec or rule (check-standards resolves the standard-rule ones; a review of 46 found 4 wrong, fixed), 87 lowered. bin/closing prints question 13.
Runs: node tools/toolkit-check/test-check-standards.mjs — "an item with no weight is refused, a weighed one passes", "…and one with a word that is not a weight", "…but a Case and a fenced line are not items"

## S23 · Restated prose agrees with its owner — WALKED 2026-11-11
Fixture: a tree with a README running a script with a flag it reads and one it does not, a command whose file is gone, a tool README missing a script, a registered value stated wrong, a changelog and a case record; and a git repo whose standard changes one of two rules, cited by a README, a guide and a note.
Assert: each mismatch is refused with its file, history records are skipped, and an owner that lost the value is refused; the gate names the README citing the changed rule only, not the guide citing the unchanged one, the note, or a README the work touched (toolkit-standard §D 22).
Walked 2026-11-11 for toolkit-standard 2.28.0: test-restated 7 passed; test-gates 37 passed; on the repo, restated.mjs clean and the gate listed ten guides citing §D 12, 13, 21 and 22.
Runs: node tools/toolkit-check/test-restated.mjs — "a registered value that differs from its owner is refused"; node --test tools/claude-hooks/test-gates.mjs — "names the guides that cite a rule the work changed"

## S24 · A skip-if-unchanged cache hashes every input and is shown selective — WALKED 2026-11-16
Fixture: the self leg's fingerprint (component-contract eval.mjs `selfInputs`, `closureHashes`, `scopedTo`): a library where A places B, B places C through a variant, D alone; sheets scoped and unscoped.
Assert: a change to C moves A, B and C and not D; a change to what all share moves every one; a sheet whose rule reaches past its element counts as unscoped (toolkit-standard §D 0 question 4). On the projects, the hashes are the same twice, and a probe changing one contract (spinner) moved it and its 17 placers only, the file restored byte for byte.
Walked 2026-11-16 for toolkit-standard 2.37.0: test-eval 21 passed; the closure mutant (placed components not followed) fails it; three reviews each found an input the hash missed (whole-library token ties, house settings, fonts and the shared DOM helper), all now hashed; --twice --jobs 4 read 63 of 63 and 40 of 40 the same.
Runs: node tools/component-contract/test-eval.mjs — "a change to a placed component moves it and every component that places it, through a variant too, and nothing else", "and a change all share moves every one", "a sheet whose every rule names its element is scoped; one rule past it is not"

## R1 · Every rule says how it is enforced, and a named check exists — WALKED 2026-10-08
Fixture: throwaway trees in which a rule has no marker; a `*Checked:*` pair names a file that no longer holds its string, or a path that does not exist; a path names a project's own file; a standard has no handle pattern; a rule is marked *No check yet.*
Assert: each is refused, naming the standard and handle, except the project's path, which is an example and not verified, and *No check yet.*, which passes and is counted as debt. A standard the check cannot read is refused, never skipped.
Runs: node tools/toolkit-check/test-check-standards.mjs — "a rule with no enforcement marker is refused", "a *Checked:* pair whose file no longer holds its string is refused", "a *Checked:* path that does not exist is refused", "a path outside the repo's own folders is a project's example, not verified", "a standard the check has no handle pattern for is refused, not skipped", "a rule marked *No check yet.* passes and is counted as debt"
Assert also (walked 2026-10-30, the six fail on HEAD's check and pass on the new one): a `;` with no pair after it is refused, whether a path with no test name, a name broken across a line or a dangling `;`; a name holding a double quote is refused, not checked as its first part. On the repo the first shape found two: snapshot-standard rule 23 named `test-router.mjs` with no test, and figma-standard rule 44 repeated its marker after a `;`.
Runs: node tools/toolkit-check/test-check-standards.mjs — "a second pair with no test name is refused, not passed", "a second pair whose name breaks across a line is refused", "a dangling ; before the next marker is refused", "a name holding a double quote is refused, not checked as its first part"

## R2 · History is one line of reference per version — WALKED 2026-10-08
Fixture: a standard whose version has no history line; a history entry long enough to carry reasoning; a standard with its own `## Changelog`.
Assert: each is refused (toolkit-standard §C clause A).
Runs: node tools/toolkit-check/test-check-standards.mjs — "a version with no history line is refused", "a history entry longer than one line of reference is refused", "a standard carrying its own changelog is refused"

## R3 · A citation resolves, and a moved one heals — WALKED 2026-10-08
Fixture: a citation of a rule its standard does not have; a list of real rules and a fenced example; a citation a history file's `| Was | Now |` map retires, in either case, beside a longer number and a changelog section; a retired standard's name, and a list in its old form.
Assert: the missing rule and the retired citation are refused with file and line; the list and the example pass; `--fix` rewrites the retired citation through the map and touches neither the longer number nor the history.
Runs: node tools/toolkit-check/test-check-standards.mjs — "a citation of a rule its standard does not have is refused", "a list of real rules passes, and a fenced example is not a citation", "a citation a history map retires is refused", "--fix rewrites it through the map, either case, and leaves other numbers and history alone", "a retired standard's name, and a list in its old form, are refused"
Assert also (walked 2026-10-30): a standard citing another file's section by its heading names a heading that file has (toolkit-standard §C clause B); on the repo it found §D 1's and §D 13's `README.md` sections, which had moved. A bare part with no handle (`§A for …`) is not a citation the check resolves: its owner by letter would be skill-standard, which has an §A, so §D 13's stale one was read, not caught.
Runs: node tools/toolkit-check/test-check-standards.mjs — "a standard citing a heading its file lacks is refused", "…and one in a file that does not exist", "…and a heading the file has passes"

## R4 · Values live in the settings, registered and stated once — WALKED 2026-10-08
Fixture: an unregistered house default or project key; a project restating a house value (a multi-line one included); a scanner reading an unregistered key, quoting a house value, writing a marker or a rule number; a key read only in a comment.
Assert: each is refused; `--fix` removes a restated value and only its lines, keeping the author's layout; a house word in ordinary English, and a literal the allowlist names with a reason, pass (toolkit-standard §C clause F).
Runs: node tools/toolkit-check/test-check-standards.mjs — "restating a house value is refused, booleans included", "--fix removes only the restated lines and keeps the author's layout", "a scanner reading an unregistered key is refused, dotted or bracketed", "a house value quoted, in a regex or as variant syntax is refused; in ordinary English it is not", "a registered key read only in a comment counts as unread", "an allowlisted literal passes"

## S25 · Memory is one file per project, in one shape — WALKED 2026-11-26
Fixture: throwaway memory folders: one in shape; one with two memory files; an index linking a missing file, missing a file and holding a loose line; an index of 206 lines; frontmatter with another name, no description and an undocumented type; a 26 KB file; a heading dated 56 days back and one dated loosely; a Stop whose transcript wrote into a broken folder; a project folder with sessions named, unnamed, live, kept and old.
Assert: the folder in shape passes and each break is a finding with its file; two files pass only in the toolkit's own folder; an old date is a warning, never an error; the Stop is blocked once with the finding; --prune deletes only the unnamed, non-live, unkept session past a week, with its folder, never the memory (toolkit-standard §D 25).
Walked 2026-11-26 for toolkit-standard 2.50.0: test-check 8 passed, test-sessions 2 passed, test-hooks 7 passed (after review: the Stop blocks only on files written and the index, once per file and rule; a session open in ~/.claude/sessions is live however idle); the frontmatter case caught a real bug (an empty description read the next line); on the machine the check found 7 findings and 3 warnings across eleven folders before the refactor.
Runs: node tools/memory-check/test-check.mjs — "two memory files are one too many", "a dated heading"; node tools/memory-check/test-sessions.mjs — "--prune deletes the stale one"; node --test tools/claude-hooks/test-hooks.mjs — "breaks toolkit-standard §D 25 is blocked once"

## S26 · A review leaves no Medium or Low behind — WALKED 2026-11-26
Fixture: a review round that returns one High, one Medium and two Lows.
Assert: the gate's message asks for them too ("Mediums and Lows too"); the round closes with each fixed or named under Open: with its blocker.
Walked 2026-11-26 for toolkit-standard 2.51.0: test-gates passes with the new assertion.
Runs: node tools/claude-hooks/test-gates.mjs — "a review leaves no Medium or Low behind".

## S27 · A modal stays centred — TRACED 2026-11-26
Fixture: a dialog pinned to the top to stop it jumping as a field appears.
Assert: the review cites design-standard rule 21; the fix is the largest state's height, centred, under the cap; a narrow screen's full-screen or sheet form is not flagged.
Traced: 2026-11-26 for design-standard 1.8.0 — read by `tools/toolkit-check/closing.mjs` "judgement rules to read against this change" at a dialog's review.

## S28 · A rule written to memory is refused — WALKED 2026-11-26
Fixture: throwaway memory folders: a file of type feedback with a **Why:** line; a project file with "- Never push on red." and "- **Always** ask."; a project file with an undated section; a reference file with an undated section.
Assert: the first three are `rule` or `undated` errors; a line inside a code fence and the reference file's section are not; the Stop hook blocks a turn that wrote one (as §D 25's other findings).
Walked 2026-11-26 for toolkit-standard 2.52.0: test-check 10 passed.
Runs: node tools/memory-check/test-check.mjs — "a rule is never memory", "every section of a project file is dated state".

## S29 · A skill with a `use_figma` route sends nothing that route refuses — WALKED 2026-11-27
Fixture: a skill whose SKILL.md offers a **Without the bridge** route, one of its `scripts/*.js` planted to call `await figma.loadAllPagesAsync();`, then `figma['loadAllPagesAsync']()`, then only a `//` comment and a JSDoc block naming the call.
Assert: `check.sh` reports `ERROR [K] <skill> — scripts/<file> calls loadAllPagesAsync, which use_figma refuses` and exits 1 for either call; for the comments alone it is green. A call on a line that also holds a URL (`"https://…"`) still counts; a mention in a string counts too, by design: a script names the call only in a comment. A script over 50,000 characters is refused the same way; that half was not planted.
Assert the negative: a skill whose SKILL.md offers no such route (components-audit, whose scanner calls it and runs only over the bridge) is not checked, nor one that only mentions `use_figma`.
Walked: figma-component-descriptions' `enumerate.js` planted with the call, exit 1 with the line above; figma-file-diff's `inventory.js` planted with the bracketed call (exit 1) and with the comments (green); each restored.

## S30 · A project reports, the toolkit fixes — WALKED 2026-12-05
Fixture: a temp state folder (`TOOLKIT_STATE_DIR`) and temp git repos: two projects reporting the same gap, a toolkit repo whose `origin/main` carries `Report: <id>` trailers, one commit touching a test and one not.
Assert: `bin/report open` exits 1 without `--repro`, `--expected` or `--actual` and writes nothing; the same gap from a second project adds a reporter, never a second entry, and the id carries no label; only the trailer on the test-touching commit settles; the settled report is listed at the reporting project's start with its repro until `bin/report confirm`; a `ruling` triage routes it back to the project and off the toolkit's list; a claim lapses an hour after its session last acted; a project commit's `Toolkit: report <id>` passes `loop.mjs` only for an id in the store (toolkit-standard §D 8).
Assert also (2026-12-18, impact): `bin/report open` exits 1 without `--impact blocks|wrong|slow|minor`, a notice ruled back at once excepted; a join, its own reporter's too, ranks it by the worst given and adds its `--blocking` work on one line; `list` and the session-start listing say `impact: …`, `not given` for an older report, ranked by impact, then reporters, then age (test-reports).
Assert also (review round 1): a moved line or other spacing is the same report, `--same` joins one worded otherwise; a repeat after a settle or close reopens it; a reporter's label and folder are stored as `<project>`; a claimed report refuses the stop once (test-gates, test-hooks).
Assert also (review round 2): the tool and place are never scrubbed, so the id is the same whoever reports; the label goes inside names (AcmeButton, acme_tokens.json) but not where it is a segment of the toolkit's own tree (knowledge/web/), a folder only whole (acme-old stays) and without case on macOS; `open` from the toolkit is refused; a duplicate closed with `--same` sends a repeat to its target; a confirmed ruling raised again reopens; a reopen restarts age, claim and triage.
Assert also (2.70.0): `open` from the toolkit or a worktree of it files under the reporter `toolkit`, its own files not refused and nothing scrubbed; a project naming its own file is still refused; a report filed by `toolkit` is done once a `Report:` commit settles it or a `ruling` triage routes it, and beside a project only that project's confirm is waited on; `confirm` from the toolkit, and `open` from a project repo named `toolkit`, are refused.
Assert also (review round 3, the redesign): a report's id is its tool, its file and a random part, never its wording, and an id from before a migrate still finds its report (a claim, `--same`, a `Report:` trailer); `--tool` is a toolkit tool folder and `--where` a file the toolkit has, both toolkit-relative; a second report on that tool and file is asked `--same <id>` or `--new`, and nothing is written until it answers; a reopen records the commits that settled it, which no longer settle it; a reopen or a confirm whose toolkit checkout lacks the fix is told to pull first; a `--same` cycle at close is refused; only the reporter's folder is rewritten, and a place in the project or a folder outside git is refused; the push's and bin/check's name check matches a name of five letters or more inside an identifier, a three-letter one only as a word (test-pre-push-names).
Assert also (review of the redesign's fixes): the tool is read from `--where`'s file, a `--tool` that names another is refused, and an old report's tool is read the same way, so a new report on its file is asked `--same` or `--new`; a bare tool name two folders share is refused with both; the close-cycle walk follows an old id.
Assert also (its third review): a place in other case is the file as the disk spells it on macOS; an old report whose file is gone keeps its named tool (its folder where one has the name); `--tool` on a root file is told to leave it out, and a top folder a tool folder also names is refused with both; `bin/report hold <id> --why` by the claimer keeps the Stop hook off its claim for a day, listed as held, then refuses again.
Walked 2026-12-02 for toolkit-standard 2.57.0 after the redesign and its review: test-reports 28 passed, the redesign's 6 new or rewritten cases seen failing against round 2's reports.mjs, the review's 4 against the redesign's, its second review's 3 against e5ca3cc59's, and its third review's 4 against c310fff5f's; test-pre-push-names 25 passed, failing against the old project-names.sh. Before it, the first 12 seen failing against an empty stub, round 1's 9 new or amended against the earlier reports.mjs, and round 2's 5 against round 1's; the claim-gate cases in test-gates and test-hooks seen failing with the stop's `stopHookActive` check removed; `bin/report open` with no `--repro` in a temp state folder: exit 1, "--repro is required".
Runs: node tools/claude-hooks/test-reports.mjs — "open refuses without a repro", "adds a reporter, never a second entry", "a trailer on a commit that touches a test settles", "a ruling is routed back to its reporters", "a project commit may name a report as its Toolkit: value".

## S31 · A skill names the mode it runs in, never one agent host alone — WALKED 2026-12-02
Fixture: type-scale's SKILL.md and `references/choices.md`, a line planted at the end of each in turn and removed after.
Assert: `check.sh` reports `ERROR [L] <skill> names one agent host alone: <file>:<line>` and exits 1 for "In Claude Code, run it." and for `python3 ~/.claude/skills/x.py` in a code span; a line naming a host beside another (`Claude Code, Codex`), `CLAUDE.md` beside `AGENTS.md`, or a name in a code span (`figma-claude`) is green; `CLAUDE.md` alone in a code span is an error (skill-standard §A clause L, toolkit-standard §D 26).
Assert the negative: a skill with a `**Host:** <host> — <why>` line is not read; with that line removed, checkin is (its memory path is reported).
Assert also (review round 2): lowercase `claude code`, "Anthropic", `$HOME/.claude` and `/mnt/user-data` are errors; a `**Host:**` line without `— <why>`, or below line 15, exempts nothing.
Assert also: `install.sh`, run with `HOME` a temp folder, links all 26 skills into `.claude/skills`, and the 23 not host-bound into `.copilot/skills` and `.agents/skills`; a host-bound skill's link of ours in another folder is removed; a real folder of the same name moves to `<folder>.backup/`. bin/check's sparse install step asserts both new folders.
Walked: each plant above, one at a time: the two breaches exit 1 with the line above, the allowed line green; the first walk found a code span holding `~/.claude` passing, because the inner match reset `$1`, fixed by taking the span first. `HOME=<temp> SKIP_CHECKS=1 SKIP_SERVICES=1 bash install.sh`: exit 0, 26 links in each folder. Round 2: each new pattern planted in type-scale exits 1, the allowed line green; checkin's Host line cut to `**Host:** Claude Code` is reported; install.sh into a temp home holding a real `humanizer` and a stale `checkin` link in `.agents/skills`: 26, 23, 23 links, humanizer moved to `.agents/skills.backup/`, the checkin link gone. Round 3: `.agents/skills` a link to `.claude/skills`: exit 0, the three host-bound skills stay in Claude Code's folder; install.sh decides host-bound by check.sh's own test. Round 4: the test moves to `bin/host-bound`, which every sparse clone holds, and folders compare by `-ef`: `.agents/skills` linked to `.CLAUDE/skills` keeps the three. bin/check's sparse step installs checkin alone in a clone without standards/tests: Claude Code's folder only; with install.sh's test replaced by `false`, the step fails naming checkin in all three folders.

## S33 · An exit sweep's mechanical kinds are refused where they are made — WALKED 2026-12-05
Fixture: a temp git repo with a tracked `coverage.json` waiving a cell for "stage S4b", the same words in a tracked `.md` and an untracked `.json`; planted script text with named numbers.
Assert: `waiversNaming('S4b')` lists only the tracked JSON line, `waiversNaming('S4')` nothing, `s4b` the same line, and a grep that cannot run throws (`node tools/shared/test-status.mjs`); `bin/status --exit` is refused without `--sweep`, logs the counts with its code, and logs 1 for an exit that passes while such a waiver remains; a bare `const A = 3;` is listed, a comment on its line or directly above its run of named numbers clears it, one above another declaration does not, a unit and a format version say themselves, and the toolkit's own tools/ have none bare (`node tools/toolkit-check/test-constants.mjs`) (toolkit-standard §D 28).
Walked: both suites green (test-status 30 passed; constants: 241 files).

## S32 · A `required` knowledge line names its owner — WALKED 2026-12-05
Fixture: a temp knowledge folder with `[required]` lines carrying no owner, and others carrying a `spec:` pointer, a rule handle ("code-standard rule 4"), a section handle ("toolkit-standard §D 21"), a link, or a WCAG number that resolves in wcag-sc.json (and `1.9.9`, which does not); `[strong]` and unweighted lines matching a pattern; a fenced line, a heading and a README.
Assert: `--check` exits 1 naming `file:line` for each ownerless `[required]` line; each owner form passes and an unresolvable number does not; a line without `[required]` never fails; the listing without `--check` exits 0.
Walked 2026-12-05 for toolkit-standard 2.64.1: test-kb-restated 6 passed, seen failing against the ledger module (no `ownerless` export).
Runs: node tools/shared/test-kb-restated.mjs — "a [required] line with no owner fails, naming file:line".

## S34 · An agent's report and a resumed long-context agent are held to §D 28's token rules — WALKED 2026-12-14
Fixture: a session folder whose agent's last request carried 250k tokens and another's 40k; reports of 15, 16 and 13 lines plus one 600-character line; settings files with and without the matcher and the SubagentStop entry.
Assert: 15 lines pass and 16 are refused at SubagentHandback (deny) and at SubagentStop (block once, a transcript that lists SubagentHandback among its tools included, never on a stop after a block); "rebase", "run the suites" and "the land log" sent to the 250k agent are denied, substantive work, a rebase only mentioned, a re-run of an analysis and the 40k agent pass, a peer session's name reads nothing; the start names a missing matcher or SubagentStop entry (`node tools/claude-hooks/test-economy.mjs`) (toolkit-standard §D 28).
Walked: test-economy 6 passed (review round 1: the stop check had skipped every live agent, whose transcript names SubagentHandback among its tools); `agentContext` on a live agent transcript read its last request (100565 tokens).

## S35 · An agent's model, a long log, a run of reads, a long session, idle MCP servers and the user's CLAUDE.md are held to §D 28's token practices — WALKED 2026-12-15
Fixture: Agent briefs (mechanical, searching, research, a review, build work, a fork, a custom type, each with no model, a cheaper one and the default, and with CLAUDE_CODE_SUBAGENT_MODEL set); Bash commands with and without a tail, grep or redirect, and in the background; transcripts with a prompt and 8 to 12 calls of one read tool after 30 in an earlier turn, and an agent's own; a session whose last request carried 150k and 99,999 tokens; a project folder of eleven sessions offering three MCP servers, one called by a session, one by an agent; a home folder with a CLAUDE.md of 1,500 and 1,501 words, and none.
Assert: a call to a built-in agent that names no model is denied whatever its work, research and review included (since 2.86.0); a mechanical brief on the session's model is denied until it names haiku or sonnet, a searching one advised; review and build work naming the default model, a fork, a custom type and a set environment pass; each long-output command is advised and each trimmed or background one is not, once a session through the hook; the 10th read call of one tool in a turn is advised and the 9th and 11th are not, nor another tool's, the earlier turn not counted, an agent's run counted in its own transcript; the 150k session is told once at its prompt, the 99,999 one never; the uncalled server is named, the two called ones not, fewer than ten earlier sessions say nothing, the start reads a cached line and refreshes it only when missing or a day old; the [CL] warning at 1,501 words only; the start names a matcher missing Agent, Read, Grep or Glob (`node tools/claude-hooks/test-economy.mjs`) (toolkit-standard §D 28).
Walked: test-economy 12 passed, seen failing first (the new exports missing); the Read hook ran in about 50 ms. Review round 1: build briefs beside a mechanical step ("update … then run the tests") were refused, now passed by length and a wider verb list; a cheaper session or a full model id passes; a compaction since the last request reads no context; offered servers come from deferred_tools_delta rows only, and a grep that cannot read a file names nothing idle; the Bash mark is written only when the advice is printed. On this machine idleMcp then named four servers never called in the toolkit's last ten sessions.

## S36 · A stage made current is re-validated, with its token plan, before its first full-size edit — WALKED 2026-12-15

Fixture: a staged plan seen first at S0, then S1 made current after S0's logged exit 0; Revalidated and Tokens lines dated the day before, missing `before:` and `moved:`, without `holds` or `adjusted:`, a Tokens line without `budget:`, then whole (holds, and adjusted); the record file with a first sight, the same stage seen again, and a change; the same plan moved to a new path at S1; a plan first seen at S0 after the rule's start, and one first seen at S1 on its start day; a stage current before 2026-12-15; bin/status on the same plans.
Assert: the first current stage passes; S1 is refused until both lines are there, dated on or after it became current, each clause answered and a verdict given; the record writes only changes, the first `first`; after the rule's start a first sight owes both lines unless its stage is the table's first row, so the moved plan still owes them; a first sight on the start day, and a stage current before it, owe none (`node tools/claude-hooks/test-gates.mjs`); bin/status's Table 0 says `unvalidated` with what is missing under 80 columns, and not once written (`node tools/shared/test-status.mjs`) (toolkit-standard §D 28).
Walked: test-gates 69 passed and test-status 81, each seen failing with the gate call and the status line taken out (the re-validation test and "a stage made current shows unvalidated"). Review round 1: keyed by the plan's path, a moved plan was seen first and owed nothing (S1 owed 2 gaps, 0 after a `mv`); a first sight now owes past the start day unless at the table's first row, the re-validation test seen failing without it. No stabler key: a plan carries no id, and its title and Aim are what a re-validation edits.

## S37 · A long session stops once to hand off for a /clear, and only the start from its /clear reads it back — WALKED 2026-12-15
Fixture: a main transcript whose last request carried 150k tokens, then 99,999, then 150k again; a state folder holding the hand-off record and the session's plan; a second session's start from /clear and from startup in the same project folder; the first session's prompts "carry on" and "/clear", another session's prompt; the loose-ends stop check given the prescribed ending with a worktree's unlanded commits and the worktree itself in the session's state.
Assert: the stop blocks once per crossing, naming each hand-off step and ending on `Open:` and `Needed from you:` with /clear and /checkin as numbered lines, and the ending, filled in, passes the stop check where the old one-line ending is blocked; the start from /clear reads the record back once, names the plan and asks before taking it up, never `mv`; a plain start hears nothing; the first session's next prompt drops its record, so the other session's /clear hears nothing, while "/clear" and another session's prompt drop nothing (`node tools/claude-hooks/test-economy.mjs`) (toolkit-standard §D 28).
Walked: test-economy 15 passed, the three /clear tests seen failing with the fix taken out. Review round 1: a session stopped at 150k that kept working left its record, and another session's /clear was told to move its live plan; the one-line ending was blocked on the re-stop for want of an `Open:` line and by unlanded worktree commits.

## S38 · Before a compaction the main session saves its rulings and lessons to its plan and prunes it, once a cycle — WALKED 2026-12-18
Fixture: a transcript whose last request carried SAVE_AT − 1 tokens, one at SAVE_AT, one at SAVE_AT with a compaction after it; a plan of PLAN_LINES + 1 lines, one with 10 head lines above a long `# Log`, and one not written; the hooks run as Bash and Read calls of the main session and of an agent, a start from a compaction, a plain stop, a stop after another gate's block, and a call with no session id.
Assert: nothing below SAVE_AT, nor after a compaction with no request since; at SAVE_AT the ask names the context, the plan's path, the Rulings and Lessons sections, `# Log`, what stays, and the plan's head against HEAD_LINES and whole against PLAN_LINES (each one over said), the plan named even when not written; the mark is written only once the ask is printed, and it is asked once until the start after a compaction clears it; a Bash or Read call of the main session gets it as advice, an agent's or one with no session id never; a plain stop and a stop after another block get it as a block; the start after a compaction names the plan's Rulings and Lessons first.
Walked: test-economy 16 passed. Review round 1: the mark was written before printing, Read calls and stops after a block never asked, the whole plan was counted where pruning shortens the head; the first stop placement read the hand-over before its state existed, caught by the plain-stop case.
Runs: node tools/claude-hooks/test-economy.mjs — "near a compaction, the session saves its rulings and prunes its plan first, once a cycle".

## S39 · A measured stage's causes are ranked by the units they complete, each a mechanism or a detail, and each project's phase is said — WALKED 2026-12-18
Fixture: three projects' differing rows: a width gone at depth two in two units of one project and one of another, a field gone in one unit, an offset at depth two in one unit and at depth three in two units of a third project; then the first project alone, and with a third unit of its width shape.
Assert: the width shape is one mechanism over three units, completing two, spanning two projects, and ranks first; the one-unit shapes are details, the depth-three offset over two units a mechanism; the first two projects are in mechanics, the third in detail, a project with no rows none; the first project alone is in detail and with the third unit in mechanics; one component read on two legs is one unit, and a prop's row keeps `props` in its shape (`node tools/component-contract/test-eval.mjs`) (toolkit-standard §D 28).
Walked: test-eval 566 passed; with a mechanism needing three units the causes case fails, with the spanning test dropped the phases case fails, and with the leg suffix kept in the unit the legs case fails. Review round 1: two legs counted as two units, a prop merged with a part's field, the judgement half carried no *Reviewed:* pair.

## S40 · Every prompt of a session whose plan is open carries the Aim's method lines and the Rulings, capped — WALKED 2026-12-18
Fixture: a plan whose Aim holds prose (one line opening "Success is"), `success:`, `**method** (`, `+ execution:` and `1. exits:` lines and a `### Method` sub-heading, a Goal with a `method:` line, a Rulings section in its head with a ruling over two lines, a Lessons section and an older Rulings section under `# Log`; the same plan with 400 more dated rulings; one whose `exits:` line is longer than the cap; one with no method lines or Rulings; one marked `Status: done`; none; the prompt hook run after a start from a compaction with a person's ask, then a scheduled sweep's, a task notification, a teammate's message, a local command's output, the closing pass's items pending, an agent's call, the gates off, and from a folder outside the toolkit.
Assert: the first ask gets the head line "Before answering, check the ask against these; …", the plan's path, each Aim method line whole, the sub-heading's body and each head ruling whole with its second line; never the Aim's prose, the Goal's line, the Lessons or the Log's rulings; the unchanged sweep gets that line alone, pointing back; the notices get nothing; with items pending, both go; at 400 more rulings the whole stays within `PROMPT_PLAN_CHARS`, the Aim and the newest rulings kept, the oldest gone, the rest named with the plan's path; a line over the cap is left out and the rulings after it still go; the agent, the gates off, the outside folder, the plan with neither, the done plan and no plan get nothing (`node tools/claude-hooks/test-hooks.mjs`) (toolkit-standard §D 28).
Walked: test-hooks 17 passed, the case seen failing before `planBrief` existed and again on its first version (be32986e). Review round 1: the brief repeated whole on every prompt (about 2.5k tokens each, some 60k over a day of sweeps), cut the newest rulings first and stopped at the first line over the cap; numbered and `+` method lines were missed, prose opening "Success" taken. Today's plan: 9,861 characters (about 2.5k tokens) the first time in a context and on each change, 299 characters a repeat.
Runs: node tools/claude-hooks/test-hooks.mjs — "every prompt of a session whose plan is open carries the Aim's method lines and the Rulings, capped".
