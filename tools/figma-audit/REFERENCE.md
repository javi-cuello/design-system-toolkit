# Figma audit reference

The detail behind [README.md](README.md), moved here word for word. The README is the starting point.

## Install and needs

`install.sh` at the repo root installs it as part of the toolkit's one login item (macOS launchd agent `com.toolkit`, [tools/service](../service/README.md)), together with the snapshot router. It serves every project whose context document states a `port`, each dashboard on demand: opened at `http://<label>.localhost:9220/`, stopped after 10 idle minutes. By hand, from the repo root: the `server.mjs` commands in the [README](README.md).

**Needs:** Node 22.23.4+ (Astro's floor for the docs site it builds), the docs engine's packages (`(cd tools/docs-site && pnpm install --frozen-lockfile)` once; pnpm 12 first if it is not installed, as `docs/setup.md` says), Figma's desktop app with the [Desktop Bridge plugin](https://github.com/southleft/figma-console-mcp) for audits, and, for the chat and the audit's judgement pass, an Anthropic key in `~/.figma-dashboard-key` (or an OpenAI key in `~/.figma-dashboard-openai-key`) (see [Running it](#running-it) below).

## Adding a project: the port

Give the project's context document a port in its project block, one the other projects do not use, inside 9223–9232 (the only ports the Desktop Bridge plugin scans), and that range is the figma-console MCP's too: each Claude session's console MCP takes the first free `[::1]` port in it, and the bridge dials `localhost`, which resolves to `::1` first. The service holds both `127.0.0.1` and `[::1]` on its port (snapshot-standard 11) while it runs, so an MCP started then finds that port taken and uses another. A dashboard runs on demand, though, so an MCP started while it was stopped can hold `[::1]`: the next start refuses, naming it (`dashboards.mjs`); one that took `[::1]` first is named on `/status` (`loopback6Clash`) and in the log, `probe.mjs` fails it as mode 4, and the service takes `[::1]` within 30 s of it closing (a machine with no IPv6 loopback is said there too, and served on 127.0.0.1 only):

```json project
{"name": "Acme", "phase": "design", "port": 9232}
```

Nothing else changes: open it at `http://<label>.localhost:9220/`. The front door relays that address to the project's dashboard, started if stopped, wherever it runs. macOS, browsers and node resolve `*.localhost` to this machine. `http://127.0.0.1:9220/` lists the projects and reads them on every request. A port changed takes effect at the dashboard's next start. Its own port is taken when free; else the dashboard starts on another in the range, and the address follows it. `http://<label>.localhost:9220/_restart` gives a button that restarts it; only its POST does, from that address's own origin.

## Use from a session

Open Figma after the service is running (the plugin looks for servers when it starts), run the Desktop Bridge plugin in the library file, then press **Audit** on the project's Audits page. From a Claude session without an API key, `bin/audit <project>` runs the stages the list of stages gives a session (components, foundations, tokens and icons) through this service and the session judges them (`--target <component>`, once per component, scans those components alone and closes no row); the validator, token-link and parity stages run from the page, or from their skills.

## What the service runs

**This is a UI, not an audit.** The audits belong to the skills: this service
reads `scanner/audit.js`, `scanner/sweep.js` and `scanner/judge.txt` straight
out of `figma-components-audit`, the file-level scanner out of
`figma-foundations-audit`, and the live reader and engine out of
`component-validator`, and runs those. So pressing **Audit** here runs the
project audit's stages, the ones `figma-project-audit/scripts/stages.json` gives the
dashboard, through the loop every runner shares (`stages.mjs` `runStages`: its
order, `appliesTo`, a failing stage stopping only itself), the same way a
session would, and each stage's rows carry its skill's name and its line the
list's `label`. The tokens and icons stages read the live file through
the snapshot plugin's facts mode and are checked by `/library-checks`. A
service started before the list existed sends none, and the page says to
restart it rather than run fewer stages. The page holds no checks
and no judgement prompt of its own. `--scanner`, `--foundations`,
`--validator` (component-validator's `scripts/`, for its live reader) and `--links` point elsewhere if a skill is installed outside
this repo; a missing one makes the page say that stage did not run. The validator's engine is `tools/component-validator/validate.mjs`, beside this service, and the service will not start without it. `--pairing`
does the same for design-code-parity's instruction that pairs a Figma and a
code component under two names, which `/scripts` serves. The fourth stage, the
variable audit's link check (`--links`), runs where the project routes a library
with the role `tokens` (snapshot-standard rule 17) and that file is open in Figma
beside the library.

The service also files rows by itself, with nothing open and no button
pressed, each from a check that lives elsewhere: the tokens and icon
libraries' own checks whenever the snapshot's tokens settle
(`figma-foundations-audit`, `scripts/library.mjs`, the same checks the audit's
tokens and icons stages run live); a components library's own audit from
the store whenever a delivery settles (`figma-components-audit`,
`scripts/from-snapshot.mjs`, through `stored-components.mjs`: the scanner's
candidates unjudged, so it keeps and closes rows but creates none, no measures,
no row closed under a family the store cannot see (`unseen`) or on a layer it
does not hold (`held`), and no run where the delivery asked for none, its
index's `_meta.audit: false`; what the store could not give that run is kept in
the record, `unstated`, so a run with no row is never read as whole); a library's consistency
with itself whenever the snapshot index settles
(`tools/component-contract/analyze.mjs`, under the target `consistency`); the
breaking changes the store graded (`breaking.mjs`); and the code audit, re-run
when the snapshot, the parity map or the code changes
(`tools/parity/watch.mjs`).

The skill does not depend on this service: a session audits a library with the
Figma bridge alone. This is optional.
## Inside the docs site

The service builds the project's docs site (`tools/docs-site`) into
`<project home>/site/` and serves it beside the API on the same origin;
the dashboard is its Audits page (`/audits/`: queue, scores, history and
About), in the site's layout and theme with the live API behind it. The
page itself lives in the docs engine, `tools/docs-site/src/dashboard/`: its
markup (`Dashboard.astro`), styles (`dashboard.css`, over
[stock-ui](../../stock-ui/README.md)), script (ES modules, one per concern, started by
`main.js`) and checker (`check.mjs`, which proves every name in every module
resolves).
This folder is the service: the API, the Figma bridge, the record. There is
no standalone page; until the site's first build a page request says it is
building.

Published anywhere else (a static host), the same page finds no service, reads
the context and check catalogue baked in at build and the audit record from
`/audit/<fileKey>.json` beside it (the build mounts the audit folder; a record
the build could not parse is served as it is, and the page says so), marks
itself read-only and hides every action.

The project is named by the folder its audit record sits in
(`<project home>/audit/`, one record per library). The site keeps itself current: the
service builds it on start, watches everything it is built from (the
project's snapshot, this audit record, the context document, the parity
report, the built Storybook's index, the engine's source) and rebuilds
a few seconds after any of them changes. Builds take a lock shared by every
process, write to a side folder and swap in whole, so the site never
disappears mid-build. Nothing to run after a snapshot, an audit or a parity
run.

## Why it isn't an artifact

An artifact is sandboxed: it cannot reach `localhost`, so its only route to Figma
is a cloud relay whose pairing code is **single use** — while Figma terminates a
plugin's iframe runtime every one to three minutes ([bridge issue #67][67]). That
combination means re-pairing constantly, and no client-side patch fixes it: the
plugin already stores its code and re-dials, and the server has already deleted it.

Served from `localhost`, the same page has no sandbox. The Desktop Bridge plugin
scans ports **9223–9232** on launch and dials in by itself — the same mechanism
that makes Local Mode survive the runtime kill. No pairing, no cloud and no Claude
session. The service itself imports nothing outside Node and this repo; the docs
site it builds needs its packages (`pnpm install` in `tools/docs-site` once).

[67]: https://github.com/southleft/figma-console-mcp/issues/67

## Changing it — what propagates, and what needs a restart

There is one copy of everything. Every project runs the same `server.mjs` and the
same dashboard page with a different `--data`, and both read the skill's
`scanner/` at request time. So a change reaches every project at once, and the
only question is what the reader has to do to see it:

| You changed | Every project gets it after |
|---|---|
| the page, [`tools/docs-site/src/dashboard/*`](../docs-site/README.md) — markup, styles, logic | its site rebuilding (seconds, automatic), then a browser refresh |
| the skill's `scanner/*` — checks, prompts, buckets, catalogue, scoring | a browser refresh |
| a project's audit records | a browser refresh (that project only) |
| `server.mjs` — routes, transport (`frames.mjs`) — and what it binds once (the files [`bound.mjs`](bound.mjs) names and what they import) | nothing: each dashboard restarts itself once no request, build or upload is in progress and no plugin is connected ([`stale-self.mjs`](../shared/stale-self.mjs)); one still waiting is named by `bin/check`: a failure, except one waiting on a connected plugin, which is a warning |

**A restart does not reload an open tab.** The page is fetched on load, so a tab left open across a `server.mjs` restart keeps running the page code it loaded; a page change tested from it is the old page. One whole Audit run was judged as "the fix did not work" that way. Refresh before testing anything in the page.

**Prefer the refresh.** Restarting drops the Desktop Bridge plugin's socket. The plugin tries that port once a second later, then finds it again through its `/health` discovery within 10 s (see *Order matters* below), so a restart should no longer mean reopening the plugin by hand; until a run with a plugin open confirms that, reopen it if a file stays disconnected.

**A file that drops mid-run is waited for.** The one client (`services.mjs` `figmaExec`) waits up to 30 s (`REJOIN_MS`) for a file whose bridge is away, or a service that is restarting, saying so once, then fails; a file that did not come back is not waited for again in that process until a call to it succeeds. Only a refusal made before the code was sent is retried, never a call cut off mid-run. The service logs each file's bridge as it connects and closes (`bridge: "<name>" (<key>) connected` / `closed; N calls lost`), so a drop can be dated from the log. Several files are held at once, one socket each, and every running service is dialled by every open file's bridge; what ends a file's bridge is Figma ending the plugin's runtime ([bridge issue #67][67]) or a service restart: neither the service nor the bridge closes one file's socket for another's. Held by `test-socket.mjs`.

### One call at a time per file

None past two minutes unasked. `figmaExec` holds the file's lock (`shared/lock.mjs` `holdKey`, kind `bridge`, by the file key) for each call and lets it go however the call ends; a call allowed 10 s or less (`PING_MS`: the drawing's no-op, a claim's beat) is not held up. A call allowed more than `LONG_MS` (120 s) is refused unless it passes `{ long: '<why>' }`; to-figma's drawing and lookup, eval's screens readback, the snapshot's parts and screens read, an audit stage's gather and the battery's walk pass one. The service holds the same turn itself (`server.mjs` `exec`), for every caller of `/exec` and for `/table-rows`: a call keeps its file until the plugin answers, and past a timeout until its code has finished in Figma (its mark, `globalThis.__toolkitRuns`, asked every 2 s, at most 15 min, let go at once when the plugin closes); a later call waits, and the log says whom for, but never past its own time: then it fails unsent, its error naming the run it waited for (`held: …`). Each call also carries its deadline into Figma, `globalThis.__toolkitDeadline` (its time from its start); code that checks it in its loops stops itself there instead of running on after its caller gave up (the screens judge, from figma-screens-repair 1.8.1, `tools/shared/screens-walk.js` overTime). The figma-console MCP's own execute tool reaches the plugin through its own server, so neither turn covers it. `figmaBatches` runs a long job one short call per batch, resumable from its state file. A service the file is connected to is used before one is started: `connectedService` takes a dashboard started on demand after the always-on ones, and `ensureServiceFor(…, { borrow: true })` (to-figma, eval's draw) borrows one rather than start the project's. Held by `test-services.mjs`.

Nothing is copied per project, so there is no propagation step to remember and no
project that can fall behind.

## Constraints the page keeps

Each was a real defect; the reason is what keeps the next edit from reintroducing it.

- **A hidden element is never measured.** `autosize` returns without writing while its element is not rendered, and an empty field is left to CSS: a height read from a hidden view is `0`, and one engine reports a whole drawer for an empty composer. Anything revealed later is measured then.
- **A value that can arrive later is resolved at render, not at build.** A row's deep link is set on every paint, because rows are built before the record's `figmaUrl` is read; built once, every link pointed nowhere.
- **A control that writes into a collapsed container opens it first.** Text written into a hidden composer looks exactly like a dead button.
- **The ask drawer opens by default only from 45rem**, beside the page; below that it is collapsed unless the reader opened it, and opens full width as a sheet.
- **The WebSocket upgrade checks `Origin` as the HTTP routes do,** admitting Figma's sandbox (absent or `"null"`) and figma.com, and logging a refusal: any page the user visits could otherwise take a plugin slot and answer `/exec` with results of its own. `"null"` is also what any sandboxed iframe or `file://` page sends, and it stays admitted because the plugin sends it too: telling them apart needs a secret the Desktop Bridge plugin would carry, and it is a third-party plugin (`~/.figma-console-mcp/plugin`) that carries none. So the socket holds what it can without one, each held by `test-socket.mjs`:
  - **its `Host` is checked on upgrade,** as the HTTP routes check it, so a name rebound to 127.0.0.1 gets no socket;
  - **an open file's slot is not taken from a socket that still answers.** A second socket saying `FILE_INFO` for that file is closed; the old socket is pinged, and gives the file up only when it is closed or silent for 3 s, which is what a runtime Figma tore down looks like (a socket whose peer left is closed, not held half-open);
  - **an answer counts only from the socket its call was sent down,** so another socket cannot guess an id and answer for Figma, and a call fails at once when its own socket goes.
  - **What stays open:** while no bridge is connected to a file, a page can open a socket, claim that file and answer the calls made to it. It sends `Origin: null`, which is admitted, then `FILE_INFO` for the file. What it needs is that file's key: it is in the file's URL and in the project's records, which this service serves to no other origin, so a page must have learnt it elsewhere (a shared link, a pasted URL). A key is not a secret, so the guard rests on the slot being held, not on the key. What it can do: see the code each call sends (the scanners, a fix the maintainer approved), and answer with results of its own, so an audit records findings the file does not have or misses ones it does, a fix reports success, and the dashboard shows what the page wrote. It cannot reach Figma: no code it sends runs there, and it can claim no file a bridge already holds. The page shows which files are connected and since when (`/status`); a file you did not open, or one connected before Figma was, is not the plugin. Such a socket keeps the file while it answers pings, so the real bridge cannot win it back: restart the service (`launchctl kickstart -k gui/$(id -u)/com.toolkit`) and the bridge reconnects first.
- **The tests serve on a port the system picks, outside the bridge's range** (`FIGMA_AUDIT_TEST_PORT=1`, a test seam the service honours only for that): a Desktop Bridge plugin open in Figma never dials in, which was a flake when they served on 9223–9232, and a machine whose ten bridge ports are all held (a figma-console per open session, a service per project) still runs them. `test-claude.mjs` holds the guard itself, and the `/claude` proxy against a fake API (`FIGMA_AUDIT_TEST_API`, the other seam, honoured only beside the first and only for a `http://127.0.0.1` address, so no environment set for anything else sends the key away): what it sends, and `max_tokens` capped at 16000 and never below 1.
- **The HTTP routes are held by `test-routes.mjs`,** on a real service over a scratch project: Host refused (421), a cross-site read or POST refused (403) while the plugin's `/health` probe is answered, `/status`, `/exec`'s failures (no code, `plugin_not_connected`, `wrong_file_not_open` with a `hint` naming the file to reopen: Figma runs one plugin at a time in a file, so running the snapshot there closes the bridge; the remembered name is held by `test-socket.mjs`, quoted, one line, at most 200 characters; the last 50 files are kept, which no test holds), `PUT /data`'s record guard (an array of rows is not a record), `/patch`'s path guard, both refusing a library the project does not know and `/patch` a top-level `null`, `/ruling` recording and taking back (six at once all land; taken back on the component it was recorded on; one by hand answers `byHand`), and the site folder served without a path out of it. A project that does not resolve gets no docs build, and `/status` says why (`buildError`), rather than a crash retried forever.
- **A socket message is capped at 2^29 bytes** (`frames.mjs`), longer than any string JSON.parse can be handed: a frame declaring more, or fragments adding up past it, closes the socket before anything is buffered.
- **A judge reply that does not parse is an error, never an empty verdict.** Its token budget scales with the candidates; a truncated reply once rendered as "nothing to fix" over nineteen real candidates.
- **Type comes from the site's scale,** the `--text-*` tokens in `stock-ui/stock-ui.css` (its compact density included); the page sets no size of its own but `em` for inline code, so it cannot drift from the site.
- **A role promises its behaviour:** `role="tablist"` implies arrow-key movement, and a status line that changes is `role="status"`, so it is announced.

## Running it

`--transient` is a service a run starts and stops (`eval.mjs --projects … --draw`): the bridge only, over a scratch `--data` it removes on exit when that is plainly a run's (`<temp>/eval-draw-bridge-*/audit`), ending through `process.exit` on SIGTERM, SIGINT, SIGHUP or its run's IPC channel closing, answering `/health`, `/checkout`, `/status`, `/restart-when-idle` and `/exec` and refusing every other route, with no docs site, no filing and nothing watched, and never what `serviceFor` finds; the dashboards check leaves it out while its run lives and fails one whose parent is gone or that is over six hours old (`strayRuns`). `--all` serves every project with a `port`, each on demand: started when opened from `http://127.0.0.1:9220/` or needed by a tool (`ensureServiceFor`), stopped after 10 idle minutes, a project whose block says `publish` kept on (`dashboards.mjs`); `--data <home>/audit --port <n>`, repeated, serves the ones named, one port each (the plugin tells projects apart by port). Then open the project's address, `http://<label>.localhost:9220/audits/` (with `--all`), or a hand-started one's `http://127.0.0.1:<port>/audits/` (not `localhost`, which can reach a console MCP on `[::1]`). Keep the port inside 9223–9232 — the plugin
scans only that range and its manifest permits no other. 9231 sits near the top
so it will not collide with the MCP servers Claude Code spawns from 9223 upward.

**Settings and rulings come from the project's documents, not the
record.** The service reads `design-system-context.md` beside the record's
`audit/` folder (`--context <path>` points elsewhere) on every request: its
fenced `json audit-settings` block, per library, and the rulings log in
`decisions.md` beside it (§6 of the context document in a project not yet moved).
Beneath that it reads `audit-defaults` in `standards/audit-settings.json`, and a
project key overrides a house key per axis. The record holds results only. A library with no settings
entry makes the page refuse to audit, and say why, rather than scan without its
rules.

For the chat and the audit's judgement pass the service needs a model provider's key:
Anthropic's from `ANTHROPIC_API_KEY` or `~/.figma-dashboard-key` (`--key-file <path>`
names another file; the environment wins over either), or, when Anthropic has none,
OpenAI's from `OPENAI_API_KEY` or `~/.figma-dashboard-openai-key`. Anthropic wins when both
are set. `providers.mjs` holds each provider's call, model and prices; the startup line `ai`
names the one in use. Prefer the file: a
launch agent's plist is world-readable and gets committed by accident, a 600 file
in the home directory does not.

    bin/set-key audit          # macOS; then copy the key: tested, written 600, linked from ~/.figma-dashboard-key, the service restarted
    bin/set-key audit-openai   # the same for an OpenAI key, linked from ~/.figma-dashboard-openai-key

Any other service that speaks OpenAI's Chat Completions with a bearer key works too, used only when neither key above is set: Gemini, OpenRouter, Groq, or a model on your own machine through Ollama or LM Studio, which needs no key and no account. Name it in `~/.figma-dashboard-ai.json` (`--ai-settings <path>` names another file), with the base URL and model id from that service's docs, and an optional `effort` sent as `reasoning_effort`:

```json
{"url": "http://localhost:11434/v1", "model": "<a model you have pulled>"}
```

Its key, if it takes one, goes in `~/.figma-dashboard-ai-key` (`--ai-key-file <path>`), written 600: the line `audit-ai` in `bin/keys.conf.example` does that through `bin/set-key` once its prefix is set to your service's; a key with no fixed prefix you write there yourself. The url must be `https://`, or `http://` to this machine, with no name, password or query in it, so the key never crosses a network unencrypted; the service follows no redirect, so it reaches only that host. Azure OpenAI is not one of these: it takes its key in a header of its own. Restart the service after writing either file. The dashboard shows this service's spend in tokens, not dollars, since the toolkit knows no price for it.

GitHub Copilot works too, on a Copilot plan, through GitHub's Copilot SDK, since Copilot has no plain web API for other apps. Install the SDK once (265 MB with Copilot's runtime; nothing else installs it), then name Copilot in the same settings file:

```sh
npm ci --ignore-scripts --prefix tools/figma-audit/copilot
```

```json
{"provider": "copilot", "model": "claude-sonnet-5"}
```

`model` is optional (claude-sonnet-5, the judge's measured model, when left out) and `effort` too. It signs in with a token in `~/.figma-dashboard-ai-key` (`gho_`, `ghu_` or `github_pat_`; Copilot refuses a classic `ghp_`), else `COPILOT_GITHUB_TOKEN`, `GH_TOKEN` or `GITHUB_TOKEN` in the service's environment, else the GitHub CLI's login (`gh auth login`, with `gh` on the service's PATH). A login to the Copilot CLI alone is not seen: the service's Copilot keeps its state apart, in `~/.figma-dashboard-copilot`. The service holds Copilot to a plain model call: the SDK's server mode, no tools, every permission request rejected, its own system prompt and custom instructions left out, each session deleted after its call. Each call spends Copilot premium requests; the dashboard shows tokens, not dollars. An Anthropic or OpenAI key, when set, still comes first.

OpenAI's Codex works the same way, on a ChatGPT plan, through OpenAI's Codex SDK and the Codex CLI it brings (373 MB). Install it, sign in once into the service's own Codex home, which the CLI also takes as its home folder (so neither your Codex settings, MCP servers and plugins nor the skills in your home folder reach it), and name it in the settings file (`env`, so zsh does not read the second path after the first has moved HOME):

```sh
npm ci --ignore-scripts --prefix tools/figma-audit/codex
mkdir -m 700 -p ~/.figma-dashboard-codex
env HOME="$HOME/.figma-dashboard-codex" CODEX_HOME="$HOME/.figma-dashboard-codex" tools/figma-audit/codex/node_modules/.bin/codex login -c cli_auth_credentials_store='"file"'
```

```json
{"provider": "codex", "model": "<optional>", "effort": "<optional>"}
```

Codex has no switch for "no tools", so the service turns each tool feature off and keeps the sandbox read-only with no network, web search or AGENTS.md; that denial is the control. Behind it, a turn that shows anything but text and reasoning is stopped and its answer refused, though a command it had started may already have run. The CLI gets none of the service's keys or tokens. Its sessions, prompts included, stay in `~/.figma-dashboard-codex`. The page's system message goes at the head of the prompt, since Codex takes none per call. Each call counts against your ChatGPT plan's Codex limits; the dashboard shows tokens.

On another system, write the key to `~/.figma-dashboard-key` (or an OpenAI one to `~/.figma-dashboard-openai-key`) yourself and `chmod 600` it. A keys.conf made before the OpenAI key existed lacks its two lines: copy them from `bin/keys.conf.example` first. A `~/.figma-dashboard-key` you wrote by hand before is left alone by set-key, which says so: move it aside and run `bin/set-key audit --again`.

An Anthropic key must be scoped to a workspace (Default will do): an unscoped one is
refused by the API for want of an `anthropic-workspace-id` header, which this
service does not send.

Without a key the page still measures, sweeps and tracks; the drawer hides itself
rather than offering something that cannot answer. The key stays in the service
and is never sent to the page.

A key that is not shaped like one (Anthropic's: `sk-ant-` plus a long token; OpenAI's: a long token that is not Anthropic's) is **ignored with
a line on startup**, exactly as though none were set, and the AI stays off: an Anthropic key that is set but malformed never falls through to OpenAI. A placeholder is worse than
an absent key: `/status` would report the AI as available, the page would offer
the judgement pass, and the run would fail at the end with an API error the reader
can do nothing about.

### Order matters: service first, then Figma

The plugin scans for servers **on launch**, and its `/health` discovery loop keeps probing the range after it: every 3 s while it holds no connection, every 10 s while it holds one. It dials only a port whose `/health` has the console MCP's shape, `status` "ok", a `version` string and `clients`, and the service's lacked the last two until 2026-11-30, so a plugin already running never found a service started after it. It answers so now, so a service started after Figma should be dialled within 10 s with no rerun; only the maintainer's first run with a plugin open has confirmed it or not. Starting the service before Figma still finds it at once.

### As a login agent

`install.sh` writes `com.toolkit.plist` ([tools/service](../service/README.md)'s template, with this checkout's paths) to `~/Library/LaunchAgents/` and loads it: no terminal window, starts with the Mac. Its supervisor runs this service with `--all` and starts it again when it exits; after a change to `server.mjs` it restarts itself once idle, and `launchctl kickstart -k gui/$(id -u)/com.toolkit` restarts it at once (the snapshot router with it). Its output goes to `~/Library/Logs/toolkit/figma-audit.log`, and errors to `figma-audit.err` beside it, a folder only you can read.

### Changing how the service is launched

Edit the template, `com.toolkit.plist` in `tools/service/`, and re-run
`./install.sh`: it rewrites the agent and reloads it. `launchctl kickstart -k`
alone restarts an agent with the definition **launchd already holds**, not the
file on disk, so an edited plist takes effect only after that reload.

This is not a detail. When the audit records became one per library, the plist
was updated and every running service kept serving `audit/audit.json` — a file
that no longer existed — so a project with two audited libraries rendered as
never audited, beside a green "Figma connected". An absent record and an
unaudited library are the same answer from the page's side, which is why
nothing could see it.

Two things now catch it: the service **refuses to start** when `--data` names
the legacy `audit.json` while its folder holds other records (the shim's only
case — a `--data` naming a missing `<fileKey>.json` still starts), and
`node tools/figma-audit/check-services.mjs` (run by the toolkit's
`bin/check`) compares every running `--data` against what the projects
actually have. With no service running it passes on nothing, so its verdicts
are held by `test-check-services.mjs`, fed a list in place of the process
table (`judge`): healthy, none running, the supervisor's duplicate pair, a
process older than its source, `--data` pinned to a record, a path no
project claims, and a service of a project whose layout does not read (its
context document broken), which is that project's own and warned, never a
failure (`claims`). With `--heal` (run by `bin/land` before queuing, outside the
measuring lock; `bin/check` only judges), a process older than its source is
first asked to restart (`POST /restart-when-idle`, `heal`) and waited for up
to two minutes, since a
dashboard restarts itself once idle but looks only once a minute and waits out
a docs build; it stays a failure only when it holds a plugin, nothing
supervises it, it cannot be asked, or it is not back in time (stale dashboards
failed a land that had nothing to do with them, 2026-11-24). A service is only a process whose program runs this toolkit's
`server.mjs` with `--data` (`services.mjs` `parse`): its script is its first
argument that is not a flag (`node --watch server.mjs` counts), and a relative
one is read against that process's own folder (`/proc`, else `lsof`), else
matched as a path ending in `tools/figma-audit/server.mjs`. A shell or an
editor whose command line names both is not one. One whose `--data` is under the temp folder
is a test's (`test: true`): the check leaves it out, so another session's test
server does not turn it red, while `serviceFor` still finds it by its folder.
`DOCS_WATCH_ENGINE=0` leaves the docs engine's source out of what a service
rebuilds its site on, for a test serving a site of its own
(`tools/ui-check/test-own-pages.mjs`).

### Is the bridge fit to draw?

**Is the bridge fit to draw?** `node tools/figma-audit/probe.mjs --project <label> [--file <fileKey>]` (default: the library's `draw.scratch`) runs one check per known failure mode, in the order a fault hides the next, and stops at the first that fails, naming the mode and its fix: a service is found (the one a run named, `TOOLKIT_BRIDGE_PORT`; else the project's own holding the file, found by its folder and, for a project pointed at a worktree with `TOOLKIT_WORKTREE`, by its main home's; else any running service of this checkout the file is connected to, whatever folder it serves, its port then pinned for the rest of the run; else the project's own; else, for a project with a port, its dashboard started on demand as `eval.mjs --draw` starts it, never while a service holds the file; `bin/audit`'s probe keeps the project's own by its folder, the service whose records it reads); nothing else listens on its port (a console MCP holding it: mode 4); the file's Desktop Bridge is connected (mode 1); a trivial call answers within 12 s (mode 1, stalled); a layer inside an instance reads back by id (mode 5, the plugin degraded: restart it; in a library's own file it is said and the draw goes on, the page left open being none the drawing reads; a read there that only met "Unable to establish connection to Figma" is said and decides nothing, as Figma says that of an id it cannot find, figma-console issue #133; every lookup in the in-file check is bounded at 11 s, just past that error's 10 s, as Figma's desktop app can leave a lookup by id unanswered for good while answering every other call: two such reads end the step, said as not checked, never mode 3 or mode 5, and a lent id's lookup past the bound falls to the import); an import that only met it fails the probe, since every import of a draw would wait out its bound, and says only what was seen: the same keys are imported in up to three other open files, and one importing there says "imports in <file> are not answering; <other> imports fine: close and reopen the Desktop Bridge plugin in <file>", every one meeting the error says "imports in every open file (…) met …: Figma can't reach its servers; reopen the Figma app", and with no other file to compare it claims no outage; a font loads and a library component imports (a timeout there is mode 3, the library API stalled: reopen the plugin; any other error, an unpublished component or a file switched, is said as it is). Every call the in-file code makes, and the other files' imports, is bounded by the run's deadline (`globalThis.__toolkitDeadline`, set by the service) less 5 s: one still unanswered then is said as mode 3, so the code ends in Figma within its call's time and a retry never meets the file held by the check's own run (report d4c0f1e1). The in-file checks use the current page, read the dynamic-page way (`getMainComponentAsync`); with no instance or no library instance there they say `skip`, never `ok`. What is left when all pass and one script still fails is that script (mode 2). A failure names its one fix: with no service, what the dashboard's start said (the dashboards service to start, or another checkout's to run from), or for a project that states no port, `eval.mjs --projects <label> --draw`. `eval.mjs --draw` runs it once it holds the measuring lock (so no other draw is using the bridge) and its route is chosen from the result (`chooseRoute`, tools/component-contract/to-figma.mjs): a failure of the bridge's own (cause `plugin`) falls back to Figma's cloud for that run, said first, and one the cloud shares (cause `library` or `servers`), or any failure under `TOOLKIT_DRAW_ROUTE=bridge`, refuses to draw; its own retry of a dropped connection no longer gets the chance, by design. The library check tries up to five library components on the page and fails only when none imports. It then imports one library style (the stored tokens' text, then paint styles) and one component (the stored snapshot) that the file was never given: none lent through the cloud, none an earlier probe imported (kept on the file's root, `probe-imported`), each bounded at 11 s, as the keys above are lent or long imported and Figma's docs say nothing of a second import being fetched rather than served from the file's copy (https://developers.figma.com/docs/plugins/api/figma/). One past its bound fails as mode 3 (cause `plugin`, so the cloud draws); one that met the connection error is asked in the other open files as above; a refusal is the library's. A probe passed a scratch file whose two keys were lent while the draw's text styles and a component never imported (2026-12-11). It is not asked where the library step did not pass. When every candidate was imported before, the first is asked again and said as maybe the file's copy. Only modes 1 and 4 have met a real bridge so far. Tested by `test-probe.mjs`; first real run (2026-11-20): two projects' services up, their scratch files not connected, each said as mode 1.

## The record contract

Several skills write to one project's record, so they write rows the same way. This section is the contract, and it lives here rather than in any one skill, because no skill may read another's files.

**Rows are filed by one writer, never by hand.** `POST /rows` on this service, or `node tools/figma-audit/rows.mjs --data <record>` with the same payload (piped in, or `--payload <file>`; `--dry-run` reports and writes nothing) when no service runs. The two may run at once: each holds the record's lock while it reads, changes and writes it (`oneWriter` in `rows.mjs`, its file in `.lock/` beside the record, which git never lists and no site copies). Where that folder cannot be made, the write stops and says why; without `python3`, or where the lock's file cannot be opened, it goes on unlocked and says so. The page's *Audit* goes through the same call. The payload is `{ owner, fileKey?, target?, full, scope?, findings[] }`, described at the top of `rows.mjs`; the writer mints the key, matches a row already there by owner, component and key — or wording, where the row or the finding has no key — before minting, reopens a closed row a run raises again, coerces severity, escapes wording, and closes by owner. It was code in the page and prose here, and the prose is what a session would have re-derived, differently, each run.

**The queue is read out the same way.** `node tools/figma-audit/fix-queue.mjs --data <record>` prints the open rows as figma-components-audit's `.md` mirror, and `--chat` as its chat report (`--links` with it, for a surface that renders links); `--page` prints Audit lite's results page with those rows as its data, for the skill to publish as an artifact; `--owner <skill>` keeps one skill's rows, `--file-key <key>` names the library where the record holds several, and `--held-back <text>` and `--not-scanned <text>` fill the closing line, each named on stderr as a gap when left out; the same record always gives the same text (toolkit-standard §D 23). `test-fix-queue.mjs` holds it to the golden files in `fixtures/`. The on-request score report likewise: `node tools/figma-audit/scores.mjs --data <record>` prints the 0–100 component scores worst first, with the delta against the record's last scores, and `--json` the `scores/<fileKey>` document (`--file-key <key>` names the library, `--sets <scan.json>` limits it to the sets a scan audited (its `audited`, or an array of names), `--scanner <dir>` another scanner folder); the arithmetic is `score-model.mjs`, the one copy the dashboard also loads, over the skill's `scanner/scoring.json`. `test-scores.mjs` holds it to `fixtures/scores-report.md`.

- **One row per finding**, found again by what it is about: every scanner sends a `key` — rule, subject, layer path, never wording — and the writer matches on it before it matches on the check's wording, so a reworded check or a moved measurement lands on the row it already has. A row filed before keys existed is found by wording once and takes the key. The row's id is minted from the component and the first 32 characters of the wording's slug, with a hash appended when that id is taken.
- **`owner`**: the skill that raised it, e.g. `figma-components-audit`, `figma-foundations-audit`, `component-validator`, `figma-variable-audit`, `design-code-parity`, `figma-screens-audit` (run only by Audit lite, so it files no record rows yet). Rows from before owners existed belong to `figma-components-audit`. One owner is not a skill: `figma-snapshot-router`, under *Breaking changes*, is the service filing each change the store graded major (for the designers' files that use the library, or for its code) as a decision — intended and announced, or reverted. A project in design (its context document's `phase`) has no code, so a code grade is dropped before filing, and the upkeep closes an open code-only row; a resize, which keeps every instance's work, files as a warning, the rest of the Figma majors as errors. It files each change once, keyed by the log entry, the rule, the subject and the one thing the change names (never the list its wording carries), from live entries the router graded at the moment of a snapshot (never history the backfill rebuilt, nor a grade the backfill took after the fact). It has no full run of a file, so before each filing the service sends the record's writer its upkeep (`breaking.mjs` `upkeep`): `rekey` for rows filed under an old key, and `close` for a row no live grade raises, saying "the change log's stored grade no longer raises this", or, where only a grade made after the fact raises it, "graded after the fact", with the revisions. Rows a person closed are left as they are. `test-breaking.mjs` proves it on fixtures. `check-breaking.mjs` holds every project's records to every stored grade (an open row no live grade raises, a closed one worded as gone while a grade still raises it, one raised only after the fact and not worded so, or a live major with no row), and bin/check runs it as a warning: a project's records are its own state, and one emptied by a reset never blocks a toolkit land. The service files on a write to the change log and on a write to any audit record, so a record emptied by hand gets its breaking rows back on its own; it writes a record only when filing changed it.
- **`rule`**: the rule family or class id that raised it. **`check`**: the scanner's own wording, which is what a re-run matches on. **`fix`** and **`rec`**: arrays of short claims. **`where`**: the component, or `Page list` for a file-level finding. **`layer`**: the layer in it the finding is on, names from the variant down joined by ` › `, beside `where` because `where` is what a row is matched on; each run writes it anew. **`node`**: the component's id, which its page is found by. **`layerNode`**: that layer's id, which a link opens; a run that names the same layer without an id (a stored snapshot) keeps it.
- **`bucket`**: `b1` a safe programmatic fix, `b2` a Figma-UI-only step, `b3` a decision. **`sev`**: `error`, `warn` or `pref`; `pref` is a scanner's `preference`, a name that departs from the naming preferences, which holds no component back; the writer maps anything else a scanner says (`warning`, `review`, `hygiene`) to `warn`. **`target`**: the code target, for a skill that runs once per target; it is part of the row's identity.
- **A dismissal is said as one, with its reason.** A candidate the check raised and a judgement pass dropped is sent as `dismissed` with the judge's `why`, and its row closes saying the judge dismissed it and why; "no longer raised" is reserved for what the check stopped raising.
- **A skill closes only rows it owns, from a full run that says what it read.** A run sent with `full: true` and the `scope` it read closes its own rows it no longer raises inside that scope, for the `target` it ran, marking each done and verified with the run's date. It never touches another owner's row, and a partial run closes nothing. **The writer refuses the claims it cannot act on**, files the findings anyway, and names the clause in `refused`: `full` without `scope`; `full` from an owner whose scanner reports the checks it ran (`figma-foundations-audit`, `figma-components-audit`) without `ran`; and a payload field it does not take is an error. `exhaustive` says the scope is every component that exists, so a row naming anything else closes as renamed or removed — only a scanner that walks the whole file may say it.
- **Rulings are not rows.** A ruling goes to the rulings log in `decisions.md` (or the context document's §6 where there is none). A one-off acceptance of a single finding stays on that row, as `done` with a note.
- **What the judgement pass may do.** A deterministic finding (page order, a bare slash, a case collision, a broken link) is filed as raised and never judged. What is judged — the part-rule questions, the validator's classes — may be dropped only where a ruling names it; a mechanism, a deliberate-looking choice or a library-wide state is not grounds. Two runs of one unchanged file showed why: the judge dropped a real page-order finding both times, and dismissed six stroke findings on one run that it kept on the next.

## What it exposes

| route | |
|---|---|
| `GET /` | the docs site (the dashboard is at `/audits/`) |
| `GET /data`, `PUT /data` | the whole record; a `lib` no record and no routing names is refused, as `/rows` refuses one; a `PUT` whose findings' own words (`fix`, `rec`) differ from the record's is refused |
| `POST /patch` | one entry — how a tick or note is saved without racing the rest; a nested `null` is stored (readers take it as none), a top-level key set to `null` is refused (`rows` would lose every row), and so are an unknown `lib` and a finding's own words (`fix`, `rec`), which only `POST /rows` escapes |
| `POST /exec` | `{ code, fileKey, timeout, does }`, with `asked` where a write needs it (below), and `by`, an id of the caller's own that `/status` gives back, straight to the Figma plugin; the value comes back at `result.result`. A caller outside the page sends `origin: http://127.0.0.1:<port>`, or the answer is `cross_origin`. A script read from disk this way ran 280 s, where the bridge's own call stops at 300 s |
| `POST /claude` | proxied to the provider's API (Anthropic, else OpenAI); the route keeps its old name |
| `GET /status` | is the plugin attached, and to which file; `claude` says whether a model is set up, `ai` names its provider; each file's `busy` is the run holding it and the `by` its caller sent with `/exec`, so a waiting Verify knows its own run. A call over 10 s, or one that timed out, is logged with its time before Figma started it, running and coming back |
| `GET /scripts` | the **skills'** scripts: the components scanner, sweep, judgement and fix instructions and measures from `figma-components-audit/scanner/`, the file-level scanner from `figma-foundations-audit`, the live reader from `component-validator`, the link check from `figma-variable-audit`, the pairing instruction from `design-code-parity`, the snapshot plugin's code for headless use, and `stages`, the audit's one list of stages (`figma-project-audit/scripts/stages.json`), which the page runs in order |
| `GET /context` | the project's settings (house defaults merged beneath) and its rulings, read from the context document and `decisions.md` beside it |
| `POST /ruling` | `{text, where, dryRun?}` appended as a row to the rulings log in `decisions.md` (the context document's §6 where a project has no `decisions.md` yet), answering the `date` cell it wrote (never one a row of the audit still holds as its `ruledOn`); refuses a ruling already there; `dryRun` answers without writing. With `remove: true`, takes back a ruling the dashboard recorded (`{removed}`, or `{absent}` when it is not there); given the `where` the record call took, only the row whose Why names that component goes, and when none is under it, the page's `ruledOn` (the `date` cell the record call answered; `ruledAt`'s day from an older row) tells a renamed component from another: that row goes, and no other; one under another component stays (`{absent, elsewhere}`), as that component's finding still stands on it; several that day are refused, to be struck in the document; with no `where`, every row the dashboard wrote with that text goes; a struck row never; one written by hand is refused (`{byHand}`), to be struck in the document. Every read and write of the document goes through one queue, so two rulings at once both land |
| `POST /table-rows` | `{fileKey, pages}`: the Properties table rows of every component on those pages, read from the open file by the snapshot plugin's own walk, recorded as the store records it (`store.cjs` `recordOf`) and read by `contract-rows.mjs` `rowsOf`; figma-properties-table draws them (`contract-rows.mjs --live`). `gaps` names each layer that walk could not read |
| `POST /audit-stored` | `{fileKey}`: a tokens or icons library's checks from its stored snapshot, now — the snapshot watch's filing for one file. Answers `{filed, snapshotAt}`; nothing stored for the file is a refusal, never an empty clean run |
| `GET /freshness` | Per routed file: `{edited, snapped, stale}` — Figma's newest version against the file's last snapshot delivery; asked of Figma every five minutes at most. With no Figma token, no files and a `note` |
| `POST /library-checks` | `{facts, fileKey}`: the tokens and icons stages on the live file, and `applies` (which of the two apply). `facts` is the snapshot plugin's facts mode; the checks are `figma-foundations-audit`'s `library.mjs` `liveChecks`, node code the page cannot run itself. The unused-tokens check runs on the file's own bindings only where the project record gives it both the `tokens` and the `components` role |
| `POST /validate` | `{target, specs?, components?, framework?, frameworkMap?, fileKey?}` run through the validator's engine (`tools/component-validator/validate.mjs`; the service refuses to start without it), which is node code the page cannot run itself |
| `POST /parity` | `{lib, figma[]}`: the library's component names against the components in the code its settings name, through `tools/shared/code-inventory.mjs`; answers what is in both, only in Figma and only in code, and writes nothing |
| `POST /rows` | `{owner, fileKey?, target?, full, scope, exhaustive?, ran?, origin?, findings[], dismissed[]?, why?, language?, dryRun?}` filed into the record by the one writer (`rows.mjs`): keys, matches, reopens and closes by owner; `scope` is required with `full`, `ran` with `full` from an owner whose scanner reports it, `why` is said on each row a full run closes; any other field is refused; `dryRun` reports and writes nothing |
| `GET /health` | what the plugin probes before opening a socket |
| `GET /checkout` | `{root, data}`: the toolkit checkout this service runs and the audit folder it serves. A client finds a service by its `--data` (`services.mjs`, any checkout's), then asks this before anything else, and refuses one running another checkout, naming both |
| `POST /restart-when-idle` | look for a changed bound file now and, stale and supervised, restart once idle; answers `{stale, supervised, plugin}` (`check-services.mjs`) |

It binds to `127.0.0.1` only, **and that is not the protection** — the attacker's
code runs in the victim's browser, so `localhost` is reachable from any page the
user visits. A cross-site POST carrying `text/plain` is a CORS *simple* request:
no preflight, no consent, and the reply need never be read because running the
code is the whole attack. So every route checks `Origin` against this service's
own, with `/health` the one exception, because the plugin probes it from its own
sandbox origin before opening the socket.

**Every call says whether it reads or writes, and a write into a library is refused unless it was asked for.** `does` is `'reads'` (nothing in the file changes but what the run itself puts there and clears) or `'writes'`; a call with neither is refused, and one naming no file is asked about the file it would reach. A write into a file a project registers also needs `asked`, the act the person asked for, one of `draw-target.mjs` `ASKED`: the dashboard's fix a person runs, the contract editor's confirmed update, a screen drawn in place, an approved screens repair, a comment. Any other words are refused, and the door prints the act each time. The question has one owner, `draw-target.mjs` `sendRefusal`, and the cloud (`cloud-draw.mjs` `cloudExec`) asks it too. A read is judged by what its code calls, held to the plugin typings: one that may write, or cannot be told, is refused unless the caller names the kind of what it leaves there (`leaves`, one of `draw-target.mjs` `KINDS`) and that kind lists every such call. A write outside the kind, an unknown kind or free words is refused, naming it.

**A session can use the same bridge.** When the figma-console MCP reports no files
connected, the project's service may still hold them: `GET /status` lists them, and
`POST /exec` with `{ code, fileKey, timeout, does: 'reads' }` (and `leaves`, where the code is not shown to write nothing: the service's log then says what it may write beside the kind of write `leaves` names) and the header
`origin: http://localhost:<port>` runs the code in the file named; the value comes
back at `result.result`. A project's dashboard runs on demand and may sit off its own port: find it by its folder (`services.mjs`, `ensureServiceFor`), never by the project block's `port`.
`bin/audit` (`audit-session.mjs`) is that path for an audit with no API key, the stages the list gives a session, through
`runStages`: the scanners and the facts read (300 s, as the page's) through `/exec`, the tokens and icons checks in node, a
stage that fails stopping only itself, the session's judgement, then `/rows`, dry-run first. The facts read is sent the file's
settings, as the router sends the plugin them (`pages.iconPages` among them). A run is recorded with the components scan's
measures and what the tokens and icons stages read (`liveMeasures`: collections, variables, styles, icon sets and icons), so a
tokens or icons file with no component set gets one; none where a stage stopped. A file routed as the icons library whose read
found no icon page, or no icon on it, stops the icons stage, and `--file` refuses such a payload: a walk of nothing is no clean run. The page's Audit does the
same: its read takes the file's settings and roles from `/scripts?file=<key>`, and `/library-checks` sends the measures. Its filing half (`--file`) is held by
`test-session.mjs` on a real service over a scratch project; the scanning half needs a file open in Figma and is not run.

## Shared vs per-project — the thing to get right

| Shared — this directory, one copy | Per-project — `<project home>/audit/<fileKey>.json`, one per library |
|---|---|
| `server.mjs`, the page in `tools/docs-site/src/dashboard/` | rows, runs, scores, fingerprints, measures |
| the skill's `scanner/*`, `rows.mjs` | settings and rulings — in the project's context document and `decisions.md`, not the record |
| the checks, the scoring model, the queue's shape | `libraries/<fileKey>` — name, title, Figma URL |

**Every project runs these same files with a different `--data`**, so a change to
the page, the server or the scripts reaches all of them at once — when, is the
table under [*Changing it*](#changing-it--what-propagates-and-what-needs-a-restart). Nothing is copied, so nothing drifts.

The scripts are served at `/scripts` rather than stored in each record, and that
is deliberate: they lived in the record first, which meant a new check reached
whichever projects someone remembered to update while the rest kept running last
month's scanner and reporting as current.

**Adding a check** happens entirely in the skill, never here:

1. the check itself in `scanner/audit.js`;
2. its rule mapped to a bucket in `scanner/buckets.json`;
3. its entry added or flipped to `status: "scanner"` in `scanner/checks.json` —
   a check absent there is invisible to the About tab and to scoring's
   "unscanned" arithmetic;
4. its rule mapped to a dimension in `scanner/scoring.json`, if it should move
   the score;
5. any project-specific opinion — a scale, a collection name, an accepted
   exception — read from that project's `audit-settings` block and `decisions.md` rulings
   in its context document (`/context`), never hard-coded. A
   check naming one library's scale reports false findings in the next project;
   it once produced 157 of them.

This service needs no change and no restart for any of it.

**A new project** needs its `figma-design-system/` folder with a context document carrying an `audit-settings` block and a `port` in its project block; the service finds it and creates each library's record on its first audit.

## Operating notes

- A service restart (`launchctl kickstart -k gui/$(id -u)/com.toolkit`) does not reload an open tab and disconnects every Figma file; the Desktop Bridge is reopened in each. Ask for a page refresh before any page-code test.
- Probe a writing route with a dry run (`rows.mjs --dry-run`): a probe without it wrote a test ruling into a real project's rulings log.
- An uncommitted audit record may be a reset waiting for its re-audit: check `git log` for the reset commit before leaving it.
- "The library published list came back empty" can be a 23 s `getAvailableLibraryVariableCollectionsAsync` past its bound, not a dead API (2026-09-29): time it by hand before blaming Figma.
- A low-effort judge that drops a finding no ruling covers is re-measured on a small library before its effort is raised.

## The record

One record per LIBRARY (`audit/<fileKey>.json`) — a library is a Figma file and two files have two runs, so one record could not say that web had been audited and mobile had not. Version-controlled beside the project's design
system context document. Same shape the skill already writes:
`libraries` · `rows` · `runs` · `scores` · `fingerprints` · `asks`. Results only: settings and rulings are read from the context document and `decisions.md`.

Rows are keyed on the finding, never on a bucket number — numbers renumber every
render, and a key that renumbers reattaches last run's ruling to whatever now
sits in that position.

## Test

```sh
node tools/figma-audit/test-rows.mjs           # the record's one writer, on fixture records
node tools/figma-audit/test-fix-queue.mjs      # the queue text, against the golden files in fixtures/
node tools/figma-audit/test-routes.mjs         # the HTTP routes, on a real service over a scratch project
node tools/figma-audit/test-claude.mjs         # the /claude proxy and its cap, against a fake API; the port guard
```

Each `test-*.mjs` here names what it holds in its first lines; `bin/check` runs every one by discovery, and `check-services.mjs` against the services running. `audit-row.mjs` (a row's component, and whether it is open) is the one definition the row writer and the dashboard share; `judge-rules.mjs` (what the judge is told about a library's conventions and rulings) the one the dashboard and the Audit lite plugin share.
