# Changelog — Design system snapshot
All notable changes. Format: Keep a Changelog; versioning: SemVer.

## [0.155.4] - 2026-12-26
### Fixed
- The temporary page is known by a mark it is made with, so a page of yours that has its name is never used or removed. One an older version left has no mark, so it is not touched and stays: delete it by hand

## [0.155.3] - 2026-12-25
### Fixed
- The comment on a mode's slug names the test that holds it

## [0.155.2] - 2026-12-25
### Fixed
- The dark mode is found by the token build's own rule for a mode's name, and none is taken where two fit

## [0.155.1] - 2026-12-24
### Fixed
- An alias is read in the mode of its collection the token build pairs with it, where only a name of the same case was found; two that fit alike are said, neither taken

## [0.155.0] - 2026-12-24
### Added
- `aliasTo` names the collections of several modes a value crosses after the first (`further`), so a value whose alias leads out of the payload is known to hold in the mode asked, or not to. Retake needed for it to show.

## [0.154.4] - 2026-12-24
### Fixed
- A setting read and put back is named as written, so the check of Figma writes can read it; no behaviour changed

## [0.154.3] - 2026-12-25
### Fixed
- A stroke of one width is recorded with no width profile. Figma now names that profile UNIFORM on every plain stroke, and the snapshot kept it as a setting

## [0.154.2] - 2026-12-25
### Fixed
- The list of Figma property names cites the plugin typings that declare them. What a snapshot holds is unchanged

## [0.154.1] - 2026-12-24

### Changed
- A list of Figma property names says where the names come from. What a snapshot holds is unchanged.

## [0.154.0] - 2026-12-24
### Added
- Each icon says every variable it binds, gradient stops and stroke weights included (`variables`: name, id, key, collection's id), where `fill` named the first colour alone. Retake needed for it to show.
### Changed
- The audit's facts name each variable the components bind the same way (`used`), so a namesake in another collection is not taken for it.
### Fixed
- Two of a set's own properties that share a name are each recorded, and a layer linked to one names it, by the key it is stored under; the last alone was kept. Retake needed for it to show.
- The audit's facts say how many variables Figma never gave for an icon, as they do for a component; one only an icon binds was called unused.
- A variable only a gradient's stop binds counts as bound, in a component too. Retake needed for it to show.

## [0.153.0] - 2026-12-23
### Added
- An instance records each property's type by Figma's own key (`propTypes`): a text "true" and a boolean read the same. Two properties of one name each keep their value (`propValues`); `props` holds the last. Retake needed for it to show.
- An instance of another library's set says how many variants the set has (`instanceOfVariants`); a set Figma refuses to list is on the layer's `unread`. Retake needed for it to show.
- `pageComponents` in `_meta`: how many components each page of `pages` holds, null for one Figma refuses to read. A page of components was told by its name. Retake needed for it to show.

## [0.152.0] - 2026-12-23
### Added
- `aliasTo` says how many modes the collection has (`modes`), so an alias into one the payload holds no entry of is said to depend on its mode too. Retake needed for it to show.
### Fixed
- Every renderable property the walk has no key for is listed in `unrecorded`, once; the list stopped at 40, and the walk stopped collecting at 200, the rest lost with nothing said. Retake needed for it to show.

## [0.151.0] - 2026-12-23
### Added
- Each collection's `aliasTo`, by mode and name beside `alias`: the variable an alias leads to by its id, its collection by its entry's name and its id, and the mode its value was read at by its id. Figma takes that mode from the layer that uses the variable, so the stored value holds for that one mode, and nothing said so. The values and `alias` are as before. Retake needed for it to show.
### Fixed
- Every layer an instance overrides is recorded in its `overrides`; the list stopped at eight and the rest were lost with nothing said. A list of eight taken before this release may be cut. Retake needed for it to show.

## [0.150.3] - 2026-12-23
### Changed
- A layer's path and what a colour with an opacity of its own is are written in from their owners by `sync.mjs`, checked with the other plugins' copies. What a snapshot holds is unchanged.

## [0.150.2] - 2026-12-23
### Changed
- The text fields a variable binds and the ones Figma answers `mixed` are each read from one list, with the page of Figma's that settles it. What a snapshot holds is unchanged.

## [0.150.1] - 2026-12-23
### Fixed
- A number or a text's field bound to a variable Figma does not answer for names it by its id, as a paint does; an icon's glyph too, where the next layer's variable was said in its place. A font's axes and a grid cell Figma refuses to give are said in `unreadable` and on the layer's `unread`. Retake needed for it to show.

## [0.150.0] - 2026-12-23
### Fixed
- A read Figma refuses is said, where it was let go as if Figma had said nothing: a bound variable, a collection, an effect style, a layer's modes, its component properties, a vector's network, the annotation categories, a picture. Each is in `unreadable` with the first layer and field it was met at, and a layer the walk records says its own under `unread` (field: why). A scoped run and a screens run send the list too. Retake needed for it to show.

## [0.149.0] - 2026-12-23
### Added
- A colour style's `bound`: each bound solid's and gradient stop's variable, its collection, id and key, by where it is among the stored paints (`paints.0.color`, `paints.0.stops.1.color`), as text and effect styles have; the paints keep the name alone. Two collections holding one name could not be told apart. Retake needed for it to show.
### Fixed
- A text style's variable Figma does not answer is named by its id with no collection, as an effect's is; it was dropped, and the field read as bound to nothing.

## [0.148.2] - 2026-12-23
### Fixed
- A text style's, an effect style's and a layer's effect binding names its variable's collection as that collection's entry is named, `<name> (remote)` for another library's under a local one's name, as a composed colour's part does since 0.148.1. Retake needed for it to show.

## [0.148.1] - 2026-12-23
### Fixed
- A colour made of a colour and an opacity names each variable's collection as that collection's entry is named, `<name> (remote)` for another library's under a local one's name; it was written by its own name, which reads as the local one. Retake needed for it to show.

## [0.148.0] - 2026-12-23
### Added
- A text's variable font axes are recorded, `variationSettings` by axis tag as Figma states them, on the text and on each of its parts; they were only listed in `unrecorded`. An axis the family has and Figma states no value of is null. Retake needed for them to show.

## [0.147.2] - 2026-12-23
### Fixed
- A gradient's stop bound to a variable Figma does not answer is named by the variable's id, as a paint is; it was written as its colour, as if nothing were bound. Retake needed for it to show.

## [0.147.1] - 2026-12-23
### Fixed
- Whether a layer stays put or sticks by its own word (`scrollBehavior`) is asked only of a layer read from REST: Figma's own layers have no such property.
- A shadow's or a blur's binding whose variable Figma does not answer is kept in `bound` under the variable's id, as a paint's is; it was dropped, so the field read as bound to nothing.
- A variable made of a colour and an opacity is kept as `{ color, opacity }`, each its value or `{ variable, collection }` by name; it named its variables by one file's own ids. The two are not made one colour: Figma does not document the opacity's unit.
- A text whose one face has font axes beyond its weight is listed in `unrecorded` (`fontName.variationSettings`), as parts that differ in one already were. Retake needed for any of these to show.

## [0.147.0] - 2026-12-23
### Changed
- A collection's `types` names every variable's type, not a time's or an easing's alone: words that read as a colour are no colour, and a reader no longer has to judge by the value. Retake needed for it to show.
### Fixed
- The tokens read no longer carries the whole layer walk with it, which put it over the size the cloud takes.

## [0.146.0] - 2026-12-23
### Added
- A variable of type EASING or TIMING says so in its collection's `types`, and its value is Figma's own with float noise rounded to six decimals.
- What a pattern repeats (`source`) and what a reaction leads to (`destination`), as `{ component, variant? }` by key or `{ layer }` by path in the same component; a reaction's variable, collection and mode by name. One named by neither is left out and listed in `unrecorded`.
- Each layer that stays put while its frame scrolls is marked (`scrollBehavior: FIXED`): the last ones, hidden ones counted, inside an instance too, where Figma hands the hidden ones over only when asked; one that cannot be told is listed in `unrecorded`. A scrolling auto layout whose count reads 0 is listed in `unrecorded`, since Figma gives 0 there whatever was set. A layer that sticks is `scrollBehavior: STICKY_SCROLLS` where REST gives it; the plugin has no word for it, so a scrolling frame is listed once in `unrecorded` as `<frame>.children.scrollBehavior`.
- A fill switched off, apart from those painted: `hiddenFills`, each `{ at, paint }` with its place in Figma's list.
- A pattern's `verticalAlignment`, which Figma fills in beside its horizontal one.
### Changed
- A variable bound to a text's or a text style's `fontStyle` is recorded as `fontStyle`, no longer as `fontWeight`. Retake needed for any of these to show.

## [0.145.0] - 2026-12-23
### Added
- Twelve facts of a layer that were dropped and never said, each under Figma's own name, only where a layer has it off Figma's default: a grid's own rows (`grid.gridAutoTracks`) and flow (`grid.gridItemsPositioning`), wrapped lines spread over the frame (`counterAxisAlignContent`), a locked ratio (`targetAspectRatio`), a stroke's miter limit, colour style and varying width (`strokeMiterLimit`, `strokeStyle`, `variableWidthStrokeProperties`), the kind of a mask (`maskType`), layout grids (`layoutGrids`), a text's trim to its capitals, OpenType features and link (`leadingTrim`, `openTypeFeatures`, `hyperlink`). A layout grid's Auto count, Infinity in Figma, is kept as the word `Infinity`, which JSON would store as null.
- What a paint says beyond its colour or its one word, as an object only then: an opacity no colour holds (an image's, a gradient's with a bound stop), a blend mode off Normal, an image's crop, tile scale and filters, a video's fit, a pattern's tiling.
- What an effect says beyond its kind: where a progressive blur starts and ends, and a noise's, a texture's and a glass's own values.
- A colour of a Display P3 file as `color(display-p3 …)`: its values were written as sRGB hex.
- A layer set to Normal blending (`blendMode: NORMAL`), which draws apart from one that passes through; which way a frame scrolls (`overflowDirection`), how many of its layers stay put (`numberOfFixedChildren`), a layer's prototype `reactions`, and a component's `documentationLinks`.
- A text with no style: its weight as a number (`fontWeight`) and its own bound fields in `bindings`. A text whose parts differ: each part (`styledTextSegments`), but for the fills `fillRanges` holds.
- An instance that empties or hides the fill or stroke its component paints: `fills: []`, `strokes: []`.
- The run's `unrecorded` list names what these leave out: a pattern's source layer, a shader's id and properties, a video's own crop, scale and filters, the ids a reaction leads to, a text field bound to two variables or in a part alone, parts whose font axes differ, a decoration whose parts differ, and the end a layer that stays put is pinned to where an auto layout places it (`constraints`).
- The run's `unrecorded` list names a text whose parts differ in trim, or in features or link where Figma gives no parts, and a stroke's colour style Figma did not give. Retake needed for any of these to show; a snapshot of an earlier release says nothing of them.

## [0.144.2] - 2026-12-23
### Fixed
- **Opening the window no longer edits the file.** The Tools entry and the file's id (`snapshotFileId`) were written at the first open; Snapshot now writes them, once.

## [0.144.1] - 2026-12-22
### Fixed
- An instance's main is asked of Figma once a run: the read of what the components bind asked for each, and the walk asked again.
- A lookup Figma leaves unanswered in that read is named, and spends none of the walk's own three tries: three of them had the walk ask nothing more, and the store refused the run.
- A deleted component that keeps its key and cannot be read is said as deleted from the file, never as another library's: `remote`, handed between a run's calls, now carries `[key, { id, remote }]`.
- The facts the audit reads say how many variables the components bind that Figma did not give, in `unreadable`: they were left out, so each could read as unused.

## [0.144.0] - 2026-12-22
### Added
- A stroke keeps how it turns its corners where that is not Figma's default (`strokeJoin`: `ROUND`, `BEVEL`, or `MIXED` where a vector's own corners differ): a rounded or cut corner was read as a square one, and nothing said so. A snapshot of an earlier release records none, which says nothing of the join.

## [0.143.0] - 2026-12-22
### Added
- What the components bind is read of every variant of another library's component (or one deleted from the file) placed here, not only of the variants an instance shows: each such main is read whole, once, those met inside it too, so a variable only an unplaced variant binds, and its collection, is among the tokens. The walk stored those components already, naming a variable the tokens lacked. In a run in parts they are read by the same calls as the file's own, within the same time, each once across all of them. One Figma does not give is said in `unreadable` as `what <component> binds`, never read as binding nothing. Report ae1c4b66. Retake needed for it to show.

## [0.142.1] - 2026-12-20
### Fixed
- An instance's swap is off only where the component its bound layer draws differs, by key, from the one its own variant's bound layer draws: a set states one default per property, so every instance of a variant that places another component there read as swapped and was walked inside; ids of one remote component also differ between imports. A component unread on either side is not called off.

## [0.142.0] - 2026-12-20
### Added
- An instance whose own instance-swap property is off its component's default is walked inside, so the part it swaps records what Figma draws on that node (its clip, fills, strokes, radii) by the walk's own recorders, read live, never modelled from the swap (Figma's swapComponent keeps overrides by heuristics, plugin-api.d.ts). derive then states the swapped part's styling from that record, where it named a `swap-override-unattributed` gap; a snapshot without it keeps the gap. More layers walked per library: instances with a non-default swap (an icon button with its icon chosen). Retake needed for it to show.
- Such an instance of another library's component spends the run's foreign-layer budget like any other foreign instance walked, and is left bare past it (its swapped part then named a gap by the derive); it is not marked `foreign`.

## [0.141.1] - 2026-12-18
### Fixed
- Deleted is now no page above the main, so a main inside a frame or section deleted with it is read too, where 0.141.0 took only one with no parent and the unstored probe would ask for a re-take for ever. A deleted main whose read Figma refuses is said in unreadable and left out, never the snapshot's end, and one met but gone is said on the page `Deleted from the file`, not `Another library`.

## [0.141.0] - 2026-12-18
### Added
- A main component deleted from the file but kept by Figma for the instances still placed (no parent, not remote, on no page) is read too: each instance's such main is noted as the walk meets it, by its key (its id where it has none), and walked after the file's own pages, on the page `Deleted from the file`, marked `orphan`, in the same calls as another library's components. One library copy placed 16 such mains, read before as components no snapshot held. Retake needed for it to show.

## [0.140.0] - 2026-12-15
### Added
- Each preview carries its component's `id` and `key`, so the receiver files it under that component's folder by key, never by the order of two components of one name, which one failed export would shift onto the wrong set. Retake needed for it to show.
- Each icon carries its set's `key` (its own where it is no set), the key an instance of it records, so the store writes two icon sets of one name to two files, each under a suffix of its key, and a placed icon is drawn from its own set's file, never the namesake's that overwrote it. Retake needed for it to show.

## [0.139.0] - 2026-12-15
### Added
- Another library's components a library places are read too: each instance's remote main is noted as the walk meets it (one per key), and after the file's own pages each is walked as one of the library's own sets, those met inside them included, filed on the page `Another library` and marked `remote` with its key. Figma lends the file a copy of each main it places, and its source library may not open for this account (REST 403), so this is the only read of it; contracts then hold it, and a placer resolves to it by key rather than stay an unread-library gap. A run in parts walks them in one last call, made again while it answers `more`, and collect refuses a run where a met one went unwalked. Retake needed for it to show.

## [0.138.0] - 2026-12-14
### Added
- A text with list spacing records whether it holds a list for it to space (`listType`: NONE, ORDERED, UNORDERED, or MIXED where its segments differ), from `getStyledTextSegments(['listOptions'])`. Figma's list spacing is the spacing between list items, so on a text that holds none it spaces nothing; derive leaves the spacing out of the contract where the text holds none, so the round trip's code legs no longer read it as a spacing they dropped. A text with no characters, or a segment that names no type, records none. Retake needed for it to show.

## [0.137.3] - 2026-12-14

### Changed
- Carries main's 0.136.0 (an icon's glyph colour at its set's defaults) into the no-guess release.

## [0.137.2] - 2026-12-14

### Changed
- Carries main's 0.135.1 and 0.135.2 (a run sends when it began; the review's points) into the no-guess release.

## [0.137.1] - 2026-12-14

### Fixed
- A grid cell records its row and column span only as the API gives one, never 1 in its place; the draw leaves a span not recorded as drawn and says it.

## [0.137.0] - 2026-12-12

### Added
- Each text property's default as Figma keeps it (`textDefaults`, by property; one bound to a variable records none), and the slot layers each slot property is (`slots[p].layers`, with `variants` or `layerVariants` where only some variants hold it), read from the layer's `componentPropertyReferences.slotContentId` (developers.figma.com, working with component properties; plugin typings 1.142.0 do not list that key). A contract took a text property's default from the words its layer holds in the default variant, and a slot's property from the slot layer's name, both guesses (the no-guess rule, toolkit-standard §D 15); derive now reads these, and a spec walked before says each as a gap.
## [0.136.0] - 2026-12-14
### Added
- A bare instance of the library's own icon that records its glyph's colour also says whether it sits at its set's own defaults (`glyphAtDefault`: every variant prop at Figma's defaultValue). A mark in code that states no props draws the icon at those defaults, so a reading holds such a mark to the colour recorded there alone, never to the props a design places it with. Report 222df2f3.

## [0.135.2] - 2026-12-14

### Changed
- The two catches in the bound-variable walk say why: a node that cannot be read adds no collection or effect style. Behaviour unchanged.

## [0.135.1] - 2026-12-14

### Fixed
- A run sends when it began (`_meta.timing.began`, the bridge's runs too), and the "edited after its last publish" line counts only the file's saves from before it: the save Figma makes of the run's own temporary page is no edit (report 811703aa).

## [0.135.0] - 2026-12-12

### Added
- What a translator had to guess is recorded beside the names (the no-guess rule): each layer's node id (`id`; in a flipped tree the component's own layer's, inside an instance Figma's `I<instance>;<layer>`); each variable a set's walks or a screen's layers name, by id, key and collection id (`variables`, on the spec or the screen's root), and a style's binding the same inline; a layer's modes by collection and mode id (`modeIds`); the tokens' collections by id and key, each mode's id (`modeIds`) and the ids joined under one name (`copies`); an instance swap's component key, its set's key and its variant (`swaps`), and each swap property's default (`swapDefaults`); a component set's fills, dash, corners and every binding of its own; a shadow's `blendMode` and `showShadowBehindNode`; a layer's export settings (`exports`); an instance's scale-tool `scaleFactor`.

## [0.134.0] - 2026-12-11
### Added
- An instance left bare (no override) whose main is one of the library's own icons records the one colour that main paints its glyph in (`glyph`, beside it `glyphCollection` where another collection holds the variable's name); a main painting none or more than one, a gradient, an image, mixed fills, a paint or layer below full opacity, a blend, or one name from two collections, records nothing; a boolean operation counts by its own paint (Figma's help, help.figma.com/hc/en-us/articles/360039957534) and a mask by none (help.figma.com/hc/en-us/articles/360040450253). The icon page is the one `iconPages` names, or else taken by its name and said in `_meta.guessed`; a main on a scratch page records nothing. The store keeps no spec of an icon page's components, so the colour of a holder's icon (a select's chevron) was measured nowhere; the contract now keeps it beside the parts and the code legs hold the instance's colour to it. Report c1c8926b.

## [0.133.0] - 2026-12-11

### Added
- A screens run reads chosen frames: with `SCREENS` a list of frame ids, those frames alone, each with its tree, marked ready for dev or not (a frame a drawing just made carries no dev status). `SCREENS = true` reads as before. Its `_meta` carries `scoped` and `notFound`, and the store refuses such a read as the file's screens. For the screens leg's read back (tools/component-contract/eval.mjs --screens).
- `const SCREENS = 'names'` lists every frame of a screens file as a draft travels, its dev status kept, nothing walked or exported, its `_meta` marked `names` (never stored): the first call of a screens snapshot through Figma's cloud, which then reads the ready frames by id (report 519a5f59).

### Fixed
- A screens run reads 32 levels deep, a library run 12 as before. A screen built as an instance of a template holds the library's components inside the template's layers, deeper than a library's: a job card's tags sat at the twelfth level, were never read, and the screens leg drew their words back as the library's samples, with no row to say so.

## [0.132.0] - 2026-12-11
### Added
- A frame in Figma's grid layout records its tracks (`grid`: column and row counts, gaps, each track's sizing), and each layer in it its cell (`cell`: row and column anchors and spans). Only the layout's name was recorded, and a screen's grid of contact cards, four columns wide, drew back in one squeezed row. Report 99ac9c48.

## [0.131.0] - 2026-12-11
### Added
- A text whose words carry more than one fill records each run of one fill (`fillRanges`: where it starts and ends, its paints and colour style named as a layer's are); the layer's own fills stay unrecorded, so every reader of a layer's fills reads it as before. It was stored with no colour at all, and a screen's "50 jobs of 586" drew back in Figma's default black, its grey half lost. Report dab3a7cf.

## [0.130.9] - 2026-12-11
### Fixed
- A reading of a drawing (WHOLE_AT given) opens an instance whose main is remote only where the library recorded that instance's layers. Drawn into another file than the library, every one of the library's own components is a remote main there, and the library's own walk, whose mains were its own, opened none of them: a library's chevron icon read bare in the library and with its glyph in the drawing, four components of one library flipped once its library of record moved to a copy (2026-12-11). Another library's main, which the library's walk opened, WHOLE_AT names, and it is opened as before.

## [0.130.8] - 2026-12-11
### Fixed
- A library imported into a file more than once (a copy of its collection per import under one key, and two of one variable in one copy's list) reads each variable from the copy imported last, by its id's `<session>:<counter>`, whatever order the walk and Figma's lists meet them in; an alias into such a variable reads the same copy, so a colour and the base colour it names agree. Two reads of Atlassian's file stored one border's blue as 14 and as 40, and Neutral300A disagreed with the alias naming it. Report a0a51fe4.

## [0.130.7] - 2026-12-11
### Fixed
- The walk of what the components bind builds an instance Figma has not built yet (no children handed over while skipInvisibleInstanceChildren is on) as the component walk does (kidsOf), so a variable bound only inside it is reached. Through Figma's cloud a nested favicon held the only binding of Atlassian's remote collection "Design tokens", and the tokens lacked the collection the walk named (graded BREAKING against a Desktop read, which had the instance built). Report 7ab5305e.

## [0.130.6] - 2026-12-10
### Fixed
- A large library's snapshot runs whole through Figma's cloud. The walk of what the components bind is a call of its own, handed to the tokens call (boundGiven, tools/snapshot/mcp.mjs), and component sets are found by Figma's index of types rather than a findAll over every layer: the tokens call ran the cloud out of memory wherever it stood. Report c04670ba.

## [0.130.5] - 2026-12-10
### Fixed
- The tokens read finds the effect styles the components use in the walk that finds the variables they bind, not in a second walk of every layer by findAll: the second ran Figma's cloud out of memory in a library's tokens call (a value Figma could not say, 2 runs of 2). Report c04670ba. The one walk also reads a component set's own effect style, which the old walk of components skipped. The cloud run's error now names the step it reached and, for a value that cannot be said, its tag and keys.

## [0.130.4] - 2026-12-10
### Changed
- The window says what the file's project routes it for (its roles: tokens, components, icons), and hides "Export icons" (icons, graphics and previews) on a library whose roles say neither components nor icons, as a tokens-only Foundations file: it offered icons it has none of. The router sends the roles with its answer (rolesOfFile); a file whose block says none keeps the general sentence and the switch. The plugin decides at the click from the router's answer then, not from the window's first state.

## [0.130.3] - 2026-12-10
### Fixed
- **A variant switched inside a nested instance an instance-swap property sets is found (swappedInside).** 0.130.1 left such an instance uncompared, rightly, but also never looked inside it, so a variant switched within it, listed in no props and no overrides, read as its main's copy (probed live: a host's icon at its default and one swapped to another component, each with a dot switched to another variant inside). Its own layers are now compared against the component the property chose.
- **Slot content wrapped in a frame inside a nested instance's slot is found at its component's own address.** Figma keeps the same address there, the frame left out (`I<host>;<slot>;<item>` under the frame; an instance names it `I<inst>;<host>;<item>`), probed live; 0.130.2 looked only among the slot's own children, read such content as no layer, and asked Figma for it by id. `slotted` now searches the slot's layers, no instance in it entered.

## [0.130.2] - 2026-12-10
### Fixed
- **A slot's content placed in a nested instance is found at its component's own address.** The component holds it with the slot in its id (`I<host>;<slot>;<item>`), where an instance of the component names it without (`I<inst>;<host>;<item>`), probed live on a library's page header. The walk read it as no layer there and asked Figma for it by id, which never answered: 921 lookups gave up and the snapshot was refused. The counterpart, its layers and its overrides are now found among the component's own layers, said at the component's address, and Figma is never asked.

## [0.130.1] - 2026-12-10
### Fixed
- **A nested instance one of the instance's own instance-swap properties sets is not held to its main's copy (swappedInside).** Its `componentPropertyReferences.mainComponent` names a property the instance's props already record, and a reader applies that swap; 0.130.0 opened such an instance, override or none, so a drawing's icon button swapped to another icon by property read with its layers at the instance's size against the main's at its own (one library's list item's reveal button, 2 rows and 3 geometry rows, in the drawing alone, its library's walk kept from before), and a navigation rail's nav items each opened, its drawing's readback past its 120 s. A swap no property of the instance's own sets (a variant switched on a nested instance, a swap bound to a nested instance's own property) is still walked inside.

## [0.130.0] - 2026-12-10
### Fixed
- **An instance holding a nested instance of another component than its main's copy (a variant switched on it, or a swap) is walked inside, override or none.** Figma lists that change in no instance's `overrides`, the enclosing ones' or its own (figma-fact:nested-variant-not-in-overrides), so the instance was read as its main's layers, the copy's variant in place of the one it holds: one library's multi-select dropdown read with its menu's single-select items, in the library and in its drawing alike. Each shown instance inside, at any depth, is held to the layer its address names in the main; one with no layer there (a slot's content) is not compared. Asked only where nothing else opens the instance. Over REST the main's own layers are not given, so such a reading is refused and read through the plugin. A snapshot taken before records these instances bare until it is retaken; the change log takes their first arrival out (store.cjs ARRIVAL `swapped`).

## [0.129.0] - 2026-12-10
### Fixed
- **A reader of a drawing can hand in the collections the library's own component sets modes on (`const MODE_COPIES = [ids]`), and a mode the drawing holds on another version of one of them is named by them.** Figma keeps a mode it is asked to set on a version of a remote collection of its own choosing, one that may hold no mode of that id; where the drawing's walk met no other version, the mode read as none (one library's Link icon, its "link" mode kept on a version of two modes, 3 rows). The library's own walk is unchanged.

## [0.128.0] - 2026-12-09
### Added
- **A reader of a drawing can say where the library recorded an instance's layers (`const WHOLE_AT = { "<tree name>": "1,2.0" }`), and the walk records the layers of the instance at each place alike, with its `overrides`.** The library records an instance's layers only where Figma lists an override on it or inside it, and a drawing does not always carry the same ones: a form's checkbox group held three overrides in the library and none in its drawing, so its three checkboxes read as missing on the drawn side alone (3 rows, and 5 geometry rows). A place is each layer's number among its parent's recorded layers, from the root, dotted, in the tree of that name. Nothing changes where the constant is not handed in (a snapshot, an audit).

## [0.127.0] - 2026-12-09
### Changed
- **What places and sizes a layer is stored at six decimals, not two: its width, height, x and y, its turn, a turned layer's visible box and the points of a vector's paths.** Two decimals drew the last digit of everything a turn or an offset moved (live probes, unrounded): a turn stored -2.16 against the library's -2.16467 drew a group 33.7722 high for 33.7768 (33.77 against 33.78, a vector's point 4.46497 against 4.46510); a tab ripple at 18.6640625 drew 18.66 (22 against 21.99 after its offset); a vector's path 8.88797 drew 8.89. Six is below Figma's own float, and a float's noise past it is not kept. A turn under a hundredth of a degree is still none, the vector's outline digest and the 12 000-character cap still read the paths at two decimals (so every stored outline is the same and no vector keeps fewer paths), and the comparison still reads two (the contract's comparison, to-figma `atRead`). A snapshot taken before keeps its two decimals until it is retaken.
## [0.126.0] - 2026-12-09
### Fixed
- **Another library's collection under a local collection's name is kept as its own entry, and a variable a component binds that its collection's list leaves out is read.** A local "Spacing" (two variables) hid a remote "Spacing" (nine, all hidden) whose "Space025" a component binds for its padding: the tokens held two, the drawing could not bind it and drew four where the library has two. A remote "Top navigation" listed no variables (`variableIds` of length 0) though its hidden "Min width" names it, so the tokens held none and a layer's width was drawn unbound. The remote one is stored as `<name> (remote)` (marked remote, its own modes; remote collections of that name still join by mode name, as before), so the local entry, its modes and its token build are as they were (joined into the local entry, the build wrote the remote's modes and renamed the local's custom properties: measured on a trial copy); it holds only the variables a component binds whose name no other collection holds exactly (a name two collections hold is one variable to a binding, and the build prefixes it in both; a name that only slugs alike is two, and the build writes it once: one library's `--space-0` became `--spacing-2-space-0` when the remote's copies were stored whole), and none at all when none remains, nor a mode none of them has a value in. Each variable bound from a remote collection whose list lacks it is read with that collection, in every mode. `_meta.collectionCounts` counts what is recorded. Limit: a collection literally named `<name> (remote)` is not told apart.

## [0.125.0] - 2026-12-09
### Fixed
- **A collection a layer sets a mode on is stored with the tokens even when nothing binds a variable of it.** Another library's collections were found only through the variables the components bind, so a collection a layer only sets a mode on (a table cell's icon-tile colour helper: its variables hidden, none bound) was missing from the tokens. No axis named it, the contract fell back to a slug of its name, and a drawing found no collection to set the mode on and left the layer in the modes of the two collections that share its mode set. The walk now takes each collection id from a layer's explicit modes as well as the variables' collections.

## [0.124.0] - 2026-12-08
### Changed
- **An instance whose main lives in another library is walked inside, override or none.** No snapshot of the library holds that main, so its layers were read from nowhere: one side of a comparison had recorded them for an override that happened to exist and the other had none, every layer read as missing (a flag's icon, a page layout's logo and buttons). Each one walked for that alone is marked `foreign`, and the store tells a snapshot taken before apart by that mark (its arrival), never as a change. Bounded: 50 000 such layers a run (a library file measured 30 861), past which one is left bare and said in `unreadable`; a main whose remote flag Figma will not read is said there too.

## [0.123.1] - 2026-12-08
### Fixed
- **A flipped tree's counterpart is found by its address, step by step, never by listing the variant.** 0.123.0 listed every layer of the variant, hidden instance children among them, once per flipped tree: a 41-component library's dropdown menu walk went from 10 s (0.122.0) to 494 s, past the drawing's 120 s readback, and three components were left unread. An address `I<a>;<b>` is layer a among the variant's own, then `I<a>;<b>` among a's own; each step reads one component's layers. The three walks now take 5–10 s.

## [0.123.0] - 2026-12-08
### Fixed
- **A flipped tree's counterparts are found among the component's own layers (its variant's) before Figma is asked for them by id.** Figma's desktop app left one such lookup unanswered for good (a library's data table header cell's resizer, answered at once by a walk of its host), and the walk of that set, a drawn one included, was refused for it.

## [0.122.0] - 2026-12-08
### Changed
- **A vector's paths are kept up to 12 000 characters, not 1 000.** Past the old cap a shape kept only its outline, so a drawing had its box to draw: a radio button's mark, a loading indicator's shape and a shape set's shapes read as differences in three libraries' round trips. Measured read-only (2026-12-07): every loose vector of two libraries is under 11 400 characters; the cap adds 69 kB to one library's snapshot, 563 kB to another's and 373 kB to a project's library, whose two largest icons (12.3 kB) still keep only their outline.

### Fixed
- **A mode on an older version of another library's collection is named by the later version Figma paints it by.** A library that remade a collection leaves two versions under one key in a file (one library's icon colour helper: 2 modes and 9); Figma set a drawn icon's mode on the older's id and painted it by the later, and the walk named it by the older: "selected" where the library reads "primary", none for a mode only the later holds (a Button and a Link read 96 and 3 rows apart). Once a set or a screen is walked, each such mode is named by the latest version of its key that the same walk read a mode on, never by one only an earlier walk met.

## [0.121.0] - 2026-12-08
### Fixed
- **An instance whose props flip more than one boolean off its component's defaults is walked inside.** The store walks a set's booleans one flipped at a time, so no variant it keeps holds such an instance's layers, and every reader (the drawing's geometry, the parity mapping) had none to read them from: a sidebar's footer menu rows, each showing its avatar and caption, read as 11 layers missing in the library and present in its drawing. Figma's own defaults, read off the component (`componentPropertyDefinitions`).

## [0.119.0] - 2026-12-07
### Added
- **A preferred value's name can be given before the walk** (`PREF_NAMES`, key → name, null for a key that names nothing): the walk takes it as given and imports nothing for it. Figma's desktop app left the import of a deleted component's key unanswered twice, and three components' walks were given up on, while Figma's cloud answers "not found" at once; the round trip asks the cloud first.

## [0.118.1] - 2026-12-07
### Fixed
- **A layer asked by its id is waited for as a variable is, never for good.** Figma's app, its connection lost, left one lookup unanswered for over twenty minutes inside a boolean's walk, and the part with it; asked alone it failed after 16 s ("Unable to establish connection to Figma"). Each by-id layer lookup (a swap's name, a nested instance's override address, an override's source) now gives up after the lookups' wait and is counted, so the store refuses the run, naming the layer. A layer's main component and a style asked by its id, the walk's other calls of Figma's, are waited for the same way.

## [0.118.0] - 2026-12-07
### Changed
- **A component's import strikes on its own count.** Figma's desktop app leaves unanswered an import of a key no one here may see (a slot's preferred component from a library this account cannot open; the cloud says "not found" at once), and three such imports stopped every variable lookup after them: 305 lookups unasked in one library's run. Imports now give up after three of their own, lookups after three of theirs. The run's Node side asks the REST API about each import left unanswered (`settleUnseen`, tools/snapshot/mcp.mjs) and settles a 404, or a 403 Figma gives as no permission to view, as no name (a 403 for a bad token or a missing scope stays unanswered). The imports' strikes are carried from part to part, as the lookups' are, so an unseen key is waited for three times a run.

## [0.117.1] - 2026-12-07
### Fixed
- **A run with no window waits on no timer of its own.** The pause before another library's first variable, there for the window to show the notice, ran in the Bridge and the cloud too; with Figma's window out of sight, Chromium fires chained timers once a minute (intensive wake-up throttling), and a library binding variables of 75 others never finished its tokens read in the Bridge's ten minutes. The pause is the window's alone now.
- **A font that hangs is waited for three times, not once a style.** A text style's line height is measured against a 4 s wait; out of sight each wait fires a minute late, so after three cut the rest are said cut without a try.

## [0.117.0] - 2026-12-07
### Added
- **A call walks for a time, not a count** (`collectComponents({ until })`): past it, the call stops before its next walk (never before its first), says where (`cutShort`: the set, the walk, the set's whole count), records that set's walks so far as a slice and leaves the sets after it; the snapshot's runner makes the rest a part of its own at once (mcp.mjs `continued`). A part's time is its layers', not its walks': 483 walks of one library's date pickers ran past Figma's cloud deadline of about 200 s where 395 of another page took 58 s.
- **A set begun past the time stops there** (with its count, members × (1 + booleans)), before its slots and links are read for nothing.

## [0.116.1] - 2026-12-07
### Fixed
- **The bound variables are read layer by layer, none held** (`boundOn`): it listed every layer under every component at once (`findAll()`), which ran Figma's cloud out of memory on a library of 233 sets ("in findAll: InternalError: out of memory"; with the claim's beat running beside it, a thrown value nothing could read). The same layers, the same ids.

## [0.116.0] - 2026-12-07
### Added
- **A set walked in slices**: `collectComponents`' `slice` (by set id, [from, to) of the set's walks in the order they run) walks only those, every other field the whole set's, so a set too large for one call is walked across several and joined in order (tools/snapshot/mcp.mjs). Figma's cloud ends a call at about 200 s, and one set of 2 170 walks ran past it.

## [0.115.0] - 2026-12-07
### Fixed
- **A flipped tree records the nested instances its component exposes**, read from each one's counterpart in the component (the one the overrides already look up): inside a live instance Figma says none of the root's own nested instances is exposed, only the component's layer does, so every tree walked with a boolean flipped recorded none exposed at that level where its unflipped variant recorded it, and a drawing exposing it as the library does read back as a difference (material3's navigation rail and four more). Stores walked before it differ by this alone, which the compare sets aside (store.cjs ARRIVAL.flipExposed), pairing the trees so an exposure recorded before, deeper down, stays.

## [0.114.1] - 2026-12-07
### Fixed
- **A scoped walk finds its sets by id**, filed under their pages, instead of running findAll's callback over every node of every page: on a large file (97 pages) that ran Figma's cloud runtime out in any call after a session's first, a value thrown past every catch, so the round trip's read back of a drawn set failed every try; the same set reads whole by id.

## [0.114.0] - 2026-12-05
### Added
- **A text's decoration face, paragraph indent, wrap style and hanging settings are read** (`textDecorationStyle`, `textDecorationOffset`, `textDecorationThickness`, `textDecorationColor`, `textDecorationSkipInk`, `paragraphIndent`, `textWrapStyle`, `hangingPunctuation`, `hangingList`), each only where it differs from what Figma gives a fresh text node (probed on a new file: an underline is SOLID, AUTO offset and thickness, an AUTO colour, ink skipped; indent 0, wrap AUTO, no hanging). A length is `3px` or `8%`, a colour a hex; the face is recorded only on a text that is decorated. The four paragraph and wrap settings join the properties the walk reports as unrecorded. A text with several decorated ranges still reads mixed and records none: its per-range walk is the next piece.

## [0.113.0] - 2026-12-04
### Added
- **An "Update audit" checkbox**, shown only when the file's project has an audit service (the router's `audit`, from its project block's `port`) and ticked by default. Unticked, the post carries `?audit=0` and the router records `_meta.audit: false` in the project's `index.json`, so the audit service does not re-run for that snapshot. A checkbox, not a switch: it acts when the snapshot is taken (knowledge/ui/components/checkbox.md).
### Changed
- **"Export icons" is a checkbox, not a switch**: it acts when the snapshot is taken, not when it flips (knowledge/ui/components/checkbox.md).

## [0.112.0] - 2026-12-04
### Fixed
- **A flipped tree keeps the layers of an instance placed in a nested instance's slot.** Such an instance is the component's own layer, so Figma has none at the nested address (`I<root>;tabs;item` → `Itabs;item`): its overrides were read as none and its layers dropped where the unflipped variant recorded them. `overridesOf` now tries every shorter address ending in the layer's own id, longest first and the outer hosts' kept first (`IA;C` before `C` for a slot two hosts down), takes the first holding an instance of the same name, and says every id at that address. The other layers 0.111.0's flipped trees no longer hold (sizes and names on nested instances the unflipped variants never recorded) were what `detachInstance()` added, not the library's.

## [0.111.0] - 2026-12-04
### Fixed
- **A snapshot no longer leaves components counted as modified.** After a library snapshot, Figma's publish dialog listed two components as Modified: the two published lone components (not in a set) with booleans whose nested instances hold filled slots. The boolean-flipped variants were walked from `detachInstance()`, the one call only that path makes. They are now walked on the live instance as the frame it would detach to (`flippedWalk`): root recorded as a frame, slots as slots, each nested instance with every override a detach would make its own, its component layer's, the root's on it or below it and its own, in one pinned order (`overridesOf`), hidden layers counted in each place. Same payload; `slotPaths` and `markSlots` removed. A fake library in the tests records any write to a component, a detach included.
### Changed
- **The finished line says only how long the run took** ("read in 45 s"): the per-kind timings, which overlap and added up to more than the run, stay in `_meta.timing`.

## [0.110.0] - 2026-12-04
### Added
- **A screens file reads headless** (`const SCREENS = true`): the payload the window posts to the router's `/screens`, its frame PNGs and `_meta.timing` included, returned to the caller. `tools/snapshot/mcp.mjs bridge <project> --file <screens file key>` takes a screens snapshot through the Desktop Bridge this way, so the bridge is not closed in that file by running this plugin there.

## [0.109.0] - 2026-12-04
### Added
- **A run says where its time went** (`_meta.timing`, a library's under `tokens._meta`: the run's `ms` and, per kind of Figma call it waited on, `[count, ms]`), and the finished message names the kinds, slowest first. A screens file read slowly gave no clue which call it waited on.
### Changed
- **A style's name is asked once a run** (`styleName`, cleared with the other lookups each run): a screen names the same few styles on thousands of layers, each asked of Figma again. The output is the same.
- **A screen's PNG is exported while its tree is walked**, not after: the walk changes nothing in the file, so the export and the tree are the same.

## [0.108.0] - 2026-12-03
### Changed
- **A component set records its own stroke, minimum and maximum, as a frame does** (`set.strokes`, `strokeSides`, `strokeAlign`, `strokesInLayout`, `bindings.strokeWeight`, `minWidth`, `maxWidth`, `minHeight`, `maxHeight`; one owner each, `strokeOf` and `sizeLimits`, for a frame and a set). A set whose stroke takes room in its auto layout keeps its variants that far in from its padding, and a drawing that could not see it took none: 38 components of one library drawn 2 px short, each variant 1 px off. A set in auto layout says whether it takes room either way, so one with no stroke is told from an older walk's. A library snapshotted again records them.
### Fixed
- **A plugin's data is no override**: an instance whose only overridden field besides its own props, name and visibility is `pluginData`, on it or a layer inside it, is not walked inside, and `pluginData` is left out of the `overrides` it records. Figma lists the field among an instance's overrides even once the data is cleared, so a drawing's own mark on each icon it placed walked that icon with its component's glyph and colour where the library's instance walked nothing (8 rows of one library's round trip, four components).

## [0.107.2] - 2026-12-02
### Fixed
- **A bound spread whose stored value reads 0 records its variable's value**, for the layer's own mode (a style's: its collection's default mode, an alias followed, an extension's override not seen), and the layer's effect kinds say `:spread`: re-binding an effect's colour sets the stored spread to 0 while the bound variable still draws the ring (tested in Figma, December 2026), so a ring was recorded with spread 0.

## [0.107.1] - 2026-12-02
### Fixed
- **A page named Iconography is the icon page too**, where no setting names it (Icon or Icons before). A workshop attendee's library kept its icons on "Iconography", and Audit lite's Icons check never applied.

## [0.107.0] - 2026-12-01
### Changed
- **A vector of mixed corners records each rounded vertex's radius** (`vertexRadii`: `[x, y, radius]` per vertex with one, from its vector network, in its paths' coordinates), beside its radius, still `mixed`. A vector has no per-corner fields, so an arrow's rounded tip was recorded as `mixed` alone and drawn square (2 rows of one library's round trip). A library snapshotted again records them.

## [0.106.0] - 2026-12-01
### Changed
- **An instance whose component exposes nested instances is walked inside, override or none** (Figma's `exposedInstances`, read off the instance), so each exposed one is recorded `exposed`. Walked only where an override happened to exist, a library's instance carrying a same-value fill override recorded its menu item's shortcut as exposed and a drawing's, carrying none, did not (3 rows of one library's round trip). Such an instance records `overrides` only where it has some, as before. Measured on three stored libraries, the rule adds 0.2 to 2.5% to the nodes walked (94 to 583, from the mains each store holds; a main it does not hold is not counted).

## [0.105.0] - 2026-12-01
### Changed
- **A slot's preferred values keep the type Figma gives each** (`slots.<name>.preferredTypes`, COMPONENT or COMPONENT_SET, in the order of `preferred`; null for a bare key), so a drawing writes each value as given, importing nothing to learn its type. The import never answered for one library's preferred set, and the drawing left that key out (1 row of its round trip). A library snapshotted again records them.

## [0.104.0] - 2026-12-01
### Fixed
- **Strokes taking room are recorded on an auto layout frame with no stroke of its own** (`strokesInLayout: true`), where it includes them: the setting lays its stroked children out too (a divider's line 1 down in a frame 1 high), and read only off a stroked node it was lost, so a drawing laid the line out at 0 (2 rows of one library's round trip). A stroked node records it either way, as before; a library snapshotted again records it on such frames.

## [0.103.0] - 2026-11-30
### Fixed
- **The file's own variables and collections are read from its lists, never asked by id**: `getLocalVariablesAsync` and `getLocalVariableCollectionsAsync`, once a run each, so only another library's is asked by id and waited for. A run in parts, under load, had three lookups by id of the file's own outlast the five seconds (each answered at once when asked later), and the rule that stops asking after three left every lookup after them unread: 53, and the store refused the snapshot. Each list has its own, longer wait (30 s): one Figma never answers is given up on and counted (kind `list`), and one that fails is thrown to a reader of the whole list; either way a single lookup asks by id as before. A run reads each list once (`collectTokens`, `bindingCollections` and a scoped run's `namesShared` take the same one; `detect`, outside any run, asks its own). A list's miss is a strike like any other.
### Added
- **Each lookup given up on is named** (`tokens._meta.unansweredLookups`: its id, a component's by its key, its kind, the page and set the walk was reading, and `notAsked` for one met after the third strike and so never asked, the first 40), beside the count; a run in parts joins each call's. The store's refusal names the first five.

## [0.102.0] - 2026-11-30
### Changed
- **A component set's own auto layout is recorded beside its size** (`set`: `layout`, `pad`, `gap`, `wrap`, `crossGap`, `align`, `firstOnTop` and `sizing`, the walk's fields for a frame, by one function), where it has one. A variant that fills its set fills that layout's room, and a drawing of the set laid out by hand could only draw it FIXED (to-figma now lays out a set the library lays out itself).
### Fixed
- **A rotation the walk's rounding reads as none is not recorded**, nor the visual box that goes with one: a float left over from a turn and back recorded `rotation: 0` and a box, which no drawing reproduces (130 rows in four components of the round trip).

## [0.101.0] - 2026-11-30
### Changed
- **A layer hidden, renamed or set to other props inside an instance walks the instance's layers**, as any other override inside it does: the instance's own props, name and visibility, recorded on it already, still walk nothing. Before, such an instance was read as its main's, every layer shown, so a drawing that hid layers inside an instance read the same as one that did not (the round trip's geometry, 2026-11-30). A library snapshotted again records the layers of each instance overridden that way, where it recorded none before.

## [0.100.6] - 2026-11-30
### Fixed
- **A layer names the collection only of a binding it records** (`collections`): a fill that paints nothing (a Transparent token, clear in every mode) or a hidden paint records no fill, and now no collection either, as `paintNames` keeps them (one predicate, `paintKept`). A layer bound to such a fill read the same as one with the fill removed in every field but this one, so a drawing held to its library differed there alone. A clear stroke, recorded, still records its collection. An effect names its collection only where its values are recorded (`effectLayers`: a visible effect with no effect style), and a text's range fills (`textRangeFills`) are held as its fills, taken as bound only where Figma gives the fills as mixed. A blur's bound radius is recorded (`effectLayers`' `bound.blur`, as a shadow's fields are), so the collection it names has a binding beside it; a layer's own bindings name a collection only for the fields `bindings` records, so a text's bound size, line height or spacing with no text style names none.

## [0.100.5] - 2026-11-29
### Fixed
- **The name key's joiner and selector patterns are built from code points**, not `\u` escapes: a headless run's tool call decodes escapes in the source (tools/snapshot/test-mcp.mjs).
### Added
- **A text style records its case and decoration** (`textCase`, `textDecoration`, ORIGINAL and NONE included), so a code reading that ties two styles can narrow them by what code shows. A style taken before has them unknown: the store compares a pair without them wherever one side lacks them, so the first snapshot that records them changes and renames no style.

## [0.100.4] - 2026-11-29
### Changed
- **A name keys composed, its zero-width joiners dropped** (tools/shared slug.mjs's rule): a letter typed as base and mark keys as the composed one, and a joiner shaping a word no longer splits it.
- **Breaking for accented Latin names:** since 0.100.3 a letter with a diacritic is kept (Größe keys as größe, where it keyed as gr-e). Every real project's token names were keyed both ways on 2026-11-29 and none moved; a library named in accented Latin re-keys its names once.

## [0.100.3] - 2026-11-29
### Fixed
- **A variable name in another script keys as the token build keys it** (tools/shared slug.mjs, through dtcg.js): letters, marks and digits of any script are kept, where they once collapsed to nothing or onto a sibling's key; an ASCII name, and an emoji with its variation selector, keys as before.

## [0.100.2] - 2026-11-29
### Fixed
- **A headless run's settings survive an apostrophe** (tools/snapshot mcp.mjs): sent in a double-quoted literal; a screens file's sections are sent where the project's block names them, read from the block, not by comparing values.
- **The router's refusal is named as its cause** in the message a stopped snapshot gives.

## [0.100.1] - 2026-11-29
### Fixed
- **A divider page is any name of dashes and spaces again**, as before 0.100.0: the plugin keeps its own rule for a screens file's sections, and the router sends `dividerPage` and `screenSectionMember` only where the project sets them (on its tokens library, a screens file's project settings).
- **A dark mode the settings name that the collection lacks is said**: no dark previews, and a line in `_meta.guessed` naming it.
- **A file setting the router refuses stops the snapshot, by name** (a page pattern that is no regular expression), rather than reading names in its place.

## [0.100.0] - 2026-11-29
### Changed
- **The file's own settings come with the router's answer** (`settings`, tools/snapshot projects.cjs `fileSettings`): the icon and graphic pages (audit-settings `pages.iconPages`, `graphicPages`), each collection's dark mode for the previews (`tokens.modes` `colorScheme.dark`, as the token build reads it) and how a screens file's pages make sections (`pages.dividerPage`, `screenSectionMember`, the house's rule unless the project's). Unsaid, a page or mode is read by its name and listed in `_meta.guessed`, which the router says.
- **A dark preview takes the mode named Dark**, as the token build reads a Light/Dark axis, no longer the first whose name holds "dark"; a collection with none so named gets no dark previews, and the snapshot says so.
- **A divider page is the house's `dividerPage`** (dashes, spaces around them only), no longer any name of dashes and spaces (undone in 0.100.1).

## [0.99.1] - 2026-11-29
### Fixed
- **A layer whose effects are all hidden records no effect**, no longer `effect: "literal"` with no `effectLayers`: it draws none, as a reading of it shows, and a `literal` with no layers read as an effect whose values were lost (tools/component-contract derive reads a stored one so too).

## [0.99.0] - 2026-11-29
### Changed
- **A font measure the timeout cuts is counted** in `tokens._meta.lineHeightsTimedOut`, beside each style's `lineHeightTimedOut`, and tools/snapshot's store refuses a library snapshot holding any, nothing written, as it refuses one with a lookup unanswered: the fallback's value is not one a run that measures in time would give.

## [0.98.0] - 2026-11-29
### Changed
- **A component import Figma leaves unanswered is a lookup given up on** (`answered`, 5 s): counted in `tokens._meta.variablesUnanswered` with the variables and collections, so the store refuses the snapshot rather than keep a slot's preferred name as a null it cannot tell from a key that names nothing. tools/snapshot's store now refuses any library snapshot whose count is not zero, nothing written.
- **An Auto line height says where it came from.** One taken from a text drawn in the style, where the font will not load, says `lineHeightSource: "drawn"`, no longer `measured`; one whose measure the 4 s timeout cut says `lineHeightTimedOut: true` beside the fallback's value, which a run that measures in time would not give.

## [0.97.0] - 2026-11-29
### Fixed
- **A boolean's flipped tree re-hugs what the boolean leaves where its component hugs.** The instance flipped was resized to the variant's size whatever it was, and a resize that changes the size pins both axes' sizing to FIXED, so where the copy was off the variant's size, or its sizing modes differed, it kept a fixed size on a hugging axis whatever the boolean hid, and a part placed in it stood where the variant put it. It is now resized only where it is off the variant's size, and each axis's sizing is set to the variant's wherever the variant has auto layout; the dark previews' instance is sized the same way. Takes effect with the next snapshot.

## [0.96.0] - 2026-11-28
### Added
- **A binding to a variable name another of the file's collections also holds records its collection** under the layer's `collections` (`{ "pill-edge": "Shades 1" }`). A binding was recorded by name alone, and the token build names such a variable by its collection where the collections disagree, so the code could not tell which one a layer meant. A name is shared as the build keys it (a case or punctuation split too), across every collection the tokens hold, another library's included; a bridge snapshot's tokens call hands the names to its parts.
- **A bridge snapshot's whole run is two calls** (tools/snapshot/mcp.mjs `scriptCalls`): the tokens call, then the components call, which hands `collectLibrary` the tokens already read (its new `given`). One call held it in 49 507 of use_figma's 50 000 characters; now 24 180 and 43 047. Each call hands the next the variables Figma never answered, so one is asked and counted once a run, and the tokens call hands the components call the variables it read (name, collection and values), so its dark previews find every collection without asking again; a collection lookup Figma never answers is given up and counted, as a variable's is; a list goes in entries under 100 kB.
- **A scoped headless run records `collections` as a whole run does** (`__headless` with `SCOPE`): the names a binding records its collection for are those every collection the tokens hold shares, another library's too, handed in as `SHARED` (tools/tokens names.mjs `sharedOf` over the stored snapshot's collections; to-figma passes it) or, without it, read by names alone (`namesShared`: no value, style or font). It took the file's own collections alone. The scoped run returns `unanswered`, and the walk's own fallback counts collections by name, as `sharedOf` does.
- **The bridge snapshot's code tightens between plain quoted strings** (tools/snapshot/mcp.mjs `tightened`): the spaces beside an operator go on a line whose literals are single- or double-quoted strings, each string kept as written. Without it this release's snapshot code was 51 373 characters, 1 373 over use_figma's 50 000.

## [0.95.0] - 2026-11-28
### Added
- **A layer's visibility bound to a boolean variable is recorded** as the variable's name under `bindings.visible`, as a bound number is (`VariableBindableNodeField` `'visible'` in `@figma/plugin-typings` plugin-api.d.ts). It was never read, so a layer a mode shows or hides reached neither the store nor the contract. Only a layer drawn in the mode walked is recorded: one the variable hides there is skipped with every hidden layer. Takes effect with the next snapshot.

## [0.94.0] - 2026-11-28
### Added
- **A radial, angular or diamond gradient keeps its stops and placement** (`type`, `transform`, `stops`, as a linear one does without its angle), in a layer's fills and strokes and in a paint style. Each was the bare word `GRADIENT_ANGULAR`, so a stroke painted with one could be neither drawn nor compared. The Plugin API's `GradientPaint` carries `gradientTransform` and `gradientStops` for all four types (`@figma/plugin-typings` plugin-api.d.ts). Takes effect with the next snapshot.
- **A layer's own effects with no style keep their values** as `effectLayers`, beside `effect: "literal"` and the kinds in `effects`: each visible effect in Figma's order, a shadow's type, colour, offset, blur radius, spread and bound variables, a blur's radius (and kind where progressive), any other kind its type alone (`DropShadowEffect`, `InnerShadowEffect`, `BlurEffect` in the typings). A hidden effect draws nothing and is left out. An effect style's layers are read by the same function. Takes effect with the next snapshot.

## [0.93.1] - 2026-11-27
### Fixed
- **A remote text style whose family the file lacks is recorded.** Its font reads mixed off the style, and off its text's `getRangeFontName` too while the family is missing, so the style was skipped and the code drew the browser's default face. The text's first segment (`getStyledTextSegments`) still names the family, and is read instead. Takes effect with the next snapshot.

## [0.93.0] - 2026-11-26
### Added
- **A nested instance the component exposes is recorded as `exposed`** (Figma's exposed instances): its props are the component's to pass on, so the round trip counts an override of them as the toolkit's to forward, and an override of an instance the component does not expose as the library's own. No snapshot recorded exposure before. Takes effect with the next snapshot.

## [0.92.0] - 2026-11-26
### Changed
- **Each variant of a set is rendered as an asset only in a file its project lists as an asset library** (the `icons` role without `components`, which the router now answers as `asset` beside `kind`). It was guessed from an icon page, so a components library with one rendered all 4 778 of its variants at 2x beside its defaults and crashed Figma at the end of the walk. A file snapshotted with no router renders each set's default alone. Takes effect with the next snapshot.

## [0.91.1] - 2026-11-26
### Fixed
- **The effect styles another library gives are read off the components alone.** 0.91.0 searched every layer of every page for them, the round trip's drawing pages too, and crashed Figma on a large library; they are now read as the variables the components bind are, off the components on the pages a snapshot stores. A remote text style's texts, and the drawn texts a line height is measured from, are looked for on those pages too, never on a drawing or Scratch page.

## [0.91.0] - 2026-11-26
### Added
- **The effect styles another library gives the components are recorded**, marked remote and held as that library's (owns.cjs `remoteEffects`), as its text styles are. A component file whose shadows live in a foundations file sent none, so its shadows read as none.
### Fixed
- **Two other libraries' collections under one name are both kept.** A file binding variables from two collections of the same name kept the first and dropped the second's variables, which then drew as 0; their variables now join mode by mode name, the first's kept where both name one.
- **Joined by mode name whatever its case**, under the first's spelling, a mode only one side has holding only its variables; a third of the name keeps the second's where they meet; the collection's count is the variables recorded, a name both hold once. A shadow is read off any layer that carries one, a text or a boolean too.
- **A remote text style's font is read off a text that holds words.** It was read off whichever of its texts came last, and an empty one says no font, so the style was dropped and its texts fell back to a default face.

## [0.90.8] - 2026-11-26
### Fixed
- **A placed instance Figma had not built yet is read whole again.** 0.90.6 took out 0.90.4's read of such an instance's children with hidden layers shown, wrongly blamed for a crash that 0.90.7 traced to the round trip's drawing pages; without it a placed checkbox, icon or switch was recorded empty. Restored as 0.90.5 had it: each child's visibility read while hidden layers are shown.

## [0.90.7] - 2026-11-26
### Fixed
- **Pages the round trip draws on are skipped, not walked.** A library file holding to-figma's drawings ("Round trip · <component>" pages, thirty in one) had every one walked, previews included, only for the store to drop them; on a large library the run took very long and crashed Figma. They are now left out like a Scratch page; a run given component ids still reads them.

## [0.90.6] - 2026-11-26
### Fixed
- **The snapshot no longer crashes Figma on a large library.** 0.90.4 switched Figma's skip-hidden-layers setting off and on for each placed instance that handed over no children; on a large library that crashed the Figma tab. The walk no longer touches the setting, so such an instance is recorded empty again (0.90.4's gain undone), and a layer Figma lists but no longer has is still left out as not drawn.

## [0.90.5] - 2026-11-26
### Fixed
- **A hidden sublayer no longer stops the snapshot.** An instance read with hidden layers shown had each child's visibility read after the setting went back, when Figma no longer knows the hidden ones ("get_visible: The node … does not exist"). Visibility is now read while they are shown, and a layer that still cannot be read is left out as not drawn.

## [0.90.4] - 2026-11-25
### Fixed
- **A placed instance Figma had not built yet is read whole.** With invisible children skipped, Figma returned no children for such an instance, visible ones included, so a variant's swapped icon or switch was recorded empty; the walk now reads that instance's children once with the skip off (hidden ones still left out).

## [0.90.3] - 2026-11-25
### Fixed
- **Before asking for a variable of another library, the window says Figma will pause**: Figma loads that library first and stops, this window with it, until it has; nothing can be said during, so it is said before, once per library, with a moment for the window to show it.
- **The bar runs while a step waits without a count**: the bare indeterminate bar drew a still stub that read as stuck.

## [0.90.2] - 2026-11-25
### Fixed
- **Snapshots are fast again.** 0.90.0 read every placed instance's layers in every variant to find a property the set exposes inside one; the walk now looks inside instances only for a property no outer layer takes.
- **Reading components names the one it is on**, so a large component holding the count says which it is.
- **The tokens' `variablesUnanswered` counts every lookup left unread**, the ones never asked after three gave no answer too (it stopped at three); two lookups in flight together each keep their own answer; once a slow one is answered, the step it interrupted is said again; and the MCP parts carry the three-tries cap from one part to the next. A variable never read is counted once and not asked again in the run; each new run, library or screens (the window stays open), gives three tries afresh; a library collection is asked once; a lookup answered after Cancel no longer puts the progress back.

## [0.90.1] - 2026-11-25
### Fixed
- **The status stays on one line while it runs**: a long page name no longer moves the bar (the whole text is the tooltip).
- **Reading the variables counts each one**, and a lookup Figma does not answer waits 5 s (was 15 s), a collection's too, so a stalled library no longer sits at "1 of 171" for most of a minute.
- **A lookup still unanswered after a second says so**, "Waiting for Figma to return a library variable…", over a bar that runs without a count.

## [0.90.0] - 2026-11-25
### Added
- **A property's links say each layer's own variants** (`layerVariants`) when its layers sit in different variants, so two swaps driving one icon in turn each name where they drive it.
- **A reference inside a placed instance is recorded when it names one of the set's own keys**: a property the set exposes on a nested layer.
### Changed
- `collectScreens` and `reachable`, which only the window calls, sit below the MCP cut, so the script `use_figma` runs keeps room under its 50 000 characters.


## [0.89.6] - 2026-11-25
### Fixed
- **A gradient a hair short of upright is recorded at 0°, never 360°.** The angle was rounded after it was wrapped, so 359.6° read 360.

## [0.89.5] - 2026-11-25
### Fixed
- **A variable lookup Figma rejects clears its timer too**, not only one it answers.
- The MCP script never joins two words where it drops an inline comment (`let /* c */x` read `letx`).

## [0.89.4] - 2026-11-25
### Fixed
- **A variable Figma never returns no longer hangs the snapshot.** Each lookup is given up after 15 s; after three, the rest are not asked, and `tokens._meta.variablesUnanswered` says how many went unread. On one large library the first of 171 never answered and Cancel could not stop it.

## [0.89.3] - 2026-11-25
### Fixed
- **Reading the variables the components use is counted.** A large library binds thousands, each fetched on its own; the window showed one still line.

## [0.89.2] - 2026-11-25
### Fixed
- **A snapshot loads the file page by page, each named.** On one large library Figma's load-every-page call never returned and Cancel could not stop it; one page at a time shows where it is and which page stalls.

## [0.89.1] - 2026-11-25
### Fixed
- **The window says what it is doing while a large file loads.** Loading every page and reading the variables ran before the first progress message, so a large library sat on "Starting…" for minutes and read as hung. Each now says so first, and the page-by-page fallback counts the pages.

## [0.89.0] - 2026-11-24
### Changed
- **A text is recorded whole.** It was cut at 400 characters, and the contract kept the cut copy as the layer's content (one library's multi-line code snippet runs to 648). The three libraries measured hold eight texts past 400, the longest 1520, so a snapshot grows by a few kilobytes. Stored snapshots gain it when retaken.

## [0.88.1] - 2026-11-24
### Fixed
- **A text with no style in a variable font records its face.** Figma reads such a text's font as mixed though it is in one face (its segment carries the font's axes), so 0.82.0's `fontFamily` and `fontStyle` were left out for 776 texts across three libraries (one library's variable sans, measured) and the contract said a bare `literal`. The text's segments now say the face where they all agree; a text truly in two faces still records none. Stored snapshots gain it when retaken.

## [0.88.0] - 2026-11-24
### Added
- **Each collection records its default mode** (`defaultMode`, by name, from Figma's `defaultModeId`). The token build wrote the first mode file by name on `:root`, so one library's base was an accent theme and another's strokes read a grey of the wrong theme. The export's resolver and the build now take this mode as the base, and say so where a snapshot lacks it.

### Fixed
- An alias into a collection with no mode of the same name reads the target's default mode, not its first.

## [0.87.2] - 2026-11-24
### Fixed
- **An unmeasured Auto line height is never a rounded guess.** 0.87.1 took the largest drawn text's height over its size, a ratio rounded to whole pixels, so a fallback run could disagree with a measured one; it also read text trimmed to its cap height. Now each one-line Auto text of the family with no leading trim bounds the metric, and a style gets the whole-pixel height those bounds fix. Where they fix none, or nothing is drawn in the family, the style is recorded `unmeasured` with no line height (it was 1.2 for every family but Inter, which a table gave exactly), and the token build omits it and says so.

## [0.87.1] - 2026-11-24
### Fixed
- **An Auto line height that cannot be measured takes its family's metric from the file**: the largest one-line text already drawn in that family with an Auto line height. A table held one family's metric and gave every other 1.2.

## [0.87.0] - 2026-11-24
### Added
- **Cancel, while a run reads the file.** It stops the run before the next component, icon set, graphic or frame, removes the temporary page and says "Cancelled". Once the snapshot is sending, it can no longer be taken back, so the button goes.

### Changed
- **The Export icons switch is off limits during a run.** The run took its value at the press, so flipping it changed nothing.

## [0.86.0] - 2026-11-23
### Added
- **A vector records its paths** (`paths`: Figma's own `vectorPaths`, numbers at two decimals), so a drawing draws the dot it was given and not its box. Not inside an instance, whose drawing is its component's, and not past 1000 characters of path data (a glyph): there only `outline` is kept, and a drawing still draws the box.

### Fixed
- The file's first line names the release again (0.85.0 left it at 0.84.0).

## [0.85.0] - 2026-11-23
### Added
- **A vector records its outline** (`outline`): a digest of its paths, numbers at the walk's two decimals, the fill rule left out. Only a vector's box was read, so a dot drawn back as a square of the same size read the same, and the round trip's geometry gave it no row while its picture differed by 2%. A digest, since a glyph's paths run to kilobytes; one outline written two ways still reads as two.

## [0.84.0] - 2026-11-23
### Added
- **A set's arrangement: each variant's place in its set (`place`) and the set's size (`set`).** A drawing knew only each variant's box, so it laid them on a grid of boxes, and what paints outside its box (a tooltip's bubble round a 16 px trigger) overlapped its neighbours and crossed the set's edge. Kept beside the variant's tree, never as its `x` and `y`, which readers add up as a layer's place in its parent.

## [0.83.0] - 2026-11-23
### Added
- **Each walked layer says its place among all its parent's children, hidden ones counted** (`index`). The walk records visible layers only and flips each boolean alone, so two layers two booleans show, both hidden by default, were each recorded at the same place, and which Figma draws first was lost (a menu item's top spacer and divider). None is said inside an instance, whose hidden children Figma does not hand over; every other field is as before.

## [0.82.0] - 2026-11-22
### Added
- **A text with no style records its size and face** (`fontSize`, `fontFamily`, `fontStyle`). A style names them; a text without one said neither, so the contract could not hold them and code drew its browser's 16px where 12px was drawn. A text of several styles records none, as before.

## [0.81.3] - 2026-11-22
### Fixed
- **A checkbox's or switch's own name reads in text colour.** FigUI3 greys every label, so a control's name read as disabled; the shared frame (ui-base v5) corrects it for every plugin. Nothing in this plugin shows it today: none of its checkboxes or switches carries its own label.

## [0.81.2] - 2026-11-21
### Fixed
- **The facts mode counts the bindings the store counts.** What the components bind (`used`) leaves out the icon page, whose glyph colours count through the icon facts as the stored `owns.iconColours` do, and scratch pages, which the stored specs leave out; the tokens read's own list of bindings leaves scratch pages out too. A live and a stored run of the unused-tokens check now agree on one file.
- **A headless run puts `skipInvisibleInstanceChildren` back.** It was left on after a facts or walk read through the bridge, so the next script on the same file saw fewer layers.

## [0.81.1] - 2026-11-21
### Fixed
- **The facts mode writes nothing to the file.** A text style whose line height is Auto was measured by drawing a text on a scratch page, an edit inside Audit lite, which promises none; no audit check reads a line height, so the facts mode takes the font's metric instead.

## [0.81.0] - 2026-11-21
### Added
- **A facts mode for the audit.** Run headless with `const FACTS = true`, it returns what the audit's tokens and icons stages read: the tokens payload, each icon variant's size, unbound paints and glyph fill without its SVG, the variables the file's own components bind, and how many components it has. The dashboard, `bin/audit` and Audit lite run those stages on the live file through it, by this plugin's own reader rather than a second one (figma-project-audit `stages.json`).

## [0.80.0] - 2026-11-18
### Added
- **Variables from another library.** Each collection of another library whose variables the components bind is sent, read as this file reads it and marked `remote`; a local collection of the same name is that one. A component file whose colours, spaces and radii live in a foundations file had none of its tokens in the store, and code drew every one empty.

## [0.79.0] - 2026-11-18
### Changed
- **A fill that paints nothing is no fill.** A fill at no opacity, or bound to a colour variable clear in every mode (under half an 8-bit step: Figma stores one library's Transparent at 0.00001), is left out. One library puts one on every icon's frame; the contract kept it as the instance's fill, and code drew the glyph's colour there. A style's own paints are kept whatever they paint, and so is a stroke's, which takes its room in the layout whatever it paints.
### Fixed
- **Another library's text style whose font nothing in the file can tell is left out**, rather than sent without a family, which the router refuses.

## [0.78.1] - 2026-11-18
### Fixed
- **Another library's text style carries its font.** One whose family is bound to that library's variable says its font is mixed, so it came with no family or weight; it takes them from the first character of a text that uses it. Where that is mixed too (a variable this file cannot resolve) it still comes without, and the token build says so.

## [0.78.0] - 2026-11-18
### Added
- **The text styles another library publishes, where this file's components use them.** A component file whose type lives in a foundations file (one project's kit has no local text style) sent none, so every typography its contracts name was missing from the tokens; each such style now comes beside the local ones, marked `remote`, with its key. A local style of the same name is that one.

## [0.77.0] - 2026-11-18
### Fixed
- **A property whose name holds a `#` keeps its name.** Everything from the first `#` was dropped as the id Figma appends (`Label#1:0`), so a variant axis named `# of lines` arrived named nothing; only a trailing `#<n>:<n>` is dropped now.

## [0.76.0] - 2026-11-18
### Fixed
- **A component set Figma holds in error no longer stops the walk.** Reading its properties, or an instance's of it, throws ("Component set has existing errors": conflicting variant names); the walk lists the set under `unreadable` with Figma's reason and goes on, and the store says it. One such set in a community library lost its whole page.

## [0.75.0] - 2026-11-18
### Added
- **A layer's variable modes are recorded** (`modes`: collection name → mode name, only where the layer sets one). A component's small variant set to its Mobile type read as if at the collection's default, so no contract, drawing or stylesheet carried the sizes it shows.

## [0.74.0] - 2026-11-17
### Added
- **A variable's code syntax is recorded** (`codeSyntax`, per collection: variable name → `{ WEB, ANDROID, iOS }`, only where one is set). It is the string Dev Mode prints, typed by hand, so the token check can hold it to the name the build writes (code-standard rule 52).

## [0.73.1] - 2026-11-11
### Fixed
- The icons switch sits in its row's control column with "Export icons" as the row's label, rather than its text floating a third across.
- A page named "Scratch – …" or "Scratch — …" is still recognised: the dashes are written as themselves, since the headless runner refuses `\u` escapes (CI was red).
- Take snapshot is FigUI3's large button, and the footer is inset like the content above it, so the version and the button line up with it.

## [0.73.0] - 2026-11-11
### Changed
- A page named "Scratch" (after any marker; alone or followed by a spaced dash, a colon or a bracket) is not read for components, under any page rule, and is left out of the page list: it holds trials, not the library (snapshot-standard rule 27). A run that names component ids still reads them. A library snapshot had taken a scratch page's two templates as components.

## [0.72.1] - 2026-11-11
### Fixed
- The pairing field is cleared only once something was typed in it: cleared on open, before FigUI3 had defined it, the field kept an empty value of its own and a pasted code read as empty.

## [0.72.0] - 2026-11-11
### Changed
- **The window is built from FigUI3 (the PropsKit look):** the icons choice is a `fig-switch` and the pairing code a `fig-input-text` with a secondary `fig-button` (Pair), each in a `fig-field` row; **Take snapshot** is the primary `fig-button` in a `fig-footer`, with the version beside it. The hand-drawn switch, the bespoke button and input rules, and the button's own focus ring are gone; the status block and its progress bar are unchanged. While a snapshot runs the button is `disabled` (FigUI3's), where it was `aria-disabled` and kept focus. Messages to and from code.js are unchanged; the window still fits its content.

## [0.71.0] - 2026-11-10
### Added
- **A screen's instance layer carries its component's notes.** Figma keeps an annotation on the layer it was written on, so a rule annotated once on a template's header reached none of the screens built on it. In a screens run, a layer of an instance also records the notes of its main component's layer (its id without the first part, then each next part: every level, nearest first, a repeated text once), after its own, each with `from`, the component's name; only from a local component's layer with the same name, so a part renamed or swapped under a new name takes nothing. A layer inside a library instance has no local counterpart and reads none. Library runs are unchanged. The store lists `— from <component>` beside such a note (snapshot-standard rule 25). The first screens run after it lists each inherited note as new once, and each screen built on an annotated template changes (`~ notes`) once.

## [0.70.0] - 2026-11-05
### Added
- **A mirror is recorded as a mirror (`flip`), not a turn.** Figma keeps a flip in the layer's matrix and reports it as a rotation (a horizontal mirror reads -180), so a mirrored illustration was recorded upside down and its code's `scaleX(-1)` was waived as a difference. The walk takes the flip out of `relativeTransform` first (a negative determinant): `flip: 'x'`, or `'y'` where what is left is a half turn, and `rotation` keeps only the turn that remains. `unrecorded` no longer lists the reported turn of a mirrored layer. Parity compares `flip` with the page's `-flip` (tools/parity).

## [0.69.0] - 2026-11-04
### Added
- **A slot's preferred components are named.** Figma gives each preferred value as a key, and a key names nothing to a reader unless the same snapshot stored that component: across three stored libraries 7 of 23 did not. Each slot record gains `preferredNames`, beside `preferred` and in its order, each a name or null. A key of the file's own components is named from the file, importing nothing; another library's is imported (once per key, given 5 s), which brings a copy of that component into the file as any import does; a variant is named by its set; one that will not import is null, never guessed. Checked live on one library the same day: its 3 preferred values named. Not yet met: a key from another library, and the cloud route (`use_figma`), where an import may be refused and the name is then null.

## [0.68.3] - 2026-10-31
### Changed
- A text style's line height and letter spacing become a fraction of the font size through one function, `perFontSize`, a copy of `tools/shared/text-units.js` that `tools/shared/test-text-units.mjs` holds character for character, as the token build's and the doc generator's copies are. The numbers are the same: four places, by `toFixed`.
- Merged with the focus-ring release below; nothing of either changed.

## [0.68.2] - 2026-10-31
### Fixed
- **Focus shows as a ring.** The shared baseline (ui-base v3) gives a focused input or select a 2px ring under the keyboard; a border colour alone was the only sign (WCAG 2.4.7, 1.4.11). The window's hint, when nothing is listening, says how to start the router and where its log is.

## [0.68.1] - 2026-10-31
### Changed
- The window's language is set (`lang="en"`), so a screen reader reads it in English. README: the requests are two GETs on open and two GETs and a POST per run, and only the kind GET and the POST carry the pairing code (it said one GET and one POST, each with the code).

## [0.68.0] - 2026-10-31
### Added
- Pairing with the router. The router now refuses a snapshot, and the question of which kind a file is, without this machine's pairing code, because any web page can reach localhost and send the same `Origin: null` as the plugin. The window asks for the code once (a field, with the router's own words on the command that prints it), keeps it in clientStorage, and sends it with every request as a `code=` query parameter. With no router listening the snapshot still downloads as a file.

## [0.67.1] - 2026-10-30
### Fixed
- A router that answers with an error is listening. Any answer other than OK read as "Nothing is listening", so a router failing with 500 had the snapshot saved as a file and its cause unseen; now the snapshot is sent and the router's own error is shown.

## [0.67.0] - 2026-10-30
### Fixed
- A duplicated library is a new file. It carries its original's `snapshotFileId`, so a snapshot of the copy was written into the original's project. The manifest now asks for the file key (`enablePrivatePluginApi`; a Development run gets it, proved through the bridge), both payloads send it, and the router addresses a payload by its key first, so the copy is refused as a file no project lists. A routing entry that states only an id needs its `key` added: a payload with a key is routed by it alone. The id is not stamped again: a branch would re-stamp its main file on merge.
- A headless run (the bridge) no longer makes an id: it ran under the bridge's own plugin data, which no run of the plugin itself reads, so every bridge snapshot of an unstamped namespace edited the file for nothing. The key names the file there.

## [0.66.0] - 2026-10-30
### Added
- The same code runs through the Figma MCP (`use_figma`, served by tools/snapshot/mcp.mjs), with fallbacks dormant wherever the app's own call succeeds: pages load one by one where `loadAllPagesAsync` is refused; an instance whose font the cloud lacks stays where it was created instead of moving into a frame (`place`), and its dark preview takes the mode itself; an AUTO line height whose font cannot load is measured from a one-line text in that style already in the file (`drawnIn`), before the metric guess. test-walk proves each fallback against a stub that refuses.
### Changed
- A description is unescaped (`&lt;` `&gt;` `&amp;` `&quot;` `&#39;`) on both routes, since the cloud hands it back HTML-escaped; one typed with a literal entity now reads as the character.

## [0.65.1] - 2026-10-30
### Fixed
- A library snapshot finishes again. 0.65.0's measured progress dropped the page each component list belongs to, so every library snapshot stopped on "page is not defined". Found by running the plugin's code through the Figma MCP; test-walk now files components under their pages.

## [0.65.0] - 2026-10-26
### Changed
- Progress is measured, after the knowledge base's *Loading* section: the step ("Reading frames…"), how far through it ("37 of 114") and a bar that fills, where the window printed each layer's raw page and frame name ("Reading -- Pool / <Projects> 1-3 - Pool - No results…"). A step with no count (variables, sending) shows a bar with no value.
- The outcome is a heading and a detail line, after *Success confirmation*: a check and "Written to <project>", then the counts and the time it landed; a failure carries a warning glyph and its cause and fix in the danger colour. The button's focus ring is the theme's, for the keyboard only, where the browser drew an orange box after every click.

## [0.64.0] - 2026-10-26
### Changed
- Every failure the window shows says what happened and what to do, in a sentence: the router's refusals name their cause and fix ("none of the 114 frames is marked ready for dev, so nothing was written. Mark the frames…"), where "refused the payload — see the router's output" sent the designer to a terminal they were not looking at. A crash while reading the file says it stopped there and nothing was sent, a router that stops answering says nothing was written and turns the button to Download, and the error is said once in the window, not again as a toast.
- The window, after the knowledge base's quiet-chrome and feedback pages: the file's name as its title with the version beside it in the tertiary colour, one line of what is taken ("Every frame marked ready for dev."), the button, and one status line that reads as progress ("Reading component Button…") and then as the outcome ("Written to <project>: 114 of 114 frames ready for dev."). The button stays focusable while it runs (`aria-disabled`), the status line is a `role="status"` region, and the icons switch no longer shows on a screens file.

## [0.63.0] - 2026-10-22
### Added
- Each icon says the variable its glyph is painted with (`fill`), which its exported SVG loses: an icon placed in the contract editor showed no colour until one was chosen, though Figma draws it in its own. Takes effect with the next snapshot.

## [0.62.0] - 2026-10-20
### Added
- An ellipse drawn as part of a circle or a ring keeps its arc (`arc: { start, end, inner }`, degrees), and a stroke its rounded or other ends (`strokeCap`): a progress indicator at 50% was read, and drawn back, as a whole circle, and compared the same.
- An auto layout stacked first on top says so (`firstOnTop`), which decides which of two overlapping children paints over the other: about 560 layers of one library set it, and none was read. Both found by reading every property the library's components set off its default against what the snapshot records. Take effect with the next snapshot.

## [0.61.0] - 2026-10-20
### Added
- A property that drives its layers in some variants only names them (`links[prop].variants`): a set that gives each size its own icon swap on the one Icon layer said which swap was whose. A contract drawn back links each instance to its own.
- A layer no auto layout places keeps how it follows its parent's size (`constraints`, `STRETCH/STRETCH`), left out at Figma's default: a focus ring stretched round a button that grows with its icon was read as fixed. Both take effect with the next snapshot.

### Fixed
- A private component on a page of its own name (`_Label` on `_Label`) was named under it twice (`_Label/_Label`): the underscore is set aside on both sides of the comparison. No stored library had one.

## [0.60.0] - 2026-10-18
### Added
- Each collection records its variables' scopes, `collections[name].scopes[variable]`: the fields Figma's picker offers each one in, `ALL_SCOPES` kept as it is. The contract editor offers a field only the tokens scoped to it.

## [0.59.2] - 2026-10-14
### Changed
- Paths name the router's new folder, `tools/snapshot`; behaviour unchanged.

## [0.59.1] - 2026-10-14
### Changed
- A comment names the dashboard service's new path, `tools/figma-audit`; behaviour unchanged.

## [0.59.0] - 2026-10-14
### Added
- **Download snapshot**: with no receiver listening, the button saves the snapshot as one JSON file instead of greying out, so the plugin works for someone with no toolkit, router or repo. The terminal command the panel showed is gone; a line says why it is saving.

## [0.58.1] - 2026-10-14
### Changed
- **The panel shows the plugin's version** beside the file line, so a run from a stale build is visible before it is sent.

## [0.58.0] - 2026-10-13
### Added
- **Each layer's Dev Mode annotations** (`notes`: text, category, pinned properties): behaviour a designer writes beside a layer and no measurement can see. The store lists a screen's new and changed notes on every run. Takes effect with the next snapshot.

## [0.57.0] - 2026-10-13
### Added
- **Each screen carries its section** (`screens[].section`): the nearest header page above its page, so two sections may each hold a "-- Main screens" page. The store addresses a screen by section, page and name (snapshot-standard rule 24) and refuses a snapshot from an older plugin.

## [0.56.0] - 2026-10-13
### Added
- **Each icon's description** (`iconDescriptions`), where it has one: an icon library keeps its search keywords there, and the docs site shows them in the icon dialog and matches them in the filter. Takes effect with the next snapshot.

## [0.55.0] - 2026-10-12
### Added
- **Each icon's group** (`iconGroups`): the frame or section the icon page keeps each set in (Accessibility, Arrows…), so the docs site heads each group and lists them in its page nav. Takes effect with the next snapshot.
- **Each asset variant in dark too** (`previews[].variants[].dark`), where the file has a dark mode: a theme-bound logo vanished on the docs site's dark ground when only its light render was sent.

## [0.54.0] - 2026-10-12
### Added
- **In an asset library, every variant gets a preview** (`previews[].variants`): a file with an icon page holds illustrations, photos and graphics, where each variant of a set (each product's domain icon, each profile photo) is an asset of its own. Only the default was rendered, so the docs site's gallery showed one of ten. Takes effect with the next snapshot of that file.

## [0.53.0] - 2026-10-11
### Added
- **Each icon records how many of its paints are unbound** (`icons[].unbound`): visible solid fills and strokes no variable or style binds. The SVG an icon exports as carries the colour and not where it came from, so the icon library's bound-fill check (`figma-foundations-audit`) had nothing to read. Takes effect with the next snapshot. `tests/test-walk.mjs`.

## [0.52.1] - 2026-10-08
### Changed
- Comments cite the standard that owns each rule (skill-standard §B 4 for the ui-base block).

## [0.52.0] - 2026-10-06
### Added
- **Each variable records its key** (`collections[name].keys`), as text styles do from 0.51.0. Drawing a component from a contract binds every fill, stroke, radius and spacing to the library's variables; a variable no layer of the library uses (one project's `Color/Icon/Feedback/*/primary`) had no key anywhere, and listing a library's variables from another file hung for a minute at a time. Takes effect with the next snapshot.

## [0.51.0] - 2026-10-06
### Added
- **Each text style records its key**, as each effect already did: what another file imports it by. Drawing a component from a contract (`tools/contract/to-figma.mjs`) binds its text to the library's style, and without the key had to find a text node using that style in an open library file. Takes effect with the next snapshot.

## [0.50.1] - 2026-10-05
### Fixed
- **Property links address layers as the contract does.** A layer is now a list of names, a repeated name numbered among its visible siblings (`Label[2]`): two text layers named `Label`, one set by Title and one by Subtitle, were one link. A nested instance is not entered, because the references inside it name the inner component's properties. The component set's `defaultVariant` is recorded, so a contract's defaults are Figma's rather than the first variant's. Found by the review of 0.50.0, before any library was snapshotted with it. `tests/test-walk.mjs`.

## [0.50.0] - 2026-10-05
### Added
- **Each component records which layers its properties drive (`links`).** A text property the words it sets, a boolean the layers it shows, an instance swap the instance it replaces: `{ "Label text": { "kind": "characters", "layers": ["Label"] } }`, read from every layer's `componentPropertyReferences` across every variant, hidden layers included, and kept beside `props` as `slots` is, so no tree changes and parity reads nothing new. The component contract (`tools/contract`) had `Label text: TEXT` and a layer reading "Label" with nothing joining them. `tests/test-walk.mjs` (`propLinks`).

## [0.49.3] - 2026-10-03
### Added
- **Every payload's `_meta.plugin` carries the plugin's release.** The store left a field out of a grade when the older snapshot recorded it nowhere, to keep a newly recorded field from reading as "its values moved" — but a library whose layers had no rotation, opacity or shadow until one did looked the same, so the first of each was graded as nothing (Project C's Icosphere turned −180 on 16 September and the entry said nothing). With the release stamped on both sides, a pair taken by one release grades every field. `tests/test-walk.mjs` holds the constant to package.json and the two payloads to the stamp. Found by round 4 of the 2026-10-02 review.

## [0.49.2] - 2026-10-02
### Fixed
- **A boolean-derived variant keeps its slots.** Each boolean property's variants are walked from a detached instance, and detaching turns every SLOT into a FRAME, so those variants recorded their slots as frames: one library's modal had `Content slot` as a SLOT on `Immersive=True` and as a FRAME on the four variants derived from its booleans, and the parity engine's coverage gates, which find a slot by type, walked into it as the instance's own chrome. The slots are noted on the instance before it is detached and put back on the walked tree (`slotPaths`, `markSlots`; `tests/test-walk.mjs`). Handed over by round 3 of the 2026-10-02 review.

## [0.49.1] - 2026-10-02
### Fixed
- **A wrapping frame always records its line spacing.** Figma's `counterAxisSpacing` is null when the lines sit as far apart as the items, and 0.49.0 recorded `crossGap` only for a number, so such a frame stored nothing and the unrecorded-property check, which skips a null, said nothing either: a reader had no line spacing to hold the frame to. Null is now recorded as the item spacing it means. `tests/test-walk.mjs` runs the walk headless against stub nodes. The store no longer grades a field the plugin began to record as "its values moved" (`tools/figma-snapshot-router`). Found by round 3 of the 2026-10-02 review (S14).

## [0.49.0] - 2026-10-02
### Fixed
- **A wrapping frame's line spacing is recorded (`crossGap`, and its variable).** `counterAxisSpacing` — the space between wrapped lines where Figma sets one apart from `itemSpacing` — was listed by the unrecorded-property check as recorded under `gap`, which holds `itemSpacing` only, so a frame whose lines sat 24 apart and items 8 apart said 8 and nothing flagged it. The parity adapter asserts it as the cross-axis gap (`tools/parity`). Found by the 2026-10-02 review of the parity merge (item 40).

## [0.48.0] - 2026-10-01
### Added
- **A linear gradient carries its `transform`.** The angle from the handles is kept, and beside it the paint's `gradientTransform`, rounded to six places. The angle alone cannot say how a diagonal gradient lies on a box that is not square: in Project C's Screens file two gradients recorded as 135° render, in Figma's own frame export, at CSS 135° (the newsletter block, 912×142) and 110.9° (the header, 1728×660). The colour at a point is the transform's first row applied to it, so the parity engine derives the CSS angle and stop positions from this and the rendered box (`tools/parity`).

## [0.47.0] - 2026-09-25
### Fixed
- **Extended collections carry their values.** An extension shares its parent's variables under modes of its own, so reading `valuesByMode` by the extension's mode ids found nothing: Project A's `Brand B` (extending `05. Semantic - Brand`, 29 overrides) was stored with its two modes and no values. Values are now read with `valuesByModeForCollectionAsync`, and the entry records `extends` with the parent collection's name.

## [0.46.1] - 2026-09-23
### Fixed
- **The plugin loads again.** The headless branch ended in a top-level `return`, legal where the bridge evaluates the file as a function body and a SyntaxError where Figma evaluates it as a script: from 0.45.0 the UI plugin failed on launch with "Illegal return statement". The branch is now a function the file defines and the service appends the `return` for headless use; the repo checker parses every plugin main as a script.

## [0.46.0] - 2026-09-22
### Changed
- **Headless mode takes the project's page rule.** `const PAGES`, `const SECTION` and `const EXCLUDE` prepended by the caller — the project's `componentPages`, `sectionHeader` and `excludeSections` — select the component pages the way the audit scanners do, instead of this file's own "every page but Icons and Graphics". Measured on one library: the plugin's rule read 111 sets where the audit read 104, the seven in a section the project keeps out (toolkit-standard §D 7). `const FULL = true` returns the whole library payload, previews and icons included, for a caller that posts it to the router itself.

## [0.45.0] - 2026-09-22
### Added
- **Headless mode.** Run as a body through the Desktop Bridge — no UI, no `__html__` — the file walks every component set with the same `walk` that writes a snapshot and returns `{ components, fileKey, fileName, at }`, posting nothing and writing no relaunch data. The dashboard's validator stage reads the library this way, so the audit reads the LIVE file (toolkit-standard §D 5) in the very shape the store records, rather than a snapshot that can be hours old: a loose drop shadow removed from a dialog stayed in the Web build queue all afternoon because the stage read the morning's spec. `const SCOPE = [ids]` prepended limits the walk to those sets. The component loop is one function, `collectComponents`, for both callers; the moved block is unchanged apart from the scope filter.

## [0.44.0] - 2026-09-22
### Fixed
- **A failed restore no longer ships an anatomy whose image and markers describe different drawings.** When the overlap re-draw fails, the fallback puts everything back on and re-uses the all-on measurements. If the restore itself threw, that was swallowed and the measurements went back anyway — while the instance might still be drawn with the alternatives OFF. The exported PNG would then disagree with every marker on it, with `hidden` empty so nothing said so. The restore now has to succeed before the measurements follow it; if it cannot, the component ships no anatomy. A missing anatomy is recoverable and a wrong one is believed.

## [0.43.0] - 2026-09-22
### Fixed
- **The anatomy re-draw addressed a boolean by its label instead of its key, so it threw every time.** A component property is `Filter panel#123:4`, and a layer's `componentPropertyReferences.visible` carries the whole string — stripped to `Filter panel` for reading, because that is what a person calls it. Feeding the stripped name back to `setProperties` names a property the component does not have, so Figma rejected it and the re-draw failed on every component that needed it. The fallback added in 0.42.0 then restored the overlapping drawing, correctly and silently, which is precisely how a rule that fires nowhere came to look like a rule with nothing to do: `table-toolbar` carries three optional panels overlapping each other by 85%, 70% and 70%, and reported none hidden. Addressed by key now, and a label that resolves to no key fails the re-draw loudly rather than switching nothing off.

## [0.42.0] - 2026-09-22
### Fixed
- **0.37.0's anatomy re-draw took the anatomy down with it when it failed.** Rebasing the measurement origin used `Object.assign` on the object Figma returns from `absoluteRenderBounds` — the API's own, not ours to write. The assignment threw, the throw was swallowed by the catch that stops a failed anatomy sinking the whole preview, and the component shipped with a preview and **no anatomy at all**: `table-toolbar`, the very component the overlap rule was written for, came back from the next snapshot without one. Across that snapshot, 163 anatomies and not one recorded a hidden alternative, which is what gave it away — a rule that fires nowhere on a library that visibly needs it is a finding about the rule. The origin is a plain mutable copy now. And the re-draw is wrapped: switching alternatives off is an improvement to the picture, so an improvement that fails restores the picture it was improving rather than replacing it with nothing. Needs a re-snapshot.

## [0.41.0] - 2026-09-22
### Fixed
- **A slot's layer limits live inside `slotSettings`, and are now read from there.** Two guesses preceded this: `minimumLayers`/`maximumLayers` on the SLOT node (where they are mirrored, so it half-worked and looked right), then the same names on the property definition (where they do not exist, so nothing was recorded at all). What settled it was the `fields` list added in 0.40.0 — the keys the runtime actually exposes — read back from a real snapshot: `type`, `description`, `preferredValues`, `slotSettings`. Instrumenting the unknown beat naming it a third time. The settings object is now stored WHOLE, with the named fields lifted out of it where present, so the next snapshot reveals its shape without another round of guessing. Measured on the library that prompted this: 27 slot definitions, 13 carrying a settings object, 0 with preferred instances.

## [0.40.0] - 2026-09-22
### Changed
- **A slot's settings are read from the PROPERTY, where they live, not from the node.** 0.38.0 read them off the SLOT node and found only the two layer limits, because a slot is a component property of the set — `props` already records it as `"Items slot": "SLOT"` — and its description, preferred instances and limits are on that definition. So the check built on it could ask about the range and never about the contents, which was half the question the maintainer asked for. The definition is now stored as `slots` beside `props` on the spec: `description`, `minLayers`, `maxLayers`, `onlyPreferred`, `preferred`, `emptyByDefault`, `fillCounterAxis`, plus `fields`, the list of keys the runtime actually exposed, so a reader can tell a setting that is absent from one this plugin never asked for. Kept beside `props` rather than inside it, because `props[name]` is a type or a list of variant options to every reader there is. The node-level read is removed rather than left as a second source. Needs a re-snapshot: the 0.38.0 fields that did land are superseded by these.

## [0.39.0] - 2026-09-22
### Fixed
- **A node's AUTO line height is recorded as `auto` instead of being dropped.** The node serialiser skipped `lineHeight` entirely when its unit was AUTO, so the field was simply absent — indistinguishable from "not a text node" and from "a snapshot taken before the field existed". `component-validator`'s W9 and A4 test `lineHeight === 'auto'`, so neither could fire on stored input at all: the 15 W9 rows in the records all date from when the check ran live, none from any snapshot since, and the class reported as checked-and-clean while it was structurally unable to answer. Its own suite stayed green throughout, because the fixture supplies `'auto'` directly — a green test over a rule the real input could never trigger. A text STYLE's AUTO is measured to a ratio and says so in `lineHeightSource`; a node's has no such treatment, so the honest record is the word itself. Needs a re-snapshot to take effect.

## [0.38.0] - 2026-09-22
### Added
- **A slot's own settings, which are the file's answer to "how many of these may there be?"** A slot node was stored as a frame with children, so the only thing a reader could do with it was count the sample content a designer happened to draw — and `component-validator`'s W12 did exactly that, raising a row against every slot in the library asking what its range was. The range is not a guess: Figma gives a slot Minimum layers, Maximum layers, a description, "only allow preferred instances" with its list, and the two defaults, and none of it was recorded. Now `minLayers`, `maxLayers`, `slotDescription`, `onlyPreferred`, `preferred`, `emptyByDefault` and `fillCounterAxis` are. The limits are stored as `null` when the designer left them open and are ABSENT in a snapshot taken before this, so a reader can tell "left open" from "this snapshot cannot see it" — W12 now says nothing at all on the older shape rather than telling someone to fix what it cannot check. Every field is written only when the runtime has it, so a plugin API without one records nothing rather than a confident `false`. Needs a re-snapshot to take effect.

## [0.37.0] - 2026-09-22
### Fixed
- **An anatomy no longer draws two alternatives on top of each other.** The render was every boolean property on, always, which for a table toolbar means the Filter panel, the Sort panel and the Group panel at once: three popovers stacked, most of each hidden behind the next, and the markers for the covered parts pointing into a panel that is not theirs. "Every option on" is right for an ordinary optional part and wrong wherever two options are alternatives — and the file already says which those are, because alternatives overlap. Where two parts shown by DIFFERENT booleans cover each other by more than half, the first in reading order is kept and the rest are switched off before the export, so nothing has to know what a "panel" is. The booleans that came off are listed in `hidden`, and the docs site says so in the caption instead of still claiming every option is on. Needs a re-snapshot to take effect: the drawing is stored, not computed.

## [0.36.0] - 2026-09-22
### Added
- **`instanceOfKey` / `instanceOfId`, and `key` on a component spec: what an instance POINTS AT, not just what it is called.** `instanceOf` is a display string, and every reader that tried to turn it back into a component had to guess. Cut it at the first `" / "` and a component genuinely named `Table - Cell / Fill` loses half its name — 42 components across two projects are named that way, and one library lost 447 of its 4,873 edges to that cut. Match it by name instead and a project defining `Button`, `Avatar`, `State layer` and twelve more in BOTH its web and its mobile library cannot say which was placed. Neither question is answerable from a string, and neither has to be: the main component is in hand where the field is written. The set's published key where there is one, the node id as the within-file fallback for a local-only component, and the component's own `key` on its spec so the two ends meet. `tools/figma-snapshot-router/graph.cjs` reads them; a store taken before this keeps working on the name path and the run reports how many edges had to guess, because a resolver that silently degrades is one nobody notices has.

## [0.35.0] - 2026-09-20
### Added
- **`iconPage`: which page the icons came from.** An icon page's components are exported as SVGs and get no component spec, deliberately — a spec per glyph would swamp the store and give a docs site a page per icon — and their names are already stored. What was missing was the page, so nothing could place them: `figma-foundations-audit` reading the snapshot saw 40 of one library's 69 components, and could not name the 29 it lacked. A reader may not assume what an icon page is called (`toolkit-standard` §D 7), so the file says. One field; with it, that library's snapshot audit matches its live audit component for component.

## [0.34.0] - 2026-09-20
### Added
- **`figmaName`: what the file calls a component, where the page namespace changed it.** A component whose name does not start with its page's name is stored namespaced — `cursor` on the `❖ Graphic` page becomes `Graphic/cursor` — which is right for a display name and wrong for any check that reads names. The two cases collapse into one string: a component the plugin prefixed and one genuinely named `Graphic/cursor` in Figma arrive identical. `figma-foundations-audit`'s new snapshot path reported six "grouped name uses a bare /" findings against a library with none, and a live run of the same file returned zero — the first diff of the two paths, which is exactly what that diff was for. Sent only where it differs, so nothing changes for a component whose name is its own.

## [0.33.0] - 2026-09-20
### Added
- **The five things a component's reader saw live and the snapshot did not.** `component-validator` shipped its own live reader partly because the stored tree could not answer these: an image fill's **scale mode** (`IMAGE:CROP` rather than a bare `IMAGE` — Crop and Tile have no `object-fit` answer and Fill and Fit do), **corner smoothing**, whether a layer is a **mask**, whether a text box **grows with its content** (`textAutoResize`), and **what the effects are** behind a style name (`effects: ["BACKGROUND_BLUR_PROGRESSIVE", "INNER_SHADOW:spread"]`, beside the existing `effect`). Four validator classes were silent on every snapshot run and fired only when someone pasted the script by hand. Reading Figma live for data the snapshot carries is a second reader of one fact (`toolkit-standard` §D 5); extending the plugin is the fix. Both paths now report the same component — `component-validator` 2.7.0 makes `--snapshot` its documented input and keeps the live reader for a file with no project.
- `fontSize` is deliberately NOT added: no rule in any target keys on it, and a field nothing reads is weight in every payload. Add it with the rule that needs it.

## [0.32.0] - 2026-09-20
### Removed
- **Five collection names and four mode names are gone from the payload.** `global`, `semantic`, `layout`, `breakpoints` and `type` were convenience lookups built by matching `/Primitives - Global/i`, `/Semantic/i`, `/Layout/i`, `/Responsive type/i` and `/Breakpoints/i`, then reading the modes `Light`, `Dark`, `Desktop` and `Mobile` by exact name. They existed for two repo receivers that snapshot-standard 2.0.0 deleted; the store has never written them to disk, and a grep over the toolkit and both project repos finds no reader. They were also the one place this plugin assumed what a project calls its collections (toolkit-standard §D 7), which mattered more than the keys did. `_meta.counts` goes with them — it counted exactly those collections — and so does `_meta.collections`, which the store recomputes from the merged store because a two-file project's collection list is not one file's.
### Fixed
- **An alias resolves in the target collection's matching mode without case.** Following an alias, the plugin looked for a mode whose name equalled the source mode's exactly, and fell through to the target's *first* mode when it did not — so a `Semantic:Dark` value aliasing a collection that spells the mode `dark` was written into the Dark map with the Light value, well-formed and undetectable downstream. The store's own reader (`tokens.cjs`) has matched without case since it was written; this side had not. No project in the repo currently spells a mode in two cases, so this is a latent bug fixed, not an observed one.
- **A library snapshot carries `unrecorded`.** The walk collected the layer facts no payload key can hold, the screens route sent them, and the library route dropped them on the floor — so every stored library recorded `unrecorded: null` and the spec-key gate that reads it (the evidence a file is holding something back) had nothing to read. Filled after the component walk, not inside `collectTokens`, which runs before it.
### Changed
- The version stamp names `skill-standard §B`, the standard that governs plugins since the four standards merged. Every plugin's stamp still points at the retired `plugin-standard` numbering.

## [0.31.2] - 2026-09-20
### Fixed
- **A dark render now switches every collection a value depends on, not only the one the layer binds.** A semantic colour usually aliases a primitive, and the primitive's collection carries its own Light and Dark: switching Semantic alone left the alias resolving in the primitive's default mode, so an icon bound to `Colour/Icon/Neutral/primary` stayed light-mode dark on a dark button while the button's own background — resolved inside Semantic — changed correctly. 0.31.0 fixed the half of this that was about nested instances; this is the half that was about aliases. Read off the live file: Semantic:Dark → `Palette/Grey/Alphas/11` → `Primitive - Colour:Dark` = rgb(252,252,252), which is what the render should have shown.

## [0.31.1] - 2026-09-20
### Fixed
- **The temporary page no longer appears in the file's page list.** 0.30.0 moved a run's renders onto a page of their own; the page list is read while that page exists, so `Snapshot (temporary)` reached the snapshot's `_meta.pages` and, from there, a docs site's category list.

## [0.31.0] - 2026-09-19
### Fixed
- **A dark preview switches every collection the component binds, nested instances included.** The dark modes were chosen from the variables the walk had met, and the walk stops at an instance, so an icon whose colour is bound inside the icon kept its light value: a dark icon on Project B's dark icon button, an interactive icon near invisible. The render now registers every binding in the instance's full subtree first. Verified in Figma that the subtree walk reaches a binding inside a nested instance.

## [0.30.0] - 2026-09-19
### Fixed
- **Temporary renders no longer appear on the page the designer is viewing.** The dark previews, anatomy renders, boolean-variant measurements and text-style probes were built on the current page, at its origin, and showed over its content while a run lasted. They are now built on a page of their own, `Snapshot (temporary)`, removed when collection ends; one left by a crashed run is reused and removed by the next. Verified in Figma: render bounds and PNG export work on a page that is not the current one.

## [0.29.0] - 2026-09-19
### Added
- **An anatomy text part carries its alignment** (`align: center | right | justified`, absent for left), so the docs point a marker at the words rather than at the start of a box that spans the component with its text centred (an empty state's title).

## [0.28.0] - 2026-09-19
### Added
- **A component's anatomy**, on each preview as `anatomy: { w, h, png, parts }`: the default variant rendered with every boolean property on, so optional parts (icons, helper text) are in the picture, and each part measured on that same render (x, y, w, h from the image's edge), with the boolean that shows it (`optional`), the component a nested instance comes from, and a count for repeated siblings. The docs number these parts on the render, as published design systems draw anatomy.

## [0.27.0] - 2026-09-19
### Added
- **Text and effect styles carry their library `key`, and a text style its `authored` line height and letter spacing** (Figma's own `{ unit, value }`, `AUTO` included). The documentation generator applies each style to its sample text by key and shows the units the file was written in, so it read the file live for both; with these it reads the snapshot like every other output.
- **Blur layers travel with their effect style**, as `{ type, blur }`. The snapshot sent shadow layers only, so a style with a background blur was documented short a layer; a token build still skips it, since DTCG's shadow type cannot carry it.
### Fixed
- **A text-style binding shipped as a one-element array was missed.** Figma returns a bound key as an alias object or an array of one, and 0.24.0 read only the object. No project snapshotted so far used the array form.

## [0.26.0] - 2026-09-19
### Added
- **Which variables are hidden from publishing**, per collection as `hidden: [names]`, present only when any are. The live token export marked a hidden tier and the snapshot did not, so Project B's brand primitives, deliberately hidden, came out of a snapshot-built export as public.

## [0.25.0] - 2026-09-19
### Added
- **A shadow layer's variable bindings travel with it**, as `bound: { color, x, y, blur, spread }` on each layer, the same `{ collection, name }` as a text style's. The live token export kept a shadow's references and the snapshot sent only resolved values, so a shadow built from the snapshot lost its tier: Project B's eleven effect styles, every field bound, came out as literals.

## [0.24.0] - 2026-09-19
### Added
- **A text style's variable bindings travel with it**, as `bound: { fontFamily, fontSize, fontWeight, lineHeight, letterSpacing }`, each `{ collection, name }` and present only where bound (a weight bound through `fontStyle` counts). The token export and the docs guessed bindings from a naming convention, `<style>/size`, because the snapshot never said; a binding that broke the convention silently became a literal. Snapshots taken before this still read by the convention until retaken.

## [0.23.0] - 2026-09-19
### Changed
- **The router says whether a file is a library or a screens file; the plugin only guesses for a file no project claims.** The guess read the file's contents, and since 0.20.2 a file with component sets and no frame marked Ready for dev counted as a library, which also caught a screens file with local components before its first frame was marked: it was then refused as an unknown library file where it used to report "0 ready of N". The plugin now asks `GET /?file=<id>` and takes the kind the project's routing block records.

## [0.22.3] - 2026-09-19
### Fixed
- **A text style's letter spacing in pixels was sent as if it were em.** Percent went out as a fraction of the font size and pixels went out raw, in the same field, and every reader (the docs, the token export) takes that field as em, so -0.5px would have read as -0.5em. Pixels are now divided by the style's font size, as line height already is. No project uses pixel letter spacing today.

## [0.22.2] - 2026-09-19
### Fixed
- **A components file with its colours in another library got no dark previews.** The dark mode was looked for among this file's local collections only, and a components file that reads a separate foundations library has none: Project B's 175 components shipped 0 dark renders although its foundations have a Dark mode. The collections are now those of the variables the snapshot has read, this file's tokens and every variable a component walk met, remote ones included.

## [0.22.1] - 2026-09-19
### Fixed
- **Dark previews were cut off at 100px.** The instance was rendered inside a new frame, which Figma creates 100 by 100 with clipping on, so every dark render lost whatever lay past 100px and its shadow at the top and left: Option select came through 100 wide instead of 192, Button 4px short on two sides. The frame no longer clips.

## [0.22.0] - 2026-09-19
### Added
- **Component previews in dark mode too.** A library with a dark mode (a collection's non-default mode named Dark, the test the docs already use for a mode's ground) sends each preview a second time as `dark`, rendered from an instance inside a frame set to that mode, so the component itself is never edited. The docs showed the light render on a dark page, captioned "light mode" by assumption, with no way to follow the reader's theme. A dark export that fails still sends the light one.

## [0.21.0] - 2026-09-19
### Added
- **The file's page list travels with a library snapshot**, as `_meta.pages` in the file's order, category headers and dividers included. Components were documented grouped by their status because the snapshot carried each component's page name but not the order or the `🔷 CATEGORY` headers that group them (figma-standard rule 11), so no reader could show the library the way the file organises it.

## [0.20.2] - 2026-09-19
### Fixed
- **A components-only file was snapshotted as a screens file.** The plugin called any file without variable collections a screens file, so a design system that keeps its variables in one file and its components in another sent its whole component library down the screens route, where the router refused it as an unknown screens file. A file with component sets and no frame marked Ready for dev is now a library, and a library with no collections is no longer refused: its tokens are empty, and the store merges it beside the file that holds the variables.

## [0.20.1] - 2026-09-19
### Fixed
- **The closing line said "Written to the repo … Run bin/check" for a project with no repo.** A design-only project is written by the toolkit's store, which has neither, so a successful Foundations snapshot read as nothing having happened. The line now shows the router's own answer (`project-b: written`) with the counts, which names who wrote it in every case.

## [0.20.0] - 2026-09-18
### Added
- **Component descriptions travel with the snapshot.** Each component carries `description` (Figma's `descriptionMarkdown`, falling back to the plain text), always sent, empty included, so a description deleted in Figma is a change the repo sees. Every consumer that wanted the designer's guidance (a docs site's usage and don't, the guidelines panel, the descriptions check) had to read the file live, because the snapshot left it behind: zero `description` keys across every component spec in the repos that take this payload.
- **Variable descriptions**, per collection under `descriptions` (name to text, non-empty only). The doc generator reads OKLCH sources from them and walked the file live to get them.
- **A preview image of each component's default variant**, in a top-level `previews` array (`{ name, w, h, png }`, 2x) beside `graphics`, exported under the same switch, now labelled "Export images". Before any code exists a design image is the only preview documentation can show, and nothing produced one. Beside the components rather than inside them because both repo receivers copy a component's keys into its committed spec, where a base64 image would be a megabyte of diff per snapshot; a receiver that does not know the key ignores it.

## [0.19.1] - 2026-09-16
### Fixed
- **Secondary buttons turned brand-blue under the pointer.** ui-base's `button:hover` (0-1-1) beat `.btn-secondary` (0-1-0), so Copy and Check again took the primary hover. Fixed in the canonical `plugins/_shared/ui-base.css` and re-inlined (the block is **ui-base v2**), so every plugin is fixed at once rather than this one being patched.
- **`package.json` was empty**, so the plugin had no version source of truth — §2 requires one — and `node --check` in this directory failed on the invalid package config rather than on any code.

## [0.19.0] - 2026-09-16
### Added
- **The button is dead until something is listening, and the panel says what to run.** Collecting a library is half a minute of reading the designer's file, and the only way to learn nothing was listening was to spend it and be told at the end — over a red line that still named `bin/figma-snapshot`, which no longer listens at all. The plugin now asks the router on open (a plain GET, which it answers with the projects it serves), greys the button out if nothing answers, and shows the one command to start it in a box you can select, with Copy and Check again beside it. A post that fails mid-session shows the same notice rather than another log line.

## [0.18.0] - 2026-09-16
### Fixed
- **A refused or failed write reported itself as "done".** The receiver answered the moment the payload landed, so the plugin — which only reads the status — told the person in Figma the snapshot had worked, whatever happened next. The one place the truth appeared was a terminal they were not looking at, which is the shape of every defect this chain has had. The router now replies when the receiver has finished, with 200 written, 409 refused and 500 failed, and this shows the body rather than the number: "Project D: refused the payload" instead of "server answered 409". The unreachable-server message names the router, which is the thing to start.

## [0.17.0] - 2026-09-16
### Added
- **A file now says which file it is.** `figma.fileKey` is `undefined` for a plugin run from **Development**, which is how this one is always run — so every payload has always arrived anonymous, and a receiver had nothing to check. That was harmless while one project existed and dangerous the moment a second did: the plugin posts to a FIXED port, so whichever repo happened to be listening wrote whatever was snapshotted, and two projects whose libraries are both named "UI library" gave nobody a clue. Both payloads now carry `_meta.fileId`, generated once and stored on the document root (`snapshotFileId`), so it is unique because we make it and stable because it lives in the file — through renames, and through duplicating a page. `fileKey` is still sent where Figma supplies it and a receiver may use either. Written only when missing, for the same reason the relaunch data is: the write is an edit, and a file that gains one on every snapshot reads as unreleased work. A view-only file cannot be stamped and sends nothing rather than a fresh id per run, which would look like a new file each time.

## [0.15.0] - 2026-09-08
### Fixed
- **A gradient painted directly on a node came through as the word `GRADIENT_LINEAR`.** The reader that turns a linear gradient into an angle and stops lived inside the paint-style loop, so only gradients *published as styles* survived the export; a node's own fill lost everything but its type. An Empty state's halo was that word, and nothing downstream could render it or compare it. The reader is now a function both paths use.

## [0.14.0] - 2026-09-08
### Added
- **`strokesInLayout` on any stroked node.** Figma's `strokesIncludedInLayout` decides whether an INSIDE stroke shrinks the box or is drawn over its contents, and two nodes in one library disagreed: a text field's stroke took its pixel from the inner frame (294 → 292 when it grew to 2), a selection list's did not (five 48-high rows, box 240 not 242). A parity check has to map an inside stroke to a CSS border, which always takes its room, so without the flag it is two pixels wrong on one of the two and cannot tell which. Found by building the library's Selection group; the consuming repo carried three waivers for the difference until this landed.

## [0.13.1] - 2026-09-08
### Fixed
- **A stray space in a component's name produced a doubled component.** `componentName` prefixes the page name unless the component's name already starts with it, and it compared untrimmed — so a set called `" List item - Selection"` on the page `❖ List item - Selection` came out as `List item - Selection/ List item - Selection`, which reached the consuming repo as a folder of that name and 60 variants nobody could account for. A leading space is invisible in the layers panel, which is why it survived. Both sides are trimmed before the comparison and the name is sent trimmed: a repo should not carry a typo it cannot see.

## [0.13.0] - 2026-09-08
### Changed
- **A library is no longer required to name its collections after the first project's.** The payload gains `collections` — every variable collection under its own Figma name, with every one of its modes, values and aliases — and that is the shape a new repo reads. `Primitives - Global`, `Semantic`, `Layout` and `Responsive type` are now a *convenience lookup* over that map rather than a precondition: the plugin no longer throws when one is missing, and only refuses a file with no variable collections at all. The four legacy keys (`global`, `semantic`, `layout`, `type`) still ship, empty rather than absent when their collection is not in the file, so the first project's receiver goes on working unchanged.
- `_meta.collectionCounts` reports variable counts per collection name, beside the existing `_meta.counts`.

### Fixed
- **A collection matching none of the five named lookups was carried only as far as an alias reached it.** The colour primitives arrived as the *first hop* recorded in `semantic.alias` and never as a tier of their own. For the first project that matches its own rule — its colour primitives are `hiddenFromPublishing` and consumption is semantic-only — so nothing was lost there. It is a real limit for a library that publishes its primitives deliberately: Project D's `Primitives - Colour` holds 163 variables, its largest collection, and a two-tier token file cannot be generated from aliases alone. Every collection is now carried in full, whatever a project's tier rule.

## [0.12.0] - 2026-09-06
### Added
- Text styles carry `paragraphSpacing` and `listSpacing`, always, 0 included; text nodes carry `listSpacing` when set, and it joins the renderable list. A designer changed both spacings on every Text style and the snapshot reported no change, because the export stopped at line height and letter spacing — the loop's promise is that the designer never has to say what changed, and this was a property it could not see.

## [0.11.0] - 2026-08-25
### Added
- `_meta.unrecorded` names any renderable property a node carries that the walk does not send. The consuming repo could prove every recorded property was compared and nothing could prove Figma was not holding something back — four defects in one day were exactly that, each found only after someone saw the page was wrong.
- Every frame marked ready for dev exports as a PNG beside its tree, scaled so the longest side is 1200. Numbers cannot see a composition: an upside-down image, a border drawn twice and a title that wraps each measured identical to the design and each shipped. The frame travels with the snapshot so the check can compare the result, not only the parts.

## [0.10.0] - 2026-08-25
### Added
- An image fill's own rotation, as `fillRotation`. A layer rotated 180 whose fill is rotated 180 shows its asset upright, and only the layer's rotation was recorded — so a hero shipped upside down while every property the loop compares (box, fills, effects) measured identical. A rotation is invisible to all of them.

## [0.9.1] - 2026-08-25
### Added
- A text layer records `truncate` and `maxLines`. A title clipped to one line with an ellipsis measures exactly like a title whose sample text happens to fit, so a card wrapping to two lines was waived as "the sample is longer" — the intent was in the design and in no property anyone had recorded.

## [0.9.0] - 2026-08-25
### Added
- A text layer records `textCase`, `textDecoration`, `textAlignVertical`, and a `letterSpacing` or `lineHeight` typed onto the layer over its style's. Any node records `blendMode` and a dashed stroke's `dashed` pattern. All of them render and none was recorded, so no check could have caught one.
- A rotated layer carries `visual`, the box the eye sees (`absoluteBoundingBox` in its parent's coordinates), beside the `x`/`y` of its own transform. `rotation` was recorded and every consumer had to derive the visible box from it — two derived it differently, both defensibly, and a hero shipped with its art off-screen. The snapshot answers it now instead of asking.

## [0.8.1] - 2026-08-25
### Added
- A text layer records `align` (`textAlignHorizontal`). A heading that fills its box measures identically whether its words sit left or centred, so alignment was the one visual property of a text layer nothing in the loop could see.

## [0.8.0] - 2026-08-25
### Changed
- **The receiver's port is 9317** (was 9227), and the consuming repo's receiver must move with it. `figma-console-mcp` listens on `[::1]:9227`; macOS resolves `localhost` to `::1` first, so every snapshot reached that server instead and came back `server answered 404` while the receiver held the IPv4 half and logged nothing. Posting to `127.0.0.1` looked like the fix and is not one: `devAllowedDomains` takes hostnames, and an IP literal is rejected as a manifest error (0.7.4 and 0.7.5, both wrong).
### Fixed
- A failure reports its message again. `e instanceof Error` is false for a rejection crossing the plugin sandbox's realm, so the text had collapsed to `[object Object]`.

## [0.7.3] - 2026-08-25
### Fixed
- `checkJs` reports nothing left to fix (was 15 errors, two of them from the config itself): `lib` drops `lib.dom`, which redeclared the `console` and `fetch` that plugin-typings declares, and the flag hung on `walk` became a module-level `walkWhole` a checker can see. The pragma had been decorative for as long as the errors outnumbered anything a real mistake would add.

## [0.7.2] - 2026-08-25
### Added
- A screens file sends only the top-level frames marked **Ready for dev** or **Completed** in Figma; an unmarked frame travels as name and id alone, so the receiver can say what it passed over without carrying a draft's tree. Figma allows the status only on a node directly under a page or section, which is the set this collector already walked.
### Fixed
- The `code.js` version header said v0.3.0 while `package.json` was four minors ahead (skill-standard §B 8: package.json is the source of truth, mirrored in the header).

## [0.7.1] - 2026-08-22
### Added
- A `Breakpoints` collection, when the library has one, is read into `breakpoints`; the Layout collection is the designers' own.

## [0.7.0] - 2026-08-22
### Added
- Every layer below a root carries `x` and `y` inside its parent, so alignment within a box can be compared, not only size.
- Text is recorded up to 400 characters (was 60), so copy the design decides can be compared with what renders.

## [0.6.3] - 2026-08-22
### Fixed
- Screens walk their instances whole. A screen built as an instance of a screen component with no overrides recorded no layers at all, so nothing on that page could be measured.

## [0.6.2] - 2026-08-22
### Fixed
- A boolean-expanded tree is sized to its variant before walking; a fill-width variant's instance had taken the page's width (1440 for a 1432 bar).

## [0.6.1] - 2026-08-21
### Fixed
- An instance's `instanceOf` carries the page namespace the component list uses (`Graphic/Switch`), so the parity children check no longer reads the Graphic page's Switch as the Switch control.

## [0.6.0] - 2026-08-21
### Added
- Boolean component properties are expanded: each is flipped from its default on every variant, one at a time, and walked as a tree named `<variant>, <Prop>=<value>`. Before this a boolean lived in `props` only, so a layer it shows (an Expired label, a Count badge) was drawn in the library and measured by nothing.

## [0.5.0] - 2026-08-21
### Added
- Every node carries `bindings`: the variable name behind each bound number — padding, gap, radius, stroke weight, opacity, min/max and fixed sizes. A padding of 16 and `Spacing/16` measure the same; only the binding says whether the design decided it or someone typed it.

## [0.4.1] - 2026-08-21
### Changed
- An instance-swap property carries the swapped component's name (its set's name for a variant) instead of a node id.

## [0.4.0] - 2026-08-21
### Added
- Colour styles are collected (`paintStyles`): solids and linear gradients, stops named by their bound variable, angle from the gradient handles. A node filled with a colour style carries `fillStyle`.

## [0.3.1] - 2026-08-21
### Fixed
- The manifest carries a stable `id`. Without one a development plugin gets a fresh id on every import, and the Tools entry written by an earlier run points at a plugin that no longer exists.

## [0.3.0] - 2026-08-21
### Added
- An instance with overrides (beyond its properties, name or visibility) is walked, so an override inside a nested component shows in the snapshot instead of hiding behind the instance's name.

## [0.2.2] - 2026-08-21
### Changed
- Relaunch data is written only when missing: the write is a file edit, and a receiver that compares edits with releases saw every run as unreleased work.

## [0.2.1] - 2026-08-21
### Changed
- Relaunch data is set on every open, as the house plugins do, rather than behind an idempotency read.

## [0.2.0] - 2026-08-21
### Added
- A **Take design snapshot** button in the file's Tools section after the first run (relaunch data on the document root).
### Changed
- "Export icons" is a switch; the window is sized to its content.

## [0.1.0] - 2026-08-21
### Added
- Initial release: the design-to-code collector as a plugin — library tokens, components and icons, or a screens file's frames, posted to a local receiver in one click. Lifted from a consuming project's bridge-served script after two days of 30-second call limits and wedged icon exports.
