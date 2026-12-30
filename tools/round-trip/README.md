# tools/round-trip

The round trip carries a component between Figma, React, a web component and its contract. It comes back unchanged, and every loss is named. Its plan is the round-trip session's masterplan, outside this repository. This folder is stage 0 of it (S34).

Today it holds only the tests. A hand that does not build the tool wrote them first. Nothing here makes, draws or reads a component yet, so every test fails and says so.

```sh
node tools/round-trip/exit.mjs
node tools/round-trip/exit.mjs 2 button
node tools/round-trip/exit.mjs 2 button --handed-in   # the test's hand only, on a frozen commit
node tools/round-trip/exit.mjs --lot 2 button         # one looked source, drawn by the date, to open and confirm
```

| File | What it is |
|---|---|
| `exit.mjs` | the stage's one exit: 0 when milestones 1 to 8 hold; with a number and a kind, one milestone's test |
| `tests/plan-folder.mjs` | where the plan folder is, for exit.mjs and the tests alike: `ROUND_TRIP_PLAN`, or the one beside the toolkit; exit.mjs refuses a run with it, or any `ROUND_TRIP_` variable but `ROUND_TRIP_PROJECT`, or one of `tests/outside.mjs`'s `MOVERS`, set |
| `tests/` | the milestones' tests, their cases and the interface the tool must meet: [tests/README.md](tests/README.md) |
