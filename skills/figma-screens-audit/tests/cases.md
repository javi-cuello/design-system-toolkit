# Eval cases — figma-screens-audit (v0.1.0)

**Walked: 2026-12-02 for 0.1.0** — S1–S3 executed: `node tests/test-screens.mjs` 15 of 15; S3's report path through `plugins/audit-lite/tests/test-audit-lite.mjs`. Not yet run live on a product file (the Figma bridge was disconnected).

## S1 — the defects on one screen

**Given** a screen holding a detached card, an instance whose component is gone, a hand-drawn rectangle, a styled and an unstyled text, and ten unbound gaps; the screen itself detached from a template; a frame named like a component.

**Then**
- One candidate per kind: `screen-orphan`, `screen-detached`, `screen-raw`, `screen-text`, `screen-unbound`.
- The screen's own detach and the frame only named like a component raise nothing.
- The styled text raises nothing.
- The unbound row lists eight layers and says "and 2 more".

Runs: node tests/test-screens.mjs — "one candidate per kind of defect on the screen…", "a detach Figma marks inside the screen counts…", "a styled text is the designer's own…", "a long list keeps eight and counts the rest".

## S2 — usage against the description

**Given** a screen with Button placed three times (two Primary, one Ghost), its description "Usage: The main action of a view / Don't: Two primaries in one view", and a Badge whose description has no guideline headings.

**Then**
- One `screen-usage` candidate for Button, carrying the count, the variants, both lines and "Also on the screen: Badge ×1".
- No usage candidate for Badge.
- Judged per *Judging screen rows*, the row is kept: two Primaries break the Don't line.

Runs: node tests/test-screens.mjs — "a usage row carries the count, the variants, the guidelines and the neighbours", "a component whose description has no guidelines gets no usage row". The judgement itself is read, not run.

## S3 — which pages hold screens

**Given** a file with a library page (it holds components and a doc frame) and a product page with a frame and a section holding another frame.

**Then**
- Only the product page is read; the doc frame is never a screen.
- The stage's fact (`hasScreens`) is true; for the library page alone it is false, and Audit lite does not offer the check.
- Both screens are walked, and `skipInvisibleInstanceChildren` is put back as it was.

Runs: node tests/test-screens.mjs — "only pages without components hold screens", "the screens fact…", "a library alone has no screens", "run: every screen walked…"; node plugins/audit-lite/tests/test-audit-lite.mjs — "a product file offers the file and screens checks…".
