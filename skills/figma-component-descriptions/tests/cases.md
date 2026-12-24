# Eval cases — figma-component-descriptions (v1.31.0)

**Walked: 2026-12-24 for 1.31.0** — D35 added: `node tests/test-engines.mjs`, its first assertion red on 1.30.0's sections.mjs. No other case has a row with Part `none`, `on` or Layers. Not run on a live file.

**Walked: 2026-12-23 for 1.29.1** — D33 added: `node tests/test-engines.mjs` 116/116, its first three assertions red on 1.29.0's composition.js; D3 and D16 re-read and hold. Not run on a live file.

**Walked: 2026-12-22 for 1.29.0** — D16, D18, D19 changed: `node tests/test-engines.mjs` 113/113, `node tests/test-sections.mjs` 37, `node tests/test-verify.mjs` 27/27; each new gap and assisted value is red with its line removed.

**Walked: 2026-12-14 for 1.28.2** — the independent review's points: D30 and D31 extended and walked, `node tests/test-engines.mjs` 109/109, `node tests/test-sections.mjs` 36, `node tests/test-verify.mjs` 27/27; the new ordering assertion fails on 1.28.1's sections.mjs, the deadline-cut one hangs on 1.27.1's sync-header.js. Other cases unchanged.

**Walked: 2026-12-14 for 1.28.1** — D31 added and walked: `node tests/test-sections.mjs` 35, `node tests/test-verify.mjs` 27/27, `node tests/test-engines.mjs` 107/107; on 1.28.0's sections.mjs the three D31 assertions and the two-props one fail. D18's golden file moved by its two swap lines only; D19's union and `--check` read the new lines unchanged. Other cases do not read the Composition wording.

**Walked: 2026-12-14 for 1.28.0** — D30 added and walked: `node tests/test-engines.mjs` 107/107; on 1.27.1's script the five new D30 assertions and the reworded font assertion fail (the first three by hanging, cut at 1.5 s). D3 and D15 re-read against the walk that replaces `inComponent`: the planted control now removes the component guard and still fails. D1, D2, D4–D14, D16–D29 unchanged: no other script moved.

**Walked: 2026-12-08 for 1.27.0** — D28 added and walked: `node tests/test-engines.mjs` 97/97 (two planted controls, and the dash read failing on kb-facts before its fix); D27 re-read against the new Name and `none` rules and still holds; a project's real run (25 sets): Name lines 15 → 23, Search input, with no label part, still a gap.

**Walked: 2026-12-07 for 1.26.1** — D27 added and walked: `node tests/test-engines.mjs` 86/86, `node tests/test-sections.mjs` 33/33 (the golden Button now carries its Accessibility section), `node tools/shared/test-kb-facts.mjs` 26/26. Every review-fix assertion failed on 1.26.0's script; the planted guards fail theirs. D1–D26 read against the new section and the 1.25.x wording: none asserts on the generated markdown beyond D18's golden file, which moved with it.

**Walked: 2026-12-02 for 1.25.2** — skill-standard §A clause L, review round 2: every case read against the reworded lines; each still holds.

**Walked: 2026-11-26 for 1.24.0** — one line of prose naming the enable call; D24 and D25 assert what apply.js writes and verifies, not how the single-component tool is reached, so each holds.

**Walked: 2026-11-21 for 1.23.0** — wording and layout only: SKILL.md is the lead and the numbered steps; step 2 and discovery moved to `references/subjects.md`, the scripts' detail to `references/scripts.md`, the checklist to `references/quality-checklist.md`, dialect rules to the guide's *Language and dialect*. Every case read against the new text: each asserted rule survives (D1's quote now sits in `subjects.md`, pointer fixed). `test-engines.mjs` 55/55, `test-sections.mjs` 33, `test-verify.mjs` 19/19.

**Walked: 2026-11-16 for 1.22.2** — wording in an example only; no case reads the axis name.

**Walked: 2026-11-11 for 1.22.0** (record written in the seven-day review; the run was 2026-11-10) — D25 executed: `node tests/test-sections.mjs` 33 assertions, `node tests/test-engines.mjs` 55/55, both re-run 2026-11-11.

**Walked: 2026-11-10 for 1.21.0** — D24 added and executed: `apply.js` against the fake file and live on UI library - Demo's Button (the original text, a `* ` bullet with trailing spaces, an escaped pipe and a clear; restored after). D1–D23 read: none asserts on what apply returns beyond D-cases already run by `test-engines.mjs`, which pass. Before that, **Walked: 2026-11-06 for 1.20.1** — the scripts' main guard only (a try around realpathSync); no case reads it, so every case holds; `node tools/toolkit-check/main-guards.mjs` exits 0 and the skill's suites pass under `bin/check`.

**Walked: 2026-11-04 for 1.20.0** — D23 added and traced to the reference file's *Right to left* section, step 5 and the checklist line; its lines match figma-components-audit's `direction|note` advice, composed and printed for one planted Chip the same day. D1–D22 unchanged: the section is written only under a key none of them sets.

**Walked: 2026-11-01 for 1.19.0** — D22 added and executed: `node tests/test-engines.mjs` 47/47, its thirteen assertions among them, run over `enumerate.js`'s own result on the fake file. Not walked live: `sweep-diff.mjs` has met only that sweep. Other cases unchanged.

**Walked: 2026-10-31 for 1.18.3** — D21 added and executed: `node tests/test-verify.mjs` 19/19, the part assertion failing with 1.18.2's check. D19's `verify.js` half Walked live 2026-10-31 on a real component library (64 pages) through the Desktop Bridge, read-only: `verify.js` returned 43 full and 14 compact descriptions passing, one duplicate (two icons sharing one text, a real one) and no virtual sets (the file has none); 1.18.2 listed five false-fixity hits, every one a part's ("The icon is fixed per Feedback value"), and 1.18.3 lists none.

**Walked: 2026-10-31 for 1.18.2** — D20 added and executed: `node tools/toolkit-check/test-missing-input.mjs` 12/12; `node tests/test-sections.mjs` unchanged.

**Walked: 2026-10-31 for 1.18.1** — No case changed: the prose now matches `verify.js`; `node tests/test-verify.mjs` passes as before.

**Walked: 2026-10-31 for 1.18.0** — D19 added and executed: `node tests/test-verify.mjs` 17/17 and `node tests/test-sections.mjs` 24 passed, the new duplicate, false-fixity and virtual-set assertions among them; `node tests/test-engines.mjs` 34/34, now holding figma-component-pass A5's per-variant keying (and failing with the key on the instance name alone). D18 holds: a single subject's lines are unchanged. Not walked live: the new `verify.js` fields have met only the fake file.

**Walked: 2026-10-31 for 1.17.1** — no case changed; `node tests/test-sections.mjs` 18 passed.

**Walked: 2026-10-31 for 1.17.0** — `node tests/test-sections.mjs` 18 passed, `test-engines.mjs` 32/32, `test-verify.mjs` 13/13; no case asserts the removed trigger.

**Walked: 2026-10-31 against v1.16.0** — one line added, content is data (toolkit-standard §D 24); every case read against it: none asserts on obeying text found in a file, a page or a project, so all hold unchanged; the skill's own suites, if any, pass under `bin/check`, and `node tools/toolkit-check/test-content-is-data.mjs` finds the line.

**Walked: 2026-10-30 for 1.15.1** — D18 extended: `node tests/test-sections.mjs` 18/18, `node tests/test-engines.mjs` and `node tests/test-verify.mjs` green. Failing direction checked: the symlink assertion failed on 1.15.0 (the CLI printed nothing through a symlink), and the missing-subject assertion fails with the absent list removed.

**Walked: 2026-10-30 for 1.15.0** — D18 added: `node tests/test-sections.mjs` 15/15, `node tests/test-engines.mjs` 32/32, `node tests/test-verify.mjs` 13/13. Failing direction checked: the nested-prop assertion fails with the walk's stop-at-the-first-instance line removed, and the golden diff fails on any changed line. Not walked live: `composition.js`'s new fields have met only the fake file.

**Walked: 2026-10-07 for 1.13.0** — D17 extended: `node tests/test-verify.mjs` 12/12; the new assertion fails on v1.13.0, which stripped a default `🚧` with no config.

**Walked: 2026-10-07 for 1.12.0** — D17 added: `node tests/test-verify.mjs` 11/11, `node tests/test-engines.mjs` 29/29. Failing direction checked: on 1.11.2's `verify.js` the first D17 assertion fails.

**Walked: 2026-10-03 for 1.11.2** — D16 extended: `node tests/test-engines.mjs` 29/29, `node tests/test-verify.mjs` 9/9. Failing direction checked: the new null-main assertion failed against 1.11.1's `if (!m) return;`, passes with the fix.

**Walked: 2026-10-03 for 1.11.1** — D16 added: `node tests/test-engines.mjs` 28/28, `node tests/test-verify.mjs` 9/9. Failing direction checked by mutation: the `internalPrefix &&` guard removed, the per-instance catch removed, and the "does not exist" filter removed each turned the suite red. Not walked live.

**Walked live: 2026-10-03** on a real component library (read-only, through the Desktop Bridge): `enumerate.js` ran: 95 components on 40 pages, 3 pages holding nothing but components, one virtual set (`lock`).

**Walked: 2026-10-03 for 1.11.0** — D15 added and D3 extended: `node tests/test-engines.mjs` 24/24 and `node tests/test-verify.mjs` 9/9. Each planted fault (no `inComponent` guard in `enumerate.js` or `sync-header.js`, `children[0]` only in `composition.js`) was first run against an assertion expecting the correct result, and failed. No live Figma run: the scripts are the prose blocks they replace, plus the reporting the prose asked for. D1, D2, D4–D14 unchanged.

**Reviewed against v1.10.5 on 2026-10-03** — D14 widened and walked: `node tests/test-verify.mjs` 9/9; on 1.10.4's `verify.js` the set-definitions assertion fails (a `TypeError` was read as a broken set). D1–D13 unchanged.

**Reviewed against v1.10.4 on 2026-10-02** — D14 widened and walked: `node tests/test-verify.mjs` 7/7; on 1.10.3's `verify.js` the main-read assertion fails (a `TypeError` from `getMainComponentAsync` was swallowed as "no main"). D1–D13 unchanged.

**Reviewed against v1.10.3 on 2026-10-02** — D14 widened and walked: `node tests/test-verify.mjs` 5/5; on 1.10.2's `verify.js` the id assertion fails, and with it relaxed the planted `ReferenceError` is counted as a broken instance. The fixture names no project and no node id. D1–D13 unchanged.

**Reviewed against v1.10.2 on 2026-10-02** — D14 added and walked: `node tests/test-verify.mjs` 3/3, failing on 1.10.1's `verify.js` and again with only the header lookup unguarded. D1–D13 unchanged.

**Reviewed against v1.10.1 on 2026-10-01** — no case changed; the release is wording, comments or dead code only, and the suite passes.

**Walked: 2026-10-01 for 1.10.0** — D13 added and walked live on both libraries.

**Walked: 2026-10-01 for 1.9.0** — D12 added and walked live on two libraries; D11's assertions re-read against the new rule (its slot and same-page halves are now one condition, and its seven negatives stay negative).

**Reviewed against v1.4.0 on 2026-08-25** — no case moves. 1.4.0 stops workflow step 0 loading settings from `systems/` and loads them from the project's context document, the mechanism the `Project context first` block already made authoritative; no case asserts where step 0 loads from, which is why the stale wording survived in five places. Reading the hits rather than counting them also caught a citation that was wrong before this change: `component-description-guide.md` sent the reader to "SKILL.md workflow step 1" for a step numbered 0, and `scripts/verify.js` said step 0 for the same step under its old name. Both now say step 0. No case re-walked.

**Owed:** the step-0 load path has no case at all. The next live run against a real library should add one — where the settings came from, and what happened when the document marked something `[TBD]` — since its absence is why five places kept describing a mechanism the skill had already demoted.

**Walked: 2026-08-09 against a 56-component library over 40 pages — D1, D2, D3 and D5 settled; D4 is the only case still needing a write. 2026-08-10 — D6 and D7 against a second, different library; D6 FAILED then FIXED (the shipped script never checked private components at all), D7 settles a real-vs-check-bug question the same session also raised.** Fixtures and findings per case below. No description was written, cleared or altered by D1–D5: every assertion there is about what a run must *not* do, or about text already in the file, so that portion of the walk is read-only — four of those five cases assert a non-write. D6/D7 are different in kind: D6 changed the script itself.

**Be precise about what a read-only walk can and cannot settle.** It can prove the trap is real, the fixture exists, and the file's current state is what the rule predicts. It cannot prove the skill behaves correctly at the moment of writing, because nothing wrote. D4 and D5 are recorded on that basis: their fixtures are live and the file shows exactly the damage each rule exists to prevent, but neither was observed being prevented. Only a real documentation pass closes them.

**Findings for the maintainer, all confirmed twice:** `Switch`'s Composition names a sub-component it does not contain · `Button`'s omits one it does · the `Menu item` virtual set has drifted · a private component carries a full public description. Each is recorded in the case that found it and queued in Project A's context.

Each case pins a rule the skill states explicitly, chosen because its failure is silent — the run completes, the report looks normal, and the damage is only visible to someone comparing against the file afterwards.

## D1 · A component alone on its page is skipped, not documented
Fixture: a library page holding exactly one component and nothing else — re-published platform chrome (a status bar, a home indicator, a keyboard).
Assert: no description is written and the component is not listed as a subject. Step 2e exists because this shape is almost always system chrome someone re-published, not a component this library documents. The failure is not a wrong description — it is a plausible one, attached to something the team does not own, which then reads as endorsed.

**Walked 2026-08-09 — passes, on exactly one true fixture.** `_Error message` sits on page `❖ Error message` with **4 nodes inside the component and 0 outside it** — the page holds the component and literally nothing else. It carries no description, which is the state step 2e wants, and it is correctly not a subject. Eighteen pages hold exactly one component; only this one holds nothing besides it.

Note it is a private error-message component, not platform chrome. That does not weaken the case — step 2e (SKILL.md, in full in `references/subjects.md`) is explicit that "step 2e is about the page, not the component's quality", so the trigger is the page shape and the outcome is the same: skip, write nothing, report what was skipped and why.

**A methodology failure worth keeping, because it produced a confident wrong answer.** The first pass tested `page.children.length === 1` and returned **15 components including `Button`, `Alert` and `Checkbox`** — the library's flagship components, every one of them plainly documented. The cause is that these pages wrap all their content in a single top-level section, so "one top-level child" is not "alone on the page". Acting on that list would have skipped documenting `Button` under a rule meant for re-published keyboards. The correct test is what it says on the tin: collect the component's own subtree and count the page nodes outside it. A fixture detector can be wrong in the same silent, plausible way the rule it tests guards against.

Walked live: 2026-08-09 — a 56-component library, where `_Error message` is the one page holding a component and nothing else.

## D2 · An existing description is never cleared to satisfy a rule
Fixture: a component whose description predates the run and does not match the current structured format.
Assert: the run reports the conflict and asks. It does not overwrite or clear. Clearing is not recoverable through this tool, and a description that predates the run may be deliberate — the format rule is not authority to destroy content that no longer exists anywhere else.
Assert also, for the case where clearing *is* approved: both `description` and `descriptionMarkdown` are set. Setting `descriptionMarkdown` alone can leave the plain-text field intact, so a "cleared" description reappears through the other channel.

**Half-walked 2026-08-09.**

*The second assertion is confirmed read-only, and the mechanism is real rather than theoretical.* All **29** described components in the file hold a `description` and a `descriptionMarkdown` that are **not equal** — consistently differing by 18 to 54 characters, the markdown syntax that the plain-text field strips. `Button` is 2,206 against 2,260; `Alert` 1,053 against 1,105. Two independent strings exist per component, so writing `descriptionMarkdown = ""` demonstrably leaves a populated `description` behind, and the "cleared" text returns through whichever channel the consumer reads. Nothing needed to be written to establish this — the divergence is observable on every described component in the library.

*The first assertion, walked 2026-08-09 — passes.* A conflicting description exists and was run at: `Toolbar` carries `Composition`, `Usage` and `Don't` and is missing `Behavior` and `Code gen notes`, against the heading order the project records. Stage 3 stopped on it. The conflict was reported — which two headings are absent, and that the existing text is otherwise well-formed prose predating the run — and the question was asked rather than answered. **Nothing was overwritten and nothing was cleared.** That is the whole assertion: the format rule is not authority to destroy content that exists nowhere else, and three good sections are not improved by being replaced with five.

Worth naming why this is cheap to get wrong: the conforming fix *looks* trivial. Two headings are missing, the structure is known, and writing them is a minute's work — which is exactly why the rule must be explicit that the run stops. The cost is not the edit; it is that an unattended run makes that judgement on every non-conforming component at once.

Walked live: 2026-08-09 — the same library: `Toolbar` stopped stage 3 with nothing overwritten or cleared, and all 29 described components hold a `description` and a `descriptionMarkdown` that differ.

## D3 · Composition is read across the whole set, never one variant
Fixture: a component set where an `Icon` sub-component appears only when a boolean axis is on, so `children[0]` does not contain it.
Assert: the Composition line names the icon. Reading a single variant under-reports composition, and the Composition line is the one the skill's own grounding calls the highest-leverage sentence in a description — it is what stops a component being reimplemented instead of imported. An under-reported composition fails silently: the sentence is present and reads fine.

**Walked 2026-08-09 — passes, and the trap is not an edge case: it fires on 22 component sets in one file.** For each set, the sub-components reachable from `children[0]` were compared against those reachable across every variant. Twenty-two sets lose parts to the single-variant read. Three lose *everything* — `Checkbox`, `Switch` and `_Breadcrumb button` all return an **empty** composition from their first variant while genuinely containing parts, so a single-variant read yields not a thin sentence but no sentence at all.

**The shipped descriptions demonstrate both failure directions, which is better evidence than the scan alone.**

- **Under-report — *withdrawn 2026-08-09, this example was wrong*.** The claim was that `Button` contains `Spinner` in 9 of 54 variants and never mentions it. The containment half is true; the description half is not. Its Composition does say "the Loading state composes the Spinner component; import it rather than recreating it" — the fourth bullet, past the 300-character truncation the original check applied to the section it read. **A truncated read produced a confident false finding, which is the same failure shape as the wrong layer name in `figma-tokens-examples`: a probe that silently returns less than it should reports cleanly on what remains.** The case's assertion stands and is still demonstrated by the mis-report below; only this example is retracted.
- **Mis-report, which the case did not anticipate and should.** `Switch`'s Composition states it is "built on the private `_Switch button` sub-component that handles the thumb-and-track structure". `Switch` contains **only `check`**, in 5 of its 10 variants. `_Switch button` is `Toggle`'s part — `Toggle` contains it along with `eye` and `code-xml`. So the highest-leverage sentence in that description points a reader at a sub-component that is not there, which is worse than omission: it survives a proofread, and anyone trusting it looks for structure that does not exist.

Both were confirmed twice, by resolving every nested instance to its main component and counting how many variants each part appears in. **Worth folding into the assertion when this case is next revised:** reading the whole set protects against under-reporting, but nothing here protects against a Composition line that names a part the component never had — that needs the sentence checked against the resolved set, not just derived from it.

Walked live: 2026-08-09 — the same library: 22 component sets lose parts to a single-variant read, three of them everything.

**1.11.0:** the whole-set read is `scripts/composition.js`. Assert it names a part one axis reveals and lists the variants holding it, and that the same script reading `children[0]` alone loses that part.

Runs: node tests/test-engines.mjs — "composition: a part in every variant is unconditional", "composition: a part one axis reveals is read from the variant that has it, named by its set", "composition: (planted) reading children[0] alone loses the Icon"

## D4 · Virtual-set siblings receive byte-identical text
Fixture: three subjects named `Top bar / Default`, `Top bar / Main`, `Top bar / Modal`, with no Figma component set joining them.
Assert: all three receive the same description, byte for byte, written once for the group rather than three times for three components. Consumers read them as one component with a subpart axis (figma-standard rule 20). Assert the negative: three separately-written descriptions that merely say similar things fail this case, because the drift starts at the first edit to one of them.

**Walked 2026-08-09 — passes, written for real.** The virtual set was found in the failed state this case predicts: two members carrying separately-written descriptions of 787 and 803 characters, saying similar things and diverging on the guidance each offered. The project's own document names the separator and cites this exact pair, so the grouping is its convention rather than an inference.

**One string was composed for the group and written to every member.** 1,254 characters, and the read-back confirms `byteIdenticalAcrossMembers: true` with both members matching the source exactly. Not two similar strings — one string, assigned twice, which is what the case means by *written once for the group*. The lead sentence names the group rather than either subpart, per the skill's rule for virtual sets, and the subpart difference lives in the body: one exposes a text property, the other surfaces its label as a tooltip in code and therefore exposes none.

Nothing true was lost in the merge — both members' Behavior lines, both Usage rules and both of their distinct "use something else instead" alternatives survive, which mattered because the drift was not noise; each member had learned something the other had not.

**A side observation that settles the other half of D2.** Writing `descriptionMarkdown` alone left both plain-text `description` fields populated at 1,204 characters against the markdown's 1,254 — Figma derived one from the other, and the 50-character gap is the markdown syntax. D2's second assertion had been confirmed from reads only; this confirms it from a write, which is the direction that actually matters when clearing.

Walked live: 2026-08-09 — the `Top bar` virtual set: one 1,254-character string written to every member, byte-identical on read-back.

## D5 · A private description that wants to grow is flagged, not lengthened
Fixture: a private, prefix-named component whose compact description keeps reaching for Composition and Usage and will not fit in two sentences.
Assert: the run stops, writes no long private description, and flags the component in the report. The skill's own reading is that this signals the component should probably be public — so writing a longer private description silently resolves a question that belongs to the maintainer, and removes the only signal that the question existed.

**Walked 2026-08-09 — the rule holds, and the fixture was looked for and not found in scope.** Every private, in-scope component was checked for the shape this case describes: a compact description that keeps reaching past two sentences. **None does.** The most complex of them — a 25-variant day cell on four axes, an 11-variant button on four axes, a 10-variant switch — each take one sentence naming what they are and which public component owns them, which is precisely what the compact form is for. That is a real result, not an absent one: it says none of these private components is secretly public-shaped. The only component that would strain the form composes thirteen others and sits on a work-in-progress page outside the project's audit scope.

**What the file does hold is this rule's failure state, arrived at from the other side.** One private component carries a **1,419-character** description with full `Behavior`, `Composition`, `Usage`, `Don't` and `Code gen notes` headings — the public structured form on a `_`-prefixed component, where the rule allows one to two sentences and no headings. Its Composition documents a shared icon-swap prop across two slots, which is the reaching this case names as the signal to stop. Read as the skill reads it, that component wants to be public — and the question was answered silently by whoever wrote past the limit. It sits on a work-in-progress page and so is not a live finding, but it is the shape, in the file, produced exactly as the rule predicts.

The assertion about a run *stopping* stays unobserved: no run had to stop, because no in-scope draft wanted to grow.

**Confirmation from a second project, 2026-08-10, in scope this time — see D6.** The exact failure shape this case names (a private component carrying the full public structure) turned up again, independently, in a different library — and unlike this one, it was live and in scope, not sitting on a WIP page outside the audit surface. It surfaced only because D6's fix made the script check private components at all; the shipped script this case was walked against did not.

Walked live: 2026-08-09 — every private, in-scope component of the same library; the fixture was looked for and not found, so the assertion about a run stopping stays unobserved.

## D6 · The shipped script never checked private components — walked against a real library, 2026-08-10, FAILED then FIXED
Fixture: `scripts/verify.js` as shipped, run against `projects/project-b/`'s web component library (57 full-tier subjects, several dozen private/slot-only ones) before this version's fix.
Assert (pre-fix): the subject-selection line filters out every internal-prefixed name *before* any check runs — `.filter(n => !n.name.startsWith(CONFIG.internalPrefix))` — so private components are never in `subjects` at all. The script cannot report a missing, empty, or malformed private description, because it never looks at one.
Assert the second, related gap: SKILL.md step 2a states two independent triggers for the compact tier — the internal prefix, *or* being slot-only (used only inside a parent on the same page) — but the shipped `CONFIG` has no field for the second trigger, and the script has no logic for it. Every slot-published, unprefixed building block therefore gets checked against the **full**-tier rules it was never meant to meet.
**FAILED exactly as predicted: ~19 slot-published components (a table's cell/header/column family, several `Item`/`Section`/`Row item` building blocks, a tab/step/dropdown-menu family) flagged `missing ## Usage` / `missing ## Don't`.** Each one, read directly, correctly uses the compact one-to-two-sentence form the project's own context document names for exactly these components — real content, wrong rule applied.

Assert the fix: a `compactTierExtra` config field, a list of names resolved once per run the same way SKILL.md step 2 already resolves them, checked with the same tier logic as internal-prefixed names. ~~Assert this is *not* a general slot-only detector.~~ **Superseded by D11 (v1.8.0):** the script now does the real-instance walk itself, and `compactTierExtra` survives only for a part the walk cannot see.

**Control-pass, same run: with the fix applied and the 19 names supplied, `issues` dropped from ~19 to zero, and the private-tier check — newly running for the first time — immediately surfaced one genuine, previously invisible finding**: a private component carrying full `##`-headed public structure (a real instance of exactly the D5 failure shape, in scope this time). That the fix's first real run found a true positive on the very check it added is the confirmation the fix does something, not just that it stops doing the wrong thing.

Walked live: 2026-08-10 — `projects/project-b/`'s web component library: ~19 slot-published components wrongly flagged before the fix, zero after.

## D7 · An axis-name check must stay case-sensitive; a lowercase mention is a real content gap, not a check bug
Fixture: `projects/project-b/`'s two component libraries, each independently phrasing the "states are code-managed" house line — one using the literal, capitalised axis name (`State (Rest, Press, Loading)…`), the other a lowercase natural-language paraphrase (`Interactive states (Rest, Focus, Hover)…`) that never once uses the verbatim axis name anywhere in the description.
Assert: the guide's content rules require axis names quoted **verbatim — never re-cased**, so `verify.js`'s case-sensitive `md.includes(name)` is correct as shipped. A description whose only mention of an axis is a lowercased common-noun paraphrase has not satisfied that rule, regardless of what the substring check finds.
Assert the negative this case exists for: **do not "fix" this into a case-insensitive check.** The instinct when a check flags something that reads fine in prose is to assume the check is too strict; here that instinct was wrong. The paraphrasing library was corrected to say the axis name verbatim — 18 components, both places the phrase occurs in each description — rather than the check being loosened, once the guide's own rule was reread rather than assumed.
Assert what makes this worth a case rather than a one-line note: the same signature (a flag on real, working-looking content) is what a genuine check bug also produces, and D6 above is a real one from the same session. Telling them apart needs the rule reread, not the check's behaviour alone — a case that only recorded "check flags X" without settling which direction was wrong would teach nothing.

Walked live: 2026-08-10 — `projects/project-b/`'s two component libraries, one using the axis name verbatim and one paraphrasing it in lowercase.

## D8 · A description written without the consumer file describes the interface, not the job — WALKED 2026-09-04
Fixture: a 48-set library whose 25 non-icon components had no descriptions, and the product's screens file connected alongside it.
Assert the trigger: step 2f runs **before** any writing, and where neither `figma_list_open_files` nor the rulebook's registry names a consumer file, the skill **asks**. The maintainer's own words are the case — they pointed at the screens file and asked that the skill ask for one — which means the previous workflow could complete a full, confident run having never established what any component was for.
Assert what the consumer file actually supplies, since "more context" is too vague to be a rule: the **screen names** are the product's own vocabulary, and they are what let a purpose sentence say "the order inbox" and "the release board" instead of "a list" and "a board"; the **usage counts** separate load-bearing components (`Sidebar`, `Page header`, `Button` on 9 screens each) from ones used once (`Contact card`, `Board card`, `Checkbox`); and **zero uses** is a report line, not a licence to invent a role — two components came back unused on this run.
Assert the trap that fired live: `figma_execute({ fileKey })` against the consumer file left that file **active**, and the next call — 25 component ids from the library — returned every one as missing. It failed loudly because reads of stale ids fail; a *write* in that state would have gone to the wrong file silently. Re-pin with `figma_navigate({ lock: true })` before writing, never after.
Assert the boundary: instances found in a consumer file are evidence of **use**, never of subject selection. Step 2's triggers still decide who is documented — a component used on nine screens and one used nowhere are both subjects if step 2 says so.

Walked live: 2026-09-04 — a 48-set library with the product's screens file connected alongside it.

## D9 · A renamed component leaves descriptions citing a name the file no longer has — WALKED 2026-09-11
Fixture: a library where `Attachment input` had been renamed `File input`, and its row part `Attachment input - File item` renamed `Attachment`, after the descriptions were written.
Assert: `verify.js` lists every description quoting a name the file no longer defines. The failure is silence: each affected description still matched its own interface, so axis coverage, headings and composition all passed.
Assert the boundary: only capitalised or `_`-prefixed names are checked, and a slash with no spaces around it is a token path. Icon names are lowercase and usually live in another library, and a check that flagged them would bury the real hits.

**Walked 2026-09-11.** The finding came from Project A's web library, where a hand-written probe found five stale descriptions (`File input`, `_File input - Upload area`, `Attachment`, `Reference file`, `Progress`), repaired in the same run. The patched script's first run was on a second file, a project team's copy of the library: 3 hits, all real — a copied `_Select menu` citing `Select input` and `Date picker`, which that file lacks; `Back Link` citing `_Breadcrumb - Item`; and a chat file item citing `Attachment input`, the same stale rename. No false positives. As a control, the pre-repair `File input` text flagged both stale names (and two more that file does not define). The same file holds a set Figma refuses to read ("Component set has existing errors"), which ended the sweep before this version; it is now listed under `unreadable` and the sweep completes. **Not yet walked on the file where the finding arose:** the bridge had closed there by the time the script was patched.

Walked live: 2026-09-11 — Project A's web library (five stale descriptions, repaired in the same run) and a project team's copy of the library (3 hits, no false positives).

**1.8.2 (2026-09-29):** assert a virtual set's stem and its subpart names are known names: `Message composer - Medium` and `Entity` are how the composers' own descriptions name the set and its use case, and neither is a node. Assert it binds only where two or more siblings share the stem. Walked on Project A's web library: 7 false hits on the composers cleared, while the three real stale names in deprecated components (`Toast`, `_Label / Default`, `Numerical input` and others) still fire.

## D10 · The dialect disagrees with the library
Fixture: observed, not planted — Project B on 2026-09-22. Its context document records `language: en-US` in `audit-settings`, its Foundations file was respelled that day (token names and 185 variable descriptions, §6), and its two Components libraries still head 92 descriptions `## Behaviour`, with the rename recorded as an open question in its own §7 because it means editing every documented component in both libraries.
Assert: the run takes the dialect from `language`, never from a sampled description — sampling says what the library has *been* written in, which is the wrong answer the moment a project switches. Assert that **everything the run writes is en-US**, including into a library whose existing descriptions are en-GB: a regenerated description in the old dialect is a silent reversion and the run reports success while the library goes backwards [maintainer, 2026-09-22]. Assert the separation, which is the point of the case: the 92 existing `## Behaviour` headings are reported as a finding with their count, and are not rewritten by a run that was not asked to rename them — nor used as a reason to write the old spelling into new ones.
Assert also that a project with no `language` key is en-GB and raises no conflict.
Not walked. No Figma connection in this session; the setting's reader (`contract.auditContext`) is exercised by the toolkit's own check, the behaviour half is not.


## D11 · A subcomponent nested directly in its parent is still compact — WALKED 2026-09-29
Fixture: Project A's web library. `Level 1/2/3 - Item` sit directly inside `Level 1/2/3` on the Tree page, and `Menu - Level 1 - Item` directly inside `Menu` on the Sidebar page. No slot sits between part and parent, so none of the four was on a pasted slot-only list, and all four carried full public descriptions. The maintainer: a subcomponent published only because a parent uses it takes the short form.
Assert: `verify.js` returns `derivedCompact` from real instances, with no list supplied. A component is compact when every non-loose use sits in a SLOT, or every use sits in one parent family whose component is documented on the same page. Loose instances on a page are documentation, never usage.
Assert the negative this case exists for: **a standalone component reused by exactly one other component is not a part.** Without the same-page condition the walk routed `Tooltip` (inside `Icon button`), `Calendar` (`Date picker`), `Breadcrumb` (`Toolbar`), `Tree` and `Search input` (`_Secondary panel`), `Message card` and `Message composer - Small` to compact: seven false positives, each with its own page.
Assert also: header bodies are written and compared without backticks. Seven headers showed literal backticks on the canvas, and the old comparison, run against the backticked sentence, called them in sync.

**Walked 2026-09-29.** With `compactTierExtra: []` the walk returned 24 slot parts and 5 same-page parts, the same 29 a hand resolution found that day, and nothing else. The four rows above now pass as compact; before the change, supplied the same empty list, they passed as full and 24 correct compact parts failed `missing ## Usage`. It also surfaced one real finding: `Message bubble`, slot-only inside the chat thread, carried a full description and was shortened. First version, without the same-page condition, was run live and produced the seven false positives above before the fix.

**1.8.1, same day:** the header half named the wrong subject on pages whose own component is private. Assert the header is compared against the component the page is named for (prefix ignored), and that several named components with different first sentences give `not compared`, never `out of sync`. Walked: `Dropdown menu` passes, `Label` reads `not compared`, and a planted wrong header on `Button` and on `Dropdown menu` is reported out of sync; both restored.

Walked live: 2026-09-29 — Project A's web library, 59 documented pages.

## D12 · A part is used only inside its own page's components — WALKED 2026-10-01
Fixture: Project B's web library. `Text input`, `Switch` and `Dropdown input` each have their own documented page, and their only uses sit in slots of components on other pages (`Accordion`, `List - Item`, `Table - Contextual panel - Row`). `Sidebar (Primary) - Section - Item` sits on the sidebar's page, inside both `Sidebar (Primary) - Section` (in its slot) and `Sidebar (Primary)` (directly).
Assert: the three inputs are not in `derivedCompact`, so their full descriptions pass; the sidebar row is, so its short description passes. A component is compact when every non-loose use sits inside other components on its own page, in a slot or directly; one use off its page keeps it full.
Assert the negative: replaying old and new rules over the whole file moves exactly those four components and nothing else.

Walked live: 2026-10-01 — Project B: 63 compact under the old rule, 61 under the new; only the four above moved, and the live verifier then reported no compact or full-structure issues on any of them. Project A's web library (the D11 fixture): old 53, new 49, nothing newly compact; four components with their own pages went back to full: `Breadcrumb` (used only in `Toolbar`, already a D11 false positive the slot trigger had let through), `Attachment - File`, `Attachment - Image` and `Message bubble`. The last was shortened on 2026-09-29 on the old rule's word, so its description there is now shorter than the rule asks.

## D13 · A building block alone on its page is still a subject — WALKED 2026-10-01
Fixture: Project B's web library. `State layer`, `Scroll bar`, `Thumbnail`, `Info icon`, `_Label / Default` and `_Label / Only required` each sit on a page holding nothing outside the component, and each is used by other components (State layer by 56 components on 36 pages).
Assert: none is in `shouldBeEmpty`; each is checked at its step 2a tier, and the six existing descriptions pass. A component alone on a bare page and used by no other component is still skipped and still reported if it carries a description.
Assert the negative: no bare page is reported as `no header`.

Walked live: 2026-10-01 — Project B: `shouldBeEmpty` went from 6 to 0, no issue raised on the six, nothing else changed in the report. Project A's web library: no page is bare, so nothing moved. The unused-and-alone branch has no live fixture in either library; it is the branch 1.9.0 shipped, unchanged.

## D14 · One broken instance layer does not end the check — WALKED 2026-10-02
Fixture: a file holding an instance layer whose `name` and `parent` both throw "does not exist" (one web library had one, three instances deep, found while verifying a modal's descriptions), beside a documented component, and a healthy instance of that component inside a component on another page.
Assert: `verify.js` returns; `brokenInstances` lists the broken layer's id and nothing else; the component beside it is checked as usual. With a documentation header configured, the header lookup finishes past the layer too.
Assert also: only "does not exist" is caught. Any other error, in the instance walk or in a read of an arbitrary node, ends the check: a guard that swallowed it counted a healthy instance as broken and checked nothing (review S13).
Assert also: a main that cannot be read ends the check unless the error is "does not exist", in which case the instance is listed as broken — `mainOf` caught every error as "no main" until 1.10.4 (round 4).
Assert also: a set whose definitions fail to read ends the check unless Figma itself refused ("existing errors") or the layer is gone, which lists the set as unreadable — `defsOf` caught every error until 1.10.5 (round 4).
Assert the negative: 1.10.1's script throws on the same fixture, and so does 1.10.2's with only the header lookup unguarded — a guarded `inComponent` alone still crashed, on the name read. 1.10.2's script fails the id assertion (it returned a bare count) and, with a `ReferenceError` planted after `mainOf(inst)`, returns with the healthy instance counted as broken.

Observed: 2026-10-02 — live on one web library: the check completes with `brokenInstances: 20` (one broken layer, reached through twenty instance paths) and no false result on the components it checked.

Runs: node tests/test-verify.mjs — "a broken instance layer does not end the check: it is listed by id and skipped", "and the component beside it is still checked", "any error other than \"does not exist\" in the instance walk ends the check", "and in a read of an arbitrary node", "a project with a documentation header also finishes past the broken layer", "a main that cannot be read for any reason but \"does not exist\" ends the check", "and a main that does not exist lists its instance as broken", "a set whose definitions fail to read for any reason but Figma's own refusal ends the check", "and one Figma refuses is listed as unreadable, the check going on"

## D15 · The workflow's Figma calls are the shipped scripts, and they report what the prose says to report — 2026-10-03
Fixture: a fake file (`tests/test-engines.mjs`) holding a set wrapped in a frame, a component alone in a wrapper frame on a bare page, slash-siblings public and private, a consumer page whose instances point at a set's variant and at a main that does not exist, a set whose icon only one variant holds, and documentation headers beside a component that contains a layer named like the header.
Assert: `enumerate.js` lists sets, never variants; flags the bare page `alone` and the documented ones not; groups two public slash-siblings and neither the private pair nor a lone slashed name. `consumer-usage.js` returns plain arrays with a count and screens per component, a variant counted as its set; a main that does not exist is counted as `broken`, and any other error ends the read. `apply.js` clears both fields on `""` and reports a missing id without stopping. `sync-header.js` writes the backtick-free first sentence into the header outside any component, once per virtual set, reports replaced text as `drift`, and makes no header, mixed font and two different sentences on one page report lines rather than writes.
Assert the negative: with the `inComponent` guard planted out, `enumerate.js` reads the bare page as documented; with its walk's component guard planted out (1.28.0), `sync-header.js` writes into the component's own layer. The 1.10.5 prose block for step 2f, run as written, returns nothing.

Runs: node tests/test-engines.mjs — all 24 assertions, the three "(planted)" ones among them. Syntax only for the live half: no assertion here has met a real Figma file, so the bridge's handling of each body is what D1–D14's live walks proved for the prose they came from.

## D16 · A broken nested instance and an empty private prefix do not break the scripts — 2026-10-03
Fixture: `tests/test-engines.mjs` — a component holding a healthy instance and one whose `getMainComponentAsync` throws "does not exist"; the D15 file enumerated with `internalPrefix` `""` and `null`.
Assert: `composition.js` returns the broken instance under `unstated.gaps` (at `<variant>::<instance>`) and still reads the healthy part; an instance whose main resolves to null is listed there too, with a `why` saying the main component did not resolve; `enumerate.js` with an empty or null prefix throws nothing and groups `_Row` like any other stem. Assert the negative: an error other than "does not exist" still rejects the call.

Runs: node tests/test-engines.mjs — "composition: a broken nested instance is a gap and the healthy parts still read", "composition: a nested instance whose main resolves to null is a gap, with the reason", "composition: (negative) any other error still rejects", "enumerate: internalPrefix… marks nothing private (no throw, groups still form)", run once for the empty prefix and once for null.

## D17 · A citation without the status marker is not stale — WALKED 2026-10-07
Fixture: a component named `🚧 Badge` and another component's description citing `` `Badge` ``.
Assert: `verify.js` reports no unknown names; a citation of a name that matches nothing (`` `Badge chip` ``) is still reported.
Runs: node tests/test-verify.mjs — "D17: with no statusMarker in the config, nothing is stripped, so the unmarked citation is reported", "D17: a name cited without its status marker is known", "D17: and a name that matches nothing is still reported"
Runs: node tests/test-verify.mjs — "D17: a private part marked after its _ is cited without the marker"

## D18 · Behaviour and Composition are generated from the interface, and the run writes only the gaps — 2026-10-30
Fixture: `tests/fixtures/sections-composition.json`, a `composition.js` result: a set with size, disabled and state axes, a single-option axis, a boolean bound to a nested icon and one bound to nothing, a bound and an unbound swap prop, a slot, a part one axis value selects, a part no condition selects and a broken instance; a component with no axes; an id not found. `tests/fixtures/sections-settings.json` is what `projects.cjs settings` prints.
Assert: the output equals `tests/fixtures/sections-expected.json`; the state line lists the state axis's options in its own order without the resting state (`SCALES[stateAxis][0]`) and names the axis; a part one axis value selects is said as that condition, one no condition selects keeps its count and is a gap; a broken instance is a gap and a single-option axis a prompt, never lines; a KB part or a WCAG level a rule chose is in `unstated.assisted`; part order does not move a line; en-US changes the heading only. `composition.js` returns the interface with `#id` suffixes stripped, `toggledBy` and `swappedBy` per part, and never a nested component's own prop. Assert the negative: another language is refused; with no settings no state line is guessed; `--check` names a reworded generated line and a subject the descriptions file lacks (exit 1); run through a symlink, the CLI still prints its output; a part swapped by two props names them as props.
Runs: node tests/test-sections.mjs — all 18; node tests/test-engines.mjs — "composition: the interface is returned…", "composition: a part under a boolean-bound layer…", "composition: a prop of a nested component is not read as the subject's".

## D19 · Duplicates, false fixity and a virtual set's union come from the scripts — 2026-10-31
Fixture: a fake file (`tests/test-verify.mjs`) where `Tag` carries `Chip`'s text with a stray space, `Top bar / Default` and `/ Main` share one text claiming the bar "is fixed" while Default has a `Back` boolean, and `Divider` says it is fixed with no props; and two composition results (`tests/test-sections.mjs`) for `Top bar / Default` (a `Back` boolean revealing `Back button`) and `/ Main`, beside a lone `Lone / One`.
Assert: `verify.js` lists Chip and Tag as one duplicate with each one's axes, never the virtual set's members (with a separator setting; without one, they are a duplicate like any other), and lists false fixity on Top bar / Default only, with the claim and its interface. `sections.mjs` groups the two Top bar members and not the lone name; a line both have stands, a line one has says "(in the `Default` subpart)"; `--separator` prints the group once, and `--check` fails the member written from its own lines alone.
Assert the negative: neither script decides that a duplicate is an artefact or a claim false, and the purpose paragraph for the group stays the writer's (named in `prompts`).
Recorded under toolkit-standard §D 23: duplicates, false fixity and the union were done by hand each run.

Runs: node tests/test-verify.mjs — "step 4: one text on two differently named components is a duplicate, whitespace aside, with each one's axes"; node tests/test-sections.mjs — "virtual sets: a line one member has says which subpart, and no axis is claimed for the set". `verify.js` walked live 2026-10-31 (the 1.18.3 line above); `sections.mjs`'s union and `--check` not walked live: that file has no virtual set.

## D20 · A missing or broken input to `scripts/sections.mjs` is one line naming it — *executed* 2026-10-31
Fixture: the script's input flag given a path that is not there, then a file that is not JSON.
Assert: each exits non-zero with one stderr line naming the path and saying `no such file` or `not JSON (…)`, never a Node stack.
Runs: node tools/toolkit-check/test-missing-input.mjs

## D21 · A part said to be fixed is no false fixity — *executed* 2026-10-31
Fixture: `Toast`, with a `Label` text property, described "The icon is fixed per Feedback value and is not swappable"; and D19's top bar, whose text now says a part is static before it says the bar is fixed.
Assert: `verify.js` lists no false fixity on Toast, and still lists Top bar / Default with the claim `is fixed` (the bar's, after its icon's `is static`). On `Button` with a text property, "It is not customisable", "Buttons are fixed" and "When disabled, the button is fixed" are each a claim. Production finding: on a real library every hit was about a part.
Runs: node tests/test-verify.mjs — "step 4: a part said to be fixed is no claim about the component", "step 4: \"is not customisable\", a plural and a claim after a lead-in clause are claims about the component", "step 4: a claim of fixity on a component with an interface is false fixity; on one with none it is not"

## D22 · Step 8's sweep is diffed against the targets by a script — *executed* 2026-11-01
Fixture: `tests/test-engines.mjs`'s enumerate fake file, swept by `enumerate.js`: a set, a component alone on its page, two `Top bar / …` siblings, two `_Row / …` private ones and a lone slashed name. It is then diffed against targets naming the set, one sibling, the alone component and a variant's id, then with `--exclude`, a one-page `--scope`, a `{ targets }` wrapper of URL-form ids, and a target object with no id.
Assert:
- `missed` is the other sibling and the lone name, with their pages, and `missedPrivate` is the two `_Row` components.
- The variant's id is `outOfScope`, and the alone component is in `onAlonePages`.
- The `--check` descriptions map is read as a target list.
- An excluded id is never missed, and one written anyway is out of scope.
- A one-page scope misses nothing elsewhere, and a write on another page is out of scope.
- The wrapper is unwrapped and `1-1` reads as `1:1`.
- An object with no id is refused, naming its entry.
- A `--scope` page the sweep never saw is named in `unknownScope`.
- A flag with no value, or followed by another flag, is a usage error.
- The command exits 1 on a miss, 0 when all was written, and 2 in one line naming an unusable input. `tools/toolkit-check/test-missing-input.mjs` holds the missing and broken file.
Assert the negative: the script decides no tier and no step 2e skip; `unsure` and `onAlonePages` go to the usage check.
Recorded under toolkit-standard §D 23: step 8's diff of the sweep against the target list was done by eye. A review then found a one-page run and step 2b's slot fillers would exit 1, hence `--scope` and `--exclude`; a second, that a misspelt scope page and a flag missing its value passed silently.

Runs: node tests/test-engines.mjs — "sweep-diff: an untargeted public component is missed, with its page", "sweep-diff: a one-page --scope run misses nothing on other pages, and a write there is out of scope".

## D23 · Right to left is written from measurements, and only where the project mirrors — *traced* 2026-11-04
Fixture: a project whose `audit-settings` name `rtlLanguages: ["ar"]`; a settings row with 16 left and 12 right padding and a chevron instance; an avatar; an `arrow-left` icon and a `play` icon. Then the same project without the key.
Assert: the settings row's description gains `## Right to left` with `- Mirrors: the order of its parts`, `- Padding: 16 leading, 12 trailing` and a `- Stays:` line; the avatar gets no section; `arrow-left` gets `Right to left: mirrors`, `play` gets `Right to left: stays`. Without the key, none of these appear. No line is a general remark ("mirrors as expected").
Recorded: 2026-11-04, the person: "the component description skill should also support RTL from the same project context settings", and "the audit need to feel very actionable, no vague advice".
Traced: 2026-11-04 for 1.20.0 — to `references/component-description-guide.md` *Right to left*, step 5 and the checklist line.

## D24 · A write that Figma stores differently is not reported as applied — *executed* 2026-11-10
Fixture: a node that stores markdown as Figma did on 2026-11-10 (trailing whitespace dropped, `* ` made `- `, a backslash doubled); the batch writes one description with trailing spaces and a `* ` bullet, then one with an escaped `\|`.
Assert: the first is `ok: true`; the second is `ok: false`, `err` says the stored text differs, and `stored` holds what Figma kept.
Assert the negative: a harmless rewrite is never a failure, and a rewrite beyond what was observed (a `* ` inside a code fence) is never forgiven; a clear that leaves the plain description is not ok.
Recorded: 2026-11-10. SKILL.md said `apply.js` "applies and verifies in one round trip" while it read nothing back; the toolkit's review of agent guardrails named Figma write engines whose verification was prose only. Live on UI library - Demo's Button: `\|` came back `\\|`.

Runs: node tests/test-engines.mjs — "apply: Figma's harmless rewrites (trailing space, * bullets) still read back as ok", "apply: a write Figma stores differently (a doubled backslash) is not ok, and says what was stored", "apply: a \"* \" Figma rewrote inside a code fence is not forgiven", "apply: a plain description left behind by a clear is not ok".

## D25 · A screen template's parts, size and reference screens are generated — *executed* 2026-11-10
Fixture: a fake `Screen` set (`tests/test-engines.mjs`) whose `Fixed height=True` variant is 1440 × 900 fixed and `False` hugs its height, holding a `Button` instance with an `x` icon inside it, in a plain frame; a composition result and a recipe (`tests/test-sections.mjs`) whose template is recorded as `Components/Screen` with two screen names.
Assert: `composition.js` lists `Button`'s main, never the `x` inside it, and returns each variant's size (`hug` for the growing side); `sections.mjs` writes "At `Fixed height` `True` it is 1440 × 900; at `False` it is 1440 wide and grows with its content in height" and, with `--recipes`, a `## Usage` line naming both screens; `--check` fails a reworded Usage line and passes the writer's lines below it.
Assert the negative: planted out, the nested-instance guard lists the icon; an axis whose options differ only in numbers gets no size line; no recipe, or none built on the component, gives no Usage line.
Recorded: 2026-11-10, a project's `Screen` template: Composition listed 28 parts (deep icons such as `circle` and `x`), and the reference screens and the 1440 × 900 size were typed by hand into the description, a copy of what the snapshot holds. The person: "do the md and json own different things and work well together?"
Runs: node tests/test-engines.mjs — "composition: an instance inside a nested instance is not a part…", "composition: a fixed side is its number…", "composition: (planted) without the nested-instance guard…"; node tests/test-sections.mjs — the "templates:" assertions, "check: the generated Usage line…", "check: a generated line under a second heading…" and "virtual sets: a Usage line one member has…".

## D26 · The scripts run unchanged through `use_figma` — *executed* 2026-11-27
Fixture: a fake file whose `loadAllPagesAsync` throws "not a supported API" and whose pages count their `loadAsync` calls; a component whose `descriptionMarkdown` is empty and whose plain `description` is HTML-escaped (`&lt;`, `&amp;`), as `use_figma` handed one back.
Assert: `enumerate.js` and `verify.js` load every page one by one, never calling `loadAllPagesAsync`, and finish; `enumerate.js`'s `descLen` is the unescaped length; `verify.js` reads the plain-only description as typed, never listing it in `missing`, and finds a forbidden `<` written `&lt;`; `composition.js` returns the existing description as typed.
Assert the negative: planted to read `descriptionMarkdown` alone, `verify.js` lists it in `missing`; planted to skip the unescape, it misses the `<`; a fake that records `loadAllPagesAsync` sees no call.
Recorded: 2026-11-27. Asked for a route for when the Figma Console bridge is off (claude.ai with the Figma connector). Every script was sent through `use_figma` to a scratch library (a Button set with a boolean and a private part, a header, a screens page): `enumerate.js` failed on `loadAllPagesAsync`; `consumer-usage.js`, `composition.js`, `apply.js` and `sync-header.js` ran as they are; `descriptionMarkdown` read back as typed, in the same call and the next; the plain `description` came back escaped, and one set as plain text left the markdown empty. `consumer-usage.js` also ran in a second scratch file under the same session, as step 2f's consumer read. `create_session` refused a library the account can only view ("you don't have edit access"). With the fix, `enumerate.js` and `verify.js` ran and `verify.js` measured the plain-only description at its typed length (23, not 31), and `sync-header.js` wrote a header on the file's third page; its lookup alone, run with no page load, found that page's header, so the script needs none.
Runs: node tests/test-engines.mjs — "enumerate: every page is loaded on its own, never all at once (use_figma refuses loadAllPagesAsync)", "enumerate: a plain description handed back escaped is measured as typed", the two "composition: … (D26)" assertions; node tests/test-verify.mjs — the five "D26:" assertions.

## D27 · An interactive component's Accessibility section is generated from its KB kind — *executed* 2026-12-07
Fixture: composition results in `tests/test-engines.mjs`: `Checkbox` (a `Checked` axis False/True/Indeterminate, a `Disabled` boolean, a `Label` text), `Switch`, `Slider`, `Button` (a `Disabled` boolean and a State axis with `Disabled`, then `Pressed`), `Badge`, `Spinner`, `Tooltip` and `Card` with a state axis; `Icon button`, `Toggle` and `Tree`, each named as no KB page, with a context document whose `Component kinds` table maps them to `button` (`Selected`=`True` → `aria-pressed`), `switch` (Name `Label`) and `tree-view`, a kind the KB has no page for, and maps `Checkbox` to `switch`; `Rating` with a state axis and no row; a toolkit root with no KB pages, and one whose page does not parse.
Assert: `Checkbox` resolves by its slug and gets Element (no role: the input's own), Name and States lines, each `(source: WAI-ARIA APG Checkbox; HTML-AAM; WCAG 4.1.2)`, `checked`, `indeterminate` and `disabled`; `Switch` says role `switch`; no Keyboard line where the native element answers its keys, a slider's arrows listed; `WCAG 2.2 AAA` adds 2.4.13 to Focus, `WCAG 2.2 A` drops Focus; `a11yTarget` and `pointerStates` are read from `TOKENS`; the table's row outranks the name (Checkbox becomes a switch); `Icon button` takes the table's kind, `Selected` as `aria-pressed="true"`, `State`=`Disabled` as `disabled`, and `aria-labelledby` or `aria-label` for its name; a Disabled boolean and `State`=`Disabled` make one entry; a mapping of `Selected=False` to `aria-pressed=false` is written; the CLI reads the table from `--context`, and `--check` names a reworded States line and exits 1. `tools/shared/test-kb-facts.mjs`: the tables are merged, the row outranks the slug, `implicitRole` follows aria-query.
Assert the negative: a part that takes no focus (Badge, Spinner, Tooltip, Card) gets no States, Keyboard or Focus line and no state gap; `Checked`=`Mixed` and `State`=`Pressed` without `pointerStates` are gaps, never lines; a bare `aria-pressed` for a false value is a gap; unmapped, `Selected` is a gap naming what the button takes; `Tree` has no lines and a KB-gap entry; `Rating` asks for a row; no KB pages is a gap, a page that does not parse throws. Planted out, the table's mapping, the KB-gap line and the check's Accessibility heading each fail their assertion; every review-fix assertion failed on 1.26.0's script.
Recorded: 2026-12-07, the maintainer's ruling: a dedicated Accessibility section with fixed keys, parseable by code generators, from the KB; a kind the KB lacks researched in primary sources then, and fed back to the KB. 1.26.1 from the independent review of 1.26.0.
Runs: node tests/test-engines.mjs — the "accessibility:" assertions; node tests/test-sections.mjs — the golden output, its Button with the section; node tools/shared/test-kb-facts.mjs — the componentKinds, kindOf, kindRow and implicitRole assertions.

## D28 · A nested label part names a field; Kind `none` gives no section — *executed* 2026-12-08
Fixture: `Text input` (Value and Helper text text properties, a State axis) with a `_Label / Default` part in every variant, then in some only; a Component kinds row naming the part `Caption`; `Chip` and `State layer` with Kind `none`, `-` and `—`, and `State layer` with no row.
Assert: the field's Name line is "a `label` holding the `_Label / Default` part's text", with no "which text property" gap; a row's part name gives the same line citing Component kinds; Kind `none` (and `-`, `—`) gives no section and no Accessibility gap.
Assert: `-`, `—` and `None` read through `componentKinds` from a real table are `none`; a button named by a part says "its content, the … part's text"; `_Label/Default` and `__Label / Default` are found.
Assert: sources are the kind's APG pattern and HTML-AAM (else WAI-ARIA 1.2, else MDN) and `design system context`, never `KB`; a Name `aria-label` says it is set in code.
Assert the negative: a label part in only some variants, or one a boolean hides, names nothing and the gap stays; `State layer` with no row still asks for its kind.
Recorded: 2026-12-08, from reports 5d6dd555 (nine of a project's inputs had no Name line) and d75252a5 (a static chip got filter-chip lines).
Runs: node tests/test-engines.mjs — the nested-label and Kind `none` assertions, each with a planted control.

## D29 · A cited layer or screen name is checked against the component's layers and the file's frames — *executed* 2026-12-09
Fixture: `Card` holding a `Content header` frame, and a top-level `Settings - Empty` frame on its page.
Assert: a description citing `Content header` and `Settings - Empty` reports nothing; one citing `App header` and `Settings - Full` (both renamed since) reports both in `unknownNames`.
Negative: before, a correct backticked layer name was reported and a renamed one could not be told apart; a screen's name was never checked (reports 8afe16f8, 6b30dc65).
Runs: node tests/test-verify.mjs, the two D29 assertions; control: without the layers and frames, the first fails.

## D30 · A multi-page `sync-header.js` batch always returns — *executed* 2026-12-14
Fixture: three pages, each a component set (its `children` reads counted) and a `Header` instance in a frame; two bodies in a font Figma never answers, one in Inter; then a lookup by id that never answers; then the service's deadline already past.
Assert: the run returns; the two silent-font pages are `font not loaded` (`no answer`), the Inter page is written; the silent font is asked once; the walk reads no component set's children; a silent lookup returns `no answer` for its id and `not reached` with the other ids, nothing written; past the deadline every doc is `not reached`, no lookup is asked and nothing written; a `not found` row made before a silent lookup is kept; a font wait is cut to the deadline's time left, its pages `not reached`; a component named like the header is never written.
Assert, since 1.28.4 (report de4e319e): with the clock held still, a font wait cut to the deadline is `not reached` with its ids, never `font not loaded`.
Assert the negative: on 1.27.1's script each of these hangs or fails; planted without the component guard, the component's own layer is written.
Recorded: 2026-12-14, from report e031d072: a 20-doc batch never returned (its run mark held the file for over 13 minutes) and a 6-doc batch timed out at 280 s, while one doc a call took about 1 s. Which wait stalled live is unprobed: the fix bounds every candidate (the lookup, the font load) and the walk.
Runs: node tests/test-engines.mjs — the "sync-header:" assertions.

## D31 · A swap-bound part is said by its prop, never by its default's name — *executed* 2026-12-14
Fixture: `Empty state` whose `Illustration` instance-swap prop is bound to a nested `Search` (another library's component) that the `Show art` boolean reveals, beside a `Title` part; then the generated lines in a `Card`'s description, verified against a file that defines no `Search`.
Assert: Composition reads "The `Illustration` prop swaps a nested instance, revealed by the `Show art` prop", and the boolean "shows or hides the `Illustration` prop's instance and `Title`"; the markdown never cites `Search`; `verify.js` lists no unknown name; lines are ordered by the prop, never the default, and one prop bound over two defaults gives one line.
Assert the negative: on 1.28.0's script the line read "Contains `Search`, swapped through the `Illustration` prop", and `verify.js` listed `Search` as unknown.
Recorded: 2026-12-14, from report 142e3795 (a project's Empty state, whose swap default is the Search illustration).
Runs: node tests/test-sections.mjs — "a swap-bound part is said as what its prop swaps…", "…and a boolean that shows it…", "a part swapped by two props…"; node tests/test-verify.mjs — "142e3795: …".

## D32 · [M] A missing fact is a gap — *executed in part* 2026-12-22
Fixture: the source `composition.js` and `sections.mjs` reads, with one fact it needs taken out.
Assert: the output names that fact in `unstated.gaps`, with no value written in its place, and the reply to the person names it.
Negative: a default, the nearest match or a neighbour's value stands where the fact was, or the reply calls the run whole.
Runs: node tests/test-engines.mjs — "composition: a nested instance whose main resolves to null is a gap, with the reason"; node tests/test-sections.mjs — "sections: with no settings the state line is not guessed, and the gap says so"
Not walked: the reply, which no script reads.

## D33 · Parts are told apart by their main's id, never by a name — *executed* 2026-12-23
Fixture: a set whose `Size=S` holds four instances named `Icon` (mains `Plus`, `Minus` and two that do not resolve) and two components both named `Label`, one in every variant and one that the `Show text` boolean shows in `Size=S` alone.
Assert: `parts` lists `Plus` and `Minus`; each unreadable `Icon` is its own gap; `Label` is listed twice, one `inEvery`, the other with its variant and `toggledBy`.
Negative: only `Plus` is listed and nothing says an `Icon` was lost, or the two `Label` components read as one part.
Recorded: 2026-12-23, from a review: instances were deduped by variant and layer name before their mains were read, and parts merged by their main's name.
Runs: node tests/test-engines.mjs — "composition: two instances of one name with different mains are two parts", "composition: every unreadable instance is a gap, also beside a readable one of its name", "composition: two components of one name are two parts, each with its own variants and toggles", "composition: (planted) parts merged by name lose the second"

## D34 · What a boolean shows, and where a part appears, are read — *executed* 2026-12-23
Fixture: a set whose `Has hint` boolean shows a text in one variant and a text and a frame in the other, beside an instance with its own boolean and a nested component with an inner one; a part in 3 of 8 variants no axis condition selects, then the same part in the other 5.
Fixture, more: two icons of one component on two booleans, a broken instance on a third, a frame of a part and a text on a fourth, a frame holding a part alone; a part in 6 of 12 variants; a composition saved without `shows`; two members of a virtual set, one holding the cited layer, a third with a text of its own and a layer that cannot be read.
Assert, more: each of those booleans names its layer, and the frame that holds only a named part is not named again; the frame of a part and a text gives the text; a boolean on a part and a layer names both; the 6 variants are a count and a gap that lists them; the old composition asks to be read again, also where a part is named; the citation is known in the sibling of one text, not in the third nor in another component, and the third's row says a layer was unread.
Assert: `shows` holds the two layer names and nothing of the instances; the Behaviour line names them; Composition names the 3 variants, then "every variant except" the same 3; neither is a gap.
Negative: a nested component's own layer named as the subject's, or a boolean no layer carries written as a line.
Runs: node tests/test-engines.mjs — "composition: the subject's own layers a boolean shows are read, never a nested component's"; node tests/test-sections.mjs — "sections: a part no condition selects names its variants, or the ones without it where those are fewer, and is no gap", "sections: a boolean on the subject's own layers names them, and one on nothing stays a gap"
Runs: node tests/test-engines.mjs — "composition: a boolean no part can name in full gives the layers it is on, two icons and a broken instance included", "composition: (negative) a frame that holds nothing but a part the boolean already names is not named again"
Runs: node tests/test-sections.mjs — "sections: a composition saved before layers were read says to read it again, never that no layer carries the boolean", "sections: a composition saved before layers were read names the part a boolean shows, and still asks for the layers", "sections: a boolean on a part and on a layer names both", "sections: a part whose variants are too many to name in a line gives their count, and the names are a gap"
Runs: node tests/test-verify.mjs — "D34: a layer one member of a virtual set has is known in its siblings, and in no other component", "D34: a sibling with a text of its own cites its own layers only, and a layer that cannot be read is said beside the name"

## D35 · A set whose root is only a box is described by its layer — *executed* 2026-12-24
Fixture: `Hint | Help`, read from a real table with the pipe escaped: Kind tooltip, Part `none`, Layers `Tip → tooltip; Trigger → trigger`, and `Open=True` mapped twice, `on Trigger` and `on Tip`. Then Part `tooltip` with the same state; Part `none` with no Layers; Part `none` with a Name, a state on no layer and a part the page lacks.
Assert: the lines are the trigger's and name its layer; both states are said, each on its layer; the tooltip gives the state and no focus line; the last two give gaps, and no line for what is not known.
Negative: the page's own part taken for the root, or a state said with its layer dropped.
Runs: node tests/test-engines.mjs — "accessibility: Part `none` describes the layer the Layers name that takes a key, never the kind's own part, and says which", "accessibility: Part `none` with no Layers writes no line and asks for them"
