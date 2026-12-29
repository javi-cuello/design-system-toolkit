# The round trip's tests: the interface, in full

## The facts of the known button

102 facts in `facts.json`, and 32 cases in two modes in `expected.json`.

| Kind | Count | The facts |
|---|---|---|
| modes | 1 | mode: light by default, dark by `data-mode`, else `prefers-color-scheme: dark` |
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

- **A tie in a browser**: the custom property is moved, one token at a time, to a value no other token has, set where it is declared for that part (the nearest scope); the field ties to it only when it becomes exactly that value. Every field the case ties to the token follows, and no other field does. A token that points at another has both moved, one after the other. The declaration is read only to say why a red is red. In Figma, the tie is the id of the field's bound variable.
- **`A.align`**: the test's own mapping (`judge.mjs`'s `ALIGN`, from the CSS and Figma documents; nothing of the tool's table), written `<horizontal>, <vertical>`. `margin: auto` on a part is space between only between exactly two parts; among three or more it is named ("unmapped margin: auto among N parts"), not mapped. In CSS, the root's `justify-content` and `align-items`; in Figma, `primaryAxisAlignItems` and `counterAxisAlignItems`. A column swaps the axes, so its two places are swapped back. "stretch" is Figma start plus FILL on each part that has no size of its own. The parts' places are a second witness.
- **The icon, `C.icon`**: linked by key, never by name. `start/icons.json` maps each neutral name to its Figma component key and import path, and `expected.json` gives all three. In Figma, the key of the instance's main component; in code, the made file's one relative import, resolved to a file.
- **Dark mode**: switched by the token file's `mode` axis: `data-mode` on any element (the nearest counts), and the system setting only when the page chose nothing. Each browser leg reads system dark with no attribute, `data-mode="dark"` on a light system, and `data-mode="light"` on a dark system, and every run of a mode must agree. In Figma, the layer's own `resolvedVariableModes`, by collection and mode id, never climbed for by hand; its `explicitVariableModes` says whether the layer itself set it. The instance or a layer inside it may set one, and the nearest wins. Two cases stay apart: a mode that could not be read is "not read"; a mode nobody set is "not set, Figma resolves to <mode>", and is judged as that mode, so a dark run that forgot to set dark goes red as light (`judge.mjs`'s `figmaMode`). To probe: whether `resolvedVariableModes` lists a collection nobody set (an open Figma fact; until probed, a missing collection reads "not read").


## The interface the builder must meet

The tests run the tool's one entry, `round-trip.mjs` in `tools/round-trip/` (built by the builder, absent until then), with a verb, from the repository's root. Exit 0 means done, 1 a refusal, anything else a break. A refusal prints each fault on its own line: the file, the JSON pointer, why. Every verb takes `--table <file>` in place of `table.json`.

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

The files each verb writes, and their shapes, are in this page. `ROUND_TRIP_PROJECT` names the project whose settings give the scratch file. React, `react-dom` and `typescript` resolve from `tools/round-trip/`.



What the tests of [README.md](README.md) ask of the tool, file by file. The tests read nothing else of it.

## Running the tool

The tool's entry, `round-trip.mjs` in `tools/round-trip/` once built, with a verb, from the repository's root (`ROUND_TRIP_TOOL` points the tests at another script, for their own cases). Exit 0: done; 1: refused; anything else: broken. A refusal names each fault on a line of its own, `<file, relative to the folder given>: <JSON pointer>: <why>`. A question the tool asks in place of a refusal names its place the same way, and the verb exits 0. Every verb takes `--table <file>`, used in place of `tools/round-trip/table.json`.

## The tool's contract folder

Its form is the builder's (stage-0-m2-button.md step 3). The tests need two things of it: every fact is a JSON object holding a `value` and a non-empty `source`, and `check`, `write` and `make` refuse a folder where any fact lacks its source, naming the fact's place.

## `facts <dir>`

Prints `{"facts": [ ... ]}`: one entry per fact, with the keys of `cases/go-button/facts.json`'s entries (`kind`, `component`, `part`, `name`, `when`, `token`, `value`, `at`) and a `source`. A look gives `word`, the contract's own word, in place of `css`; the test translates it through the table. A tokened look gives `token`, the token's path (`step.wide`). `when` is `{"prop": {...}, "state": "..."}`, as the hand-written contract writes it.

## `table.json`

`{"rows": [ ... ]}`. Each row has `word`, `css` (a CSS property, or a list of them) and `figma` (a field of a Figma node, or a list of them), and whatever else the builder needs. `table` exits 1 on a wrong row, naming its `word`.

## Figma's words: `write --to figma` writes `<o>/figma.json`

The same shape the test's own reader gives of the real file, so one comparison serves both.

```json
{
  "variables": { "<name>": { "type": "COLOR", "modes": { "<mode>": "#rrggbb" } } },
  "sets": [ {
    "contract": "<contract id>", "name": "<set name>",
    "properties": { "<Figma name>": { "type": "VARIANT", "default": "…", "options": ["…"], "contract": "<option name, or state>" } },
    "variants": [ { "variant": { "<Figma name>": "<option>" }, "node": { "…": "a node, below" } } ]
  } ]
}
```

- A node: `{"name", "type", "part": "<part id>", "visible", "fields": {...}, "bound": {"<field>": "<variable>"}, "references": {"<field>": "<Figma property>"}, "main": "<contract id>", "children": [...]}`. `main` is an INSTANCE's component's contract; `references` is the plugin API's `componentPropertyReferences`.
- `fields` holds the plugin API's own fields, by their own names. A paint or an effect keeps the API's shape, its colour as hex, `"bound": "<variable>"` when tied.
- A variable's name is the token's path, its steps joined by `/` or `.`. A mode's name holds `light` or `dark`.
- The states are one VARIANT property whose `contract` is `state`; its options are the states' Figma names after the `=`.
- A boolean option is a BOOLEAN property, or a VARIANT one whose options are `true` and `false`.

## `make <dir> --out <o>` writes `<o>/made.json`

```json
{
  "tokens": { "<token path>": "--<custom property>" },
  "css": ["<stylesheet a page loads>"],
  "components": [ {
    "contract": "<id>",
    "react": { "file": "<.tsx>", "export": "<name>", "props": { "<option>": "<React prop, or children>" } },
    "wc": { "file": "<.js module>", "tag": "<tag>", "props": { "<option>": { "attribute": "<name>" } } }
  } ]
}
```

Every file is relative to `<o>`. A web component's prop is `{"attribute": "<name>"}` (a boolean by its presence), `{"property": "<name>"}` or `{"text": true}` (its text content). A `.tsx` may import a `.css` beside it, which the page then loads. `react`, `react-dom` and `typescript` resolve from `tools/round-trip/`: the test compiles each `.tsx` with TypeScript and renders it with `react-dom/server`. A web component's module defines its tag when imported.

## `draw <dir> --project <label> --out <o>` writes `<o>/drawn.json`

`{"file": "<file key>", "sets": [{"contract": "<id>", "node": "<the set's node id>"}]}`. The file must be the scratch file the project's settings name (`draw.scratch`). The test then reads those sets itself, through the route `tools/shared/figma-route.mjs` chooses, writing nothing.

## The parts in the browser

The test finds the parts as a person would: the root is the first `button` of the case, through shadow roots; the label is the element whose own text is the wording; the caret is the first `svg` inside the root, through shadow roots. It forces hover, press and focus with the browser's own forced states, on the root and the elements around it.

## The hidden plants

`~/Projects/temp/round-trip-new/s34-hidden/guesses.json` and `rows.json`, in the shapes of `plants.json`'s `guesses` and `rows`.

## How the marks are held

- The tool is given `scratchStart()`'s copy of `start/` (case.mjs), alone in the run's temp folder, never the case's folder, so `facts.json` and `expected.json` are out of its reach. 2a also takes a second start, `step.small` edited by the test to 7px, and F003 must follow.
- 2b reads `figma.json`'s keys against the test's own Plugin API field names (some must be there, no CSS name may be a key) and parses the CSS, which must declare the button's properties. 2d judges by the test's own CSS and Figma name lists, never the tool's table. 2c also hands the tool two sound tables, its rows reordered and one true row added, which it must take.
- The hidden plants count only when they are the ones `plants.json` names under `hidden`, each by its hash; otherwise 2c and 2f fail.

## What the tests leave out

- The alert, and milestones 3 to 8.
- Behaviour beyond the root's element, type, spoken name and disabled state: the walk is milestone 6's.
- Where each box stands beyond the caret's side.
- The values of a hidden caret, and the ring layer's corners.
- In Figma: font fallbacks, the style and colour of a line 0 wide, a part's shrink and basis.
- Colour and type the root passes to the label may come back from Figma on either.
- The React leg of the tests' own cases (`test-judge.mjs`): React is not installed in the toolkit yet.
- Reading the real Figma file: not written; the Figma reader owns it, starting with the scratch-file probe. Until then the Figma leg says "not checked" and never holds.
- A picture of each mode, the plan's second witness for a second mode: milestone 3's comparer owns it. Until it exists, m1 and m2 print "pictures: not checked" and never hold.

## Runs and hand-in

exit.mjs writes every run to the plan's `runs.tsv`: time, milestone, kind, commit, "handed in" or "own", exit code. `--handed-in` is the test's hand's alone, on a frozen commit; a dirty tree refuses it. It also writes to the plan's `tests.sha` one hash of `tests/`, `exit.mjs` and the shared modules the tests import (dotfiles aside), with the list of files it covers on the lines below it. Any later run whose files differ is red. A rewrite of `tests.sha` is the test's hand's act alone, committed in the plan repo with a `Hand:` line. A handed-in red with no `## S0-M<n>-<kind>` section in `misses.md` is printed as owed. Milestone 8's marks: at least 6 of 8 go round, 1 of 2 from each start, 3 of 4 alerts with the close button linked; its first line says "8a: N of 4 buttons …; 8b: M of 4 alerts …".
