# The round trip's tests, stage 0

These tests say whether stage 0 of the round trip holds. Another hand wrote them first, before the tool, and saw them red (the round trip's plan: whoever builds does not judge). The builder meets their interface and never edits them, the case or the marks.

```sh
node tools/round-trip/exit.mjs              # the stage exit: 0 only when milestones 1 to 8 hold
node tools/round-trip/exit.mjs 2 button     # milestone 2 on the button, marks 2a to 2f
node tools/round-trip/exit.mjs 1 button     # milestone 1 on the button
node tools/round-trip/tests/test-judge.mjs  # the tests' own cases, on hand-made fakes
```

The first line says what holds; one line follows per mark or place. Exit 0 means it holds, 1 that it does not, 2 that the test could not run. A milestone with no written test does not hold, and says so. The alert has no test yet: it follows milestone 1's alert.

## The known button

`cases/go-button/` is the trials' known button, renamed and made up: the Go button, which places the Caret icon. It names no project, library or Figma file.

| File | What it holds |
|---|---|
| `start/` | the start: two contracts written by hand, the tokens with their resolver, and the icon map `icons.json` |
| `facts.json` | every fact of the two components, listed by the test's hand |
| `expected.json` | the author's answers from the author's page: 32 cases, light and dark, every look and its source |
| `plants.json` | the plants in the open: wrong rows, the scripted session, two guesses |

## The facts and the interface

The 102 facts, how each is read in both places, and the interface the builder must meet (verbs, exits, file shapes) are in [REFERENCE.md](REFERENCE.md).

## The marks of milestone 2

- **2a every fact has a home**: each fact of `facts.json` is in the tool's contract, as its `facts` verb lists it.
- **2b written to Figma's words and to CSS and read back the same, and the values hold in a browser and in Figma**: both sides read back the facts they hold, and every answer of `expected.json` holds on the readings milestone 1 takes of the taken contract (`m1-button.mjs`'s `readings`, judged by `judge.mjs`). It holds only when both parts hold.
- **2c a planted wrong row of the table is caught**: the tool refuses each planted row and names it.
- **2d no word belongs to one side alone**: no key, word or value of the contract is a CSS or Figma name only.
- **2e a person writes and edits a contract with the tool and is told what is wrong**: a scripted session.
- **2f a fact without its source stops the tool, and guesses the hand hides, on no list, are stopped too**: the whole start stops, not the one field (the plan's no-guess rule, rule 9), planted as a start with one fact's source removed. Kept apart: an unknown word in a hand-written contract is refused by its place, named, kept in the contract, and the rest goes round (rule 2, "in the contract or named"), planted as a start with one unknown field.

## Milestone 1

The tool takes `start/`, draws it into the scratch file, and makes React and a web component. Every answer is held exactly against the Figma layer's field and the browser's computed value (the plan: values are compared, not pictures). What is not compared says "not checked" and keeps the milestone from holding.

- React: the made `.tsx` is compiled, rendered by `react-dom/server` into a page, and read like the web component's page. Without React installed it says "not checked".
- Figma: reached by the route `tools/shared/figma-route.mjs` chooses, into the scratch file the project names.

## What the tests leave out

- The alert, and milestones 3 to 8.
- Behaviour beyond the root's element, type, spoken name and disabled state: the walk is milestone 6's.
- The widths of the hugging root and label, and where each box stands beyond the caret's side.
- The values of a hidden caret, and the ring layer's corners.
- In Figma: font fallbacks, the style and colour of a line 0 wide, a part's shrink and basis.
- Colour and type the root passes to the label may come back from Figma on either.
- The React leg of the tests' own cases (`test-judge.mjs`): React is not installed in the toolkit yet.
- Reading the real Figma file: written, never yet run on a drawing.
- A picture of each mode, the plan's second witness for a second mode: milestone 3's comparer owns it. Until it exists, m1 and m2 print "pictures: not checked" and never hold.

## Hidden material

Guesses and wrong rows on no list stay out of the repository, with the test's hand, in `~/Projects/temp/round-trip-new/s34-hidden/`. Without them, 2c and 2f say "not checked" and do not hold.

## Testing the tests

`test-judge.mjs` runs the comparisons on hand-made fakes. A sound Figma's words and a sound web component pass in silence. A wrong value, a dropped tie, a stray tie, a same-named icon with another key and a missing fact are each named.
