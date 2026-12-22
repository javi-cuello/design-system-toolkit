# Eval cases — figma-screens-audit (v0.9.17)

**Walked: 2026-12-22 for 0.9.22** — an unmarked throwaway page counted, not read and not removed: `node tests/test-screens.mjs` passes 91 of 91.

**Walked: 2026-12-14 for 0.9.21** — a shape drawn wholly in tokens is not drawn by hand: the probes' new assertion failing first on the previous walk; `node tests/test-screens.mjs` passes 90 of 90; the probes' new assertion holds the rule.

**Walked: 2026-12-14 for 0.9.17** — a binding whose moved keys are the screen's own (bindingOwn) and each listing judged by the reset of the instance that lists it: `node tests/test-screens.mjs` passes 90 of 90, the suite's state folders removed at its end.

**Walked: 2026-12-13 for 0.9.8** — the judge's clone B puts back what the screen keeps (figma-screens-repair P23): `node tests/test-screens.mjs` passes 86 of 86, no case changed. Before, for 0.9.7: nested instances in the judge's reset set: `node tests/test-screens.mjs` passes 86 of 86, no case changed. Before, for 0.9.6: the judge on two clones, as the repair resets (figma-screens-repair P21 and P22 cover it): `node tests/test-screens.mjs` passes 86 of 86, no case changed. Before, for 0.8.1: S16 added, each case failing first on the previous scripts (1fa73654): `node tests/test-screens.mjs` passes 76 of 76. Before, for 0.8.0: the judge is Figma's own reset on a throwaway clone: S7 to S9 rewritten on a stand-in Figma whose clone and reset behave as Figma's, S10, S13 and S15 removed with the model they tested, S12 from the walk's foreign findings; `node tests/test-screens.mjs` passes 69 of 69, the new cases failing first on the previous screens.js (2b0f2127). Before, for 0.7.4: against Figma's own reset, read live through the cloud: the carry is back (S10, S13 as before 0.7.3), S15 added; `node tests/test-screens.mjs` passes 92 of 92. Before, for 0.7.3: against Figma's own reset on a real file: the swap-carry cases flipped to its evidence (S10, S13), S14 added; `node tests/test-screens.mjs` passes 88 of 88. Before, for 0.7.2: S13 added and run, failing first on 0d4aba48: `node tests/test-screens.mjs` passes 84 of 84. Before, for 0.7.0: S12 added and run: `node tests/test-screens.mjs` passes 80 of 80. Before, for 0.6.0: S11 added and run: `node tests/test-screens.mjs` passes 75 of 75. Before, for 0.5.7: S10 rerun after the slot probe held: `node tests/test-screens.mjs` passes 74 of 74. Before, for 0.5.6: S10 extended with the live case, failing first on the base: `node tests/test-screens.mjs` passes 74 of 74. Before, for 0.5.5: S10 extended with a swapped-in icon, each case failing first on the base: `node tests/test-screens.mjs` passes 72 of 72. Before, for 0.5.4: S10 extended with two nested levels, each case failing first on the base: `node tests/test-screens.mjs` passes 70 of 70. Before, for 0.5.3: S10 added and run, each case failing first on the base: `node tests/test-screens.mjs` passes 67 of 67. Before, for 0.5.2: S9 extended and run: `node tests/test-screens.mjs` passes 62 of 62. Before, for 0.5.1: S9 added; S8 and S7 rerun after the counterpart by place, variables by key and the repair's move: `node tests/test-screens.mjs` passes 61 of 61; the reset's own cases moved to figma-screens-repair (P2, P3). Before, for 0.5.0: S8 added and run: `node tests/test-screens.mjs` passes 60 of 60; S1 to S7 read against the new row. Before, for 0.4.3: S7 extended and run: values held to the main's; `node tests/test-screens.mjs` passes 56 of 56. Before, for 0.4.2: S7 extended and run: a binding, notes and grids, a variant named with _, and hidden layers; `node tests/test-screens.mjs` passes 53 of 53. Before, for 0.4.1: S7's last line extended and run: the draw refuses words no text prop drives, `node tools/component-contract/test-screens.mjs` passes 63 of 63. Before, for 0.4.0: S7 added and run: `node tests/test-screens.mjs` passes 49 of 49; S1 to S6 read against the new row (the other rules unchanged). Before, for 0.3.0: S6 added and run: `node tests/test-screens.mjs` passes 43 of 43; S1 to S5 read against the new rows (the stage's other rules unchanged). Before, for 0.2.2: a comment only; `node tests/test-screens.mjs` passed.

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
- The library has no screen pages and no `screens` fact, its cover and changelog included. A run on it says no screen was read, naming the page that holds components.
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

## S7 · A change no prop sets, by Figma's verdicts

Fixture: a placed Card whose instance lists its props, its own width and plugin data; inside it, a title recoloured, a panel listed but equal, a photo where the main has none, a layer Figma could not judge, a slot item with its own width, and a nested icon swapped by hand. Figma's verdicts are given as the judge returns them.
Assert:
- Without verdicts, nothing is told.
- The title's fill and the icon's swap are `override` rows, each with the reset's value and the screen's. The props, plugin data, both own widths and the photo raise nothing.
- The panel goes to the placed Card's `stale` finding, with every verdict on the Card for the repair.
- The undecided layer is counted in the row ("could not be judged by Figma's reset"), never listed.
- With `opts.trace`, each field carries its class or verdict.
- One `screen-override` warning per screen, each layer with its fields, "not a prop".
- Notes, export settings, prototype links and layout grids set nothing seen.
- The walk turns `skipInvisibleInstanceChildren` off while it walks and puts it back.
- The draw keeps the same table: a field the table gives a screen is drawn; words no text prop drives are refused and listed as a hand override.

Runs: node tools/component-contract/test-screens.mjs — "the draw keeps what the audit's table lets a screen set…", "words set by hand on a text no text prop drives are not drawn…", "…and the comparison lists them as the original's hand override…"; node tests/test-screens.mjs — "a change no prop sets is one screen-override warning per screen…", "without Figma's verdicts the walk tells no override", "given them: a recolour and a swap by hand are rows…", "…a stale field goes to the placed instance", "…a field Figma could not judge is counted apart…", "…the row names each field with the reset's value…", "with opts.trace, each listed field's class or verdict", "notes, export settings, prototype links and layout grids…", "the walk turns skipInvisibleInstanceChildren off…".

## S8 · Figma's own reset as the judge

Fixture: a stand-in Figma whose removeOverrides puts each listed field back to its main's value (tests/fake-clone.mjs). A screen holds a placed Card: its title recoloured, its panel listed but equal, a nested icon swapped by hand, a label prop set, and a chip in a slot recoloured by its own list.
Assert:
- The title is real, the panel stale, the slot chip real, the nested swap real.
- In the clone, the Card and the slot chip are reset; the nested icon only through its parent; the label prop that differs is set back.
- The clone and its page are removed, and the screen itself is untouched.
- A reset that throws still removes the page.
- On the first screen, a clone that lists other overrides than the screen stops the run, its page removed.

Runs: node tests/test-screens.mjs — "a recolour Figma's reset undoes is real…", "…in the clone the placed and the slot-placed instances are reset…", "…the clone and its page are removed…", "a reset that throws still removes the throwaway page", "the first screen's clone is held to the screen's lists…".

## S9 · Only with the person's go

Fixture: the S8 file run whole, without and with the go; then with a throwaway page a stopped run left; then with a clone that lists otherwise.
Assert:
- Without the go, no page is made, no override row is raised, and the result says the check did not run.
- With it, the leftover page is swept first and the rows come from Figma's reset; a first screen whose clone lists otherwise stops the run, said.
- The session's `--go` reaches the run; without it the result says the check did not run.
- Audit lite never runs it: its report says where it runs, and claims no distinct counts.

Runs: node tests/test-screens.mjs — "without the person's go the override check does not run…", "with it: a throwaway page a stopped run left is swept first…", "…a first screen whose clone lists otherwise stops the run…", "without --go the override check does not run and says so…"; node plugins/audit-lite/tests/test-audit-lite.mjs — "the override check, not run in the plugin, is said…".

## S11 · Distinct changes first

Fixture: two screens, one with two copies of a card and one with a third, each card's title recoloured by hand and its panel touched but equal.
Assert:
- One distinct change (Card > Title: fills, from → to) over three instances on two screens, and one distinct stale touch over three instances. The counter is the repair's too (`distinctCount`, tools/shared/overrides.mjs).
- Audit lite's report leads with those counts, never the rows or the instances.

Runs: node tests/test-screens.mjs — "the same change on copied screens is one distinct change…"; the report's lead traced to plugins/audit-lite/code.js (the *Judging screen rows* block).

## S12 · Missing libraries

Fixture: the live file's shape: a duplicate of the published library, publishing nothing, still lends the screens its Semantic collection (two variables, three bindings), and the walk names two components from it as foreign (List item - Selection twice, user-round once). Beside them a published collection, a local variable, and a hidden primitive reached only through a library effect style. Then the style-carried case alone, with no source keys; then libraries that cannot be read.
Assert:
- One `screen-missing-library` row for the Semantic collection (2 variables, bound 3 times) and one per component (2 and 1 instances), each naming Figma's Swap library as the fix.
- Components are the walk's own `foreign` findings, counted: one rule.
- The published, local and style-carried variables raise nothing; with no source keys, components are not judged.
- Where the libraries cannot be read, it says so and judges no variable; components still come from the walk.

Runs: node tests/test-screens.mjs — "a collection the screens still bind from a library not available is missing…", "…components counted from the walk's foreign findings…", "…one row per collection and per component…", "…a hidden variable a published style carries gives no row…", "…where the libraries cannot be read…".

## Regression record: the modelled walk against Figma's reset

Not a test. Before the judge was Figma's own reset, the walk modelled it, and was scored against Figma's reset on a real screens file, by key:

| Run | Scored | Agree | False real | Missed real | Unread |
|---|---|---|---|---|---|
| 0.7.3 | 52 screens, by listing | 60 | 21 | 314 | — |
| 0.7.4 | 1476 real keys | 177 | 82 | 156 | 197 |

The model never closed the gap, so Figma's reset became the judge (*Decisions*, 2026-12-13). A live run of the judge is scored the same way: by construction it agrees with Figma's reset, so any false or missed key is a defect in the clone check or the classes.

## S16 · The review's findings

Fixture: a screen placed as the file's own template (`_Home`), its header recoloured and a library Card inside it with its title recoloured; a frame screen holding that template; a Card whose label is in a font not yet loaded, once loadable and once refused; a layer whose fill is a picture with a fill style beside it, and a layer renamed inside.
Assert:
- A template is never a target: its header is the file's, and the Card inside it is placed itself, owning its title's change; the judge resets the Card, never the template.
- The judge loads the clone's fonts before setProperties; a clone that cannot be set back is not judged, with the reason, its page removed.
- One class for the rows and the write (`classOf`): a name and modes inside and a root sizing mode alone are the screen's, a fill inside is judged; a fill style beside a picture is content.

Runs: node tests/test-screens.mjs — "H1: a template is never a target…", "H1: …the judge resets the library instance inside a template…", "H2: the judge loads the clone's fonts before setProperties", "H2: …a screen whose clone cannot be set back is not judged…", "M1: a name and modes inside…", "M4: a fill style beside a picture is content…".

## S17 · A reset that drops what the screen placed

Fixture: a Card whose reset drops the Chip the screen put in its slot; Figma still lists the Chip, dead. Source: the copy's live run (2026-12-13).
Assert:
- The screen carries one `screen-reset-drops` row naming the Chip; it is not in `failed`, and its other changes are still judged (the title's fill).

Runs: node tests/test-screens.mjs — "a reset that would drop what the screen put in a slot is a finding…".

## S18 · The review of the live fixes

Fixture: S17's Card; the same run with the call's deadline already past.
Assert:
- The dropped Chip's own fields are never counted as unread, and the row reads once.
- Over its call's time, the walk stops before cloning another screen, and says so.

Runs: node tests/test-screens.mjs — "…the dropped content's own fields…", "M5: over its call's time…".

## S19 · A whole file, one screen a call

Fixture: the session script's two-screen file run with `--file` through a stand-in bridge call; the same change on two screens counted one screen a call. Source: a whole file's override check runs past the bridge's two-minute budget in one call; the copy's run had gone through a hand-made runner instead (2026-12-13).
Assert:
- `--file` makes one call a screen and one for the missing libraries, each within the budget, and the merged result equals one call over the file.
- Distinct changes counted one screen a call and merged equal one count over both screens.

Runs: node tests/test-screens.mjs — "--file: one screen a call…", "…counted one screen a call and merged…".

## S20 · A service of this checkout

Fixture: stand-in services: one of this checkout holding the file; none, the file reaching a started one; none, the file held only by another checkout's service. Source: the copy's first --file run from a worktree, refused with "open it with the Desktop Bridge" while the plugin was open, connected to main's service (2026-12-13).
Assert:
- A running service of this checkout is borrowed; else a run's own is started and the file waited for.
- A file that never reaches it is said, naming the other checkout's service that holds it, and the started service is stopped.

Runs: node tests/test-screens.mjs — "--file borrows a running service…", "…else starts a run's own…", "…and a file that never reaches it…".

## S21 · A frozen override list

Fixture: the judged Card with no other placed instance inside, its icon swapped by hand; the stand-in hands an instance's override list back frozen, as Figma does. Source: the copy's audit through `--file` (2026-12-13), six screens failed "object is not extensible", their reason dropped.
Assert:
- The swap is told on its screen and nothing fails; a screen the walk cannot read keeps its reason.

Runs: node tests/test-screens.mjs — "…the nested swap by hand is told on its screen…", "a screen that cannot be read is named with its node id and why…".

## S22 · --file, resumed and stopped

Fixture: the session's two-screen file through `--file`, its libraries call failing once; a part whose clone check stops the run. Source: the review of 7dce7cd8..HEAD (2026-12-13).
Assert:
- A failed libraries call keeps the parts; the run taken up again judges no screen twice and equals one call.
- A part that stops the run stops the batches there.

Runs: node tests/test-screens.mjs — "M5: a failed libraries call…", "M5: a part that stops the run…".
