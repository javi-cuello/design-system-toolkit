# The round trip's tests: the interface, in full

What the tests of [README.md](README.md) ask of the tool, file by file. The tests read nothing else of it.

## Running the tool

`node tools/round-trip/round-trip.mjs <verb> …`, from the repository's root (`ROUND_TRIP_TOOL` points the tests at another script, for their own cases). Exit 0: done; 1: refused; anything else: broken. A refusal names each fault on a line of its own, `<file, relative to the folder given>: <JSON pointer>: <why>`. A question the tool asks in place of a refusal names its place the same way, and the verb exits 0. Every verb takes `--table <file>`, used in place of `tools/round-trip/table.json`.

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
