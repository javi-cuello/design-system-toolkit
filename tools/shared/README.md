# Shared

Libraries more than one tool imports. A file one tool uses lives in its folder.

## Status

`bin/check`, `bin/worktree` and `bin/land` run a few.

## The commands

```sh
# a trial: from a toolkit branch not on origin/main, every command that writes refuses a real project (trial.cjs);
# copy the project's tracked files (every repo it spans; the source's node_modules cloned, so an install there stays there; no built Storybook) under ~/Projects/temp/trial/<branch>/ and run under the root this prints
node tools/shared/trial.cjs copy <label>
# a fresh root a land judges in: round-trip's reference copies frozen at their commits (bin/check and bin/land run it)
node tools/shared/trial.cjs freeze [<base>]
node tools/shared/trial.cjs release <owner pid>  # every root that owner froze removed (bin/land and bin/check, when done)
node tools/shared/trial.cjs judged <root>      # what a frozen root judges, its line; exit 77 where not every copy whole
node tools/shared/trial.cjs key [<base>]       # the key of what a freeze would make, nothing made (check-cache's)
node tools/shared/check-cache.mjs <repo> [--quick] [--no-fix] [--serial | --workers=N]   # bin/check's front door
node tools/shared/check-cache.mjs --commit <repo> <commit>         # the pre-push check of one commit
node tools/shared/lock.mjs --run <what> -- <command…>              # run a command under the measuring lock
node tools/shared/lock.mjs --who                                   # which slots are held, and by what
node tools/shared/worktree.mjs <work>                              # make or find a work's worktree
node tools/shared/worktree.mjs <work> --join                       # join a worktree another session holds
node tools/shared/worktree.mjs <work> --repo <folder>              # the same in a project's repo, from its default branch
node tools/shared/worktree.mjs --prepare [<dir>] [--link-only]     # give any worktree its packages (bin/check runs it)
node tools/shared/model-routing.mjs                                # print the model routes
node tools/shared/kb-quotes.mjs <page.md> [--from <ref>]           # check a knowledge page's quotes against their sources
node tools/shared/kb-quotes.mjs <page.md> --no-render              # the same, raw pages only, no headless Chrome
node tools/shared/kb-quotes.mjs <page.md> --fresh                  # fetch again instead of using the week-old cache
node tools/shared/kb-facts.mjs                                     # check the component pages' facts blocks and the accessibility ids
node tools/shared/facts.mjs --count [--root <dir>]                 # how many recorded facts no run has checked
node tools/shared/sync-kind-rule.mjs                               # write the kind rule into the components scanner, which runs in Figma; --check: exit 1 when it differs
node tools/shared/kb-restated.mjs --check                         # every [required] knowledge line points at an owner; --count: those with none
node tools/shared/kb-restated.mjs --since <rev> [--root <dir>]    # the restatement candidates on knowledge lines changed since <rev> (review.md point 7)
node tools/shared/plan-gaps.mjs <plan folder> --final              # before a plan is put to the person: each gap whose way is only an idea, each line still open
node tools/shared/kb-facts.mjs --spec                              # check each fact's spec pointer resolves in the pinned sources
node tools/shared/cloud-draw.mjs --broker                         # one cloud session served to the runs a draw starts; ends when its input closes
node tools/shared/door-time.mjs [<request>]                      # the door's landed pieces recorded; one request beside their median and 90th, exit 1 past it
node tools/shared/ship.mjs [<name>] | --wait <request>           # bin/ship: a branch through the door, waiting for its end (W1.3), read first by read.mjs's one reader (W1.8), refused, unread, while another door/* piece holds its commits (one piece of a stack at a time)
node tools/shared/after-main.mjs                                 # bin/after-main
node tools/shared/door-names.mjs --set | --check                 # bin/door-names: the door's private names (DOOR_NAMES) set from project-names.sh, or checked
node tools/shared/gate-base.mjs --check-base                     # a check run's base
```

`bin/land` runs `land.mjs`; the [bin README](../../bin/README.md) documents `bin/`.

## What is in the folder

| File | What it gives |
|---|---|
| `walk.mjs` | one walk of a repo's files |
| `added-lines.mjs` | diffs' added lines |
| `repo-config.cjs` | reads a repo's `snapshot.config.json` |
| `green-tags.cjs` | reads the `green/` and `project-green/` tags of commits checked green |
| `quiet-git.cjs` | git that never waits on a person (`quietEnv`), `gitIn`, `whyOf`, time bounds, `runGroup` killing a child's tree |
| `toolkit-pin.cjs` | the toolkit commit a project pins (`toolkitPin`): its one reader, writer and judge (`pinOf`) |
| `privacy.cjs` | a private project's alias, and the masking of its label in a land's lines |
| `push-hook.mjs` | whether a repo's pushes run its check |
| `dep-links.mjs`, `pnpmfile.cjs` | links to installed packages: none into a removed worktree, no pnpm write through one |
| `check-cache.mjs` | `bin/check`'s lock and green-run cache |
| `gate-base.mjs` | whether a branch predates a gate, which then only warns |
| `facts.mjs` | files resting on Figma or the browser |
| `cases.mjs` | a test's cases, printed and counted |
| `count.mjs` | a check's items |
| `gaps.mjs` | what a source left unsaid |
| `plan-gaps.mjs` | a plan's gaps |
| `hash.mjs` | SHA-256 |
| `json-pointer.mjs` | JSON pointer |
| `scratch-repo.mjs` | a test's git repo |
| `tally.mjs` | case counts |
| `lock.mjs` | the one measuring lock, and a lock per key (a draw's Figma file) |
| `fs-events.mjs` | macOS file-watch events that say nothing new |
| `worktree.mjs` | worktrees, and commits main lacks |
| `land.mjs` | `bin/land`: to main, beside the door |
| `door-time.mjs` | the door's measure (W1.2) |
| `land-projects.mjs` | projects' contracts, re-derived after a merge (`after-main.mjs`) |
| `check-summary.mjs` | the failed steps `bin/check`'s summary names |
| `owed.mjs` | what lands left unjudged |
| `owned-run.mjs` | what ends with its caller, and what runs under it too |
| `land-bench.mjs` | what land.mjs's suites share |
| `train.mjs` | `bin/train`, reviewed branches handed to bin/land |
| `phases.mjs` | phase targets |
| `land-counts.mjs` | each gate's number, by land (`bin/status --counts <stage>`) |
| `phase-checkout.mjs` | `bin/status --checkout`: what a stage left behind |
| `status.mjs` | `bin/status`: a staged plan's tables, stage exits, `--progress` (phases, milestones) and `--due` (reports owed) |
| `work-metrics.mjs` | whether the work method (toolkit-standard §D 28) helps, per land and branch |
| `land-gap.mjs` | `GAP`: how far apart one land's commits on main may sit |
| `cdp.mjs` | the Chrome DevTools client |
| `outline.mjs` | the outline a style paints (an `auto` one at any width), for reader and parity probe |
| `page-place.mjs` | a rendered box's grid lines, for the same two |
| `paint-order.mjs` | which of two elements paints on top, for the same two |
| `machines.mjs` | `bin/status --machines`: each project origin's `wip/*` branches with commits main lacks |
| `chromes.mjs` | kills `cdp.mjs`'s orphaned headless Chromes |
| `figma-route.mjs` | a job's route to Figma: bridge, cloud or REST |
| `free-port.mjs` | a free port for tests |
| `busy.mjs` | CPU load for a test, ending with it |
| `origin.mjs` | whether a request comes from Figma |
| `figma-rest.cjs` | the one rule for a rate-limited (429) Figma REST call |
| `real-path.mjs` | a path in its on-disk spelling |
| `trial.cjs` | a branch's guard against writing a real project, and the copy to try on |
| `judged-run.mjs` | a check's command over a project as a land judges it; `--site` a site built from that copy, `--build-site` building one |
| `output.mjs` | the same written file for the same input |
| `dependents.mjs` | a changed file's readers, by distance |
| `import-closure.mjs`, `module-names.mjs`, `strip.mjs` | the files a module runs through; the modules a file names; its code uncommented |
| `stale-self.mjs` | restarts a service once its files change |
| `dialect.cjs` | which English spelling a project uses |
| `names.js` | how a component's Figma name is shown |
| `selectors.mjs` | selector specificity |
| `slug.mjs` | a name as one kebab-case slug, in any script |
| `overrides.mjs` | what a screen may set inside a placed component; the screens skills' shared classes, reset, plan and counts |
| `screens-walk.js` | a product file's screens as the screens skills read them: pages, walk, placed instances, judge (Figma's reset on a clone) |
| `screens-session.mjs` | the node side of those skills' sessions: exempt pages, library keys and token, the script's prelude, a run's service |
| `draw-target.mjs`, `cloud-draw.mjs` | the one door into Figma, refusing draws outside the scratch file or into a production library; the cloud's carrier |
| `screens-diff.mjs` | a screen at a saved version against now, by REST: each differing field (`--file --version --screen`), or `--versions` |
| `fake-clone.mjs` | a stand-in Figma for tests; clone, reset and swap behave as live |
| `fixtures/slug-corpus.mjs` | every slug copy's test names |
| `part.mjs` | a suite's parts |
| `built.mjs` | what a test's copy of the tree leaves out |
| `prop-attr.mjs` | a prop's name as an HTML attribute |
| `colour.js` | sRGB, contrast ratio and OKLab maths |
| `web-names.mjs` | names HTML, ARIA, CSS and frameworks keep |
| `code-names.mjs` | names a generated component binds |
| `scopes.mjs` | a script's syntax tree, each name tied to its declaration |
| `text-units.js` | line height and spacing per font size |
| `knowledge.mjs` | an interface file's knowledge pages |
| `kb-quotes.mjs` | a knowledge page's quotes, checked at their source |
| `project-knowledge.cjs` | a project's product file, decisions and guidance |
| `code-inventory.mjs` | what a code library contains |
| `model-routing.json` | the model and effort per task family |
| `model-routing.mjs` | reads `model-routing.json` |

Full jobs and users: [What each file gives](REFERENCE.md#what-each-file-gives).

## How it fits

- [tools/parity](../parity/README.md), [tools/ui-check](../ui-check/README.md) and the docs checks drive Chrome through `cdp.mjs`.
- Some files are copied, not imported, into a plugin or skill; a test holds each copy to its source.

## Test

```sh
for t in tools/shared/test-*.mjs; do node "$t"; s=$?; [ $s = 0 ] || [ $s = 77 ] || exit 1; done   # 77: skipped (test-cdp.mjs without Chrome)
```

See [Tests](REFERENCE.md#tests).
