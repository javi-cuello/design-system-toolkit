# The round trip's tests, stage 0

These tests say whether stage 0 of the round trip holds. Another hand wrote them first, before the tool, and saw them red (masterplan rule 10). The builder meets their interface and never edits them, the case or the marks.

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
| `start/` | the start: two contracts written by hand, and the tokens with their resolver |
| `facts.json` | every fact of the two components, listed by the test's hand |
| `expected.json` | the author's answers from the author's page: 32 cases, light and dark, every look and its source |
| `plants.json` | the plants in the open: wrong rows, the scripted session, two guesses |

## The facts

102 facts in `facts.json`, and 32 cases in two modes in `expected.json`.

| Kind | Count | The facts |
|---|---|---|
| modes | 1 | theme: light by default, dark under `prefers-color-scheme: dark` |
| token | 21 | 10 sizes (step, arc, text) and 11 colours with a light and a dark value (plate, words, ring) |
| component | 2 | the Go button, with its folder and description; the Caret icon |
| role | 2 | the button is a button of type submit; the caret has no role |
| option | 5 | wording (text, required, no default); weight (strong, calm); scale (s, m, l); caret (yes, no); disabled |
| state | 5 | rest, hover, press, focus, disabled (from the option), each with its Figma name |
| part | 5 | the button's root, label and icon; the caret's svg and its line |
| text | 1 | the label shows the wording |
| placed | 1 | the icon is a linked copy of the Caret icon: an instance, an import, its own tag |
| attribute | 8 | the caret's view box, fill, hidden state, path, stroke, width, caps and joins |
| event | 1 | advance, handed on when the root is pressed |
| unstated | 1 | the wording's default, which a person settles |
| look | 49 | every look of both contracts, with its part, its condition, its value and its token |

A look written with a token is tied to it: a bound variable in Figma, a `var()` in CSS. A plain look is tied to nothing, and a tie where none belongs is as wrong as one dropped. The caret's stroke follows the words' colour and its token. Towards its page, the root is a submit button whose spoken name is the wording, and the caret is hidden from assistive technology.

How a fact is read, in both places:

- **A tie in a browser**: the custom property is moved on the document's root, one at a time, and the computed field that moves with it follows it; Figma's tie is the field's bound variable.
- **`A.align`**: in CSS, the root's computed `justify-content` and `align-items`, joined by a comma; in Figma, the root's `primaryAxisAlignItems` and `counterAxisAlignItems`.
- **The icon, `C.icon`**: in Figma, the placed instance's main component key, named by the component whose key it is; in the web component, the tag of the custom element holding the caret's `svg`; in React, the one component the `.tsx` imports from a module beside it. `expected.json` gives a name (`CaretIcon`), so a tag is read in PascalCase (`caret-icon` is `CaretIcon`) and a Figma name without its spaces.
- **Dark mode**: in the browser, `prefers-color-scheme: dark` emulated (light: `light` emulated), as `facts.json`'s modes fact says; in Figma, the variable mode whose name holds `dark`, set on the drawn set.

## The marks of milestone 2

- **2a every fact has a home**: each fact of `facts.json` is in the tool's contract, as its `facts` verb lists it.
- **2b written to Figma's words and to CSS and read back the same, and the values hold in a browser and in Figma**: both sides read back the facts they hold, and every answer of `expected.json` holds on the readings milestone 1 takes of the taken contract (`m1-button.mjs`'s `readings`, judged by `judge.mjs`). It holds only when both parts hold.
- **2c a planted wrong row of the table is caught**: the tool refuses each planted row and names it.
- **2d no word belongs to one side alone**: no key, word or value of the contract is a CSS or Figma name only.
- **2e a person writes and edits a contract with the tool and is told what is wrong**: a scripted session.
- **2f a fact without its source stops the tool, and guesses the hand hides, on no list, are stopped too**.

## Milestone 1

The tool takes `start/`, draws it into the scratch file and makes React and a web component. Every answer is held exactly against the Figma layer's field and the browser's computed value, each tie against its variable or custom property (rule 17). What is not compared says "not checked", never right, and keeps the milestone from holding (rule 4). The React leg compiles the made `.tsx` with TypeScript, renders it with `react-dom/server` into a page and reads that page as the web component's is read; where React or TypeScript do not resolve from `tools/round-trip/`, it says "not checked: React not installed". Figma is reached by the route `tools/shared/figma-route.mjs` chooses, into the scratch file the project names.

## What the tests leave out

- The alert, and milestones 3 to 8.
- Behaviour beyond the root's element, type, spoken name and disabled state: the walk is milestone 6's.
- The widths of the hugging root and label, and where each box stands beyond the caret's side.
- The values of a hidden caret, and the ring layer's corners.
- In Figma: font fallbacks, the style and colour of a line 0 wide, a part's shrink and basis.
- Colour and type the root passes to the label may come back from Figma on either.
- The React leg of the tests' own cases (`test-judge.mjs`): React is not installed in the toolkit yet.
- Reading the real Figma file: written, never yet run on a drawing.

## The interface the builder must meet

The tests run `node tools/round-trip/round-trip.mjs <verb>` from the repository's root. Exit 0 means done, 1 a refusal, anything else a break. A refusal prints each fault on its own line: the file, the JSON pointer, why. Every verb takes `--table <file>` in place of `table.json`.

| Verb | What it does |
|---|---|
| `take <hand> --out <dir>` | takes a hand-written start into the tool's contract folder, or refuses |
| `check <dir>` | checks a contract folder |
| `facts <dir>` | lists its facts as JSON |
| `write <dir> --to figma or css --out <o>` | writes Figma's words, or CSS |
| `read <o> --from figma or css --out <dir>` | reads either back |
| `make <dir> --out <o>` | makes React and the web component |
| `draw <dir> --project <label> --out <o>` | draws into the project's scratch file |
| `table` | checks the table, naming each wrong row |

The files each verb writes, and their shapes, are in [REFERENCE.md](REFERENCE.md). `ROUND_TRIP_PROJECT` names the project whose settings give the scratch file. React, `react-dom` and `typescript` resolve from `tools/round-trip/`.

## Hidden material

Guesses and wrong rows on no list stay out of the repository, with the test's hand, in `~/Projects/temp/round-trip-new/s34-hidden/`. Without them, 2c and 2f say "not checked" and do not hold.

## Testing the tests

`test-judge.mjs` runs the comparisons on hand-made fakes. A sound Figma's words and a sound web component pass in silence. A wrong value, a dropped tie, a stray tie, a wrong row and a missing fact are each named.
