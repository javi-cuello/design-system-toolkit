# Eval cases — figma-prose-spacing (v1.1.0)

**Walked: 2026-12-11 for 1.1.0 — pass (16/16).** The axis read only as a variant: traced, the caller's `def`. `node tests/test-prose-spacing.mjs`; P5 traced to SKILL.md. Not yet run live through the bridge on a project's file.

## P1 · Sets by role, grouped map
Fixture: a stack of display, body, heading, body, quote, body under the role map (headings → Heading, text → Text, blocks → Quote or figure).
Assert: each takes the option named for the set straight above it, the first None, with no problems.
Runs: node tests/test-prose-spacing.mjs — "C1 role sets"

## P2 · A missing option is the order being wrong
Fixture: a lead set offering only None and Heading, straight under body.
Assert: reported as "the order is wrong", and the instance left as it is.
Runs: node tests/test-prose-spacing.mjs — "C2 lead under body"

## P3 · Sets by element, level by level
Fixture: h2, p, h3, h3, ul, h2, h4 under the element map, h4 offering no h2.
Assert: an empty section (h3 under h3) takes h3; h4 under h2 is refused as the order being wrong.
Runs: node tests/test-prose-spacing.mjs — "C3 element sets", "C3 skipped level"

## P4 · Hidden and non-prose children
Fixture: a hidden divider and a visible image among prose instances.
Assert: the hidden one is skipped; the image is reported, and the prose instance under it is left as it is.
Runs: node tests/test-prose-spacing.mjs — "C4 changes", "C4 problems"

## P5 · No setting, no run
Fixture: a project whose settings have no `prose`.
Assert: the skill says so and stops; it never infers sets from the file.
Traced: SKILL.md Steps 2, and the script's `error` when PROSE lacks axis, first or after.

## P6 · Headings never skip a level
Fixture: h2, h3, h4, then h2; then h2 straight to an h4 whose set offers the spacing; then sets named Title and Subhead with `levels` 1 and 3.
Assert: going down one level and back up any number is fine; h2 to h4 is reported as skipping a level, even where the spacing exists; a level from `levels` is held the same way.
Runs: node tests/test-prose-spacing.mjs — "C6 in order, then back up two", "C6 a skip is said even where the spacing exists", "C6 levels from the setting", "C6 a skip is held across a non-prose and a hidden child", "C6 levels outrank an h-name"

## P7 · The project's own names, and a set without the axis
Fixture: an axis named other than After; then a quote set with no space-above axis between a heading and a paragraph.
Assert: the axis is taken from the settings; the set without it is left as it is, said once per set by the script, and the block below is planned from it with no "not prose".
Runs: node tests/test-prose-spacing.mjs — "C5 own axis", "C7 no axis: nothing set for it, the block below planned from it", "C7 …and no false 'not prose'"
