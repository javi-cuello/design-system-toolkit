# Eval cases — figma-screens-audit (v0.4.2)

**Walked: 2026-12-12 for 0.4.2** — S7 extended and run: a binding, notes and grids, a variant named with _, and hidden layers; `node tests/test-screens.mjs` passes 53 of 53. Before, for 0.4.1: S7's last line extended and run: the draw refuses words no text prop drives, `node tools/component-contract/test-screens.mjs` passes 63 of 63. Before, for 0.4.0: S7 added and run: `node tests/test-screens.mjs` passes 49 of 49; S1 to S6 read against the new row (the other rules unchanged). Before, for 0.3.0: S6 added and run: `node tests/test-screens.mjs` passes 43 of 43; S1 to S5 read against the new rows (the stage's other rules unchanged). Before, for 0.2.2: a comment only; `node tests/test-screens.mjs` passed.

## S1 · The defects on one screen

Fixture: a screen holding a detached card, an instance whose component is gone, a hand-drawn rectangle, a group, a styled and an unstyled text, and ten unbound gaps; the screen itself detached from a template; a frame named like a component.
Assert:
- One candidate per kind: `screen-orphan`, `screen-detached`, `screen-raw`, `screen-text`, `screen-unbound`.
- The screen's own detach and the frame only named like a component raise nothing.
- The styled text and the group raise nothing.
- The unbound row lists eight layers and says "and 2 more".

Runs: node tests/test-screens.mjs — "one candidate per kind of defect on the screen…", "a detach Figma marks inside the screen counts…", "a styled text is the designer's own…", "a long list keeps eight and counts the rest".

## S2 · Usage against the description

Fixture: a screen with Button placed three times (two Primary, one Ghost), its description "Usage: The main action of a view / Don't: Two primaries in one view", and a Badge whose description has no guideline headings.
Assert:
- One `screen-usage` candidate for Button, carrying the count, the variants, both lines and "Also on the screen: Badge ×1".
- No usage candidate for Badge.
- Judged per *Judging screen rows*, the row is kept: two Primaries break the Don't line.

Runs: node tests/test-screens.mjs — "a usage row carries the count, the variants, the guidelines and the neighbours", "a component whose description has no guidelines gets no usage row", "two components of one name are told apart…", "a usage row keeps its key when a component of the same name joins the screen", "each description is read on its own…". The judgement itself is read, not run.

## S3 · Which pages hold screens

Fixture: a library (a Cover page, a component page whose set sits in a section, a Changelog page); a product file (a Cover page, a page with a screen holding a component made in place, and a section holding another frame); one screen that throws when walked.
Assert:
- The library has no screen pages and no `screens` fact, its cover and changelog included.
- In the product file every page but Cover is read; the component made in a screen leaves its page a product page.
- Both screens are walked; a screen that throws is named in `failed`, and the rest are still walked.

Runs: node tests/test-screens.mjs — "a library holds no screens…", "a library has no screens fact", "in a product file every page is read…", "run: every screen walked…", "a screen that cannot be read is named…"; node plugins/audit-lite/tests/test-audit-lite.mjs — "a product file offers the file and screens checks…".

## S4 · A selection's scope

Fixture: a product page with a screen holding a row and a label, a section holding two screens and a nested section, a hidden section, a hidden frame and a loose text; an exempt page with a screen; a library page with a docs frame; parents linked as Figma's are.
Assert:
- A selected screen covers itself; a selected layer covers the screen it sits in; a selected section covers every screen in it, nested ones too; a hidden frame, a loose text and nothing selected cover none.
- Of those, only the screens the walk reaches are kept; one on an exempt page or in a hidden section is named as dropped; in a library a docs frame scopes nothing.
- A run on a selection walks those screens alone and names them; with none it walks every screen.
- The report's Scope line names the selected screens, and any dropped.

Runs: node tests/test-screens.mjs — "a selected screen covers itself", "a selected layer covers the screen it sits in", "a selected section covers every screen in it…", "a hidden frame, a loose text and nothing selected…", "selected keeps only the screens the audit walks…", "in a library a selected docs frame scopes nothing", "run on a selection walks those screens alone…", "run with no selection walks every screen"; node plugins/audit-lite/tests/test-audit-lite.mjs — "a run on selected screens names them…", "selected screens the audit does not walk are named".

## S5 · A session runs it alone

Fixture: a stand-in page with a screen holding a hand-drawn rectangle and a second screen selected; the real probes.
Assert:
- The printed script, run as the bridge's execute tool runs code, walks every screen and finds the hand-drawn layer.
- With `--selection` it walks the selected screen alone and names it; `--exempt` reaches the walk.

Runs: node tests/test-screens.mjs — "the session script walks every screen with the real probes…", "with --selection it walks the selected screen alone…", "--exempt reaches the walk".

## S6 · What comes from outside the source library

Fixture: a screen holding an instance of a local component, one of a library component not among the source's published keys, one of the source's own, a gap bound to a local variable, one bound to the source's, a text in another library's style and one in the source's; walked with and without the source's keys.
Assert:
- With no keys, only the file's own is said: the local component and the local variable, each a `screen-local` part.
- With the source's keys, the other library's component and text style are `screen-foreign`; the source's own raise nothing.
- Each row names the layer, what it is and its name, and carries every node id.

Runs: node tests/test-screens.mjs — "a part that is the file's own is one screen-local row…", "…and one from another library a screen-foreign row", "the walk: with no sources, only what is the file's own…", "…with the source's keys, a main, variable or text style of another library is foreign…".

## S7 · A change no prop sets

Fixture: a screen with a library Button placed. On it: a fill and a width changed, its props set. Inside it: a label a text prop drives given new words; a badge text with new words and size; a dot hidden by hand; a hint a boolean hides; an icon swapped for another component by hand; a nested chip switched to another variant; a slot whose content was recoloured. Then a template placed as the screen, holding a library chip recoloured, its own frame recoloured.
Assert:
- One `screen-override` warning per screen, listing `Home / Button: fills`, `Home / Button > Badge: characters, fontSize`, `Home / Button > Dot: visible` and `Home / Button > Icon: mainComponent`, each "not a prop".
- The props, the width, the prop's words, the boolean's layer, the variant switched and the slot's content raise nothing.
- In the template, only the chip's fill is raised; the template's own frame is the screen's.
- The draw keeps the same table: a field the table gives a screen is drawn, one it does not is listed as a hand change.
- The draw refuses the badge's words, which no text prop drives, and lists them as a hand override; a prop's words are drawn.
- A binding listed alone raises nothing; beside a fill it is the fill's. Notes, export settings, prototype links and layout grids raise nothing.
- A variant whose value starts with `_` is its set's, a library instance.
- The walk turns `skipInvisibleInstanceChildren` off while it walks and puts it back.

Runs: node tests/test-screens.mjs — "a change no prop sets is one screen-override warning per screen…", "the walk: a caller that never asks is told no override", "the walk: a fill on the instance, words and a size…", "…a template placed as the screen is the file's own…"; node tools/component-contract/test-screens.mjs — "the draw keeps what the audit's table lets a screen set…", "words set by hand on a text no text prop drives are not drawn…", "…and the comparison lists them as the original's hand override…"; node tests/test-screens.mjs — "a binding alone is not judged…", "notes, export settings, prototype links and layout grids…", "a variant whose value starts with _…", "the walk turns skipInvisibleInstanceChildren off…".
