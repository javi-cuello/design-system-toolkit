# tools/round-trip

The round trip carries a component between Figma, React, a web component and its contract. It comes back unchanged, and every loss is named. Its plan is the round-trip session's masterplan, outside this repository. This folder is stage 0 of it (S34).

A hand that does not build the tool wrote the tests first. The tool so far takes a hand-written start into the contract, checks a contract and lists its facts; it does not write, make or draw yet.

```sh
node tools/round-trip/exit.mjs
node tools/round-trip/exit.mjs 2 button
node tools/round-trip/exit.mjs 2 button --handed-in   # the test's hand only, on a frozen commit
node tools/round-trip/exit.mjs --lot 2 button         # one looked source, drawn by the date, to open and confirm
```

| File | What it is |
|---|---|
| `exit.mjs` | the stage's one exit: 0 when milestones 1 to 8 hold; with a number and a kind, one milestone's test |
| `tests/plan-folder.mjs` | where the plan folder is: `ROUND_TRIP_PLAN`, or the one beside the toolkit. A counted run refuses it ([tests/REFERENCE.md](tests/REFERENCE.md)) |
| `round-trip.mjs` | the tool's one entry: `take`, `check`, `facts` and `table` so far ([tests/REFERENCE.md](tests/REFERENCE.md) has every verb) |
| `contract.mjs` | the contract's form: one `contract.json`, a list of facts, each with its value and its source; a fact without a source is refused by its place |
| `take.mjs` | a hand-written start (contracts, tokens and their resolver, icon map) into the contract; a silent field is refused by its place, an unknown word named and kept |
| `table.json` | the one table: each neutral word with its CSS and its Figma field |
| `table.mjs` | the table's check: each row's two sides held to `meanings.json`, and the rows held together; `table` names each wrong row |
| `meanings.json` | what each CSS name and Figma field means, from its own side's source, never from the table |
| `tests/` | the milestones' tests, their cases and the interface the tool must meet: [tests/README.md](tests/README.md) |
