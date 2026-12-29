# Tools

The code every project shares, one copy each. Some are services that take a Figma snapshot and serve a project's docs and audit. Others are engines a project's own `bin/` scripts call: token build, parity and checks. A project never keeps a copy of anything here; it calls it, so a fix reaches every project at once. Each folder's README says how to run it.

## In the order a design travels through them

| Tool | What it does | Runs as |
|---|---|---|
| [snapshot](snapshot/README.md) | Receives a snapshot from the Figma plugin and stores it in the project it belongs to. Every tool finds a project and its files through `projects.cjs`. | a local service (launchd), port 9317 |
| [component-contract](component-contract/README.md) | Derives what each component means (its props, parts and states) from the stored drawing. | a library the snapshot and parity call |
| [round-trip](round-trip/README.md) | Carries a component between Figma, React, a web component and its contract, and back unchanged. Stage 0: its tests only, so far. | `node tools/round-trip/exit.mjs` |
| [contract-editor](contract-editor/README.md) | A page for writing a component's contract before it is drawn or built, prop by prop, with what it will cost. | a local page, `serve.mjs`, port 9250 |
| [tokens](tokens/README.md) | Turns the snapshot's tokens into DTCG files, then CSS and Sass, and checks a project's are current. | a CLI each project's `bin/tokens` calls |
| [docs-site](docs-site/README.md) | Builds a project's documentation site from its snapshot (Astro). | built by the figma-audit service; `bin/deploy` publishes it |
| [figma-audit](figma-audit/README.md) | Serves a project's docs site locally with its audit dashboard, drives Figma through the Desktop Bridge plugin, and rebuilds the site when anything changes. | a local service (launchd), one port per project in 9223–9232 |
| [service](service/README.md) | The toolkit's one login item: runs the snapshot router and the figma-audit service, restarts either when it stops, and runs the daily review where installed. | a local service (launchd), `com.toolkit` |
| [system-mcp](system-mcp/README.md) | An MCP server that gives an agent one project's design system: components, contracts, tokens, guidance, and a check of the code it wrote. | registered in Claude's config |
| [parity](parity/README.md) | Measures rendered components against their Figma spec, in a headless Chrome. | a CLI each project's `bin/parity` calls |
| [css-lint](css-lint/README.md) | Checks a project's stylesheets against the code standard (tokens over literals, component boundaries). | a gate in project-check |
| [ui-check](ui-check/README.md) | Checks rendered pages against the design standard and axe-core's WCAG rules. | a CLI, and the frontend-build skill |
| [component-validator](component-validator/README.md) | What a code target (web, iOS, Android) cannot draw as a component is designed, from its stored tree. | a library project-check, the docs site and the dashboard call, and the component-validator skill |
| [project-check](project-check/README.md) | Every toolkit gate a project is held to, in one command, and the push hook that runs it. | each project's `bin/check` and pre-push hook |

## Keeping the toolkit itself in shape

| Tool | What it does |
|---|---|
| [toolkit-check](toolkit-check/README.md) | The toolkit's own checks and upkeep: standards, owned jobs, READMEs, the closing pass. |
| [claude-hooks](claude-hooks/README.md) | Claude Code hooks that make a session follow the working loop. |
| [memory-check](memory-check/README.md) | Holds every Claude Code memory folder to one shape (toolkit-standard §D 25), and lists and prunes a folder's stale side sessions for `/checkout --prune`. |
| [skill-evals](skill-evals/README.md) | Runs an agent on a project's tasks and grades what it built by the project's own gates. |
| [shared](shared/README.md) | Small libraries more than one tool imports. |

## Requirements

Node, pnpm and Chrome, at the versions [setup](../docs/setup.md) names. Two folders have dependencies, `docs-site/` and `system-mcp/`: run `pnpm install` there once. The `tokens/` folder pins Style Dictionary only for its own suites, since a project installs its own. Where a project lives is one rule: `~/Projects/<label>/figma-design-system/` ([setup](../docs/setup.md#a-projects-home)).
