# Component contract

This folder turns a component's Figma drawing into a contract: what the drawing means, in words no platform owns. The stored spec, `figma.json`, measures the drawing. The contract, `contract.json` beside it, says the props, their defaults, the parts, what each prop changes and which combinations do not exist. Code, agents and docs read it.

## Status

Paused since 29 December 2026, while a new round trip is built. Until it takes this folder's parts over, change the code here only to mend what breaks a project or a landing, or to hand a part over. A commit that changes a `.mjs` or `.cjs` file here says which, in ten letters or more: `Old-tool: <why>`.

Each library snapshot writes a contract beside every stored spec. A check holds each contract to its spec, and `check-rebuild.mjs` every stored variant to rebuild from it.

## What it needs

- Node.
- A project's stored Figma snapshot, with its component specs.
- Chrome, to read code.
- The Desktop Bridge to draw, or Figma's cloud.

## Run it

```sh
# from a toolkit branch not on origin/main, the commands here that write refuse a real project; run them on a copy:
# node tools/shared/trial.cjs copy <label>, then under the TOOLKIT_PROJECTS_ROOT it prints (tools/shared/trial.cjs)
# write every contract beside its spec (after a derive.cjs change, bin/land does this once it lands); a project under another
# projects root needs that TOOLKIT_PROJECTS_ROOT: without it, write.cjs refuses and names it
node tools/component-contract/write.cjs <components dir> [--only <folder>…]

# from the contract to code: stylesheets, then markup and stories; a component Figma renamed or deleted has its
# generated files removed (a renamed one's written under its new name), and --check names the hand-written ones left
node tools/component-contract/to-code.mjs --project <label> [component…]
node tools/component-contract/to-code.mjs --project <label> --check
node tools/component-contract/to-markup.mjs --project <label> --framework react
node tools/component-contract/to-markup.mjs --project <label> --check

# from code back to a contract, and back into Figma
node tools/component-contract/from-code.mjs --project <label> <component>
node tools/component-contract/from-code.mjs --project <label> <component> --rebuild --code-only
node tools/component-contract/to-figma.mjs <contract> --run --project <label> --into <scratch fileKey> [--looked <keys file>] [--folder <library folder>]   # --folder: which of two library components of one name it is held to
node tools/component-contract/to-figma.mjs <contract> --verify --project <label> --into <scratch fileKey> [--drew <set id>]
node tools/component-contract/to-figma.mjs <contract>… --lookup <keys file> --project <label> --into <scratch fileKey>
# (a library not drawn into is looked up over REST, read-only, no plugin run in it: rest-lookup.mjs)
node tools/component-contract/to-figma.mjs <contract> --patch <set id> --base <contract> --project <label> --into <scratch fileKey>   # the library itself only from the contract editor, once the person confirms the update
node tools/component-contract/to-figma-tokens.mjs <tokens.json> --compare|--run --project <label> --into <scratch fileKey>   # a token file as variables; --compare only says
node tools/component-contract/looks.mjs --project <label> [components…] --out <dir>
# --verify reads the drawn set over REST where it can (rest-read.mjs, the snapshot walk in rest-walk.mjs), proved by:
node tools/component-contract/compare-rest-walk.mjs --projects <label,…> [--only <folder,…>]

# the whole round trip held to its goal
node tools/component-contract/eval.mjs --project <label> --fields --causes --diff --panel --check
node tools/component-contract/eval.mjs --project <label> --accept [--lose <component,…>]   # a component given up as the same is named
node tools/component-contract/eval.mjs --project <label> --make-panel <n>
node tools/component-contract/eval.mjs --project <label> --make-held-out <n> [--seed S]   # components off the panel, drawn with it by --held-out, reported apart, never accepted
node tools/component-contract/eval.mjs --project <label> --draw <scratch fileKey> --panel --held-out   # a drawing still in the file is kept where nothing it is drawn from moved and no library it takes from was published since; what is drawn is said with why; --redraw draws every one
# the screens leg: each stored screen remade from clean library instances in a copy of the screens file, read back by id
# and compared part by part (rows in round-trip/screens.json). A project's library is never drawn into; its screens file
# only with --in-place, a version saved first. It is the round trip's measuring tool, never a skill: moving screens to another library is figma-screens-repair's `--to-library`, in place; any other file it registers never
# (to-figma screenTargetRefusal, asked by both commands). --reference reads the stored screens at a git revision (one
# taken before a library swap). A screen's template the screens file holds is placed from the main its snapshot
# recorded; everything else comes from the source library by published name. What the clean drawing carries and what it
# does not: props, a text prop's words, slot content and a screen's pictures (read over REST from the screens file at the reference's
# time, put by name and place) are carried; a library layer the original hid by hand, which no property of its component
# hides, is not: the drawing shows it and the leg lists it apart as the original's override (`overrides`), for a person
# to rule on, never as the drawing's difference. Nor are words set on a text no text prop drives, nor any other change
# the screens audit raises (one test, tools/shared/overrides.mjs). A binding Figma refuses on a node (a text's maxWidth) is drawn as its
# value and said.
node tools/component-contract/eval.mjs --project <label> --screens --draw <copy or empty fileKey> [--reference <git rev>] [--library <fileKey>] [--in-place | --redraw-templates] [--pictures-at <version id>] [screen ids…]   # templates first, each drawn from every layer its screens show (two cases side by side, a list and its empty state, as the original held them), each screen an instance showing its own and hiding the rest by hand; --redraw-templates: a template the file holds with content drawn again; into a file that holds none of the frames, each drawn new
node tools/component-contract/to-figma.mjs <screen contract> --run --project <label> --into <fileKey> --screen <frame id|new> [--template] [--redraw-template] [--in-place] [--library <fileKey>]   # one screen, as --screens draws each; with --library, every component, style and variable is taken from that library by its published name, never drawn into it
# screens by the route tools/shared/figma-route.mjs chooses (figma-standard rule 63); each screen's pictures read over REST from the screens file at the reference's time; a library layer the original hid by hand listed apart as its override
node tools/component-contract/eval.mjs --project <label> --figma-stale   # each ledger set's Figma readings stale by today's inputs, one JSON line
node tools/component-contract/eval.mjs --project <label> --stale-today --legs figma,self,second   # each ledger set's readings stale, unread or (self) not read twice the same today, one JSON line (status.mjs --meets reads it)
node tools/component-contract/eval.mjs --project <label> --standing [--reader-only]   # every component read, self and second, today (rows and where each is, assisted rule:at, unsaid, predicted, cut, not compared, tiers, stale, nothingCompared where no combination was; beside them `given`, the project's specs and tokens hashed; a ledger set's one not read: unread; --reader-only: stale by reader code alone, no inputs made), one JSON line (bin/train ready holds a front's to main's by regressedOf, and refuses a copy that reads none)
node tools/component-contract/eval.mjs --project <label> --self --twice --panel --held-out   # read twice; each reading the same both times marked `repeated` in taken.json
node tools/component-contract/eval.mjs --project <label> --second --changed --jobs 4 --panel --held-out
node tools/component-contract/eval.mjs --project <label> --panel --held-out --diff --round   # the held-out set's self and second lines apart from the panel's
node tools/component-contract/eval.mjs --projects <label,label…> --legs self,second --jobs 4 --log <file>
node tools/component-contract/measure.mjs --root <dir> --projects <label,label…> [--legs self,second | self-twice,second] [--jobs 4] [--out <dir>] [--anyway]   # a stage's full measure (refused while a project's fresh reading is under the bar, unless --anyway): derive where stale, tokens, each leg read in full, the round and its share (each audit setting the project's own origin/main records that a copy lacks or holds otherwise is named first, its section alone where a component may key it; `repo`, `draw` and `_…` aside); at the bar, self read twice, the round again and the exit verdict; each project its own chain; waits on bin/land's queue first, stops at once where main moved past its pin, and says each unit that fell from strict since the last measure (`fall:`, exit 1) or rose (`rise:`)
node tools/component-contract/eval.mjs --projects <label,label…> --mechanisms --top 25 --near 15
node tools/component-contract/integrate-read.mjs [--bisect [--onto <ref>]] --tree <worktree> --base <log dir> [--root <dir>] [--out <dir>] <label>=<component,…>…
node tools/component-contract/eval.mjs --projects <label,label…> --draw --log <file>   # each panel into its draw.scratch, kept by the same rule, one service for the run, up to 3 libraries at once (--jobs 1–4), each draw holding its file's lock
node tools/component-contract/eval.mjs --project <label> --adopt-legacy <scratch fileKey>   # (or --projects a,b: each draw.scratch) private plugin-data records copied to shared, through the Bridge, once per file; the cloud draw asks for it
node tools/component-contract/eval.mjs --projects <label,label…> --offline-figma [--check]   # the Figma leg's drawing in Node, no Figma; --check against the base's
node tools/component-contract/offline-figma.mjs --check-registered   # every round-trip library's, as bin/check runs it
node tools/component-contract/offline-figma.mjs --draw <out.json> <label,label…>   # libraries' panels drawn, as JSON; the gate runs HEAD's own code and only draws with the base's
node tools/component-contract/offline-figma.mjs --node-sets <plugin-api.d.ts>   # the stand-in's node types, made again from the plugin typings
node tools/component-contract/reading-gate.mjs --check-registered   # every project's accepted self, second and browser readings (the browser one needs Chrome: none installed is a skip), re-read under this change's code and its base's, as bin/check runs it; an accepted component both sides refuse the same way (kind and message, from `eval.mjs --outcomes`) is said `stale:` (re-accept it), not a skip; a component whose self reading breaks an accessibility rule the base's does not, or breaks one more often, is refused by component and rule; each public root's library with a rounds ledger has its self panel read on a copy and held to that ledger (`outside:` lines), none while `OUTSIDE_PAUSED` is set
node tools/component-contract/reading-gate.mjs --stale-registered   # warns of accepted browser readings that cannot be read now (`eval.mjs --refusals`, no browser); bin/check runs it as s_stale_accepted
node tools/component-contract/reading-gate.mjs --reads <rev>…        # the toolkit files the gate runs at those revs (the reader's code, the gate's own, the re-derive's, and what they read by path), one a line: what bin/land blames a red reading gate on
node tools/component-contract/reading-gate.mjs --warm             # fills the outside-reading cache on this tree, never refuses (paused since 2026-12-29 with the outside reading itself: `OUTSIDE_PAUSED`); bin/land starts it on a spare slot while it waits
node tools/component-contract/reading-gate-replay.mjs [--tip <rev>] [--n 30] [--out <file>] [--cross-check]   # the last 30 lands replayed from git: whether the gate ran, whether any function its legs reach moved, the needless runs counted
node tools/component-contract/eval.mjs --project <label> --mutate [--sample 10] [--seed 1] [--check]
node tools/component-contract/eval.mjs --project <label> --browser [--jobs N] [--outcomes <file>] [components…]   # --outcomes: each refused component as { kind, message } JSON, what the land's gate reads
node tools/component-contract/eval.mjs --project <label> --refresh [--legs self,second,browser] [--jobs N]   # every stale reading read again; one whose rows come back the same is current again

# the spec and the contract held to Figma's own REST API (a token: bin/set-key figma)
node tools/component-contract/oracle-figma.mjs --project <label>[,<label>…] [--cache <dir>] [--offline] [--out <rows.json>] [--version snapshot|latest] [--interval <s>]
# phase 2 (contract → code) held to an outside oracle, without from-code
node tools/component-contract/oracle-dom.mjs --project <label> --panel --max 200 --out <file>
node tools/component-contract/oracle-dom.mjs --project <label> [components…] --pixels --pixels-max 4 --images <dir>

# which contract is official, and a component's properties table
node tools/component-contract/official.mjs --project <label>
node tools/component-contract/contract-rows.mjs --live <project> <page name…> --file <library key>
```

Each script's header gives its usage; [modules](REFERENCE.md#modules) says what the main flags do.

## What it reads and writes

It reads a project's stored specs and, for the code commands, its rendered code, and writes `contract.json` beside each spec. The code commands write generated, never hand-edited stylesheets and markup into the project's repo. A project may instead make its own contract files official.

## What is in the folder

| File | Job |
|---|---|
| `derive.cjs` | reads a spec into a contract and checks it rebuilds |
| `layers.mjs` | draws one combination from the contract's layers |
| `edge-store.mjs` | keeps the hooks components set on what they place |
| `fold-states.mjs` | folds a focus boolean into its state |
| `write.cjs` | writes every contract in a folder |
| `rules.mjs` | the translation table between Figma, the contract and CSS |
| `rules-paint.mjs` | paints |
| `css.mjs` | turns a contract part into CSS declarations |
| `to-code.mjs` | writes each component's stylesheet |
| `to-markup.mjs`, `control-kinds.mjs` | writes each component's markup, mapping and stories, by stated kind |
| `line-box.mjs` | writes Figma's Auto line height as px |
| `site.mjs` | renders a library with no project code |
| `static-gates.mjs` | judges a generated component beside its accessibility |
| `served.mjs`, `faces.mjs` | serve that page, checking the faces its text draws in |
| `from-code.mjs` | reads code back to a contract |
| `read-cache.mjs` | keeps the self reading's page answers (`TOOLKIT_READ_CACHE=off`: none) |
| `to-figma.mjs` | draws a contract in Figma as a component set |
| `placed-parts.mjs` | a placed instance's parts, for the compare |
| `gap-list.mjs` | a drawing's gaps |
| `to-figma-tokens.mjs` | draws tokens as variables, in the scratch file |
| `lend.mjs` | the bridge's imports, by the cloud route (`tools/shared/cloud-draw.mjs`, its `--broker`) |
| `looks.mjs` | compares the drawn set with the library by pixels |
| `geometry.mjs` | holds the drawn set's layers to the library's |
| `offline-figma.mjs`, `reading-gate.mjs`, `opened-files.cjs` | run the drawing and self legs on a change and its base, noting files opened |
| `panel.mjs` | reads a library's fixed round-trip panel |
| `stored-state.mjs` | rows Figma will not draw again |
| `mutate.mjs` | proves each compare catches known changes (`eval.mjs --mutate`) |
| `eval.mjs` | runs the whole round trip and scores it |
| `kind-scripts.mjs` | each read's scripts, kept by `--write` |
| `integrate-read.mjs` | refuses a branch that raises a component's count |
| `oracle-figma.mjs` | holds spec and contract to Figma's REST API |
| `oracle-figma-fixtures.mjs` | its suites' shared layers |
| `part-chains.mjs` | where each part sits in the markup |
| `oracle-dom.mjs` | holds the rendered code to the contract |
| `official.mjs` | says which contract is official |
| `stated.mjs` | parts what Figma can say from the rest |
| `renames.mjs` | the names callers used, old to new |
| `contract-rows.mjs` | a component's properties table, from its contract |
| `analyze.mjs` | a library's own contradictions |
| `clashes.json` | Figma-code clashes |
| `phases.json` | targets |
| `capabilities.json` | Figma and CSS sides, for `feature-fields.mjs` |
| `figma-facts.json`, `browser-facts.json`, `probes/` | the Figma and browser facts the translation rests on |
| `coverage.mjs` | counts what the tests cover |
| `contract-fields.mjs` | remakes `contract-fields.json` in Chrome |
| `probe-dash.mjs` | measures Chrome's dashes |

See [modules](REFERENCE.md#modules) and [data files](REFERENCE.md#data-files).

```
split by job: import the first name only
to-code.mjs     component-facts.mjs    kind, element, names, focus ring
css.mjs         css-strokes.mjs        a stroke's sides, outline, gradient
to-markup.mjs   to-markup-props.mjs    what it reads off a contract
                to-markup-insides.mjs  what a placed component draws
                to-markup-build.mjs    the element tree
                to-markup-part.mjs     one part of it
                to-markup-when.mjs     when a part draws, simplified
                to-markup-ties.mjs     what a kind's parts refer to
                to-markup-icons.mjs    the project's stored icons
                to-markup-write.mjs    the tree written out
eval.mjs        eval-causes.mjs        rows folded to causes
                eval-compare.mjs       what counts as the same
                eval-report.mjs        accepts, ledger, report
                eval-draw.mjs          --draw
                eval-today.mjs         what is stale
                eval-legs.mjs          the runs
from-code.mjs   from-code-boxes.mjs    words, glyphs, boxes, layers
                from-code-looks.mjs    rings, borders, tokens
                from-code-type.mjs     a text's type, what it leaves unsaid
                from-code-props.mjs    axes, arguments, slots, modes
                from-code-parts.mjs    a placed part
                from-code-figma.mjs    the reading as Figma holds it
                from-code-sources.mjs  where it reads from
                from-code-places.mjs   insets, centring, turns
                from-code-run.mjs      the run
                from-code-page.mjs     a page walked and sized
                from-code-paint.mjs    paint as tokens, the design's names
                from-code-marks.mjs    a mark's graphic, lengths, colour
source-of.mjs   a split file's whole text, for cases that read it

the principles' counters, on the sample (--count, --items)
same-output.mjs   each converter again on another day, folder,
                  locale and order (--by <which>)
reads-twice.mjs   code read back twice (--record reads)
ships.mjs         the code as a project would ship it, by part
html-content.mjs  what each HTML element may hold
html-rendering.mjs  what the browser gives each HTML element, taken back by the sheet
```

## How it fits

- **The drawing is faithful to the code.** `to-figma.mjs` draws every prop the code exposes and every part it renders. Differences from the library belong to the audit. Ask before excluding anything.
- [REFERENCE.md](REFERENCE.md) holds the detail: every module, [the contract's shape](REFERENCE.md#the-shape-contract-1) and how it is checked.
- [snapshot](../snapshot/README.md) stores the specs this folder reads.
- [parity](../parity/README.md) holds code to the spec, which stays the source of truth.
- [contract-editor](../contract-editor/README.md) writes a contract before anyone draws the component.
- "Contract" here means the component's, not the routing contract in `tools/snapshot/projects.cjs`.

## Working the round trip

The round trip judges the machinery, never components. Every finding becomes a pipeline fix, tested on a made-up contract. A fix found on one library is measured on every library before it lands, with no rise anywhere.

- One measure command, from a pinned worktree: `measure.mjs --root <dir> --projects <label,…>`. Re-read only what moved (`eval --projects`).
- Each multi-library run appends one line per leg to `round-trip/rounds.jsonl` (`--round`). Accepting refuses stale readings unless `--accept-stale`.
- Every land redraws the Figma leg offline and re-reads the self legs; a `Reading:` trailer excuses its component, `Reading-cause:` a held-out one. None excuses a share under 95%. After one touching drawing, redraw every library live (`--draw`): a flipped component blocks the next land.
- A push judges a reading by the project's own inputs alone (`--pinned`).
- [Fixing from a reading](REFERENCE.md#fixing-from-a-reading): how many at once, and what a fixer is told.
- Look at the drawn pages before reporting a number: a visible difference with no row is a gap in the measure, fixed first.

## Test

```sh
node tools/component-contract/test-contract.mjs
```

Each module has its own `test-<module>.mjs`, and `bin/check` runs every one. Chrome tests skip without Chrome.
