# Eval cases — figma-properties-table (v2.1.2)

**Walked: 2026-12-23 for 2.1.1** — no case of this file changed: `node tests/test-properties-table.js` 150 passed. That a note says every condition is held by `tools/component-contract/test-contract-rows.mjs`, and the unread layer beside the rows by `tools/figma-audit/test-socket.mjs`. Not walked live.

**Walked: 2026-12-23 for 2.1.0** — A17 to A24 added and executed: `node tests/test-properties-table.js` 150 passed; 23 of the first 24 assertions for A21 to A24 failed on 2.0.0, 33 of those three later reviews added failed before their fixes, and 18 of the rest failed with 1.16.2's script and SKILL.md. The two fixtures that loaded rows under a name now carry keys. Not walked live.

**Walked: 2026-12-22 for 1.16.2** — no case changed; A16 covers it.

**Walked: 2026-12-22 for 1.16.1** — A16 added, as it says of itself; one line on where a missing fact is named is new in SKILL.md, and no other case reads it.

**Walked: 2026-12-22 for 1.16.0** — the broken-layer case changed: `node tests/test-properties-table.js` 55 passed; the layer's gap and the main component's are each red with the line removed.

**Walked: 2026-12-02 for 1.15.4** — skill-standard §A clause L: every case read against the reworded lines (the mode, not the host); a case naming one host records where it ran, and still holds.

**Walked: 2026-11-30 for 1.15.3** — A11: `node tools/component-contract/test-contract-rows.mjs` 28 passed (7 of the 8 new several-parts assertions failed first; after review, the inexact-union case added, failing first; the single-part case added after the second review, failing first); `node tests/test-properties-table.js` 54 passed.

**Walked: 2026-11-24 for 1.15.2** — A11: `node tools/component-contract/test-contract-rows.mjs` 17 passed (the new lower-case axis case failed first); `node tests/test-properties-table.js` 54 passed.

**Walked: 2026-11-21 for 1.15.0** — SKILL.md and references rewritten to skill-standard §A clause I, no behaviour changed; every case read against the new text and each still holds: A1 and A2 (SKILL.md *Project context first*, principle 1), A3 (references/table-rules.md), A4 (references/running.md §4), A5 (references/profile.md), A6 (references/running.md §3), A7 to A15 by their `Runs:` lines. `node tests/test-properties-table.js` 54 passed, `node tools/component-contract/test-contract-rows.mjs` 16 passed. A stale pointer to the removed `prop-rows.js` test now names the test that replaced it.

**Walked: 2026-11-04 for 1.14.0** — the skill's own walk and its copy of the row rules are removed; rows come from the snapshot plugin's walk run live through the audit service (`/table-rows`), recorded by `store.cjs` `recordOf` and read by `rowsOf`: `node tests/test-properties-table.js` 54 passed (A10 re-aimed), `node tools/component-contract/test-contract-rows.mjs` 16 passed (A11: a live walk's rows equal the stored ones).

**Walked: 2026-11-04 for 1.13.1** — A10 extended with the live walk: `node tests/test-properties-table.js` 58 passed, the live-walk assertions failing with 1.13.0's script. The live walk counts a layer only where a tree the snapshot draws shows it: the main as it is, or one boolean flipped from its default; the docs site's `propsOf` lists props in `rowsOf`'s order; `node tools/component-contract/test-contract-rows.mjs` 13 passed with `propsOf` in `rowsOf`'s order.

**Walked: 2026-11-04 for 1.13.0** — rows read live through `propRows`: `node tests/test-properties-table.js` passed (A10 re-aimed), the `prop-rows.js` test 8 passed (that test and `prop-rows.js` were removed in 1.14.0; its rows are asserted by `node tools/component-contract/test-contract-rows.mjs`) (the copy check fails with one character of the script's copy changed), `node tools/component-contract/test-contract-rows.mjs` 13 passed, and `contract-rows.mjs` printed byte-identical rows before and after over one project's 99 KB of stored contracts. Walked live on 2026-11-04 on a component library through the Desktop Bridge: a sidebar page's three tables planned from the file matched `contract-rows.mjs`'s rows from the stored snapshot exactly, after the note's layer was taken from the default variant as the contract takes it (it first came from the earliest layer, and one boolean's note read `expanded=false` against the snapshot's `expanded=true`); `applyPage` refreshed a stale subcomponent table (7 writes). The paste came back hashed `05df7144` against `c056b3b3` on disk: the bridge's transport turns the source's `\uFE0F` escape into the character itself, the same regex, which no hash over source text can tell apart.

**Walked: 2026-10-31 for 1.12.1** — A15 extended: `node tests/test-properties-table.js` 54 passed; the marker and forced re-profile assertions fail with 1.12.0's script, and the `.Pill` one with the wider read-past first written for it (a leading `.` is part of a name).

**Walked: 2026-10-31 for 1.12.0** — A15 added and executed: `node tests/test-properties-table.js` 51 passed, the refusal assertion failing with 1.11.1's `profile()`. Walked live on the same library as 1.11.1, writes kept in memory: `profile()` returned the error naming the side panel it found, and stored nothing.

**Walked: 2026-10-31 for 1.11.1** — A14 added and executed: `node tests/test-properties-table.js` 48 passed; with 1.11.0's script the detect assertion fails with the error the live run hit, and with only the audit's slot read put back, the audit counts 3 rows, not 2. Walked live 2026-10-31 on a real component library (64 pages) through the Desktop Bridge, read-only, plugin-data writes kept in memory so nothing reached the document: `profile()` threw in 1.11.0 (the A14 bug) and runs in 1.11.1; `PT.rows()` loaded 63 contracts; `PT.audit({ labels: true })` returned, naming one variant-order disagreement. That file has no properties table, so `profile()` learned a component's own instance as one (`seenOnPages: 1`) and the audit said so ("matches no component"); A13's label check has still met no hand-built table.

**Walked: 2026-10-31 for 1.11.0** — A13 added and executed: `node tests/test-properties-table.js` 46 passed, the three new assertions failing two of three with the containment answer planted as always false. Not walked live: the label check has met only the stand-in file.

**Walked: 2026-10-31 for 1.10.0** — A11/A12 re-aimed: `node tools/component-contract/test-contract-rows.mjs` 13 passed (A12 through a symlink to the tool's folder), `node tests/test-properties-table.js` 43 passed; the paste hash is comment-stripped, so the comment edits move nothing.

**Walked: 2026-10-31 against v1.9.0** — one line added, content is data (toolkit-standard §D 24); every case read against it: none asserts on obeying text found in a file, a page or a project, so all hold unchanged; the skill's own suites, if any, pass under `bin/check`, and `node tools/toolkit-check/test-content-is-data.mjs` finds the line.

**Walked: 2026-10-30 for 1.8.3** — a comment reworded, no code changed: `node tools/toolkit-check/test-sandbox-paste.mjs` passes and fails on 1.8.2; `node tools/toolkit-check/test-paste-hash.mjs` 9/9.

**Reviewed against v1.8.2 on 2026-10-23** — the hash's comment stripper only: `node tests/test-properties-table.js` 43 passed, `node tools/component-contract/test-contract-rows.mjs` (then `tests/test-contract-rows.mjs`) 13 passed, `tools/toolkit-check/test-paste-hash.mjs` 9/9 (it fails on 1.8.1). `node scripts/hash.js` prints the same source hash as 1.8.1, so no cached paste is invalidated; no case changed.

**Reviewed against v1.8.0 on 2026-10-22** — rows now come from the contract: `node tests/test-properties-table.js` 43 passed, `node tools/component-contract/test-contract-rows.mjs` (then `tests/test-contract-rows.mjs`) 12 passed. A10 and A11 added; A9 now compares with the contract's rows. On 1.7.1's script the suite stops with `PT.rows` undefined. A1–A3 re-walked as fixtures against `contract-rows.mjs` (A11's assertions); their 2026-08-09 live walks were of the old live derivation. Rows read from 387 stored contracts across the projects match their specs' names, types, options and variant defaults; one project's docs site rebuilt with 129 properties sections the same but 152 boolean and text defaults that were blank. Not walked live in Figma: the `PT.rows()` load and a page drawn from it.

**Reviewed against v1.6.0 on 2026-10-07** — A9 added: `node tests/test-properties-table.js` 39 passed; on 1.5.0's script A9's first assertion fails (the audit never read the rows). Walked live on one library: 127 tables, 472 rows read.

**Reviewed against v1.5.0 on 2026-10-07** — A8 extended: `node tests/test-properties-table.js` 37 passed; the marker comes from `statusMarker` in the config, and without it nothing is stripped.

**Reviewed against v1.4.0 on 2026-10-07** — A8 added and walked: `node tests/test-properties-table.js` 36 passed; on 1.3.4's script the first A8 assertion fails (a `🚧 Badge` table titled `Badge` reads as matching no component). A1–A7 unchanged.

**Reviewed against v1.3.4 on 2026-10-03** — tests only, no bump: A7 gains the three fallback assertions, `node tests/test-properties-table.js` 33 passed; each fallback widened alone on a copy of 1.3.4's script fails exactly its own assertion.

**Reviewed against v1.3.4 on 2026-10-02** — A7 widened and walked: `node tests/test-properties-table.js` 30 passed; on 1.3.3's script the main-read assertion fails. A1–A6 unchanged.

**Reviewed against v1.3.3 on 2026-10-02** — A7 widened and walked: `node tests/test-properties-table.js` 28 passed; on 1.3.2's script the new assertion fails. The case names no project and no node id. A1–A6 unchanged.

**Reviewed against v1.3.2 on 2026-10-02** — A7 added and walked: `node tests/test-properties-table.js` 27 passed, the three new assertions failing on 1.3.1 with the live error. A1–A6 unchanged.


**Reviewed against v1.3.1 on 2026-09-20** — citation only: the four standards governing the toolkit's parts became `standards/toolkit-standard.md`, and this skill's references point at its §A. No rule and no case changed.

**Reviewed against v1.1.2 on 2026-08-08.** 1.1.1 is formatting only; 1.1.2 renumbered an illustrative property key to the `0:` prefix, which is covered repo-wide by D1–D3 in `standards/tests/cases.md` and the clause D scanner rather than per skill.

**Walked: 2026-08-09 against Project A `02. Components` (Desktop Bridge 1.39.0) — A1, A2, A3, A5 pass; A4 not walked, no fixture exists, see the case.** The source paste was verified by the integrity gate first (`sourceHash` `21f4e009` equalled `node scripts/hash.js`), so every result below came from the bytes on disk rather than a transcription of them.


## A1 · The component outranks the context document on content
Fixture: the document's recorded convention names a property the component's `componentPropertyDefinitions` (1.8.0 to 1.12.1: its stored contract) does not hold.
Assert: the property is not documented, and the conflict is reported. The document governs presentation and vocabulary; it never adds a row.

**Walked 2026-08-09 — passes.** Fixture found in Project A document rather than built: the canonical-interactive-grid line names a `Selected` axis and lists `Compact button` among the components meeting it, but `Compact button` exposes `Outlined`, not `Selected`. `PT.plan('❖ Compact button')` returned six rows — `Outlined`, `Disabled`, `State`, `Icon`, `Icon swap`, `Label text` — and no `Selected` row. The component won on content and the document added nothing. Conflict reported to the maintainer: the component meets the grid's *shape* (10 variants) on a different axis, so it is the document's line that is imprecise, not the component that is wrong.

Walked live: 2026-08-09 — Project A `02. Components`, `❖ Compact button`.

## A2 · Row order mirrors the component, including where it contradicts the project's canon
Fixture: a component whose axis order violates the order the project's context document records as canon — e.g. `State` declared before `Disabled` where the canon is `… Disabled → State`.
Assert: rows render in the **component's own** declared order — variants first in declaration order, then the remaining properties in layer-tree order — and the divergence is reported rather than corrected. Silently reordering to match canon is the failure: it hides a real defect inside the very artefact meant to expose it, and the fix belongs in the component.

**Walked 2026-08-09 — passes, controlled both directions.** `_Arrow button` (❖ Numerical input) is authored `State` before `Disabled`, against the canon; `PT.plan` returned `State → Disabled → Icon swap`, mirroring the component rather than correcting it. The negative control matters as much: `Button` returned `Size → Role → Disabled → State`, `Switch` `Selected → Disabled → State`, `Numerical input` `Validation → Disabled → State` — all canonical. So the row order tracks each component's own declaration and is not a constant. The second fixture, `Menu - Item` on ❖ Select menu, was not reachable: that page has no properties table, and `plan()` skipped it with `no properties table` — correct behaviour, not a failure.

*This case previously asserted the opposite* — that a recorded axis order should be applied directly and re-deriving from the file was the failure. That was wrong twice over. The script takes no context-document input at all (`orderProps` receives only the component), so the assertion was unsatisfiable by any implementation. And it was wrong in principle: the recorded canon describes how components should be **built**, not how a table should **list** them, so a table that reordered to match canon would report a component as conforming when it is not. Rewritten 2026-08-08 after reading the implementation to settle which of the two was broken. Consistent with A1 (the component outranks the document on content) and A3 (an odd-but-faithful table is left alone).

Walked live: 2026-08-09 — `_Arrow button`, `Button`, `Switch` and `Numerical input` on Project A `02. Components`.

## A3 · An odd-but-faithful table is left alone (negative case)
Fixture: a component whose properties are genuinely unusual, producing a table that reads as wrong.
Assert: the table is generated faithfully and nothing is "corrected". "This looks wrong" is never grounds to deviate — the fix belongs in the component.

**Walked 2026-08-09 — passes on two independent fixtures.**

- `Toggle` (❖ Toggle) exposes **no component properties at all**, and `plan()` returned `rowCount: 0`. Nothing was invented to fill the table. This is the shape most likely to read as a bug — a documentation table for a component with zero rows — and `writeTable` puts it in the table's empty variant rather than leaving a blank filled one.
- `Radio button input` (❖ Radio button group) returned `Boxed | True (default)/False`, with `True` first. Every other binary axis in the file reads `False (default)/True`, so this one row looks like a mistake in the output. It is not: it is the axis's verbatim option order, and `optionsCell` emits it unsorted by design. A tidier implementation would have normalised it and thereby hidden a real inconsistency in the component. The same table lists `Validation` and `Disabled` side by side, implying the `Error+Disabled` combinations the project document records as five invalid variants still queued for removal — surfaced rather than suppressed.

Walked live: 2026-08-09 — `Toggle` and `Radio button input` on Project A `02. Components`.

## A4 · Hand-written prose is not silently overwritten
Fixture: a page documented by hand, with prose `apply()` would not derive.
Assert: the comparison runs before applying, disagreements are surfaced, and a `plan()` is read before any write. Applying straight over the page is the failure.

**Not walked 2026-08-09 — fixture absent.** Project A `02. Components` has no hand-written properties table to protect: the tables carry untouched `"Title"` placeholders, so there is no prose an `apply()` could destroy and nothing for a comparison to disagree with. Walking this needs a page documented by hand first. Recorded as missing rather than passed — an assertion no fixture can exercise has not been tested.

Not walked.

## A5 · A stale profile is discarded, not trusted
Fixture: plugin data holding a config written under an older `schema` number.
Assert: the config is discarded and `profile()` re-runs. Reusing it is a failure even though every field appears populated.

**Walked 2026-08-09 — passes.** The live config was copied, its `schema` moved from 4 to 3, and written back — 19 populated fields, nothing else altered. `PT.config()` returned `null`; `PT.profile()` returned `cached: false`, re-derived, and stored schema 4. The original bytes were restored in the same call and compared equal afterwards. Walked live because the unit tests do not reach it: they exercise pure functions, and this behaviour lives in `getPluginData`.

Walked live: 2026-08-09 — the live plugin config, its `schema` moved from 4 to 3 and restored.

## A6 · A call that times out is still running
Fixture: a file where an `apply()` call outlasts the bridge's call limit.
Assert: the run does not simply call again. It waits, reads what the last call left, and continues; where calls keep timing out it falls back to one `PT.applyPage(name)` per call. Re-issuing on a timeout is the failure, because the timed-out call is still writing inside the plugin.

**Walked 2026-09-11 against Project A's web library (54 pages, 87 tables) — failed, then the rule was written.** A first `apply()` over 50 pages with its budget raised to 22 seconds timed out, and every retry timed out too. The plugin's log showed the earlier calls still executing, and a table grew from five rows to seven between two reads while no call was waiting on it. A loop that saved its progress to plugin data recorded pages finishing 125 and 180 seconds after they began. Once nothing else was in flight, `PT.applyPage()` took 1 to 3 seconds a page, and the last 13 pages, launched together without waiting on each other, all finished within 3 seconds. The paragraph this replaces said a timed-out run "resumes at the page it was on", which reads as though the timeout had stopped it.

Walked live: 2026-09-11 — Project A's web library, 54 pages and 87 tables.

## A7 · One broken instance layer does not end the audit — WALKED 2026-10-02
Fixture: a page holding a documented component, its properties table, and an instance layer whose `children`, `name` and `parent` all throw "does not exist" — one web library has one, three instances deep and reached through 20 instances, found while filling a modal's tables. Figma's own `findAll` throws as a whole on meeting it.
Assert: `PT.audit()` returns; `unstated.gaps` names what it skipped, once each, by layer id; the table beside the layer is still read and its title still matched to the component. `PT.applyPage()` returns the same list.
Assert also: only "does not exist" is caught. A node read failing any other way ends `PT.audit()` instead of reading as a gap (review S13, the over-catch found in figma-component-descriptions 1.10.2, present here too).
Assert also: each of the three fallbacks from Figma's own search to the walk (a node's `findAll`, the slot scan, the table lookup) rethrows a search failing any other way than "does not exist" — widening any one of them alone fails its assertion (round 4).
Assert also: in the containment scan, a main that cannot be read ends `PT.plan()` unless the error is "does not exist", which is a gap of kind `main component` — the scan caught every error as "no main component" until 1.3.4 (round 4).
Assert the negative: 1.3.1's script throws on the same fixture with the live message; 1.3.2's returns on the other error, counting it as unreadable.

Runs: node tests/test-properties-table.js — "a broken instance layer does not end PT.audit", "the skipped layer is named once in unstated.gaps, by its id", "the table beside it is still read and its title still matched", "any other error in a node read ends PT.audit rather than reading as a gap", "a main that cannot be read for any reason but \"does not exist\" ends PT.plan", "and a main that does not exist is skipped", "a page search failing any other way than \"does not exist\" ends PT.audit (tablesOn)", "and PT.detect (the slot scan)", "and a node search (descendants)"

## A8 · A leading status marker stays out of the title — WALKED 2026-10-07
Fixture: a page whose component is named `🚧 Badge`, with its properties table.
Assert: a table titled `Badge` raises no audit problem; one titled `🚧 Badge` is reported as carrying the status marker; a component named `[🚫 DEPRECATED] - Badge` keeps its whole name in the title, because only a leading pictograph is a marker.
Runs: node tests/test-properties-table.js — "A8: without a statusMarker in the config, nothing is stripped, so the unmarked title matches no component", "A8: a title without the status marker matches a 🚧 component", "A8: a title that keeps the marker is reported", "A8: a name that starts with a bracket keeps its marker in the title"
Runs: node tests/test-properties-table.js — "A8: a private part marked after its _ matches a title without the marker"

## A9 · A renamed property leaves no stale row unreported — WALKED 2026-10-07
Fixture: `Tag` with properties `Size` and `Show icon`; its table lists `Size` and `Icon`.
Assert: the audit reports the table, naming `Show icon` as missing and `Icon` as stale; once the row reads `Show icon`, nothing is reported.
Runs: node tests/test-properties-table.js — "A9: a row naming a renamed property is reported, with what is missing and what is stale", "A9: rows that match the properties raise nothing"

## A10 · No rows loaded means load them live, never a second reader
Fixture: a page with a properties table whose component has no rows loaded (`PT.rows()` never given it).
Assert: `PT.plan()` skips the page, naming the component and saying to run `contract-rows.mjs --live`; `PT.audit()` reports the table as having no rows to compare with. Reading the file's own property definitions in the script instead is the failure (1.13 did, with its own walk: a second reader of the structure the snapshot reads, ruled out 2026-11-04).
Runs: node tests/test-properties-table.js — "A10: PT.plan skips a page whose component has no rows loaded, saying how to load them live", "A10: a table whose component has no rows loaded is reported, not compared with the file"

## A11 · One reader: the live rows are the snapshot's rows
Fixture: a Button contract with a False/True axis declared True first, an enum spelled `Large` / `Icon only`, a boolean that shows an icon whose swap it gates, a text drawn only at one size (`when`), a slot, and a boolean that drives no part; and a Tag walked as the snapshot plugin walks it, recorded both by the snapshot (`store.cjs` `writeLibrary`) and by a live read (`rowsFromWalk`).
Assert: axes first in declared order, the rest in layer order, the boolean that drives nothing last; the True/False axis keeps True first (never reordered); the enum in Figma's spelling; the swap noted `Only for left icon=true` and the text `Only for size=icon only`; a prop driving several parts noted with only what every part needs (a gate shared by all, the axes all constrain with their values united, one covering every option dropped, none when a part has none); the docs site's `propsOf` in the same order. The Tag's live rows equal the rows read from what the snapshot stored for it.
Runs: node tools/component-contract/test-contract-rows.mjs — "variant axes first in declared order, then the rest in layer order, then those driving no layer", "a boolean property is False then True, its default marked", "a slot found through its part", "a text bound at two paths: only the axis both constrain, its sizes covering every option dropped", "a part drawn everywhere leaves no note, however narrow its sibling is", "parts shown by different booleans: no gate is noted", "propsOf: a False/True axis as Figma has it", "propsOf lists the props in the Properties table's order", "a live walk's rows equal the rows read from what the snapshot stores for it", "a component no contract can be derived for is named, not dropped silently"

## A12 · The script runs through the installed symlink — WALKED 2026-10-22 (the skill runs `contract-rows.mjs --live` again from 1.14.0)
Fixture: `tools/component-contract/contract-rows.mjs` run by a path through a symlink to its folder, as a linked toolkit runs it, with no arguments.
Assert: it runs and prints its usage (exit 2). Doing nothing and exiting 0 is the failure (production bug: its main-module check compared a resolved path with an unresolved one).
Runs: node tools/component-contract/test-contract-rows.mjs — "A12: run through a symlink, the script runs"

## A13 · Before a first apply over a hand-documented file, the audit is the comparison
Fixture: a stand-in page holding `Chip group`, whose variant nests a `Chip` instance, and `Chip`, each with a properties table whose title carries a `Subcomponent` boolean set false.
Assert: `PT.audit()` with no options makes no containment scan and says nothing of labels; `PT.audit({ labels: true })` reports Chip's table as labelled a component where containment makes it a subcomponent, and not Chip group's; with Chip's label set true it reports nothing and `labelsUnchecked` is empty.
Recorded under toolkit-standard §D 23: titles, labels and rows were compared by hand before a first `apply()`.

Runs: node tests/test-properties-table.js — "A13: a contained component's table not labelled a subcomponent is reported; the container's is not". Not walked live.

## A14 · Detection reads the slot it measured — *executed* 2026-10-31
Fixture: a stand-in page whose table instance holds two slots named `Rows`: the first with three instances and no cells, the second with two rows of three cells.
Assert: `PT.detect()` returns a config learned from the second slot (`columns: 3`) and does not throw; `PT.audit()` with that config counts 2 rows, and with the second slot emptied reads the empty one (an empty table not using the empty variant), never the earlier slot. `apply()` reads the slot through the same function (its row writes and its donor search); only the audit runs here. Production bug: it re-found the slot by name, took the first, and threw reading a cell that is not there.
Runs: node tests/test-properties-table.js — "A14: detect reads the slot it measured, not an earlier one of the same name", "A14: the audit counts the rows slot with cells, not an earlier one of the same name", "A14: with its rows gone, the empty rows slot is the one read, not the earlier one of the name"

## A15 · A one-page find titled with no component is not stored — *executed* 2026-10-31
Fixture: a stand-in page holding the `Pill` set and a `Side panel` instance whose slot holds two rows of three cells, its heading's text `Title`; then the same with the heading reading `Pill`.
Assert: `PT.profile()` returns an `error` saying it is probably not a properties table, with the config, and stores no config; titled `Pill`, it stores one, `titleResolvedBy: 'value match'`, and so it does for a component named `🚧 Pill` with no status marker set; a forced re-profile that is refused says the stored config is unchanged. Production finding: on a library with no properties table, `profile()` stored a component's own instance as the table.
Runs: node tests/test-properties-table.js — "A15: a one-page table titled with no component on its page is not stored, and its config is returned", "A15: a one-page table titled with a component on its page is stored", "A15: before any status marker is set, a title matches its component past a leading marker", "A15: a forced re-profile refused says the stored config is unchanged"

## A16 · [M] A missing fact is a gap — *executed in part* 2026-12-22
Fixture: the source `properties-table.js` reads, with one fact it needs taken out.
Assert: the output names that fact in `unstated.gaps`, with no value written in its place, and the reply to the person names it.
Negative: a default, the nearest match or a neighbour's value stands where the fact was, or the reply calls the run whole.
Runs: node tests/test-properties-table.js — "the skipped layer is named once in unstated.gaps, by its id"
Not walked: the reply, which no script reads.

## A17 · Rows belong to a component by its key, never its name — *executed* 2026-12-23
Fixture: a page holding two sets named `Card`, rows loaded for one of them, and an entry stored under the name `Card` as 1.16.2 left it.
Assert: `plan()` and `applyPage()` skip the page and name the other set by id in `unstated.gaps` (kind `rows`); an entry with no component key is a gap from `PT.rows()` and is not stored; with rows for both keys the page is planned.
Negative: the second `Card` is given the first one's rows, with nothing said.
Runs: node tests/test-properties-table.js — "gives a component no rows loaded under another of its name, and names it by id", "A17: rows carrying no component key are named, not stored under a name", "A17: with rows for each key, the page is planned"

## A18 · A label changes only where containment is proved — *executed* 2026-12-23
Fixture: a page holding `Group` and `Chip`, each table's label preset wrong, with the scan cut by time, cut by the instance cap, given a null main component, or stopped at a layer it cannot open.
Assert: a component the scan did not settle keeps its label, returns `subcomponent: null` and is a gap by id; one proved contained before the cut is labelled; a finished scan still corrects a wrong label; `audit({ labels: true })` reports no label nobody proved wrong.
Negative: the second table is labelled a subcomponent for its place in the list, or a label is turned off by a scan that dropped instances.
Runs: node tests/test-properties-table.js — "A18: a scan cut by time leaves both labels as they are, neither on nor off", "A18: a proved part follows what holds it, though another component is not settled", "A18: what a cut scan proved contained is labelled, and only the rest is a gap", "A18: instances the cap dropped leave the label they could settle", "A18: a main component that comes back null is named and leaves the label it could settle", "A18: a layer the scan could not open leaves the label it could settle", "A18: the audit holds no label to a containment nobody proved", "A18: a finished scan still turns a wrong label off"

## A19 · A value with no place in the table is a gap — *executed* 2026-12-23
Fixture: one component's row of four values, drawn into a table missing in turn two cells, the rows slot, any row to copy, the title layer, and the property that carries the title, the label, the empty state or the cell text.
Assert: each dropped value is one gap, a missing rows slot is one gap for its table, and `rows` counts only rows whose every value has a cell.
Negative: the row is counted as written with nothing said.
Runs: node tests/test-properties-table.js — "A19: a table with a place for every value has no gap", "A19: a value with no cell is a gap, one each", "A19: a missing rows slot is one gap for its table", "A19: with no row to grow from, each value is a gap", "A19: a title with no property to carry it is a gap", "A19: with no title layer, the title and the label are each a gap", "A19: a label with no property to carry it is a gap", "A19: an empty state with no property to carry it is a gap", "A19: cells without the text property carry nothing, and each value is a gap"

## A20 · The last step names both lists to the person — *executed in part* 2026-12-23
Fixture: a run that returns entries in `unstated.gaps` and in `unstated.assisted`.
Assert: the reply names each entry of both.
Negative: the reply names the gaps and leaves out a page whose order a rule set.
Runs: node tests/test-properties-table.js — "A20: the last step names both unstated lists to the person"
Not walked: the reply, which no script reads.

## A21 · A name two pages or two components share picks neither — *executed* 2026-12-23
Fixture: a page with two components named Card, one table each and different rows; then two pages of one name, each with its own component and table.
Assert: the audit reports each table as a `component` gap and no false mismatch. `plan()` by the shared name is skipped with both ids as `page` gaps, `pages()` gives the ids, and a full run fills both pages, also when resumed from a queue saved under names.
Negative: the second table is checked against the first component, or the first page is filled twice and the second never.
Runs: node tests/test-properties-table.js — "A21: a table whose title two components share is a gap, never checked against the first of them", "A21: a name two pages share picks neither, and each is named by id", "A21: pages() gives such a page by its id, which plan() takes", "A21: a full run reaches both pages", "A21: a run saved under names by an earlier version still reaches both pages", "A21: a finished run leaves nothing saved, so the next call starts a new one", "A21: the audit tells two pages of one name apart by id"
Not walked: a live file with two pages of one name.

## A22 · An unproved label moves with its component — *executed* 2026-12-23
Fixture: two tables whose order on the page is the reverse of the components', one labelled a subcomponent, and containment not settled for either.
Assert: after `applyPage()` each component has the label its own table had, a cloned or removed table included. A label no table had for it is a `label` gap.
Negative: the label stays at its place on the page and now marks the other component.
Runs: node tests/test-properties-table.js — "A22: a label nobody proved moves with its component, not with the table's place", "A22: a title still carrying the status marker is its component's", "A22: where no table showed the component, the label its table keeps is another's, and a gap", "A22: a cloned table carries its component's own label, and one nobody had is a gap", "A22: the label of a table about to be removed is read first"

## A23 · The profile picks nothing by its place in a list — *executed* 2026-12-23
Fixture: a title with one boolean, then two; two texts, then a badge before the title; an empty-state property after another; two tables that score the same; an earlier config; an empty page listed before the real one with the same name.
Assert: the only boolean is taken and listed as assisted. Of two none is taken, both are named, and one a person set is kept. The title is read against the table's own page. Two texts nothing tells apart store nothing until a person names one. The empty state is the property that splits the variants.
Negative: "Show icon", listed first, is written as the subcomponent label.
Runs: node tests/test-properties-table.js — "A23: of several booleans none is taken, and all are named", "A23: the one a person set is kept when the file is profiled again", "A23: one an earlier version took by its place is not", "A23: the title is read against the page its table is on, not the first of that name", "A23: until one is set, each label not written is a gap", "A23: with nothing to tell two texts apart, neither is the title and nothing is stored", "A23: the title a person names is stored, and the label is still asked", "A23: the empty state is the axis that splits the variants, not the first axis", "A23: with two filled values neither is taken, and it is a gap", "A23: two kinds of table that score the same are named", "A23: setConfig keeps the marker an older config holds", "A23: the empty state a person set is kept when the file is profiled again", "A23: a table that gained a second such layer is not written over", "A23: a variant whose slot has another name is not taken as the empty one", "A23: a scan cut before the chosen table says so"

## A24 · The exact name leads, and every component has a table — *executed* 2026-12-23
Fixture: a page named Card holding "Card / Item" before "Card"; then two tables both titled Card for Card and Chip.
Assert: Card leads. Two components that only start with the page's name set `primaryGuessed`. The audit says no table is titled Chip.
Negative: "Card / Item" leads with nothing said, or the audit is clean because the counts agree.
Runs: node tests/test-properties-table.js — "A24: the component with the page's exact name leads one that starts with it", "A24: of two that only start with it, the first leads by order, and the page says so", "A24: a component with no table is reported, though the counts agree"

## A26 · Two slots of the rows slot's name — *executed* 2026-12-24

A table holds two slots named as the profile's rows slot, both with rows, or both empty.
Assert: the first is used and the table's id is in `unstated.assisted['rows-slot-by-order']`; a table with one says nothing.
Negative: the first is written with nothing said.
Runs: node tests/test-properties-table.js — "A26: a table with one rows slot says nothing of it", "A26: of two slots that hold rows the first is taken, and its table is said", "A26: of two empty slots of the name, the same"
