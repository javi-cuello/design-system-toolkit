# Changelog — figma-prototype

- 1.8.5 (2026-12-30): scripts/figma-feedback.mjs imports the one door into Figma from tools/shared/draw-target.mjs, where it moved; nothing it does changed.
- 1.8.4 (2026-12-26): the project context block stands in SKILL.md, which said it only in a reference (skill-standard §A clause B).
- 1.8.3 (2026-12-24): `figma-feedback.mjs` posts a comment under a named kind of ask, and says it posted only once Figma answered.
- 1.8.2 (2026-12-24): scripts/figma-feedback.mjs `kinds` prints its whole answer, one JSON line, before it ends: an exit straight after the print cut it at 64 KB on a pipe.
- 1.8.1 (2026-12-24): scripts/figma-feedback.mjs takes a figma-claude key that holds a line break or a space as none and says so: sent, the error would have shown it whole.
- 1.8.0 (2026-12-24): step 0 reads the guidelines each enabled library carries in Figma, below decisions and above the knowledge base; not read is said, never taken for none (report b74459b7). Case P8.
- 1.7.0 (2026-12-23): scripts/figma-feedback.mjs asks the toolkit's one refusal (draw-target.mjs sendRefusal) before it posts: a comment or a reply into a file a project registers needs `--asked`, who asked for it (toolkit-standard §D 0, principle I).
- 1.6.1 (2026-12-22): step 7: an invented item is a gap in the system to rule on, or a fact for the person to supply.
- 1.6.0 (2026-12-22): a fact in the copy that the brief and the documents do not give is an invented item, named in the receipt (skill-standard §A clause M). Case P7.
- 1.5.3 (2026-12-09): step 2 copies from the library's examples (an `Examples` page or `_example` components) first, the closest screen on the template only where there are none, and then says so and replaces deprecated instances (report a031daa7, case P6).
- 1.5.2 (2026-12-04): where rulings are read and written says `decisions.md`, or the context document's §6 where there is none, so an unsplit project gets no bare decisions.md (review of report 76a11917).
- 1.5.1 (2026-12-04): decisions are read from and written to decisions.md beside the context document, not its §6; open items go to its open items, not §7 (report 76a11917).
- 1.5.0 (2026-12-02): a comment posted without the agent's own account starts `From the agent:`, so any agent can post it; `From Claude:` is still read as the agent's (skill-standard §A clause L).
- 1.4.0 (2026-11-30): scripts/figma-feedback.mjs sends its Figma REST calls through the shared 429 rule (tools/shared/figma-rest.cjs), once, at most 60 s, the wait said; a 429 on the soft me read is thrown, not read as a missing scope.
- 1.3.0 (2026-11-26): references/compose.md names the Figma Console 2.0 enable call before its first non-core bridge tool, toolsets `docs` and `inspect`, for `figma_get_comments` and `figma_get_library_components` (skill-standard §A clause J).
- 1.2.0 (2026-11-21): SKILL.md meets skill-standard §A clause I (grade 12.3 to 7, 31 long sentences to 0); each step's detail moves to references/compose.md and references/feedback.md, rules unchanged; the dated stories (font loading, the returned header button) leave the text, their rules stay.
- 1.1.0 (2026-11-11): drafting the product file, recording and retiring decisions and guidance pages move to figma-context-capture, run by name; the templates go with them.
- 1.0.0 (2026-11-11): split from frontend-build 2.21.0: composing a screen or flow in Figma from the library, and routing the feedback on it; the reference screens and the composed-frame check run figma-components-audit by name.
