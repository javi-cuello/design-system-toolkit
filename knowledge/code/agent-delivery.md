# What a design system ships to product teams' agents

How a design system reaches the coding and design agents of the teams that use it: which files are for the system's own maintainers and which for product teams, servers and where their data comes from, docs shipped inside the package, consumer skills and the one line in a product's `AGENTS.md`, guideline files attached to a Figma library, and the checks that keep every copy in step with the release. As of 2026-12-24; the tools move monthly, so re-check anything dated before relying on it. The docs site's own agent copies (`llms.txt`, a Markdown copy of each page) are [documentation: docs for agents](../ui/profiles/documentation.md#docs-for-agents); the agent files that steer the system's own repository are [agent-maintenance](agent-maintenance.md); how an agent builds from what it is given is [agent-prototyping](agent-prototyping.md); what Code Connect sends the Figma server is [code-connect: how to use it](code-connect.md#how-to-use-it); the security of servers and agent files is [security-operations: AI coding agents and MCP servers](security-operations.md#ai-coding-agents-and-mcp-servers); generated files in general are [generated-code](generated-code.md), with code-standard rule 23 for regenerating them.

**Implements:** no ui pattern; it is how the system's components, tokens and guidance reach the agents that build product screens.

## Contributor files and consumer files

**What good looks like**
- [strong] Files for the people and agents who maintain the system sit in its repository; files for product teams travel with what the product installs or reads: the package, the docs site, a skill. The two are never the same file.
- [moderate] The repository's root `AGENTS.md` is short and owned like configuration.

**How**
- [strong] **The root `AGENTS.md` is contributor-facing.** Carbon, Fluent, React Spectrum, Spectrum Web Components, Spectrum design data, MUI, Mantine, Radix, Ant Design, Base UI and Primer primitives each keep one at the repository root, and each is about building, testing and releasing the system, not about using it ([Carbon](https://github.com/carbon-design-system/carbon/blob/main/AGENTS.md), [Fluent](https://github.com/microsoft/fluentui/blob/master/AGENTS.md), [MUI](https://github.com/mui/material-ui/blob/master/AGENTS.md), read 2026-12-24). Several keep `CLAUDE.md` as a pointer to it: Base UI's is `@AGENTS.md`, and Spectrum design data says its `CLAUDE.md` must only point to `AGENTS.md` ([Spectrum design data `.ai/`](https://github.com/adobe/spectrum-design-data/blob/main/.ai/README.md)).
- [moderate] **Kept short and owned.** Carbon's opens with a comment asking maintainers to keep it as short as possible, since length costs tokens, and its CODEOWNERS gives `**/AGENTS.md` to two maintainer teams ([Carbon AGENTS.md](https://raw.githubusercontent.com/carbon-design-system/carbon/main/AGENTS.md), [CODEOWNERS](https://github.com/carbon-design-system/carbon/blob/main/.github/CODEOWNERS)); Spectrum design data generates its editor rules from one source (below).
- [strong] **Consumer files live in three places.** The docs site (an `llms.txt` and a Markdown copy of each page: Shopify, Carbon, Spectrum, React Spectrum, MUI, Base UI, shadcn, Mantine, Ant Design); the npm package (Primer React, MUI, Base UI, Spectrum tokens); and a skill installed into the product's repository (Primer, MUI, Chakra, shadcn, Mantine, React Spectrum, Ant Design, Salesforce, Shopify). Sources are in each section below.

**Cases**
- A contributor skill ships inside a consumer package → `@atlaskit/tokens` 20.17.0 carries `.agents/skills/add-design-tokens/SKILL.md`, which guides contributors adding tokens to Atlassian's own monorepo (read in the tarball, 2026-12-24); the package's `files` list should leave contributor folders out.
- A product agent reads the system's root `AGENTS.md` from GitHub and runs its release commands → the file was the maintainers'; give product teams their own entry point.

**Accessibility**
- [weak] No criterion bears directly.

**Check**
- *Script:* the packed tarball (`npm pack --dry-run`) holds no contributor folder (`.agents/`, `.claude/`, `.cursor/`, `.github/`).
- *Judgement:* Would a product engineer's agent, reading each agent file the system publishes, know whether it is addressed to it?

**Sources:** the repositories and tarballs as linked and named, read 2026-12-24.

## A server, and where its data comes from

**What good looks like**
- [moderate] A design system's MCP server answers from a known version of the system, and says which.
- [contested] Whether that version is the one the product installed or the latest published is where systems differ; each side is below.

**How**
- [strong] **Embedded snapshot, released with the package.** Adobe's `@adobe/design-data-mcp` runs offline with its data "baked into the wasm at build time", and its primer tool reports the embedded dataset version and warns when it lags the latest ([design-data-mcp README](https://github.com/adobe/spectrum-design-data/blob/main/tools/design-data-mcp/README.md)). Coinbase (`@coinbase/cds-mcp-server`), Workday (`@workday/canvas-kit-mcp`), PrimeNG (`@primeng/mcp`), Infineon (`@infineon/design-system-mcp`) and Fluent UI Blazor publish their server at the library's own version with the docs inside it (npm and NuGet metadata and tarballs, read 2026-12-24; [Fluent UI Blazor MCP](https://github.com/microsoft/fluentui-blazor/blob/dev-v5/src/Tools/McpServer/README.md)).
- [moderate] **Provenance in the snapshot.** PrimeNG's `data/manifest.json` records `libraryVersion`, `generatedAt`, `sourceCommit` and `contentHash` (tarball, read 2026-12-24); Adobe's primer reports `provenance.designDataVersion` ([design-data-mcp README](https://github.com/adobe/spectrum-design-data/blob/main/tools/design-data-mcp/README.md)).
- [moderate] **Matched to the product's installed version.** HashiCorp Helios' server reads `component-catalog.json` from the product's installed `@hashicorp/design-system-components` and tags each answer with the version it came from; Fluent UI Blazor has a `CheckProjectVersion` tool that compares the app's package version and reports an incompatible one ([Fluent UI Blazor MCP](https://github.com/microsoft/fluentui-blazor/blob/dev-v5/src/Tools/McpServer/README.md); Helios tarballs, read 2026-12-24). Ant Design's CLI bundles data for each major and answers the one `--version` names (`@ant-design/cli` tarball, read 2026-12-24).
- [strong] **Live site.** Primer's server bundles its component list but fetches guidelines from primer.style; React Spectrum's reads the site's `llms.txt` and Markdown pages ([page-manager.ts](https://github.com/adobe/react-spectrum/blob/main/packages/dev/mcp/shared/src/page-manager.ts)); MUI's reads per-package `llms.txt`; WordPress's reads its published Storybook manifests and a tokens file on trunk (tarballs, read 2026-12-24). The answer follows the site, not the product's installed version. The toolkit's `tools/system-mcp` is this model: it reads one project's built docs site at run time.
- [strong] **Hosted and signed in.** Carbon (IBMid), zeroheight, Supernova and Knapsack host a server per organisation or workspace; Atlassian runs a remote endpoint beside its npm package ([Carbon MCP](https://github.com/carbon-design-system/carbon-mcp), [zeroheight MCP](https://zeroheight.com/mcp/), [Supernova MCP](https://learn.supernova.io/latest/design-systems/features/mcp-for-design-system-LIHAMhjr-LIHAMhjr), [Knapsack MCP](https://docs.knapsack.cloud/intelligent-tools/mcp-server.md)).
- [moderate] **A thin reader over the system's own Markdown.** React Spectrum's server and Coinbase's both serve Markdown the docs build already writes (React Spectrum, as linked; Coinbase's `mcp-docs/*.txt`, tarball read 2026-12-24), so the server adds lookup, not a second copy.
- [moderate] **Tools guard against invented names.** Primer's `get_component` answers an unknown name with a refusal naming it; Shopify's `validate_component_codeblocks` checks code against bundled type definitions; PrimeNG has `validate_usage` (`@primer/mcp`, `@shopify/dev-mcp`, `@primeng/mcp` tarballs, read 2026-12-24).
- [moderate] **Each tool definition costs context every session.** Adobe's AI page compares install shapes: an MCP server may load all tool definitions every session, a skill only its description until used ([Spectrum design data AI page](https://github.com/adobe/spectrum-design-data/blob/main/docs/markdown/pages/ai.md)); Anthropic measured 55,000 tokens for five servers' 58 tools ([Anthropic, advanced tool use](https://www.anthropic.com/engineering/advanced-tool-use)). Claude Code loads tool names first and the rest on demand ([Claude Code, MCP](https://code.claude.com/docs/en/mcp)).
- [weak] Tool descriptions are mostly flawed: 97.1% of 856 tools on 103 servers had at least one smell, and rewriting them raised median task success by 5.85 points but steps by 67% ([Hasan et al., arXiv 2602.14878](https://arxiv.org/abs/2602.14878)); a preprint, on servers in general.

**Cases**
- A product on version 37 asks the server about a prop, and the server answers from the site for version 38 → the live-site model; pin the server to the installed version, or report the version answered so the agent can tell.
- A server is renamed and its tools change → Adobe's new server is not a drop-in for the deprecated `@adobe/spectrum-design-data-mcp`, and its validation tool was dropped ([deprecated server README](https://github.com/adobe/spectrum-design-data/blob/main/tools/spectrum-design-data-mcp/README.md)); every prompt and skill naming the old tools breaks, and npm's deprecated flag was not set, so `npx` users get no warning.

**Accessibility**
- [moderate] Serve a component's accessibility guidance with its API: Primer has `get_component_accessibility_guidelines`, Atlassian `ads_get_a11y_guidelines`, Workday an accessibility resource per example (tarballs, read 2026-12-24). Atlassian removed its three accessibility-analysis tools in `@atlaskit/ads-mcp` 3.0.0 (16 December 2026, its changelog), leaving guidance only.

**Check**
- *Script:* the server's overview answer carries the version and source commit it was built from, and a test fails when that version differs from the package's own.
- *Judgement:* When the server and the installed package disagree, can the agent tell which it was told?

**Sources:** the npm and NuGet registries and the tarballs named, read 2026-12-24, and the pages as linked.

## Docs inside the package

**What good looks like**
- [moderate] The package a product installs carries the system's docs as Markdown, generated in the same build as the code, with one entry file that says where to start.

**How**
- [moderate] **Primer React** ships `docs/AGENTS.md`, which leads to `dist/docs/index.md` and a props and examples file per component, 828 Markdown files under `dist/docs` in 38.50.0, written by `build-agent-docs.ts` from the generated component metadata in every build since 3 December 2026 ([build-agent-docs.ts](https://github.com/primer/react/blob/main/packages/react/script/components-json/build-agent-docs.ts), [commit](https://github.com/primer/react/commit/2d11c41d69580f8b3d7a12b44212e73e82b3026e)). Its consumer skill says to read those first: "Prefer these local references over Primer MCP server tools" ([primer-react skill](https://github.com/primer/react/blob/main/skills/primer-react/SKILL.md)).
- [moderate] **MUI and Base UI** copy their published Markdown into the package before release: 134 Markdown files under `docs/` in `@mui/material` 9.6.0 and 84 in `@base-ui/react` 1.10.0, README and CHANGELOG not counted; Base UI's script throws when it finds none ([Base UI stagePublishedDocs.mjs](https://github.com/mui/base-ui/blob/master/packages/react/scripts/stagePublishedDocs.mjs); tarballs read 2026-12-24).
- [weak] **Spectrum tokens** ships an `AGENTS.md` and a generated `llms.txt` in `@adobe/spectrum-tokens` 15.9.1 (tarball, read 2026-12-24). GOV.UK Frontend ships a stub `README.md` per component that points at the website (`govuk-frontend` 6.6.0, read 2026-12-24); Carbon's, Fluent's, Chakra's and Material's packages carry a README only.

**Cases**
- A product pins an older major and its agent reads the site → it gets the newest props; the package's own docs match what is installed.
- The docs folder is missing from one release → Base UI's build fails rather than publish without it.

**Accessibility**
- [weak] No criterion bears directly; the per-component files carry the accessibility notes the site has.

**Check**
- *Script:* the packed tarball holds an entry file and one docs file per exported component, and the build fails when it holds none.
- *Judgement:* Could an agent tell which props a component takes in the installed version from `node_modules` alone?

**Sources:** the repositories and tarballs as linked and named, read 2026-12-24.

## Consumer skills and the line in the product's AGENTS.md

**What good looks like**
- [strong] A system offers product teams an installable skill, versioned and kept in its own repository.
- [moderate] A product points its agent at the installed docs with one line in its own `AGENTS.md`.

**How**
- [strong] **Skills installed with `npx skills add`.** shadcn (`npx skills add shadcn/ui`), Chakra, Ant Design, React Spectrum (from the site, through a well-known index the docs build writes), Shopify and Adobe's design data each document the command ([shadcn skills](https://ui.shadcn.com/docs/skills.md), [Chakra skills](https://chakra-ui.com/docs/get-started/ai/skills), [React Spectrum generateAgentSkills.mjs](https://github.com/adobe/react-spectrum/blob/main/packages/dev/s2-docs/scripts/generateAgentSkills.mjs), [Shopify AI Toolkit](https://shopify.dev/docs/apps/build/ai-toolkit)). Primer and MUI keep consumer skills under `skills/` in the repository ([MUI skills](https://github.com/mui/material-ui/blob/master/skills/README.md)); Mantine edits them in its repository and mirrors them to `mantinedev/skills` ([Mantine skills](https://github.com/mantinedev/mantine/blob/master/skills/README.md)).
- [moderate] **Skills as an npm package.** Salesforce publishes its SLDS skills in `@salesforce/afv-skills`, and its starter kit's `AGENTS.md` says to read the SLDS skill in `node_modules` before any UI work ([SLDS starter kit AGENTS.md](https://github.com/salesforce-ux/slds-starter-kit-lwc/blob/main/AGENTS.md)). Primer's `agent-eval` asks for one line in the product's `AGENTS.md` pointing at its docs in `node_modules` ([agent-eval README](https://github.com/primer/agent-eval)).
- [moderate] **The skill reads the project.** shadcn's skill injects the project's own setup with `npx shadcn@latest info --json` and ships an eval file of prompts and expectations ([shadcn skill](https://github.com/shadcn-ui/ui/blob/main/skills/shadcn/SKILL.md)).
- [weak] **Plugins update; skills do not.** Shopify's plugin route auto-updates and its skills do not ([Shopify AI Toolkit](https://shopify.dev/docs/apps/build/ai-toolkit)); Adobe's plugin README says plugins do not self-update and that a duplicate install from two marketplaces can leave the client with no tools ([design-data-skill README](https://github.com/adobe/spectrum-design-data/blob/main/tools/design-data-skill/README.md)).
- [weak] **An always-loaded index beat an optional skill** in Vercel's evals of Next.js APIs: an 8 KB docs index in `AGENTS.md`, pointing at local version-matched docs, passed 100%, a skill 79% when told to use it and 53% when not, as the agent often did not load it ([Vercel](https://vercel.com/blog/agents-md-outperforms-skills-in-our-agent-evals)); one vendor's eval of its own framework, model and run count not stated.

**Cases**
- A skill tells the agent to use the latest docs while the product pins an older major → Primer's skill says not to use docs from a different version, and points at the installed package (as linked).

**Accessibility**
- [weak] No criterion bears directly.

**Check**
- *Script:* the skill's version moves with the package's, and each path it names in `node_modules` exists in the packed tarball.
- *Judgement:* Does the product's agent load the system's guidance without being asked, or only when it remembers the skill?

**Sources:** the pages and repositories as linked, read 2026-12-24.

## Guideline files on a Figma library

**What good looks like**
- [weak] Guidance for the design-side agent sits on the library itself, as short Markdown files published with the library: Figma's advice for its own feature, with no design system's practice found.

**How**
- [strong] **Library guidelines.** A published Figma design library can hold guideline files, set up under Library, Manage guidelines, and included with any prompt to Figma's agent where the library is enabled ([Figma blog, 23 October 2026](https://www.figma.com/blog/how-to-put-your-design-system-to-work-with-the-figma-agent/)); the server's tool descriptions name them like `buttons.md` and `anti-patterns.md`. Figma's MCP server reads them with `list_library_guidelines` and `get_library_guidelines`, published by default or the unpublished latest with edit access, and writes them with `update_library_guidelines`, whose edits stay staged until an editor publishes the library; design files only (the server's tool descriptions, read 2026-12-24; Figma's tools page does not list them yet, [tools and prompts](https://developers.figma.com/docs/figma-mcp-server/tools-and-prompts/)).
- [weak] Figma says guidelines "work best when the agent creates designs from scratch", and editing existing designs is less consistent (Figma blog, as linked).
- [moderate] **Code Connect instructions.** A mapping made in the Code Connect UI can carry instructions for the MCP server, sent with the component's snippet (code-connect: how to use it, linked above).
- [weak] **Figma Make kits** use a `guidelines/` folder with a `Guidelines.md` that routes to many short files; Figma: "Multiple short guidelines files are better than a few large files." ([Figma, Make kits](https://help.figma.com/hc/articles/43602393097239)). Atlassian found the opposite for its prototyping tools and went back to one guidelines file (agent-prototyping: real components, not lookalikes).
- [moderate] **Who can use it.** View and Collab seats get 20 calls a month, Dev seats 200 to 600 a day and Full seats 5,000 to 10,000 a day, by plan, and Starter has no Dev or Full access; the limits apply to tools that read, and some tools are exempt, including those that write to files, of which the page names five (`add_code_connect_map`, `create_new_file`, `generate_figma_design`, `send_feedback`, `whoami`) ([Figma, rate limits](https://developers.figma.com/docs/figma-mcp-server/rate-limits-access/)).

**Cases**
- A guideline is edited through the server and the agent keeps the old advice → the edit is staged; it goes live when the library is published.
- The same rule is written in the docs site and in a library guideline, and they drift → generate the guideline from the same source as the page, or link to it.

**Accessibility**
- [weak] No criterion bears directly; a guideline file names the accessibility rules the components carry.

**Check**
- *Script:* `list_library_guidelines` on the library returns files, and `hasUnpublishedChanges` is false after a release.
- *Judgement:* Does each guideline file say something the components and their descriptions cannot?

**Sources:** Figma's blog, help article and developer docs as linked, and its server's tool descriptions, read 2026-12-24.

## Keeping every copy in step

**What good looks like**
- [moderate] Every agent copy (the server's data, the package docs, the skill's snapshot, the editor rules) is generated from one source in the build, and CI fails when a committed copy is stale (code-standard rule 23).

**How**
- [moderate] **One source, a sync and a check.** Spectrum design data keeps its rules and skills in `.ai/`; `pnpm ai:sync` writes the editor rules, a repository index and each package's `llms.txt`, and `pnpm ai:check`, run in CI, fails when they are not current ([Spectrum design data `.ai/`](https://github.com/adobe/spectrum-design-data/blob/main/.ai/README.md)). Its skill's embedded snapshot is rebuilt deterministically, and a test fails CI when it is stale ([design-data-skill README](https://github.com/adobe/spectrum-design-data/blob/main/tools/design-data-skill/README.md)).
- [moderate] **Generated in the build, so released together.** Primer's package docs and MUI's are written in the release build (Docs inside the package, above); Adobe's primer replaced a generated prose summary because a frozen summary can drift from the data ([agent-surface spec](https://github.com/adobe/spectrum-design-data/blob/main/packages/design-data-spec/spec/agent-surface.md)).
- [contested] **Pinning is not settled.** Primer, React Spectrum, Shopify and Atlassian tell users to run `@latest` ([React Spectrum AI](https://react-spectrum.adobe.com/ai.md), [Shopify AI Toolkit](https://shopify.dev/docs/apps/build/ai-toolkit)); Adobe's plugin pins an exact server version while its other README recommends `@latest` ([design-data-mcp README](https://github.com/adobe/spectrum-design-data/blob/main/tools/design-data-mcp/README.md)).

**Cases**
- The server's snapshot is a release behind the package → Adobe's primer reports the lag; PrimeNG's manifest hash shows which build it came from.

**Accessibility**
- [weak] No criterion bears directly.

**Check**
- *Script:* regenerate every agent copy beside the committed one and diff (code-standard rule 23); the server's reported version equals the package's.
- *Judgement:* Is any agent file written by hand that the source could generate?

**Sources:** as linked, read 2026-12-24.

## Server, files or CLI

**What good looks like**
- [contested] Large systems ship several routes at once because no study settles which serves product agents best: Spectrum ships a server, a skill with an embedded snapshot, a CLI, `llms.txt` and `AGENTS.md`; Shopify a plugin, skills and a server (Spectrum design data AI page and Shopify AI Toolkit, as linked above).

**How**
- [weak] **For a CLI first.** Atlassian measured its CLI against its own server, about 8% less time and fewer tokens, reports "CLI usage surpassing MCP by 60%" without saying what it counted, and now surfaces the CLI first and falls back to the server where a sandbox blocks the terminal; the server is kept ([Atlassian](https://www.atlassian.com/blog/ai-at-work/giving-ai-agents-design-system-context-from-the-terminal-what-we-learned-building-a-cli)). No run count given.
- [weak] **For a server.** Infragistics ran 7 paired scenarios with and without its server and skills: component compliance rose in four of the five it scored (0 of 5 to 5 of 5 in three), single-prompt completion went from 71% to 100%, and peak context was higher with the server ([Infragistics](https://www.infragistics.com/blogs/empirical-study-of-mcp-and-agent-skills-benefits)); Storybook reports gains for its server on one library with no method (agent-prototyping: real components, not lookalikes). Vendors on their own products.
- [weak] **For files in the repository.** Vercel's index in `AGENTS.md` (Consumer skills, above).
- [weak] **Instrumented use.** Atlassian's and Shopify's servers send usage telemetry by default with an opt-out (`@atlaskit/ads-mcp` README, read 2026-12-24; Shopify AI Toolkit, as linked); neither publishes the figures.

**Cases**
- An agent runs in a sandbox with no shell → only the server reaches it; Atlassian's reason for keeping one.

**Accessibility**
- [weak] No criterion bears directly.

**Check**
- *Script:* none: no independent controlled study of a design-system server's outcomes was found (searched 2026-12-24).
- *Judgement:* Which route does the product team's agent actually load, and is the system's guidance in it?

**Sources:** as linked; every outcome figure here is a vendor's own.
