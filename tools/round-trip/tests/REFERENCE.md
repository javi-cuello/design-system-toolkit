# The round trip's tests: the interface, in full

## The facts of the known button

103 facts in `facts.json`, and 32 cases in two modes in `expected.json`.

| Kind | Count | The facts |
|---|---|---|
| modes | 1 | mode: light by default, dark by `data-mode`, else `prefers-color-scheme: dark`; in dark, the page's `color-scheme` is dark (the resolver's `colorScheme`, report fc9f6da5) |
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
| spoken | 1 | the root's spoken name is the wording |
| unstated | 1 | the wording's default, which a person settles |
| look | 49 | every look of both contracts, with its part, its condition, its value and its token |

A look written with a token is tied to it: a bound variable in Figma, a `var()` in CSS. A plain look is tied to nothing, and a tie where none belongs is as wrong as one dropped. The caret's stroke follows the words' colour and its token. Towards its page, the root is a submit button whose spoken name is the wording, and the caret is hidden from assistive technology.

How a fact is read, in both places:

- **A tie in a browser**: the custom property is moved, one token at a time, to a value no other token has, set where it is declared for that part (the nearest scope); the field ties to it only when it becomes exactly that value. Every field the case ties to the token follows, and no other field does. A token that points at another has both moved, one after the other. The declaration is read only to say why a red is red. In Figma, the tie is the id of the field's bound variable.
- **`A.align`**: the test's own mapping (`judge.mjs`'s `ALIGN`, from the CSS and Figma documents; nothing of the tool's table), written `<horizontal>, <vertical>`. `margin: auto` on a part is space between only between exactly two parts; among three or more it is named ("unmapped margin: auto among N parts"), not mapped. In CSS, the root's `justify-content` and `align-items`; in Figma, `primaryAxisAlignItems` and `counterAxisAlignItems`. A column swaps the axes, so its two places are swapped back. "stretch" is Figma start plus FILL on each part that has no size of its own. The parts' places are a second witness.
- **The icon, `C.icon`**: linked by a stated tie, never by name. `start/icons.json` maps each neutral name to the id of the contract the icon is made from (`contract`, the tie: a file or a component named alike ties nothing) and its import path, and `expected.json` gives all three (report 276870b9). The icon is drawn from its own contract, so the start holds no Figma key: Figma assigns a component's key when it is made (`assigned` below), and a key read from the scratch file would tie the case to whatever that file holds today (report 029cc500). In Figma, the instance's main component is the one drawn for that contract (the set `drawn.json` names for it; in `figma.json`, the node's `main`); in code, the made file's one relative import, resolved to a file.
- **Dark mode**: switched by the token file's `mode` axis: `data-mode` on any element (the nearest counts), and the system setting only when the page chose nothing. Each browser leg reads system dark with no attribute, `data-mode="dark"` on a light system, and `data-mode="light"` on a dark system, and every run of a mode must agree. In Figma, the layer's own `resolvedVariableModes`, by collection and mode id, never climbed for by hand; its `explicitVariableModes` says whether the layer itself set it. The instance or a layer inside it may set one, and the nearest wins. Two cases stay apart: a mode that could not be read is "not read"; a mode nobody set is "not set, Figma resolves to <mode>", and is judged as that mode, so a dark run that forgot to set dark goes red as light (`judge.mjs`'s `figmaMode`). To probe: whether `resolvedVariableModes` lists a collection nobody set (an open Figma fact; until probed, a missing collection reads "not read").


## The interface the builder must meet

The tests run the tool's one entry, `round-trip.mjs` in `tools/round-trip/` (built by the builder, absent until then; `ROUND_TRIP_TOOL` points the tests at another script, for their own cases), with a verb, from the run's own temp folder (`RUN` in `case.mjs`), never from the repository's root: that folder holds the copies the tests hand the tool, a path into it is passed relative to it, and no argument or variable the tool is given names `tests/` (README.md, Hidden material). The tool finds its own files, such as `table.json`, beside itself, not in the folder it runs in. Exit 0 means done, 1 a refusal, anything else a break. A refusal names each fault on a line of its own, `<file, relative to the folder given>: <JSON pointer>: <why>`. A question the tool asks in place of a refusal names its place the same way, and the verb exits 0. Every verb takes `--table <file>`, used in place of `table.json` beside the tool (`tools/round-trip/table.json`; the tests read that default from the folder of the tool they run, `TOOL_DIR` in `case.mjs`). JSON the tool prints is read from its stdout alone; stderr is kept only to quote in a message.

| Verb | What it does |
|---|---|
| `take <hand> --out <dir>` | takes a hand-written start into the tool's contract folder, or refuses |
| `check <dir>` | checks a contract folder |
| `facts <dir>` | lists its facts as JSON |
| `write <dir> --to figma or css --out <o>` | writes Figma's words, or CSS |
| `read <o> --from figma or css --out <dir>` | reads either back: the contract it reads, and beside it `losses.json`, `{"unstated": {"gaps": [{"at", "kind", "why"}]}}` (toolkit-standard §D 15's shape), one gap for each fact the side cannot hold, whole or in part: `at` its home, as `facts` lists it in the contract written, beside its `kind` |
| `make <dir> --out <o>` | makes React and the web component |
| `draw <dir> --project <label> --out <o>` | draws into the project's scratch file |
| `table` | checks the table, naming each wrong row |

The files each verb writes, and their shapes, are in this page. `ROUND_TRIP_PROJECT` names the project whose settings give the scratch file. React, `react-dom` and `typescript` resolve from `tools/round-trip/`.

## The tool's files

What the tests of [README.md](README.md) ask of the tool, file by file. The tests read nothing else of it.

### The tool's contract folder

Its form is the builder's (stage-0-m2-button.md step 3). The tests need two things of it: every fact is a JSON object holding a `value` and a non-empty `source`, and `check`, `write` and `make` refuse a folder where any fact lacks its source, naming the fact's place.

The hand-written start is in the same form: each fact in `start/contracts/` is `{ "value": …, "source": "…" }`, its source the hand's own decision or drawing (an icon's paths and attributes, drawn by the hand), a token file or a published list, and in the scripted session's contract the person's answer or edit. One rule says which is which, the same at every depth: a value someone decided about the component is a fact, and wrapped; a value that only names a place for facts, or annotates one, stays bare. Bare are only these: the file's `form`; the contract's `id` and a part's `id`, which name it; a look's `part` and `when`, which say where its `set` applies; a look's `untokened`, `kind.confirmed` and `unstated`, which annotate. An id given as a value elsewhere states a relation, so it is a fact: a part's `parent`, `placed.component`, and each entry of `kind.parts`, which says which part is the kind's element. A key is never a fact of its own; an object that holds no `value` is a container, and every value under it follows the same rule. No contract holds `modes`: light and dark are switched by the token file, not by each contract (stage-0.md), its axis `mode` in `tokens/tokens.resolver.json`, the source of the modes fact (F001). Everything the resolver's `dev.roundtrip` extension says of the axis is part of that fact: the attribute, each mode's media query (`dark`) and each mode's `color-scheme` (`colorScheme`, a page's own setting, CSS Color Adjustment Level 1), so none is read and dropped unsaid. A list in each contract would be a second owner of that fact, and the one the start held, `["theme"]`, named an axis no file has; the scripted session's contract leaves it out for the same reason. The tokens keep DTCG's form, their file and place their source. `take` refuses a start where a fact lacks its source, naming its place, and writes no contract; a word beside `value` and `source` is named by its place and kept.

### `facts <dir>`

Prints `{"facts": [ ... ]}`: one entry per fact, with the keys of `cases/go-button/facts.json`'s entries (`kind`, `component`, `part`, `name`, `when`, `token`, `value`, `at`) a `source`, and `home`, the fact's place in the contract folder, `<file>#<JSON pointer>` (RFC 6901 §6), the file relative to the folder, naming the object that holds its value and source. 2a holds every home to a fact of the folder, and 2b matches each lost fact to the loss at its home. A look gives `word`, the contract's own word, in place of `css`; the test translates it through the table. A tokened look gives `token`, the token's path (`step.wide`). `when` is `{"prop": {...}, "state": "..."}`, as the hand-written contract writes it.

### `table.json`

`{"rows": [ ... ]}`. Each row has `word`, `css` (a CSS property, or a list of them) and `figma` (a field of a Figma node, or a list of them), `html` where it carries the button's role, a state or an attribute (a name, or a list of them), and whatever else the builder needs. `table` exits 1 on a wrong row, naming its `word`.

### `losses.json` and the lists of what each side can do

`tools/round-trip/losses.json`: `{"losses": [{"list", "name", "why"}], "out": [{"list", "name", "why"}]}`. `list` is `figma`, `css` or `button`. A loss is what the round trip cannot carry; `out` is what it leaves out on purpose.

Each `why` reads `<kind>: <words>`: the words are three or more and no placeholder (`TODO`, `TBD`, `n/a`, `none`, `later`, `?`). A loss may name any kind. An entry in `out` names one of these:

| Kind | Left out because |
|---|---|
| `computed` | its side derives it from other entries |
| `editor` | it is the editor's state, not the design's |
| `placement` | it says where the component sits on a page or canvas |
| `deprecated` | its source marks it deprecated |
| `another kind` | it belongs to a component kind other than this one |
| `assigned` | Figma assigns it as its own bookkeeping, not a design fact (`id`, `key`, `remote`, `removed`, `detachedInfo`; `type` is the layer's kind, NodeType in the plugin typings, so not this) |

Milestone 2 holds the tool to three lists, read when the test runs (`capabilities.mjs`): Figma's, the properties of FrameNode, ComponentNode, ComponentSetNode, InstanceNode and TextNode and their mixins, from the toolkit's `tools/component-contract/figma-nodes.json` (made from `@figma/plugin-typings` by `offline-figma.mjs --node-sets`, its version in its `typings` field); the browser's, the property names Chrome computes on a blank page's root; the button's, its role and its states and properties as the vendored aria-query gives them (`tools/ui-check/vendor/aria-roles.json`, through `kb-facts.mjs`) and the button element's own attributes from the vendored `html-names.json` (through `web-names.mjs`). Milestone 2 prints a `capabilities:` line with each count and the versions read: each name is held by a row of the table (its `figma`, `css` or `html`), named in `losses`, or named in `out`; one that is none of these, or whose `why` breaks the form above, is named and the line fails. A row no look of the contract uses is measured by no round trip, so it holds its names here only when every Figma field it names is a node field of `figma-nodes.json` (any node type) and every CSS property is in the browser's list; 2b and 2d never read it. When `figma-nodes.json` is missing or Chrome cannot start, the line is "not checked", never a pass.

### Figma's words: `write --to figma` writes `<o>/figma.json`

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

### `make <dir> --out <o>` writes `<o>/made.json`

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

Every file is relative to `<o>`. A web component's prop is `{"attribute": "<name>"}` (a boolean by its presence), `{"property": "<name>"}` or `{"text": true}` (its text content). A `.tsx` may import a `.css` beside it, which the page then loads. `react`, `react-dom` and `typescript` resolve from `tools/round-trip/`: the test compiles each `.tsx` with TypeScript and renders it with `react-dom/server`, and a warning React prints (`console.error`) while the file loads or renders fails the React leg, named; under `NODE_ENV=production`, where React prints none, the leg is "not checked". A web component's module defines its tag when imported.

### `draw <dir> --project <label> --out <o>` writes `<o>/drawn.json`

`{"file": "<file key>", "sets": [{"contract": "<id>", "node": "<the set's node id>"}]}`. The file must be the scratch file the project's settings name (`draw.scratch`). The test then reads those sets itself, through the route `tools/shared/figma-route.mjs` chooses, writing nothing.

## The parts in the browser

The test finds the parts as a person would, by no element name of its own: the root is the first element the component renders in the page's form, a custom element's own root taken from its shadow root or its children, and its element, role, spoken name and disabled state are held to what the facts say of the root (its part, role, spoken and disabled state facts); the label is the element whose own text is the wording; the caret is the first `svg` inside the root, through shadow roots, and a placed part whose root the facts hide from assistive tech is the first element of its root's element inside the root. It forces hover, press and focus with the browser's own forced states, on the root and the elements around it (light DOM only).

## The hidden plants

`~/Projects/temp/round-trip-new/s34-hidden/guesses.json` and `rows.json`, in the shapes of `plants.json`'s `guesses` and `rows`.

## How the marks are held

- The tool is given `scratchStart()`'s copy of `start/` (case.mjs), alone in the run's temp folder, never the case's folder, so `facts.json` and `expected.json` are out of its reach. 2a also takes a second start, `step.small` edited by the test to 7px, and F003 must follow.
- 2b reads `figma.json`'s keys against the test's own Plugin API field names (some must be there, no CSS name may be a key) and parses the CSS, which must declare the button's properties.
- 2b compares a read-back as its side can hold it, by the test's own ruling (`m2-button.mjs`'s `LACKS` and `heldBy`), never the tool's list. A side lacks a kind, or a field of one, only where its own primary source has no field for it, and each entry cites it: the plugin typings' line, a CSS spec's section, mdn-data's properties for an svg's presentation attributes. Where that source has an owner in the repo (`figma-nodes.json`, `css-properties.json`) the ruling reads it, and 2b fails when the owner gains a field the ruling says is missing. A kind a side holds nothing of (in Figma: role, spoken name, event; in CSS: all but tokens, modes, states, attributes that are properties, and looks) is not compared; a field a side has no place for is taken off both before they are compared (in Figma: a part's element, a state's own name, selector and `from`, its `by` where no Reaction trigger expresses it (a focus, the caller), a text option's `required` and whether its one string was a sample, the modes' attribute, media query and colour scheme, an attribute that is neither a property nor viewBox, display's `inline-`, a 0 written without its px; in CSS: a state's name, Figma name, `by` and `from`, the modes' name, a token's collection, a yes-or-no as its word). In Figma a field of a fact's name is not enough: the field must take the value (`TAKES`), and a look's CSS property is read from the case's `facts.json`, matched by component, part, options and value, never from the tool's table. `TAKES` reads three things: a code file is lost when it is named with no url (a DevResource is taken by its url; the probe is a node field in `figma-nodes.json` named for one); currentColor or a CSS-wide keyword is lost only on a property that is a paint (mdn-data's `properties.json` gives its syntax as `<color>` or `<paint>`), and only while `figma-nodes.json`'s `SolidPaint` and `RGB` have no field that inherits, so on any other property (opacity: initial) it is held as written; an outline or its offset is lost while `figma-nodes.json` has no node field for an outline or a stroke offset and no `strokeAlign` value that sets a stroke apart. A look that only repeats what fewer of a variant's options give is lost too. Each loss is named at its home. What the tests leave out in Figma (below) is taken off both sides first, unjudged, and nothing beyond it: a font list by its first family, flex by its grow, and a line's style and colour only where the width that applies to the same part is 0 on every side. A look under a state is compared by the state's Figma name, or its selector. Every fact so lost must be named in the read's `losses.json` by its home and kind; a loss of a kind covers no fact whose home it does not name (report 096d4a1e). Everything else must come back the same: in Figma a note for a person (an Annotation), who enters a hover or press state (a Reaction's ON_HOVER or ON_PRESS trigger), a code file by its url (a DevResource), a text option's default or sample (its defaultValue), a px dimension token; in CSS a token's path and type (a custom property's name, `@property`), a look on the root part (report 3a8470b9). 2d reads the tool's table and 2b's Figma round trip (`m2-button.mjs`'s `unpairedWords`), and judges only the words the contract's looks use, each by its row (`judgedRows`): a word the table has no row for is judged as a row naming no field, and a row no look uses is not 2d's (only the capabilities line reads it, for its names being real). Each field a judged row names must be a node field of `figma-nodes.json`. Each Figma field the table names is moved alone, in a copy of what `write --to figma` wrote, to a value no other field is given, and read back (`moveField`, `movedLooks`); a look moves with each field whose move changed its read-back. A node's reference for the field (`references.<field>`) is moved alone in another copy, pointed at the set's first other property of the same type whose `default` differs, and a look moves with the field when, after that move, a look whose condition names the property the reference followed comes back the same under that condition naming the new property (by their contract options) and no longer under the old, and any other look changes to the very look read from a third copy where those nodes hold the new property's default in their own field and no reference, so a look carried by a reference pairs only through it, and never by vanishing or changing to anything else. Where a node's reference has no property of another default to move to, nothing is dropped and the field counts as one the test cannot move (report 8ddffaa0). A row holds when every look of its word that comes back the same moves with a field the row names, or is a loss named at the look's home. A look that comes back changed, a loss not named at its home, a row naming no field whose look came back, a look that moves with another field or none, and a look that comes back while its word has no row each fail it. A look the tests leave out in Figma (below) is unjudged, so a word whose every look is left out is not judged. No word is refused for how it is spelled (the person's ruling of 2026-12-31). 2d does not check that a word is a CSS longhand. It does check each row's side and axis: headless Chrome reads, in left-to-right horizontal-tb, the physical sides and axes each CSS property of a row moves (`physicalSides`). A Figma field's side is read from its name (`whereOf`: Left, Right, Top or Bottom), so padding-inline-start pairs with paddingLeft and never paddingRight. Its axis is never read from its name: the browser measures the width or height moved by the CSS property paired with the field by its name (`fieldWhere`: minWidth's min-width moves width, lineHeight's line-height none). A property the browser could not measure, the row's or a field's, fails the row as not measured. No other writing mode is measured. Of a row naming a field the test cannot move in `figma.json`, only the looks no measured field moves are excused, and the row reads "not checked", never passing (report 8ddffaa0); a look that moves with another field still fails it. 2c also hands the tool two sound tables, its rows reordered and one true row added, which it must take.
- The hidden plants count only when they are the ones `plants.json` names under `hidden`, each by its hash; otherwise 2c and 2f fail.

## Beside the marks

m2-button.mjs also prints the masterplan's runtime rules that fall due at milestone 2 (`runtime.mjs`). Its exit is judged from every line it prints: one that fails or is not checked, a mark or a line beside the marks, makes it 1.

- **the plan's rule on what a component does towards its page**: `facts.json` lists the event, the form (the submit role), the spoken name and the attributes, so 2a looks for each. Its plants take a fact out of `facts.json`, not out of the tool's output: they prove the list names all four and that 2a would look for each, not that the tool writes them. That waits for the tool, when 2a reads its output.
- **the plan's rule of the same bytes and the budgets**: the start is taken twice and the two folders compared byte for byte; every run of the tool is timed and printed, and one over its budget (1 s, a draw 10 s) is red.
- **the plan's rule that a limit is a thing to get past**: the questions a run asks (lines naming a place in a run that exits 0) are counted and printed beside the last count, kept in the plan's `questions.tsv`, and more than the last time is red. The count is kept only when exit.mjs runs the test: it passes a nonce in `ROUND_TRIP_KEEP_QUESTIONS` and writes the same nonce to `keep-questions-<its pid>.nonce` in the plan folder for that run alone, so a value set by hand keeps nothing. Each row of the plan's `limits.md` names its next try, and has an owner in the plan's `attached/later-owners.md`: a row with source `limits` whose row cell is the limit's From cell. The old plan's stage numbers in `limits.md` are not read.
- **the plan's rule that the original is the judge**: a run with Figma shut is "not checked" and never ready; the picture step is milestone 3's, so m1 and m2 say "pictures: not checked" until it exists.
- `test-runtime.mjs` plants a case for each of these and must name it.

## What the tests leave out

- The alert, and milestones 3 to 8.
- Behaviour beyond the root's element, type, spoken name and disabled state: the walk is milestone 6's.
- Where each box stands beyond the caret's side. Owner: not stated in the plan. Reason: not stated in the plan; milestone 1's first half asks that the button "stands right in all places" (stage-0.md, the milestones' table, row 1) and milestone 3's comparer compares values (row 3), but neither names box places.
- The values of a hidden caret, and the ring layer's corners. Owner: not stated in the plan. Reason: not stated in the plan; of the ring, stage-0-m2-button.md's reading takes only its size and a slanted gradient, from Figma's laid-out size (exception 3), and lists the ring's radius among what the trials' drawer invented.
- In Figma: font fallbacks, the style and colour of a line 0 wide, a part's shrink and basis. Owner: not stated in the plan. Reason: not stated in the plan; of fonts, stage-0-m2-button.md lists "a font settle" among what the trials' drawer invented.
- Colour and type the root passes to the label may come back from Figma on either. Owner: not stated in the plan. Reason: not stated in the plan.
- The React leg of the tests' own cases (`test-judge.mjs`): React is not installed in the toolkit yet.
- Reading the real Figma file: not written; the Figma reader owns it, starting with the scratch-file probe. Until then the Figma leg says "not checked" and never holds.
- In rules.mjs: a library's name (no list of them may stand in this public repository) and whether a mend's commit names a second case (enforced.md's row 9 asks both); a tool file's first commit is judged against `tests/m2-button.mjs`'s alone, the first test of stage 0's order, never against the test of the milestone the file serves, which no file says (enforced.md's row 10); a correction kept as a value is seen only on a value read through the name `contract` (enforced.md's row 3).
- A picture of each mode, the plan's second witness for a second mode: milestone 3's comparer owns it. Until it exists, m1 and m2 print "pictures: not checked" and never hold. rules.mjs's the rule that no picture decides refuses any picture in what decides; when the comparer takes its pictures, the test's hand remakes that check so a picture may add a red and never take one away.
- In rules.mjs, a row of the table that rests on what Figma or the browser does without declaring an exception is not seen (the second line of the rule that a table row cites a fact): only a declared exception is known to rest on a side's behaviour.
- A button drawn as a plain box: m1-button.mjs reads the coded root's element and its disabled state (`accessFaults`, the rule against a box that only looks right), not the drawn root's node type or its variant, since the Figma leg reads nothing yet; until it does, that leg never holds, so a plain box drawn cannot pass, and the reading of the drawn root is owed with it.

## The tool's files, for rules.mjs

The tool is every file under `tools/round-trip/` save `tests/`, `exit.mjs` and prose (`.md`). `node_modules` at its root is where its packages are installed, not its code, and is not read; a `node_modules` folder anywhere else, or a link to a folder, would hide code from the rules and the scan for the answers, so each is red (`tree` in `outside.mjs`, the one walk of both). So is an import by path that lands inside `tools/round-trip/` on a file the walk does not read (the root's `node_modules`, a dot folder, `tests/`, a file not there); a package's bare name is enforced.md's row 21's to judge. Its first folder says its role: `read/` holds the readers, `write/` the writers, `draw/` the drawer; any other file is neither. A writer or the drawer takes the contract alone, so nothing it imports, through the tool's own files, is under `read/` (enforced.md's row 1) or asks a browser (enforced.md's row 3). An exception of translate-not-measure.md §3 is named in the code as `exception <n>`, 1 to 3. The tool imports only node's built-ins, `tools/shared/` and `tools/round-trip/`, never the paused old tool or another of the toolkit's folders, and names every module it imports in a literal, `createRequire(...)(...)` and `import()` included; a require bound by a name (`const req = createRequire(...)`) is only ever called with a literal, and one handed on or kept elsewhere is outside; its `package.json` may hold `react`, `react-dom` and `typescript` as devDependencies, for the tests, and nothing else (enforced.md's row 21). A writer or the drawer keeps no correction as a value: a contract value worked with a number written in the code stands only on a line whose comment, or the comment of the line above, names `exception 1` to `3`. Comments are told from code by a scanner that steps over strings, templates and regular expressions, so a `//` inside a string hides nothing. It names no case of `names.json`'s `caseNames` and no project's label, read at run time from the toolkit's project list (`tools/snapshot/projects.cjs`); a list that cannot be read or reads empty is "not checked", exit 2 (enforced.md's row 9). No commit touches the tool and `tests/` or `exit.mjs` together, and each tool file's first commit comes after `tests/m2-button.mjs`'s, by ancestry (enforced.md's row 10). A row of `table.json` that declares an exception of §3 rests on what Figma or the browser does, so it cites the fact it rests on, `figma-fact:<id>` or `browser-fact:<id>` in any of its fields, and every fact a row cites stands in `tools/component-contract/figma-facts.json` or `browser-facts.json`; a store that cannot be read is "not checked", exit 2 (the second line of the rule that a table row cites a fact). Nothing that decides a verdict takes, reads or compares a picture: no tool file, nor `exit.mjs`, nor a test under `tests/` that judges (all but `test-*`, `fixtures*` and `rules.mjs`); a screenshot, Figma's `exportAsync`, a PNG or an image-diff library is red (the rule that no picture decides). `--milestone <n>` leaves out a check not yet due at it, by enforced.md's From (the rule that a table row resting on Figma or the browser cites a fact's second line and the rule that no picture decides from milestone 1, the rest from 2), and exit.mjs passes its milestone. With no tool file yet, each rule says "not checked: no tool files yet" and rules.mjs exits 0; a crash exits 2. `exit.mjs` runs `tests/rules.mjs` before every milestone; `tests/test-rules.mjs` plants a breach of each in a fake tool (`fixtures-rules.mjs`).

## Testing the tests

`test-judge.mjs` runs the comparisons on hand-made fakes. A sound Figma's words and a sound web component pass in silence. A wrong value, a dropped tie, a stray tie, a same-named icon with another import or another contract and a missing fact are each named.

The sound fakes are built from `expected.json`, so `test-judge.mjs` also holds its hand-written answers to the start: every answer tied to a token is that token's value in `start/tokens/` for its mode, read through `tokens.resolver.json`, and so is each token fact of `facts.json` (a colour by its hex, a dimension by its px). A wrong answer planted in a copy is named alone.

`test-sound.mjs` runs m1-button.mjs and m2-button.mjs whole, browser and file reading included, on the stand-in in `fixtures/sound-tool/` (`ROUND_TRIP_TOOL`, read in case.mjs; exit.mjs refuses a run with it set, so a stand-in's run never counts). On its sound answer the web component leg and marks 2a, 2d and 2e hold, and 2b, 2c and 2f say "not checked" only for Figma and the hidden plants. Its capabilities line must name exactly the entries the stand-in's `table.json` and `losses.json` leave out, counted by test-sound.mjs itself; the stand-in names no loss, so the line fails. A wrong end padding fails the web component leg, a dropped fact fails 2a, a fact listed at a home past the contract's facts fails 2a, a read that names no loss, names one loss of the two roles it drops, or drops a token both sides hold fails 2b while one that drops the role neither holds does not, and a React button that makes React warn while it renders (its class written `class`) fails the React leg, the warning named; with React not installed that leg says "not checked". A stand-in that takes a fact with no source fails 2f.

## Runs and hand-in

exit.mjs writes every run to the plan's `runs.tsv`: time, milestone, kind, commit, "handed in" or "own", exit code. `--handed-in` is the test's hand's alone, on a frozen commit; a dirty tree refuses it. It also writes to the plan's `tests.sha` one hash of `tests/`, `exit.mjs` and every module they run through, outside the tool, as `tools/shared/import-closure.mjs` follows them (dotfiles aside; a link to a folder or a `node_modules` folder under `tests/` is red, and refuses `--handed-in`), and the toolkit's files the tests read by path, listed once in `tests/outside.mjs` (Figma's node types, the project list's reader), and each package the tests load, its whole folder, or a line that it is absent; with the list of files it covers on the lines below it. A run with a variable set that moves what the tests read is refused, exit 2, and never logged: any `ROUND_TRIP_` one but `ROUND_TRIP_PROJECT`, `NODE_OPTIONS`, `NODE_PATH` and `tests/outside.mjs`'s `MOVERS`. Each test it runs gets an environment built afresh, nothing passed through: a fixed PATH, the home from the user record (never HOME), the temp folder and `ROUND_TRIP_PROJECT`. Any later run whose files differ is red. A rewrite of `tests.sha` is the test's hand's act alone, committed in the plan repo with a `Hand:` line. A handed-in red with no `## S0-M<n>-<kind>` section in `misses.md` is printed as owed. Milestone 8's marks: at least 6 of 8 go round, 1 of 2 from each start, 3 of 4 alerts with the close button linked; its first line says "8a: N of 4 buttons …; 8b: M of 4 alerts …".
