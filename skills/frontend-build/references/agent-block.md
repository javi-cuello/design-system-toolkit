# The design-system block in a project's agent instructions

A product's agent reads `AGENTS.md` or `CLAUDE.md` in every session. It opens a skill or a server only when it thinks of it. So the file names the system, its server and its Markdown pages.

How other systems reach a product's agent, with the sources, is in `knowledge/code/agent-delivery.md` of the toolkit.

## The block

Write it into the file the project already uses, once, between its two markers:

```md
<!-- design-system:start — written by frontend-build; edit the facts at their source, not here -->
This product's interface is built from <system name>. Before writing or changing interface code, look there for the component and the token.
- Rules and decisions: <path to the context document>
- Server: `<name of the MCP server entry>`. Ask `search`, then `get_component`, then `validate` on what you wrote.
- Pages as Markdown: <address of the site's llms.txt, or the folder shipped in this repository>
<!-- design-system:end -->
```

## Rules

- **Each line is a fact you read.** The name comes from the context document, and the server from the project's own MCP settings. The pages come from the site or the folder. Open the document and the pages before naming them. A server you did not see answer is still named, and the report says it was not tried.
- **A line whose fact is missing is left out**, and the report names it as a gap. Never write an address that is not there.
- **Replace only what is between the markers.** What the project wrote around them is its own. With no block yet, add it at the end.
- **No component list and no token values.** They go stale, and the server and the pages hold them.
- **Where the project's installed version matters**, name the pages of that version.
