# Setting up the whole toolkit

Everything on one machine: the skills in your AI agent, the services, and a first project. The steps use Claude Code; [another agent](#another-agent) says what changes for Copilot, Codex or Gemini CLI. For one tool alone, see [the root README](../README.md#getting-started); the words used here are in [how-it-fits.md](how-it-fits.md#words-used-here).

**You need:**
- a Mac (the services install as launchd agents; on Linux, run them by hand);
- Node 22.12 or later (22.23.4 for the docs site, Astro's floor) ([nodejs.org](https://nodejs.org), or `brew install node`), pnpm 12 (`brew install pnpm` or `npm install -g pnpm@12`; Node 25 and later no longer ship corepack), [Google Chrome](https://www.google.com/chrome/) (or `CHROME=/path/to/chrome` for another Chromium), and python3 (the Xcode Command Line Tools provide it: `xcode-select --install`);
- the Figma desktop app;
- an AI agent (Claude Code, Copilot, Codex or Gemini CLI) with the [figma-console MCP server](https://github.com/southleft/figma-console-mcp) and its Desktop Bridge plugin, for the skills that read or change a Figma file (at the version [its package.json](../tools/shared/figma-console/package.json) pins, which Dependabot raises). Text edits go through it, not through Figma's own cloud MCP (`use_figma`): the cloud one loads only Figma's hosted fonts, so a library set in a font installed only on your machine (Inter Display, here) fails its first text edit with "font family does not exist" (seen 2026-11-01);
- optionally, an Anthropic API key in `~/.figma-dashboard-key`, put there by `bin/set-key audit` on macOS, or an OpenAI one by `bin/set-key audit-openai` (for the audit page's chat and judgement pass; see [tools/figma-audit](../tools/figma-audit/README.md)) and a Cloudflare account with `npx wrangler login --device` (to publish a docs site).

1. **Clone and install.** Projects are found beside the toolkit, in the folder that holds its checkout (`TOOLKIT_PROJECTS_ROOT` points elsewhere), so put it where your projects will live. These steps use `~/Projects`:

   ```sh
   git clone https://github.com/javi-cuello/design-system-toolkit.git ~/Projects/toolkit && cd ~/Projects/toolkit
   (cd tools/docs-site && pnpm install --frozen-lockfile)  # the docs site's engine
   (cd tools/tokens && pnpm install --frozen-lockfile)     # the Style Dictionary the token suites run through
   ./install.sh                            # checks the repo, links the skills into each agent's folder, installs the services and the push hook
   ```

   `install.sh` runs the standards guard first and stops on its errors; `SKIP_CHECKS=1 ./install.sh` links anyway, and `SKIP_SERVICES=1` leaves the services alone; The services run under one login item, `com.toolkit` ([tools/service](../tools/service/README.md)). `REVIEW=on ./install.sh` adds the daily periodic review (`bin/review`, `review.log` and `.err`), which spends API credit and is the maintainer's to opt into; a later run keeps it. Each service logs to `~/Library/Logs/toolkit/` (`figma-snapshot.log` and `.err`, `figma-audit.log` and `.err`, the supervisor's own `toolkit.log` and `.err`). Then `bin/check` checks the whole toolkit (minutes, not seconds), or `bin/check --quick` for the standards and scanners alone, in about two minutes.

2. **Connect your agent to Figma.** Follow the figma-console MCP's setup (register the server with a Figma access token, import its Desktop Bridge plugin in Figma), then import this repo's snapshot plugin: **Plugins → Development → Import plugin from manifest…** → `plugins/design-system-snapshot/manifest.json`. Two sessions at once each take a bridge port in 9223–9232, and the plugin connects over `::1`: set `FIGMA_WS_HOST: "::1"` in the server's entry (in Claude Code, `~/.claude.json`, taking effect on `/mcp` reconnect; another agent, on restart), and stop another session's bridge only with its owner's go.

3. **Set up a project.** Create `~/Projects/<label>/figma-design-system/`, open the library in Figma with the Desktop Bridge running, and ask Claude Code to "capture the context of this Figma library into ~/Projects/<label>/figma-design-system" ([figma-context-capture](../skills/figma-context-capture/SKILL.md)). The document it writes needs three blocks, all in [the template](../skills/figma-context-capture/assets/context-template.md):
   - `project`: a display name, and a `port` in 9223–9232 that no other project uses, counting down from 9232 (the Figma MCP takes ports from 9223 up). The port is optional in the template, but without it the audit service does not serve the project, so step 5 has no site;
   - `snapshot-routing`: the library's Figma file key, the part after `/design/` in its URL;
   - `audit-settings`: per library, the collection and axis names it uses and what its code is built as, which the audit reads.

   What each block holds, and the optional ones (`naming-preferences` among them), is said beside it in the template.

4. **Take a snapshot.** In the library file, run **Plugins → Development → Design system snapshot**. The first time, the window asks for this machine's pairing code: run `node tools/snapshot/pairing.cjs` and paste what it prints. The router finds the project by the file key in `snapshot-routing` and stores the snapshot in the project's folder, and everything built from it follows.

5. **Open the docs site** at `http://<label>.localhost:9220/`, which starts the project's dashboard (it builds within a minute). To audit: with the dashboard open, open Figma, run the Desktop Bridge plugin in the library, and press **Audit** on the site's Audits page ([tools/figma-audit](../tools/figma-audit/README.md)).

**If the project has a code repo**, connect it so its tokens, checks and parity run from the toolkit: `node tools/project-check/init.mjs --repo ~/Projects/<label>` writes the files and hook, then lists the gates and decisions still open ([Connect a code repo](../tools/project-check/README.md#connect-a-code-repo)). Then publish the docs site with `bin/deploy`, or ask your agent to use any [skill](../skills/README.md).

## Another agent

The skills follow the Agent Skills format, and `install.sh` links them into each of these agents' folders. A skill with a `**Host:**` line (checkin, checkout, ds-model-routing) goes into Claude Code's only. Each agent registers the figma-console MCP server in its own file:

| Agent | Skills folder | MCP servers in |
|---|---|---|
| Claude Code | `~/.claude/skills` | `~/.claude.json`, `mcpServers` |
| GitHub Copilot (VS Code, CLI) | `~/.copilot/skills` | `~/.copilot/mcp-config.json`, `mcpServers` |
| Codex | `~/.agents/skills` | `~/.codex/config.toml`, `[mcp_servers.<name>]` |
| Gemini CLI | `~/.agents/skills` | `~/.gemini/settings.json`, `mcpServers` |

In a JSON file, the entry is the same for each. `<version>` is the one [tools/shared/figma-console/package.json](../tools/shared/figma-console/package.json) pins: the server holds your Figma token, so it never runs as `@latest`. Copilot's also takes a `type` (`"stdio"` in VS Code's reference, `"local"` in GitHub's) and `"tools": ["*"]`:

```json
"figma-console": {
  "command": "npx",
  "args": ["-y", "figma-console-mcp@<version>"],
  "env": { "FIGMA_ACCESS_TOKEN": "<token>", "FIGMA_WS_HOST": "::1" }
}
```

In Codex's TOML:

```toml
[mcp_servers.figma-console]
command = "npx"
args = ["-y", "figma-console-mcp@<version>"]

[mcp_servers.figma-console.env]
FIGMA_ACCESS_TOKEN = "<token>"
FIGMA_WS_HOST = "::1"
```

The project's [system MCP server](../tools/system-mcp/README.md) is registered the same way, with its own command and `DOCS_URL`, or `DOCS_DIR` for a built folder. Copilot CLI reads both skills folders, so it meets each skill twice, as two links to one folder. Cursor is not listed: its documentation could not be read to confirm its folders. Sources: GitHub's Copilot docs, VS Code's agent skills and MCP references, OpenAI's Codex docs, and Gemini CLI's docs.

*Open:* Copilot, Codex and Gemini CLI have not been tried with these steps on a real machine. None is installed on the maintainer's machines (2026-12-16), so the folders and entries above follow each vendor's pages only.

## A second machine

The repos carry the toolkit and every project. The reports log and each project's Claude Code memory live outside them, so `bin/state` shares them through one private git repo, `~/Projects/toolkit-state`. Both machines can then work: each session pulls it at its start and pushes what it changed at its end, in the background. The plans folder (`plans/` in it, toolkit-standard §D 28) is shared the same way; a session's own plan and gates stay on the machine whose session made them.

1. **Once, on the first machine:** make an empty private repo for the state (`gh repo create toolkit-state --private`), then `bin/state init <its url>`, with no agent session open. It moves the reports log and each project's memory into the repo, links them back, and lists each project's remote.
2. **On the new machine:** follow [the steps above](#setting-up-the-whole-toolkit) (1 and 2), then `bin/state init <the same url>`, `bin/state clone` (every listed project, beside the toolkit) and `bin/state link` (their memory).
3. **Keys:** `bin/set-key <name>` for each key in `~/.config/keys/keys.conf`, copied from its provider, never through a chat; or the folder `~/.config/keys` copied from the first machine, then `bin/set-key <name> --again` for each, which puts each where its readers look. The snapshot router's pairing code is per machine: run `node tools/snapshot/pairing.cjs` and paste it into the snapshot plugin once.
4. **Claude Code:** register the session hooks ([tools/claude-hooks](../tools/claude-hooks/README.md#install)); without them a session there neither syncs nor meets the gates. `bin/set-key figma --again` prints the command that registers figma-console where it is missing; its Desktop Bridge plugin is imported in Figma from `~/.figma-console-mcp/plugin/manifest.json` once a session has started it. Your own rules and settings in `~/.claude` (CLAUDE.md, settings.json) are yours, not the toolkit's, and are not shared: copy them, and git's `user.name` and `user.email`, or every commit made there is signed with the machine's own name.
5. **What stays per machine:** a plan, its gates, and a round-trip root outside the projects folder (`~/.toolkit/round-trip-roots` and the folder it names). Work moving to the other machine takes them along: `~/.claude/toolkit-state/toolkit-plan-<session>.md` and `toolkit-gates-<session>.json`, the root's folder and its line. A copy between the machines goes over ssh: Remote Login on the receiving Mac (System Settings › General › Sharing), and Local Network access for the terminal on the sending one (Privacy & Security › Local Network).
6. **A machine with no screen or keyboard,** reached only over Tailscale: install Tailscale's open-source `tailscaled` (the Homebrew formula, `brew install tailscale`, then `sudo brew services start tailscale`), the only one of its [macOS variants](https://tailscale.com/docs/concepts/macos-variants) that runs before login, so a reboot does not lock the machine out. Never install the app (the cask or the App Store one) beside it: on 2026-12-08 that registered a second node and cut Screen Sharing until Remote Control recovered it. Then disable key expiry on its node in the admin console's Machines page ([key expiry](https://tailscale.com/kb/1028/key-expiry)), and set `sudo pmset -a autorestart 1` so it starts again after a power cut.
7. **Sessions across machines and accounts:** built-in messaging reaches only this machine's sessions and the same account's Remote Control ones; `bin/relay --on <the other machine> <session> <text>` reaches the rest. It needs Remote Login on each machine and each machine's ssh key in the other's `~/.ssh/authorized_keys` (`ssh-keygen -t ed25519`, then `ssh-copy-id <you>@<the other machine>`). An ssh login cannot read Claude's sign-in from the Keychain, so each machine also holds a `claude-relay` key: `claude setup-token`, then `bin/set-key claude-relay`.

Push each project's work before moving to the other machine, as everywhere. A memory note changed on both machines stops the sync and says so at the next session start: settle it in `~/Projects/toolkit-state` and run `bin/state sync`. A file whose last commit carries a `Hand: <who>` trailer is left by a sync for its author to commit, with that trailer (the two limits are in `tools/claude-hooks/state.mjs`'s head). `bin/state status` says what is linked and how the last sync went.

## A project's home

A project is a repo beside the toolkit (here `~/Projects/<label>/`) with a `figma-design-system/` folder at its root; the label is the repo's folder name. The tools find it there and nowhere else, so adding a project is adding that folder. A project with no code repo, or whose code repo is someone else's, gets a small private repo of its own holding just the folder. A repo holding several design systems puts one folder per system inside it, `figma-design-system/<system>/`, with no context document at the top: each is a project of its own, labelled `<label>-<system>`, and their docs sites carry a switch between them.

```
~/Projects/<label>/figma-design-system/
  design-system-context.md   — the library: conventions and settings (§1–§5)
  decisions.md               — every decision about the project, in one log
                               (toolkit-standard §D 12)
  product-context.md         — the product: what it is, who uses it, its words
  guidance/<topic>.md        — how the project designs a topic, gathered from decisions.md
  snapshot/                  — what the plugin stored, machine-written (a code
                               repo may keep it elsewhere: snapshot.config.json)
  audit/<fileKey>.json       — one audit record per library: results, never settings
  parity/                    — the code audit's map and report, where it has one
  tokens/                    — a DTCG export, where the project keeps one here
  reports/                   — dated write-ups of a run or review, by hand
  site/, storybook/          — built, ignored by the folder's own .gitignore
```

Only the documents are written by hand: **a document records a decision, a snapshot records a reading.** A project that departs from a figma, naming or code rule says so in its context document, in one line, `**Overrides:** <standard> rule N — <why>`, beside a dated ruling (toolkit-standard *Precedence*). Every piece but the context document is optional. No credentials go in the folder.
