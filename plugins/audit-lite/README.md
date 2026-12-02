# Audit lite

This Figma plugin audits a library's components, variables, styles and icons, or a product file's screens. It saves one Markdown report. You upload it to any AI chat and type **show me results**. It asks: in the conversation, or as a page? It judges the findings into the dashboard's three buckets.

It needs no bridge plugin, no toolkit checkout, no Node and no project setup. It runs the stages that [figma-project-audit](../../skills/figma-project-audit/SKILL.md)'s `stages.json` gives it, with the full audit's own scripts. `sync.mjs` copies them in.

## Run

1. In Figma desktop, go to Plugins → Development → Import plugin from manifest, and pick this folder's `manifest.json`.
2. Open the library and run **Audit lite**.
3. If the project has a context document, upload it. Use **Upload…** in the Context document section of the **Settings** tab.
4. Without one, turn on the **Draft one** switch there. The chat then drafts one from the file along with the results.
5. Untick any check you do not want. Only checks that apply to the file are shown.
6. Press **Run audit**. Nothing selected audits the whole file. Selected components, or a frame or section holding them, scope it to those. Otherwise, selected screens scope the Screens check. The report downloads as `audit-<file>-<date>.md`.
7. Upload the report to the chat, type `show me results`, and say where to show them.
8. For a page, the chat gives only the rows, as a file. Press **Save page** on the Audit tab once, open `audit-lite-results.html` and drop the file on it.

The chat writes a Markdown results file only when asked. A 71-component library takes about a minute.

A changed manifest needs a re-import, not "Run last plugin".

## The results page

The page looks like the dashboard's queue (`sync.mjs` copies its words and colours). It is the same for every run: the chat's results file fills it. It has a card per finding, filtered by component and area. Each card has a Done mark, a note, **Ask about this row** and **Record as ruling**. Ask copies a question for the chat.

Rulings live only in the context document. To record them:

1. Decide in the chat, or bring the page's **Download rulings** file to it.
2. Ask the chat for the updated context document.
3. Upload it with **Upload…** in the Context document header.

Every later run judges by them. Marks and notes stay in that browser.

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
| `report.html` | The results page. Saved by **Save page**, it takes the chat's results file. figma-components-audit publishes the same page, filled, through `tools/figma-audit/fix-queue.mjs --page`. |
| `tests/test-audit-lite.mjs` | Builds a report from fixtures, runs the stages against a fake Figma and renders the page. |

The generated block holds the list of stages, the audit scripts and the snapshot plugin's facts mode. It holds the full audit's context-document readers, discovery, judging prompt and house settings, and copies of `instructions.md` and `report.html`. Its check, `sync.mjs --check`, fails when the block differs from its sources.

The test checks that a context document gives the settings and rulings the full audit reads from it. Its document is `tests/fixtures/design-system-context.md`.

## Data this plugin stores

It keeps the context document picked for a file, its name and text. That sits in the plugin's client storage on this machine, keyed by the file. **Remove** deletes it.

A document written for one other file, as for a library you duplicated, is taken under this file's key. One naming several files asks which applies.

It keeps the checks you unticked, as `stages-off`, in the same storage. That list is one for every file.

Nothing is written to the Figma file: rulings travel in the context document, and the report is a download. Versions 0.7 to 0.10 kept rulings as plugin data; 0.11 on neither reads nor writes it.

The `teamlibrary` permission lets discovery read the variable collections that the file's enabled libraries publish.

## Test

```sh
node plugins/audit-lite/sync.mjs --check
node plugins/audit-lite/tests/test-audit-lite.mjs
```

`bin/check` runs both.
