# Prototyping with an agent against the design system

How a coding agent builds a prototype from the design system's real components instead of drawing its own: what to hand it, how to ask, what checks its output, and how a prototype that wins becomes shipped code. It serves the design-standard principles *consistent, not uniform* (a prototype made of the shipping parts is judged on the shipping behaviour) and *honest* (what the agent invented is said, not hidden). What a component's data holds is [figma-handoff: what a component contract covers](figma-handoff.md#what-a-component-contract-covers); lint and CI gates in general are [testing](testing.md)'s; choosing a tool, and Figma or code for a given prototype (a flow that tests behaviour in code, ideas a designer continues in Figma), is outside this page. How the library file serves screens to an agent is [a screens file an agent reads](#a-screens-file-an-agent-reads).

**Implements:** no single pattern; it is how any ui page's pattern gets prototyped by an agent before it is built for real.

## Real components, not lookalikes

**What good looks like**
- [weak] The prototype imports the team's own package or source (`import { Button } from '@team/design-system'`); nothing is copied into the prototype or redrawn in it.
- [weak] A change to a token or a prop default in the library shows up in the prototype on the next run without anyone regenerating it.

**How**
- [weak] The import test: open the generated code and read the imports. If they come from the team's package, the components are real. If they come from a folder the tool created, they are a copy, and a `<button>` with a class and hex values is a lookalike. Vallaure's audit prompt asks the agent which file a component was imported from and which props it set, then compares that with the system's own component ([Vallaure, *AI prototyping inside your design system*](https://christinevallaure.substack.com/p/ai-prototyping-inside-your-design), commentary).
- [weak] A tool's own docs say which of the three it does. Lovable: "The design system's React components are copied into the connected project at `src/design-system/<slug>/`" ([Lovable](https://docs.lovable.dev/features/design-systems)). v0's newer import installs the package: "If a component, prop, or token cannot be verified from the sources, v0 should not use it" ([v0, design systems 2.0](https://v0.app/docs/design-systems-2)). Figma's MCP returns React and Tailwind reference code unless Code Connect maps the component to a real import ([Figma, Code Connect integration](https://developers.figma.com/docs/figma-mcp-server/code-connect-integration/)).

**Cases**
- A generated screen looks right, but its Button is a local `button.tsx` with the library's colours copied in, so the next library release changes nothing in it. That is a copy. Prototype where the package is installed.
- Claude Design's output carried the right props and tokens but dropped the headless primitives and the types; its own handover note calls it "a recreation for design and prototyping" (Vallaure, as above). Judge it as a concept, never as a starting point for the build.

**Accessibility**
- [weak] A lookalike carries none of the real component's keyboard model, name or focus ring, so an accessibility check on it says nothing about the product. Only real components make a prototype's accessibility result mean something.

**Check**
- *Script:* `tools/system-mcp/validate.mjs` with `--from <the system's import prefix>` fails on a library component imported by name from anywhere else (`import * as` is not read) or defined in the prototype, and on raw HTML where the library has a component. project-check's `validate` gate runs it on the code each push changes.
- *Judgement:* Change one token in the library. Did the prototype change?

**Sources:** Lovable, v0 and Figma are vendor docs. Vallaure is commentary. Only the first level, imports from the package, passes the import test above.

## Giving the agent the system

**What good looks like**
- [moderate] The agent looks the system up during each session instead of answering from memory. It gets a closed list of components, props, allowed values and tokens.
- [weak] That list is generated from the source, never written by hand, and it is served on demand rather than pasted whole into the rules file.

**How**
- [moderate] A component manifest: one entry per component with its purpose, every prop, its allowed values and its default. Storybook 11 builds one from the stories and types, on by default for every React framework, Angular-Vite, Vue3-Vite, Svelte-Vite and Solid; web components turn it on with `features: { componentsManifest: true }`, Angular on Webpack and every other framework get none, and the non-React frameworks need `docgenServer`, which Storybook turns on when the project has TypeScript ([Storybook, manifests](https://storybook.js.org/docs/ai/reference/manifests)). Its MCP server, at `/mcp` on the dev server, has `stories-preview`, `stories-changed`, `stories-find-by-component`, `review-create`, `test-run`, and `docs-list`, `docs-show` and `docs-show-story`, which need the manifest ([Storybook, MCP server](https://storybook.js.org/docs/ai/reference/mcp-server)). Storybook now recommends its skills over MCP for any agent that runs shell commands ([connect your agent](https://storybook.js.org/docs/ai/connect)). A published Storybook on Chromatic serves "only the Docs tools" ([Chromatic](https://www.chromatic.com/docs/storybook-mcp/)).
- [weak] Where the system already serves its contracts (the toolkit's `tools/system-mcp`), run Storybook's MCP for its development and test tools only (`stories-preview` for a reviewer's link, `test-run` after a change) and turn its component manifest off by hand, since installing the MCP addon turns it on; without it "the docs tools are unavailable, but the other tools still work" (MCP server, above). An agent then has one answer for a component's API, not two that can drift.
- [moderate] Storybook adds a section to the project's `AGENTS.md` when it installs its skills: look up the components to reuse with `/component-docs`, write stories for every component created or changed, test them with `npx storybook tools test run`, and point at `/ui-review` after a visible change ([Storybook, the AGENTS.md section](https://storybook.js.org/docs/ai/agents-md)).
- [moderate] A system with its own server serves the same closed set. Atlassian's `@atlaskit/ads-mcp` has `ads_plan`, `ads_search_components` and `ads_search_tokens`, plus axe-based accessibility tools ([README](https://cdn.jsdelivr.net/npm/@atlaskit/ads-mcp/README.md)). Primer's `@primer/mcp` has `list_components`, `get_component`, `find_tokens` "by intent or value" and `lint_css` ([Primer MCP](https://primer.style/product/getting-started/foundations/mcp)). Carbon has a hosted server ([Carbon MCP](https://carbondesignsystem.com/developing/carbon-mcp/overview/)). The toolkit's own is `tools/system-mcp`, which reads a project's docs site.
- [weak] A small system can skip the server: a generated manifest file the agent reads does the same job.
- [weak] Two formats aim to make the contract itself portable, not served. The Design System Doc Spec is a JSON Schema for documentation, draft 0.23.1, whose guidance can be marked `for: agent` ([schema](https://designsystemdocspec.org/schema), [repository](https://github.com/somerandomdude/design-system-documentation-schema)). Spectacular captures component specs from Figma into a published schema ([Spectacular](https://spectacular.systems/)). The Doc Spec can say how a guideline is checked (`checkedBy`, [Doc Spec](https://designsystemdocspec.org/)) and point at the check (`checks`, [schema](https://designsystemdocspec.org/schema)), but runs none; Spectacular's visual testing, marked experimental, checks its own emitted code against Figma ([Spectacular, testing](https://spectacular.systems/testing)), not code an agent wrote. So the check below is still needed.

**Cases**
- An agent pointed at the whole repository rebuilds a component that already exists, or copies an old pattern because it appears more often than the new one. Give it the manifest or the server, not the source tree. This is Vallaure's warning. The toolkit found no controlled study of agents copying the majority pattern. Fluent writes the instruction into its `AGENTS.md`: "Never copy patterns from existing code without verifying they match these instructions" ([Fluent AGENTS.md](https://github.com/microsoft/fluentui/blob/master/AGENTS.md)).
- Atlassian found that per-component guideline files were hard for prototyping tools to parse, so they went back to one `guidelines.md`. They also found a JSON config for the top navigation worked better than prose: "structured configuration beats open-ended prompting" ([Atlassian, *Turning handoffs into handshakes*](https://www.atlassian.com/blog/how-we-build/turning-handoffs-into-handshakes-integrating-design-systems-for-ai-prototyping-at-scale)). Even with instructions, their models still got packages and code samples wrong while saying the code was right, which is why the check below runs on the output and not on trust in the prompt.

**Accessibility**
- [weak] Serve each component's accessibility guidance with its API (Primer's `get_component_accessibility_guidelines`). An agent that can find the props but not the labelling rules will set the props and skip the labels.

**Check**
- *Script:* the manifest is regenerated in CI and differs from the committed copy only when the components changed.
- *Judgement:* Did the agent call the lookup before writing, or answer from memory?

**Sources:** Storybook, Atlassian, Primer and Carbon are vendor docs; the Doc Spec and Spectacular are their own sites. Storybook's figures for Reshaped (27% fewer tokens, 2.76× faster, 12.8% better code usage, [blog](https://storybook.js.org/blog/storybook-mcp-for-react/)) come with no published method, so read them as a direction, not a measure.

## Asking for a prototype

**What good looks like**
- [weak] The prompt allows only the system's components. Where something does not exist, the agent builds it from what does, marks it in the output, and lists it.
- [weak] Every prototype ends with a short receipt of the components used and what was invented. Each invented item is a gap in the system for someone to rule on.

**How**
- [weak] Vallaure's prompt: "Use only components from my system. If something does not exist, piece it together from what is there, mark it clearly, and tell me what you had to invent." When the same corrections keep coming back, package them as a skill. Read a third-party skill first, because "a skill can run code on your machine" (Vallaure, as above).
- [weak] A question the brief has not settled is marked as open, and an agent that meets one stops and asks rather than filling it in. Groos's component documents prefix such a line `[open]`, design closes each one, and a build agent stops at any left ([Groos, 2026](https://www.designsystemscollective.com/probabilistic-isnt-a-dirty-word)). toolkit-standard §D 15 marks a token a run could not confirm the same way.
- [weak] Brad Frost's `vibe-killer` skill does the same for a page that already exists. It catalogues the page's regions, maps each to a real component, a composition or a recorded system gap, converts it using only verified components and tokens, renders the result, and writes a receipt of what it replaced and what the system lacks ([bradfrost/skills](https://github.com/bradfrost/skills)).
- [moderate] An invented part goes back to the system as a proposal, not into the product: "A prototype can expose a gap in the design system, but it should not quietly solve that gap by adding visual debt"; a new pattern is labelled as proposed ([MUI Recipes, 4 August 2026](https://recipes.mui.com/blog/guide-to-design-system-aligned-prototyping)). GOV.UK's bar for taking one in is evidence that it is useful to many teams and not a copy of what exists ([contribution criteria](https://design-system.service.gov.uk/community/contribution-criteria/)).
- [moderate] In Figma, Check designs flags hard-coded values and "components detached from their source library", without an LLM, on the Education (K-12), Organization, Government and Enterprise plans ([Figma Help](https://help.figma.com/hc/en-us/articles/39592284074263)); library analytics count each component's detachments ([REST API](https://developers.figma.com/docs/rest-api/library-analytics-endpoints/)). The toolkit's figma-screens-audit raises detached copies, missing components and unbound values on a product file's screens.

**Cases**
- A prototype needs a stepper the system lacks. The agent builds one from Button and Text, marks it `/* invented: Stepper */` and lists it. The receipt goes to the system's backlog instead of being shipped as a one-off.

**Accessibility**
- [weak] An invented composition has no reviewed keyboard model. The receipt says so, and the build gives it one before it ships.

**Check**
- *Script:* none in the toolkit for the receipt. A project can diff the receipt's "used" list against the prototype's imports.
- *Judgement:* Is anything in the prototype neither in the receipt nor in the system?

**Sources:** Vallaure, Frost and Groos are practitioners, and none reports a measured run.

## Building a screen, not a component

**What good looks like**
- [moderate] The agent starts a screen from a template that already renders the product's shell, navigation and regions, and fills the page body. Nothing in the chrome is new.
- [weak] Each region covers the states the product requires (loading, empty, error), and the screen passes the same checks as a component prototype.

**How**
- [weak] Put the shell and navigation in configuration a template reads, not in prose. Atlassian's models got the logo wrong until it and the top navigation moved into a JSON config: "The model edits the config, not the code" ([Atlassian, as above](https://www.atlassian.com/blog/how-we-build/turning-handoffs-into-handshakes-integrating-design-systems-for-ai-prototyping-at-scale)). Their Fast and Full starter templates carry the instructions, navigation and theme.
- [moderate] Ship screens as files, and let a lookup server point to them. shadcn's registry has a `registry:page` item type with a required `target`, ([shadcn registry-item.json](https://ui.shadcn.com/docs/registry/registry-item-json)), and full screens such as `dashboard-01` ([shadcn blocks](https://ui.shadcn.com/blocks)). Polaris publishes Homepage, Index, Details and Settings templates ([Shopify App Home patterns](https://shopify.dev/docs/api/app-home/patterns)). Ant Design keeps page templates in its Pro starter ([Ant Design Pro](https://github.com/ant-design/ant-design-pro)); its MCP server has a page-generation prompt, `antd-page-generator`, but no templates ([Ant Design MCP](https://ant.design/docs/react/mcp)). Primer's MCP stops at patterns (`list_patterns`, `get_pattern`), and Atlassian's and Carbon's at components and tokens.
- [strong] Say when to ask, not only what the server holds. With a system MCP loaded and instructions that read as documentation, an agent building a page never called it, in two tasks; once the instructions said the interface is built from the system and to ask before writing any interface code, it called it every run, and a feedback page built without the system (three runs with no server loaded, one with it loaded but unasked) hand-built three form elements every time (a radio, a text area and a checkbox where the run recorded them), while every run that asked used the library's (three of three) (the toolkit's screen evals, `tools/skill-evals`, 2026-11-04).
- [strong] Derive the screen recipe from the screens the designers drew, never write it: the regions each shell lays out, the spacing tokens between them, what each slot holds and which states each screen type was drawn in (`tools/snapshot/recipes.cjs`, served as `get_screen_recipe`). Over one project's 114 screens it found two shells, the slots' contents and the drift a hand-written recipe would have frozen.
- [moderate] Show example screens where you have them. Seven retrieved example screens beat one on every rated quality, and three on all but one, in a crowd study ([Kolthoff et al., RAGG](https://arxiv.org/html/2412.11328v1)). A registry of built components beat a style guide in the prompt (95% compliance, six interfaces; [Cha et al., CHI 2026 EA](https://pure.seoultech.ac.kr/en/publications/design-system-compliant-user-interface-generation-with-llm-agents/)).
- [moderate] Figma to code: a screen gets real imports only for instances mapped with Code Connect, and a nested instance must be connected separately ([Figma, Code Connect for React](https://developers.figma.com/docs/code-connect/react)); the default output is React and Tailwind ([Figma, MCP tools](https://developers.figma.com/docs/figma-mcp-server/tools-and-prompts/)). Large frames "return incomplete results", so read a screen region by region ([Figma, avoid large frames](https://developers.figma.com/docs/figma-mcp-server/avoid-large-frames/)).
- [moderate] Code to Figma: `generate_figma_design` captures the page as flat layers "without a connection to your libraries", binding matching variables only when the target file already has a library with them ([Figma, code to canvas](https://developers.figma.com/docs/figma-mcp-server/code-to-canvas/)). Instances come from an agent rebuilding the screen with `use_figma` from the library, as Figma's `figma-generate-design` skill does, with the capture as a reference only ([skill](https://github.com/figma/mcp-server-guide/blob/main/skills/figma-generate-design/SKILL.md)).

**Cases**
- A Figma settings screen with three mapped components and an unmapped stat card comes back with three real imports and a `div` with copied grey and white classes. The import check catches the card. Only a template keeps the layout around the components from being invented.
- An agent composed a table screen from the bare app-shell template and got the toolbar, row count and height wrong, while the designer's own table screen, an instance of the same template, sat one page away (the toolkit's Figma trial, 2026-11-10). The screens already built on a template are its examples, and the closest one is a better start than the template alone; where the library publishes examples, the closest of those, since they were audited before they were promoted ([a screens file an agent reads](#a-screens-file-an-agent-reads)).
- An agent drafting a share-image frame with `use_figma` could not set the library's display text style: Figma's cloud runtime has no Inter Display, and the failure reached `appendChild` too, even for a clone of text already on the canvas. The same script ran through the desktop bridge (`figma_execute`), which loads the designer's own fonts, once `textStyleId =` became `await setTextStyleIdAsync()`, which the bridge's dynamic-page access requires (one project, 2026-11-10). Text in a font the cloud lacks is written through the bridge.
- An agent places the library Button in Figma, then detaches it to change the padding. The vendor skill compares instance, style and bound-variable keys with its map, but has no scan for detached instances, so nothing names the detached Button. A library audit of the frame does.

**Accessibility**
- [weak] A template carries the shell's landmarks, [skip link](../ui/patterns/navigation.md#skip-links) and heading order, so every screen started from it has them. A shell the agent writes from prose has whatever it remembered.

**Check**
- *Script:* the import check from the first section on the code. A library audit of the Figma frame that fails on detached instances and unbound values.
- *Judgement:* Is anything in the chrome new? Does each region show its loading, empty and error states?

**Sources:** Atlassian, shadcn, Shopify, Ant Design, Primer and Figma are vendor docs. Kolthoff et al. and Cha et al. are small studies, so read them as a direction. No benchmark grades screens for design system use, and no vendor tests a screen's round trip as lossless. Templates and config over prose is where every source with evidence points.

## A screens file an agent reads

**What good looks like**
- [moderate] The library file holds the shell every screen sits in, as one published component with a slot for the page body, and an `Examples` page of complete screens, each published as a component that wraps a shell instance with its body filled. An agent finds both by searching the library, so a repeated pattern needs no file attached to the prompt.
- [moderate] A screens or patterns file that is not published is a reference for people and a source of examples to promote, not something an agent searches.

**How**
- [moderate] **Publish it, or the agent cannot see it.** "For agents to reference your design system, your library must be published", and Figma recommends "adding complete examples to a dedicated page in your library file" ([Figma Help, design system for the Figma agent](https://help.figma.com/hc/en-us/articles/38978644498199)). Its agent reads examples published "as components on an `Examples` page, or" components named with an `_example` suffix; "`Examples` and `_example` are case-sensitive", and for a component set the placement or name goes on "the parent set, not an individual variant" ([Figma blog, 23 October 2026](https://www.figma.com/blog/how-to-put-your-design-system-to-work-with-the-figma-agent/)).
- [moderate] **What an MCP agent searches.** Figma's `figma-generate-design` skill queries the library for the whole view by purpose and container ("`billing settings drawer`"), takes the strongest candidate as the foundation when it covers two or more of the requested sections, and keeps nested instances intact "unless only an example/template wrapper must be detached"; for screens already drawn, it inventories one representative frame in the destination file ([skill](https://github.com/figma/mcp-server-guide/blob/main/skills/figma-generate-design/SKILL.md)). An example frame in another, unpublished file reaches the agent only when its node is handed over.
- [moderate] **Structure the file the way the agent reads it.** Figma's checklist: a component for "anything that repeats", Code Connect as "the most effective way to get your agent to reuse your real components", variables for spacing, colour, radius and type, purposeful layer names in place of "`Frame1268`", auto layout over absolute positioning, annotations for behaviour that is hard to show, and dev resources linking docs, code or tickets ([Figma, structure your Figma file](https://developers.figma.com/docs/figma-mcp-server/structure-figma-file/)). Layer names and descriptions are figma-standard rules 10 and 25; what an agent adds is that it reads them before anything else.
- [moderate] **The shell's slot.** Native slots are generally available since June 2026, with `minChildren`, `maxChildren` and `allowPreferredValuesOnly` among their settings ([Figma plugin API update, 10 June 2026](https://developers.figma.com/docs/plugins/updates/2026/06/10/update/)); layer-count limits "are designed to guide your team, not restrict them" ([Figma Help, slots](https://help.figma.com/hc/en-us/articles/38231200344599)). Code Connect maps a slot with `figma.slot()` to children ([Code Connect for React](https://developers.figma.com/docs/code-connect/react)), and a template file's lookup of what a slot holds "is shallow": text, layers, unconnected instances and nested instances are left out ([template files](https://developers.figma.com/docs/code-connect/template-files/)).
- [moderate] **MCP reads a slot's contents.** Figma's developer docs say "the remote Figma MCP server can also traverse into the slot to pull in layout details and any nested content" (template files, above), while its help page still says "MCP support is coming soon" (slots, above). Measured by the toolkit on 8 December 2026: `get_design_context` on a screen whose shell holds a toolbar and a table in its content slot returned both, and the table's own column and cell slots inside them, three slots deep (forty cells). A screen too large for one answer comes back as a sparse tree that still lists each slot's children by id, for the agent to read one by one. Not measured: whether an instance with a Code Connect map inside a slot comes back as its code component, since the library read has no maps.
- [moderate] **The shell in code has the same regions.** Primer's `PageLayout` "defines the header, main, pane, and footer areas of a page" ([Primer](https://primer.style/product/components/page-layout/)); Atlassian's navigation system renders `Banner`, `TopNav`, `SideNav`, `Main` and `ChatPanel` inside `Root`, with a panel through `PanelLayout` in `Main` ([Atlassian](https://atlassian.design/components/navigation-system/layout/examples)); Polaris's `s-page` takes `aside`, `primary-action` and `breadcrumb-actions` slots ([Shopify](https://shopify.dev/docs/api/app-home/latest/web-components/layout-and-structure/page.md)); Compose's `ListDetailPaneScaffold` and `SupportingPaneScaffold` lay out panes by window size ([Android](https://developer.android.com/develop/ui/compose/layouts/adaptive/canonical-layouts)). Name the Figma shell's slot and regions as the code component's, one to one, so a Code Connect map can say which is which.
- [weak] **A flow as data.** A Figma prototype's flows and links are readable: a page's `flowStartingPoints` ([Plugin API](https://developers.figma.com/docs/plugins/api/properties/PageNode-flowstartingpoints/)) and each node's reactions, with `NAVIGATE`, `OVERLAY` and `SWAP` among the actions ([Plugin API Reaction](https://developers.figma.com/docs/plugins/api/Reaction/), [Action](https://developers.figma.com/docs/plugins/api/Action/)). No published system was found handing a flow to code as structured data; Stately attaches Figma frames to a state machine's states ([Stately, 2024](https://stately.ai/blog/2024-01-24-embed-figma)), and a plugin that turned frames into XState states was abandoned as "trickier than expected" ([figma-to-xstate](https://github.com/NoriSte/figma-to-xstate)).

**Cases**
- A shell component's description names "App header" and two reference screens; the layer is "Content header" and the screens carry other numbers. The description is what the agent reads first, so it now points at things that are not there. Write it from the drawn file and re-read it against the file after any rename; the descriptions skill checks the component and property names it cites, not layer or frame names.
- A patterns file of example screens holds hundreds of instances, a third of its frames default-named and nineteen instances of deprecated components on one page. An agent copying the closest screen copies the deprecated parts with it, so a screen is audited (figma-screens-audit) before it is promoted to the library's examples page, and a composing run copies from that page where it exists, from the closest screen on the shell where it does not ([Building a screen, not a component](#building-a-screen-not-a-component)).

**Check**
- *Script:* figma-screens-audit on the examples page: detached copies, missing components, unbound values, texts without a style.
- *Judgement:* Search the library for a screen by its purpose ("employee list", "settings page"). Does the right example come first?

**Sources:** Figma's help, blog, developer docs and skill are vendor docs, and the blog's claim that an example "can be more powerful than explaining it through prompts" is unmeasured. Primer, Atlassian, Shopify and Android are their own docs. The flow-as-data gap is a finding of the search, not a missed source.

## Screen templates in Storybook

**What good looks like**
- [weak] The code shell has its own stories, full-screen, with every region filled from its child components' stories, and each page type the Figma file draws as an example has a story of the same name that composes the shell with that page's body. An agent finds them by name and summary in the components manifest, and a reviewer opens the same story beside the Figma example.

**How**
- [moderate] **A page is a presentational component whose data lives in args.** Storybook's docs: "All the data for the story is encoded in the args of the story", and a page's stories are built "based on the stories of the sub-components" by args composition ([Storybook, build pages](https://storybook.js.org/docs/writing-stories/build-pages-with-storybook)). Containers are mocked per page, "dividing context containers up over specific pages or views in your app" (same page), and providers every story needs go in a decorator, which wraps stories "with extra markup or context mocking" ([decorators](https://storybook.js.org/docs/writing-stories/decorators)).
- [moderate] **Full screen, slots as args.** `parameters.layout: 'fullscreen'` lets the story "expand to the full width and height of the Canvas" ([story layout](https://storybook.js.org/docs/configure/story-layout)). Args can set "props, slots, styles, inputs" ([args](https://storybook.js.org/docs/writing-stories/args)); in React a story's `render` places an arg in a region, and the same page shows each renderer's own form. JSX in an arg "cannot be serialized" to the Controls panel; argTypes `mapping` turns a string choice into it (same page).
- [moderate] **What the agent reads.** Every story is in the manifest unless tagged `!manifest` ([manifests](https://storybook.js.org/docs/ai/reference/manifests)). Of each component, the agent "sees the first three stories with a code snippet in full" and, for the rest, "the summary, if present, or the first 90 characters of the description" ([best practices](https://storybook.js.org/docs/ai/best-practices)). So a template story leads its file and carries a summary that names its page type.
- [weak] **Found by name, not by tag.** Read from Storybook's source, not its docs: a story file with no `component` enters the manifest under its title's last segment ([buildReactComponentDocgen.ts](https://github.com/storybookjs/storybook/blob/4f032d3a6913b5218ec15c31eab1d9d1474a7d61/code/renderers/react/src/componentManifest/buildReactComponentDocgen.ts#L246)), and the MCP's types carry JSDoc tags, summary and description but not a story's own tags ([types.ts](https://github.com/storybookjs/storybook/blob/4f032d3a6913b5218ec15c31eab1d9d1474a7d61/code/lib/mcp/src/types.ts)). A `template` tag does not help an agent find it; a title and a summary do.
- [moderate] **Pairing with Figma.** Storybook's Figma plugin links a story to "Figma components, variants, and instances" and "does not support linking stories to Figma layers"; the designs addon embeds any frame in a story's Design panel ([design integrations](https://storybook.js.org/docs/sharing/design-integrations)). Code Connect maps components in published libraries ([Code Connect](https://developers.figma.com/docs/code-connect/)). An example published as a component (above) is the one shape all three can link; a plain frame gets the embed only.
- [moderate] **What real systems ship.** Primer keeps page compositions under their component, `Components/PageLayout/Examples`, full-screen ([PageLayout.examples.stories.tsx](https://github.com/primer/react/blob/98124532e50fe9d801aa069ec72361bc4e5257a2/packages/react/src/PageLayout/PageLayout.examples.stories.tsx)). Carbon has `Examples/Create flows/Create Full Page`, full-screen ([CreateFullPage.stories.js](https://github.com/carbon-design-system/carbon/blob/96afdbd7df4b88328ed0f3229fba225e6c0a00a8/packages/react/src/examples/CreateFullPage/CreateFullPage.stories.js)). Twilio Paste documents page templates beside a Figma library of the same templates, "more for inspiration rather than being strict spacing guidelines" ([Paste, page templates](https://github.com/twilio-labs/paste/blob/main/packages/paste-website/src/pages/page-templates/index.mdx)). Shopify's four templates are documentation pages in code, with no Storybook, and shadcn ships pages as registry blocks (`registry:page` with a target route; [registry item](https://ui.shadcn.com/docs/registry/registry-item-json)). Read on 8 December 2026.

**Cases**
- A table page drawn in Figma as an example, and in code only as the table's own stories: the agent composes the page from the table story and invents the toolbar and header. A `Templates/Table page` story with the shell, header, toolbar and table, with the Figma example linked in its Design panel, gives both sides the same answer.

**Check**
- *Judgement:* Ask the agent to list the documented components and find a page type by its purpose. Does the template story come back, with the shell's regions filled?

**Sources:** Storybook, Chromatic, Figma and Shopify docs, and Primer, Carbon, Paste and shadcn's own repositories. No source documents a Figma shell with a slot paired with a code shell's story; the pairing above follows from what each tool links.

## Template, example or recipe

**What good looks like**
- [weak] Each thing a screen is made of sits at the one level that serves an agent best: chrome it must never invent as a component, page bodies it should copy as examples, the measured rules between them as a recipe derived from the drawn screens.

**How**
- [weak] **Decide by what the agent must not get wrong, in this order.** The reasons at each level are the sources'; the order is an unmeasured reading of them, in the research queue until a run compares the levels:
  1. Drawn on every screen, and wrong if invented (the shell, navigation, the page header): a published component with a slot for the body, mapped to the code shell with Code Connect. Atlassian calls its page shell "an intentional constraint set by the design system" ([Atlassian, 28 May 2026](https://www.atlassian.com/blog/ai-at-work/atlassian-design-system-building-the-context-engine-for-the-ai-era)), and Figma says to make "anything that repeats" a component (structure your file, above).
  2. A part that repeats across screens and has a code component (a settings row group, a widget frame, an empty state): a published component with Code Connect, since Code Connect is what gives the agent the real import (same page).
  3. A page body that varies by content (a table view, a detail view, a settings page): an example screen, the shell's instance with the body in its slot, published on the `Examples` page. Figma's agent is told to adapt it like "an existing checkout screen" (blog, above); Anthropic asks for "real examples, not just specs" ([Claude Design setup](https://support.claude.com/en/articles/14604397-set-up-your-design-system-in-claude-design)); v0 compiles a team's sources into a starter app that later chats start from ([v0 design systems](https://v0.app/docs/design-systems-2)). An example is a published component, so figma-standard rule 25 asks it for a description like any other: which page type it is, and the code route or page it maps to.
  4. Spacing between regions, what each slot holds, which states each screen type shows: a recipe derived from every screen drawn on the shell ([Building a screen, not a component](#building-a-screen-not-a-component)), never written beside them.
  5. Everything else, drafts, alternatives, one-off screens: plain frames in a working file, unpublished, kept out of the agent's search.
- [moderate] **A template is meant to be detached; an example is meant to be copied.** Figma's analytics guidance names "a template for an entire screen to use as a starting point" as a component designed to be detached, so its detach rate is no warning ([Figma best practices](https://www.figma.com/best-practices/make-the-most-of-design-system-analytics/)). A shell with a slot is not detached at all: the body goes in the slot. An example component is detached by design, as Figma's skill does with "an example/template wrapper" (skill, above), so its detaches are expected too; measure detaches inside the body.
- [moderate] **Real systems split the same way.** Shopify publishes four full-page templates (Homepage, Index, Details, Settings) as code, apart from smaller "compositions" ([Shopify patterns](https://shopify.dev/docs/api/app-home/patterns)); most of Carbon's patterns ship no code, because "it is not possible to provide code for every scenario", while its UI shell is three components ([Carbon patterns](https://carbondesignsystem.com/patterns/overview/)); Material ships its canonical layouts as code scaffolds (Android, above). None publishes a page body as a component with a variant per page type.
- [weak] **Thresholds.** No primary source gives a reuse count. Primer promotes what is "very likely to be used in more than one product" and keeps "a one-off product-owned pattern when the use case is too specialized" ([Primer, handling new patterns](https://primer.style/product/contribute/handling-new-patterns/)); GOV.UK asks for evidence it "would be useful for many teams or services" ([GOV.UK contribution criteria](https://design-system.service.gov.uk/community/contribution-criteria/)). "Three times is a pattern" is commentary.
- [weak] **Don't hide what the agent should find.** A component hidden from publishing (`.` prefix, or Hide when publishing; [Figma Help](https://help.figma.com/hc/en-us/articles/360039238193)) is out of the library the agent searches. Measured by the toolkit on 8 December 2026: `search_design_system` for `_Label / Default`, the exact name of an `_`-prefixed part, returned fifteen components whose descriptions name it and never the part; a search for another `_` part returned its parent. Whether the part was unpublished or search passes over the prefix was not checked. Either way an agent reaches such a part only through its parent, so publish a part it must place alone (a table's cell, a list's row), or publish an example that holds it.

**Cases**
- A settings page drawn in ten variants (add, edit, remove, sub-sections, auto-save, scrolled) → one example screen of the common layout, and a second only where the structure differs; the rest are states the recipe lists.
- A dashboard widget drawn on three screens with no code component → an example inside the dashboard example, until code has a widget component to map it to.
- A shell drawn by hand on each screen → the shell component, slot and all; the screens become its instances.

**Check**
- *Judgement:* For each published template or example, name the code component or route it maps to. One that maps to nothing is a drawing the code cannot pick up.

**Sources:** Figma, Shopify, Carbon, Primer, GOV.UK and Atlassian docs. No source compares a template component, example screens and a recipe for agent output; Atlassian credits its 52% accuracy and 34% speed gains to its foundations' structure as a whole, from evals whose method it does not publish. The order above follows where the sources agree and stays a direction until measured.

## Choosing what to draw as an example

**What good looks like**
- [weak] A handful of examples, one per page type the product repeats, each drawn from the real library; not every screen of a patterns collection converted.

**How**
- [moderate] **Inventory, then rank.** An interface inventory collects "the bits and pieces that make up your interface" by screenshot and category ([Frost, 2013](https://bradfrost.com/blog/post/interface-inventory/)). GOV.UK ranks additions by how many services would use them, whether several departments already have one, whether existing components build it and whether it reduces harm, then works on the top results ([GOV.UK Design Notes, 2022](https://designnotes.blog.gov.uk/2022/09/07/how-we-prioritise-additions-to-the-gov-uk-design-system/)).
- [weak] **For an agent, rank by what it would otherwise invent.** A page type the product has many of, and whose body an agent would compose wrongly from components alone (a table view's toolbar, row count and height), earns an example first; a page with one or two screens is left as a frame until a second appears.
- [weak] **Size.** Shopify covers most of its app pages with four templates (patterns, above), and Material with three canonical layouts. A first set of four to eight examples is in line with both; the number is the toolkit's reading, not theirs.
- [weak] **Promote, don't convert.** An example is promoted from a screen that is already right: audited, built from current components, named, real content in it. A collection's older screens stay where they are, as reference.

**Cases**
- A collection of several hundred frames groups into about nine page types. Draw the shell and the three or four page types most screens use as examples first; full-page error states are one example with the message changed; a page type with a single screen waits.

**Check**
- *Judgement:* Of the last ten screens the product shipped, how many start from an example? A page type that keeps coming back without one is the next to draw.

**Sources:** Frost and GOV.UK are primary for inventory and ranking; the agent ranking and the size are the toolkit's inference, unmeasured.

## Content in templates and examples

**What good looks like**
- [weak] An example screen holds the product's own content: real names, amounts, statuses and terms, at realistic lengths, with one long value and one empty value where the layout must survive them. A component's default text is realistic copy for words a person writes and a brace placeholder for values a machine supplies, never lorem ipsum: placeholders "can ultimately create problems if the real content has different characteristics" ([NN/g, fake copy in UI prototypes](https://www.nngroup.com/videos/fake-copy/)), and Code Connect maps a text property's value straight into generated code ([Code Connect for React](https://developers.figma.com/docs/code-connect/react/)); braces come from content plugins ([Hypermatic CopyDoc placeholders](https://docs.hypermatic.com/copydoc/library/placeholders)). One author for the content, the brace convention an inference.

**How**
- [moderate] **An agent copies what it is shown.** Figma tells its agent to adapt an existing screen (blog, above), and Anthropic asks for real examples because "a finished landing page … tells Claude more about your brand's feel than a color palette alone" (Claude Design setup, above).
- [weak] **What it copies is the example's decisions, not its words.** A toolkit trial on 8 December 2026 gave Sonnet one example list screen (header, toolbar, a table of three rows with status chips) and asked for a different screen, an expense list, from the same imports, three runs per example. From "Label" and lorem ipsum, no run copied the placeholder text. A chip's `feedback` prop was used in every run whose example showed it, placeholder or not, and in none whose example left it out. An empty value was kept in every run from the example with real rows, one of them empty, and in none from the placeholder one. So the example's props and edge cases travel; a placeholder example drops the edge cases real content would have shown. One model, one screen, nine runs: a direction, not a measure.
- [weak] **Placeholder text hides problems.** It runs shorter than real content, so wrapping and truncation fail later, and reviewers react to the wrong thing; one author, whose summary says only that placeholders cause problems where real content differs ([NN/g, fake copy in UI prototypes](https://www.nngroup.com/videos/fake-copy/)).
- [weak] **Code picks up the data too.** Realistic rows in an example become the prototype's fixtures, and the long and empty values become its edge cases. A machine value left plausible (`14 Jan 2026`) can be committed as a hard-coded string; a brace (`{{date}}`) cannot pass unnoticed, since Code Connect passes the default into the snippet ([Code Connect for React](https://developers.figma.com/docs/code-connect/react/)).
- [weak] **Mixed.** The shell component stays content-free (its slot is empty); the examples carry the content. Sample data per slot is the examples' job, not the template's.

**Cases**
- A table example reads "Label" in every header and "Lorem ipsum" in every cell; the agent's expense list has sensible headers and no empty row. Fill the example with real rows, one long and one empty, and the prototypes composed from it keep the empty case.

**Check**
- *Script:* could flag text nodes on the examples page matching `lorem`, `Label`, `Text` or `Title` as their whole content.
- *Judgement:* Would a reviewer believe the example is a real screen of the product?

**Sources:** Figma and Anthropic vendor guidance; Nielsen Norman Group on placeholder copy. No published study measures what an agent carries from an example's content; the toolkit's nine-run trial is described above well enough to rerun.

## Feedback on a prototype

**What good looks like**
- [moderate] A person gives feedback where they look at the design: a comment on the layer. The next run reads it before composing anything new, and handles it once.
- [moderate] Each correction lands at the lowest level that holds it. A one-off is fixed on the frame. A decision about the product becomes a dated project ruling with its why and who decided. A rule for every project waits for evidence it is not a one-off, such as the same correction in a second project, and a person's yes.
- [moderate] A ruling, once made, is applied and never asked again. The rule set stays small: a new ruling replaces the one it contradicts, and one that is outdated or redundant is retired by a person.

**How**
- [moderate] Shipping agents agree on the store and differ on the channel. Feedback arrives in chat or comments, and it is shared and durable when it is written to a plain-text rules file loaded on every run: Figma Make's `guidelines/Guidelines.md` ("multiple short guidelines files are better than a few large files", [Figma Help](https://help.figma.com/hc/articles/43602393097239)), Cursor's rules ("under 500 lines", [Cursor](https://cursor.com/docs/context/rules)), Copilot's instruction files ([GitHub](https://docs.github.com/en/copilot/how-tos/configure-custom-instructions/add-repository-instructions)), Claude Code's CLAUDE.md, where contradictory instructions are followed arbitrarily ([Claude Code](https://code.claude.com/docs/en/memory)). Windsurf keeps its own memories local and says to write anything lasting as a rule ([Windsurf](https://docs.windsurf.com/windsurf/cascade/memories)); Devin suggests what to remember from feedback, and a person edits or dismisses each suggestion before it is kept ([Devin](https://docs.devin.ai/product-guides/knowledge)).
- [moderate] Memory that only grows can make an agent worse. ExpeL keeps its insights with add, edit, upvote and downvote, and removes one whose count reaches zero ([Zhao et al., 2024](https://arxiv.org/html/2308.10144v3)); agents copy whatever stored experience looks like the task at hand, so a flawed record spreads, and storing everything did worst while selective deletion helped ([Xiong et al., 2025](https://arxiv.org/abs/2505.16067)).
- [moderate] Which level a correction belongs to is the design system's oldest question: Brad Frost's governance process asks whether new work is a one-off "snowflake" or part of the system, and only system work goes to the system's backlog and changelog ([Frost, 2019](https://bradfrost.com/blog/post/a-design-system-governance-process/)). A decision is kept with its rationale, as a design system decision record ([Thoughtworks Radar, 2023](https://www.thoughtworks.com/radar/techniques/design-system-decision-records)).
- [moderate] Figma's comments API returns each comment's layer (`client_meta.node_id`), its thread (`parent_id`) and `resolved_at`, and takes replies and reactions; it has no call to resolve a comment ([Figma](https://developers.figma.com/docs/rest-api/comments-types/), [endpoints](https://developers.figma.com/docs/rest-api/comments-endpoints/)), so a reply is what an agent can leave to mark a thread handled.
- [strong] Error analysis reads notes and lets the kinds emerge (open, then axial coding), at least 100 traces, until new ones stop revealing failure modes, and 20 to 50 outputs reviewed by hand after any significant change ([Husain](https://hamel.dev/blog/posts/evals-faq/)); 20 to 50 tasks drawn from real failures make a good first eval set ([Anthropic, 2026](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)); and criteria drift as people judge outputs ([Shankar et al., 2024](https://arxiv.org/abs/2404.12272)). A reading of ten is a first look, not a count.
- [moderate] A rule is pruned when it contradicts another, is outdated or is redundant ([Claude Code](https://code.claude.com/docs/en/memory)), and an eval check is retired only once it always passes ([Husain](https://hamel.dev/blog/posts/evals-faq/)); no source found retires a rule for going unused over a few runs.
- [weak] A product file need not be written from nothing: Claude Code's `/init` drafts its memory file from the codebase, and in its newer, opt-in form fills gaps with follow-up questions and presents a reviewable proposal before writing any files ([Claude Code](https://code.claude.com/docs/en/memory)); Devin lets a person edit or dismiss each suggested item before it is kept ([Devin](https://docs.devin.ai/product-guides/knowledge)).
- [moderate] A correction that recurs becomes a test: "converting user-reported failures into test cases ensures your suite reflects actual usage" ([Anthropic, 2026](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)). Write checks "for errors you discovered, not errors you imagine", and every so often sort the corrections into kinds and work on the largest kind, not the latest comment ([Husain](https://hamel.dev/blog/posts/evals-faq/)).

**Cases**
- A designer answers a question the agent left on a Sort button: keep the toolbar sort. The next run records it as a project ruling, replies where it went, and from then on applies it with no comment. The question is never asked again.
- A comment asks for "New employee" as the dialog title. It is fixed on that frame and on every composed frame of the flow that shows the same dialog; if it is the product's term everywhere, it is a decision in `decisions.md` (or the context document's §6 where there is none) instead.

**Check**
- *Script:* figma-prototype's `scripts/figma-feedback.mjs` lists the open threads, unresolved with a person's message last, logs each handled one with a note and lists the notes for a reading every ten (`kinds`); the receipt names the decisions each frame applied, and the Figma eval scores a run that drops one.
- *Judgement:* Was each correction filed at the lowest level that holds it, and did any ruling contradict an older one left in place?

**Sources:** vendor documentation for the stores; two peer-reviewed or preprint studies on agent memory; practitioners (Frost, Husain) and Anthropic's engineering guidance for routing and evals. None measures a design agent learning from design comments; the loop here is assembled from them, unproven as a whole.

## Where a project's knowledge lives

**What good looks like**
- [moderate] An agent designing a screen reads a short account of the product first: what it does, who uses it, its words and its flows, and the decisions already made about it. It is separate from the library's conventions, which it does not need, and from general design guidance, which is shared.
- [weak] Each kind of knowledge has one home and one owner, and a correction moves only as far up as it holds: a frame, the product, the library, or every project.

**How**
- [moderate] Vendors keep product context apart from rules and keep both short. Lovable's project knowledge lists what the application does, user personas, domain terminology and architecture decisions, up to 10,000 characters ([Lovable](https://docs.lovable.dev/features/knowledge)); Figma Make's guidelines open with the product's character and link out to detailed files ([Figma Help](https://help.figma.com/hc/articles/43602393097239)); Linear gives agents workspace and team guidance that can point at documents ([Linear](https://linear.app/docs/agents-in-linear)).
- [moderate] Size matters because the file is loaded every run. Claude Code's guidance is to target under 200 lines, since longer files reduce adherence ([Claude Code](https://code.claude.com/docs/en/memory)); Cursor's is rules under 500 lines, split when larger ([Cursor](https://cursor.com/docs/context/rules)); Anthropic's is the smallest set of high-signal tokens ([Anthropic](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)). Chroma reports models growing less reliable as input lengthens ([Chroma](https://www.trychroma.com/research/context-rot); read from summaries only, unchecked).
- [weak] A product's words are one vocabulary for users and builders, Evans' ubiquitous language ([Fowler](https://martinfowler.com/bliki/UbiquitousLanguage.html)): a comment that settles a word changes the glossary, not only the screen.
- [weak] A decision is recorded with its context and consequences, and a reversed one is marked superseded, never deleted ([Nygard, 2011](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions)).
- [weak] An option that was rejected is recorded with its reason, so an agent researching best practice does not propose it again; in a project it is a decision like any other, logged where its decisions go (the Check below). Groos keeps a "Ruled out" list in each component's document for this, apart from the requirements, and logs a decision only if "someone could plausibly propose the opposite" ([Groos, 2026](https://www.designsystemscollective.com/probabilistic-isnt-a-dirty-word); eight months in production, with only anecdotal evidence, by her own account).

**Cases**
- A project's context document grew to 763 lines about its library and said nothing about its users, domain or flows; a prototype run read all of it and still did not know what the product was. The product went to a file of its own, beside it.

**Check**
- *Judgement:* Did the run read the product file first, or draft one from evidence with a source per line and the user's yes; is it under 200 lines; does every decision the run recorded go to `decisions.md` (or the context document's §6 where there is none) beside the context document and name who made it?

**Sources:** vendor documentation (Lovable, Figma, Linear, Claude Code, Cursor, Anthropic); Fowler and Nygard for vocabulary and decision records; Groos is a practitioner. No study measures whether product context improves a design agent's screens; the case rests on vendor practice and the general findings on context length.

## From prototype to pull request

**What good looks like**
- [weak] The prototype lives on a branch that is never merged. If an idea is accepted, it is rebuilt on a feature branch from the same components, with real data and its loading, error and empty states. The pull request is opened from there.
- [weak] The pull request passes the same gates as any other code. A person approves it, because a green build is not a yes.

**How**
- [moderate] The gates: tests, accessibility, responsiveness, a check that every component used is a real one, and performance (Vallaure, as above). For the "real component" check, lint rules that ban raw elements and values do the work. Atlassian's `@atlaskit/eslint-plugin-design-system` has `no-html-button`, `no-html-anchor` and the rest of that family, plus `ensure-design-token-usage` ([Atlassian](https://atlassian.design/components/eslint-plugin-design-system/ensure-design-token-usage)). Primer's stylelint has `primer/colors`, `primer/spacing` and `primer/typography` ([primer/stylelint-config](https://github.com/primer/stylelint-config)). An adoption scanner such as [react-scanner](https://github.com/moroshko/react-scanner) counts what the change imports.
- [moderate] Prototype code is not production code. GOV.UK: "The code in a prototype does not need to meet the same standards as production code", "Do not just copy prototype code into production", and its kit must not be used "to make live services" ([GOV.UK Service Manual, making prototypes](https://www.gov.uk/service-manual/design/making-prototypes)).
- [moderate] Each hosted tool documents its own route to code. v0 pushes to a branch of a connected repository and opens a pull request, with required reviews done in GitHub ([v0 GitHub](https://v0.app/docs/github)); Lovable syncs both ways with one branch ([Lovable GitHub](https://docs.lovable.dev/integrations/github)); Figma Make pushes one way to a repository it creates, and edits made in GitHub "will be overwritten next time you push" ([Figma Help](https://help.figma.com/hc/en-us/articles/35463818346647)); a Claude artifact is one self-contained page that loads scripts only from public CDNs ([Claude Code artifacts](https://code.claude.com/docs/en/artifacts)).
- [weak] So a prototype built from a private package lives in a repository, and an artifact can only show it; whichever tool made it, what is promoted is the idea, rebuilt on a feature branch.
- [weak] No vendor states who owns a prototype; it is whoever owns the place it lives (the chat, the workspace, the file, the artifact). Throwing it away is deleting or archiving that place.
- [weak] The rebuild is cheap when the prototype was made from the real parts: the feature branch keeps the composition and adds state and data. Brad Frost's `storybook-to-product` skill takes a Storybook page to a pull request ([bradfrost/skills](https://github.com/bradfrost/skills)).

**Cases**
- A prototype route is added to an app that deploys `main` straight to production. Merging it ships it. Keep prototypes as stories or on an unmerged branch.
- A review step written only in a skill's prose is a request, not a gate. Salesforce's `design-systems-slds-validate` skill pairs its linter with a "required manual review gate" that nothing enforces: the agent decides whether to run it ([skill](https://github.com/forcedotcom/sf-skills/blob/main/skills/design-systems-slds-validate/SKILL.md)). A step that must happen is a check that fails, or a hook that refuses.
- The prototype was green on every check and still did the wrong thing for the ticket. An optional AI review that reads the change against the ticket helps, but a person still decides.

**Accessibility**
- [weak] The feature branch runs the project's accessibility checks. A prototype that passed them in Storybook has passed them on fixtures only.

**Check**
- *Script:* CI on the feature branch, plus the lint rules above.
- *Judgement:* Was the pull request built on the feature branch, or merged from the prototype branch?

**Sources:** Vallaure is commentary. Atlassian, Primer, react-scanner and Salesforce's skill are the tools' own docs. The unmerged prototype branch and the rebuild follow Vallaure's four-step handoff: prototype on a design branch, rebuild on a feature branch, run CI, a person approves.
