# The round trip's tests, stage 0

These tests say whether stage 0 of the round trip holds. Another hand wrote them before the tool and saw them red (the round trip's plan: whoever builds does not judge). The builder meets their interface and never edits them, the case or the marks.

```sh
node tools/round-trip/exit.mjs              # the stage exit: 0 only when milestones 1 to 7 hold for both kinds and 8 holds
node tools/round-trip/exit.mjs 8            # milestone 8, one joint test (tests/m8.mjs) over 8a and 8b
node tools/round-trip/exit.mjs 2 button     # milestone 2 on the button, marks 2a to 2f
node tools/round-trip/exit.mjs 1 button     # milestone 1 on the button
node tools/round-trip/tests/test-judge.mjs  # the tests' own cases, on hand-made fakes
node tools/round-trip/tests/test-sound.mjs  # m1 and m2 run whole on a stand-in tool, sound and with a fault planted
node tools/round-trip/tests/rules.mjs      # enforced.md's rows 1, 3, 9, 10, 21, read from the tool's files and git
node tools/round-trip/tests/test-rules.mjs # rules.mjs on fake tools, a breach of each planted
node tools/round-trip/tests/test-runtime.mjs # the rules beside milestone 2's marks, each planted
```

The first line says what holds, then one line per mark or place. Exit 0 means it holds, 1 that it does not, 2 that it could not run. A milestone with no written test does not hold. The alert has no test yet: it follows milestone 1's alert.

Milestone 8 is one test, since its yes is joint: buttons and alerts are counted together (stage-0.md, Milestone 8). The stage exit's first line is read from it. How each run is logged, and what `--handed-in` does, is in [REFERENCE.md](REFERENCE.md#runs-and-hand-in).

## The known button

`cases/go-button/` is the trials' known button, made up: the Go button, placing the Caret icon. It names no project, library or Figma file.

| File | What it holds |
|---|---|
| `start/` | the start: two contracts written by hand, the tokens with their resolver, and the icon map `icons.json` |
| `facts.json` | every fact of the two components, listed by the test's hand |
| `expected.json` | the author's answers from the author's page: 32 cases, light and dark, every look and its source |
| `plants.json` | the plants in the open: wrong rows, the scripted session, two guesses |

## The facts and the interface

The 103 facts, how each is read in both places, and the interface the builder must meet (verbs, exits, file shapes) are in [REFERENCE.md](REFERENCE.md).

## The marks of milestone 2

- **2a every fact has a home**: each fact of `facts.json` is in the tool's contract, as its `facts` verb lists it.
- **2b written to Figma's words and to CSS, read back the same, values holding**: each side reads back what it can hold. Each fact it cannot hold is a loss named at its home. Every answer of `expected.json` holds on milestone 1's readings of the taken contract.
- **2c a planted wrong row of the table is caught**: the tool refuses each planted row and names it.
- **2d every word pairs with a Figma field by a measured round trip or is a named loss**: each word of the tool's table pairs with a Figma field by the Figma round trip 2b measures, or is a loss named at its home. A word is never refused for being spelled as one side's name: the words are CSS's own logical longhands, from @webref/css (the person's ruling, 2026-12-31). Left-to-right horizontal is the one writing mode.
- **2e a person writes and edits a contract with the tool and is told what is wrong**: a scripted session.
- **2f a fact without its source stops the tool**: the whole start stops, not the one field (the masterplan's no-guess rule). Guesses the hand hides, on no list, are stopped too. Planted as a start missing one fact's source. Kept apart: an unknown word in a hand-written contract is refused by its place and named. It stays, and the rest goes round (the masterplan's "in the contract or named").
- decides: whether the contract holds the button's every fact both ways, so milestone 1 may build on it. A no counts a miss.
- time: 0.03 s, measured 2026-12-29 with no tool yet (it stops at the plan's rules). The tool's runs are not timed yet.
- How the tool is kept from the answers, and how 2b, 2c and 2d are held: [REFERENCE.md](REFERENCE.md#how-the-marks-are-held).
- leaves out: the alert; React's leg of test-judge.mjs; pictures (milestone 3's); the hidden plants (2c and 2f say "not checked" without them).

## Milestone 1

The tool draws the start into the scratch file and makes React and a web component. Each answer is held exactly against the Figma field and the browser's computed value. What is not compared says "not checked", and the milestone does not hold.

- React: the made `.tsx` is compiled, rendered by `react-dom/server` into a page, and read like the web component's page. A React warning fails the leg. Without React installed it says "not checked".
- decides: whether the button stands right in Figma, React and the web component from its contract alone. Yes opens milestone 3; no counts a miss.
- time: 0.03 s, measured 2026-12-29 with no tool yet (it stops before drawing). A run with the tool, Figma and a browser is not timed yet.
- leaves out: behaviour beyond the root's element, type, spoken name and disabled state; a hidden caret's values; Figma's font fallbacks; pictures of each mode.
- Figma: reached by the route `tools/shared/figma-route.mjs` chooses, into the scratch file the project names.

## What the tests leave out

The list, and any owner the plan states, is in [REFERENCE.md](REFERENCE.md#what-the-tests-leave-out).

## Hidden material

Guesses and wrong rows on no list stay out of the repository, with the test's hand, in `~/Projects/temp/round-trip-new/s34-hidden/`. Without them, 2c and 2f say "not checked".

Any agent here can read that folder. The builder's brief hides it, held by exit.mjs's source scan, which reds a tool naming the answers, and by a reviewer reading by lot.

## Testing the tests

`test-judge.mjs` runs the comparisons on hand-made fakes: sound ones pass silently, each planted fault named. In `test-sound.mjs`, m1 and m2 run whole on a stand-in tool, sound and with a fault planted. What each holds is in [REFERENCE.md](REFERENCE.md#testing-the-tests).
