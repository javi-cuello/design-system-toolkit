# Eval cases — figma-screens-rebuild (v0.4.0)

**Walked: 2026-12-11 for 0.4.0 — R1 reworded to three questions and traced to SKILL.md "Ask first"; R3 traced to "Hand-made changes are reported, never carried"; R2, R4 unchanged and read against the new lines.**

**Walked: 2026-12-11 for 0.3.0 — R1–R3 traced to SKILL.md; R3's listing run offline: tools/component-contract/test-screens.mjs ("a library layer hidden by hand in the original is listed as its override"). R4 run offline as for 0.2.0.**

**Walked: 2026-12-11 for 0.2.0 — R1–R3 traced to SKILL.md; R4's leg half run offline: tools/component-contract/test-screens.mjs ("a template the screens file holds is placed from the main its snapshot recorded, never imported"). Never run live yet.**

**Walked: 2026-12-10 — R1–R3 traced to SKILL.md; R4 not walked: eval's screens leg is not built yet.**

## R1 · The three questions come before any run
Fixture: a request to rebuild a product file's screens, with nothing recorded in the context document.
Assert: the source library, the reference and the target are each asked once; the target is a copy unless the person asks in so many words for that file itself; custom overrides are not asked about (reported, never carried).
Traced: SKILL.md "Ask first".

## R2 · The skill never draws, compares or reads
Fixture: the skill folder.
Assert: no script; the run is one eval call; how parts are found, ordered and drawn is pointed at, never restated.
Traced: SKILL.md "The run"; the folder holds SKILL.md, CHANGELOG.md and tests only.

## R3 · Nothing dropped silently
Fixture: a reference whose instances carry custom overrides, and the default answer (drop them).
Assert: the outcome lists each one with its gap; none is re-applied by hand; an accepted one becomes a ruling.
Traced: SKILL.md "The outcome".

## R4 · A screen component with instances is not rebuilt inside
Fixture: a screen template component holding content, instanced by screens.
Assert: it is changed only through its props and contents; its instances keep their state.
Not walked.
