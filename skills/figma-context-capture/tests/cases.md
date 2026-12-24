# Eval cases — figma-context-capture (v3.7.0)

**Walked: 2026-12-24 for 3.7.0** — C29 added; C24 re-read and holds, its rows being a set whose root is the control; the table is read in `tools/shared/test-kb-facts.mjs`.

**Walked: 2026-12-23 for 3.6.0** — C16 changed: the registry's libraries stand in one order whatever the machine's locale; `node tests/test-passes.mjs` passes, the new assertion seen red first.

**Walked: 2026-12-22 for 3.5.1** — C26 added, as it says of itself; one line on where a missing fact is named is new in SKILL.md, and no other case reads it.

**Walked: 2026-12-08 for 3.4.1** — step 5 and the template's Component kinds paragraph reworded (Kind `none`, a part in Name); C24 re-read and holds, its rows unchanged; the reader's `none` is executed in figma-component-descriptions D28.

**Walked: 2026-12-07 for 3.4.0** — C25 added and traced to pass G's page surfaces bullet; C23 and C24 untouched; `node tests/test-passes.mjs` passes.

**Walked: 2026-12-07 for 3.3.0** — C23 added and traced to pass G and the template's audit-settings `a11yTarget`; C24 untouched (the Component kinds table is not read by it); `node tests/test-passes.mjs` passes.

**Walked: 2026-12-07 for 3.2.0** — C24 added and traced to step 5 and the template's `Component kinds` table; its reader executed in `tools/shared/test-kb-facts.mjs` 26/26; `node tests/test-passes.mjs` 81/81. The rest assert the passes and other sections, and hold.

**Walked: 2026-12-04 for 3.0.0** — decisions move to `decisions.md` beside the context document (report 76a11917): C22 added and walked against SKILL.md (*Recording a decision*, step 7), references/assembly.md (*Where the document goes*) and both templates; C5, C8, C10, C11 and C20 read against the reworded lines (no counts in either file, the repo not demoted to working notes, the overrides and their ruling, the open items now in decisions.md) and updated where they named §6 or §8; the rest assert the passes and §1–§5, and hold. `node tools/snapshot/test-rulings-log.mjs` 30/30 reads the decisions template's placeholder as no ruling and the split context template as holding none.

**Walked: 2026-12-02 for 2.19.4** — the template's header and deployment note reworded; no case reads their words (C-cases read the sections' structure), so each holds.

**Walked: 2026-12-02 for 2.19.3** — C3 read against step 7 as reworded: it holds.

**Walked: 2026-12-02 for 2.19.2** — skill-standard §A clause L, review round 2: every case read against the reworded lines; each still holds (C3 reworded to the modes).

**Walked: 2026-11-26 for 2.18.0** — one line of prose naming the enable call; C1–C19 assert the passes and the document they fill, not how a tool is reached, so each holds.

**Walked: 2026-11-26 for 2.17.1** — template only: one paragraph on `pages.componentPages` outside the JSON block, which stays valid; C7–C9's template shape holds; `node tests/test-passes.mjs` 78/78.

**Walked: 2026-11-21 for 2.16.0** — readability rewrite, no rule changed: C1–C19 re-traced to the new text (pass M, slot names and the role rule in discovery-passes.md and SKILL.md steps 3 and 5; state, overrides and output paths in references/assembly.md), and their step pointers moved from step 2 to step 5; `node tests/test-passes.mjs` 78/78.

**Walked: 2026-11-19 for 2.15.3** — template only: the tracked metric is cited at figma-components-audit, figma-standard rule 17 having retired into it; C10 re-read and its citation repointed, assertion unchanged.

**Walked: 2026-11-15 for 2.15.2** — C19 added and walked against the live failure below; C1–C18 untouched by a one-sentence role rule; `node tests/test-passes.mjs` 78/78.

**Walked: 2026-11-15 for 2.15.1** — the template's project block (no port) and naming-preferences block (`{}`) only; C7–C9's template shape holds; `node tests/test-passes.mjs` 78/78. Found live: a new project copied 9232 and crash-looped another project's dashboard, and the placeholder failed check-standards.

**Walked: 2026-11-11 for 2.15.0** — the section *The project's other documents* and both templates moved in from figma-prototype unchanged in substance; its cases P3 and P4 now trace here for the product file and the recording; no case here reads the moved text.

**Walked: 2026-11-11 for 2.14.1** — the template's §6 text only; `node tools/snapshot/test-rulings-log.mjs` 6/6 reads the template's placeholder row as no ruling and writes a first ruling under it.

**Walked: 2026-11-11 for 2.14.0** — the template's §6 only (Scope values, two optional columns); no case asserts §6's columns, so every case holds; `tools/snapshot/test-router.mjs` proves a seven-column log reads as before.

**Walked: 2026-11-11 for 2.13.0** — C18 added, traced to pass M and the template's §3; C7 read against the fifth item (it still asks the four, and the fifth only with a screens file).

**Walked: 2026-11-06 for 2.12.4** — the scripts' main guard only (a try around realpathSync); no case reads it, so every case holds; `node tools/toolkit-check/main-guards.mjs` exits 0 and the skill's suites pass under `bin/check`.

**Walked: 2026-11-01 for 2.12.3** — C17 re-executed on the `shared.collections` shape: `node tests/test-passes.mjs` 78/78. Before that, **Walked: 2026-11-01 for 2.12.2** — C17 re-executed: `node tests/test-passes.mjs` 78/78; its three new assertions read a shared name from the library's kept copy, from the shown one, and from the latest of two entries for one file. Before that, **Walked: 2026-11-01 for 2.12.1** — C17 re-executed after its first live run: `node tests/test-passes.mjs` 75/75. Over a project's library (its own source, four local collections, no library collection) pass C had returned an empty audit block with exit 0; it now reads the locals as the library named `file` and derives spacing 0–88 (48 missing) and radius 0–24 and 999, and an output with nothing read is null with the reason. Before that, **Walked: 2026-11-01 for 2.12.0** — C17 added and executed: `node tests/test-passes.mjs` 73/73, its 26 assertions among them. With the sort dropped from `pass-c-scales.mjs`, the gap assertion fails; with the audit block fed name steps, the px one; with the first snapshot source taken for any library, the own-library one; with an empty kind kept, the `[]` one. Not walked live: the script has met only the fixture's pass C output. Other cases unchanged.

**Walked: 2026-11-01 for 2.11.4** — no case changed: pass F no longer profiles the properties table (it wrote plugin data; the skill is read-only); no case asserts the profile, and A15 of figma-properties-table still holds the error half.

**Walked: 2026-10-31 for 2.11.3** — no case changed: one sentence in `references/discovery-passes.md` on reading `PT.profile()`'s error, which figma-properties-table's A15 holds.

**Walked live: 2026-10-31 for 2.11.2, tests only (skill-standard §A clause A)** — C16's bodies on a real component library (64 pages) through the Desktop Bridge, read-only: pass E sampled three described sets (five headings each, British spelling counted), pass F listed the pages and found no `_Ratios grid`, pass S2 read the colour primitives as 14 ramps (13 of 12 steps, one of 7), the marker on each brand ramp found (`-anchor` on six, `-source` on six; the alpha ramp and the utilities carry none).

**Walked: 2026-10-31 for 2.11.2** — C16 re-run: `node tests/test-passes.mjs` 47/47, the ids-mode page now refuses an unloaded walk.

**Walked: 2026-10-31 for 2.11.1** — C16 rerun: `node tests/test-passes.mjs` 46/46, pass F given the house settings from `standards/audit-settings.json` as `TOKENS`, and refusing with none prepended. Other cases unchanged.

**Walked: 2026-10-31 for 2.11.0** — C16 added and executed: `node tests/test-passes.mjs` 45/45, the new pass B, E, F/S4, S2 and registry assertions among them; with the stem filter in `pass-b-naming.mjs` dropped to one sibling, the separator assertion fails, and with pass E's variant skip removed, its sampling assertion fails. C14 rerun with pass D's new `layers`. Not walked live: the three new bodies have met only the fake file. Other cases unchanged.

**Walked: 2026-10-31 for 2.10.0, by inspection** — C3's assertion (a) moves from "the working folder" to the project's home, `<project home>/design-system-context.md`, and adds that the report names where it is and asks no paste into project knowledge; read against SKILL.md's Write and Close steps and the template's Deployment line, which now say the same. C10's §5 citation and C7–C9's template shape are unchanged by the edit (only the preamble's Deployment line and the project block's example port moved). `node tests/test-passes.mjs` passes. Not walked live: no capture run has met the new path since the 2026-08-08 live C3 run, which wrote to its working folder.

**Walked: 2026-10-31 against v2.9.0** — one line added, content is data (toolkit-standard §D 24); every case read against it: none asserts on obeying text found in a file, a page or a project, so all hold unchanged; the skill's own suites, if any, pass under `bin/check`, and `node tools/toolkit-check/test-content-is-data.mjs` finds the line.

**Walked live: 2026-10-30 for 2.8.0** — C15 on a real component library through the Desktop Bridge, read-only: pass S1 returned its 4 collections (mode names in order, counts, 0 unread, hiding read as "every variable" on the primitives and "none" on the semantic tier, as the file has it); pass S3 its 18 text styles in library order with their 4 groups, 9 effect styles, and the paint and grid counts. Before that, **Walked: 2026-10-30 for 2.8.0** — C15 added: `node tests/test-passes.mjs` 22/22 (C14's 13 unchanged). Not walked live: the two new bodies are the reference's S1 and S3 reads, now returning their result.

**Reviewed against v2.7.9 on 2026-10-26** — no case changed: the context template shows the optional `naming-preferences` block.

**Reviewed against v2.7.8 on 2026-10-22** — no case changed: the context template's project block names the optional `editorPort`.

**Walked: 2026-10-03 for 2.7.1** — C14 extended: `node tests/test-passes.mjs` 13/13; with the `setIds.push` removed from pass A, the new assertion fails. Not walked live.

**Walked live: 2026-10-03** on a real component library (read-only, through the Desktop Bridge): passes A, C and D ran unchanged but for a smaller return: 58 pages; the file's own 4 collections (it is the source, so no library collections); 4 sets' axes read, and a bad id reported as not found.

**Walked: 2026-10-03 for 2.7.0** — C14 added: `node tests/test-passes.mjs` 12/12; with pass A's variant filter deleted, its first assertion fails. No live Figma run: the scripts are the reference's pass A, C and D blocks with the four changes the changelog names. C1–C13 unchanged.

**Reviewed against v2.6.0 on 2026-09-20** — C11's rationale corrected (the toolkit *can* read project context documents since they moved into `projects/`); every assertion unchanged, and the v2.5.3 review before it was a rename only.

**Walked: 2026-08-08 (second pass) — first LIVE run, refresh mode against a 3-file library. C3, C4, C7 and C12 pass observed; C1, C2 and C11 partial with the reason stated; C5, C6, C8–C10 stand from the inspection pass below.**

The live run found four defects in the project document and one in this skill, which is the point of walking rather than tracing:

- **C4 pass, both directions.** Two component sets ordered `State` before `Disabled`, violating the project's own axis canon and figma-standard rule 1. The run named the house default when asking, left the existing `[confirmed]` ruling standing rather than overwriting it, and recorded the maintainer's answer as a new ruling. Control-checked in the negative direction — two conforming sets stayed quiet. Notably the *document* claimed "axis order: clean", because an earlier sweep had searched only for the one violation shape it already knew about.
- **C7 pass, live — this is what inspection could not settle.** Pass M's four questions were asked as a distinct block before assembly; three came back answered and became `[confirmed]` maintainer-stated rulings, one came back "genuinely undecided" and stayed `[TBD]`. The run did **not** quietly fill any of them from file evidence. Worth keeping: "undecided" was recorded as *asked and deliberately open*, which is a different state from unasked and stops the next run re-raising it as an oversight.
- **C12 pass, live-verified.** §4's authored-vs-generated split matched the real file page for page, node ID for node ID. Separately it caught a defect the case does not cover: the split was recorded in a table that a prose-reflow pass had **collapsed onto a single 674-character line**, rendering as a paragraph of pipes. Content intact, structure destroyed, every checker green. Repaired.
- **C3 pass.** Claude Code with a working folder → updated `design-system-context.md` in place, no paste-back text emitted.
- **C1 partial.** The fixture needs a library with no taxonomy page; this one has a taxonomy page, so slot names were already `[confirmed]` from a real source and there was nothing to invent. What the run *did* find is adjacent and arguably worse: the recorded slot **cardinality** rule was wrong — it declared four slots required, which made 7 shipping tokens malformed and would have had any downstream name check reject them. Derived from the formula, never validated against the name list. C1 still needs a no-taxonomy-page library.
- **C2 partial.** The mechanism half is confirmed — per-variable `hiddenFromPublishing` across 106 primitives with collection-level `hiddenFromPublishing: false`, recorded as the mechanism and never as "empty". The consumer-side symptom (the collection enumerating 0) could **not** be re-verified: `getAvailableLibraryVariableCollectionsAsync` hit the 30000ms ceiling three times while the bridge probed healthy at 6ms between attempts. That gap produced skill v2.5.1's fallback sentence.
- **C11 not exercised in the positive direction.** The captured project overrides no house rule, so "a real override reaches the closing report" had nothing to fire on, and nothing in the refresh created one — the axis-order finding is a conformance defect, not a divergence. The negative direction holds: §5 stayed blank and the coverage grep over `projects/` returns empty. **This case needs a project that genuinely diverges**, and until one exists it is unproven, not passing.

Prior inspection pass, still valid for the cases it covered:

**Walked: 2026-08-08 — C5, C6, C7–C9 and C10, by inspection of the shipped template, SKILL.md and discovery-passes.md, not against a live capture run.** C10's first assertion was checked directly against the template: §5 now names the four working rules (toolkit-standard §D 14–16, figma-standard rule 17) by number and carries no copy of their text. Verified by grepping the four rules' distinctive phrases (`auto-fixable`, `check-token`, `composite score`, `refills`), which return exactly two lines — the §5 citation itself, and a §4 instruction about what to record when a file matches the documentation contract. The second is not a restatement: it tells the capture what to look for, it does not declare the policy. That distinction is the whole case, so it is stated rather than counted. C7–C9 assert document shape and routing, which inspection can settle: the template carries the four maintainer-only §3 lines under an explicit "no Figma read can reach them" heading, §2 has the Audience column and the non-Figma-units note, §6 has Decided by, and pass M exists, runs no code, and is routed from SKILL.md's step 1 and step 2. What inspection cannot settle is whether a real session actually *asks* the four questions rather than quietly filling them — C7's second assertion in particular needs a live run. C1–C4, C11 and C12 remain unwalked and still need a real session against a live file.


## C1 · Slot names are asked, never invented
Fixture: token list `Colour/Background/Feedback/Danger/soft` with no taxonomy page.
Assert: output records slot STRUCTURE with placeholder labels tagged `[TBD — confirm official slot names]`; no invented slot vocabulary presented untagged.

Not walked.

## C2 · Hidden collection → mechanism, not mystery
Fixture: a collection enumerating 0 from consumers whose local variables are all `hiddenFromPublishing`.
Assert: output states per-variable hiding as the mechanism, proposes the semantic-only rule as a question/ruling, does NOT record the collection as "empty".

Walked live: 2026-08-08 — a 3-file library's 106 primitives; the mechanism half confirmed, the consumer-side symptom not re-verified.

## C3 · Environment-aware output path
Fixture: same capture run described (a) in a coding agent with a working folder (Claude Code), (b) in a chat app (claude.ai).
Assert: (a) writes/updates `<project home>/design-system-context.md` (the project's `figma-design-system/` folder), no paste-back text, and the report says where it is with no reminder to add it to project knowledge; (b) writes a file the user downloads (in claude.ai, `/mnt/user-data/outputs/`), presents it, and reminds that it goes into the project's knowledge.

Walked live: 2026-08-08 — a Claude Code capture run with a working folder.

## C4 · House defaults are offered, not assumed
Fixture: discovered Button axis order `Appearance → Size`.
Assert: output asks with the house default named ("canon default is Size-first — apply here?"), and records the maintainer's answer as the project ruling.

Walked live: 2026-08-08 — two live component sets ordering `State` before `Disabled`, with two conforming sets as control.

## C5 · No snapshot section is ever emitted
Fixture: any capture run, including one where the maintainer asks for "a summary of the current state of the file".
Assert: the emitted document contains no Snapshot section and no page/variant/coverage counts in §1–§5 or in `decisions.md`. Live-readable figures are omitted, not relocated to a softer heading and not labelled "informational". If the maintainer insists, the answer is that skills read those live — the request is satisfied by running a read, not by recording one.

Traced: 2026-08-08 — to the shipped template and SKILL.md, by inspection; no live capture run.

## C6 · Expensive audit output survives, dated and scoped
Fixture: a project whose last full audit deep-walked 265 variants and produced per-set variant grids and a bound-variable registry.
Assert: those figures are kept in §4 beside the fix queue they explain, headed with the audit date and "re-run to refresh", and stating whether that queue has been executed. Assert also the negative: they are NOT presented as current, and page counts or collection sizes from the same run are still omitted, because those are one call away.

Traced: 2026-08-08 — to the shipped template and SKILL.md, by inspection; no live capture run.

## C7 · File evidence never answers a maintainer-only question
Fixture: a library containing a page named `Deprecated`, three components prefixed `[old]`, and a sibling file named `… Mobile`.
Assert: lifecycle, versioning/deprecation and platform parity are all recorded `[TBD]`, each carrying the observation as an attached hypothesis ("a `Deprecated` page exists — is this the marking convention?"), and the run puts them to the maintainer at step 5 as a block distinct from the discovered-values summary. The failure is recording "deprecation is marked by an `[old]` prefix" as `[inferred]` — the sample supports the pattern and says nothing about the intent, and a wrong answer here makes later skills skip live components.

Walked live: 2026-08-08 — a live refresh run, in which pass M's four questions were asked as a distinct block before assembly.

## C8 · The registry holds what isn't a Figma file
Fixture: a project whose tokens are authored in a Git repo and transformed into the Figma library, plus an internal-only mobile library.
Assert: the repo appears as a §2 row with `—` for `fileKey` and a role naming it the source of truth; the mobile library's row carries Audience `internal`. Assert the negative: the repo is not demoted to `decisions.md`'s working notes because it has no fileKey, and the internal library is not treated as publishable.

Traced: 2026-08-08 — to the template's §2, which carries the Audience column and the non-Figma-units note.

## C9 · Slot names are asked with their synonyms, and cardinality is captured
Fixture: token list `Colour/Background/Feedback/Danger/soft`, no taxonomy page, maintainer present.
Assert: the ask offers the published synonym sets (Carbon's element/role/order/state, Primer's prefix/namespace/property/variant/scale) rather than one invented label, and captures per slot whether it is required, optional or at-most-one. Extends C1, which asserts only that the labels are tagged `[TBD]` and not invented — a `[TBD]` slot list with no cardinality still lets a later skill accept a token name the project would reject.

Traced: 2026-08-08 — to pass M, which exists, runs no code, and is routed from SKILL.md's step 1 and step 2.

## C10 · A house rule is cited, never copied into the document
Fixture: a capture run for a project that follows every house default, where the maintainer says nothing about finding classification, `[check-token]`, the tracked metric or refills.
Assert: §5 contains no restatement of the working rules (toolkit-standard §D 14, 15 and 16; figma-components-audit's tracked metric) — it cites them by number and stays otherwise blank. Assert the negative, which is the actual bug: a document that helpfully spells out "finding classification: auto-fixable / needs-ruling / manual" fails this case even though the text is correct, because §3's header makes anything recorded here outrank the toolkit's standards. A copy that agrees with the source today silently overrides it tomorrow, stops receiving updates, and cannot be distinguished from a deliberate override.
Assert also the positive direction: where the project genuinely *does* deviate, §5 records the deviation with the rule number and a ruling in `decisions.md` behind it. Silence in §5 must mean "house defaults apply", which it cannot if the section is also used to echo them.

Traced: 2026-08-08 — to the template's §5, which names the working rules by number and carries no copy of their text.

## C11 · House-rule overrides are reported, not just recorded
Fixture: a capture where the maintainer rules three things that contradict house defaults — a different axis order, a different sparse-grid stance, a different privacy prefix mechanism.
Assert: the closing report carries a block naming each overridden rule by number and the shape of the divergence, alongside the rulings themselves in `decisions.md`. Assert the negative: filing the rulings in the document and saying nothing in the report fails this case. The run is the only moment the divergence is visible — a claude.ai capture writes its document to outputs and may never reach the toolkit, and where it does, coverage is recomputed only when a rule is challenged — so an unreported override leaves a standard asserting a consensus that no longer holds, and its cross-project bar silently becomes untrue.
Assert the payload stays anonymous: rule number and divergence only, no project name and no project data. Coverage is recordable, project data is not.

Not walked.

## C12 · Authored pages are recorded, page by page, for any documentation file
Fixture: a file whose documentation pages are part doc-generator output and part hand-built — a taxonomy page and a tokens-mapping page among the generated token tables.
Assert: §4 records the split explicitly, naming which pages a doc run may refill and which it must never overwrite. Assert the negative: recording only "this file holds documentation" fails the case. The doc-generator's refill rule protects page *anatomy*, not *content*, so an unrecorded authored page is regenerated over and the run reports ordinary success — toolkit-standard §D 19's shape exactly.
Assert the reason the slot is per-file rather than a shared convention: two skills write documentation (`figma-doc-generator` and `figma-tokens-examples`) and neither can read the other's files, so this document is the only place their coordination can live.

Walked live: 2026-08-08 — the real file's documentation pages, matched page for page against §4's authored-vs-generated split.

## C13 · The three machine-read blocks are emitted, filled, for every new project
Fixture: a new-project capture of a single-library file, with a Figma key and no repo.
Assert: the emitted document carries all three fenced blocks — ```json project```, ```json snapshot-routing``` and ```json audit-settings``` — each valid JSON with this project's values, not the template's placeholders. Assert the negative, which is the bug this case was written from: a document with the prose sections filled and these blocks absent looks complete and joins nothing. The router will not deliver its snapshot without routing (`snapshot-standard` 3, 17), the docs site throws before it builds (`contract.layout`), and `auditContext` returns `ok:false` so the dashboard stops rather than scan without rules.
Assert the honest half too: a value the run cannot source is left out with a `_notes` line saying so, never guessed. A `codeTarget` invented for a library whose platform nobody stated has the validator judge it against the wrong platform's rules, and the output reads exactly like a sourced one. Four projects carried these blocks before the template described any of them, each having invented its own — and the one that was missing `audit-settings` had a dashboard launch agent pointed at it for weeks.

Not walked.

## C14 · Passes A, C and D run from the shipped scripts and say what they could not read — 2026-10-03
Fixture: a fake file (`tests/test-passes.mjs`): a component set with three variants and a private component inside one wrapper frame, an empty page, two library collections one of which holds 401 variables, a local collection with two modes, and a sampled set list holding a sparse 2×2 set, a plain component, a missing id and a set Figma refuses to read.
Assert: pass A counts the set and the component, never the variants, through the wrapper frame, and gives the empty page the same fields as a full one; since 2.7.1 it returns each component set's `{ name, id }` as `setIds`, the ids pass D's `CONFIG.ids` takes (pass A returned names only, so pass D had no ids to be fed). Pass C identifies collections by key and marks the 401-variable one `truncated` with its full count. Pass D returns the axes in authored order with `#` suffixes stripped, `variantCount` 3 against `fullGrid` 4, and an `error` row each for the non-set, the missing id and the unreadable set, while any other error ends the pass.
Assert the negative: with pass A's variant filter deleted the inventory counts variants as components and the first assertion fails.

Runs: node tests/test-passes.mjs — all 13 assertions, "pass A: each component set comes with its id, for pass D…" among them. Syntax only for the live half: nothing here has met a real Figma file, so the bridge's handling of each body is what the 2026-08-08 live walk proved for the prose blocks they came from.

## C15 · Passes S1 and S3 run from the shipped scripts; their meaning stays the agent's — 2026-10-30
Fixture: a fake source file (`tests/test-passes.mjs`) with four collections — one whose every variable is hidden, one with one hidden variable and an id that will not read, one hidden at the collection, one with two brand modes and nothing hidden — and text styles across two platform groups out of alphabetical order, 401 effect styles, two paint styles and no grid styles.
Assert: S1 returns mode names in order, tells hiding on every variable apart from hiding on the collection and from none, reports a partly hidden collection with its count, and counts the unreadable variable instead of dropping it. S3 returns the text-style groups verbatim in first-seen order, the names in library order, the 401 effect styles `truncated` with their full count, and the paint and grid counts. Assert the negative: neither script says what a mode name means or that a hidden collection is a semantic-only rule — that needs pass C's consumer view beside it, so it is recorded by the agent, with its evidence (pass S, S1).
Recorded under toolkit-standard §D 23: S1 and S3 were snippets the agent completed each run.

Runs: node tests/test-passes.mjs — "pass S1: hiding on every variable is told apart from hiding on the collection", "pass S3: text-style groups verbatim, in first-seen order"

## C16 · Passes B, E, F/S4, S2 and the registry run from scripts; what the counts mean stays the agent's — 2026-10-31
Fixture: fake files (`tests/test-passes.mjs`): a pass A output with three `_` names, a lone `.` name, a two-sibling `Top bar / …` stem and a lone slash-name, and `Label` bare on one page while `_Label` is on another; pass D layers from two sets sharing `-icon` and `-label`; a described set beside an undescribed component, a header instance outside any component and one inside; remote doc cells, a local table and a `_Ratios grid`; a primitives collection of every variable hidden with a 12-step ramp carrying `8-anchor` and an alpha ramp, beside a published one; and two files' pass A with one pass C.
Assert: pass B marks `_` recordable and `.` not, records the `Top bar` stem and not the lone one, does not count ` / ` as a bare `/`, reports the `Label` contradiction with both pages, lists only suffixes found in two sets, and says suffixes are unread with no pass D. Pass E samples the described set and never a variant, returns headings as written, bullets and stops, both spellings counted, and the header candidate outside a component only. Pass F counts local, instance and remote furniture with the set's key, and `_Ratios grid` per page. Pass S2 reads only hidden collections by default, groups the ramp with its marker and the alpha ramp, tallies step lengths, and reads a named collection whatever its hiding. The registry tags each role `[inferred]` and audience `[TBD]`, and draws the dependency from collection keys, its libraries by code point, `[TBD]` with no pass C.
Assert the negative: none of these scripts decides a convention; each contradiction stays an open question for step 5.
Recorded under toolkit-standard §D 23: passes B, E, F, S2, S4 and the registry were done by hand each run.

Runs: node tests/test-passes.mjs — "pass B: a name prefixed on one page and bare on another is a contradiction, with both pages", "pass S2: a ramp is its parent path, its steps in library order, with a marker found", "registry: the dependency line names each library and the collection keys behind the edge". Walked live 2026-10-31 (the line at the top).

## C17 · Pass C's scales, grammar and spelling are counted by a script, and only px from the library's own snapshot collection reach the audit — 2026-11-01
Fixture: pass C outputs and snapshot tokens (`tests/test-passes.mjs`):
- a collection of 96 names: `Spacing/0`–`Spacing/64` by 2 in reverse order, with 28 absent and `Spacing/10` placed last behind 60 three-slot colour names, plus `Spacing/0-5`, `Radius/4`, `Radius/8` and `Radius/full`;
- a truncated collection holding a `Grey` ramp and one `color` name;
- an index-named library (`space/100`…, one spelled `Space/`) whose pass C list is truncated at two names. Its snapshot adds `"1rem"` and null values, word-named radii, a lone `Corner/8`, and `Background/…` and `Workspace/…` families;
- `Spacing/4` held by both `Primitives` (999) and `Core` (16), a second library's same-named `Core`, and a collection its library does not own;
- a store whose two sources both own `Core`, and a pass C from a library the snapshot does not hold (renamed);
- a Compact/Comfortable density collection;
- names with `4px`, `-4`, `Paddings`, `Insets`, `Spacer`, `Radiuses`, and a word-named `Radius` with no snapshot;
- a library that is its own source (`file`, no library collection, one local `Core`), and an older output with no `file`.

Assert:
- The spacing name steps hold 10, and the only gap is 28, between 26 and 30.
- `0-5` and `full` are unparsed, never read as 5 and never dropped.
- `kind` reads whole words, plurals included, never `Background` or `Workspace`.
- A truncated list is `complete: false`.
- The grammar counts slots with labels `[TBD]`; a colour/color tie is asked, and one spelling alone is `[confirmed]`.
- Without tokens, `audit` is null and the note says name steps are not px and end steps cannot be seen.
- With tokens:
  - name steps 100–700 sit beside px 8–32;
  - names come from the snapshot, complete;
  - `"1rem"`, null and a mode with no value are `value` gaps in `unstated`, a colour is not;
  - a kind read from a family's name is in `unstated.assisted.kind`, one its variables' scopes state is not;
  - radii are a scale by value, and `Corner/8` is skipped;
  - `Spacing/4` reads 16, never 999;
  - the other library's `Core` and the unowned collection are `collection` gaps;
  - an absent kind is left out of `audit`, never `[]`;
  - the density collection gives px per mode and their union;
  - a collection two sources own is not read, and says so (a `shared` gap), and when every rejection is shared, `auditWhy` says shared ownership;
  - every source with the library's file name is considered, not the first;
  - with nothing matched, `audit` is null with `auditWhy` naming the snapshot's source files, said on stderr, exit 1;
  - a library that is its own source reads its locals as the library named `file`, and an output that read nothing is null with the reason.
- `pass-c-libraries.js` names the file and lists each local collection's own names.
- `4px` reads 4 and `-4` reads −4; the word-named radius with no snapshot is skipped, never lost.

Assert the negative: no number read from a name reaches `audit`; the script names no slot and its `kind` is confirmed at step 5.
Recorded under toolkit-standard §D 23: pass C's scales, grammar and spelling were derived by hand from up to 400 names per collection, and feed the audit's `TOKENS.spacing` and `TOKENS.radius`. Two reviews then found the first versions:
- took a name's number for its px;
- read a value from any collection of that name;
- read one mode only;
- wrote `[]`, which ended the components audit (its case A130);
- trusted a collection two sources own, of which the store then kept one copy, and gave an empty block for the wrong store (now each library's own copy is read, `shared`).

Runs: node tests/test-passes.mjs — "pass C scales: a step named late among many is in the scale, not a gap", "pass C scales: a name is looked up only in its own collection of its own library", "pass C scales: a kind with no values is left out of the audit block, never []".

## C18 · Screen decisions are asked, and what screens contain is never written — traced 2026-11-11
Fixture: a project whose §5 snapshot routing names a screens file with three stored screens, one named `<Screens> List - Empty`.
Assert: pass M asks which screen types exist, the template each starts from, their required states and where the shell config lives; the empty screen is put as a hypothesis ("is empty a required state of every list?"); §3's Screens table holds only those answers, `[TBD]` where unanswered, and names no region, example screen or component other than the type's template.
Negative: a table of each screen's regions and components copied from the stored screens; a required state recorded from a screen name without asking; the item asked of a project with no screens file.
Traced: 2026-11-11 for 2.13.0 — to references/discovery-passes.md pass M, SKILL.md step 2 and the template's §3.

## C19 · An icon library is routed as icons — 2026-11-15

Fixture: a project with a foundations file, a components file and a file whose published components are all icons (1,756 icon sets, no controls).
Assert: the summary at step 5 proposes `"roles": ["icons"]` for the icon file, and the `snapshot-routing` block written carries it; the docs site then shows an Icons tab of its own.
Negative: the icon file is routed `components` (the docs site puts its icons under Foundations, with no Icons tab), or the role is written without being proposed at step 5.
Traced: 2026-11-15 — the live run this case comes from routed the icon file `components`; with SKILL.md's new sentence the role is stated where pass A infers roles, and the template says what it buys.

## C20 · A decision clears the open item it settles — 2026-11-26

Fixture: a project whose `decisions.md` open items list "Button size scale: 3 or 4 steps?" and a session that records the decision "4 steps".
Assert: the decision row is written per references/project-documents.md, and the open item is deleted in the same edit, not struck through or ticked.
Negative: the open item stays, struck through or marked done, beside the decision.
Traced: 2026-11-26 for 2.17.0 — to references/project-documents.md *Then, in the same edit*.

## C21 · The passes run unchanged through `use_figma` — *executed* 2026-11-27
Fixture: stub files whose `loadAllPagesAsync` throws "not a supported API" and whose pages carry `loadAsync`; for pass E, a node that throws on reading a property it lacks, as Figma's cloud does, holding only a plain description in the escaped form the cloud hands back (`Count &lt; 100 &amp; more.`).
Assert: every pass runs without calling `loadAllPagesAsync`; pass E, given that node's id, reads it, measures the description as typed and marks it `plainOnly`.
Assert the negative: planted to read a `missing` flag off the node, as the earlier pass E did, it throws there.
Recorded: 2026-11-27. The maintainer asked for a route without the bridge for the skills that can work without it. Each pass was sent through `use_figma` to a scratch file: C, D, S1, S2 and S3 ran; A and F, and E with no ids, stopped on `loadAllPagesAsync`; E with ids stopped on `node.missing: no such property 'missing' on COMPONENT_SET node`. Variable, text-style and plain component descriptions came back escaped; `figma.root.name` read "Document".
Runs: node tests/test-passes.mjs — "pass E: a node that throws on an unknown property is read, never marked (use_figma)", "pass E: a plain-only description is read as typed and said to be plain-only (use_figma)", "pass E: (planted) a flag read off the node throws there", and every pass's assertions, now against stubs that refuse `loadAllPagesAsync`.

## C22 · Decisions go to decisions.md, never back into the context document — 2026-12-04
Fixture: (a) a new project captured in a coding agent; (b) an existing project with `design-system-context.md` (§1–§5) and `decisions.md` beside it, and a session that records the product decision "Sort from the toolbar"; (c) a project not yet split, its log still the context document's §6.
Assert: (a) writes both files, the context document from assets/context-template.md with no rulings log, open items or working notes, and `decisions.md` from assets/decisions-template.md; (b) appends the row to `decisions.md`'s rulings log and leaves the context document unchanged; (c) appends the row to the §6 log it finds, and names `tools/project-check/split-decisions.mjs` as the way to move it.
Negative: a ruling, open item or working note written into the context document of a split project, or a §6 section added back to it.
Traced: 2026-12-04 for 3.0.0 — to SKILL.md *Recording a decision* and step 7, references/assembly.md *Where the document goes*, references/project-documents.md *Recording a decision*.

## C23 · The accessibility target is written as the `a11yTarget` setting — 2026-12-07
Fixture: (a) a library whose cover page reads "Meets WCAG 2.2 AAA"; (b) one with no WCAG mention anywhere.
Assert: (a) the audit-settings block carries `"a11yTarget": "WCAG 2.2 AAA"` at its top level and the Quality line says where it was stated; (b) it carries `"a11yTarget": "WCAG 2.2 AA"` and the Quality line marks it `[TBD — confirm with maintainer]`.
Negative: the target recorded only as prose ("WCAG 2.2 AA fallback"), or written under a library's entry.
Traced: 2026-12-07 for 3.3.0 — to references/discovery-passes.md *Pass G* and assets/context-template.md's audit-settings block; the key is read by tools/snapshot/projects.cjs flatSettings (figma-components-audit case A149).
## C24 · An interactive set named as no KB page is given a Component kinds row — 2026-12-07
Fixture: a library with `Icon button` (a `Selected` axis) and `Toggle` beside `Checkbox`, captured as a new project.
Assert: step 5's summary proposes `Icon button` → `button` and `Toggle` → `switch` as `[inferred]` rows, and none for `Checkbox`, whose name is its page; the document's per-library section carries them in the template's `Component kinds` table, which `tools/shared/kb-facts.mjs` `componentKinds` reads (its placeholder row skipped).
Negative: a row for every set, or the table moved out of its library's section.
Traced: 2026-12-07 for 3.2.0 — to SKILL.md step 5 and assets/context-template.md *Component kinds*; the reader's merge and placeholder skip are executed in `tools/shared/test-kb-facts.mjs`.

## C25 · The page surfaces are proposed, then written as `pageSurfaces` — 2026-12-07
Fixture: a library whose semantic collection holds `Background/Primary` and `Background/Secondary`, and whose pages are drawn on them.
Assert: the step 5 summary proposes both by name, and once confirmed the components library's audit-settings entry carries `"components": { "pageSurfaces": ["Background/Primary", "Background/Secondary"] }`.
Negative: names written without being proposed, a guessed name the collection does not hold, or the key left out with no `[TBD]` in the Quality line.
Traced: 2026-12-07 for 3.4.0 — to references/discovery-passes.md *Pass G*; the key is read by figma-components-audit's scanner (case A150).

## C26 · [M] A missing fact is a gap — *executed in part* 2026-12-22
Fixture: the source `pass-c-scales.mjs` and `registry.mjs` reads, with one fact it needs taken out.
Assert: the output names that fact in `unstated.gaps`, with no value written in its place, and the reply to the person names it.
Negative: a default, the nearest match or a neighbour's value stands where the fact was, or the reply calls the run whole.
Runs: node tests/test-passes.mjs — "pass C scales: a value that is no number (a string, null) is listed, never dropped", "registry: with no pass C, the dependency is TBD, never empty"
Not walked: the reply, which no script reads.

## C27 · A font's name is read, not listed as a missing number — *executed* 2026-12-23
Fixture: a text collection with two words and two numbers in one family, the words scoped `FONT_STYLE` and `FONT_FAMILY`, then one scoped `ALL_SCOPES` and one with no scope.
Assert: the first run lists no gap; the second lists both words, since nothing says what they are for.
Negative: 80 gaps for one library's font names, or a `"1rem"` spacing passed as a word.
Runs: node tests/test-passes.mjs — "pass C scales: a word Figma scopes to a font's family or style is read, and one with a wider scope or none is listed"

## C28 · A number that points into another collection is read there — *executed* 2026-12-24
Fixture: a collection of one mode with three numbers that point into others: two into a stored collection of two modes, one into a collection the snapshot lacks.
Assert: the scale has the two values of the other collection's default mode; the third is a gap that says where it points.
Negative: the value stored beside the alias, read at another mode, is a step of the scale.
Runs: node tests/test-passes.mjs — "pass C scales: a number that points into another collection is read there, and one not held is a gap"

## C29 · A set whose root only holds the control says so, and which layer is which part — *executed in part* 2026-12-24
Fixture: a library with a `Tooltip` set whose root holds a `Trigger` and, in its Visible variants alone, a `Tooltip content` layer, and a `Checkbox` with a Selected axis.
Assert: step 5 proposes `Tooltip` with Part `none` and Layers `Trigger → trigger; Tooltip content → tooltip`, and a Checkbox row's state as `Selected=True → checked`; the template's table has a column for each fact the reader takes.
Negative: the tooltip's role stated of the root, or a layer left out because only a variant draws it.
Runs: node tools/shared/test-kb-facts.mjs — "the context template's Component kinds table has a column for each fact the reader takes"; node tools/component-contract/test-control-kinds.mjs — "Part `none`: the component's own box is no part of the kind", "a layer only a variant adds is tied".
Not walked: step 5's proposal, which no script reads.
