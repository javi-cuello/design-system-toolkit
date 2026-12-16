# Project check reference

Detail moved from [README.md](README.md).

## Files

| File | What it is |
|---|---|
| `check.mjs` | Every gate the toolkit holds a project to, in one entry: the command in the README. The stylesheet gates, the front-end standard, the spec round-trip, one owner per job, the pinned snapshot, the commit trailers (`Toolkit:` and, on interface commits, `Knowledge:`), the push hook, changed code using the system's components and tokens (`validate`), a check's verdict reaching whoever runs it (code-standard 49), parity, the markup contract, axe-core's WCAG 2.2 A and AA rules on the same pages, and overflow. A gate a project cannot feed is RED until the project supplies the fact or rules it out in `check.without`; `--plan` runs only the cheap gates and lists the rest (`bin/closing` reads it) |
| `loop.mjs` | `where` (is an answer a toolkit file that exists, or a `none` with its reason), `undeclared` (the commits in a range with no valid `Toolkit:` trailer, content-only commits aside), `renderChanged` (did a push change anything a render follows), `pages` and `unread` (the interface commits with no valid `Knowledge:` trailer) |
| `pre-push.mjs` | The push hook: lets a content-only push through, skips a tree that already passed on this clone, refuses a push of anything but the checked-out commit with nothing uncommitted beside it (`bin/check` reads the working tree), otherwise runs the repo's `bin/check` with `CHECK_BASE` set; a push to `refs/heads/wip/*` is not checked, storage for work a red check would strand on one machine, merged into main by a checked push, never on the server; a green push of the default branch (origin/HEAD's, else main: a check passed, the tree's cached green, or only exempt paths changed) writes its commit to `green-tags.cjs` `PENDING` for `tag-green.mjs`, saying so where no reference-transaction hook would take it. git tells a pre-push hook nothing of a dry run, and the push it guards has not happened yet, so it tags nothing itself |
| `tag-green.mjs` | The reference-transaction hook, started by its shim only past `green-tags.cjs` `RT_FILTER` (a committed change that moved one of origin's branches, a commit pending): once `refs/remotes/origin/<default>` holds the pending commit it tags it `project-green/<UTC time>` here, then on origin (bounded by `TOOLKIT_TAG_PUSH_TIMEOUT_MS`, 30 s, prompts off; a push that fails or runs over is said and the user's push stands), the commits a project's copies are taken from (`trial.cjs freeze`, `upgrade-notices.mjs`, PS5). A dry run, a refused push or a push to another remote moves no origin ref, so tags nothing. Limit: a remote with no fetch refspec keeps no `refs/remotes/origin/*`, so nothing is tagged |
| `validate.mjs` | What the code target cannot draw as designed, off the stored snapshot, through the engine in `tools/component-validator/`. The router runs it after every library snapshot of a project with a code repo (`deliver.cjs`), once the snapshot has stored components; a project with no repo is validated by the audit service's validator stage instead |
| `test-loop.mjs` | `loop.mjs` over a throwaway repo; run by `bin/check` |
| `init.mjs` | Connects a code repo: writes what *Connect a code repo* lists where nothing is, keeps what is, and shows the gate plan |
| `test-init.mjs` | `init.mjs` over a throwaway repo: a dry run writes nothing, a second run keeps everything; run by `bin/check` |
| `test-pre-push.mjs` | the push hook over a throwaway repo: it checks only the commit checked out with nothing beside it, and caches only what it checked; a wip/* push passes a red check, main does not; real pushes through both hooks: a green push of main, an exempt-only one included, leaves one `project-green/` tag here and on origin; a dry run, a red, wip/*, other-branch, other-remote or refused push none; a tag push past its time is said and the push stands |
| `split-decisions.mjs` | Moves a project's decisions (the rulings log, open items and working notes, its context document's old §6–§8) to `decisions.md` beside the document, word for word (toolkit-standard §D 12). `--dry-run` lists per project what would move; refuses a project already split with a log still in the document, one with uncommitted changes in it, and one whose rulings would not read back the same |
| `test-split-decisions.mjs` | `split-decisions.mjs` over throwaway homes: the dry run writes nothing, the split keeps every line and ruling, a second run changes nothing; run by `bin/check` |
| `test-check.mjs` | `check.mjs --plan` over a throwaway repo on the canonical layout: a project saying nothing in `paths` is held by the gates that read its stored specs, not skipped for want of a setting; the `validate` gate asks where the system's own code is, and run, is RED on a finding, waived by a ruling naming it, and RED on a base git cannot read |

## The gates

The gates are `styles`, `tokens`, `componentStyles` (each component's generated stylesheet matches its contract: `to-code.mjs --check`), `specs`, `owned`, `pinned`, `lessons`, `knowledge`, `looseEnds` (the loose ends the branch adds since what the push lands on, or its upstream: `tools/claude-hooks/loose-ends.mjs` `checkBranch`, as the toolkit's `bin/check` reads them, commits authored before the gate warned in its window; toolkit-standard §D 10), `hook`, `validate` (the code a push adds or changes, run through `tools/system-mcp/validate.mjs` against the built docs site; what it needs in `check.validate`, and how a §6 ruling waives a finding, is in `check.mjs`'s header), `verdicts`, `parity`, `structure`, `axe` and `overflow`.

## What init.mjs writes

A file or setting already there is kept and reported, with what it lacks: a `bin/check` that does not run the gates, a hook that does not hand the push on. A repo kept apart from its project's home names the project; the contract editor's Settings does.

1. **Routes snapshots to the repo**: adds `"repo"` to the context document's `snapshot-routing` block. Without it the snapshot stays in the project's home and nothing in the repo runs.
2. **Writes `snapshot.config.json`**: `toolkit`, `project`, the `paths` that keep the snapshot inside `figma-design-system/` (without them it is written at the repo root), `paths.styles` for the generated token CSS and Sass (a default to move), and `after`, which runs `bin/tokens` after every library snapshot.
3. **Writes `bin/tokens`**, the token build ([tools/tokens](../tokens/README.md)).
4. **Writes `bin/check`**, running `check.mjs`; the repo's own steps go beside that line.
5. **Writes the push hooks** `.githooks/pre-push`, a shim handing the push to `pre-push.mjs`, and `.githooks/reference-transaction`, one handing a pushed green commit to `tag-green.mjs`, and sets `core.hooksPath`. A clone connected before 2026-12-16 gets the second by running it again.
6. **Runs `check.mjs --plan`** and lists what is left to a person.
