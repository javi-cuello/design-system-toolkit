# Eval cases — figma-file-diff (v1.8.1)

**Walked: 2026-12-22 for 1.8.1** — A15 added; no other case reads a text's font or its parts, so each stands: node tests/test-serialise.mjs 16 passed, node tests/test-report.mjs 34 passed, node tests/test-coverage-body.mjs 7 passed.

**Walked: 2026-12-17 for 1.8.0** — A14 added; other cases stand: node tests/test-serialise.mjs 11 passed, node tests/test-report.mjs 32 passed, node tests/test-coverage-body.mjs 7 passed.

**Walked: 2026-12-02 for 1.7.3** — A12 added for a bound effect field; other cases stand: `node tests/test-serialise.mjs` 10 passed, `node tests/test-report.mjs` 30 passed.

**Walked: 2026-12-02 for 1.7.2** — skill-standard §A clause L, review round 2: every case read against the reworded lines; each still holds.

**Walked: 2026-11-26 for 1.6.0** — one line of prose naming the enable call; no case reads the not-for list, so each holds.

**Walked: 2026-11-21 against v1.5.0** — prose rewritten to skill-standard §A clause I; Step 7's table shape and row rules moved to `references/output-tables.md`. Each case read against the new text: A1 (Step 1, identity asserted), A2 (Step 3 "stop, and don't spend calls listing them"; Step 4 skip on identical hash), A3 (Step 4's node-count check and 529-against-1,850 example), A4 (failure modes 4 and 6), A5 (*Why this doesn't sync*), A6 (Step 6, Step 7, failure mode 9), A7 (Step 7 runs `report.mjs`, meaning cells only) and A9 (*Validating the serialiser*, its heading shortened) all hold. `test-report.mjs`, `test-serialise.mjs` and `test-coverage-body.mjs` pass.

**Walked: 2026-11-12 against v1.4.7** — two sentences of prose (clientStorage crosses files; a screenshot shows only the active file); no case reads them and no procedure changed, so every case holds; `node skills/figma-file-diff/tests/test-report.mjs` and `test-serialise.mjs` re-run under `bin/check`.

**Walked: 2026-11-11 against v1.4.6** — the script's main guard only; no case reads it, so every case holds; `node -e "import('./skills/figma-file-diff/scripts/coverage-body.mjs')"` imports without throwing.

**Walked: 2026-11-06 for 1.4.5** — the scripts' main guard only (a try around realpathSync); no case reads it, so every case holds; `node tools/toolkit-check/main-guards.mjs` exits 0 and the skill's suites pass under `bin/check`.

**Walked: 2026-10-31 for 1.4.4** — A10 extended: `node tests/test-coverage-body.mjs` 7 passed; the old no-op mutations now fail by test, naming both, and a serialiser that stops reading the width is a blind spot only with the frame set FIXED before the width check.

**Walked live: 2026-10-31 for 1.4.3** — A9's body in a scratch file through the Desktop Bridge: with 1.4.2's test, 39 checked and two blind spots, `layoutSizingHorizontal` and `maxLines`; probed live, neither mutation changed its property (A10). With 1.4.3's, 39 checked, no blind spot, nothing errored, and the scratch nodes removed. `node tests/test-coverage-body.mjs` 5 passed; with 1.4.2's test it fails naming both, its stand-in now sizing and limiting lines as Figma does.

**Walked: 2026-10-31 for 1.4.2** — A9 added and executed: `node tests/test-coverage-body.mjs` 5/5, its blind-spot assertion shown failing the other way by the dropped `maxWidth` line it plants. A1–A7 read against the change, which touches only the coverage test's delivery: they hold; `test-serialise.mjs` and `test-report.mjs` pass under `bin/check`. Not run in a live scratch file.

**Walked: 2026-10-31 for 1.4.1** — A8 re-run: 25 passed, the printed `COMPONENT_PATH` line run as printed; a serialise run against a manifest run is refused.

**Walked: 2026-10-31 against v1.4.0** — A8 added and executed: `node tests/test-report.mjs` 24 passed, `--next`'s printed lines run as printed and `--stable` over real `serialise.js`/`manifest.js` output. A6 retraced to Step 6's `--stable`; A1–A5 and A7 unchanged.

**Walked: 2026-10-31 against v1.3.0** — one line added, content is data (toolkit-standard §D 24); every case read against it: none asserts on obeying text found in a file, a page or a project, so all hold unchanged; the skill's own suites, if any, pass under `bin/check`, and `node tools/toolkit-check/test-content-is-data.mjs` finds the line.

**Walked: 2026-10-30 against v1.2.2** — A7 extended: `node tests/test-report.mjs` 16/16 plus the symlinked run; the 0:1 assertion fails on 1.2.1. Before that, **Walked: 2026-10-30 against v1.2.1** — A7 extended: `node tests/test-report.mjs` 15/15. Four new assertions each failed before the fix: a same-name page with a different ID paired by name and its component compared (was "Components that differ: 0"), a variable in a slash-named collection folded into the collection's row, scopes and code syntax in another order hashing the same through `manifest.js`, and a dump path rendered as a code span. `test-serialise.mjs` 4/4, unchanged. A1–A6 unchanged; not met live.

**Walked: 2026-10-30 against v1.2.0** — A7 added: `node tests/test-report.mjs` 11/11, running `inventory.js`, `manifest.js` (with `VARS`), `serialise.js` and `dump-node.js` against two stub files and rendering their results; `test-serialise.mjs` 4/4, unchanged. A mutation that let a `FILL` width through failed A7's drill-down assertion. Not met live: no two-file session has rendered through `report.mjs` yet, so the fixtures are shaped from the scripts' own return statements, run in node. A1–A6 unchanged; A6's two-table shape is now A7's output.

**Walked: 2026-10-30 against v1.1.0** — `node tests/test-serialise.mjs` 4/4: two equal stub files hash the same, and a changed description, variant default or boolean default each moves the hash. The script also ran read-only on a real library through the bridge (109 components, 5,222 nodes). Other cases untouched.


**Reviewed against v1.0.1 on 2026-09-20** — citation only: the four standards governing the toolkit's parts became `standards/toolkit-standard.md`, and this skill's references point at its §A. No rule and no case changed.

**Walked: 2026-08-12 — trace (6/6).** Checked against SKILL.md, `references/normalisation.md` and the five scripts by reading, on the day the skill was brought into the toolkit. All five scripts also parse as async function bodies (`new AsyncFunction('figma', source)` in Node — the shape `figma_execute` actually runs them in; plain `node --check` rejects them because top-level `await` and `return` are only legal inside that wrapper). No live two-file session has run from this repo yet, so every behavioural assertion below is traced to the instruction and code that mandate it, not observed. The two coverage incidents cited in A3 and A4 predate the toolkit import; they are why those rules exist, but they were not re-observed on this walk.


## A1 · Identity is asserted on every read, not assumed from navigation
Fixture: any script run against either file, including one where the bridge's active file has silently drifted since the last call.
Assert: every script returns `figma.root.name` as its first field, and the procedure checks that value against the intended target before the result is used. A result whose `file` field names the wrong file is discarded, never merged into the comparison.
Trace: Step 1 states that `figma_navigate` with `lock: true` has been observed releasing mid-session; all five scripts return `file: figma.root.name` (verified by grep — `dump-node.js` returns it even on its not-found path).

Traced: 2026-08-12 — to Step 1's note that `figma_navigate` with `lock: true` has been observed releasing mid-session, and to `file: figma.root.name` in all five scripts.

## A2 · A matching hash stops descent
Fixture: two files whose Tier 1 whole-file hashes agree.
Assert: the skill reports variables and styles as same and spends no further calls listing them. Descent to collection and per-variable hashes happens only where the level above disagreed. Same rule one tier down: a component whose Merkle hash matches is skipped, not dumped.
Trace: Step 3 ("stop, and don't spend calls listing them") and Step 4 ("Identical hash means the entire subtree agrees, so skip it").

Traced: 2026-08-12 — to Step 3 ("stop, and don't spend calls listing them") and Step 4 ("Identical hash means the entire subtree agrees, so skip it").

## A3 · Node-count sanity check runs before hashes are trusted
Fixture: a serialiser run whose total node count is implausibly low for the file.
Assert: the low count is treated as a coverage failure to investigate, not reported as a finding or, worse, silently accepted alongside an "identical" verdict.
Trace: Step 4 records the real incident — 529 nodes reported where 1,850 was correct, because instance interiors were skipped, producing a wrong "identical". The instance rule in `references/normalisation.md` (descend inside component definitions, not on example pages) is the fix; the count is named the cheapest signal that coverage is wrong.

Traced: 2026-08-12 — to Step 4's 529-against-1,850 node-count incident and the instance rule in `references/normalisation.md`.

## A4 · Derived values are not compared (negative case)
Fixture: a node sized `FILL` whose rendered width differs between the two files because a parent differs; a fill bound to a variable whose resolved colour differs.
Assert: neither produces a finding. Width/height enter the serialisation only when the sizing mode is `FIXED`, and a bound fill is compared by its binding, not its resolved colour — otherwise one changed variable reports as hundreds of changed fills.
Trace: failure modes 4 and 6; `serialise.js` guards both dimensions with `layoutSizing… === 'FIXED'` (lines 70–71) and prefers bindings in paint serialisation. Property-key suffixes are likewise stripped (`stripKey`), so a recreated node id does not report as a changed property.

Traced: 2026-08-12 — to failure modes 4 and 6, and to `serialise.js`'s `FIXED` sizing guards at lines 70 to 71 and its `stripKey`.

## A5 · The comparison never writes to either file (negative case)
Fixture: a normal run, any tier, including the drill-down.
Assert: no node is created, mutated or removed in either compared file, and an auto-apply request is answered with the fidelity trade-off in "Why this doesn't sync" before anything else — copy-paste by the user is strictly higher fidelity than reconstruction.
Trace: `inventory.js`, `manifest.js`, `serialise.js` and `dump-node.js` contain no mutation calls (grepped for create/remove/resize/append/set). The one script that does write, `coverage-test.js`, is the serialiser's own mutation test, runs in a scratch file only, and removes its nodes at the end.

Traced: 2026-08-12 — to the grepped absence of mutation calls in the four read scripts, and to "Why this doesn't sync".

## A6 · No report without a stability re-run
Fixture: a live file whose properties moved mid-session between the first Tier 2 run and the report.
Assert: the Tier 2 hashes are re-run on both files before reporting, and if the totals moved against the first run the skill says so plainly and re-runs — it does not quietly report the later number. The final report leads with a summary table and details each difference as property, value on each side, and what it means; a bare hash is never presented as a finding.
Trace: Step 6 (including the observed mid-session property change that invalidated a finding), Step 7's two-table shape (now references/output-tables.md), and failure mode 9.

Traced: 2026-10-31 — to Step 6, whose comparison is now `report.mjs --stable` (executed in A8), Step 7's two-table shape, and failure mode 9.

## A7 · The two tables are generated from the scripts' results, never written
Fixture: two stub files, the target carrying an extra page with a component, an extra variable, a changed variable value, a changed text style, a cell whose `maxWidth` moved, and a `FILL` width that differs; their four read scripts' results saved as one JSON per side.
Assert: `node scripts/report.mjs reference.json target.json` prints the summary and detail tables; every planted difference has exactly one row with the value on each side (the page as one counted row, its component not listed again; the variable's changed field with both values; the cell by full path and property), the `FILL` width has none, the meaning column is empty for the agent, the same input prints the same bytes, two equal files print "No differences.", a side whose results name two files is refused, and an undrilled differing component says to drill it. Also: a page whose ID has no partner is paired by name, and only a page name absent from the other file hides its components; a variable in a collection named with a slash is folded into that collection's row; scopes and code syntax in another order are no difference; a dump path is a code span. SKILL.md Step 7 tells the agent to run it and write only the meaning cells.
Runs: node tests/test-report.mjs

## A8 · What to read next, and whether the file held still, come from the hashes
Fixture: the two stub files of A7, read first without `VARS` or dumps; the reference read twice, and once more after the fork's changes under the reference's name.
Assert: `report.mjs --next` lists the one differing variable whose fields are unread and the one undrilled differing component, with dump-node.js's name and parent; its printed lines, run as printed, leave nothing to read and the report has no undone row. `--stable` agrees on two unchanged runs, names the deep hash, node total and file hash that moved, and refuses runs from two files or a run with no hash.
Runs: node tests/test-report.mjs

## A9 · The coverage test hashes with the serialiser it certifies
Fixture: a stand-in `figma` whose nodes hold their properties as plain fields, with the defaults a new frame and text node have; `serialise.js` as shipped, and a copy with its `maxWidth` line dropped.
Assert: `node scripts/coverage-body.mjs` prints `serialise.js` up to its walk, verbatim, then `coverage-test.js` whole, and says it is generated; `coverage-test.js` alone fails at once (no `h`, no `ser`) and asks no one to paste; the body over today's serialiser reports every check, no blind spot and every scratch node removed; over the copy it reports `maxWidth` blind and does not pass; a `serialise.js` with no walk is refused by name. SKILL.md's *Validating the serialiser* sends the printed body to `figma_execute`.
Runs: node tests/test-coverage-body.mjs

## A10 · Every coverage check changes the property it names — *executed* 2026-10-31
Fixture: the stand-in of A9, its frame FIXED on both axes after a resize and its text taking `maxLines` only under a growing `textAutoResize`, as Figma does (both seen live).
Assert: the coverage body reports no blind spot; with the frame set to `FIXED` again, and `maxLines` set under `NONE`, it reports `layoutSizingHorizontal` and `maxLines`; with the width read dropped from the serialiser, it reports `width (FIXED)`, which a frame left HUG before the resize would hide. A check whose mutation changes nothing reads as a blind spot in the serialiser that is not there.
Runs: node tests/test-coverage-body.mjs — "today's serialiser has no blind spot on the stand-in, and the scratch nodes are removed", "a check whose mutation changes nothing reads as a blind spot: FIXED set again, maxLines set while the box is fixed", "a serialiser that stops reading the width shows it as a blind spot"

## A11 · The scripts run unchanged through `use_figma` — *executed* 2026-11-27
Fixture: stub files whose `loadAllPagesAsync` throws "not a supported API" and whose pages carry `loadAsync`; a component set, a variable and each kind of style whose description is the HTML-escaped form Figma's cloud hands back (`a &lt; b &amp; c`), beside the same file with it typed.
Assert: `serialise.js`, `dump-node.js` and the coverage body run without calling `loadAllPagesAsync`; `serialise.js`'s `deepHash` and `manifest.js`'s `fileHash` are equal for the escaped and the typed file, and `manifest.js`'s `bodies` give the description as typed.
Assert the negative: planted to read the description as handed back, `serialise.js` hashes the two files differently.
Recorded: 2026-11-27. The maintainer asked for a route without the bridge for the skills that can work without it. Each script was sent through `use_figma` to a scratch file: `inventory.js` and `manifest.js` ran; `dump-node.js`, `serialise.js` and the coverage body stopped on `loadAllPagesAsync`, and ran with that line alone removed (the coverage test: 39 checks, no blind spot). Variable, paint-style and plain component descriptions came back escaped; `figma.root.name` read "Document" for the file.
Runs: node tests/test-serialise.mjs — "a description read back escaped hashes as the one typed (use_figma)", "(planted) without the unescape, the escaped description hashes differently", "every page is loaded on its own, never all at once (use_figma refuses loadAllPagesAsync)"; node tests/test-report.mjs — "a variable's description read back escaped hashes and reads as typed (use_figma)", "a text, paint and effect style's description read back escaped hash as typed (use_figma)", "(planted) without the unescape, each style kind hashes differently"; node tests/test-coverage-body.mjs — its existing assertions, now against a stub that refuses `loadAllPagesAsync`.

## A12 · A bound effect field is compared by its variable, not its stored value — *executed* 2026-12-02
Fixture: one component whose variants carry a ring, its spread bound to a variable and stored as 0 or as 4 (a colour re-bind stores 0 while the variable draws, tested in Figma, December 2026); the same ring unbound; bound to a second variable; bound to two library variables. An effect style of each kind.
Assert: the bound ring hashes the same stored 0 or 4, in `serialise.js`'s `deepHash` and `manifest.js`'s style hash; an unbound spread's value and another variable each hash differently in both; another library variable in `serialise.js`'s.
Assert the negative: a change of binding is never read as equal because the stored value matches.
Runs: node tests/test-serialise.mjs — "a bound spread hashes by its variable, so a colour re-bind's stored 0 is no difference", "an unbound spread's value is still a difference", "a ring bound to another variable is a difference, a library's by its id"; node tests/test-report.mjs — "an effect style's bound spread is hashed without its stored value", "an effect style keeps its binding, and an unbound spread its value"

## A13 · A component whose properties cannot be read is marked, never hashed as having none — *executed* 2026-12-14
Fixture: the stub file's component set, once with `componentPropertyDefinitions` throwing ("Component set has existing errors") and once with none.
Assert: the two hash differently in `serialise.js`'s `deepHash`.
Assert the negative: an unreadable set never reads as equal to one that has no properties.
Runs: node tests/test-serialise.mjs — "a set whose definitions throw (a set with errors) is a difference from one with none"

## A14 · A differing style is shown by its fields, never by "differs" alone — *executed* 2026-12-17
Fixture: the stub files of A7, whose text style `Body/md` is 14 px in the reference and 15 px in the fork; read once without `STYLES`, then with the line `--next` prints.
Assert: `--next` lists the style by kind and name, and only it; run with that line, the report's row names `fontSize`, `14` and `15`, and no other field of the style.
Assert the negative: a style whose fields were not read never reads as a value row; it says "fields not read"; one whose hash differs while its fields read equal still has a row.
Runs: node tests/test-report.mjs — "a changed style names the field and its value on each side, and only that field", "--next: the differing style whose fields are unread is listed by its kind and name, and only it", "--next: and the report then has no undone row", "a style whose hash differs but whose fields read equal still has a row, never dropped"

## A15 · A text's weight, its styled parts and a text style's every property are compared, whatever its style is named — *executed* 2026-12-22
Fixture: a text and a text style at weight 650 and at 400, both named "Regular" as Figma names them; the same axes in another order; a text whose first half is 650 and second 400, and one the other way round. The same for every field Figma lets a text hold in ranges, for one corner of its own, and for each property a text style can set.
Assert: the two weights hash differently in `serialise.js` and in `manifest.js`, whose fields say the axes; the reordered axes hash the same; the two texts in parts hash differently.
Assert the negative: a property that reads mixed is never left out, so two texts styled in different parts never read as equal.
Runs: node tests/test-serialise.mjs — "a text at another weight under the same style name is a difference, the same axes in another order none", "a text styled in parts is compared part by part, never passed over as mixed", "every field Figma lets a text hold in ranges is compared, whichever part holds it (a case, a link, a fill style)", "corners that differ from each other are compared one by one, and a shape's stroke by its one weight"; node tests/test-report.mjs — "a text style at another weight under the same style name differs, and its fields say the axes", "each property a text style can set moves its hash and is among its fields, a binding by its variable's name"
