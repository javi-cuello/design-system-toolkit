# Audit lite

This Figma plugin audits a library's components, variables, styles and icons, or a product file's screens. It saves one Markdown report. You upload it to any AI chat and type **show me results**. It shows the results in the chat, or as a page when asked. It judges the findings into the dashboard's three buckets.

It needs no bridge plugin, toolkit checkout, Node or project setup. It runs the stages that [figma-project-audit](../../skills/figma-project-audit/SKILL.md)'s `stages.json` gives it, with the full audit's own scripts. `sync.mjs` copies them in.

## Run

1. In Figma desktop, go to Plugins → Development → Import plugin from manifest, and pick this folder's `manifest.json`.
2. Open the library and run **Audit lite**.
3. If the project has a context document, upload it. Use **Upload…** in the Context document section of the **Settings** tab, and pick `decisions.md` with it where the project keeps one.
4. Without one, turn on the **Draft one** switch there. The chat then drafts one from the file along with the results.
5. Untick any check you do not want; On a product file, Screens' seven checks show on their own, Changes no property allows among them. The open page's checks show at once; Run waits until the whole file is read.
6. Under **What to audit?**, pick **Whole file** or **Selection**: Selection needs components or screens selected. Press **Run audit**. The report downloads as `audit-<file>-<date>.md`.
7. Upload the report to the chat and type `show me results`.
8. For a page, ask the chat: it gives an HTML file to open in a browser.

The chat writes a Markdown results file only when asked. A 71-component library takes about a minute.

A changed manifest needs a re-import, not "Run last plugin".

## Rulings

Rulings live only in the project's rulings log, `decisions.md` beside the context document. A project that has not moved it yet keeps it in the document's section 6. To record them:

1. Decide in the chat.
2. Ask the chat for the updated rulings log.
3. Upload it with the context document, both at once, with **Upload…** in the Context document header.

Every later run judges by them.

## What it does not do

- Without a context document, it uses the toolkit's house conventions, listed in the report. The chat drops a finding that only says the library follows another convention, and offers a starter document.
- Checks whose settings are not set do not run, and the report says which.
- With a document, it reads that file's settings and the rulings, as the full audit does. A document for another file is taken for this one. It never writes the document.
- It skips the stages only the full audit runs: the code-target validator, the token link check and the design-to-code comparison. The report names them.
- It does not check icon names against a published icon set.
- On screens it never sees layout. Use is judged from descriptions and counts ([figma-screens-audit](../../skills/figma-screens-audit/SKILL.md)).
- Unused tokens: only this file's own uses count.
- It changes nothing itself; the chat fixes the rows you name through Figma's connector, or as steps without it. It keeps no record and has no dashboard: [figma-project-audit](../../skills/figma-project-audit/SKILL.md) does.

## Files

| File | What it is |
|---|---|
| `code.js` | The plugin. Its generated block is written by `sync.mjs`, never by hand. |
| `instructions.md` | What the chat does with the report. |
| `report.html` | The full audit's results page: figma-components-audit publishes it, filled, through `tools/figma-audit/fix-queue.mjs --page`. `sync.mjs` builds it into `code.js` for that. |
| `tests/test-audit-lite.mjs` | Builds a report from fixtures, runs the stages against a fake Figma and renders the page. |

The generated block holds the list of stages, the audit scripts and the snapshot plugin's facts mode. It holds what a screen may set inside a placed component (`tools/shared/overrides.mjs`). It holds the full audit's context-document readers, discovery, judging prompt and house settings, and copies of `instructions.md` and `report.html`. Its check, `sync.mjs --check`, fails when the block differs from its sources.

The test checks that a context document gives the settings and rulings the full audit reads from it. Its document is `tests/fixtures/design-system-context.md`.

## Data this plugin stores

It keeps the context document picked for a file, its name and text. That sits in the plugin's client storage on this machine, keyed by the file. **Remove** deletes it.

A document written for one other file, as for a library you duplicated, is taken under this file's key. One naming several files asks which applies.

It keeps the checks you unticked, as `stages-off`, in the same storage. That list is one for every file.

Nothing is written to the Figma file: rulings travel in the uploaded documents, and the report is a download. Versions 0.7 to 0.10 kept rulings as plugin data; 0.11 on neither reads nor writes it.

The `teamlibrary` permission lets discovery read the variable collections that the file's enabled libraries publish.

## Test

```sh
node plugins/audit-lite/sync.mjs --check
node plugins/audit-lite/tests/test-audit-lite.mjs
```

`bin/check` runs both.
