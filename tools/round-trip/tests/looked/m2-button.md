# What milestone 2's button test rests on

Looked 2026-12-29 by the test's hand. `CC/` is `/Users/javier/Projects/toolkit/tools/component-contract/`, `P/` the plan folder `/Users/javier/Projects/toolkit-state/plans/round-trip-new/`, `T/` `/Users/javier/Projects/temp/round-trip-new/`. Nothing sealed or closed was opened.

## Old code

- A token's tie: `CC/figma-facts.json:376`: a mode set on a frame reaches the variables a text style binds inside it, read through `boundVariables` and `getVariableByIdAsync`. Taken: the tie in Figma is the bound variable's id.
- Alignment: `CC/rest-walk.mjs:230`: REST leaves the default out, so a missing `primaryAxisAlignItems` or `counterAxisAlignItems` is `MIN`. Taken: a missing alignment reads as start.
- A placed icon by key: `CC/figma-facts.json:951`: a detached frame's `componentKey` is the variant's own key, not the set's. Taken: the icon's key is its main component's own.
- Light and dark: `CC/browser-facts.json:141`: headless Chrome answers `prefers-color-scheme` from the machine's appearance unless stated; `setEmulatedMedia` replaces every feature set before. Taken: each leg states the scheme.
- A hand-written contract taken and refused: nothing found in `CC/` beyond `contract-fields.json`, the old list of fields.

## Trials

- A token's tie: `T/proof/results/last-test/causes.md:15-19`: the gap between words and icon read 9, tied to nothing, where 10 tied to its token was right, when letters are spaced. Taken: a tie is read by moving the token, not by name.
- Alignment: `T/proof/gaps/ring/` (a0.json, a1.json, align-fixed.png): alignment in the middle mended (milestone 6). Nothing taken for milestone 2.
- A placed icon by key: `T/proof/results/last-test/causes.md:36-43`: two components in one folder, only the icon made. Taken as a known way to fail; the case holds two components.
- Light and dark: `T/proof/gaps/code/NOTE.md:16`: light changed alone, dark stays; the written stylesheet read, not painted. Taken: dark is checked apart from light.
- A hand-written contract taken and refused: `T/proof/results/last-test/causes.md:43`: the tool said NOT READY with refused looks and never named the missing button. Taken: a refusal names its place.

## Drafts and outside

- A token's tie: `P/draft-7.md:406` (§2.4): a contract names a token by its path in braces; in CSS the name is the path in kebab case without the collection; REST gives an id, not a name, so the name map is stored when a drawing is made; a size bound to a variable does nothing while the layer fills or hugs. Taken.
- Alignment: `P/draft-7.md:352` (§2.2): a part's place is told by its parent (`align-items`, `justify-content`). `P/attached/translate-not-measure.md:14-15,97-99`: `primaryAxisAlignItems` is `justify-content`, `counterAxisAlignItems` `align-items`; `normal` or `stretch` is start with FILL on each part with no size of its own; `margin: auto` between two parts is space between; space between with a growing part is start. Taken; the last two are in the tests since 2026-12-29 (see below).
- A placed icon by key: `P/draft-7.md:306`: the published key is `figma.key`. `P/draft-8-part-1.md:873,884`: draw and read icons by key; old code `CC/derive.cjs` 1803, 1588, 1622, 1828 and `CC/placed-parts.mjs` 55, 126 (not opened). `P/attached/phase-map.md:25`: 30,434 of 30,434 keep their key. Taken.
- Light and dark: `P/draft-7.md:406` (§2.4): each context under `@scope`, chosen by `data-mode` on any element, the nearest counting; a system context under its media query counts only when the page chose nothing; in Figma a mode comes from the nearest layer above that sets it, by collection, and unknown is "not read", never the default; a second mode is compared by value at each place and by a picture. Taken, but see below.
- A hand-written contract taken and refused: `P/draft-7.md:352` (§2.2): the form is closed; an unknown field or undeclared value is refused by place; a refusal is of that field alone, its words stay, and the component goes round without them; a default's value under `when.prop` is refused by place. Taken, but see below.

## Contradicts the tests

- `P/draft-7.md:406`: Figma's mode comes from the nearest layer above that sets it; tests/README.md reads the mode "set on the frame that holds the instance". Settled 2026-12-29 by the lead: the nearest layer above the instance that sets one for that collection, not only the frame; in `tools/round-trip/tests/REFERENCE.md:30`.
- `P/draft-7.md:406`: an unknown mode is "not read", never the default; tests/README.md does not say what an unset mode reads as. Settled 2026-12-29 by the lead: an unset mode is "not read", never the default; in `tools/round-trip/tests/REFERENCE.md:30`.
- `P/draft-7.md:406`: a second mode is also compared by a picture; tests/README.md compares values only, never pictures. Settled 2026-12-29 by the lead: the picture belongs to milestone 3's comparer; named in "What the tests leave out", `tools/round-trip/tests/README.md`.
- `P/draft-7.md:352`: a refused field leaves the component going round without it; tests/README.md has `take` refuse the whole start with exit 1. Settled 2026-12-29 by the lead: kept; a fact without its source stops the whole start (the plan's no-guess rule), and `P/draft-7.md:352` is refused on this point; said at 2f in `tools/round-trip/tests/README.md`.
- `P/attached/translate-not-measure.md:98-99`: `margin: auto` and a growing part change the Figma alignment; `judge.mjs`'s `ALIGN` maps the root's two properties only. Settled 2026-12-29 by the lead: `ALIGN.parts` in `tools/round-trip/tests/judge.mjs` maps both, read by `cssAlign` in milestone 1, with a hand-made fake for each in `tools/round-trip/tests/test-judge.mjs`.

## By lot

- lot 2026-12-29: `P/draft-7.md:406` holds what the line claims: yes, line 406 says a mode comes from the nearest layer above that sets it, by collection, and unknown is "not read", never the default.
