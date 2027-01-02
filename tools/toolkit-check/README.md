# Toolkit check

The toolkit's own checks. The standards agree and every rule's check exists. No project writes again a job the toolkit owns, and every folder has a README. Nothing is left open at a piece's end. `bin/check` and `bin/closing` run them.

## Use

```sh
bin/check                                              # runs all of these, and every test, two steps at a time
node tools/toolkit-check/check-standards.mjs           # the standards against themselves; --fix heals what it safely can
node tools/toolkit-check/owned-check.mjs --repo <dir>  # a repo writing a job the toolkit owns (every project's check runs it)
bin/closing                                            # what is open across the toolkit and every project
```

## What each file does

| File | Job |
|---|---|
| `check-standards.mjs` | Every rule names a check that exists, every citation resolves, every setting is registered, a changed document moves its version. Every knowledge section on code has a rule or a reason ([toolkit-standard](../../standards/toolkit-standard.md) §C). |
| `rules.mjs`, `settings-allowlist.json` | What `check-standards.mjs` reads rules and accepted literals through. |
| `check-parallel.mjs` | Runs `bin/check`'s steps a few at once, longest first, and parts steps sharing a resource. Its output reads as a serial run's. A step past 30 min is killed, named red. Flags: --workers, --limit, --durations, --state. |
| `check-part.mjs` + `check-part-times.json` | Deals it over machines (`--part=I/N`, `--table`, `--ran`, `--whole`). |
| `ceiling.mjs` | A step's ceiling, and `stepLeftMs()`: how much of it is left, so a long part skips before the kill. |
| `project-red.mjs` | Judges a red in a step that reads a project's own data. It compares the red with the record main's own run left with `--record`, kept 14 days in `~/.toolkit/project-red`. With no record, main's toolkit reruns the step. The same red warns; another blocks. |
| `check-runs.mjs` | Every assertion a skill's `tests/cases.md` says it runs still exists in the test it names. |
| `owned-check.mjs` + `owned.json` | Fails a repo that writes again a job the toolkit owns, instead of calling the toolkit. |
| `principles.mjs` | The principles' parts and numbers (§D 0). `--check` compares by item with main's; `--part=I/N` counts one part's. |
| `leftovers.mjs` | Worktrees, branches and stashes left behind. It removes what is clean, old and merged, and parks work untouched for a week. It also runs `tools/shared/chromes.mjs`, which kills headless Chromes left by a run that is gone. |
| `translators.mjs` + `translators.json` | Every file that turns a design, a contract or code into another form is listed, with what it owes (§D 15). A debt main lacks fails. So does a round-trip converter with no same-output case (§D 23), or a translating skill with no gap case (skill-standard §A clause M). |
| `twins.mjs` | Warns when two projects wrote the same job. |
| `readability.mjs` + `readability.json` | READMEs and skills read plainly (§D 22, skill-standard §A clause I). |
| `readmes.mjs` | Every folder has a README in the agreed shape (§D 22). |
| `restated.mjs` + `restated.json` | Prose that restates what another file owns agrees with it (§D 22). |
| `main-guards.mjs` | Every script's "am I being run" guard works through a symlink and on import; no exit cuts JSON. |
| `project-names.sh` | The project names the toolkit may never carry, as one regex. |
| `messages-named.sh` | The commits of a range whose messages name a project. |
| `trailers-unread.mjs` | A range's commits with a trailer line git does not read. |
| `knowledge-unread.mjs` | A range's commits to interface files that name no knowledge page. |
| `facts-unread.mjs` | A range's commits that rest on Figma or the browser and name no facts. |
| `rules-unproved.mjs` | A range's commits that give a rule an unproven check. |
| `messages-check.sh` | The message scans' one entry, for bin/check, bin/land and both git hooks. |
| `personal-info.mjs` | No tracked file carries a personal detail. |
| `research-index.mjs` | `research/index.html` lists every article in `research/`, in step with its text. |
| `review.md` | What the fourteen-day independent review checks (§D 11), point by point. |
| `closing.mjs` | The end-of-work pass (§D 13). `--queue` prints, as JSON, what was left for later since the last periodic review. Its slow reads (each project's gate plan, main's CI) start together, for the hook's 20 s. Other machines' `wip/*` branches it says from the daily review's list, never reading origin. Its `plansOwed` names what plans owe (§D 28): an owner, an estimate per stage, a done plan's removal. |
| `route-callers.mjs` | The places that read the route to Figma themselves instead of asking `tools/shared/figma-route.mjs` (report 4067e459's R3 measure); exit 1 while any is left. |
| `multigrep.mjs` | Which tracked files name which fixed strings, as `git grep -l -F` says, in one pass; `closing.mjs` asks it which deleted files are still named. |
| `review-run.mjs` | The periodic review run without the maintainer (§D 11), behind `bin/review`. Each daily start first runs `bin/status --machines` under its lock. It keeps the list for closing and notifies a new `wip/*` branch. |
| `route-probe.mjs` | Which skill a request reaches (`review.md` point 22). |
| `test-outside-lists.mjs` | No script types by hand a list of names the web platform keeps (§D 15). `--count` says how many it refuses. |
| `test-separation.mjs` | Runs every gate path that reads a project's data on broken stand-in projects. With `--map` it prints what each path does today. With `--live` it checks that a land reads only the frozen copies. With `--privacy` it checks offline-figma's trailers, not its other lines, the reading gate's output and the freeze's line for private labels. |
| `test-*.mjs` | Each script's tests, and a few checks of their own, such as `test-missing-input.mjs`, `test-sandbox-paste.mjs`, `test-content-is-data.mjs`, `test-dependabot.mjs` and `test-paste-hash.mjs`. |

The principles' counters: `--count`, `--root <dir>`, `--items`:

```
outside-lists.mjs    lists of outside facts typed in code
traced-values.mjs    values a converter writes from no source field
same-body.mjs        functions with one body in two files
generated-now.mjs    generated files unlike what their generator writes
says-generated.mjs   what a file says of itself that makes it generated or recorded (C3 reads it)
name-branches.mjs    converter branches that ask for a design's name
red-first.mjs        fixes with no case red before them (red-cases/)
                     --prove runs a case on both sides of its fix
reader-times.mjs     a shared reader much slower than main's (bin/check runs it)
widened.mjs          bounds and waivers changed with no dated reason
source-matches.mjs   tests of a tool's source, not its result
                     --unread lists the reads it could not follow
real-clock.mjs       tests setting a date against the real clock
code-size.mjs        code files over 100 KB
step-times.mjs       steps slower than step-times.json says
                     --record writes it, --keep adds one run
                     --record --only writes one step's line
                     --durations names other times
unused-exports.mjs   exports nothing imports
                     --unread lists the imports it could not follow
run-leaves.mjs       suites that leave files outside their folder
figma-doors.mjs      ways to write in Figma that nothing refuses
figma-writes.mjs     what a script may write in Figma, for figma-doors
figma-api.json       what the Figma typings say, written by figma-writes.mjs --write
kind-statements.json the statements of each kind of read, written by
                     component-contract/kind-scripts.mjs --write
shares.mjs           what a script shares with the machine
```

[REFERENCE.md](REFERENCE.md) says what each file does in full, with its test seams and exceptions.

## Test

```sh
for t in tools/toolkit-check/test-*.mjs; do node "$t" || exit 1; done
```
