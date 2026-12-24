# What a design system's MCP server and markdown files serve, and where it comes from

How design-system MCP servers and agent-facing markdown files get their facts, where the files live, how they stay in step with the release, and what design-system and product teams do with them.

A product team's app runs version 9.2 of the company's component library. An engineer asks the agent for a filter bar. The agent calls the design system's MCP server, which reads the docs site, and the docs site describes 9.9. The agent writes `<Chip dismissible>`, a prop that arrived in 9.5. The build fails, the engineer deletes the prop by hand, and the design-system team never hears about it.

Nothing in that chain was broken. The server answered truthfully, from the wrong release. Most of what separates one design-system server from another is that question: where its facts come from, and which version they describe.

---

## What this answers

- [What the server serves](#what-the-server-serves): where a server's data comes from
- [Design side and code side](#design-side-and-code-side): Figma's server against the package's
- [Where the markdown lives](#where-the-markdown-lives): three homes and who reads each
- [Who keeps each file true](#who-keeps-each-file-true): generated, written and checked files
- [Matching the installed version](#matching-the-installed-version): the four ways a server's answers track a release
- [Spectrum's one dataset](#spectrums-one-dataset): Adobe's data platform as one pipeline with many outputs
- [How teams use them](#how-teams-use-them): design-system teams and product teams
- [Evidence and failure modes](#evidence-and-failure-modes): what is measured and what goes wrong

For a lookup, use the [cheat sheet](#cheat-sheet). [The short version](#the-short-version) is the whole article in four paragraphs. The routes in general (rules files, skills, `DESIGN.md`) are compared in [How a design system reaches the agent](how-the-system-reaches-the-agent.md); this piece goes inside the server and the files.

---

## What the server serves

A design-system MCP server is a thin query layer over data the system already generates, and servers differ mainly in which generated record they read.

MCP, the Model Context Protocol, lets an agent call a small program with a narrow question ("which token is the disabled border?"). The agent sees each tool's name and description and decides when to call it. Across the 25 servers read for this piece that each serve one design system, the data behind the tools comes from one of five places:

- **A catalog generated from the source.** Atlassian's `@atlaskit/ads-mcp` serves about 6 MB of structured catalogs generated from each component's `*.docs.tsx` file. Microsoft's Fluent UI Blazor server embeds a JSON file built from the library's XML doc comments.
- **The docs site's own markdown.** React Spectrum's `@react-spectrum/mcp` serves the markdown pages its docs build writes. Coinbase's `@coinbase/cds-mcp-server` ships the markdown its docs build writes inside the package.
- **Storybook's manifests.** Storybook's own `@storybook/addon-mcp` reads `components.json` and `docs.json` from the running Storybook. WordPress's `@wordpress/design-system-mcp` fetches the same manifests from the published Gutenberg Storybook, plus a `tokens.md` file from the repo.
- **A docs platform's pages.** zeroheight's server returns the team's own documentation pages as `text/markdown`. Supernova and Knapsack serve their hosted workspaces.
- **A design dataset.** Adobe's `@adobe/design-data-mcp` answers from an embedded snapshot of Spectrum's design data: tokens, component schemas and guidelines in one JSON dataset.

Here are those sources side by side, each feeding the same kind of server.

<svg role="img" viewBox="0 0 680 260" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%;height:auto;margin:2em 0" font-family="system-ui, sans-serif">
<title>Five sources feed design-system MCP servers. Left column: a catalog generated from source (Atlassian, Fluent Blazor); docs-site markdown (React Spectrum, Coinbase); Storybook manifests (Storybook, WordPress); docs platform pages (zeroheight, Supernova, Knapsack); a design dataset (Spectrum). Arrows lead to one box on the right, the MCP server, which answers the agent's narrow question.</title>
<rect x="0" y="0" width="680" height="260" fill="#f7f6f2"/>
<g font-size="13" fill="#1a1a1a">
<rect x="20" y="16" width="330" height="38" rx="6" fill="#ffffff" stroke="#c9c6bd"/><text x="32" y="40">Catalog generated from source · Atlassian, Fluent</text>
<rect x="20" y="64" width="330" height="38" rx="6" fill="#ffffff" stroke="#c9c6bd"/><text x="32" y="88">Docs-site markdown · React Spectrum, Coinbase</text>
<rect x="20" y="112" width="330" height="38" rx="6" fill="#ffffff" stroke="#c9c6bd"/><text x="32" y="136">Storybook manifests · Storybook, WordPress</text>
<rect x="20" y="160" width="330" height="38" rx="6" fill="#ffffff" stroke="#c9c6bd"/><text x="32" y="184">Docs platform pages · zeroheight, Supernova</text>
<rect x="20" y="208" width="330" height="38" rx="6" fill="#ffffff" stroke="#c9c6bd"/><text x="32" y="232">Design dataset · Spectrum design data</text>
</g>
<g stroke="#5a5850" stroke-width="1.5" fill="none">
<path d="M350 35 L470 130"/><path d="M350 83 L470 130"/><path d="M350 131 L470 130"/><path d="M350 179 L470 130"/><path d="M350 227 L470 130"/>
</g>
<rect x="470" y="100" width="190" height="60" rx="8" fill="#1f5fbf"/>
<text x="565" y="126" font-size="14" font-weight="600" fill="#ffffff" text-anchor="middle">MCP server</text>
<text x="565" y="146" font-size="12" fill="#ffffff" text-anchor="middle">tools over the record</text>
</svg>

The server adds little of its own. What it says is only as good, and as current, as the record on the left.

Take the filter bar again. A server reading the docs site returns 9.9's `Chip` props, `dismissible` included; one reading a catalog shipped with the library returns the props of the version that produced it. Same question, two truths.

A few servers add a guard as well as a lookup. Primer's `@primer/mcp` answers an unknown name with "There is no component named X". Shopify's `@shopify/dev-mcp` has a `validate_component_codeblocks` tool that checks code against bundled type definitions; its description names "hallucinated components, props, and prop values".

Put your server over a record your build already writes (a catalog, the docs site's markdown, a Storybook manifest) and add nothing the record doesn't hold. **The server is a window onto one record; build the record first and the server is the small part.**

*Weight: strong.* All 25 single-system servers read a record that already exists for another purpose, read in each package or its docs.

---

## Design side and code side

Code-side servers answer from the package or its docs; design-side servers answer from the Figma file, and the design-system team shapes them through components, Code Connect and library guidelines rather than through a server of its own.

A designer and an engineer can both say "the design system's MCP" and mean different programs: the engineer a server the system ships, the designer Figma's own server, which reads the open file and its libraries.

[Figma's MCP server](https://developers.figma.com/docs/figma-mcp-server/tools-and-prompts/) lists 20 read tools and 19 write tools, among them `get_design_context` (code for a selection), `search_design_system` (components, variables and styles across connected libraries), the Code Connect tools and `use_figma`, which writes to the canvas. The design-system team shapes what it returns in three ways:

- **The file itself.** Components, variables, clear names and auto layout are what the server reads ([What a design system's library should carry for an agent](what-the-library-carries-for-an-agent.md) covers this).
- **Code Connect.** Each mapped component reaches the agent with its real import and snippet, and the "Add instructions for MCP" field arrives as user rules.
- **Library guidelines.** Markdown files attached to a published library, named like `buttons.md` or `anti-patterns.md`.

Library guidelines are the newest. [Figma's October 2026 post](https://www.figma.com/blog/how-to-put-your-design-system-to-work-with-the-figma-agent/) says they are included automatically with any prompt where the library is enabled. The live server has `list_library_guidelines`, `get_library_guidelines` and `update_library_guidelines`; an agent's edit is staged, checked with a version token, and goes live only when an editor publishes the library. So the files version with the library, the way components do.

Here is where each kind of server reads from.

<svg role="img" viewBox="0 0 680 230" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%;height:auto;margin:2em 0" font-family="system-ui, sans-serif">
<title>Two lanes. Top, design side: the Figma library (components, variables, Code Connect, guideline files such as buttons.md) is read by Figma's MCP server. Bottom, code side: the npm package and docs site (catalog, docs markdown, Storybook manifest) are read by the system's own server. A dashed link between the lanes is Code Connect, the only bridge.</title>
<rect x="0" y="0" width="680" height="230" fill="#f7f6f2"/>
<text x="20" y="28" font-size="14" font-weight="600" fill="#1a1a1a">Design side</text>
<text x="20" y="138" font-size="14" font-weight="600" fill="#1a1a1a">Code side</text>
<rect x="20" y="40" width="260" height="62" rx="6" fill="#ffffff" stroke="#c9c6bd"/>
<text x="32" y="62" font-size="13" fill="#1a1a1a">Figma library</text>
<text x="32" y="84" font-size="12" fill="#5a5850">components, variables, buttons.md</text>
<rect x="20" y="150" width="260" height="62" rx="6" fill="#ffffff" stroke="#c9c6bd"/>
<text x="32" y="172" font-size="13" fill="#1a1a1a">Package and docs site</text>
<text x="32" y="194" font-size="12" fill="#5a5850">catalog, page markdown, manifest</text>
<path d="M280 71 L380 71" stroke="#5a5850" stroke-width="1.5"/><path d="M280 181 L380 181" stroke="#5a5850" stroke-width="1.5"/>
<rect x="380" y="40" width="280" height="62" rx="6" fill="#c9533c"/>
<text x="392" y="66" font-size="13" font-weight="600" fill="#ffffff">Figma's MCP server</text>
<text x="392" y="88" font-size="12" fill="#ffffff">get_design_context, search_design_system</text>
<rect x="380" y="150" width="280" height="62" rx="6" fill="#1f5fbf"/>
<text x="392" y="176" font-size="13" font-weight="600" fill="#ffffff">The system's own server</text>
<text x="392" y="198" font-size="12" fill="#ffffff">get_component, find_tokens</text>
<path d="M150 102 L150 150" stroke="#7a9a3c" stroke-width="2" stroke-dasharray="5 4"/>
<text x="160" y="131" font-size="12" fill="#4d6626">Code Connect</text>
</svg>

The dashed line is the point: without Code Connect, Figma's server describes a drawing and the agent writes its own markup.

Where a team writes its docs decides what a server can read. React Spectrum, Fluent and Workday write MDX beside the components and generate markdown from it. Teams on zeroheight, Supernova or Knapsack write in the platform, which hosts a signed-in server over those pages; zeroheight and Supernova also let agents edit them. Spectrum writes guideline prose on its site and compiles it into a data repo ([below](#spectrums-one-dataset)).

The seat sets who can use the design side. Figma's [rate-limit page](https://developers.figma.com/docs/figma-mcp-server/rate-limits-access/) gives View and Collab seats 20 calls a month, Dev seats 200 to 600 a day and Full seats 5,000 to 10,000 a day, by plan. The limits apply to tools that read; some are exempt, including those that write to files, and the page names five.

If your system lives in Figma, put your effort into Code Connect mappings and a few short library guideline files before building any server for designers. **On the design side the team shapes Figma's server; it does not ship its own.** [Figma says](https://www.figma.com/blog/how-to-put-your-design-system-to-work-with-the-figma-agent/) guidelines work best when the agent designs from scratch, so test them on edits to existing screens before relying on them there.

*Weight: moderate* for Code Connect and the file, from Figma's own docs about its own product. *Weight: weak* for library guidelines: weeks old, vendor-described and unmeasured.

---

## Where the markdown lives

Agent-facing markdown lives in three places, each read by someone different: the system's repo root for its maintainers, the docs site for anyone, and the npm package for the product team on that exact version.

A product engineer opens the design system's repository and sees an `AGENTS.md` at its root. In every system checked, it is not for the engineer. Carbon's opens with a note to maintainers, "This file should be as short as possible", and those of Primer's primitives, Fluent, React Spectrum, MUI, Mantine, Radix, Ant Design and Base UI likewise hold build commands and contribution rules. The files a product team's agent reads live elsewhere.

<svg role="img" viewBox="0 0 680 250" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%;height:auto;margin:2em 0" font-family="system-ui, sans-serif">
<title>Three homes for design-system markdown. The system repo root holds AGENTS.md, CLAUDE.md and contributor skills, read by maintainers. The docs site holds llms.txt and a .md twin per page, read by any agent, describing the latest release. The npm package holds docs/AGENTS.md and dist/docs markdown, read by the product team's agent, describing the installed version.</title>
<rect x="0" y="0" width="680" height="250" fill="#f7f6f2"/>
<g font-size="13" fill="#1a1a1a">
<rect x="20" y="20" width="200" height="150" rx="8" fill="#ffffff" stroke="#c9c6bd"/>
<text x="34" y="46" font-weight="600">System repo root</text>
<text x="34" y="76" font-family="ui-monospace, monospace" font-size="12">AGENTS.md</text>
<text x="34" y="98" font-family="ui-monospace, monospace" font-size="12">CLAUDE.md</text>
<text x="34" y="120" font-family="ui-monospace, monospace" font-size="12">.agents/skills/</text>
<rect x="240" y="20" width="200" height="150" rx="8" fill="#ffffff" stroke="#c9c6bd"/>
<text x="254" y="46" font-weight="600">Docs site</text>
<text x="254" y="76" font-family="ui-monospace, monospace" font-size="12">/llms.txt</text>
<text x="254" y="98" font-family="ui-monospace, monospace" font-size="12">/components/button.md</text>
<rect x="460" y="20" width="200" height="150" rx="8" fill="#ffffff" stroke="#1f5fbf" stroke-width="2"/>
<text x="474" y="46" font-weight="600">npm package</text>
<text x="474" y="76" font-family="ui-monospace, monospace" font-size="12">docs/AGENTS.md</text>
<text x="474" y="98" font-family="ui-monospace, monospace" font-size="12">dist/docs/index.md</text>
<text x="474" y="120" font-family="ui-monospace, monospace" font-size="12">dist/docs/components/</text>
</g>
<g font-size="12" fill="#5a5850">
<text x="34" y="196">Read by: maintainers</text><text x="34" y="216">Version: the repo's main</text>
<text x="254" y="196">Read by: any agent</text><text x="254" y="216">Version: the latest release</text>
<text x="474" y="196">Read by: the product's agent</text><text x="474" y="216">Version: the one installed</text>
</g>
</svg>

The blue box, the newest pattern, answers the opening scene.

**The docs site.** An `llms.txt` is a plain file at a site's root listing its pages for a model. A markdown twin is the same page at the same path with `.md` on the end. Carbon, Spectrum's guideline site, React Spectrum, MUI, Base UI, shadcn/ui, Mantine, Radix, Ant Design, Vercel's Geist and Shopify all serve twins; Shopify also returns markdown to any request that sends `Accept: text/markdown`. Material and GOV.UK serve neither, and Primer only a per-component `llms.txt` that its own server reads.

**The npm package.** Here is the worked case. Your app runs `@primer/react` 38.50.0. Since a commit of 3 December 2026, the package ships `docs/AGENTS.md`, which points to `dist/docs/index.md`, the entry to 828 markdown files of props and examples in `dist/docs`, generated from the same `components.json` the build already writes. Primer's consumer skill tells the agent to read these local files ("Do not use docs from a different version") and to prefer them over its own MCP server's tools. MUI's `@mui/material` ships 134 markdown pages in `docs/`, and Base UI 84 (counting the `docs/` folders only, not README or CHANGELOG). Your `AGENTS.md` needs one line:

```markdown
Before using @primer/react, read node_modules/@primer/react/docs/AGENTS.md.
```

Salesforce's starter kit points into its skills package the same way. **Consumer skills**, folders with a `SKILL.md` added with `npx skills add` or a plugin, come from Primer, MUI, Chakra, shadcn/ui, Mantine, React Spectrum, Ant Design, Salesforce and Shopify. Ant Design also keeps a hand-written `DESIGN.md` at its repo root; Spectrum chose otherwise, as [Spectrum's one dataset](#spectrums-one-dataset) explains.

Ship your reference markdown inside the package, generated by the build, with a short `docs/AGENTS.md` as its entry, and add `.md` twins to the docs site for agents with no package at hand. **The package is the only home whose markdown is the installed version by construction.**

*Weight: strong* for the three homes, read directly in each system's repo and package. *Weight: moderate* for package-shipped docs as the better home: three systems ship it, but the case for it rests on version logic and one vendor eval (in [how teams use them](#how-teams-use-them)), not on a design-system measurement.

---

## Who keeps each file true

Reference files stay true when the build writes them and a check fails on drift; hand-written files stay true only where someone owns them.

A maintainer fixes a prop description in a component's source. In a system that has everything, that description has seven copies: the source comment, the docs page, its markdown twin, the `llms.txt` entry, the package's markdown, the MCP catalog and a skill's reference file. The systems that cope generate all but the first. Primer's `build-agent-docs.ts` runs inside the package build, so the package markdown is rebuilt every release. MUI and Base UI copy the published docs into the package before publishing, and Base UI's script throws if it finds none. Fluent's `storybook-llms-extractor` writes its `llms.txt` pages from the Storybook build. React Spectrum's markdown twins and its skills are both written by scripts in the docs package.

Only one system also checks that generated files are current. Spectrum's design-data repo keeps editor rules, skills and an inventory in one `.ai/` folder; `pnpm ai:sync` writes the Cursor rules, Copilot instruction files and per-package `llms.txt` from it, and `pnpm ai:check` fails CI when any of them is stale. Its `CLAUDE.md` exists only to point at `AGENTS.md`. Its generated markdown carries "DO NOT EDIT THESE FILES MANUALLY".

Hand-written skills and rules stay true through ownership. Carbon's CODEOWNERS gives every `AGENTS.md` to named admin and reviewer teams. Mantine edits its skills in the main repo and pushes them to a separate public skills repo with a manual "Sync skills" workflow, which keeps one source but depends on someone running it.

The trap is the copy nobody regenerates or reviews. Atlassian's `@atlaskit/tokens` package ships a contributor skill for adding tokens inside Atlassian's monorepo, most likely by accident, so every product team installing tokens also installs instructions written for someone else.

Generate every reference file from the source your build already reads, and add one CI check that regenerates them and fails on a difference. **A generated file with no drift check is in step only until someone edits it by hand.** For hand-written skills and rules, name an owner in CODEOWNERS.

*Weight: strong* for generation, which every system with current files uses. *Weight: weak* for the drift check, seen in one system only.

---

## Matching the installed version

A server's answers track the release in one of four ways, and only two of them match the version a product team actually has installed.

Back to the filter bar. At a minor release every two weeks, 9.2 against 9.9 is fourteen weeks of props the agent may write and the app cannot render. Here are the four models the servers use.

<svg role="img" viewBox="0 0 680 270" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%;height:auto;margin:2em 0" font-family="system-ui, sans-serif">
<title>Four versioning models against an app on version 9.2 while the latest release is 9.9. Live site: the server answers for 9.9, a mismatch. Version-matched package: the server package is 9.2 if the team installed the matching version. Bundled snapshot: answers for the release the server was built from, with its version reported. Catalog in the library package: the server reads the catalog inside the installed 9.2 library, a match by construction.</title>
<rect x="0" y="0" width="680" height="270" fill="#f7f6f2"/>
<text x="20" y="28" font-size="13" fill="#5a5850">The app has 9.2 installed; the latest release is 9.9</text>
<g font-size="13" fill="#1a1a1a">
<text x="20" y="72">Live site</text><text x="20" y="124">Version-matched package</text><text x="20" y="176">Bundled snapshot</text><text x="20" y="228">Catalog in library package</text>
</g>
<g font-size="12" fill="#5a5850">
<text x="20" y="90">Primer guidelines, React Spectrum, MUI, Mantine</text><text x="20" y="142">Coinbase, Workday, Infineon, Fluent Blazor</text><text x="20" y="194">Spectrum design data, PrimeNG</text><text x="20" y="246">HashiCorp Helios</text>
</g>
<g font-size="13" font-weight="600">
<rect x="330" y="52" width="150" height="34" rx="6" fill="#c9533c"/><text x="405" y="74" fill="#ffffff" text-anchor="middle">answers for 9.9</text>
<rect x="330" y="104" width="150" height="34" rx="6" fill="#e0b84a"/><text x="405" y="126" fill="#1a1a1a" text-anchor="middle">9.2 if pinned</text>
<rect x="330" y="156" width="150" height="34" rx="6" fill="#e0b84a"/><text x="405" y="178" fill="#1a1a1a" text-anchor="middle">its build, said</text>
<rect x="330" y="208" width="150" height="34" rx="6" fill="#7a9a3c"/><text x="405" y="230" fill="#ffffff" text-anchor="middle">answers for 9.2</text>
</g>
<g font-size="12" fill="#5a5850">
<text x="496" y="74">mismatch</text><text x="496" y="126">match if installed together</text><text x="496" y="178">provenance in each answer</text><text x="496" y="230">match by construction</text>
</g>
</svg>

Only the green row needs no one to keep two version numbers in step.

**Live site.** Primer's server bundles its component list but fetches usage guidelines from primer.style, so they follow the site. React Spectrum and MUI read the live docs; WordPress reads Gutenberg's trunk; Atlassian's catalogs are refreshed from its monorepo's main branch on each patch. Mantine's server shares its version number with `@mantine/core`, yet fetches its content from the live site, so a matching number does not mean matching answers.

**Version-matched package.** Coinbase, Workday, PrimeNG and Infineon ship their data inside a server package that shares the library's version; Infineon's README says the version matches the library's, installed as a dev dependency. Microsoft's Fluent Blazor server goes one step further: a `CheckProjectVersion` tool reads the app's project file and reports a mismatch as INCOMPATIBLE.

**Bundled snapshot.** Spectrum's server bakes its dataset into the package and reports `provenance.designDataVersion`; PrimeNG's manifest records the library version, source commit and content hash.

**Catalog in the library package.** HashiCorp's Helios design system ships `component-catalog.json` inside `@hashicorp/design-system-components` itself. Its server, installed in the app, resolves the catalog from the app's own `node_modules` and adds `source.version` and `source.resolvedVia` to each answer. Upgrade the library and the catalog upgrades with it.

Install instructions then undo much of this. Primer, React Spectrum, Shopify and Atlassian all tell users to run the unpinned latest. Spectrum's own docs disagree with each other: its plugin pins an exact server version, while another README recommends latest because `npx -y` does not re-fetch.

Ship your catalog inside the library package and have the server read it from the app's installed copy, and put the version in every answer: when the app's copy is missing, Helios falls back to the catalog its server installed and marks the answer `default`. **A server that reads the installed library cannot describe a release the app doesn't have.** Failing that, give the server the library's version number and a tool that compares it with the app's, as Fluent Blazor does.

*Weight: strong* for the mechanisms, read in each server's code. *Weight: weak* for the recommendation: Helios is a single, young server (0.2.3), and no study compares the models.

---

## Spectrum's one dataset

Adobe's Spectrum design data platform puts tokens, component schemas, behaviour and guideline prose into one JSON dataset, and every agent surface (two MCP servers, a skill, a CLI and generated markdown) is an output of it.

The `adobe/spectrum-design-data` repo dates from 2022; the platform is a 2026 build-out. The data package first appeared on npm on 1 June 2026, and the release of 18 December 2026 replaced the public site with an application built from the data.

Follow one guideline through it. A writer edits the button guidance on the Spectrum site. A workflow fetches the page into a markdown mirror, then converts it into JSON `documentBlocks` inside the button's component file, beside its anatomy, states and accessibility intents. The dataset holds 97 component files and 59 guideline files beside the tokens.

<svg role="img" viewBox="0 0 680 280" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%;height:auto;margin:2em 0" font-family="system-ui, sans-serif">
<title>Spectrum's pipeline. Inputs on the left: guideline prose written on the Spectrum site, mirrored to markdown; tokens authored in Tokens Studio, being retired for the CLI. Centre: one JSON dataset of tokens, components and guidelines, checked by a published spec. Outputs on the right: design-data-mcp with an embedded snapshot; design-data-agent-mcp for authoring; a skill and plugin; the CLI; generated markdown on the data site; the legacy spectrum-tokens package; a Figma variables export.</title>
<rect x="0" y="0" width="680" height="280" fill="#f7f6f2"/>
<g font-size="12" fill="#1a1a1a">
<rect x="16" y="60" width="170" height="54" rx="6" fill="#ffffff" stroke="#c9c6bd"/><text x="26" y="82">Guideline prose</text><text x="26" y="100" fill="#5a5850">site, mirrored to .md</text>
<rect x="16" y="150" width="170" height="54" rx="6" fill="#ffffff" stroke="#c9c6bd"/><text x="26" y="172">Tokens</text><text x="26" y="190" fill="#5a5850">Tokens Studio, retiring</text>
</g>
<path d="M186 87 L250 130" stroke="#5a5850" stroke-width="1.5"/><path d="M186 177 L250 140" stroke="#5a5850" stroke-width="1.5"/>
<rect x="250" y="96" width="170" height="80" rx="8" fill="#1f5fbf"/>
<text x="335" y="124" font-size="13" font-weight="600" fill="#ffffff" text-anchor="middle">One JSON dataset</text>
<text x="335" y="144" font-size="12" fill="#ffffff" text-anchor="middle">tokens, components,</text>
<text x="335" y="160" font-size="12" fill="#ffffff" text-anchor="middle">guidelines, checked by spec</text>
<g stroke="#5a5850" stroke-width="1.2"><path d="M420 136 L470 26"/><path d="M420 136 L470 62"/><path d="M420 136 L470 98"/><path d="M420 136 L470 134"/><path d="M420 136 L470 170"/><path d="M420 136 L470 206"/><path d="M420 136 L470 242"/></g>
<g font-size="12" fill="#1a1a1a">
<text x="476" y="30">design-data-mcp (snapshot)</text><text x="476" y="66">design-data-agent-mcp (writes)</text><text x="476" y="102">skill and plugin</text><text x="476" y="138">CLI</text><text x="476" y="174">markdown on the data site</text><text x="476" y="210">legacy spectrum-tokens</text><text x="476" y="246">Figma variables export</text>
</g>
</svg>

Every arrow on the right is generated: one place to change, seven places changed.

The read server, `@adobe/design-data-mcp`, runs offline with the snapshot compiled into WebAssembly; its README says the data "travels with the package version". It has 15 tools, from `design-data-primer` to `design-data-render`. The second server, `@adobe/design-data-agent-mcp`, writes to a local copy of the dataset through the CLI. A published specification defines one catalog of operations over CLI, MCP and skill. The generated markdown is for people and chatbots; the servers read the JSON.

Two design choices are worth taking. First, the primer tool, a short live summary of the system meant to fit about 2,000 tokens, replaces a generated `DESIGN.md` the spec once considered, because a summary computed from the data can't drift the way a frozen file does. Second, Spectrum's AI page compares install shapes by context cost: an MCP server "may load all tool definitions every session", while a skill costs only its description until used.

The costs are visible too. React Spectrum S2 pins `@adobe/spectrum-tokens` 14.15.0 while the generated package is at 15.9.1, and the platform manifests say the names are not yet owned or reviewed by the implementation teams. One maintainer made most of the commits. The old `@adobe/spectrum-design-data-mcp` and `@adobe/s2-docs-mcp` are marked deprecated only in their READMEs, so `npx` users get no warning, and the new tool names differ, so prompts naming the old tools stop working.

If your system already keeps tokens in a repo, put components and guidance into the same repo as data, and generate the server, the markdown and the token packages from it. **One dataset with every surface generated from it is the only arrangement found where a fix reaches every agent surface in one release.** Version tool names like an API: deprecate with npm's flag and keep the old names as aliases for a release.

*Weight: strong* that the pipeline works as described, read in its repo. *Weight: weak* as a model to copy: it is one system, mostly one maintainer's work, and its platform teams haven't adopted it yet.

---

## How teams use them

Design-system teams use servers and files to generate, guard, measure and now edit the system; product teams mostly install them in the code editor, and almost nothing is published on how designers use them.

**Design-system teams.** Beyond generation, three uses show up.

- **Measuring use.** Atlassian's server logs each call's tool parameters with a staff identifier, on by default with an opt-out. Shopify's Dev MCP, skills and plugin hooks send usage data by default too.
- **Testing grounding.** Spectrum keeps an eval harness: 15 scenarios checked offline in CI, plus an opt-in agent runner capped at 8 turns and 16 tool calls. Its README says the tests do not assess how a model interprets the guidance, and no scores are published.
- **Editing through the server.** Spectrum's authoring server, zeroheight's MCP-Write, Supernova's Editor MCP and Figma's `update_library_guidelines` all let an agent change the system. Each keeps a human gate: Figma stages edits until an editor publishes, zeroheight limits writes to editors and admins.

**Product teams.** The install docs point at the code editor. Shopify recommends its plugin over loose skills because it updates itself. Primer's agent-eval and Salesforce's starter kit tell a product repo to add one line to its own `AGENTS.md` pointing into `node_modules`. Infineon's `npx dds-mcp setup` writes a `.vscode/mcp.json` the team commits, so every engineer gets the same server.

**Designers.** Figma's seat limits decide most of it. No published study separates designers' use of a design-system server from engineers'.

Here is how the routes stack up in the one public test that compared an always-loaded file with a skill.

<svg role="img" viewBox="0 0 680 220" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%;height:auto;margin:2em 0" font-family="system-ui, sans-serif">
<title>Vercel's Next.js 16 eval, pass rates. No docs: 53 percent. Skill, default: 53 percent. Skill with an explicit instruction to use it: 79 percent. An 8 KB docs index in AGENTS.md pointing at local docs: 100 percent.</title>
<rect x="0" y="0" width="680" height="220" fill="#f7f6f2"/>
<g font-size="13" fill="#1a1a1a">
<text x="20" y="44">No docs</text><text x="20" y="90">Skill, default</text><text x="20" y="136">Skill, told to use it</text><text x="20" y="182">Docs index in AGENTS.md</text>
</g>
<rect x="200" y="28" width="233" height="24" rx="3" fill="#b5b1a6"/><text x="441" y="45" font-size="13" fill="#1a1a1a">53%</text>
<rect x="200" y="74" width="233" height="24" rx="3" fill="#b5b1a6"/><text x="441" y="91" font-size="13" fill="#1a1a1a">53%</text>
<rect x="200" y="120" width="348" height="24" rx="3" fill="#e0b84a"/><text x="556" y="137" font-size="13" fill="#1a1a1a">79%</text>
<rect x="200" y="166" width="420" height="24" rx="3" fill="#1f5fbf"/><text x="628" y="183" font-size="13" fill="#1a1a1a">100%</text>
</svg>

The default skill scored the same as nothing because, in 56 percent of cases, the agent never invoked it.

Give your product teams one line to paste into their `AGENTS.md` that points at the package's docs, and offer the server as a second route. **An always-present pointer to version-matched files reaches the agent without it having to decide to look.** Publish an install command pinned to the version in the app, not to latest.

*Weight: moderate.* The pointer pattern is in three systems' own docs (Primer, Salesforce, Next.js) and one vendor eval of a framework, not a design system.

---

## Evidence and failure modes

Whether a server beats files or a CLI is contested, every outcome number is a vendor's own, and the failures that are documented are about versions, renamed tools, context cost and trust.

**The contested part.** The [Vercel eval](https://vercel.com/blog/agents-md-outperforms-skills-in-our-agent-evals) above favours an always-loaded file over a skill; it names no model and no task count. [Atlassian's CLI post](https://www.atlassian.com/blog/ai-at-work/giving-ai-agents-design-system-context-from-the-terminal-what-we-learned-building-a-cli) measured its new CLI against its own MCP server: about 8 percent less time and 8 percent fewer tokens per task, with no run count. Its skill now surfaces the CLI first and falls back to the server where a sandbox blocks the terminal; the server stays. On the other side, [Infragistics](https://www.infragistics.com/blogs/empirical-study-of-mcp-and-agent-skills-benefits) found its MCP and skills raised component compliance in four of the five scenarios it scored (from 0 of 5 to 5 of 5 in three), at a higher peak context (about 330K tokens against 200K). Both are vendors measuring their own surface, and the large systems hedge: Spectrum, Shopify and Atlassian each ship more than one route.

**Tool descriptions.** A [study of 856 tools on 103 MCP servers](https://arxiv.org/abs/2602.14878) found that 97.1 percent had at least one flaw in their descriptions. Rewriting them raised median task success by 5.85 points but made results worse in about one case in six.

**Who reads the markdown.** [Evil Martians' logs](https://evilmartians.com/chronicles/which-ai-actually-reads-your-site-two-months-of-llm-traffic-measured) of about 61,700 agent fetches found `llms.txt` and `llms-full.txt` were about 0.3 percent of them, while Claude Code asked for markdown and got it on 88 percent of its requests. [Ahrefs](https://ahrefs.com/blog/llmstxt-study/) found that about 97 percent of the `llms.txt` files it tracked received no requests in a month.

Here are the failure modes the sources document.

| Failure | What it looks like | Seen in | Fix |
|---|---|---|---|
| Wrong release | Agent writes props the app lacks | Live-site servers; unpinned installs | Catalog from the installed package |
| Renamed tools | Old prompts and skills stop working | Spectrum's server change | Aliases and npm's deprecated flag |
| Duplicate install | Two servers of one name; the agent may expose none | Spectrum's plugin, two marketplaces | One marketplace, one name |
| Context cost | Every tool definition loaded each session | Spectrum's AI page; Infragistics | Fewer tools, or a skill pointing at files |
| Telemetry by default | Tool parameters and a staff ID leave the machine | Atlassian, Shopify | Say so on the install page |
| Committed credentials | A token in a shared `.mcp.json` | Carbon's setup warning | User-scope install for signed-in servers |

Treat outcome numbers as the vendor's until a design system publishes its own with a run count. **No independent controlled study of a design-system MCP was found, so ship the cheap file routes first and the server where it adds a lookup or a check the files can't.** Write each tool's description as if it were the only documentation, because to the agent it is.

*Weight: contested* for server against files against CLI. *Weight: moderate* for the version, rename and security failures: each is documented in a primary source, mostly by the vendor who hit it.

---

## Cheat sheet

| Question | Do this | Not this |
|---|---|---|
| What should the server read? | A record the build already writes | Content kept by hand for the server |
| Which version should it describe? | The app's installed one, from `node_modules` | The live docs site |
| How does a product agent find the docs? | One line in the product's `AGENTS.md` | Hoping it calls a tool |
| Where does reference markdown go? | The npm package, generated, with `docs/AGENTS.md` | The system's repo root |
| What is the repo-root `AGENTS.md` for? | The system's maintainers | Product teams |
| Docs site for agents? | `.md` twins per page | Only an `llms.txt` |
| Design side? | Code Connect, short library guideline files | A server for designers |
| Keeping files current? | Generate them; fail CI on drift | Edit generated files by hand |
| Changing tool names? | Aliases for a release, npm's deprecated flag | A README note |
| Install command? | Pinned to the library version | `@latest` |
| Outcome claims? | Labelled as the vendor's, with the run count | Repeated as findings |

---

## The short version

A design-system MCP server is a small program over a record the system already writes: a catalog generated from source, the docs site's markdown, a Storybook manifest, a docs platform's pages or Spectrum's one JSON dataset. It is only as current as that record. On the design side you don't build a server: you shape Figma's with Code Connect and short library guideline files.

The markdown lives in three homes: the repo root for your maintainers, the docs site (per-page `.md` twins, which agents do fetch) for any agent, and the npm package, whose files are the installed version by construction. Primer, MUI and Base UI now ship generated docs in the package, and a product team adds one line to its `AGENTS.md` to use them. Generate every reference file and fail CI on drift.

Version matters most. Live-site servers describe a release the app may not have; a catalog inside the library package, read from the app's own install (Helios), matches by construction. Whether a server beats files or a CLI is contested and every number is a vendor's, so ship the file routes first, then a server where it adds a lookup or a check.

---

## What to re-check later

Researched 24 December 2026 against npm tarballs, repos and the vendor pages in Sources, each opened that day.

- **Versions:** `@atlaskit/ads-mcp` 3.0.6 (three accessibility tools removed in 3.0.0, 16 December 2026); `@primer/mcp` 1.1.4, 20 tools; `@adobe/design-data-mcp` 1.20.16; `@storybook/addon-mcp` 11.1.0, eight renamed tools; `@hashicorp/design-system-mcp` 0.2.3; `@mantine/mcp-server` 9.9.1; Fluent UI Blazor server 5.1.0.
- **Figma library guidelines:** read from the live server's tool schemas; Figma's tools page does not list them yet, and no limits are stated.
- **Spectrum:** no Adobe announcement found; the README and the primer give different token counts (4,166 and 2,761), not reconciled.
- **Unmeasured:** no design-system vendor publishes MCP eval scores; Primer's agent-eval holds MCP-against-skill experiments with no results found; Atlassian and Shopify publish none of their telemetry.
- **Vendor numbers:** Atlassian gives no run count, and its "CLI use surpassing MCP by 60%" may be a share or a difference; Vercel names no model or task count; Infragistics used two developers and seven scenarios.
- **Left out, no opened source:** Carbon's output format and versioning; Supernova, Knapsack and zeroheight write tool names; the content source of Salesforce's SLDS toolset; tool-selection papers seen only in search results.
- **zeroheight:** its MCP page says the server follows existing permissions and says nothing about hidden content.
- **Vendor-heavy base:** every measured result comes from a vendor or a large US or Australian team; Material and GOV.UK publish no official agent surface found.

---

## Sources

**Primary: servers and packages (npm registry and tarballs)**

- [`@atlaskit/ads-mcp`](https://registry.npmjs.org/@atlaskit/ads-mcp)
- [`@primer/mcp`](https://registry.npmjs.org/@primer/mcp)
- [`@adobe/design-data-mcp`](https://registry.npmjs.org/@adobe/design-data-mcp)
- [`@adobe/spectrum-design-data-mcp`](https://registry.npmjs.org/@adobe/spectrum-design-data-mcp)
- [`@adobe/s2-docs-mcp`](https://registry.npmjs.org/@adobe/s2-docs-mcp)
- [`@react-spectrum/mcp`](https://registry.npmjs.org/@react-spectrum/mcp)
- [`@shopify/dev-mcp`](https://registry.npmjs.org/@shopify/dev-mcp)
- [`@mantine/mcp-server`](https://registry.npmjs.org/@mantine/mcp-server)
- [`@coinbase/cds-mcp-server`](https://registry.npmjs.org/@coinbase/cds-mcp-server)
- [`@workday/canvas-kit-mcp`](https://registry.npmjs.org/@workday/canvas-kit-mcp)
- [`@infineon/design-system-mcp`](https://registry.npmjs.org/@infineon/design-system-mcp)
- [`@primeng/mcp`](https://registry.npmjs.org/@primeng/mcp)
- [`@hashicorp/design-system-mcp`](https://registry.npmjs.org/@hashicorp/design-system-mcp)
- [`@wordpress/design-system-mcp`](https://registry.npmjs.org/@wordpress/design-system-mcp)
- [`@storybook/addon-mcp`](https://registry.npmjs.org/@storybook/addon-mcp)
- [Fluent UI Blazor MCP server README](https://raw.githubusercontent.com/microsoft/fluentui-blazor/dev-v5/src/Tools/McpServer/README.md)

**Primary: repositories and generators**

- [adobe/spectrum-design-data](https://github.com/adobe/spectrum-design-data)
- [Primer `build-agent-docs.ts`](https://github.com/primer/react/blob/main/packages/react/script/components-json/build-agent-docs.ts) and the [commit of 3 December 2026](https://github.com/primer/react/commit/2d11c41d69580f8b3d7a12b44212e73e82b3026e)
- [Primer `primer-react` skill](https://github.com/primer/react/blob/main/skills/primer-react/SKILL.md)
- [primer/agent-eval](https://github.com/primer/agent-eval)
- [MUI `buildLlmsDocs`](https://github.com/mui/material-ui/blob/master/scripts/buildLlmsDocs/index.ts)
- [Base UI `stagePublishedDocs.mjs`](https://github.com/mui/base-ui/blob/master/packages/react/scripts/stagePublishedDocs.mjs)
- [Fluent `storybook-llms-extractor`](https://github.com/microsoft/fluentui/blob/master/tools/storybook-llms-extractor/README.md)
- [Carbon MCP onboarding and setup](https://github.com/carbon-design-system/carbon-website/blob/main/src/pages/developing/carbon-mcp/onboarding-and-setup.mdx)
- [Carbon `AGENTS.md`](https://github.com/carbon-design-system/carbon/blob/main/AGENTS.md)
- [Salesforce SLDS starter kit `AGENTS.md`](https://github.com/salesforce-ux/slds-starter-kit-lwc/blob/main/AGENTS.md)

**Primary: vendor documentation**

- [Figma MCP server, tools and prompts](https://developers.figma.com/docs/figma-mcp-server/tools-and-prompts/)
- [Figma MCP server, Code Connect integration](https://developers.figma.com/docs/figma-mcp-server/code-connect-integration/)
- [Figma MCP server, rate limits and access](https://developers.figma.com/docs/figma-mcp-server/rate-limits-access/)
- [Figma, *How to put your design system to work with the Figma agent*](https://www.figma.com/blog/how-to-put-your-design-system-to-work-with-the-figma-agent/) (23 October 2026)
- [Shopify Dev MCP](https://shopify.dev/docs/apps/build/devmcp) and [Shopify AI Toolkit](https://shopify.dev/docs/apps/build/ai-toolkit)
- [zeroheight MCP](https://zeroheight.com/mcp/)
- [Supernova, MCP for design systems](https://learn.supernova.io/latest/design-systems/features/mcp-for-design-system-LIHAMhjr-LIHAMhjr)
- [Knapsack MCP server](https://docs.knapsack.cloud/intelligent-tools/mcp-server.md)
- [React Spectrum, AI](https://react-spectrum.adobe.com/ai.md)

**Primary: measurements and studies**

- [Atlassian, *Giving AI agents design system context from the terminal*](https://www.atlassian.com/blog/ai-at-work/giving-ai-agents-design-system-context-from-the-terminal-what-we-learned-building-a-cli) (vendor, 16 September 2026)
- [Vercel, *AGENTS.md outperforms skills in our agent evals*](https://vercel.com/blog/agents-md-outperforms-skills-in-our-agent-evals) (vendor, 27 January 2026)
- [Infragistics, *Empirical study of MCP and agent skills benefits*](https://www.infragistics.com/blogs/empirical-study-of-mcp-and-agent-skills-benefits) (vendor, 11 June 2026)
- [Hasan et al., arXiv:2602.14878](https://arxiv.org/abs/2602.14878) (v3, 31 May 2026)
- [Evil Martians, *Which AI actually reads your site*](https://evilmartians.com/chronicles/which-ai-actually-reads-your-site-two-months-of-llm-traffic-measured)
- [Ahrefs, *llms.txt study*](https://ahrefs.com/blog/llmstxt-study/) (15 June 2026)
