# Skills

Agent skills for design-system work. Each folder teaches an AI agent one job, such as auditing a Figma library, exporting its tokens or keeping code equal to the design.

A skill is a folder with these files:

- `SKILL.md`: its instructions, and its README;
- `CHANGELOG.md`;
- `tests/cases.md`: what was verified, and how;
- `scripts/` and `references/`, where it needs them.

## Install

From the repo root, link every skill into each agent's skills folder:

```sh
./install.sh            # links skills/ into ~/.claude/skills, ~/.copilot/skills and ~/.agents/skills
```

The skills follow the Agent Skills format. Claude Code, GitHub Copilot (VS Code and CLI), Codex and Gemini CLI each load one when a task matches its `description`. The repo stays the live source. To use one in a chat app, upload its folder zipped where the app accepts skills (claude.ai: Settings → Capabilities → Skills). A skill that works on a project reads that project's context document (`~/Projects/<label>/figma-design-system/design-system-context.md`); without one it runs discovery and asks.

## The skills

| Skill | What it does |
|---|---|
| **Figma libraries: audit and fix** | |
| [figma-project-audit](figma-project-audit/SKILL.md) | Runs a project's whole Figma audit by sequencing the audit skills below into one record and one dashboard. |
| [figma-components-audit](figma-components-audit/SKILL.md) | Audits components in a library file: tokens, naming, auto-layout, variants, states, accessibility, descriptions, and right-to-left readiness where the project ships Arabic. |
| [figma-foundations-audit](figma-foundations-audit/SKILL.md) | Audits a library file as a whole: page order, names that collide, separators, part naming. |
| [figma-screens-audit](figma-screens-audit/SKILL.md) | Audits a product file's screens: detaches, hand-drawn layers, unbound values, changes no property allows, and component use against descriptions. |
| [figma-screens-repair](figma-screens-repair/SKILL.md) | Repairs a product file's screens in place from the audit's findings. It reverts every change no property allows and reports it, or moves the screens to another library (`--to-library`). With `--relink`, a value, text, part or detached frame off the library gets its one exact match. |
| [figma-variable-audit](figma-variable-audit/SKILL.md) | Checks that the variables and styles a file uses still exist in its source library. |
| [component-validator](component-validator/SKILL.md) | Says what a target platform (web, iOS, Android) cannot build as drawn, before anyone builds it. |
| [figma-file-diff](figma-file-diff/SKILL.md) | Compares two Figma files: variables, styles, component API and layer trees. |
| **Figma libraries: document** | |
| [figma-component-pass](figma-component-pass/SKILL.md) | Runs the audit, properties table and descriptions on one component, in order. |
| [figma-component-descriptions](figma-component-descriptions/SKILL.md) | Writes and applies component descriptions in the house structure. |
| [figma-properties-table](figma-properties-table/SKILL.md) | Inserts a Properties table documenting every axis, boolean, swap and slot. |
| [figma-prose-spacing](figma-prose-spacing/SKILL.md) | Sets each prose block's space-above variant (e.g. After) from the element above it, from the project's settings. |
| [figma-doc-generator](figma-doc-generator/SKILL.md) | Generates documentation pages that mirror variable collections, effects and text styles. |
| [figma-tokens-examples](figma-tokens-examples/SKILL.md) | Builds or repairs the tokens-mapping example tables on a page. |
| [figma-contrast-matrix](figma-contrast-matrix/SKILL.md) | Fills a WCAG contrast-ratio grid between colour-scale steps. |
| [figma-context-capture](figma-context-capture/SKILL.md) | Reads a library's conventions into the project's context document, which every other skill reads. Also keeps the project's other documents: the product file, its decisions and guidance pages. |
| **Tokens and colour** | |
| [oklch-color-scale-system](oklch-color-scale-system/SKILL.md) | Generates perceptually even 12-step OKLCH colour scales, light and dark. |
| [type-scale](type-scale/SKILL.md) | Generates a type scale (sizes, line heights, weights, tracking, names, a phone mode), asking the project's choices first. |
| **Code** | |
| [frontend-build](frontend-build/SKILL.md) | Builds and audits an interface against the design and code standards. |
| [figma-prototype](figma-prototype/SKILL.md) | Composes a screen or flow in Figma from the library for a designer to continue, and routes the feedback on it. |
| [design-code-parity](design-code-parity/SKILL.md) | Keeps a coded design system measurably equal to its Figma source. |
| [kirby-cms](kirby-cms/SKILL.md) | A working reference for building sites on Kirby CMS 5. |
| [figma-plugin-creator](figma-plugin-creator/SKILL.md) | Scaffolds Figma plugins and checks them against the plugin standard. |
| **Research, writing and routing** | |
| [design-system-research](design-system-research/SKILL.md) | Researches how real design systems handle a topic, from primary sources. |
| [humanizer](humanizer/SKILL.md) | Removes the signs of AI-generated writing from a text. |
| [ds-model-routing](ds-model-routing/SKILL.md) | Advises which Claude model and effort suit a design-system task. |
| **Sessions** | |
| [checkin](checkin/SKILL.md) | The start of a session, the counterpart of `/checkout`. Reads the project's memory, checks it against the repo, and gives each thread's next step. Read-only. Run by typing `/checkin`; `/checkin <topic>` narrows it to one thread. |
| [checkout](checkout/SKILL.md) | The housekeeping when a session ends, over that session only: closes its work, folds it into the project's one memory, settles its plan. Run by typing `/checkout`; `--prune` also folds and prunes the project's stale side sessions. |

## Writing or changing a skill

[skill-standard](../standards/skill-standard.md) says what a skill must be before it is committed. In short:

- a version and a history line in the same commit;
- its cases walked;
- no other skill's files read. A toolkit tool, standard or knowledge page it names by repo path is fine: `bin/get` brings it;
- no project's data.

Run `bin/check` from the repo root to check what a script can see.
