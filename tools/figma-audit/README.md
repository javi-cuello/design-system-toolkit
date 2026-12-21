# Figma audit

This folder is a local service that serves each project's docs site, with the audit dashboard as its Audits page. The service talks to Figma through the Desktop Bridge plugin, so an audit can read the open file. Press **Audit** on the page and it runs the audit skills' own scanners on the library. It files what they find in the project's audit record and shows the queue. It also rebuilds the docs site whenever its inputs change, and publishes it where the project asks.

The audits belong to the skills, not to this service. It runs their scanners and holds no checks of its own. A session can also audit with the Figma bridge alone, so the service is optional. See [What the service runs](REFERENCE.md#what-the-service-runs).

## What it needs

- Node 22.23.4+ and the docs engine's packages, installed once. The steps are in [docs/setup.md](../../docs/setup.md).
- Figma's desktop app with the [Desktop Bridge plugin](https://github.com/southleft/figma-console-mcp), for audits.
- An Anthropic key in `~/.figma-dashboard-key`, or an OpenAI key in `~/.figma-dashboard-openai-key`, for the chat and the audit's judgement pass. Without one the page still measures and tracks.

*Open:* the OpenAI route has met only stubbed responses in its tests, never OpenAI's live API. Running it needs an OpenAI key, set with `bin/set-key audit-openai`.

The key rules are under [Running it](REFERENCE.md#running-it).

## Run it

`install.sh` at the repo root installs the service as a login item. To run it by hand, from the repo root:

```sh
# from a toolkit branch not on origin/main, the commands here that write refuse a real project; run them on a copy:
# node tools/shared/trial.cjs copy <label>, then under the TOOLKIT_PROJECTS_ROOT it prints (tools/shared/trial.cjs)
node tools/figma-audit/server.mjs --all                                   # every project with a port, on demand
node tools/figma-audit/server.mjs --data ~/Projects/acme/figma-design-system/audit --port 9231   # one project
bin/set-key audit                                                         # macOS: store the Anthropic key (audit-openai: an OpenAI key; GitHub Copilot, Codex or any other service: REFERENCE.md)
```

To add a project, give its context document a free port from 9223 to 9232:

```json project
{"name": "Acme", "phase": "design", "port": 9232}
```

Open it at its address, `http://<label>.localhost:9220/`, which stays put. `http://127.0.0.1:9220/` lists the projects. To restart one, open `http://<label>.localhost:9220/_restart`; while an audit or a build is in progress it says so, unless you add `?now`. A dashboard starts when it is opened or a tool needs it. It stops after 10 idle minutes, which keeps the bridge's ports free for drawing. A project whose block says `publish` stays on.

Then open Figma, run the Desktop Bridge plugin in the library, and press **Audit**. A running plugin may miss a service started after it, so a tool uses the service the file is connected to. The port rules are under [Adding a project](REFERENCE.md#adding-a-project-the-port).

From a Claude session with no API key, `bin/audit <project>` runs the session's stages through this service. These are the file, the components, the variables and styles, and the icons. `--target <component>`, once per component, scans those components alone and closes no row. A stage that fails stops only itself. The session judges them.

## What it reads and writes

It reads the skills' scanners, the project's snapshot and its context document. Settings and rulings come from the context document. It writes one audit record per library, in the project's `audit` folder. The record holds results only.

Several skills write to one record, so they share one writer and one set of rules. That is [the record contract](REFERENCE.md#the-record-contract). These commands file rows, print the queue, print scores, check the running services and check the bridge can draw:

```sh
node tools/figma-audit/rows.mjs --data <record> [--payload <file>] [--dry-run]
node tools/figma-audit/fix-queue.mjs --data <record> [--file-key <key>] [--owner <skill>] [--chat] [--links] [--page] [--held-back <text>] [--not-scanned <text>]
node tools/figma-audit/scores.mjs --data <record> [--file-key <key>] [--sets <scan.json>] [--scanner <dir>] [--json]
node tools/figma-audit/probe.mjs --project <label> [--file <fileKey>]
node tools/figma-audit/check-services.mjs
```

## Calls into Figma

Every tool runs code in a file through `services.mjs` `figmaExec`, which keeps Figma from dropping the plugin. It sends one call at a time per file, and refuses a call allowed over two minutes unless the caller says why. A long job runs in short batches through `figmaBatches`, and resumes where it stopped. The rules are under [One call at a time per file](REFERENCE.md#one-call-at-a-time-per-file).

The service also runs one call at a time per file, so the dashboard page waits its turn too. The figma-console MCP's own execute tool is outside both, so it can still run beside a tool's call.

## What is in the folder

| File | Job |
|---|---|
| `server.mjs` | the service: API, Figma bridge, docs build |
| `dashboards.mjs` | `--all`: each dashboard started on demand, through the front door on port 9220, which relays each project's address |
| `providers.mjs` | the model providers the chat and judgement call: Anthropic, else OpenAI |
| `frames.mjs` | the WebSocket transport |
| `rows.mjs` | the record's one writer |
| `stored-components.mjs` | the components audit from the stored snapshot, filed by the snapshot watch |
| `audit-row.mjs` | a row's component, and whether it is open |
| `fix-queue.mjs` | prints the open rows |
| `scores.mjs` | prints component scores |
| `score-model.mjs` | the score arithmetic |
| `judge-rules.mjs` | what the judge is told |
| `breaking.mjs` | files breaking changes |
| `bound.mjs` | the files a dashboard restarts on |
| `audit-session.mjs` | the `bin/audit` path |
| `targets.mjs` | the components `bin/audit --target` names, and the stage that runs for them |
| `stages.mjs` | reads the audit's list of stages, and holds the one loop every runner runs it with |
| `lucide.mjs` | the icon importer's Lucide release |
| `probe.mjs` | checks the bridge can draw |
| `check-services.mjs` | checks running services |
| `check-breaking.mjs` | checks each project's breaking-change rows against its live grades (a warning in bin/check) |
| `services.mjs` | finds running services; `figmaExec`, the one client for code run in Figma, and `figmaBatches` |

The routes, the page's constraints and what needs a restart are in [REFERENCE.md](REFERENCE.md).

## How it fits

- The [docs site engine](../docs-site/README.md) holds the dashboard page itself.
- The [figma-components-audit](../../skills/figma-components-audit/SKILL.md) skill owns the main scanner and its checks.
- The [figma-project-audit](../../skills/figma-project-audit/SKILL.md) skill decides which stages run.

## Test

```sh
node tools/figma-audit/test-rows.mjs           # the record's one writer, on fixture records
node tools/figma-audit/test-stored-components.mjs  # the components audit filed from a stored snapshot
node tools/figma-audit/test-fix-queue.mjs      # the queue text, against the golden files in fixtures/
node tools/figma-audit/test-routes.mjs         # the HTTP routes, on a real service over a scratch project
node tools/figma-audit/test-claude.mjs         # the /claude proxy and its cap, against a fake API; the port guard
node tools/figma-audit/test-services.mjs       # figmaExec's lock and budget, figmaBatches, no service started beside a connected one
```

Each test names what it holds in its first lines. `bin/check` runs every one. See [Test](REFERENCE.md#test).
