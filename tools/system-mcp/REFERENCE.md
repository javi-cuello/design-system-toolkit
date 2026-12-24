# System MCP server reference

Detail moved from [README.md](README.md).

## Tools

What each tool returns, in full.

| Tool | What it returns |
|---|---|
| `overview` | project, snapshot, every component with a one-line summary and open findings, token collections, change-log and audit totals; in `snapshot`, the project commit the data was built from, or why there is none, and its hash |
| `search` | components by name or guidance text, tokens and styles by name |
| `get_contract` | a component's contract: props, anatomy and what each value changes, every value a token — what to read before writing its markup |
| `validate` | generated code checked, and whose contract the props were held to, or why none. See the list below. |
| `get_component` | one page in full: sets, properties, guidance, implementation notes, change log, findings |
| `get_tokens` | collections, or one collection's variables per mode (filterable) |
| `get_changes` | the change log, newest first, by component or date: how many entries match, and the first `limit` of them |
| `get_audit` | open (or all) findings and 0–100 component scores, by component, and recent runs with their cost |
| `get_project_knowledge` | what the project decided and how it designs. See the list below. |
| `get_screen_recipe` | how this project builds a screen, from its stored screens. See the list below. |
| `list_pages` | the pages the site's `llms.txt` lists and its links reach, with what could not be read; in a folder without the site's HTML, its `index.md` files |
| `read_page` | any page as Markdown, as a reader sees it, by `page-text.mjs`, which also writes the site's `.md` pages — foundations, components, tracker, changes |

`validate` checks generated code for:

- raw colours, and the token that holds each;
- token names the library lacks;
- prop values the contract does not have;
- raw HTML elements the library has a component for (`<button>` where it has Button);
- library components defined in the code (a copy);
- given `from`, library components imported from anywhere else.

A tool that takes a component's name takes its slug, page title or set name, also as code writes it (`TextInput` for "Text input"). `search` finds that spelling too. When several hold the name, it says which, each with its `folder:<name>`, and that is the name to ask by.

`get_project_knowledge` reads `api/knowledge.json` (`tools/shared/project-knowledge.cjs`). It returns:

- its product file;
- its live decisions from `decisions.md`, with scope and the two optional columns;
- its guidance pages.

It answers by part, scope or topic. Each part may be absent; a site built before it answers with a note.

`get_screen_recipe` reads `api/screens.json` (`tools/snapshot/recipes.cjs`). It returns:

- screen templates, with the code file each starts from;
- shells and their overlays;
- repeated regions and slots, with their spacing tokens;
- what varies;
- each screen type's states.

It answers by section or region path. A site built before it answers with a note.

## From a folder

`DOCS_DIR` is a folder on disk, read with no port opened and no site running.

- It holds the built site, or only a copy of its `api/`, with the pages' `index.md` files where the copy has them.
- With neither `DOCS_URL` nor `DOCS_DIR` set, or both, the server stops and says so.
- A file that is not in the folder is an error naming its path. No path reads outside the folder, by `..` or by a link.
- A project that ships such a copy beside its code names it in `check.agentCopy`. [Project-check](../project-check/REFERENCE.md#the-gates) fails when it is stale.

## validate.mjs

- `--from` names where the system's components are imported from (`@/design-system/`, which also passes the `@/design-system` barrel). Without it, imports are not read.
- `import * as` and `import type` are not read.
- A framework part sharing a library name (`Link` from `next/link`) is listed in `--from` to pass.
- The system's own files are not what it checks.
- `--api` reads a built site's files with no service running, and `--json` answers the findings as data, each with its file. Project-check's `validate` gate runs it so over the code a push changes.

## Test fixture

`test-server.mjs` holds every tool's exact answer over `fixtures/site/`, a committed stand-in of what the docs site writes (`api/` and four pages).

- Its `api/screens.json` is `recipes.cjs`'s `derive` over `fixtures/screens.json`.
- Its `api/knowledge.json` is `tools/shared/project-knowledge.cjs`'s `read` of `fixtures/project/`.
- The test fails when either parts from its source: regenerate it.
- The hash in its `api/index.json` is `apiHash` (`tools/docs-site/agent-copy.mjs`) over the folder; `tools/docs-site/test-agent-copy.mjs` fails with the right one when it parts.
- Both tests serve a folder with `serve-folder.mjs`.
- A change to what the docs site's API writes (`tools/docs-site/src/pages/api/`) moves the fixture with it.
