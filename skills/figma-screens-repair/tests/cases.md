# Eval cases — figma-screens-repair (v1.7.1)

**Walked: 2026-12-13 for 1.7.1** — P7 added for the review of d7574e73, failing first on its scripts: `node tests/test-repair.mjs` passes 18 of 18. Before, for 1.7.0: the repair rebuilt on the judge's own reset (the fifth review): every case rewritten as P1 to P6, each failing first on 1.6.1's repair.js (no repairScreen): `node tests/test-repair.mjs` passes 10 of 10. Before, for 1.6.1: P13 added for --to-library, failing first on 1.5.1's repair.js: `node tests/test-repair.mjs` passes 34 of 34. Before, for 1.5.1: P12 added, failing first on 1fa73654's repair.js: `node tests/test-repair.mjs` passes 31 of 31. Before, for 1.5.0: revert and report (the user's ruling): P2, P4, P6 to P9 rewritten, P11 added, each new case failing first on the previous repair.js: `node tests/test-repair.mjs` passes 28 of 28. Before, for 1.4.1: P10 added and run, failing first on 1.4.0: `node tests/test-repair.mjs` passes 24 of 24. Before, for 1.4.0: P9 added and run: `node tests/test-repair.mjs` passes 23 of 23. Before, for 1.3.0: P3 rerun after the slot probe held: `node tests/test-repair.mjs` passes 22 of 22. Before, for 1.2.0: P8 added and run, each case failing first on 1.1.0's run: `node tests/test-repair.mjs` passes 20 of 20. Before, for 1.1.0: the run redesigned (snapshot, reset, set back what moved); P2, P3, P6 rewritten and P7 added, run: `node tests/test-repair.mjs` passes 13 of 13, each failing on 1.0.1's run. Before, for 1.0.1: P6 added and run, each case failing first on 1.0.0: `node tests/test-repair.mjs` passes 13 of 13; P5 rerun with the live recheck. Before, for 1.0.0: P1 to P5 run: `node tests/test-repair.mjs` passes 9 of 9; P1 traced to SKILL.md *The run*.

## P1 · A dry run first, a write only on the go

Fixture: a screen holding a Card whose title is recoloured by hand, its panel listed but equal, its label prop set, its own width set, a text in a font to load, and content in its slot.
Assert:
- The dry run lists the visible revert (the title, the screen's value → the component's) and counts the stale one; nothing is written.
- The write reverts exactly what the dry run listed: the screen ends as the judge's clone, the label prop, the own width and the slot content kept.
- The fonts are loaded before setProperties, and the snapshot is cleared once read back.

Runs: node tests/test-repair.mjs — "dry: the visible revert listed…", "write: the same reverts as the dry run…", "…its fonts loaded before setProperties…"; the go traced to SKILL.md *The run*, steps 2 and 3.

## P2 · A template's listing kept (the fifth review's H1)

Fixture: a library Card inside the file's own template; the screen's change to its title listed on the template's list, which the Card's reset clears too; the screen itself refuses the props once.
Assert:
- The snapshot holds the template's listing of the title.
- The failed write restores it from the snapshot and stops the run.

Runs: node tests/test-repair.mjs — "H1: the snapshot holds the template's listing…", "H1: …a failed write restores it…".

## P3 · A write that dropped, resumed

Fixture: the P1 screen, the call ending right after the reset.
Assert:
- The snapshot stays in the file root's shared plugin data, keyed by the screen, never on the screen.
- The next run restores it first, says so, and clears the key.

Runs: node tests/test-repair.mjs — "a drop mid-write leaves the snapshot on the file's root…", "…the next run restores it first…".

## P4 · What it leaves

Fixture: a screen whose Card lists a vector network (set only through Figma's async setter, never as a plain value).
Assert:
- The screen is left alone, with the step by hand and the reason.

Runs: node tests/test-repair.mjs — "a field a write cannot set back faithfully (a vector network)…".

## P5 · One screen a call, a stop ends the run

Fixture: two copies of the P1 screen; then the first refusing its props once.
Assert:
- The dry run judges both and counts the same revert on copied screens once.
- A write whose read back fails is restored and stops the run: the second screen is never written.

Runs: node tests/test-repair.mjs — "the session's dry run judges every screen…", "…a write whose read back fails is restored and stops the run…".

## P6 · The audit's findings come first

Fixture: a request to repair with no audit result in the session.
Assert:
- The audit runs first, with its go; its result names the screens the repair takes.

Runs: traced to SKILL.md *The run*, step 1.

## P7 · The review of d7574e73

Fixture: a Card whose panel lists a prototype link, plugin data and a lock beside its stale fill; one listing another plugin's shared data; a snapshot left whose instance is gone; writes with no approved plan and with another plan; a root width binding listed beside its own width; a page in dark mode; a clone that resolves a fill otherwise; a nested icon whose reset on the screen gives another component of the clone's name.
Assert:
- The link, the plugin data and the lock come back after the reset; the visible change is still reverted. Another plugin's shared data leaves the screen alone, said.
- A resume that does not come back in full keeps its snapshot and stops.
- A write with no approved plan, or another one, writes nothing and says so.
- The root's width binding is put back as a binding, never a revert.
- The clone takes the page's dark mode; a clone that resolves a listed field otherwise stops the run.
- A swap is read back by its component's id: another of the same name fails it, and the screen is restored.

Runs: node tests/test-repair.mjs — "H1: a prototype link, plugin data and a lock…", "H1: …a listed field the write cannot set back…", "M1: a resume whose restore does not bring everything back…", "M3: a write with no approved dry run…", "M4: the root's width binding…", "M5: the clone is put in the screen's mode context…", "M5: …a clone that resolves a listed field otherwise…", "M6: a swap is read back by its component's id…".

## P8 · A text styled in parts

Fixture: a Card whose suffix text, set by its text prop, is bold in its first word and regular after; its title recoloured by hand. A second Card whose text styled in parts has its words changed by hand. The stand-in splits a range at any bounds a setter gives, as Figma does. Source: the copy's first live dry run (2026-12-13), each of three screens left whole over one such text.
Assert:
- The write reverts the title and puts the suffix back whole: its words and both ranges, bold then regular.
- A revert on a text styled in parts leaves that screen to a step by hand, nothing written.

Runs: node tests/test-repair.mjs — "a text styled in parts: written…", "…a revert on a text styled in parts is left…".

## P9 · A reset that drops what the screen placed

Fixture: a Sidebar whose reset drops a menu item the screen put in the slot of a Context menu nested in it; Figma still lists the item, dead. Its title is recoloured by hand and the menu's width set. Source: the copy's dry run (2026-12-13), 46 of its first 61 screens.
Assert:
- The dry run reverts the title alone, names the item it keeps, and leaves the menu's width unjudged: dropped content can move it.
- The write makes no reset: the title is reverted, the width and the item are kept, and the snapshot is cleared.

Runs: node tests/test-repair.mjs — "a reset that drops what the screen put in a nested slot…".

## P10 · A screen too large for one call

Fixture: a Card screen judged with the service's deadline (`globalThis.__toolkitDeadline`) already past. Source: the copy (2026-12-13), two screens judged for over 15 min after their caller gave up at 120 s.
Assert:
- The judge stops, its throwaway page is removed, and the screen is left with the reason; nothing is written.

Runs: node tests/test-repair.mjs — "a screen past its call's deadline…".

## P11 · The review of the live fixes

Fixture: a Sidebar whose reset drops a plain frame the screen put in a nested slot, beside a Badge whose inner height is set; the same with a title's item spacing changed by hand; a text split otherwise on the canvas than in its snapshot, with a range binding the snapshot lacks.
Assert:
- A plain frame in a nested slot is checked as an instance is: the one-by-one path, the frame kept.
- With content dropped, a size anywhere on the screen is not judged.
- A bound number reverted alone is left by hand.
- Ranges split otherwise are set back as read, never a throw; a stray range binding is cleared, read by `getRangeBoundVariable`.

Runs: node tests/test-repair.mjs — "H1: a plain frame…", "H1: …written without a reset…", "M3: with content dropped…", "M4: a bound number…", "M1: ranges split otherwise…", "M2: a range binding…".

## P12 · A nested swap by hand

Fixture: an Avatar swapped by hand into a Card where the component has a user-round icon, a dot recoloured inside it; the reset gives the icon back, which the Avatar's props do not fit. A text styled in parts, read by Figma's own override field. Source: the copy's full run (2026-12-13), four screens erroring on the Avatar and 48 left with fields unread.
Assert:
- The judge says the swap (real) and puts the dot's fill under the swap, never unread; nothing errors.
- The dry run reverts the swap and the title. The write reverts both, and its snapshot keeps the dot's fill for a restore only.
- `styledTextSegments` reads as the text's words and ranges.

Runs: node tests/test-repair.mjs — "a nested swap by hand…", "…the dry run reverts the swap…", "…the write: the swap reverted…", "styledTextSegments reads…".

## P13 · One by one, the rest of what the copy left

Fixture: a Modal whose reset empties its Content slot, a Selection group gone; beside dropped content, a nested Avatar swapped by hand, a binding added by hand, and an unbound item spacing. Source: the copy's rerun on 1.8.6 (2026-12-13), 71 screens left.
Assert:
- Content gone from its slot after the reset is dropped, its layers never unread; the one-by-one path keeps it.
- One by one reverts the nested swap (swapped back to the clone's component), clears the binding, and sets a number neither side binds; a bound one is left by hand.

Runs: node tests/test-repair.mjs — "content the reset removes from its slot…", "one by one: a nested swap and a binding…", "…written: the Avatar swapped back…", "…one neither side binds…".

## P14 · Every writable field

Fixture: a Card whose panel lists itemReverseZIndex changed by hand. Source: the copy's run on 1.9.0 (2026-12-13), two screens left over it; FAITHFUL then checked against the typings (1.142.0), every override field declared writable on a node.
Assert:
- The field is reverted and the screen written, never left.

Runs: node tests/test-repair.mjs — "a field the typings declare writable…".

## P15 · A binding Figma refuses

Fixture: beside dropped content, an instance whose listed binding is on `fontSize`, a field setBoundVariable takes only on a text node. Source: the copy's run on 1.9.0 (2026-12-13), one write refused mid-way by Figma and restored in full.
Assert:
- The screen is left by hand from the dry run on; nothing is written.

Runs: node tests/test-repair.mjs — "a binding Figma refuses on the node…".

## P16 · A swap that holds the content

Fixture: a Modal swapped by hand inside a Page, holding confetti the screen put in its slot, which the reset drops. Source: the copy's run on 1.9.0 (2026-12-13), nine screens left on a Modal or an Avatar, each probed: the dropped content lay inside the swap.
Assert:
- The screen is left with the reason (swapping it back would drop the content) and the step; nothing is written.

Runs: node tests/test-repair.mjs — "a swap by hand holding content…".

## P17 · The review of 7dce7cd8..HEAD

Fixture: a slot whose content the reset replaces with the slot's default at the same place; an Avatar swapped by hand whose own Badge the reset replaces with the icon's Dot; beside dropped content, an Avatar swapped by hand alone; a panel whose layout mode and wrap are listed, its write failing. The stand-in replaces children on a swap and gives them back on the swap back, as Figma did live; a reset may put a slot's default content back. Source: the review, each fact probed live first (2026-12-13).
Assert:
- Content replaced at its place is known by id: the one-by-one path keeps it.
- The swap's own Badge is under the swap, never dropped and never a swap of its own; the full write reverts the swap, no prop set on the Dot.
- A swap reverted alone keeps the instance's own name, size and props, as the judge does: swapComponent alone, never removeOverrides, which resets props and whose swap back returned other layers on one screen live.
- The restore puts the layout mode back before the wrap, in full.

Runs: node tests/test-repair.mjs — "H1: content the reset replaces…", "H1: …written without a reset…", "M1: the swap's own Badge…", "M2: …the full write reverts the swap…", "M3: a swap reverted alone keeps…", "M4: a failed write's restore…".

## P18 · The third review

Fixture: beside dropped content, an Avatar renamed "Owner photo" and swapped by hand; its swap back carrying a change by name onto the icon's layer, or dropping the instance's own name; an Avatar swapped by hand holding a Badge swapped by hand. Source: the third review of e49a2d80 (2026-12-13).
Assert:
- A carried change leaves the screen with the step by hand, restored, and the run goes on.
- A field the screen keeps that the swap drops is said and restored with the swap, a binding too, taken by the full write's one rule.
- A carried change listed on the component around it, or on an instance beneath it, is found as one listed on the instance is.
- A swap inside another swap is under the outer one.

Runs: node tests/test-repair.mjs — "a change carried by name…", "…a field the screen keeps that the swap drops…", "…a binding the screen keeps…", "…a carried change listed on the component around it…", "…and one listed on an instance beneath it…", "a swap inside another swap…".

## P19 · The final review

Fixture: a Card recoloured after its dry run, its stale panel made visible; a Sidebar whose own reset removes the screen's frame from a slot while its clone keeps it; a dry run with that write's snapshot pending. Source: the final review of the branch (2026-12-13).
Assert:
- An edit after the dry run refuses the write; nothing is reverted.
- A restore that finds a slotted layer missing says not restored, keeps its snapshot, and stops the run.
- A dry run with a snapshot pending writes nothing and says so.

Runs: node tests/test-repair.mjs — "H1: an edit after the dry run…", "H2: a screen whose own reset drops slot content…", "M1: a dry run with a snapshot pending…".
