# Changelog — figma-prototype

- 1.3.1 (2026-11-30): scripts/figma-feedback.mjs sends its Figma REST calls through the toolkit's shared 429 rule (tools/shared/figma-rest.cjs): a rate-limited read or post is sent again after its Retry-After, and a longer or unreadable one is said; its `send` is exported and tested.
- 1.3.0 (2026-11-26): references/compose.md names the Figma Console 2.0 enable call before its first non-core bridge tool, toolsets `docs` and `inspect`, for `figma_get_comments` and `figma_get_library_components` (skill-standard §A clause J).
- 1.2.0 (2026-11-21): SKILL.md meets skill-standard §A clause I (grade 12.3 to 7, 31 long sentences to 0); each step's detail moves to references/compose.md and references/feedback.md, rules unchanged; the dated stories (font loading, the returned header button) leave the text, their rules stay.
- 1.1.0 (2026-11-11): drafting the product file, recording and retiring decisions and guidance pages move to figma-context-capture, run by name; the templates go with them.
- 1.0.0 (2026-11-11): split from frontend-build 2.21.0: composing a screen or flow in Figma from the library, and routing the feedback on it; the reference screens and the composed-frame check run figma-components-audit by name.
