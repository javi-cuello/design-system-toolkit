# Code snippet

A code snippet shows read-only code: inline in a sentence, as a single-line command, or as a block with a copy button. This page owns the component in design, in Figma and in code. The markup, the scroll rule and the copy announcement stay in [html-semantics: *Code samples and live examples*](../../code/html-semantics.md#code-samples-and-live-examples). Snippets under a documented example stay in [documentation: *Examples*](../profiles/documentation.md#examples-do-and-dont-live-examples-code). The mono face and its size stay in [visual: *Type for UI and long-form content*](../design/visual.md#type-for-ui-and-long-form-content), *Code face*. Copying a value in a panel stays in [property editors: *Read-only inspect list*](../patterns/property-editors.md#read-only-inspect-list). Related: [button](button.md), [tooltip](tooltip.md), [text input](text-input.md).

```kb-facts
{
  "kind": "code-snippet",
  "parts": [
    {"part": "inline", "element": "code", "role": "code", "name": [], "aria": [], "pseudo": [], "keys": [], "focus": []},
    {"part": "block", "element": "pre", "role": "region", "name": ["aria-label", "aria-labelledby"], "aria": ["aria-label", "aria-labelledby"], "pseudo": [":focus-visible"], "keys": [], "focus": ["self"]},
    {"part": "copy", "element": "button", "role": "button", "name": ["content", "aria-label"], "aria": ["aria-label"], "pseudo": [":hover", ":active", ":focus-visible", ":disabled"], "keys": ["Enter", "Space"], "focus": ["self"]},
    {"part": "status", "element": null, "role": "status", "name": [], "aria": [], "pseudo": [], "keys": [], "focus": []}
  ],
  "sources": ["https://html.spec.whatwg.org/multipage/text-level-semantics.html#the-code-element", "https://html.spec.whatwg.org/multipage/grouping-content.html#the-pre-element", "https://www.w3.org/TR/wai-aria-1.2/#generic", "https://www.w3.org/TR/wai-aria-1.2/#region", "https://www.w3.org/TR/wai-aria-1.2/#status", "https://www.w3.org/TR/html-aam-1.0/"]
}
```

## Overview

**Use when / don't use**
- [strong] Inline code and a code block are two components. Atlassian ships `Code` and `CodeBlock`, Elastic `EuiCode` and `EuiCodeBlock`, Carbon a `type` of `inline` or `multi` ([Atlassian types](https://unpkg.com/@atlaskit/code@20.1.0/dist/types/internal/types.d.ts); [EuiCode](https://raw.githubusercontent.com/elastic/eui/main/packages/eui/src/components/code/code.tsx); [Carbon CodeSnippet.tsx](https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/react/src/components/CodeSnippet/CodeSnippet.tsx)).
- [moderate] Read-only code only. PatternFly's block holds read-only code (the PatternFly kit, read 2026-12-22); Cloudscape's code view is for displaying read-only code snippets and code editing goes to its separate code editor ([Cloudscape code view](https://cloudscape.design/components/code-view/)).
- [weak] A value to copy in a settings panel is a copy control on the value, not a snippet ([property editors](../patterns/property-editors.md#read-only-inspect-list)).

**Anatomy**
- [strong] A block holds the code lines, optional line numbers, an actions area with copy, and an optional show-more control. PatternFly names four parts: snippet, actions, tooltip and show more ([PatternFly code block](https://www.patternfly.org/components/code-block/design-guidelines)). Carbon and Elastic draw the same parts (the Carbon kit, read 2026-12-22; the Elastic kit, read 2026-12-22).
- [moderate] Inline code is the code text on a tinted ground, sized to the sentence (the Atlassian kit, read 2026-12-22; the Primer kit, read 2026-12-22).

## Inline code

**Use when / don't use**
- [moderate] Short strings in running text: Carbon's "within bodies of text", Atlassian's "short strings of code snippets inline with body text" ([Carbon code snippet](https://carbondesignsystem.com/components/code-snippet/usage/); [Atlassian code](https://atlassian.design/components/code/usage)).
- [weak] Not for code that runs past a line: Carbon says "Refrain from having inline code snippets that extend to multiple lines." ([Carbon code snippet](https://carbondesignsystem.com/components/code-snippet/usage/)).

**How**
- [required] Mark code with `code`, user input with `kbd` and program output with `samp` ([HTML, the `code` element](https://html.spec.whatwg.org/multipage/text-level-semantics.html#the-code-element)).
- [contested] **Whether inline code copies on press.** Carbon's inline snippet is a copy button around the `code` unless `hideCopyButton` is set ([Carbon CodeSnippet.tsx](https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/react/src/components/CodeSnippet/CodeSnippet.tsx)). Atlassian, Elastic and Primer keep it as text (the Atlassian, Elastic and Primer kits, read 2026-12-22).
- [moderate] Its size follows the text around it. Primer's kit offers one value per text style; Elastic's a `Size` axis (the Primer kit, read 2026-12-22; the Elastic kit, read 2026-12-22). The ratio is visual's *Code face*.

**Cases**
- A file path in a sentence is set in bold → `code`, so it reads as code and copies cleanly.
- Inline code wraps mid-token across two lines → shorten it, or move it to a single-line command.

**Accessibility**
- [required] Text and tint meet WCAG 1.4.3 against each other; Atlassian asks for "a minimum contrast ratio of 4.5:1" ([Atlassian code](https://atlassian.design/components/code/usage)).
- [required] An inline copy button is a button with a name, the copy rules below (WCAG 4.1.2).

**Build**
- [weak] A visual component, `<code>` styled by the base layer, with no script unless it copies (code-standard rule 8).

**Check**
- *Script* could flag a `code` element whose text runs over 60 characters inside a paragraph.
- *Judgement*: is each inline code a real token the reader would type or find?

**Sources.** Carbon and Atlassian usage pages and the HTML spec as linked; the kits as read. They agree on short inline text and differ on whether it copies.

## Code blocks

**Use when / don't use**
- [moderate] Several lines of code, or one line too long for a sentence: Carbon's `multi`, PatternFly's variant for two or more lines (the PatternFly kit, read 2026-12-22; [Carbon code snippet](https://carbondesignsystem.com/components/code-snippet/usage/)).

**How**
- [strong] Long lines scroll by default; that rule is html-semantics'. Carbon (`wrapText`), Atlassian (`shouldWrapLongLines`), Cloudscape (`wrapLines`) and Elastic (`whiteSpace`) ship wrapping as an option. Elastic alone wraps by default ([code_block.tsx](https://raw.githubusercontent.com/elastic/eui/main/packages/eui/src/components/code/code_block.tsx); [Cloudscape interfaces](https://raw.githubusercontent.com/cloudscape-design/code-view/main/src/code-view/interfaces.ts)).
- [weak] A fade at the right edge shows more code past it (Carbon's `--has-right-overflow`, [_code-snippet.scss](https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/styles/scss/components/code-snippet/_code-snippet.scss)).
- [strong] A long block is capped and opens on request. Carbon collapses past 15 rows with a "Show more" ghost button; PatternFly has show more and less; Elastic takes an `overflowHeight` ([Carbon CodeSnippet.tsx](https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/react/src/components/CodeSnippet/CodeSnippet.tsx); [PatternFly code block](https://www.patternfly.org/components/code-block/design-guidelines)).
- [contested] **Line numbers on by default.** Atlassian's `showLineNumbers` defaults to true; Cloudscape's `lineNumbers` and Elastic's `lineNumbers` default to false ([Atlassian types](https://unpkg.com/@atlaskit/code@20.1.0/dist/types/internal/types.d.ts); [Cloudscape interfaces](https://raw.githubusercontent.com/cloudscape-design/code-view/main/src/code-view/interfaces.ts)).
- [moderate] Line numbers stay out of the copied text. Elastic draws them with CSS `content` and `user-select: none`; Cloudscape marks them `aria-hidden` ([code_block_line.styles.ts](https://raw.githubusercontent.com/elastic/eui/main/packages/eui/src/components/code/code_block_line.styles.ts); [Cloudscape internal.tsx](https://raw.githubusercontent.com/cloudscape-design/code-view/main/src/code-view/internal.tsx)).
- [moderate] A chosen line can be highlighted: Atlassian's `highlight="1-5,7"` and Elastic's `lineNumbers.highlight` ([Atlassian types](https://unpkg.com/@atlaskit/code@20.1.0/dist/types/internal/types.d.ts); [code_block.tsx](https://raw.githubusercontent.com/elastic/eui/main/packages/eui/src/components/code/code_block.tsx)).

**Cases**
- A YAML file wraps at the panel edge, and its indentation reads wrong → scroll, since WCAG 1.4.10 exempts layout with meaning ([Understanding Reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html)).
- A pasted script carries "1 2 3" before each line → the numbers were text; draw them outside the copied text.
- A 400-line log opens in full and pushes the page down → cap it, with a show-more button.

**Accessibility**
- [required] A scrolling block takes focus and a name; html-semantics owns it (axe `scrollable-region-focusable`). A name on a bare `pre` is prohibited, since its role is `generic` ([WAI-ARIA 1.2 generic](https://www.w3.org/TR/wai-aria-1.2/#generic)).
- [weak] So the named block takes `role="region"`; Cloudscape adds the role only when a label is given ([Cloudscape internal.tsx](https://raw.githubusercontent.com/cloudscape-design/code-view/main/src/code-view/internal.tsx)).
- [required] A highlighted line is not told by colour alone (WCAG 1.4.1). Atlassian announces it through `highlightedStartText` and `highlightedEndText`.

**Build**
- [required] Markup and escaping are html-semantics' and security's ([escaping by context](../../code/security.md#escaping-by-context-xss)).
- [weak] Show more is a script enhancement; with no script the block shows in full (code-standard rule 20).

**Check**
- *Script* could flag a scrolling `pre` with `aria-label` and no role, and a line number inside the copied text.
- *Judgement*: does the code keep its meaning at 320 CSS pixels wide?

**Sources.** Carbon, Atlassian, Cloudscape, Elastic and PatternFly as linked. They agree on scroll, a wrap option and a cap; they differ on line numbers by default.

## Single-line commands

**Use when / don't use**
- [moderate] One command the reader pastes into a terminal: Carbon's `single` type, Cloudscape's copy to clipboard ([Carbon code snippet](https://carbondesignsystem.com/components/code-snippet/usage/); [Cloudscape copy to clipboard](https://cloudscape.design/components/copy-to-clipboard/)).

**How**
- [contested] **What it is built as.** Carbon scrolls the line sideways in a focusable read-only `textbox`. PatternFly's `ClipboardCopy` is a read-only input with a button. Cloudscape's inline variant truncates with an ellipsis unless `wrapText` ([Carbon CodeSnippet.tsx](https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/react/src/components/CodeSnippet/CodeSnippet.tsx); [ClipboardCopy.tsx](https://raw.githubusercontent.com/patternfly/patternfly-react/main/packages/react-core/src/components/ClipboardCopy/ClipboardCopy.tsx); [Cloudscape copy interfaces](https://raw.githubusercontent.com/cloudscape-design/components/main/src/copy-to-clipboard/interfaces.ts)).
- [moderate] The copied text is the whole value, apart from what shows: Carbon's `copyText`, Cloudscape's `textToCopy` beside `textToDisplay`.
- [weak] The command must run as copied: "Make sure the code is using the correct syntax so that the code will not break" ([Carbon code snippet](https://carbondesignsystem.com/components/code-snippet/usage/)).

**Cases**
- A command shows a `$ ` prompt and the paste fails → keep the prompt out of the copied text.
- A long token is cut with an ellipsis, and the copy holds only the visible part → copy the full value.

**Accessibility**
- [required] A truncated value is available in full to every reader (WCAG 1.3.1); the copy is not its only route.

**Build**
- [weak] A block of one line, with the block's scroll and copy rules; no separate element.

**Check**
- *Script* could compare the copied string with the source value.
- *Judgement*: does the pasted command run?

**Sources.** Carbon, PatternFly and Cloudscape as linked; they differ on the form and agree the copy holds the whole value.

## Copy buttons

**Use when / don't use**
- [moderate] Optional per snippet: Carbon calls copy "optional", Elastic's `isCopyable` defaults to false ([Carbon code snippet](https://carbondesignsystem.com/components/code-snippet/usage/); [code_block.tsx](https://raw.githubusercontent.com/elastic/eui/main/packages/eui/src/components/code/code_block.tsx)).

**How**
- [required] The button, the clipboard call and the status message are html-semantics' (WCAG 4.1.2, 4.1.3).
- [strong] An icon-only button in the block's top corner. Carbon names it "Copy to clipboard", Elastic "Copy", Cloudscape through `copyButtonAriaLabel` ([Carbon CodeSnippet.tsx](https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/react/src/components/CodeSnippet/CodeSnippet.tsx); [code_block_copy.tsx](https://raw.githubusercontent.com/elastic/eui/main/packages/eui/src/components/code/code_block_copy.tsx)). Its name is code-standard rule 18's.
- [strong] A visible confirmation beside the button: Carbon's "Copied!" tooltip, PatternFly's "Successfully copied to clipboard!", Cloudscape's success popover ([Copy.tsx](https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/react/src/components/Copy/Copy.tsx); [ClipboardCopy.tsx](https://raw.githubusercontent.com/patternfly/patternfly-react/main/packages/react-core/src/components/ClipboardCopy/ClipboardCopy.tsx)).
- [moderate] It fades after about two seconds: Carbon's `feedbackTimeout` is 2000 ms, PatternFly's `exitDelay` 1500 ms.
- [weak] Cloudscape also shows an error text when copying fails ([Cloudscape copy interfaces](https://raw.githubusercontent.com/cloudscape-design/components/main/src/copy-to-clipboard/interfaces.ts)).

**Cases**
- The copy icon turns into a tick and nothing is announced → keep the tick, and add the status message.
- Three blocks each have a button named "Copy" → name what each copies, as `Copy install command`.

**Accessibility**
- [required] WCAG 4.1.2 and 4.1.3 as html-semantics gives them; the tooltip is [tooltip](tooltip.md)'s, never the only feedback.
- [required] The button meets the target size (WCAG 2.5.8; figma-standard rule 26).

**Build**
- [required] A [button](button.md), icon-only (code-standard rule 18), added by the script (code-standard rule 20).

**Check**
- *Script* could press each copy button and read the clipboard and the status text.
- *Judgement*: is each button's name distinct where several share a page?

**Sources.** Carbon, PatternFly, Cloudscape and Elastic as linked. They agree on an icon button with a short visible confirmation.

## Syntax highlighting

**Use when / don't use**
- [moderate] Code in a known language: Atlassian's `language` and Elastic's `language` both highlight through Prism grammars ([Atlassian types](https://unpkg.com/@atlaskit/code@20.1.0/dist/types/internal/types.d.ts); [code_block.tsx](https://raw.githubusercontent.com/elastic/eui/main/packages/eui/src/components/code/code_block.tsx)).
- [weak] An unknown language shows as plain text: Atlassian treats it as `text`. Carbon ships no highlighting ([Carbon CodeSnippet.tsx](https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/react/src/components/CodeSnippet/CodeSnippet.tsx)).

**How**
- [strong] The language is a `language-` class on the `code`, in html-semantics' markup; the [HTML spec](https://html.spec.whatwg.org/multipage/text-level-semantics.html#the-code-element) suggests it.
- [moderate] Code reads left to right on a right-to-left page. Cloudscape sets `dir="ltr"`; Atlassian warns of bidirectional characters by default ([Cloudscape internal.tsx](https://raw.githubusercontent.com/cloudscape-design/code-view/main/src/code-view/internal.tsx); [Atlassian types](https://unpkg.com/@atlaskit/code@20.1.0/dist/types/internal/types.d.ts)).
- [weak] Atlassian's warning says such characters "could be used to obscure malicious code" (`hasBidiWarnings`; [Atlassian types](https://unpkg.com/@atlaskit/code@20.1.0/dist/types/internal/types.d.ts)).

**Cases**
- Comments are grey at 3:1 on a dark block → each token colour meets 1.4.3 in both themes.
- A Hebrew page mirrors a code block and its indentation → force `dir="ltr"` on the block.

**Accessibility**
- [required] Every token colour meets WCAG 1.4.3 against the block's ground, in every theme; a code block as a theme scope is visual's.
- [required] Highlighting adds no meaning the text lacks (WCAG 1.4.1).

**Build**
- [weak] Token colours are tokens of their own, one per token kind (code-standard rule 22).

**Check**
- *Script* could measure each token colour against the block ground, in each theme.
- *Judgement*: does the code read in full with colour removed?

**Sources.** Atlassian, Elastic, Cloudscape and Carbon as linked, with the HTML spec on `language-`.

## In Figma

**Layers**
- [required] Auto layout, layers named for their role: `Code`, `Line numbers`, `Actions`, `Copy` (figma-standard rules 10 and 33).
- [contested] **How the lines are drawn.** Atlassian and Elastic build a block from a `Code line` part with a number and a highlight. Carbon and Cloudscape draw one code layer beside one numbers layer (the Atlassian, Elastic, Carbon and Cloudscape kits, read 2026-12-22).
- [weak] Inline code is placed beside text layers, never inside a run (the Elastic kit, read 2026-12-22; visual's *Code face* says why). It stays outside the paragraph (figma-standard rule 53).

**Properties**
- [required] The code is a text property (figma-standard rule 37): Carbon `Code text`, Primer `Code`, Atlassian `label`.
- [strong] A line-numbers boolean: Carbon `Numbers`, Atlassian `showLineNumbers`, Elastic `lineNumbers` (the Carbon, Atlassian and Elastic kits, read 2026-12-22).
- [strong] A copy boolean above the layer it shows: Carbon `Copy`, Elastic `isCopiable`, PatternFly `Action 1`… (figma-standard rule 5; the Carbon, Elastic and PatternFly kits, read 2026-12-22).
- [required] Names in the code's words (figma-standard rules 21 and 56).

**Variants and states**
- [contested] **One set per form, or one block set.** Carbon draws `Code snippet - Inline`, `- Single line` and `- Multi-line`. Atlassian, Elastic and Cloudscape draw one block set and one inline set (the kits, read 2026-12-22).
- [contested] **A size axis on inline code.** Primer's `Size` follows the text style; Elastic's has three sizes; Atlassian's has none (the Primer, Elastic and Atlassian kits, read 2026-12-22).
- [moderate] An expanded False/True: Carbon's `Expanded`, PatternFly's `Expandable` (the Carbon and PatternFly kits, read 2026-12-22).
- [weak] A wrap axis: Atlassian's `shouldWrapLongLines` (the Atlassian kit, read 2026-12-22).
- [required] Only the copy button and a focusable block carry states (figma-standard rules 36 and 39). Carbon's inline set is a button, so it draws hover, focus, active and copied.
- [required] Copy feedback the kit cannot animate is an annotation (figma-standard rule 52).

**Tokens**
- [required] Fills, padding and radius bound (figma-standard rules 28 and 29); text meets figma-standard rule 32 in every mode.
- [weak] The code font family is a variable: Carbon, Cloudscape and Primer bind `fontFamily` (the kits, read 2026-12-22).
- [weak] Token colours per text range, as Elastic's highlighting example draws them (the Elastic kit, read 2026-12-22).
- [required] Component tokens follow figma-standard rule 49: `Component/Code snippet/Container/background`.

**Check**
- *Script*: figma-components-audit runs the rules cited above.
- *Judgement*: does each boolean match a prop the code has?

**Sources.** The Carbon, Atlassian, Cloudscape, Elastic, PatternFly and Primer kits, read 2026-12-22. They agree on booleans for line numbers and copy; they differ on sets and line parts.

## Alignment with code

**Structure**
- [contested] Carbon's three sets map to one `CodeSnippet` with a `type`. Atlassian and Elastic map two sets to two components ([Carbon CodeSnippet.tsx](https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/react/src/components/CodeSnippet/CodeSnippet.tsx); [Atlassian types](https://unpkg.com/@atlaskit/code@20.1.0/dist/types/internal/types.d.ts)).
- [weak] Atlassian's axes copy its props exactly: `shouldWrapLongLines`, `showLineNumbers` (the Atlassian kit, read 2026-12-22).

**Mapping**
- [required] The mapping, under code-standard rules 9 and 10 ([figma-handoff: *Variants to attributes*](../../code/figma-handoff.md#variants-to-attributes)):

  | Figma | Code |
  |---|---|
  | `Code` | the code, children |
  | `Line numbers` | Atlassian `showLineNumbers`, Elastic and Cloudscape `lineNumbers` |
  | `Copy` | Elastic `isCopyable`; Carbon `hideCopyButton`, inverted |
  | `Wrap` | Atlassian `shouldWrapLongLines`, Cloudscape `wrapLines`, Carbon `wrapText` |
  | `Expanded` | Carbon's show-more state |

**States**
- [required] The browser sets `:hover`, `:active` and `:focus-visible` on the copy button, and `:focus-visible` on a scrolling block (figma-standard rule 51).
- [moderate] Copied is a script state: Carbon draws it beside Active; Cloudscape a popover (the Carbon and Cloudscape kits, read 2026-12-22).
- [moderate] Disabled is a prop: Carbon's `disabled`, Cloudscape's `disabled` with a `disabledReason`.

**Differences**
- [weak] Elastic's kit says `isCopiable` for the code's `isCopyable` (the Elastic kit, read 2026-12-22).
- [weak] Carbon's kit has a `Numbers` boolean with no code prop behind it (the Carbon kit, read 2026-12-22).
- [weak] Carbon's `Skeleton` state is a loading placeholder, not a state of the snippet.

**Check**
- *Script*: the component contract lists each boolean beside its prop; one with no partner is a finding unless *Differences* names it (design-code-parity).
- *Judgement*: is every Figma boolean a prop in code, word for word?

**Sources.** Carbon, Atlassian, Elastic and Cloudscape source and kits as linked and read.

## In code

**Element**
- [required] Inline is `code`; a block is `pre` around `code` (HTML spec, [the `pre` element](https://html.spec.whatwg.org/multipage/grouping-content.html#the-pre-element)).
- [weak] A scrolling block named by `aria-label` takes `role="region"` (Cloudscape); Carbon uses a read-only `textbox` instead.

**Props**
- [strong] `language`, `lineNumbers`, `wrap` and a copy switch recur across Atlassian, Elastic and Cloudscape, as *Mapping* lists.
- [moderate] Labels are props for translation: Carbon's `feedback` and `aria-label`, Cloudscape's `i18nStrings`.

**Check**
- *Script*: the parity loop compares each prop with its frame (design-code-parity).
- *Judgement*: do the props name the same things as Figma's booleans?

**Sources.** The HTML spec and the systems' source as linked.
