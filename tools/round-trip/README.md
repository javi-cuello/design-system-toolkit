# tools/round-trip

The round trip: a component defined or changed in Figma, in React or a web component, or in a neutral contract reaches the other places whole and comes back unchanged, through the contract, with every loss named. Its plan is the round-trip session's masterplan, outside this repository; this folder is stage 0 of it (S34).

Today it holds only the tests, written before the tool by a hand that does not build it: nothing here makes, draws or reads a component yet.

| File | What it is |
|---|---|
| `exit.mjs` | the stage's one exit: `node tools/round-trip/exit.mjs` (0 when milestones 1 to 8 hold), or `exit.mjs <n> button\|alert` for one milestone's test |
| `tests/` | the milestones' tests, their cases and the interface the tool must meet: [tests/README.md](tests/README.md) |

The tool itself will be `round-trip.mjs`, by the verbs `tests/README.md` names. Until it exists every test fails and says so.
