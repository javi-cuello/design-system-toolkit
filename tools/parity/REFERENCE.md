# Parity reference

The detail behind the parity engine's [README](README.md): the mapping format, each module's job, the tests and environment, what keeps a run fast, and every fact a project supplies. The method (what is compared, the gates, waivers, what a red means) is the [design-code-parity](../../skills/design-code-parity/SKILL.md) skill.

## Comparison flags

The comparison also takes `--draft` (every other component the library and its Storybook share, with a mapping drafted by rule, to start a person's map from, never a finding), `--rebuild` (their Storybook built again though nothing it is built from changed) and `--auto-pair` (every element paired by rule and the map's own pairings ignored, to measure the rule against the map).

## The mapping format

One format for every project, keyed by Figma's own names, wherever it lives (a governed repo's `parity.mappings`, or a compared library's `code.parity.mappings`):

| Field | Holds |
|---|---|
| `storyId` (or `route`) | where the component is drawn |
| `root`, `state` | the component's element, and where a pointer state is forced (`state: { layer }` names a layer) |
| `axes` | Figma prop → option → the args it sets, `{ pseudo }` for a forced state (with args beside it, a state over a value the product holds: both are sent), `{ pseudo, narrows }` for a boolean that turns another axis's forced state (`narrows`) into this one and does nothing away from it, or `{ skip: why }` |
| `props` | Figma prop → what no option says: `arg`, `code` (the component's own prop), `fixed` |
| `layers` | stored layer path (`Content > Label`, `Aside#2`) → selector, or a ruling `{ selector, fields, why }` / `{ skip: why }` |
| `layersWhen` | `[{ when: { Axis: word \| [null, word] }, layers }]`: paths that are another element in the variants whose every axis is at one of its words (null: the name leaves the axis out), laid over `layers` there; to-markup writes it where a variant numbers two namesakes otherwise (the second alone is plain) |
| `unnumbered` | stored path → why to-markup left two namesakes at it one path (a part from outside drawn among them, a prop no variant name spells): said by from-code's governed reading where it refuses that path; the engine reads nothing of it |
| `page` | what puts the page in the state measured (`click`, `hover`, `press`, `fill`, `scroll`) |
| `variants`, `waivers`, `unmeasured`, `controls`, `sample` | the governed run's own (gates) |

A governed run reads what is left out as unrendered (gate 3); a comparison joins it by rule (`joinProp`, `pair.mjs`). A compared component needs no entry at all: its story is found by its name (`findStory`, which refuses where more than one title or story could be meant, and the reading says how it was found), and each design prop is joined to the story's argTypes by name, or by values alone, its values by their words or a size word's short form (`effectiveProps`, `valueJoin`); a rule with two candidates joins neither (`onlyOne`), and the prop is listed as ambiguous with both, never settled by its values instead. An entry holds only the exceptions (an enum's arg, a value no word joins, a skip), and every key it holds says why in its `why`, keyed by the Figma prop or the key's own name (`exceptionsUnsaid`; a skip's reason and a layer ruling's own `why` count, a note does not); one that does not is refused as a finding about that component. A design axis no join reaches is listed in the reading (`unmatched`); every value the code was never driven to is a difference eval counts (`unoffered`), each with its cause, so an axis held reads apart from one the code lacks (`axis-unjoined`, `ambiguous`, `axis-held`, `no-option`, `state-not-forced`), and only the person's skips are left uncounted (`skipped`). A refusal is printed with its kind last (`[refused: story-not-found]`, `unsaid-why`, `nothing-paired`, `faces-unserved`), exit 3: eval counts the run's refusals on a line of their own and never stops on them, however many share a kind; a build that is not the library's (an index with no stories, or titles that meet no component's name) is a usage error, exit 2. A comparison works in the contract's ids, read through `contractEntry` and the component's bridge (`tools/component-contract/derive.cjs` `bridge`), which never inverts an id.

## Modules

| File | Job |
|---|---|
| `notCompared` (in the report) | Every value the design defines that no measurement covers, with why: a field a ruling leaves out (its `why`), one no element in the story shows, a layer no rendered combination draws (shown only by a prop the map holds fixed), and the prop values the map skips. Parity › Visual shows each as a "Not compared" row; `tools/docs-site/check-parity-pages.mjs` holds a project's built page to its report, a warning in `bin/check`. Elements the defaults do not draw are paired where one prop moved from its default draws them |
| `watch.mjs` | The code audit keeps itself current: `node tools/parity/watch.mjs <label>` re-runs `external.mjs` when the snapshot, the parity mappings or the code's component and Storybook folders change (the docs service calls it per project). Each component's result carries a hash of what it depends on (its contract, its map entry, the built Storybook, the tokens, the engine), and an unchanged component is not re-measured: with nothing new a run is the browser's start (about 6 s on one project's nine components, against 37 s for all). `watchStories` keeps a project's own Storybook, the folder its docs serve (`paths.storybook.dir`), built from `parity.host.build` when an input changes: `--stories <label>` builds once, through `session.mjs` `buildStories` (the same hash stamp and install step a parity run uses, built beside the folder and swapped in). |
| `pair.mjs` | Which rendered element each contract element is: the one the markup names as it (`data-figma-id`, or the generator's `data-part` with every part above it), whatever it draws there; else the one element showing every value the contract element defines (its paint and its spacing placed apart, since code often splits them), children before parents. Two elements that could be it are told apart only by its literal words, or by holding what its children were paired with; otherwise it is unpaired, and the reading says which kind (none shows it, several do, or one drawn as two parts beside each other) with the candidates (`unpairedSaid`). Nothing is placed by its order, by what is left, or by the most values. Selectors from the library's own classes, else a path. Tested by `test-pair.mjs` |
| `external.mjs` | The code audit: a library someone else built, rendered in its own Storybook and measured against the design's component contracts (`tools/component-contract`), for every prop combination the contract allows. Opened by `openLibrary` through `loadParity` and the engine's one session (`session.mjs` builds their Storybook into the project's home, where the docs site serves it), the mappings read in the one format (above: the story, a value spelled differently, and rulings: a layer placed or compared otherwise than the rule does, or `skip` with why) into the contract's ids by `contractEntry`; writes `parity/report.json` in the project's `parity` folder, shown on the docs site's Parity › Tokens, Properties and Visual pages: the design's variables, text styles and effects against the library's generated token files (effects matched by what they draw), each design prop against the code prop that does its job, joined by rule (the same words, less a trailing "text", a shared vocabulary, an enum the code accepts) against the component's API read from its own types through what it extends down to its framework's (the library's `framework` profile, audit-defaults `frameworks`; the platform's props and the shared vocabulary are audit-defaults `codeProps`), with the map overriding only what the rule cannot know (a value spelled differently), and what each element draws. A colour written differently that draws the same over what is behind it is reported apart from a real difference. Tested by `test-external.mjs`. |
| `adapt.mjs` | Figma, translated once: a variant or frame plus its mapping in, expectation documents resolved for the tier out (`adapt`), what the probe must read for them (`plan`), which mapped layers a sibling variant draws an effect or stroke on (`carriers`), and gate 10's declaration of every spec key (`SPEC_KEYS`) with its check that a declared rule is actually read (`unreadRules`). A token, style or paint it cannot resolve is an `unresolved` row, never a skip |
| `placed.mjs` | What an instance places: its library spec by the key it records (`libraryIndex`), the variant of it (`placedVariant`), its properties and their types (`propsOf`, `statedType`, `propTypeIn`), and what of a run could not be told (`unstated`, `unstatedLines`). Tested by `test-placed.mjs` |
| `adapt-keys.mjs` | Gate 10's declaration (`SPEC_KEYS`, exported through `adapt.mjs`): each key a stored spec node carries, with the rule that reads it or the reason none can |
| `page-only.mjs` | What the page holds and the design has no field for: a cursor, a z-index, a double border, a percentage width. The list is `capabilities.json`'s css-only cells; each has a reading here or a reason none can be (`UNREAD`), and a new cell with neither is refused at load. A layer the snapshot stores no fill for, and a fixed one it says no scrolling of, are said the same way. Each is a `pageOnly` row and one line of the run's summary: never a match, never a difference, never in the baseline |
| `states.mjs` | The state a variant is held in: a pseudo-class CSS has (css-values.json), or the design's own word where the library's settings give it one (`variants.pseudoClasses`, a component's `stateValues` over it). A word neither knows is `unresolved` on `$root`, never matched by its spelling. Where a mapping draws keyboard focus apart, a pointer's `focus` is held by itself |
| `part-names.mjs` | The name a pointer state's variant gives a layer, against the custom property a page written by to-code states it in. The stored spec says both the name and which layers are one part (derive.cjs `bridge`); no contract is read. A rename the page states no name for is said, never a difference: a name draws nothing |
| `layers.mjs` | Which node a mapped path names: exactly the layer at that path as the store spells it (`Content > Label`, `Aside#2`), or `$root`; nothing looser resolves (`layerAt`, `layerIndex`, `pathOf`) |
| `probe.mjs` | What is read off a rendered element, in the page: the props a plan asks in CSS's names (`width`/`height` the border box, an unset gap `0px`, `-stacking` and where children sit `-place-h`/`-place-v` read off the children's boxes, `-clipped`, the focus ring as drawn `-ring-*` and a ring inside the box `-inner-ring-*` (each with how it is drawn, `-ring-drawn`: an outline, whose width Chrome snaps, or a shadow, whose spread it reports as written), whether an edge is drawn `-stroke`, how text is cut on purpose `-max-lines` `-truncate`, the words `-text`, whether an element puts anything on screen `-rendered`, the axis it is mirrored on `-flip`), and with `core` the fixed record a baseline compares, positions document-relative; `measure` reads twice and names what moved |
| `hosts.mjs` | How a page is put on screen for the probe and refused when it did not take its tier or args: `storybook` (one story a page), `app` (the running product at a route, signed in), `fragments` (a site's component fragments many to a page, served at its own origin); `drive` puts a page in the state its frame draws (fill, click, scroll the window or the panel that scrolls) |
| `diff.mjs` | The one differ: expectation documents against measurements, one judged row per assertion keyed `Layer.prop`, waivers applied, a layer drawn where the design draws none reported as `-present`, an expectation the adapter could not resolve as `unresolved` (`diff`, `BAD`) |
| `schema.mjs` | What the differ can judge: the closed table of kinds and their comparators (`KINDS`, a few reading across the record or the layers: a radius against its box, a position against its measured ancestor, an instance's attributes and children), and of props a waiver key can name (`PROPS`) |
| `parity-report.mjs` | `saveReport`: the one writer of the parity run's saved verdict, one per component, that a docs site or dashboard reads. The code audit saves its own file (`external.mjs`, `report.json`) |
| `spec-keys.mjs` | Gate 10: every key a spec records is declared as compared or excused (`checkContract`, `checkDeclarations`, `REASONS`), and no excuse outlives its key in the walk (`staleExcuses`, toolkit-standard §D 10). `walkKeys` reads the keys the walk writes, and those inside its values, from its code; `tools/component-contract/test-walk-keys.mjs` holds each to `SPEC_KEYS` and the Figma leg |
| `waivers.mjs` | Gate 6: a waiver's shape (`checkWaiver`: an owner, a bound on a number, no field nothing reads), how it excuses a difference and when it is stale, across every target that declares it (`asWaiver`, `excuses`, `stale`, `staleAcross`, `keyParts`); an app waiver's `*` expanded onto a render (`appWaivers`) and each waiver's largest excused difference per target (`recordExcused`) |
| `shots.mjs` | Pictures, advisory: a page as the run left it (`take`), against the set the last accepted run kept (`compareKept`, `keep`), and a screen beside its frame's own picture by region with the contact sheet (`frameCells`; a picture older than its `figma.json`, store.cjs `readScreen`, is said "design picture stale" and not compared); PNGs read and written with zlib alone (`png`, `encodePng`, `pixelDiff`) |
| `pages.mjs` | Three gates over a project's own pages that no frame measurement sees, from `parity.pages`: `axe` (axe-core's WCAG 2.2 A and AA rules, through `tools/ui-check/axe.mjs`; `parity.pages.axe.disable` rules a rule out), `structure` (one `<main>` holding the one `<h1>`, heading levels that never skip, unique ids, named landmarks, aria references that resolve) and `overflow` (a box drawn outside the box meant to hold it, at the widths between the frames too); `node tools/parity/pages.mjs --repo <dir> structure [path]`, or `overflow` |
| `ax.mjs` | The accessibility leg. At each variant a component renders, it reads Chrome's accessibility tree under the root: each node's role, name, shown words, states and focusability. It runs axe-core's WCAG 2.2 A and AA rules and `tabindex` on the root (the vendored, pinned copy `tools/ui-check/axe.mjs` owns). It presses Tab from the root and records the stops. The spec's rules run on every component: each axe violation is a row `axe:<id>`. Four rows axe cannot see are added: a focusable node Tab never reaches, a composite widget's items taking several stops (composite read from axe's copy of WAI-ARIA), a state the variant names that no node in a role taking it reports, and an explicit role lacking a property aria-query requires (option and treeitem accept aria-selected or aria-checked, the standing exception in `aria-exceptions.json`). Where `knowledge/ui/components/<kind>.md` matches the component's name, its kb-facts block adds two kind rows: a first control in a role the kind lacks, and none of the kind's operable roles present. With no such page the kind is said unmeasured, and the spec's rules still run. Each row names the fact it bears on and fails the run. from-code records the same read per combination (`a11y`); eval reports it beside its headline |
| `baseline.mjs` | Gate 12: this run's measurements against the last accepted run, in exact numbers, and each waiver's largest excused difference per target beside them |
| `measurements.mjs` | `unstable`: two passes of one render compared, naming layer, property and both values |
| `values.mjs` | Parsing what a browser reports (colour in every spelling Chrome uses, `oklab()` and `oklch()` included; a stroke on some sides drawn as offset rings, `sideStrokes`, the inverse of css.mjs's; shadow, gradient) and a Figma style name's CSS weight (`figmaWeight`, over `WEIGHTS`, the DTCG aliases, and back with `weightName`): the toolkit's one reading of each, which the code audit, the contract tools, the editor and the system MCP import and the sandbox scripts copy under test; what counts as equal is `schema.mjs` |
| `same-as.mjs` | "Same as…": a design prop and a code prop a person pairs where the code renamed it and no rule could tell (`node tools/parity/same-as.mjs --project <label> <component folder> <design prop> <code prop> --why <reason>`), written into a compared library's mapping JSON under the prop's Figma name as `{ code }`, values it held kept, the reason beside it in `why` (none is refused); a governed repo's parity.mjs is code, so the line to add is said instead. Parity › Properties offers each pair as a command to copy, its `--why` left empty for the person to write, on a design prop joined to no code prop (not checked, or only in Figma) beside the code props joined to nothing. Tested by `test-same-as.mjs` |
| `lessons.mjs` | toolkit-standard §D 8's trigger: what a project rules anew — the mapping's waivers, decisions and `'unset'` rulings, and the stylesheet comments that explain a deviation from the design (`deviations`, under `parity.stylesheets`) — listed when a run is accepted as lessons to triage (`lessons`), one line per ruling however many targets share it, with a toolkit candidate where another registered project rules the same property in the same words; the index of what was listed is kept with the accepted suites (`lessonsIndex`); an accept with lessons is refused until `--triaged "<where>"` says where they went (`triage`) |
| `timing.mjs` | Where a run's time went: every phase timed, per run and per target (`timer`), printed (`summary`) and saved beside the measurements as `timing.json` (what the run could not state, or a rule supplied, is `unstated.json` there, `placed.mjs` `unstated`); the accepted run's time is kept with the accepted suites — the faster of what was held and the run's own, so an accept made under load does not raise the bar (`keep`) — and a full run more than a quarter slower on the same scope — a full run's scope names its target count (`scopeOf`), so a library that grew is a new reference, not a slowdown — prints a warning naming the phase that grew (`slower`); a warning, because machine load varies |
| `run.mjs` | The run, the CLI each project's `bin/parity` execs: `node tools/parity/run.mjs --repo <dir> [target …] [--accept [--triaged "<where>"]] [--shots[=<dir>]] [--gates]`. Every gate, then every variant each mapping renders, in every tier, measured and judged; the verdict saved through `parity-report.mjs`, the measurements held to the accepted run (`baseline.mjs`). A word names a target (its name or folder) or else its family (a mapping module's folder, a screen key before `--`: `contact` is every `contact--…` state) and scopes the run; a scoped run judges no backlog and accepts no baseline. Its summary counts one row per assertion per render; the same specs judged again on the running app beside their stories are counted on a line of their own (their reds are in the total), so a join of every judged row (`PARITY_ROWS`) sums more than the first line. A full run fails a bound wider than the difference it excused on its target (`looseBounds`) `--gates` runs only the gates no browser answers; `--shots` adds the pictures (`shots.mjs`), and with `--accept` keeps them. An option it does not know is refused, and so is a run with nothing to measure |
| `project.mjs` | A project as the engine reads it (`loadProject`): its `parity` facts, refused at load where one a run needs is missing (`checkFacts`), its snapshot and library, and every mapping, from either spelling (`axes`, or a `variants` list with the state and disabled siblings its `parity.variants` describes), as one target shape with what each variant renders (`expand`) and what no mapping renders (`unrenderedOf`); a screens file's `base` chain (`resolveBases`) `componentMappings(repo)`: each component's mapping by folder alone, no specs, tokens or host (to-code's sheet for markup written by hand). |
| `propose.mjs` | A screen's map proposed, not typed: the page put on screen by `session.mjs`, the frame laid beside it, and each layer gate 8 counts as unmapped (`screenCoverage`) paired with the element in its place and shape (a text by its words; an instance by the element `parity.instance` names for its component, a frame named for a component the library holds by that component's, unless it wraps an instance of it), selectors from an id, a landmark or a data hook (an id holding a React `useId` shape, `:r1:`, `«r1»`, `_r_1_`, anywhere in it, and a Vue `data-v-*` stamp, are none), quoted where CSS cannot read them bare, never a position (`wanted`, `collect`, `propose`, `selectorFor`); printed, with what nothing matched, and with `--write` merged into a JSON screens map, only what the entry lacks as the run reads it (`resolveBases`, then `layers`, else `nodes`), a `false` kept; a based entry read through `layers`, or a `layers` entry others inherit from, is refused with the rename to `nodes` that fixes it, never copied, and a refused merge writes nothing and exits 2 (`merge`); the file is replaced whole through a temp file, in its own indent, line ends and final newline (`serialise`). A map that is code, or none, is said, never written; a map not written yet is created, a link is followed and the file's mode kept. A new frame whose one child is an unpublished page component (its name or its component's hidden from publishing: a part of it, folder included, starting `_` or `.`, `hiddenFromPublishing` in `component-contract/layers.mjs`) is proposed for under it, as `rootLayer` (`pageComponent`). Read in window coordinates, as a scrolled frame draws. A selector for a repeated item names its first twin. Tested by `test-propose.mjs` |
| `session.mjs` | A project's pages, up: the story build made once per change and served, the running product started where it is not up and signed in, one browser with its windows pooled (`session`); a screen opened at its frame's window and driven into the state its mapping names (`screen`, `drivePage`, `screenWindow`, `scrollFor`). The run uses it, and so does a project's own tool that wants a page as the run sees it |
| `gates.mjs` | Every gate, as functions of the project and of what a run read: waivers (6, at load; also a `copy`, `runtime` or `children` path no frame draws or no selector maps), variants (3), backlog (2, with `RUNNER_CANNOT`), `codeOnly` (4), literals (5), overrides (18, 27; each layer judged by the property the snapshot's `links` tie to it and the values the instance states, an instance swapped for another, or a layer placing another component, by the swap those `links` say reaches it, a spec with no `links` read by its walk's release (`walk-releases.json` `before`): none linked, or not recorded; and what could not be compared a note naming the layer, save an instance whose variant nothing says; a slot's content is the frame's own and unsaid here, gate 8's to name), translation shapes (6, skill item 31), `staleCopies` (29: a library key any stored screen reaches through two imported copies), layer coverage of screens and components (8, 13), spec keys (10), stale mappings, the copy, DOM coverage (`DOM_COVERAGE`, run in the page), and what a project leaves off (`configured`, notes, never findings). `node tools/parity/gates.mjs --repo <dir>` runs the ones no browser answers |
| `../shared/serve.mjs` | The static server a run serves a built story tool from (moved to [tools/shared](../shared/README.md), since any tool may serve a folder on a free port) |
| `../shared/cdp.mjs` | The Chrome DevTools client every browser run drives (moved to [tools/shared](../shared/README.md), since ui-check, the docs checks and the contract tools use it too): `launch`, `newPage`, `navigate`, `findChrome` and the rest. |

## Tests

Tests sit beside them as `test-<module>.mjs`; the toolkit's `bin/check` runs
them by discovery, and a project's own check does not run them again (they
read nothing in a project). `../shared/test-cdp.mjs`, `test-probe.mjs` and
`test-hosts.mjs` need Chrome (`test-propose.mjs` and `test-ax.mjs` for their browser halves); without it they print `skip:` and exit 77, which bin/check shows as "skip", never "ok".

`test-watch-stories.mjs` holds `watchStories`: an input change starts one build, a write into the Storybook folder or `node_modules` starts none, a project with no story build is not watched. `test-watch.mjs` holds `watch.mjs` over a temp folder, with a stand-in for `external.mjs` (the `script` option): a change to the code, a Storybook input or the mappings starts one run, a change during a run queues one more, and storybook-static, a build or `node_modules` starts none.

## Environment

The environment: `CHROME` is the browser (default the macOS install path);
`PARITY_WORKERS` the windows measured at once (over `parity.workers`, default
8); `PARITY_APP_PORT` moves the running product to another port, for a second
checkout beside the first (an app already answering on a local port is reused only when this checkout serves it: one served from another folder is refused, named, since its pages are another branch's); `PARITY_ROWS=<file>` appends every judged row, per
render, as JSON lines — what a reconciliation between two runs joins on. `PARITY_HOST_BASE` points a host that serves the components (fragments) at a second checkout's server, as `PARITY_APP_PORT` moves the app, so an eval's copy is measured and not the first checkout.

## Fast by default

Speed is part of the run's contract (toolkit-standard §D 0's third question,
whose evidence is this engine's own six-fold slowdown of 2026-10-02: a settle
waiting its 5 s cap on lazy pictures the browser never loads, twice a render,
unnoticed by three reviews). What holds it now:

- **Every run prints and saves its time per phase and per target**
  (`timing.mjs`), and a full run slower than the accepted one by more than a
  quarter says so, naming the phase that grew. A project's check prints the
  `time:` line; read it when a push feels slow.
- **Waits are on signals, bounded**: fonts ready, the pictures the browser is
  loading (an eager one, or a lazy one within Chrome's own reach below the
  fold — never one past it), two frames painted, a quiet DOM (100 ms, capped at 3 s),
  a route's shell present. A fixed sleep is a defect; the four left in `drive`
  (150 ms after a click, a hover, a press or a scroll) are each a candidate for a signal.
- **One browser, one server, one build a run**: the story build is reused
  while the hash of its inputs is unchanged (`session.mjs`), the product is
  started once and signed in once, windows are pooled (`parity.workers`,
  default 8, `PARITY_WORKERS` over it), and a target's variants that ask the same
  page (args, tier, frame, window, focus) and differ only in the state they hold
  share one page, each held and measured in turn (`session.mjs` `sharedPages`):
  on one project the run went 187 s → 110 s (2,030 renders), every
  render's rows and readings identical. The one cache is the story build, keyed
  on a content hash of its inputs and its build command (`session.mjs`
  `inputsHash`), never a timestamp; `test-session.mjs` fails if a changed byte
  reused it.
- **Pictures are opt-in**: `--shots` takes them and compares them with the kept
  set, `--accept --shots` keeps them; nothing gated reads them, so a project's
  check runs without them.
- **What a project must not do to stay fast**: make the run wait for content
  the frame does not measure (an animation that never ends, a resource that
  never answers, a route behind a slow query — pin the content and serve it,
  as Project C's fixture does); run the full suite after every edit
  (scope with a target or a family, accept once); keep a picture step on the
  pre-push path.

## What a project supplies

Its facts, and nothing else: where its things are, which layer is which
element, how its pages are served, its tolerances, its waivers. What a Figma
property means in CSS, how it is read, judged, gated and reported is here.
The facts live in the `parity` block of its `snapshot.config.json` and in its
mapping files:

Required (refused at load, by name, when missing): `mappings`, `host` with
its kind's facts, `tiers`, and `app.base` and `app.shell` once any mapping
names a route.

| Key | What it says | Examples from two projects |
|---|---|---|
| `mappings` | where the mappings are: a `module` glob (one `*` = the folder), a `command` printing JSON, or a `json` file of screens with `base` chains | `src/design-system/*/parity.mjs`; `php tests/parity/stories.php`, `tests/parity/screens.json` |
| `host` | how components are put on screen: `storybook` (`frameGlobal`, and `build.run` + `build.inputs`, or `base`, or `dir` with `tag`: a static build pinned on disk (relative to the context document), served by the run and never built (`--rebuild` is ignored), refused unless its `.parity-tag` stamp is the tag; each reading records the tag and a hash of its index.json and iframe.html and is stale once either moves (`pinnedBuild`). The one way besides `build.run` a compared library is read, since an address someone else serves redeploys under the reading; a governed library names no `dir`; the tier global is `paths.storybook.themeGlobal`), `fragments` (`base`, `url`, `stylesheets`), or `app` where every mapping names a route (the facts are `app`'s) | |
| `app` | the running product a route is measured on: `base` (`{port}`), `port`, `start`, `env`, `ready`, `session` (a command printing the cookie) and `cookie`, `shell`, `login`, route `params`, and `prefix` for an app with its tenant in the address (`page` it lands from, `pattern` whose first group is the prefix, `except` routes with none) | a Next app on :3000; a PHP site over pinned content on :8643 |
| `tiers` | the tiers, as the adapter names them (a page's `data-theme` is the lower-cased name); the first is the tier the frames are drawn in | `["Dark", "Light"]`, `["light", "dark"]` |
| `window`, `breakpoints`, `typeTiers` | a component's default window (absent: the interface settings' `viewportWidth` × `componentWindowHeight`); a breakpoint variant's window, asked by the parity run and by from-code, which compares each Breakpoint value with the code read at its window (a value of that axis with no window stated is said, not compared; with no axis stated, every axis is compared as it was read); the type scale's tier for a window | `[1280, 1400]`; `{ "axis": "Breakpoint", "windows": { "sm": { "atMost": 402 } } }` |
| `variants` | for list mappings: the state axis's resting value and each value's pseudo-class, the disabled axis and the control that sets it; and the name of a focus ring Figma draws as a layer (`focusRing`: the gate maps it and the adapter reads it as a ring by this name alone) | |
| `tolerances` | per assertion kind, exact where a kind is not named | `{ "length": 1, "colour": { "channel": 1, "alpha": 0.01 } }` |
| `position`, `children`, `instance`, `canvas` | what the adapter asserts beyond the design's own properties (opt-in: where a layer sits, the library instances a layer holds), the custom element a library component renders as, the token prefixes that name a frame's window | |
| `props` | an instance's variant props asserted as the attributes of the element it renders (opt-in), each named as `tools/shared/prop-attr.mjs` names it: where to-code writes the sheets (`paths.componentStyles`), the attribute it styles by under `styles.naming` (`data-size`; a custom element's own `tone`), else the prop's words (`show-icon`; before 2026-10-31 a camelCase key ran together, `showicon`, and a generated sheet's `data-` was not read, so a baseline taken then shows those `-attr` rows as removed and added once: accept them); `rename` (a prop's attribute name where the code spells it otherwise), `skip` (the axes the control answers another way: a pseudo-class, an attribute, a media query; `Component.Prop` names one component's prop alone, where the code says it through structure, as a prose page's private text components do), `swap` (the element a swap places, or a list of them, whose glyph is its `data-name`), `label` (`{ prop, placeholder }`: the text prop that gives an instance its words, and the stand-in that constrains nothing) | `{ "rename": { "Role": "variant" }, "skip": ["State"], "swap": "icon", "label": { "prop": "Label text", "placeholder": "Label" } }` |
| `dom.opaque` | what draws as one layer, its insides unmapped | `ds-icon, ds-graphic` |
| `backlog` | the file of what is drawn and not measured, with why; `_code` for component folders with no spec | |
| `baseline` | where the measurements and the accepted set live, and the fields that are not measurements | `{ "dir": "…/measured", "volatile": { "components": ["self", "anc"] } }` |
| `workers` | windows measured at once (default 8) | |
| `stylesheets` | the folders whose stylesheet comments `--accept` reads for a deviation from the design (lessons.mjs) | `["src/design-system", "src/styles"]`, `["assets/design-system"]` |
| `pages` | the project's own pages the structure, axe and overflow gates open (`pages.mjs`): `base`, `paths`, `find` (a selector on the front page whose first link adds that page and its parent), `overflow` (`widths`, `waivers` as `{ child, parent, why }`) | the PHP site's dev server, eight pages at six widths |
| `shots` | where `--shots` leaves its pictures, the kept set (`kept/`) and the contact sheets (`frames/`) | `tests/parity/shots` |

## What a mapping says

A mapping says, per component or screen: which element each layer is
(`layers`, or `nodes`; `root`), what each variant is (`axes` or a `variants`
list), which element takes the states (`state`, an axis rule's `on`), the
story or the route that renders it (`storyId`, `route`), the page state a
frame draws (`page`: `fill`, `click`, `scroll` in px, `'end'` or a frame
layer, `scroller` naming the box that scrolls when it is not the window, `focus`, `height`), and its excuses, each with why: `waivers`,
`appWaivers`, `unmeasured`, `codeOnly`, `literals`, `overrides`, `excluded`,
`content`.

### Data layers

A layer whose name starts with `#` holds data (adapt.mjs `isData`). Asserted with `data`:

- the size of a box that hugs it on that axis (or hugs inside it: a `#` layer's insides are the data's own);
- the place of a layer along a run that a data-hugging layer before it pushes;
- or along a run not packed from the start (centre, end, space-between) where a layer, itself included, hugs data — inside a `#` layer every hugging layer counts.

The walk crosses unmapped and null-mapped layers up to the one the place is read against.

- The differ reports them as waived with that reason when they differ, as a match when they agree, without a bound: the measurement baseline (gate 12) still diffs each against the last accepted run, which is what catches a gap or a padding gone wrong behind data.
- A bounded waiver already written on such a key (`within`, `is`, `'unset'`) is never used, so the stale gate names it: delete it.
- An unbounded `content` waiver is exempt from the stale gate (it records why a layer is not its own element), so delete one on a data key by hand.
- The run's summary line counts the differences let through as data.

### Waiver shapes

| Shape | Means |
|---|---|
| `{ reason, fix: 'figma' \| 'code' \| 'toolkit' }` | who closes it, the toolkit where the snapshot or the engine is wrong |
| `{ reason, content: true }` | live data |
| `{ reason, decision: true }` | a ruled translation |
| `{ reason, decision: 'unset' }` | a page that sets nothing |
| `{ reason, decision: true, is: 1117 }` | a number the page holds by rule, whatever the frame draws |

- One owner only, and on a number it says how far it excuses (`within`, a finite number: the difference measured when it was written, on the target that declares it — a full run fails one wider than what it excused there, and `--accept` records each one's largest difference per target).
- A decision on a number without a bound excuses a keyword only, so a page that sets nothing is `{ reason, decision: 'unset' }`, which excuses exactly 0 or a keyword on a padding, a gap, a min- or max- size, a line height or a letter spacing, on a key that names its prop.
- A number the page holds by rule, whatever the frame draws, is stated as that number, `{ reason, decision: true, is: 1117 }` (a page's Main is the window where the frame draws it as tall as its content): it excuses that value, as near as the project holds a length (`tolerances.length`, exact by default), and nothing else, so a text style that makes the frame taller moves no bound. It takes any owner, and a length only: an opacity, a radius or a turn is bounded (`within`).
- A bound, an `is` or an `'unset'` ruling that nothing used in a full run is stale whoever owns it; only `appWaivers`, against live data, keep the exemption.
- A `*` in a key is read in `appWaivers` only.
- The `waivers` gate refuses any other shape at load, and any waiver whose layer no variant or frame draws; an `unmeasured` excuse is a reason or `{ reason, fix }`, and an `overrides` reason no frame needs is stale.

## Translations

A difference that is a conversion rule, not a case, is a *translation*: `parity.translations` in `snapshot.config.json` maps a key (which may glob, as `*_h2.padding-bottom`) to `{ reason, within? | is? | decision: 'unset', on?, except? }`, `on` and `except` each a glob or a list of globs over target names (a rule names a target `on` matches, or every target with no `on`, and `except` does not), or to a list of those where the bound differs by family.

`translationsFor` (waivers.mjs) expands it onto every render it matches (a target's own waiver on the same key wins), as a ruled decision. Then:

- the differ marks the row `translated`, and the run counts it apart from waived;
- any run fails on two translations claiming one value (the first declared judges it);
- a full run names one no target uses (a list's entries each judged apart, as `Key [n]`) and one bounded past the largest difference it excused anywhere;
- gate 6 holds its shape to a decision's with no owner and a `layer.prop` key (not `-clipped`).

## No wrapper

A project keeps its build-and-serve facts here rather than in a wrapper:
`bin/parity` is a few lines that exec `run.mjs`, as `bin/tokens` execs
`tools/tokens/build.mjs`.
