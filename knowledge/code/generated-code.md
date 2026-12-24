# Generated code beside hand-written code

How a repository holds files a generator writes next to files people write, so that each reader knows which is which and a generated file never drifts from its source: the mark in the file, regeneration that gives the same bytes and is checked in CI, taking a file out of generation, deprecation and versioning of what a generator ships, and the types and docs it emits with the code. It is how to apply code-standard rule 23 (generated files are regenerated, never edited, and the check proves it), code-standard rule 58 (a write replaces only what it wrote), code-standard rule 51 (the token build), code-standard rule 69 (components generated from Figma) and code-standard rule 36 (one source) to the files themselves, and [tokens: generated, never hand-written](tokens.md#generated-never-hand-written) is the token case; the principle is toolkit-standard §D 23. Where generated token files sit in a stylesheet is [css-architecture: organising files](css-architecture.md#organising-files); the Custom Elements Manifest is [web-components: typings](web-components.md#typings-and-the-custom-elements-manifest); prop documentation in React is [react: TypeScript strictness](react.md#typescript-strictness-and-prop-documentation); what a check can and cannot measure is [code-quality.md](code-quality.md).

**Implements:** no ui pattern; it is how the files every component ships are kept.

## The mark in the file, and in the repository

**What good looks like**
- [strong] Every generated file says so in its first lines, in a form a tool can match, and names what to change instead.
- [moderate] The repository also lists generated paths in `.gitattributes`, so review tools hide their diffs.

**How**
- [strong] **A line a regular expression can find.** Go's convention: "generated source should have a line that matches the following regular expression", `^// Code generated .* DO NOT EDIT\.$`, and "This line must appear before the first non-comment, non-blank text in the file" ([Go `generate`](https://github.com/golang/go/blob/master/src/cmd/go/internal/generate/generate.go)). Style Dictionary's default header says "Do not edit directly, this file was auto-generated." ([Style Dictionary `fileHeader.js`](https://github.com/style-dictionary/style-dictionary/blob/main/lib/common/formatHelpers/fileHeader.js)); GitHub Linguist recognises a list of such headers, Go's among them, each by a regular expression ([Linguist `generated.rb`](https://github.com/github-linguist/linguist/blob/main/lib/linguist/generated.rb)). Write one fixed sentence per generator, and a pointer to the source and the command that rebuilds it.
- [moderate] **`linguist-generated` for everything else.** Linguist detects only the headers it knows; any other path is marked in `.gitattributes`, and a path so marked is "Excluded from stats, hidden in diffs" ([Linguist overrides](https://github.com/github-linguist/linguist/blob/main/docs/overrides.md)). The diff is collapsed, not removed, so a reviewer can still open it.
- [moderate] **The mark, the generator's output list and the `.gitattributes` globs name the same files.** A generator that removes only what it wrote needs to know what that is (beyond code-standard rule 58); the header is how a file says it belongs to it.

**Cases**
- A generated stylesheet opens with a prose comment and no fixed sentence → no tool can tell it from a hand-written one; give it the generator's fixed header.
- A pull request regenerates two hundred token files and the review shows every line → mark the folder `linguist-generated` in `.gitattributes`.
- A file carries the mark and someone has edited it by hand → the next regeneration erases the edit silently; the freshness check below fails first.

**Accessibility**
- [weak] No criterion bears directly.

**Check**
- *Script:* every file the generator writes starts with its header and every file with the header is in its output list; the `.gitattributes` globs match the same set.
- *Judgement:* Does the header tell a reader where the source is and what command rebuilds the file?

**Sources:** Go, Style Dictionary and GitHub Linguist as linked; they agree that the mark is a fixed line a tool can match.

## Regeneration that gives the same bytes, checked in CI

Regenerate beside the committed copy and diff, never over it: code-standard rule 23.

**What good looks like**
- [moderate] The same source and generator give byte-identical output on any machine, so a diff is always a real change.
- [required] The diff covers every file the generator writes, the types, the manifest and the docs as well as the code, so a source change merged without regeneration fails on whichever output it moved (toolkit-standard §D 23: what the source determines is generated; code-standard rule 23 applies it to token files and compiled stylesheets).

**How**
- [moderate] **No timestamp, no machine in the output.** Style Dictionary dropped the timestamp from its default header in version 4 because, run in CI on a pull request, "output files always show a diff in git due to the timestamp changing" ([Style Dictionary v4 migration](https://github.com/style-dictionary/style-dictionary/blob/main/docs/src/content/docs/versions/v4/migration.md)); it is now opt-in (`fileHeaderTimestamp: false` in [Style Dictionary `fileHeader.js`](https://github.com/style-dictionary/style-dictionary/blob/main/lib/common/formatHelpers/fileHeader.js)). The same holds for absolute paths, the user name and map ordering that depends on the runtime: sort what the source does not order.
- [moderate] **Generation is a step someone runs; the check is what makes it happen.** "Go generate is never run automatically by go build, go test, and so on. It must be run explicitly" ([Go `generate`](https://github.com/golang/go/blob/master/src/cmd/go/internal/generate/generate.go)). Without a CI step that regenerates and diffs, a source change merged without regeneration ships stale output.
- [required] **The check fails on a missing input.** A regeneration that finds no source writes nothing, and against an output folder emptied in the same change it diffs clean; the freshness check counts the source files it read and the files it wrote, and fails at zero before it diffs (code-standard rule 30).

**Cases**
- Every pull request touches all token files though no token changed → the header carries a date; drop it.
- A token is renamed in the source and the committed stylesheet keeps the old name → nobody ran the generator; the CI step regenerates, diffs and fails.
- The generator's output order follows object insertion and differs on another machine → sort the keys before writing.

**Accessibility**
- [weak] No criterion bears directly.

**Check**
- *Script:* regenerate into a temporary folder and diff against the committed files, exit non-zero on any difference; run it twice and assert the two runs are identical.
- *Judgement:* Is there any input to the generator (a clock, an environment variable, a network fetch) that the source does not pin?

**Sources:** Style Dictionary and Go as linked; they agree.

## Taking a file out of generation

What a generator owns is code-standard rule 58's; where Figma is the source, code-standard rule 69 forbids editing its components by hand at all.

**What good looks like**
- [required] A file is either wholly generated or wholly hand-written; a hand edit inside a generated file is lost at the next run (code-standard rule 23).

**How**
- [moderate] **Leave generation whole, in one change.** Remove the file from the generator's output list, remove its header and its `.gitattributes` line, and commit it as hand-written; from then on the freshness check no longer covers it (beyond code-standard rules 23 and 58).
- [required] **Where the generator cannot yet produce what is needed, the generator is fixed, not the output.** Under code-standard rule 69 a component generated from Figma is never ejected; the gap is reported against the generator (toolkit-standard §D 8).
- [moderate] **Copy-in: the generator hands the file over once, and the project owns it from then on.** shadcn/ui: "shadcn/ui hands you the actual component code. You have full control to customize and extend the components to your needs"; "This is not a component library. It is how you build your component library" ([shadcn/ui docs](https://ui.shadcn.com/docs)). Create React App's `eject` asks "Are you sure you want to eject? This action is permanent.", copies the configuration in, removes the `react-scripts` dependency and deletes its own `eject` script ([CRA `eject.js`](https://github.com/facebook/create-react-app/blob/main/packages/react-scripts/scripts/eject.js)). Both are one-way: nothing regenerates the copy, so its updates are the project's to merge by hand.
- [strong] **A generator never overwrites an existing file unless asked, per run.** Plop's own example of a safety check is "not allowing an add action to overwrite a file that already exists", with `skipIfExists` and `force` ("overwrites files if they exist") as opt-ins ([Plop documentation](https://plopjs.com/documentation/)); in Yeoman "every write happening on a pre-existing file will go through a conflict resolution process" ([Yeoman: file system](https://yeoman.io/authoring/file-system.html)); shadcn/ui's `add` takes "-o, --overwrite overwrite existing files. (default: false)" ([shadcn/ui CLI](https://ui.shadcn.com/docs/cli)). This is for scaffolding, a file written once; a generator that owns its output (code-standard rule 23) overwrites it every run, and taking one of its files out is the next item.
- [weak] **A per-file ignore list, read by the generator** (OpenAPI Generator). "The ignore file allows for better control over overwriting existing files than the --skip-overwrite flag", and "The .openapi-generator-ignore file must exist in the root of the output directory" ([OpenAPI Generator: customization](https://openapi-generator.tech/docs/customization/)). buf has a per-path opt-out of another kind: "managed.disable keeps managed mode from modifying particular inputs", and "When a file matches both disable and override for the same option, disable wins" ([buf: managed mode](https://buf.build/docs/generate/managed-mode/)); it exempts input files from option rewriting, not output files from regeneration. Where the generator reads such a list, the taken-out file is named in it, in the same change.

**Cases**
- A generated component needs a behaviour the generator lacks and someone patches the output → the next regeneration reverts it; under code-standard rule 69 report the gap, otherwise take the file out of generation as above.
- A file was ejected but keeps its header → tools and reviewers still treat it as generated; remove the header in the same change.
- `plop component Button` is run again over a Button someone has since edited and it silently replaces the file → keep Plop's default refusal and reach for `force` only when the edits are meant to go.
- An OpenAPI client's `ApiClient.ts` is hand-tuned and the next generation reverts it → list it in `.openapi-generator-ignore` in the same commit as the edit.

**Accessibility**
- [weak] No criterion bears directly.

**Check**
- *Script:* no file carries the generator's header unless the generator writes it.
- *Judgement:* Is this edit something the generator should learn instead?

**Sources:** code-standard rules 23, 58 and 69, and shadcn/ui, Create React App, Plop, Yeoman, OpenAPI Generator and buf as linked (read 2026-12-24). Removing the header when a file is taken out rests on code-standard rule 69 alone: no outside source was found for it. Angular schematics, Nx, Hygen, Style Dictionary, Go's `Code generated … DO NOT EDIT.` marker and GitHub's `linguist-generated` say how a file is marked or refused, not how it leaves generation.

## Deprecation and semver of generated output

**What good looks like**
- [moderate] What a generator ships is versioned like hand-written API: a change to it is a patch, minor or major by what a caller sees.
- [moderate] A removal is announced first: deprecated in a minor release, removed in a major one, with a migration note.

**How**
- [weak] **Generated artifacts count.** Primer: "Version changes apply to the output shipped by public packages, including generated artifacts" ([Primer versioning](https://github.com/primer/react/blob/main/contributor-docs/versioning.md)). Its table makes a prop added or deprecated `minor`, a prop removed or its type narrowed `major`, and a change in the element props are spread onto or in a component's use of a CSS custom property "potentially `major`" (Primer versioning, as linked). A part or custom property renamed in a web component is the same kind of change ([web-components: the published styling API](web-components.md#styling-from-inside-a-shadow-root-host-state-and-the-published-styling-api)).
- [moderate] **Deprecate in a minor, remove in a major.** Primer issues "`@deprecated` notice in a minor/patch release": the annotation in source, `"status": "deprecated"` in the docs metadata, a deprecation section naming the replacement; a replacement is built in a drafts bundle and the old one moves to a deprecated bundle in a major release ([Primer deprecating components](https://github.com/primer/react/blob/main/contributor-docs/deprecating-components.md)). Carbon also warns at run time, once per prop, through a wrapper around the prop's validator ([Carbon `deprecate.ts`](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/prop-types/deprecate.ts)). A generator emits the `@deprecated` tag from the source's own deprecation, so the type, the docs and the warning say the same.
- [weak] **A changeset says what, why and how.** Changesets asks for "WHAT the change is", "WHY the change was made" and "HOW a consumer should update their code, if they have to", and for a major change "it is highly recommended to include a description of how users should migrate their code" ([Changesets, writing changesets](https://github.com/changesets/changesets/blob/main/docs/guide/writing-changesets.md)).

**Cases**
- A property is removed from the design source and the regenerated component drops the prop in a patch release → callers break on update; deprecate it first, remove it in a major.
- A generator change moves which element receives the spread props → Primer counts it as potentially major; diff the emitted types and say so in the changeset.

**Accessibility**
- [weak] No criterion bears directly.

**Check**
- *Script:* diff the emitted `.d.ts` files and the manifest between releases and flag a removed export, a removed prop or a narrowed union as major; every `@deprecated` export has a changeset and a docs status.
- *Judgement:* Does the migration note tell a caller exactly what to change?

**Sources:** Primer, Carbon and Changesets as linked. Primer's table is one system's policy; Carbon adds a run-time warning Primer leaves out.

## Types and docs emitted with the code

**What good looks like**
- [moderate] The generator writes the types, the manifest and the prop docs from the same source as the code, in the same run, so none of them can disagree.

**How**
- [moderate] **One source, several outputs.** Primer's package "exports generated component metadata that includes documentation and story source" ([Primer versioning](https://github.com/primer/react/blob/main/contributor-docs/versioning.md)); Shoelace builds its Custom Elements Manifest in its build and points `package.json` `customElements` at it ([Shoelace `package.json`](https://github.com/shoelace-style/shoelace/blob/next/package.json)). For a generated library the contract already holds every prop and event, so the generator writes the docs from it rather than analysing its own output (code-standard rule 36).
- [moderate] **Doc comments the editor reads.** TSDoc's standard tags include `@deprecated`, followed by a sentence on the replacement ([TSDoc standard tags](https://github.com/microsoft/tsdoc/blob/main/tsdoc/src/details/StandardTags.ts)); Fluent puts `@default` on each prop ([Fluent Button types](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-button/library/src/components/Button/Button.types.ts)). A generator emits both from the source's description, default and status.
- [moderate] **Declarations ship with JavaScript.** TypeScript's `declaration` option generates `.d.ts` files for every TypeScript or JavaScript file ([tsconfig `declaration`](https://www.typescriptlang.org/tsconfig/#declaration)); a library written in JavaScript ships hand-checked or generated declarations so callers get types (beyond code-standard rule 36: written once, from one source).

**Cases**
- The docs table lists a default of `md` and the component defaults to `sm` → the docs were written by hand; generate both from the source.
- A generated web component ships no manifest → editors and the docs site cannot list its attributes; emit `custom-elements.json` in the same run.

**Accessibility**
- [weak] No criterion bears directly; an accessible-name prop documented as required in the type is [react: TypeScript strictness](react.md#typescript-strictness-and-prop-documentation)'s.

**Check**
- *Script:* the freshness check above covers the types, manifest and docs as well as the code; the manifest's attributes equal the element's `observedAttributes`.
- *Judgement:* Is there any public fact a caller reads that is written somewhere other than the source?

**Sources:** Primer, Shoelace, TSDoc, Fluent and the TypeScript reference as linked; they agree.
