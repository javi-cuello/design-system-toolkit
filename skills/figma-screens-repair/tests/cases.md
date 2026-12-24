# Eval cases — figma-screens-repair (v1.27.2)

**Walked: 2026-12-24 for 1.27.2** — P44 is new, one case in `test-offers.mjs`, red on 1.27.0; 1.27.2 changes the skill page alone. For 1.27.0, P43 was new: fifteen assertions in `test-relink.mjs` and one in `test-relink-detached.mjs`; three hold what must not change, the rest fail on 1.26.9 or on this version before its review. The relink suites pass (95, 57, 73, 104); not run in live Figma.

**Walked: 2026-12-23 for 1.26.9** — P41 gains thirteen assertions from a review of 1.26.8, the first of each file failing on 1.26.8: two of a name with one or neither read, a variable, a collection and a mode nobody can read, comments unread in a dry run, and a pick made on an older look. The relink suites pass (80, 57, 73, 104); not run in live Figma.

**Walked: 2026-12-23 for 1.26.8** — P41 gains four cases, each failing on 1.26.7: a font that does not load, a layer no longer found, words set on a layer nobody can find, and a frame named with the words the gap was read from. All six relink and repair suites pass; not run in live Figma.

**Walked: 2026-12-22 for 1.16.4** — P31 run again on its stand-in with a part that never answers, on all four steps, dry and write, and with one that answers late (36 of 36), the call never ending on the scripts before it; before it, for 1.16.3 — P32 run again on its stand-in (79 of 79), each new assertion failing first on the scripts before it, live run pending; before it, for 1.15.0 — P28 to P31 added, run on their stand-ins, live run pending; before it, 2026-12-14 for 1.14.0 — P27 added for `--relink`, run on its stand-in and on the copy: `node tests/test-relink.mjs` passes 13 of 13; test-repair 111 of 111.

**Walked: 2026-12-14 for 1.13.15** — a place held in a parent the write resizes, moved by its constraint (probed live first), and a restore whose swap back Figma refuses, said not restored with its snapshot kept; each new assertion failing first on 1.13.14's scripts (2 of 111); the suite 111 of 111.

**Walked: 2026-12-14 for 1.13.14** — the reached rule rewritten plainly, an id the read tree lacks never counted as reached, and the slot check dropped as no reset in the set can sit above a slot holding a layer (no stand-in reached it: the suite passed with it forced true); two new assertions cover a template's listing across a slot, reached by the nested reset, and a lister holding the slot's content, set alone; they cover paths 1.13.13 already handled, so they pass on it too; the suite 109 of 109.

**Walked: 2026-12-14 for 1.13.9** — the cases since 1.11.12 live in `tests/test-repair.mjs` beside each fix, each failing first on the code before it: names kept, a swap kept with what lies beneath it, an interrupted write restored, an absolute place held, layers found by a walk of the screen and the walk made again after a swap, a dropped layer passed over, a change listed after the dry run refusing the write; the suite 105 of 105.

**Walked: 2026-12-14 for 1.11.12** — P16 split in two (another component left; one key carried across), each new assertion failing first on the previous repair; the suite 91 of 91.

**Walked: 2026-12-13 for 1.11.2** — the review of d754d692 and c0b852ba: P23 added and P9's not judged counted, each new assertion failing first on 1.11.1's scripts (6 of 78), the probe's case failing with its line removed; P22's template also holds a nested Icon's swap: `node tests/test-repair.mjs` passes 78 of 78. Before, for 1.11.1: nested instances back in the reset set: P20's Chip cleared and P13's nested swap reverted by its own reset, both rewritten and failing first on 1.11.0's scripts (4 of 71); P22's template swap still kept: `node tests/test-repair.mjs` passes 71 of 71. Before, for 1.11.0: the review of 0175b528..558b71e9: P22 added and P21 given the live drop, each new assertion failing first on 1.10.2's scripts (23 of 71, with today's stand-in); rewritten as encoding the old reset: P9's size beside dropped content (now judged on the write's own clone), P13's group (its invalid fill reverted) and nested swap (set alone), P20's nested Chip (kept listed), P7's M6 (left by hand, never a stop); fields renamed keptListed and alonePredicted: `node tests/test-repair.mjs` passes 71 of 71. Before, for 1.10.2: P21 rewritten, both its assertions failing first on 1.10.1's repair.js: `node tests/test-repair.mjs` passes 68 of 68. Before, for 1.10.1: P21 added, both its assertions failing first on 1.10.0's repair.js: `node tests/test-repair.mjs` passes 68 of 68. Before, for 1.10.0: the one rule: P20 added and P1 run both ways, each new assertion failing first on 1.9.13's repair.js (18 of 66); the assertions that encoded the two writes rewritten in P9, P11, P13, P17, P18 and P19: `node tests/test-repair.mjs` passes 66 of 66. Before, for 1.7.1: P7 added for the review of d7574e73, failing first on its scripts: `node tests/test-repair.mjs` passes 18 of 18. Before, for 1.7.0: the repair rebuilt on the judge's own reset (the fifth review): every case rewritten as P1 to P6, each failing first on 1.6.1's repair.js (no repairScreen): `node tests/test-repair.mjs` passes 10 of 10. Before, for 1.6.1: P13 added for --to-library, failing first on 1.5.1's repair.js: `node tests/test-repair.mjs` passes 34 of 34. Before, for 1.5.1: P12 added, failing first on 1fa73654's repair.js: `node tests/test-repair.mjs` passes 31 of 31. Before, for 1.5.0: revert and report (the user's ruling): P2, P4, P6 to P9 rewritten, P11 added, each new case failing first on the previous repair.js: `node tests/test-repair.mjs` passes 28 of 28. Before, for 1.4.1: P10 added and run, failing first on 1.4.0: `node tests/test-repair.mjs` passes 24 of 24. Before, for 1.4.0: P9 added and run: `node tests/test-repair.mjs` passes 23 of 23. Before, for 1.3.0: P3 rerun after the slot probe held: `node tests/test-repair.mjs` passes 22 of 22. Before, for 1.2.0: P8 added and run, each case failing first on 1.1.0's run: `node tests/test-repair.mjs` passes 20 of 20. Before, for 1.1.0: the run redesigned (snapshot, reset, set back what moved); P2, P3, P6 rewritten and P7 added, run: `node tests/test-repair.mjs` passes 13 of 13, each failing on 1.0.1's run. Before, for 1.0.1: P6 added and run, each case failing first on 1.0.0: `node tests/test-repair.mjs` passes 13 of 13; P5 rerun with the live recheck. Before, for 1.0.0: P1 to P5 run: `node tests/test-repair.mjs` passes 9 of 9; P1 traced to SKILL.md *The run*.

## P1 · A dry run first, a write only on the go

Fixture: a screen holding a Card whose title is recoloured by hand, its panel listed but equal, its label prop set, its own width set, a text in a font to load, and content in its slot.
Assert:
- The dry run lists the visible revert (the title, the screen's value → the component's) and counts the stale one; nothing is written.
- The write reverts exactly what the dry run listed: the screen ends as the judge's clone, the label prop and the own width kept. With no slot content every instance is reset, nothing is set alone, the stale touch is cleared and none kept.
- The fonts are loaded before setProperties, and the snapshot is cleared once read back.

Runs: node tests/test-repair.mjs — "dry: the visible revert listed…", "write: the same reverts as the dry run…", "…its fonts loaded before setProperties…", "no slot content: the full write's behaviour…"; the go traced to SKILL.md *The run*, steps 2 and 3.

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
- A swap is held to its component's id: another of the same name is set alone, and its failure leaves the screen restored, by hand, the run going on.

Runs: node tests/test-repair.mjs — "H1: a prototype link, plugin data and a lock…", "H1: …a listed field the write cannot set back…", "M1: a resume whose restore does not bring everything back…", "M3: a write with no approved dry run…", "M4: the root's width binding…", "M5: the clone is put in the screen's mode context…", "M5: …a clone that resolves a listed field otherwise…", "M6: a swap is held to its component's id…".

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
- The write never resets the Sidebar, which holds the item: the title is set alone, the width and the item are kept, and the snapshot is cleared.

Runs: node tests/test-repair.mjs — "a reset that drops what the screen put in a nested slot…".

## P10 · A screen too large for one call

Fixture: a Card screen judged with the service's deadline (`globalThis.__toolkitDeadline`) already past. Source: the copy (2026-12-13), two screens judged for over 15 min after their caller gave up at 120 s.
Assert:
- The judge stops, its throwaway page is removed, and the screen is left with the reason; nothing is written.

Runs: node tests/test-repair.mjs — "a screen past its call's deadline…".

## P11 · The review of the live fixes

Fixture: a Sidebar whose reset drops a plain frame the screen put in a nested slot, beside a Badge whose inner height is set; the same with a title's item spacing changed by hand; a text split otherwise on the canvas than in its snapshot, with a range binding the snapshot lacks.
Assert:
- A plain frame in a nested slot is checked as an instance is: its holder never reset, the frame kept.
- A size inside another placed component is judged on the clone that resets what the write resets, which drops nothing, and reverted.
- A bound number reverted alone is left by hand.
- Ranges split otherwise are set back as read, never a throw; a stray range binding is cleared, read by `getRangeBoundVariable`.

Runs: node tests/test-repair.mjs — "H1: a plain frame…", "H1: …written without a reset…", "M3: a size inside another component the write resets…", "M4: a bound number…", "M1: ranges split otherwise…", "M2: a range binding…".

## P12 · A nested swap by hand

Fixture: an Avatar swapped by hand into a Card where the component has a user-round icon, a dot recoloured inside it; the reset gives the icon back, which the Avatar's props do not fit. A text styled in parts, read by Figma's own override field. Source: the copy's full run (2026-12-13), four screens erroring on the Avatar and 48 left with fields unread.
Assert:
- The judge says the swap (real) and puts the dot's fill under the swap, never unread; nothing errors.
- The dry run reverts the swap and the title. The write reverts both, and its snapshot keeps the dot's fill for a restore only.
- `styledTextSegments` reads as the text's words and ranges.

Runs: node tests/test-repair.mjs — "a nested swap by hand…", "…the dry run reverts the swap…", "…the write: the swap reverted…", "styledTextSegments reads…".

## P13 · Beside slot content, the rest of what the copy left

Fixture: a Modal whose reset empties its Content slot, a Selection group gone; beside dropped content, a nested Avatar swapped by hand, a binding added by hand, and an unbound item spacing. Source: the copy's rerun on 1.8.6 (2026-12-13), 71 screens left.
Assert:
- Content gone from its slot after the reset is dropped, its layers never unread; its holder is never reset, so it stays. The group placed in it is reset, its invalid fill reverted.
- The nested swap comes back by its own reset, the binding a holder lists is set alone and stays listed, and a number neither side binds is set alone; a bound one is left by hand.

Runs: node tests/test-repair.mjs — "content the reset removes from its slot…", "beside dropped content, a nested swap and a binding…", "…written: the Avatar swapped back…", "…one neither side binds…".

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

Fixture: a Modal swapped by hand inside a Page, holding confetti the screen put in its slot, which the reset drops; once to another component, once between two imports of one component (one key). Source: the copy's run on 1.9.0 (2026-12-13), nine screens left on a Modal or an Avatar; on 1.11.11 (2026-12-14) five Modals left, probed live: both imports of one key, the content copied, swapped and put back whole.
Assert:
- To another component: the screen is left with the reason (swapping it back would drop the content) and the step (copy, swap, paste); nothing is written.
- Between two imports of one key: left too, said as another import of the same component; nothing written (a copy carried across changed a screen live, 2026-12-14).

Runs: node tests/test-repair.mjs — "a swap by hand to another component holding content…", "a Modal swapped between two imports of one component…".

## P17 · The review of 7dce7cd8..HEAD

Fixture: a slot whose content the reset replaces with the slot's default at the same place; an Avatar swapped by hand whose own Badge the reset replaces with the icon's Dot; beside dropped content, an Avatar swapped by hand alone; a panel whose layout mode and wrap are listed, its write failing. The stand-in replaces children on a swap and gives them back on the swap back, as Figma did live; a reset may put a slot's default content back. Source: the review, each fact probed live first (2026-12-13).
Assert:
- Content replaced at its place is known by id: its holder never reset, it stays.
- The swap's own Badge is under the swap, never dropped and never a swap of its own; the full write reverts the swap, no prop set on the Dot.
- A swap set alone keeps the instance's own name, size and props, as the judge does: swapComponent keeps them, and props a reset of the instance cleared are set back after it.
- The restore puts the layout mode back before the wrap, in full.

Runs: node tests/test-repair.mjs — "H1: content the reset replaces…", "H1: …written without a reset…", "M1: the swap's own Badge…", "M2: …the full write reverts the swap…", "M3: a swap set alone keeps…", "M4: a failed write's restore…".

## P18 · The third review

Fixture: beside dropped content, an Avatar renamed "Owner photo" and swapped by hand; its swap back carrying a change by name onto the icon's layer, or dropping the instance's own name; an Avatar swapped by hand holding a Badge swapped by hand. Source: the third review of e49a2d80 (2026-12-13).
Assert:
- A carried change leaves the screen with the step by hand, restored, and the run goes on.
- A field the screen keeps that the swap drops is put back after the swap; a stale binding the swap drops fails the read back and is restored with the swap.
- A carried change listed on the component around it, or on an instance beneath it, is found as one listed on the instance is.
- A swap inside another swap is under the outer one.

Runs: node tests/test-repair.mjs — "a change carried by name…", "…a field the screen keeps that the swap drops…", "…a binding the screen keeps…", "…a carried change listed on the component around it…", "…and one listed on an instance beneath it…", "a swap inside another swap…".

## P19 · The final review

Fixture: a Card recoloured after its dry run, its stale panel made visible; a Sidebar whose own reset removes the screen's frame from a slot while its clone keeps it; a Badge whose reset takes a slotted frame away all the same; a dry run with that write's snapshot pending. Source: the final review of the branch (2026-12-13).
Assert:
- An edit after the dry run refuses the write; nothing is reverted.
- The Sidebar holding the frame is never reset, so the frame stays and the title is set alone.
- A write whose reset takes a slotted layer away stops; its restore, missing the layer, says not restored and keeps its snapshot.
- A dry run with a snapshot pending writes nothing and says so.

Runs: node tests/test-repair.mjs — "H1: an edit after the dry run…", "H2: a component whose own reset would drop slot content…", "H2: a write whose reset takes a slotted layer away…", "M1: a dry run with a snapshot pending…".

## P20 · One rule for every screen

Fixture: the P1 Card with content in its own slot; a Sidebar holding the screen's item in a nested Context menu's slot, its panel's fill listed but equal, beside a Chip nested in it and a placed Badge, each with a stale touch on its own list and the Badge a real one. Source: the live probe on a copy of a production file (2026-12-13): a value written back stayed listed on 32 of 32 fields; resetting only the instances that hold no slot content lost none on 4 screens and cut the listed fields 430→63, 578→106, 1606→347 and 1944→345.
Assert:
- A component that holds slot content is never reset: its real change is set alone to the component's value, its slot content stays, and its stale touch and that change stay listed, counted kept with the step by hand, never cleared.
- Every instance that holds none is reset, the placed Badge and the Chip nested in the Sidebar: their stale touches are cleared and counted, the Badge's real change reverted by the reset.

Runs: node tests/test-repair.mjs — "one rule: a real change on a component holding slot content…", "…written: the Card never reset…", "…the stale touch and the title stay listed…", "one rule: the stale touches on the placed Badge and the nested Chip planned cleared…", "…written: the Badge and the Chip reset…", "…the Sidebar and its Context menu never reset…".

## P21 · A slot is a layer

Fixture: a Sidebar whose slot's own fill is bound by hand to another variable, listed by the Sidebar, its reset dropping the slot's content as it did live; a Button the screen put in the slot, its label recoloured by hand on its own list; a frame the screen drew in the slot. Source: the user's rulings (2026-12-13): slots and their contents may both carry invalid variables; resetting a slot's direct owner lost its content 9 times of 10 live.
Assert:
- The slot's fill is set alone, bound to the component's variable again; the Sidebar is never reset.
- The Button, holding no slot content, is reset and its label reverted; the drawn frame is untouched.

Runs: node tests/test-repair.mjs — "slot: the slot's own fill planned alone and the Button's label reverted…", "…written: the slot's fill bound to the component's variable again…".

## P22 · The judge resets what the write resets

Fixture: a template holding a designer's Button swapped to its ghost variant, whose reset would swap it back, beside a Card placed in it with its title recoloured; a Card whose Body slot the designer emptied, which its reset refills with a placeholder; a Card holding slot content whose panel's width is changed by hand while it fills its row. Source: the review of 0175b528..558b71e9 (H1, M2, M3).
Assert:
- The template is never reset: the swap is kept and read back by its component; the Card in it is reset and its title reverted.
- The emptied slot's owner is never reset, found on a first throwaway clone: the slot stays empty, the title is set alone, every clone is removed.
- A size set alone keeps its sizing mode: the panel at the component's width, still filling its row.

Runs: node tests/test-repair.mjs — "a template holding a designer's swap…", "an emptied slot…", "a size set alone keeps its sizing mode…".

## P23 · The review of d754d692 and c0b852ba

Fixture: a placed Card's FILL child resized by hand, its sizing reset with its width; a Card whose own width is set and whose close button's x derives from it; a Card whose emptied slot refills once a prop is set back; one whose slot refills on the screen's reset alone; one whose reset drops a nested Badge; a Card above a Panel, both of whose resets refill the Panel's emptied slot. The stand-in runs a test's clone hook once the clone is wired, so a wrapped method is kept.
Assert:
- The FILL child writes: its width and sizing go back together, as on the clone.
- Clone B puts back the Card's own width: the derived x is no revert, and the write holds.
- The probe sets props back, so the refilling Card is never reset; a slot refilled on the screen alone fails the read back by its children, and the restore says not restored.
- A drop in the write's own reset refuses the write from the dry run on, never a stop.
- An instance above one the probe kept is kept too.
- Not judged is counted in the row and the run's counts (P9).

Runs: node tests/test-repair.mjs — "M1: a resized FILL child…", "M2: clone B puts back…", "L1: a slot refilled once a prop…", "L1: a slot refilled on the screen alone…", "L2: a drop in the write's own reset…", "the probe keeps the Card above…", "M3 of the review of c0b852ba…".

## P24 · A swap holding slot content leaves only itself

Fixture: a Page holding a Modal swapped by hand to another import of the same component, content in its slot, beside a Title recoloured by hand. Source: the copy, 2026-12-14, five Modal screens left whole kept icon colours no property gives.
Assert:
- The dry run is not left: the swap is said in `leftChanges`, never a revert; the Title's colour is a revert.
- The write reverts the Title, keeps the Modal on its import, its slot content in place with its own fills.
- A screen whose only change is such a swap, with nothing to reset, is left as before (P16).
- A Button swapped by hand beneath the kept Modal keeps its component and its glyph after the write (the copy's full run stopped on "Button component", 2026-12-14).
- A write there that fails is restored and left, never a stop.

Runs: node tests/test-repair.mjs — "a Modal swap holding slot content beside a real change…", "…written: the change reverted…", "beneath a kept swap, a Button swapped by hand…", "…a write there that fails is restored and left…".

## P25 · A swapped icon keeps the name the screen showed

Fixture: a Button whose icon the editor swapped through its prop, named "settings" by the swap and listed nowhere; the Button reset for a glyph recoloured by hand. Source: the copy, 2026-12-14, icons named "Icon" after the write (figma-fact:editor-swap-name-unlisted).
Assert:
- After the write the icon is named "settings" again and the glyph is reverted.

Runs: node tests/test-repair.mjs — "a name the editor gave a swapped icon…".

## P26 · --go restores an interrupted write

Fixture: a screen whose snapshot a write left on the file, beside a screen the dry run passed and one it left. Source: the copy, 2026-12-14, a write cut by Figma's connection left a screen half written.
Assert:
- --go writes the screen the dry run passed and sends the interrupted one to the write, which restores it first; the screen left for another reason is not written.

Runs: node tests/test-repair.mjs — "--go writes the screens its dry run passed and restores…".

## P27 · Exact relinks: an unbound value bound to its one variable

Fixture: a screen frame with a padding of 40 (a spacing and a font size hold 40; only the spacing has the gap scope), a padding of 24 (two spacings hold it), and a stroke whose colour a stroke-scoped semantic, a text-scoped semantic and a primitive hidden from pickers all hold; an import by key that hangs; a variable the file binds elsewhere, by its REST id. Source: the copy, 2026-12-14: 43 unbound values on 23 screens, an import by key hanging past 120 s with no library enabled.
Assert:
- The 40 goes to the spacing alone and the stroke to the stroke-scoped colour. The 24 is offered with both candidates, never bound.
- The write binds each value, its value unchanged, and reads it back.
- An import that hangs leaves the screen as it was, with its step, within its time.
- A variable the file binds elsewhere is taken by its id, with no import.
- A variable the library hides from publishing (its collection's `hidden` list) is no candidate: a tie with one binds the published one (report 486f8ca3, failing first).

- A bind that moves the value puts the screen back, its value too. A see-through colour matches its rgb(… / a) variable; a grid gap needs the gap scope; a layer showing another mode is offered (the review of 47a1815b, each failing first on it).

Runs: node tests/test-relink.mjs — 15 of 15; live on the copy: 39 exact, 4 offered; written 38, 1 left for the library, 0 errors; the audit after it: 43 unbound values to 5 (the 4 offered and the 1 left), no change introduced.

## P28 · Exact relinks: an unstyled text given its one text style

A screen holds a text with no style whose family, weight, size, line height, spacing and case are one library style's, a text one point off, and a text two styles match.

Pass: the first takes the style and reads back unchanged in look; the other two are offered with why, never styled. A look that moves puts the screen back.

Runs: node tests/test-relink-text.mjs. Not run on a real file.

## P29 · Exact relinks: a part from another library swapped for the official one

A screen holds a button from another library. The official library publishes a button of the same name and set.

Pass: it is swapped only when a clone shows the same after Figma's swap, its words, props and slot content kept. A different look, a second match or no match is offered with what differs. Without `--library`, the row says the step did not run.

Runs: node tests/test-relink-foreign.mjs, node tests/test-relink.mjs. Not run on a real file.

## P30 · One run, every step

An audit names a text row on one screen and an unbound value on another.

Pass: each screen runs only the steps its rows name, a part's swap before the values and texts under it; each row carries the audit's key; a screen that cannot be put back stops the run.

Runs: node tests/test-relink.mjs.

## P31 · Every layer the finder names comes back with a row

Three values, texts or parts on a screen, and one of: a write that misses, an import that hangs, a call out of time, a missing font, a layer gone, a step that throws, a part that never answers the finder. Source: the review of 1.15.0, 2026-12-21, and report 3357aa0a.

Pass: each layer is relinked or offered with why, in the dry run as in the write. The script's own count finds a step that returns fewer. What the screen set and the look does not show (a hidden layer's words, a prototype link) is offered. A screen the finder cannot read in the call's time is one row a step, to run again, and the screens before it keep theirs.

Runs: node tests/test-relink.mjs, node tests/test-relink-text.mjs, node tests/test-relink-foreign.mjs. Run on the drawn case file in Figma, 2026-12-22: each exact case relinked, the near foreign part too with its hand change kept, the others offered.

## P32 · Exact relinks: a detached frame replaced by its component's instance

A screen holds a button detached from the official library's component, with its own words. Another holds one with a changed colour, a hidden layer's own words, or a prototype link.

Pass: the first is replaced only when a clone shows the same, its place, words and sizing kept, and the frame goes last. The others are offered with why, the frame untouched. A key the library lacks, or a set's key with two equal variants, is offered, never matched by name. A read back that misses leaves the frame as it was. Any property of any layer that differs or cannot be read, hidden layers too, offers it. So does a comment, a text's link, a measurement or a dev resource on it, a layer of an unknown kind, or being fixed while its parent scrolls. A write with the comments unread replaces nothing. No wait falls while the frame is hidden.

Runs: node tests/test-relink-detached.mjs. Run on the drawn case file in Figma, 2026-12-22: the exact frame replaced, the near and unmatched ones offered.

## P33 · Near matches ranked, never picked

A relink run offers two paddings and a gap of 7 where the library has 4, 8 and 12, a text one pixel off a style, a colour near two variables, and a layer it could not read.

Pass: the three sevens are one group, nearest variable first, and equal ones share a rank. The text's first alternative differs in the size alone. A colour too far or of another alpha is no alternative. The unread layer is its own group, said as not ranked. Nothing is applied: the person is shown each group with "keep it as it is" beside the alternatives.

Runs: node tests/test-offers.mjs. Tried on the offered rows of a dry run on the drawn case file, 2026-12-22: 7 rows, 7 groups.

## P34 · A pick applied, held to what was offered

The person answers the group of sevens with the 8 variable, the text with a style, and another group with "keep". One layer is edited before the run.

Pass: each layer still showing what was ranked takes the pick, is read back and says `pick`. The kept ones are untouched and say so. The edited one is offered again with `refused`. A pick that is none of the alternatives, or one with no key, is refused before Figma is reached. A write that does not show the picked value is put back.

A frame or a part holding a kept layer is offered, never swapped. A pick whose layer is gone, or fixed since, is listed in `unused`. One on a layer not reached in time says that. Ranked again, a kept group still says "keep".

A layer kept is never replaced, even by one that looks the same.

Runs: node tests/test-picks.mjs, test-relink-detached.mjs and test-relink-foreign.mjs. Run in Figma on the drawn case file, 2026-12-22: three numbers and a text style applied. That run replaced a frame answered "keep"; the rule above came from it, and a second run left such a frame alone. A third run bound a fill of #ffebde to the nearest colour variable, #ffeadc, and read it back.

## P35 · A part from another library that differs, picked

Buttons from another library. The official one of the same name has wider padding, or lacks a property the screen set, or exists only in another size, or twice under one name. Source: "Leave screen repair perfect", 2026-12-22.

Pass: the wider one is offered with what differs, and picked it is written, read back equal to the clone, the words kept. The one that would lose what the screen set has no key and says what goes; a pick given by hand is refused. The nearest variants of the set come first, fewest unlike properties first. Two of one name are picked by key, never by name. A part changed since the pick is offered again, a difference past the eighth included. A write that shows anything else is swapped back. A library that does not answer leaves the pick standing. The words of a part with one text property go to the other's one, whatever each calls it; with two, none is guessed. A width that hugs those words is no loss.

Runs: node tests/test-relink-foreign.mjs, node tests/test-picks.mjs.

## P36 · A variable or text style from another library

Layers bound to another library's variables, and a text on its style. The official library has one of the same name with the same value, one with another value, or none. One variable sits in a gradient, one in parts of a text. Source: "Leave screen repair perfect", 2026-12-22.

Pass: the same name and value is swapped and read back. Another value is offered, the same-named one first, then the nearest. A pick is taken where the layer still shows what was ranked, an opacity among them. The gradient's and the text part's are offered, to change by hand. A write that shows anything else puts the old one back. Every layer the finder names has a row.

Runs: node tests/test-relink.mjs, node tests/test-relink-text.mjs. Run in Figma on the drawn case file, 2026-12-22: two numbers swapped, a colour and a text style picked.

## P37 · Screens moved to another library

A file whose screens use one library is moved to another with `--to-library`. Some parts, variables and styles show the same there, some differ under the same name, two share a name, and one has no match. Source: the ruling of 2026-12-13, `--to-library` as part of the repair.

Pass: every audited screen is looked at, one with no finding included. A difference with one official match of its name comes back already picked, and says it was filled in. Two of one name, a near variant and a refused answer are left to the person. A "keep" stands. Variables Figma will not list for the plan are known from the tokens given. Tokens of another library, a second `--library` and a missing key are refused before anything runs.

A part's words that would show in another place are a loss, and it is not picked. Tokens whose library nothing can tell are refused, not trusted.

Runs: node tests/test-offers.mjs, node tests/test-picks.mjs. Run in Figma on the drawn case file, 2026-12-22, a part of another library's among them.

## P38 · A detached frame that differs, picked

Frames detached from the official button. One has another colour, one has words the component has no property for, one has a hidden layer added. One came from a set where no variant looks the same, another where two do. Source: "Leave screen repair perfect", 2026-12-22.

Pass: the recoloured one is offered with its difference. Picked, it is planned in the dry run, then replaced, its words kept. The ones that would lose words or a layer have no key and say what goes; a pick given by hand is refused. A set's variants come with the fewest differences first, and each can be picked by its key. A frame changed since the pick is offered again. A write that shows anything else is undone, the frame back in its place. A library that does not answer leaves the pick standing. A wider component in an auto-layout parent may move, and is no miss.

Runs: node tests/test-relink-detached.mjs, node tests/test-relink-foreign.mjs, node tests/test-offers.mjs, node tests/test-picks.mjs. Run in Figma on the drawn case file, 2026-12-22: one picked and replaced, one that would lose a layer offered with no key.

## P39 · The go held to the dry run's list

A dry run plans one relink. Before the write, the library gains a variable that matches two more values. Two frames in one card are both picked, and the first makes the card wider. A pick's layer is not read before the call's time ends. Source: the independent review of the move, 2026-12-22.

Pass: `--write` without `--approved`, or with a repair's dry run, is refused. The write makes the listed relink and offers the two new matches, "not in the dry run the go was given on". A screen the dry run never listed is left alone. Both frames in the card are replaced. The pick not reached says to run again. Where a row has more than eight differences, a layer that would go is said first, moves and sizes last.

Runs: node tests/test-picks.mjs, node tests/test-relink.mjs, node tests/test-relink-text.mjs, node tests/test-relink-foreign.mjs, node tests/test-relink-detached.mjs. Run in Figma, 2026-12-22: the write without a dry run refused, the listed one made.

## P40 · What a run leaves out, and what the screen set while it ran

An audit could not judge one screen and left another out. A flag is given that the run would pass over, and the go of another file. During the run a font never loads, and the person edits a label. A part has two nested icons of one name, a property bound to a variable, and a text with OpenType figures. Source: the whole-work review of the screens repair, 2026-12-22.

Pass: the result names each screen not run, and why. The flags and the other file's go are refused with exit 2. The hung load is offered and leaves no clone. The edited label is left as the person wrote it. The bound property keeps its variable. The icons are not judged by name, and the text is offered with its features named. A write run saves one version before its first write, also when an older run left its state.

Runs: node tests/test-repair.mjs, node tests/test-relink.mjs, node tests/test-relink-foreign.mjs, node tests/test-relink-detached.mjs, node tests/test-relink-text.mjs, node tests/test-picks.mjs.

## P41 · [M] A missing fact is a gap — *executed in part* 2026-12-22
Fixture: the source `relink.js`, `relink-detached.js`, `relink-text.js`, `relink-foreign.js`, `repair.js` reads, with one fact it needs taken out.
Assert: the output names that fact in `unstated.gaps`, with no value written in its place, and the reply to the person names it.
Negative: a default, the nearest match or a neighbour's value stands where the fact was, or the reply calls the run whole.
Runs: node tests/test-relink.mjs — "…and it alone is a gap of the run: a value with two candidates is the person's to pick", "two of its name and neither can be imported: offered, and a gap saying why", "a mode of a collection nobody can read: the row stands, and the mode is a gap", "a value the design does not give: offered as not judged, never bound"; node tests/test-relink-detached.mjs — "a key the library lacks: offered, never matched by its name", "…and a gap of a dry run, which plans the frame all the same", "a look that cannot be read: not judged", "…and no gap of the run, whatever words the frame is named with"; node tests/test-relink-text.mjs — "…and is a gap of the run, its font never read", "same family, weight and size but another line height unit: unmatched and offered", "a property not there to judge: offered with the style, never exact"; node tests/test-relink-foreign.mjs — "what the screen set on a layer nobody can find: offered, and a gap of the run", "…and with that near name alone, no component", "a look that cannot be read: not judged, never taken as equal"; node tests/test-repair.mjs — "…a revert on a text styled in parts is left to a step by hand, nothing written", "a value the library does not give: a gap named in `unstated`, nothing written"
Not walked: the reply, which no script reads.

## P42 · [M] A write never lands in a library — *executed* 2026-12-23
Fixture: a go, and an approved dry run, each naming a file the project registers as its library, then its docs file, then its screens file; and an approval naming no file.
Assert: the library, the docs file, a branch of a library, a published library no project registers and the approval with no file are refused with exit 2, no service started and no script printed. The screens file goes on, and a dry run on the library still reads.
Negative: a script or a call is made for the library, or the project's own screens file is refused.
Runs: node ../../tools/component-contract/test-draw-target.mjs — "the screens repair's write is refused in a library", "…and in a branch of a library and a published library no project registers".

## P43 · [M] What can be read is read before it is called a gap — *executed* 2026-12-23
Fixture: a printed relink write whose approval names its file; a dry run where one step of a screen runs out of time; a collection Figma refuses, and one it never answers for.
Assert: the printed script holds the file's variable ids and comments. The late step is asked once more, alone, and its answer stands in place of the first, unless it read less and is late, failed or left the step again. Where Figma is gone by that second try, the run stops and the resume reads the screen again. Each unread collection says which of the two happened.
Negative: a third try, a write repeated, the first try's rows lost to a failed or poorer second, a layer Figma refused said to be gone, or a refused read given as an empty answer.
Runs: node tests/test-relink.mjs — "a printed write carries them, its file named by the go", "…each that is refused named, no stop and no empty answer in its place", "a dry run asks a late step once more, alone, its answer in place of the first", "…never a third time, and still said late", "…and a write is never repeated", "a layer Figma refused, one it never gave, one gone and one found on the screen are told apart", "a collection that cannot be read says whether Figma refused or did not answer".

## P44 · A file that is no JSON is named, with no stack — *executed* 2026-12-24
Fixture: `/dev/null` given to `offers.mjs` as the run and as the tokens: empty, as a run that failed leaves its file.
Assert: it exits 2, and its message names the file, the reason and what leaves one empty.
Negative: a stack trace, or an exit that says the run was read.
Runs: node tests/test-offers.mjs — "an empty file, as a run that failed leaves, is named as no JSON, with no stack".

## P45 · [M] No write without a version Figma named — *executed* 2026-12-24
Fixture: a repair and a relink told to write, in a file where Figma answers the save of a version with none.
Assert: the run is refused, saying Figma named no version and nothing was written; no screen's script is sent.
Negative: a screen is written with no version known to be saved.
Runs: node tests/test-repair.mjs — "…and where Figma names no version the write is refused, no screen touched"; node tests/test-relink.mjs — "…and one whose version Figma does not name is refused, nothing written".
