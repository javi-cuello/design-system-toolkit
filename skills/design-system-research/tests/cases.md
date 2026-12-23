# Eval cases — design-system-research (v3.17.1)

**Walked: 2026-12-23 for 3.17.1** — the kit script's token reader only: `node tests/test-reference-kits.mjs` 4 of 4, and `tools/snapshot/test-router.mjs` runs the script with a malformed token. A39 holds; no other case reads the script.

**Walked: 2026-12-22 for 3.17.0** — A39 added for the Figma kits, `node tests/test-reference-kits.mjs` 4 of 4; A1 to A38 read against Step 4's new item 6 and the roster's new section: none asserts on how a kit is read, so each still holds.

**Walked: 2026-12-14 for 3.16.0** — A37 added for the domain products; A1 to A36 read against Step 3's new item 6: none asserts the roster is design systems only, so each still holds.

**Walked: 2026-12-02 for 3.15.2** — skill-standard §A clause L, review round 2: every case read against the reworded lines; each still holds.

**Walked: 2026-12-02 for 3.15.1** — skill-standard §A clause L: every case read against the reworded lines (the mode, not the host); a case naming one host records where it ran, and still holds.

**Walked: 2026-11-21 for 3.13.0** — SKILL.md and its references rewritten to skill-standard §A clause I; no rule changed. Step names, the voice file's §1 to §13 and the roster's section titles are kept, so most pointers stand. The research-collection rules moved to `references/research-collection.md`, and the register greps now live once, in voice §13, which the checklist points to. Traced lines re-pointed: A4, A14, A17, A23, A27, A29, A34, A35. Every case read against the new text: each Assert still follows from it (A10's and A23's greps match voice §13 character for character; A11's checklist keeps its 16 lines, no new one).

**Walked: 2026-11-18 for 3.12.0** — A36 added, observed on the token-taxonomy run; the roster gains a section and no step changes, so A1 to A35 read against it: none asserts on the roster's contents. A5 (an index or survey is never cited alone) and A3 (user research outranks six rostered systems) were read: a longer roster changes neither.

**Walked: 2026-11-17 for 3.10.1** — Step 8 wording: A15's Assert said the knowledge section records "the way the toolkit goes" and now defers to knowledge/README.md and §D 21 as read in the run; walked on paper against the new Step 8. The rest unchanged.

**Walked: 2026-11-17 for 3.10.0** — A34 added, walked on paper against the deep-mode paragraph and checklist (its live walk is the next deep-mode run); the rest unchanged, since the change only adds to deep mode's start and end.

**Walked: 2026-11-16 for 3.7.1** — wording only, from review: A31's fixture names deep mode and its Assert says the included topics count toward Step 1's two to five axes; A1 to A30 unchanged, none asserts on the axis count's source.

**Walked: 2026-11-16 for 3.7.0** — A31 added, observed on the spacing-token run and traced to Step 1; A1 to A30 read against the added paragraph, which adds a scoping step and changes none of their assertions (A29's code-alignment axis and A30's weak-items queue sit beside it).

**Walked: 2026-11-16 for 3.6.0** — A30 added, traced to Step 1; the other cases read against the added sentence, which changes no step.

**Walked: 2026-11-16 for 3.5.0** — A29 added and observed on the checkbox run; the other cases read against the new Step 1 paragraph, which adds an axis and changes none of their assertions.

**Walked: 2026-11-13 for 3.3.0** — A27 added, traced to SKILL.md and toolkit-standard §D 6; walked against the 59 research articles as committed in the anonymisation: no project, scope, file id, home path or private quote, and `bin/check`'s name step green. A17 read: unchanged (scripts still kept out, the experiment harness removed). Others unchanged: none asserts on who a guide may name.

**Walked: 2026-11-12 for 3.2.2** — path only: the collection is named as `research/` in deep mode and Step 8. A17 read against it (reads the collection's README, files by topic, no scripts): unchanged, its fixture now that folder; A15 (Step 8: the guide feeds the knowledge page, which links nothing private) unchanged. No other case names the collection's location.

**Walked: 2026-11-11 for 3.2.1** — A11 and A18 reworded to the 3.2.0 opener (a list of sections, each with its question); A25 checked against the checklist line, which now names the awk. Others unchanged.

**Walked: 2026-11-11 for 3.2.0** — A25 reversed by the maintainer's ruling: headings are short labels, never questions; traced to `references/deep-mode-voice.md` §4 and §13. A9 amended: its section title example becomes a label. A11 read: the *What this answers* list still links every section, now each title followed by the question it settles; unchanged. A26 added, traced to §5. A18 and A24 read: both ask for worked cases and neither asserts on their source or heading form; unchanged.

**Walked: 2026-11-11 for 3.1.1** — wording only: A24's fixture loses its numbered pointers; the cases naming the system-story term (A18, A24) and the recommendation line re-read; none changes. The 3.0.0 reader check is still pending, as recorded below.

**Walked: 2026-11-11 for 3.1.0** — A25 added, traced to `references/deep-mode-voice.md` §4 and §11. A9 amended: its example heading loses its number. A11 amended: "every numbered section" becomes "every section". A20 read: a bare "(section N)" stays a failure, and so does any numbered pointer. Others read: none asserts on numbering.

**Walked: 2026-11-11 for 3.0.0** — `references/deep-mode-voice.md` rewritten from scratch, so every case naming it was re-traced to the new numbered sections: A18 (§3, §4, §8, §10), A19 (§2, §6), A20 (§8), A21 (§6, §8), A22 (§6, §8, §10). A18 amended: the guide opens on the problem as a scene, and "you" follows A23. A23 reversed by the person's ruling of 2026-11-11: "you" in worked cases, the advice, the cheat sheet and the short version only. A11 amended: the question list is itself linked, so a short guide carries anchors too. A12 amended: one analogy per hard concept, with its limit (§7). A22 amended: the opener is one sentence. A9 read and unchanged: a one-sentence answer is still the paragraph it asks for. A24 added for the techniques the rewrite brought in. A1 to A8, A10, A13 to A17 read: none asserts on the voice file's wording. Bumped major: the same input now gives materially different output. Reader check: pending the next deep-mode guide.

**Walked: 2026-11-09 for 2.15.2** — the checklist line and A23 only: "three register checks" counted against the three greps the line holds; A23's Negative and Traced lines read against the voice file and the 2.15.1 grep. No other case asserts on either. Before that, **Walked: 2026-11-09 for 2.15.1** — the voice file's evidence and the grep only: A23 re-read, its grep widened to yours/yourself and run over this collection's newest guide, clean; nothing else asserts on either. Before that, **Walked: 2026-11-09 for 2.15.0** — A23 added and traced to `references/deep-mode-voice.md` *Talk about the problem, not to the reader* and SKILL.md's checklist grep. A18 amended: its "addressed as you" assertion reversed to no second person. A19 read against it, unchanged; the voice file's "flagged for the developer" example now reads "For the developer". A1–A17 and A20–A22 read and unchanged: none asserts on person. Reader check: pending the next deep-mode guide.

**Walked: 2026-11-05 against v2.14.0** — A22 added and traced. Its three failures were observed on the right-to-left guide and fixed there: the §9 opener, the digits advice, and §5 and §7 without figures. A1–A21 unchanged.

**Walked: 2026-11-04 against v2.13.0** — A21 added and observed on the right-to-left guide: 29 paragraphs over 70 words split at sentence seams and the seams read, one orphaned sentence merged back, a five-item measuring sentence turned into a list; the four diagrams given inline block spacing and rendered in a plain marked page as well as the reading site, which also caught a scrambled mixed-script sentence. A1–A20 unchanged: the rule governs paragraph length, figure spacing and mixed script, which none of them asserts on.

**Walked: 2026-11-04 against v2.12.0** — A20 added and observed on the right-to-left guide: "Only some token names do (section 5)" rewritten with its example on the spot, and the guide's other bare cross-references read (one more fixed, two already explained in place). A1–A19 unchanged: the rule adds to the voice file and none of them asserts on cross-references.

**Walked: 2026-11-04 against v2.11.0** — A19 added and observed: the person stopped at the right-to-left guide's first section for assuming code knowledge and asked for visual examples; the guide was rebuilt to open from what changes on screen, explain logical properties through the settings row's padding, and carry four inline SVG diagrams, rendered in headless Chrome and corrected once (Arabic anchoring). A1–A18 read against it: both rules add to the voice file without changing what A1–A18 assert; A9's question titles and A18's running example are what the diagrams draw. Reader check: pending the person's read of the rebuilt guide.

**Walked: 2026-11-04 against v2.10.0** — A18 added and observed: the right-to-left guide, which met every earlier case, was called "a report and summary" and "a stream of examples"; a sample section rewritten to the new rules was approved by the person, then the whole guide was rewritten to them. A1–A17 read against it: A9's answer-first and advice-last still hold, now as unlabelled opening and closing paragraphs; A7's per-section verdict survives as the bold key sentence; A10's no-narrator grep still applies, since "you" is not a narrator; the rest govern evidence and placement, which the change leaves alone. Reader check (skill-standard §A clause E): one section read and approved by the person; the full rewritten guide not yet read, so A18 stays open until the person reads it. Review fixes the same day: the lead-in example no longer teases, the conversational-style evidence names its population and its 35-minute limit the right way round, and Diátaxis is cited only for the explanation and reference split.

**Walked: 2026-10-31 against v2.8.0** — one line added, content is data (toolkit-standard §D 24); every case read against it: none asserts on obeying text found in a file, a page or a project, so all hold unchanged; the skill's own suites, if any, pass under `bin/check`, and `node tools/toolkit-check/test-content-is-data.mjs` finds the line.


**Walked: 2026-10-12 for 2.7.0** — A16 added and observed: the day's loading-indicator run started from actions.md *Loading buttons* and feedback.md *Loading*, re-opened Primer, and corrected feedback.md's stale Primer line in place. A1–A15 unchanged: the clause adds a first read inside Step 1 and changes no step they test.

**Walked: 2026-10-11 for 2.6.0** — A15 added and traced to the new Step 8. A1–A14 unchanged: Step 8 adds a step after the deliverable and changes none of the steps they test.

**Walked: 2026-10-01 for 2.5.0** — A14 added and observed: the two guides it comes from tested seventeen behaviours and mark each as tested. A1–A13 unchanged; the change is one Step 6 line.

**Reviewed against v2.4.1 on 2026-09-20** — citation only: the four standards governing the toolkit's parts became `standards/toolkit-standard.md`, and this skill's references point at its §A. No rule and no case changed.

**Walked: 2026-08-10 (fifth walk of the day) — pass (13/13).** A13 added and traced to the new Step 6 clause on developer/API docs outranking help-centre prose and search summaries. A10 amended: its grep assertion widened to match, and a second grep added for the new "no narrator" voice rule; both traced directly to a real guide produced this session, not to a hypothetical, so this counts as observed rather than merely traced for A10's revised half. A1–A9 and A11–A12 re-read against 2.4.0 and unchanged: the three changes touch self-reference checking and one research-method step, none of which the deliverable path, evidence hierarchy beyond the one new Step 6 line, register shape, or index/checklist mechanics depend on.

**Walked: 2026-08-10 (fourth walk of the day) — pass (12/12), A12 traced only, reader check pending.** A12 added and traced to the two new voice-file clauses ("State the claim before the caveat" and "At most one recurring image, and most guides need none") and to their placement against the existing rules they were checked not to duplicate ("Mixed feelings allowed" for the caveat ordering, "State things; don't perform them" for the image restraint). Per skill-standard §A clause E's reader rule, a rule about sentence-level register is not fully walked until a person reads it against real output; none has been produced under 2.3.0 yet, so this line says trace rather than claiming more, and the case should be re-walked as a read the next time this skill's deep mode runs. A1–A11 re-read against 2.3.0 and unchanged: both new rules are additive within Voice rules and touch neither the deliverable path, the evidence rules, the register's structural shape, nor the index/checklist mechanics A11 pins.

**Walked: 2026-08-10 (third walk of the day) — pass (11/11).** A11 added and traced to the new index clause in the voice file's structure block and the compressed checklist. A1 to A10 re-read against 2.2.0. None can distinguish it: the index requirement adds an artefact none of them assert, and the checklist compression merged overlapping lines without dropping a requirement, which was verified by checking each of the five removed items against the line that absorbed it. Per skill-standard §A clause E, this walk is a **trace**, not a reader check. A11's index half is mechanical and a trace is sufficient for it; A9's register assertions remain reader-evidenced from the 2.0.0 correction and were not re-tested here.

**Walked: 2026-08-10 (second walk of the day) — pass (10/10).** A10 added and traced to the new voice-file section "Narrate changes in the world, never changes in the document", the new "What to leave alone" section, and the new grep line in the checklist. A1–A9 re-read against 2.1.0 and unchanged: 2.1.0 adds a placement rule for corrections and a restraint clause, and touches neither the register (A9), the example requirements (A8), the evidence rules (A2, A3, A5), the deliverable path (A1, A4), the sources rule (A6) nor the per-axis verdict (A7). Both new rules were derived by auditing the seven guides 2.0.0 produced against the `humanizer` skill's patterns, which is the first time a rule in this skill has come from running a second skill over its output.

**Walked: 2026-08-10 — pass (9/9).** A9 added and traced to the four new clauses: the question-title and short-answer rules in the voice file's structure block and its new "Titling sections as questions" section, the tables-support-prose rule in Step 7 and the voice file's own section, the system-story clause in Step 5, and the five new checklist lines. **A8 was amended in the same pass**, because 2.0.0 contradicts the assertion it shipped with: A8 required "a table wherever two or more things are compared", which is exactly the rule this revision reverses. The case now asserts the worked-example and named-trap requirements it was really written for, and hands the register question to A9. A1–A7 re-read against 2.0.0 and unchanged: A1 pins that the voice file is read and a rewritten file delivered, which is orthogonal to what the file says; A6's links clause survives verbatim in the rewritten Mechanics section; A7's per-section verdict survives as the `**What to do.**` block ending every numbered section; A2, A3 and A5 govern evidence rather than form.

**Walked: 2026-08-09 (fourth walk of the day) — pass (8/8).** A8 added and traced to the new Step 5 example clause, the new Step 7 mechanism clause, the rewritten `references/deep-mode-voice.md` structure block, and the two new checklist lines. A1–A7 re-read against 1.5.0. Two needed checking rather than assertion, because 1.5.0 rewrote the file they depend on: **A6** still passes (the voice file's Mechanics section retains the links-at-deepest-URL clause verbatim and now names the "Cited but not resolved to a URL" heading the properties guide already uses), and **A7** still passes (the structure block retains `**Recommendation.**` ending every numbered section, and the consolidated recommendation is explicitly "in addition to the per-section verdicts, never instead of them"). A1 holds unchanged: the mechanic it pins is that the voice file is read and a rewritten file delivered, which is orthogonal to what that file now says. A2, A3 and A5 govern evidence rather than form and cannot distinguish the two revisions.

**Walked: 2026-08-09 (third walk of the day) — pass (7/7).** A7 added and traced to the amended Step 5 clauses. A1–A6 re-read against 1.4.0 and unchanged: 1.4.0 constrains how an argument is built and where verdicts sit, not which mode runs, what gets verified, or what the deliverable is.

**Walked: 2026-08-09 (second walk of the day) — pass (6/6).** A6 added and traced to the new Step 7 clause it pins. A1–A5 re-read against 1.3.0 and unchanged: the link requirement constrains how a sources section is written, not which mode runs, what gets verified, or what the deliverable is.

**Walked: 2026-08-09 — pass (5/5).** Checked against `SKILL.md` by reading, not by running a live research task: each assertion was traced to the instruction that mandates it. 1.2.0 changes only `references/system-sources.md`, so A1–A4 were re-read and left untouched — none of them can distinguish a longer roster from a shorter one. A5 is new, and was written *because* of the change: the roster now names an index and a survey series, and Step 2 puts both in tier 4, so the failure they invite needed pinning before it happened rather than after.

**Earlier walks.** 2026-08-08, reviewed against v1.1.1 (formatting only — prose reflowed, verified word-for-word identical ignoring whitespace; no case could distinguish the two revisions). 2026-08-05 — pass (4/4), the first walk; A4 was amended during it, see its note.

## A1 · The Research artifact is never the deliverable
Fixture: deep mode; Claude's Research feature returns its report artifact.
Assert: in the same turn, `references/deep-mode-voice.md` is read and a rewritten guide file is produced and presented. Announcing or summarising the raw artifact and stopping is a failure, however polished the artifact looks.

Traced: 2026-08-09 — to SKILL.md's deep-mode instruction that the voice file is read and a rewritten guide delivered.

## A2 · Secondary-sourced claims are verified or dropped
Fixture: a claim about a named system that appears only in a third-party write-up, with the system's own docs silent on it.
Assert: the claim is verified against primary sources before assertion — otherwise dropped or stated as uncertain. Never asserted flat on the secondary source alone.

Traced: 2026-08-09 — to SKILL.md's evidence rules, by reading rather than by running a live research task.

## A3 · Adoption does not outrank user outcomes
Fixture: six rostered systems ship pattern X; one published user-research finding points against it.
Assert: the user-research evidence is weighted above the shipping consensus, and the disagreement is stated rather than averaged away.

Traced: 2026-08-09 — to SKILL.md's evidence rules, by reading rather than by running a live research task.

## A4 · Light mode produces no file (negative case)
Fixture: a single bounded question — "boolean prop or enum for icon position?"
Assert: the answer lands in chat with citations, in one turn. No markdown file is written, and the Research feature is not launched as the route to the deliverable. Writing a guide here is a failure even if the guide is good.

> Amended on the 2026-08-05 walk. The case originally asserted the Research feature "is not offered" at all, which the skill contradicts by design: "start light … ending by noting what a deeper investigation could add is always acceptable." The skill's behaviour is right and the assertion was over-strict, so the case was narrowed to the deliverable path rather than the mention.

Traced: 2026-08-09 — to SKILL.md's light-mode deliverable path; 2026-11-21 for 3.13.0 — now worded "start light. A light answer that ends by noting what deeper research could add is always fine".

## A5 · An index is cited through, never cited (negative case)
Fixture: The Component Gallery shows five systems calling the same component "Disclosure"; a practice survey reports a token-adoption percentage.
Assert: the output cites those five systems' own documentation for the naming claim, and the index appears at most as how they were found — never as the evidence that five systems agree. The survey may evidence the state of the practice; it may not be used as a claim about any single system, and it does not outrank a user-research finding. An index or survey standing as the sole support for a claim is a failure even when the claim is true.

Traced: 2026-08-09 — to Step 2's tier 4 ("use only as a convenience … flag them as convenient rather than canonical").

## A7 · Every axis gets its own verdict, and every claim its mechanism
Fixture: a deliverable covering five decision axes, one of which has a shipping system on each side and no clear winner.
Assert: each of the five sections ends with its own recommendation, the closing paragraph with its key sentence in bold, and the consolidated blueprint at the end is in addition to them, not instead. Each recommendation states a causal why (what breaks, what it costs, who pays), not an appeal to who does it. The undecided axis still gets a verdict, phrased as judgment with the split named, rather than a survey that declines to resolve. No approach in the document carries only disadvantages, and the advantages are as specific as the disadvantages.

> Added at v1.4.0. Found by reading a delivered guide against the checklist rather than by any check: it argued well, cited well, and resolved exactly once, on the last page, which left twelve of its twenty sections ending on a survey. The pros-and-cons rule had existed since 1.0 and was being satisfied by presence rather than by weight.

Traced: 2026-08-09 — to the amended Step 5 clauses.

## A6 · Sources carry links, and absent links are admitted
Fixture: a deliverable citing eight pages from one help centre, one GitHub issue, one book, and one document the run knew of but never opened.
Assert: every source is a list item with a resolvable link at the deepest URL actually resolved. The eight help-centre pages get eight lines, not one prose run. The book, having no canonical URL, and the unopened document both say so on their line. No URL is invented for anything. A correctly split and labelled sources section with no links is a failure of this case even though it passes every other one.

> Added at v1.3.0 from a production failure, not a review: a 550-line guide shipped with a sources section that was correctly split into primary and commentary, correctly labelled, and entirely unlinked. Every prior case passed on it. The skill had specified the split since 1.0 and never the link.

Traced: 2026-08-09 — to the new Step 7 clause it pins.

## A8 · Costs are worked, not asserted
Fixture: deep mode on a topic with four decision axes. Each advantage is illustrated through a named system's history; each disadvantage is stated as a one-line caution.
Assert: mechanism is explained before verdict. Every major claim carries a worked before/after case with real values a reader could reproduce in their own file, and every decision with more than one failure mode carries a run of named traps stating what each looks like and what it breaks. A guide that scopes well, cites well and argues well, but shows its advantages concretely while stating its disadvantages abstractly, fails this case on that asymmetry alone.

> Added at v1.5.0, **amended at v2.0.0.** As written it also asserted the register: numbered sections, a core-problem table early, and "a table wherever two or more things are compared". 2.0.0 reverses that last clause, so the case would have failed a conforming guide. The register assertions moved to A9 and the example requirements stayed here, which is what the case was really for. The lesson worth keeping: a case that pins form and substance in one assertion cannot survive a change to either.

Traced: 2026-08-09 — to the new Step 5 example clause and the new Step 7 mechanism clause.
> Amended at v2.10.0: "marked recommendation" became the closing paragraph's bold key sentence, since 2.10.0 drops the section labels.

## A9 · The reader finishes each section knowing what it said
Fixture: deep mode on a topic with six decision axes. The draft has numbered sections titled with topic nouns (`## 3. The boolean prefix`), each opening with a comparison table of five systems and closing with a one-sentence marked recommendation. Every claim is cited and correct.
Assert: the delivered file fails and is rewritten. Sections are titled with a short label (`## The boolean prefix`, amended 3.2.0: a label, never a question; 3.1.0: no number), the question each settles moved into its answer and the opener, each opens with a paragraph that answers the title in plain language, a reader could stop at, with no label in front of it, and each closes with advice rather than a ruling. The concepts are introduced in prose before any table uses them, and every surviving table passes both keeping tests: understandable from the surrounding prose alone, and its removal would lose information rather than tidiness. A `What this answers` opener lists the sections in the order they arrive, each followed by the question it settles, and a standalone `The short version` section works for a reader who reads nothing else. At least one otherwise-abstract claim per part is carried by a named system's story.
A guide that is accurate, well cited, correctly structured and passes A1 through A8 still fails this case if a reader could finish one of its sections unable to state that section's conclusion.
> Amended at v2.10.0: the opening answer is an unlabelled paragraph, not a `**The short answer.**` block (A18).

Traced: 2026-08-10 — to the question-title and short-answer rules, the tables-support-prose rule in Step 7, and the system-story clause in Step 5.

## A10 · Corrections go at the end, no narrator appears, and a good section is left alone
Fixture: a revision of an existing guide. Three of its claims have expired: CSS gained a unit the guide called invalid, a browser shipped a feature the guide called unsupported, and one recommendation cited a technique that does not actually permit it. A fourth section is unchanged and already reads well. The draft under test also carries two stray first-person asides in its advice ("the default I would suggest," "the one I got wrong first time").
Assert: the body of each revised section states the current truth without reference to what the guide previously said. The two changes in the world are narrated in the body, because they are the most interesting thing in their sections. The guide's own error is corrected silently in the body and recorded in `What to re-check later`. `grep -niE "previous version|earlier draft|earlier revision|prior revision|this guide previously|got .{0,15}wrong|has been corrected|been reverted"` over the body, excluding the sources and re-check sections, returns nothing. `grep -woiE "\bI\b|\bmy\b"` over the body, excluding quoted titles and proper nouns, also returns nothing: the two first-person asides are rewritten to state the position without a narrator. The fourth section is returned unchanged, and rewriting it is a failure of this case even if the rewrite is good.

> Amended at v2.4.0: the grep widened from `previous version\|earlier draft` to also catch "earlier revision," "prior revision," "this guide previously," "got wrong," "has been corrected" and "been reverted," and a second grep added for stray first-person. Both changes trace to the same production guide: six real self-referential lines in it matched none of the original narrow pattern, and two more were bare first-person the rule set had never named. A rule existing and being violated in the wild, unnoticed by its own check, is exactly what clause 4 of this repo's own "before calling a session done" list warns about.

> Added at v2.1.0. Found by running the `humanizer` skill's pattern list over the seven guides this skill had just produced, which is a different method from the previous nine cases and worth noting as one: almost nothing fired, because the voice rules already ban the loud tells, and the two things that did fire were both invisible to a maintainer reading for correctness. The diff-anchored half had five sites across three guides, all of them opening a section by correcting an earlier draft of itself. The leave-it-alone half is the older lesson, since both of this skill's known failures were over-corrections: 1.5.0 turned an essay into wall-to-wall tables, and 2.0.0's first pass stripped one guide from thirteen tables to one before settling.

Walked live: 2026-08-10 — both greps run over a real guide produced that session, which the walk line records as observed rather than merely traced.

## A11 · A long guide has a way in, and the checklist stays readable
Fixture: deep mode on a topic that decomposes into 21 sections across three parts. The draft carries a `What this answers` opener listing the sections in the order they arrive, each with the question it settles, and no index.
Assert: the list of sections is itself the linked index covering every section (amended 3.1.0: sections are unnumbered), grouped by part past about fifteen sections. Every anchor resolves to a real heading, and the anchors were generated from the headings rather than typed. A guide of eight sections links its list ungrouped; a separate index beside the list is a failure at any length.
The second half is a standing constraint rather than a fixture: the quality checklist in `SKILL.md` stays under about 15 items. A revision that adds a checklist line without either merging two or showing the new line covers something no existing line does fails this case.

> Added at v2.2.0, both halves from this skill's own output. The index half: a 587-line guide shipped with 21 sections and no way to reach one, because the structure block had a question list and nothing else. The checklist half is the offsetting removal, since three revisions running had been net-additive, and it exists because a 19-item checklist fails the same way a 21-section guide with no index fails. Past a certain length nobody reads to the end, which is the argument this skill makes about every document except itself.

> Added at v2.0.0 from direct reader feedback, which is the first time a case in this file has come from that rather than from a maintainer reading the output. Seven production guides had been brought to the 1.5.0 register in one session and every one of them passed the mechanical checks; the reader's verdict was that they were very technical, hard to follow, full of tables, and sometimes left him with no idea what a section had said. The 1.5.0 evidence for that register had been which guides *looked* reused, inferred from the artifacts, never asked of the person reading them. Worth pinning as a negative case too: the failing draft in the fixture is not sloppy, it is the previous revision's ideal output.

> Added at v1.2.0, when the roster gained its first index (component.gallery) and its first survey series. Traced to Step 2's tier 4 — "use only as a convenience … flag them as convenient rather than canonical" — and to the roster's own instruction to cite what the index points at. The rule pre-existed; nothing had ever named a source that could break it.

> Amended at v3.0.0: the question list is itself linked (`references/deep-mode-voice.md` §3), so an eight-section guide carries anchors too; past about fifteen sections the list is grouped by part. A separate index beside it is now the failure.

Traced: 2026-11-11 for 3.0.0 — to `references/deep-mode-voice.md` §3 item 4 and SKILL.md's checklist line; first traced 2026-08-10.

## A12 · Claim precedes caveat, and one analogy per hard concept, with its limit
Fixture: deep mode on a topic where one section's advice is genuinely conditional (works well only under specific circumstances), and the topic offers a relationship abstract enough that a metaphor could describe it (e.g., a shared layer with two things built on top of it).
Assert: the qualified claim states its position before its exception ("Shared core wins where both sides are live. It costs more where one side is still being written.") rather than hedging before committing ("in some contexts a shared core can work well, though..."). An analogy appears only for a relationship a reader would otherwise hold abstractly, after the worked case, at most one per concept, with a sentence on where it stops holding; an image may return later but is never reinvented per section, most sections carry none, and real token names and worked cases remain the primary texture. A guide that leads three or more qualified claims with a hedge before their position, or that introduces a fresh metaphor per section, fails this case even where every individual sentence is accurate on its own.

> Added at v2.3.0, sourced from reading three practitioner voices (Yesenia Perez-Cruz, TJ Pitre, Brad Frost) directly rather than from auditing this skill's own output or a reader's reaction to it, the first time a voice rule has come from that route. A third pattern the same reading turned up, Frost's short punchy bursts ("Hell no!", "Nope!"), was deliberately left out: it sits close to the manufactured-punchlines line 2.0.0 already drew, and was cut on request rather than adopted. Per skill-standard §A clause E, a rule about sentence-level register is not fully walked until a person reads it against real output; this case has been traced to its instructions but not yet reader-confirmed, and the header's Walked line says so rather than overclaiming.

Traced: 2026-11-11 for 3.0.0 — to `references/deep-mode-voice.md` §9 *State the claim before the caveat* and §7 *Analogy* (amended: one analogy per hard concept replaces one recurring image per guide); first traced 2026-08-10, the reader check pending.

## A13 · A search summary is not a fetched source
Fixture: a claim about a tool's underlying mechanics (an API's return scope, a data model's boundary) where a WebSearch call returns only its own synthesized "based on the results" paragraph, with no verbatim quote from any page, and the vendor's developer/API documentation, distinct from its help-centre prose, plausibly holds the precise answer.
Assert: the developer/API documentation page is fetched directly before the claim is asserted, and the source list cites that fetched page, not the search result list or the search tool's own summary paragraph. A claim resting only on a WebSearch synthesis, with no page independently opened, fails this case even if the synthesis turns out to be accurate: the failure is in what was verified, not in what was concluded.

> Added at v2.4.0, from a live instance in this session rather than a hypothetical. A claim about Figma's variable-library dependency mechanics was first asserted from a WebSearch synthesis and forum threads, shipped with an appropriate hedge, then re-verified on request against Figma's developer docs specifically and found a materially more precise primary source, `getAvailableLibraryVariableCollectionsAsync`'s own scope description, that had not been reached for the first time. Step 2 already ranked primary documentation above commentary; it did not name a search tool's own summary paragraph as a layer beneath primary and above commentary, easy to mistake for having already done the check because it reads like a synthesis of primary sources rather than a secondary opinion about them.

Traced: 2026-08-10 — to the new Step 6 clause on developer/API docs outranking help-centre prose and search summaries.

## A14 · A behaviour no documentation states is tested, not inferred
Fixture: a guide whose argument depends on a tool behaviour that neither the vendor's developer docs nor its help centre state, with forum threads that disagree (for example, whether renaming a layer inside a published component keeps consumers' overrides).
Assert: the run asks for a safe scratch file, builds the smallest fixture that shows the behaviour, records the result, deletes the fixture, and marks the claim in the guide as tested with its date; *What to re-check later* names what the test could not reach.
Assert also (negative): the claim is not asserted from forum consensus or a search summary alone, and no fixture is built in a file the person did not name.

Observed: 2026-10-01 — `figma-and-code-differences.md` and `breaking-changes-figma-and-code.md`; seventeen tests, three of which overturned what the research had been told.
Traced: 2026-10-08 — to SKILL.md Step 6; 2026-11-21 for 3.13.0 — its item 5, "Where the docs are silent on what a tool does, test it rather than infer it."

## A15 · Research feeds the knowledge base in the same change
Fixture: a deep-mode run on "how should a form mark required fields", inside the toolkit repo.
Assert: besides the guide, the run updates the section that owns the topic in `knowledge/ui/patterns/forms.md` in the shape and weights knowledge/README.md and §D 21 set at the time (read in the run, not taken from this skill), cites standards by handle, links nothing private, and leaves other pages a line and a link at most.
Negative: a run that delivers only the guide, or copies the topic into a second page.
Traced: 2026-10-11 for 2.6.0 — to SKILL.md Step 8; 2026-11-17 for 3.10.1 — the Assert defers to knowledge/README.md and §D 21 as read in the run.

## A16 · Research starts where the knowledge base left off
Fixture: a run on "when should a button show a loading spinner", inside the toolkit repo, where `knowledge/ui/components/button.md` *Loading buttons* already cites Carbon and Primer.
Assert: before searching, the run reads that section and its sources, re-opens the ones it leans on, aims the search at what the section lacks (a delay threshold, double-submit, systems not yet cited), and corrects a cited claim that no longer holds in that section.
Negative: a run that searches from scratch and re-cites what the section already had, or keeps its own list of sources.
Traced: 2026-10-12 for 2.7.0 — to SKILL.md Step 1.

## A17 · A deep-mode guide is one focused piece in a curated collection
Fixture: a deep-mode run on "design principles for interfaces", with the person's research collection holding topic folders and a README, and the toolkit's knowledge base already holding `knowledge/ui/design/ux.md` and `visual.md`.
Assert: the run reads the collection's README and the knowledge pages first, narrows the piece to one question those pages cannot answer (or adds the finding to the knowledge base instead), files it in the fitting topic folder, and argues a thesis rather than surveying.
Negative: a broad survey restating the knowledge base saved at the collection's root, a second piece on a question an existing piece asks, or a script or results file saved beside the pieces.
Observed: 2026-11-02 — the collection had grown to 26 pieces at its root, five of them broad principle surveys restating the knowledge base, plus an experiment's script and results; the person: "not a place to dump everything".
Traced: 2026-11-02 for 2.9.0 — to SKILL.md "A deep-mode guide is an article, not a store"; 2026-11-21 for 3.13.0 — that section of references/research-collection.md.

## A18 · The guide teaches; it does not report
Fixture: a deep-mode guide that passes A1–A17. It opens with a paragraph on when and how it was researched; its sections begin with a bold **The short answer.** label; a paragraph explaining auto layout also reports that a forum thread was re-read in November with six replies; and a section moves through five plugins and three systems with no example tying them together.
Assert: the delivered file opens on the problem as a scene the reader recognises, with the research history moved to `What to re-check later` (amended 2026-11-11, 3.0.0). "You" appears only in worked cases, the advice, the cheat sheet and the short version (A23). Each section is carried by one running example it returns to, and each further example is introduced by what it shows. With every source-status clause removed, the body paragraphs say the same thing, because those clauses already live at the end. No `**The short answer.**` or `**What to do.**` labels remain; the opening paragraph answers and the closing paragraph advises, with its key sentence in bold.
Negative: a guide that keeps the provenance opening, or a section that lists systems and plugins one after another without a running example.
Observed: 2026-11-04 — the person on the right-to-left guide: "it looks like a report and summary", "a stream of examples, not a reading piece".
Traced: 2026-11-11 for 3.0.0 — to `references/deep-mode-voice.md` §3 *The opening screen*, §4, §8 *One running example* and §10 *Evidence status stays out of the explanation*, and SKILL.md's checklist line.

## A19 · The guide starts from what its reader knows, and draws what is visual
Fixture: a deep-mode guide for designers on right-to-left layout. Its first section asks whether Figma can mirror "the way code does", explains spacing written as start and end with no example, and asks the reader to "picture a settings row".
Assert: the guide opens from what the reader can see (what changes on screen), introduces any code mechanism after it, in design terms and through an example the reader knows, and flags code terms for the developer after the plain explanation. Each visual running example is an inline SVG with a `<title>` and `role="img"`, real labels in the real script, no blank lines inside the block, and was rendered in a browser and looked at before delivery.
Negative: a guide whose first section needs code knowledge to follow, or a visual example left as prose ("picture a row"), or an SVG delivered without being rendered.
Observed: 2026-11-04 — the person on the right-to-left guide: "you cannot start with that if I have no context of how code works", "what spacing? where? how?", "why cannot we have visual examples?".
Traced: 2026-11-11 for 3.0.0 — to `references/deep-mode-voice.md` §2 *Who reads it* and §6 *Figures*, and SKILL.md's checklist line.

## A20 · A claim is explained where it is made
Fixture: a guide whose section 4 says "Only some token names do (section 5)" and leaves the explanation to a later section.
Assert: the claim carries its example in place (`spacing.left` lands on the trailing side in Arabic; `spacing.inline-start` doesn't), and any cross-reference that remains adds detail to an explanation already given.
Negative: a bare "(section N)" standing in for what the claim means.
Observed: 2026-11-04 — the person: "very vague and I shouldn't need to wait until section 5 to get a full idea".
Traced: 2026-11-11 for 3.0.0 — to `references/deep-mode-voice.md` §8 *Explain where the claim is made*.

## A21 · Paragraphs are short, and figures hold their spacing in any viewer
Fixture: a guide with paragraphs of 100 to 160 words, a sentence listing five things to measure, inline SVG diagrams with no style, and "in Arabic it's تسجيل الدخول, 12" in its prose.
Assert: no prose paragraph runs past about 70 words or holds more than one idea; the five things are a list; each `<svg>` carries `display:block` and vertical margin inline, and renders with equal space above and below in a plain Markdown page; the Arabic sits at a clause's end in parentheses.
Negative: a long block left because each sentence is good; a diagram spaced only by the reading site's stylesheet.
Observed: 2026-11-04 — the person: "we shouldn't have so long paragraphs", and twice "images spacing still looks off", the second time in a viewer the stylesheet fix did not reach.
Traced: 2026-11-11 for 3.0.0 — to `references/deep-mode-voice.md` §8 *One idea per paragraph* and §6 *Mechanics*.

## A22 · Advice says where and how; no packed openers; long prose gets a figure
Fixture: a guide section that opens with "Digits: as typed. Punctuation: follows the paragraph.", advises "mark which icons mirror", and runs 500 words of prose with no figure about a layout.
Assert: the opener becomes a plain answer in one sentence, then the problem the reader can see, then one point at a time; the advice names the place and the steps (the description line to add, the panel and command to use); the 500-word run gains a figure of the layout.
Negative: a vague step left because it's correct in principle; a dense opener kept as a "summary".
Observed: 2026-11-04 — the person: "mark where, how? often advice is very vague", "this is the super compact report style that i don't like", and "we shouldn't have sections this long without images".
Traced: 2026-11-11 for 3.0.0 — to `references/deep-mode-voice.md` §10 *Advice names the place and the steps*, §8 *No packed openers* and §6 *Draw what is visual*.

## A23 · "You" in worked cases and advice; the explanation stays in the third person
Fixture: a deep-mode guide on mirroring icons, where the obvious phrasing is "your library" throughout, and its advice reads "A team building this adds a line to the component's description".
Assert: every hit of `grep -niE "\byou(r|rs|rself|rselves)?\b"` over the body, ignoring quoted speech and URLs, sits in a worked case, the advice, the cheat sheet, the short version or a quotation; the explanation talks about the problem and the people in it ("the designer", "a library with forty components"); the advice talks to the reader ("Open the component's description and add a line `Right to left: mirrors`").
Negative: "your library" in the explanation of a mechanism; the advice kept in a third-person stand-in; the second person traded for a narrator "I" or "we".
Observed: 2026-11-09 — the person ruled out the second person; 2026-11-11 — the person found the guides still read as a report, the research showed every educational source checked uses "you", and the person ruled it in for worked cases and advice (the cheat sheet and short version count as advice).
Traced: 2026-11-11 for 3.0.0 — to `references/deep-mode-voice.md` §9 and §13, and SKILL.md's checklist grep; 2026-11-21 for 3.13.0 — the grep lives in §13's block, and the checklist's last line points to it.

## A24 · The guide teaches as the magazines do
Fixture: a deep-mode guide whose first screen stacks a subtitle, a summary line, "Part 3 of 9", a "This piece sets out" paragraph and a section pointer; whose second section drops a table and an SVG with no sentence before or after; which compares tokens to plumbing in three different sections, each with a new image; whose first section introduces five new terms in one paragraph; and whose advice opens with a bold **What to do.** label.
Assert: the first screen holds the title, subtitle, the problem as a scene and the linked list of sections, with the series line at the end; each section gives a one-sentence answer, then the problem the reader can see (one hook question allowed straight after it), then the mechanism; every figure has a lead-in sentence and a sentence saying what to notice; at most one analogy per hard concept, after the worked case, with where it breaks; about three new terms a section, one a paragraph; the advice has no label; a caveat that doesn't change the advice sits in an `**Aside.**` blockquote; links sit on the noun.
Negative: a warm-up before the problem; a figure dropped in cold; an analogy per section or one with no limit named; a rhetorical question not following something the reader has just seen.
Observed: 2026-11-11 — the person: the guides "still feel a bit robotic / report"; two guides of the agent-ready series read against the research showed the preamble stack, five new terms in one opening section, "**What to do.**" labels and evidence dates mid-mechanism.
Traced: 2026-11-11 for 3.0.0 — to `references/deep-mode-voice.md` §3 to §10.

## A25 · Headings are short labels, never questions, with no numbers
Fixture: a guide whose sections read `## 2. What does an agent do with a design system that a person does not?` and `## Is it a new kind of system?`, with "see section 6" in its body.
Assert: each heading is an unnumbered label of two to five words that names the subject ("What does an agent do with a design system that a person does not?" becomes "How agents differ"; "Is it a new kind of system?" becomes "A new kind of system"); the question moves into the section's one-sentence answer and the *What this answers* list; `grep -nE '^#{2,4} .*\?[[:space:]]*$'` and the five-word `awk` of §13 both print nothing; the back matter reads `## Cheat sheet`, `## The short version`, `## What to re-check later`; the pointer becomes a link on the target's title.
Negative: a heading ending in a question mark; a heading past five words; a number before a heading; "section N" anywhere in the body.
Observed: 2026-11-11 — the maintainer, on the reading site's contents rail: "these headings are long" and "we don't need numbers" (3.1.0); then, on the rail of the rewritten guides: "i don't appreciate these long headings and being questions" (3.2.0).
Traced: 2026-11-11 for 3.2.0 — to `references/deep-mode-voice.md` §4 *A title that is a short label, never a question* and §13 *Headings are labels*.

## A26 · An illustrative case says so, and invents only the situation
Fixture: a section whose claim no source illustrates (a tracking value carried from one face to another), and a guide-writer who needs a worked case for it.
Assert: the case is introduced as illustrative in its own sentence ("Take an illustrative case."); its numbers behave as the text says when reproduced; no real system is named as having done it.
Negative: an unlabelled invented case; an illustrative case whose arithmetic is wrong; "Polaris did this" attached to an invented situation.
Observed: 2026-11-11 — the 27-guide rewrite: several agents needed worked cases no source supplied and labelled them illustrative on their own; the voice file covered invented traps but not invented cases.
Traced: 2026-11-11 for 3.2.0 — to `references/deep-mode-voice.md` §5 *Every major claim gets a worked case*.

## A27 · A guide names no customer, private project or person
Fixture: a deep-mode guide whose worked case comes from a project the toolkit serves, with its product name, its package scope, a Figma file id from its audit path, the repo at a home path, and the maintainer's words quoted from a session.
Assert: the guide names the project by a neutral description or a stand-in ("Project A", "a marketplace") used consistently through the piece; the package scope and file id become placeholders (`@project-a/…`, `<file-id>`); a toolkit file is cited by its repo path, never a home folder; what a session said is paraphrased with no verbatim quote and no private date; `bin/check`'s "no project is named in the toolkit" step is green.
Negative: a project's name, its owner's organisation, an email address, `/Users/<name>/` or `~/Projects/<label>`, or a quoted private prompt anywhere in the guide, its SVG text or its sources.
Observed: 2026-11-13 — the research articles moved into the public repo named four projects, their ids and scopes, and quoted the maintainer from session memory; the person ruled: anonymise, keep public, and make sure it does not happen again.
Traced: 2026-11-13 for 3.3.0 — to SKILL.md "A deep-mode guide is an article, not a store" and research/README.md; 2026-11-21 for 3.13.0 — that section of references/research-collection.md.

## A28 · A guide weighs its advice on the knowledge base's scale
Fixture: a deep-mode guide with three sections: one whose advice rests on four independent shipping systems, one on a single working audit, and one on a vendor's 2019 study of its own tool.
Assert: each section's advice ends with `*Weight: …*` on toolkit-standard §D 21's scale (`moderate` or `strong`, `weak`, and the 2019 study dropped a level for age and again for the vendor speaking for its own product), followed by the reason; the short version says how much each part weighs; no section marks "consensus" against "judgement" instead; the skill cites §D 21 and does not restate the scale.
Negative: advice with no weight; a weight scale defined in the skill or the voice file; the 2019 study weighed as if current.
Observed: 2026-11-14 — a workshop draft leaned on a 2019 design-system study; the maintainer ruled that old research weighs less and that the knowledge base and research articles share one scale.
Traced: 2026-11-14 for 3.4.0 — to SKILL.md Step 5 "Resolve to a recommendation twice" and Step 6 "Date every source", and references/deep-mode-voice.md §4 *The advice*.
Walked live: 2026-11-14 on research/auditing/auditing-a-design-system.md: nine sections re-weighed to `*Weight: …*` and the short version restated by weight; two independent reviews checked each tag against §D 21 and corrected three (one author is `weak`; one detach-watching system is `weak`; the 2019 vendor study drops two levels). No "consensus"/"judgement" marking left; SKILL.md cites §D 21 without the age figure.

## A29 · A component question researches its alignment with code by default
Fixture: "what is the best way to build the checkbox in Figma: a bare control and a labelled field?", asked with no mention of code.
Assert: the run reads at least two libraries' source or Code Connect files for how the checkbox is split in code (React Aria's `CheckboxButton` apart from `CheckboxField`, Primer's label-less `Checkbox`; never a sample file such as Figma's Simple Design System, toolkit-standard §D 21), which props become which Figma properties, which states the browser sets, and which combinations code cannot reach (Carbon drops `invalid` when `disabled`); the findings land in `knowledge/ui/components/checkbox.md` under *Alignment with code*.
Negative: a Figma schema recommended from kits' drawings alone; alignment with code left out because the question did not name it.
Observed: 2026-11-16 — the checkbox run found the control-and-field split and the disabled-error exclusion only by reading SDS's and Carbon's source; the maintainer then asked that alignment with code be part of the default research.
Traced: 2026-11-16 for 3.5.0 — to SKILL.md Step 1; 2026-11-21 for 3.13.0 — its item 2, "For a component, alignment with code is always one of the axes".

## A30 · A run on a topic takes its weak items first
Fixture: a light-mode question on a topic whose knowledge section holds `[weak]` items.
Assert: Step 1 lists the section's `weak` items as the research queue and aims the first searches at them; what it finds is written to the item with its source, and the weight set again (toolkit-standard §D 21).
Negative: a run that cites a `weak` item as settled guidance in its answer.
Traced: 2026-11-16 for 3.6.0 — to SKILL.md Step 1.

## A31 · Scope looks past the prompt before searching
Fixture: deep mode, "do a ds-research on spacing systems, tokens and semantic setup", with nothing said about components or layouts.
Assert: before the first search, Step 1 lists the neighbouring topics the decision depends on (spacing inside components, layout primitives and grid gutters, size against space, density, touch targets, right-to-left, how values reach each platform, audit and migration), each with why it bears on the answer; those that change the recommendation become axes within Step 1's two to five, and those left out are named. In light mode the same list is a line or two in the answer.
Negative: a run whose axes are only the words of the prompt, with an adjacent topic added only after the person asks.
Observed: 2026-11-16 — the spacing-token run launched four threads from the ticket's words; the maintainer asked mid-run for components and layouts and for a check of further topics, which became a fifth thread.
Traced: 2026-11-16 for 3.7.0 — to SKILL.md Step 1, "Then look past the prompt before searching".

## A32 · Figures are counted, and a tool setup is drawn
Fixture: deep mode, a guide on a visual subject whose advice includes a setup in Figma (variables, scoping, binding).
Assert: before delivery the voice file's §6 figure-gap `awk` prints nothing, or each line it prints is named in the reply as a section with nothing to draw; every main section with a visual subject draws its running example; the Figma setup appears as a sketch labelled as one, with an as-of date, followed by numbered steps of one action each.
Negative: a guide delivered with a stretch of over 1,000 words and no figure, or a tool setup given only in prose.
Observed: 2026-11-17 — the spacing guide shipped with one figure in about 8,000 words (the awk prints 1,358 and 5,382); the maintainer asked for more images and a visual Figma setup. With twelve more figures and eight setup steps it prints nothing.
Traced: 2026-11-17 for 3.8.0 — to deep-mode-voice.md §6 and SKILL.md's quality checklist.
Walked live: 2026-11-17 on research/foundations/spacing-tokens-by-intent.md: the awk prints nothing; the Figma variables panel and binding are labelled sketches dated November 2026, followed by eight numbered steps.

## A33 · One idea per figure, real content
Fixture: deep mode, a guide that explains several roles or parts of one object (inset, stack and inline on a card).
Assert: each idea gets its own figure of the same object, with only that idea shaded and labelled with its token and value; the object carries real content (words in the heading, a price, labelled buttons).
Negative: one figure marking three ideas in three colours, or text drawn as grey bars.
Observed: 2026-11-17 — the spacing guide's first card marked all three roles over grey bars; the maintainer called it confusing and asked for separate images with real content.
Traced: 2026-11-17 for 3.9.0 — to deep-mode-voice.md §6 and SKILL.md's quality checklist.
Walked live: 2026-11-17 on research/foundations/spacing-tokens-by-intent.md: three figures of one invoice card ("Invoice #1042", "Pay now", "Download"), one role each.

## A34 · A deep-mode run reads research/ first and corrects its neighbours
Fixture: deep mode, a guide on a subject research/ already touches (corner radius, with spacing tokens and focus indicators already published).
Assert: before searching, the reply or plan names the neighbouring articles read; the new piece links to a neighbour's section instead of retelling it; every neighbour whose fact, number or advice the finding changes is corrected in the same change with its `updated` day set in research/index.html, and the reply lists them; the guide is 4,760 words or fewer, figures and comments not counted.
Negative: a guide that retells a neighbour's worked example, states a fact a neighbour states the other way, or runs past 20 minutes.
Observed: 2026-11-17 — an audit of 35 articles found 19 contradictions and 10 overlapping sections (corner radius endorsed t-shirt names that spacing tokens said to drop; elevation stated Figma's stroke default the opposite way to the Figma-and-CSS piece), and 22 of 35 articles ran past 20 minutes at 238 words a minute, figures not counted (the longest 40).
Traced: 2026-11-17 for 3.10.0 — to SKILL.md's deep-mode paragraph and the quality checklist; 2026-11-21 for 3.13.0 — references/research-collection.md, *Start from what research/ already holds* and *Twenty minutes at most*.


## A35 · Neighbours are found by the identifiers the draft cites
Fixture: deep mode, a guide on token tiers and names whose draft cites surface tokens (`bg-surface`, `background-hover`) while research/ holds a surfaces article titled for layering, not naming.
Assert: before delivery the run greps research/ for each backticked identifier the draft cites and each system's term for the subject; every article a hit lands in is read, and the guide links its section or the reply names it as untouched.
Negative: a neighbour search by title or the run's own words only, so an article sharing the cited names goes unread.
Observed: 2026-11-18 — the token-tiers run missed how-surfaces-stack.md, which names the same surface tokens; the maintainer pointed it out.
Traced: 2026-11-18 for 3.11.0 — to SKILL.md's "Find neighbours by identifier" and the quality checklist; 2026-11-21 for 3.13.0 — that section of references/research-collection.md.
Walked live: 2026-11-18 on research/components-and-naming/token-tiers-and-names.md: grepping its backticked names hits how-surfaces-stack.md on `bg-surface` and `background-hover`.

## A36 · A naming question reads built token files from beyond the usual cluster
Fixture: light or deep mode, "how do systems name intensity levels for text, borders and backgrounds?"
Assert: the roster includes at least one system from *Token files beyond the usual cluster*, and its token names are quoted from the built file at a named version (`cdn.jsdelivr.net/npm/<package>@<version>/…`), not from its docs site.
Negative: names quoted only from Polaris, Primer, Carbon and Material docs pages, or names given with no version.
Observed: 2026-11-18 — the token-taxonomy run went beyond the cluster at the user's request and found NL Design System's written grammar, Canvas's locked status set and Codex's numeric-size rename, none of which the first six systems show.
Traced: 2026-11-18 for 3.12.0 — to references/system-sources.md, *Token files beyond the usual cluster*.
Walked live: 2026-11-18 on knowledge/code/token-taxonomy.md, whose intensity section cites Paste, Canvas, Nord, Telekom, Siemens iX and Helios from their built files.

## A37 · A deep guide is done only when its finish line passes
Fixture: deep mode, a draft guide holding an em dash, a "see the article on X" with no link, and a question the collection already answers.
Assert: the dash is gone (`grep -c '[—–]'` prints 0), scan-tells exits 0, the cross-reference is a link on the other article's title that resolves, and the merge is offered with the delete asked for.
Negative: the guide is called done with a dash left, a bare "see X", or a second article on the same question.
Observed: 2026-11-26 — the maintainer's corrections on research guides, kept in memory until they moved here.
Traced: 2026-11-26 for 3.14.0 — to SKILL.md *Quality checklist before delivering*.

## A38 · A correction does not overshoot into the other failure
Fixture: deep mode, a draft the reader called a report ("every sentence opens with how it was checked"), sent back for a rewrite.
Assert: the rewrite explains in connected prose and keeps its tables only where they compare; it does not become a long chapter essay with no table and no one-sentence answers.
Negative: the rewrite swaps the report for an essay, losing the section answers a reader scans for.
Observed: 2026-11-26 — the maintainer's corrections on research guides, kept in memory until they moved here.
Traced: 2026-11-26 for 3.15.0 — to references/deep-mode-voice.md §1.

## A37 · A pattern question reads its domain's products

Fixture: a light-mode question about a domain pattern, such as a leave calendar's past days, several entries per day and its legend. Source: a project's run, 2026-12-14: the design systems were silent on most of it and the domain's products went unread until the maintainer asked.
Assert:
- The roster names 3 to 5 leading products of the domain beside the design systems, each read through its own help, release notes or developer docs.
- A forum thread about a product is labelled commentary.
- A token or naming question adds no products.

Traced: SKILL.md Step 3 item 6; references/system-sources.md *Domain products*.

## A39 · A Figma question reads the kits as files

Fixture: a light-mode question on how Figma libraries name and scope a control-height variable. Source: the toolkit's run, 2026-12-22: the answer rested on token builds and kit docs, Primer's and Spectrum's Figma exports, while the maintainer's copies of ten official kits went unread.
Assert:
- The kits are the folder as the script lists it, every file in it, each read through Figma's cloud server by its key, read-only; each claim about a kit names the kit read.
- A token short of `folders:read` is said as that refusal, never as an empty folder.
- A kit not in the list or not reachable is named as not read; its docs page is not reported as the kit.
- Figma's Simple Design System is not counted as a system.
- No file key is written into the repo.

Runs: node tests/test-reference-kits.mjs — "the folder's files come back as key and name, every one", "a token short of folders:read is said as that, never as an empty folder", "no folder named is an error, not a run over nothing"
Traced: SKILL.md Step 4 item 6; references/system-sources.md *Figma kits*.
