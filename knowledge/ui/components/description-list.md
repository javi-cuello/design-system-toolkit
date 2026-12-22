# Description list

A description list shows facts about one thing as pairs: a key, such as "Status", and its value, such as "Open". Systems call it a description list (PatternFly, Polaris, Elastic), key-value pairs ([Cloudscape](https://cloudscape.design/components/key-value-pairs/)) or a summary list ([GOV.UK](https://design-system.service.gov.uk/components/summary-list/)). This page owns the component in design, in Figma and in code. It covers when pairs fit, layout, values and actions, help on a key, and groups. The `dl` element's content model is [html-semantics: *Lists, description lists and figures*](../../code/html-semantics.md#lists-description-lists-and-figures). A list or a table is [tables: *Table, list or cards*](../patterns/tables.md#table-list-or-cards). Answers shown back before a submit are [forms: *Check answers before submitting*](../patterns/forms.md#check-answers-before-submitting). A read-only inspector panel is [property editors: *Read-only inspect list*](../patterns/property-editors.md#read-only-inspect-list). How a missing value is drawn is [data: *No entry, zero and none*](../patterns/data.md#no-entry-zero-and-none). A summary list in a card is [card: *Summary and stat cards*](card.md#summary-and-stat-cards). Related: [link](link.md), [popover](popover.md), [status indicator](status-indicator.md).

```kb-facts
{
  "kind": "description-list",
  "parts": [
    {"part": "list", "element": "dl", "role": "list", "name": ["aria-labelledby", "aria-label"], "aria": ["aria-labelledby", "aria-label"], "pseudo": [], "keys": [], "focus": []},
    {"part": "row", "element": "div", "role": "generic", "name": [], "aria": [], "pseudo": [], "keys": [], "focus": []},
    {"part": "key", "element": "dt", "role": "term", "name": [], "aria": [], "pseudo": [], "keys": [], "focus": []},
    {"part": "value", "element": "dd", "role": "definition", "name": [], "aria": [], "pseudo": [], "keys": [], "focus": []},
    {"part": "heading", "element": "h2, h3, h4, h5, h6", "role": "heading", "name": ["content"], "aria": [], "pseudo": [], "keys": [], "focus": []},
    {"part": "help", "element": "button", "role": "button", "name": ["content", "aria-labelledby"], "aria": ["aria-expanded"], "pseudo": [":hover", ":focus-visible"], "keys": ["Enter", "Space"], "focus": ["self"]},
    {"part": "action", "element": "a", "role": "link", "name": ["content"], "aria": [], "pseudo": [":hover", ":focus-visible"], "keys": ["Enter"], "focus": ["self"]}
  ],
  "sources": ["https://www.w3.org/TR/html-aam-1.0/#el-dl", "https://html.spec.whatwg.org/multipage/grouping-content.html#the-dl-element"]
}
```

## Overview

**Use when / don't use**
- [strong] Use for facts about one subject, each a key with a value. GOV.UK: "Use a summary list to summarise information, for example, a user's responses at the end of a form" ([GOV.UK summary list](https://design-system.service.gov.uk/components/summary-list/)). PatternFly: "a set of terms and definitions related to a single topic" ([PatternFly description list](https://www.patternfly.org/components/description-list/design-guidelines)). Cloudscape: "lists of properties (labels) followed by their corresponding values" ([Cloudscape key-value pairs](https://cloudscape.design/components/key-value-pairs/)).
- [moderate] Its usual home is the detail page of one item. PatternFly finds it "particularly useful in context of detail pages" ([PatternFly](https://www.patternfly.org/components/description-list/design-guidelines)); Cloudscape's examples describe one resource ([Cloudscape](https://cloudscape.design/components/key-value-pairs/)).
- [moderate] Don't use it for tabular data or a plain list. GOV.UK: "Do not use it for tabular data or a simple list of information or tasks" ([GOV.UK](https://design-system.service.gov.uk/components/summary-list/)). Carbon's structured list, for "terms and definitions" and comparisons, renders a table with column headers ([Carbon structured list](https://carbondesignsystem.com/components/structured-list/usage/); [StructuredList.tsx](https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/react/src/components/StructuredList/StructuredList.tsx)).
- [weak] Don't use it for calls to action. Polaris: "Provide information that isn't action-oriented" and do "Not be used to upsell merchants" ([Polaris description list](https://raw.githubusercontent.com/Shopify/polaris/main/polaris.shopify.com/content/components/lists/description-list.mdx)).
- [weak] Don't show form fields as pairs to make them read-only. Cloudscape: "Don't use key-value pairs to display read-only controls in forms" ([Cloudscape](https://cloudscape.design/components/key-value-pairs/)).

**Anatomy**
- [strong] A list of rows, each a key and one or more values. GOV.UK names them key, value and row actions ([GOV.UK](https://design-system.service.gov.uk/components/summary-list/)). PatternFly composes `DescriptionListGroup`, `DescriptionListTerm` and `DescriptionListDescription` ([DescriptionList.tsx](https://raw.githubusercontent.com/patternfly/patternfly-react/main/packages/react-core/src/components/DescriptionList/DescriptionList.tsx)). Elastic composes `EuiDescriptionListTitle` and `EuiDescriptionListDescription` ([Elastic description list](https://eui.elastic.co/docs/components/display/description-list/)).
- [moderate] Optional parts: a help control on the key (Cloudscape's info link, PatternFly's term popover) and actions at the row's end ([GOV.UK](https://design-system.service.gov.uk/components/summary-list/)). See *Help on a key* and *Values and row actions*.
- [required] A key may carry several values, and several keys may share one value ([WHATWG `dl`](https://html.spec.whatwg.org/multipage/grouping-content.html#the-dl-element)).

## Layout: stacked, side by side and columns

**Use when / don't use**
- [contested] **The default layout.** Key above value: PatternFly, where "the term stacks vertically above the description" ([PatternFly](https://www.patternfly.org/components/description-list/design-guidelines)), Elastic (`type` `row`) and Cloudscape (sources above). Key beside value on wide screens: GOV.UK and Polaris (their styles, below). Each offers the other layout as an option or at a breakpoint.
- [strong] Side by side stacks on narrow screens. GOV.UK stacks below its tablet breakpoint ([summary list styles](https://raw.githubusercontent.com/alphagov/govuk-frontend/main/packages/govuk-frontend/src/govuk/components/summary-list/_mixin.scss)). Polaris sits side by side only from `sm` up ([Polaris styles](https://raw.githubusercontent.com/Shopify/polaris/main/polaris-react/src/components/DescriptionList/DescriptionList.module.css)). Elastic's `responsiveColumn` falls back to rows on small screens ([Elastic](https://eui.elastic.co/docs/components/display/description-list/)).

**How**
- [contested] **The key column's width.** GOV.UK sets the key at 30% and actions at 20% (GOV.UK styles). Polaris sets the term at 25% (Polaris styles). PatternFly takes `termWidth`; Elastic takes `columnWidths` (sources above).
- [moderate] **Many short pairs flow into columns.** Cloudscape layouts "can have between one and four columns" ([Cloudscape](https://cloudscape.design/components/key-value-pairs/)), fewer below `minColumnWidth`, 150px by default ([interfaces.ts](https://raw.githubusercontent.com/cloudscape-design/components/main/src/key-value-pairs/interfaces.ts)). PatternFly sets columns per breakpoint with `columnModifier`, or `isAutoFit` (DescriptionList.tsx).
- [strong] **The key is weighted, the value plain.** GOV.UK's key is bold and Polaris's term semibold (their styles). The Cloudscape, PatternFly and Elastic kits give only the key a bold or semibold weight (*In Figma*). Elastic's `textStyle` `reverse` "works best for key/value type content" ([Elastic](https://eui.elastic.co/docs/components/display/description-list/)).
- [moderate] **Rows are ruled.** GOV.UK: "the borders above and below each row help to show which row action is tied to which piece of information" ([GOV.UK](https://design-system.service.gov.uk/components/summary-list/)). Polaris rules each pair too (Polaris styles).
- [strong] **A compact density** exists: PatternFly `isCompact`, Elastic `compressed`, Polaris `gap` `tight` (sources above). Which density a screen takes is [visual: *Density modes*](../design/visual.md#density-modes).

**Cases**
- Eight short facts make one tall column on a wide screen → two to four columns of stacked pairs, as Cloudscape lays them out.
- Keys and values side by side squeeze to a word per line on a phone → stack below a breakpoint, as GOV.UK and Polaris do.
- Keys of different lengths start each value at a different edge → give the key column one width.

**Accessibility**
- [required] 1.4.10 Reflow: at 320 CSS px the pairs stack and never scroll sideways.
- [required] 1.3.2 Meaningful Sequence: in columns, source order is reading order (code-standard rule 2).

**Build**
- [weak] Side by side is a grid on the `dl`, each row `div` on `subgrid`, as [property editors: *Read-only inspect list*](../patterns/property-editors.md#read-only-inspect-list) builds it.
- [required] The row `div` is allowed and keeps the list's meaning ([html-semantics: *Lists, description lists and figures*](../../code/html-semantics.md#lists-description-lists-and-figures); code-standard rule 1).
- [moderate] Columns wrap each pair in one element only. Cloudscape's source warns a second wrapper "breaks the dl -> dt/dd relationship a11y relies on" ([internal.tsx](https://raw.githubusercontent.com/cloudscape-design/components/main/src/key-value-pairs/internal.tsx)). HTML allows a `div` only as a direct child of `dl` (WHATWG `dl`).
- [required] Columns follow the container's width, so rows fill at every size (code-standard rule 57; [responsive: *Grids that fill their rows*](../../code/responsive.md#grids-that-fill-their-rows)).

**Check**
- *Script:* could flag a `dl` whose `div` children wrap `dt` or `dd` twice, and horizontal scroll at 320px.
- *Judgement:* Do the values start on one edge down the list? Would a reader compare these values across items, so a table fits better?

**Sources.** GOV.UK, Polaris, PatternFly, Elastic and Cloudscape docs and source, as linked. They agree on a weighted key and on stacking when narrow. They differ on the default layout and the key width.

## Values and row actions

**Use when / don't use**
- [strong] A value is text, a link or a short status. PatternFly: definitions "can be plain text or links" ([PatternFly](https://www.patternfly.org/components/description-list/design-guidelines)). Cloudscape lists text, a status indicator, a link, copy to clipboard and a progress bar ([Cloudscape](https://cloudscape.design/components/key-value-pairs/)). GOV.UK's values are text ([GOV.UK](https://design-system.service.gov.uk/components/summary-list/)).
- [moderate] Add row actions where the person can change a value from here. GOV.UK adds "row actions", such as Change ([GOV.UK](https://design-system.service.gov.uk/components/summary-list/)). PatternFly offers inline edit on a term ([PatternFly](https://www.patternfly.org/components/description-list/design-guidelines); the PatternFly kit, read 2026-12-22).

**How**
- [weak] **Show the whole value.** Cloudscape: "Don't collapse or truncate data using ellipses (...) or other characters; always show the full string for both label and value" ([Cloudscape](https://cloudscape.design/components/key-value-pairs/)).
- [contested] **An empty value.** Cloudscape: "Use hyphen (-) for any empty values" ([Cloudscape](https://cloudscape.design/components/key-value-pairs/)). GOV.UK shows "a link to the appropriate question page in the `value` column" ([GOV.UK](https://design-system.service.gov.uk/components/summary-list/)). The wider choice is [data: *No entry, zero and none*](../patterns/data.md#no-entry-zero-and-none).
- [weak] **Icons only for status and external links.** Cloudscape: "Acceptable icons are status indicators and the external link icon" ([Cloudscape](https://cloudscape.design/components/key-value-pairs/)).
- [weak] **One label for a progress bar**, on the key or on the bar, never both ([Cloudscape](https://cloudscape.design/components/key-value-pairs/)).
- [weak] **Actions get their own column at the row's end.** GOV.UK puts them in a third cell and keeps that cell on rows without actions, so columns align ([template.njk](https://raw.githubusercontent.com/alphagov/govuk-frontend/main/packages/govuk-frontend/src/govuk/components/summary-list/template.njk)).
- [weak] **Several actions on a row are a list.** GOV.UK renders more than one as a `ul` in the actions cell (template.njk).
- [moderate] **Keys are short.** Cloudscape: "Keep labels concise, at most 1-3 words" ([Cloudscape](https://cloudscape.design/components/key-value-pairs/)). Polaris: terms "Written in sentence case" ([Polaris](https://raw.githubusercontent.com/Shopify/polaris/main/polaris.shopify.com/content/components/lists/description-list.mdx)). Case is [content: *Capitalisation and punctuation*](../design/content.md#capitalisation-and-punctuation).

**Cases**
- A long resource ID is cut short with an ellipsis → show it whole, wrapped, with an inline copy button, as Cloudscape does.
- Five rows read "Change" five times to a screen reader → each adds hidden text naming its key, so it reads *Change name*.
- One row of six has no action and its value runs into the action column → keep its empty actions cell, as GOV.UK does.

**Accessibility**
- [required] 2.4.4 Link Purpose (In Context): each row action says what it changes. GOV.UK adds visually hidden text for this ([GOV.UK](https://design-system.service.gov.uk/components/summary-list/)).
- [required] 1.4.1 Use of Color: a status value carries its word, not only a colour ([status indicator](status-indicator.md)).
- [required] 4.1.3 Status Messages: a copy confirmation is announced without moving focus ([accessibility: *Live regions and status messages*](../../code/accessibility.md#live-regions-and-status-messages)).

**Build**
- [moderate] Row actions are a second `dd` in the row's `div`, as GOV.UK's template builds them (template.njk); HTML lets a group hold several `dd` (WHATWG `dl`).
- [required] The hidden text follows [accessibility: *Hidden content*](../../code/accessibility.md#hidden-content), and the visible word starts the name (2.5.3).
- [required] A copy button is a native `button` named for its value (code-standard rule 8).
- [required] No `text-overflow: ellipsis` on a key or value; long strings wrap (1.4.10).

**Check**
- *Script:* could flag duplicate accessible names among row actions, and ellipsis on `dt` or `dd`.
- *Judgement:* Is "-", a word or a link the right empty value here? Does each action say which key it acts on?

**Sources.** GOV.UK, Cloudscape, PatternFly and Polaris, as linked. They agree values are short and actions sit at the row's end. They differ on how an empty value is drawn.

## Help on a key

**Use when / don't use**
- [moderate] Add help when a key needs more than its few words. Cloudscape: "If the label isn't sufficiently describable in a single line", add an info link to the help panel ([Cloudscape](https://cloudscape.design/components/key-value-pairs/)). PatternFly adds "popovers indicated by a dotted underline on the label" ([PatternFly](https://www.patternfly.org/components/description-list/design-guidelines)).
- [weak] PatternFly prefers the underline where many keys have help, since "a blue link or icon would clutter the page" ([PatternFly](https://www.patternfly.org/components/description-list/design-guidelines)).

**How**
- [contested] **Beside the key or on it.** Cloudscape's `info` is an "Area next to the key to display an info link" ([interfaces.ts](https://raw.githubusercontent.com/cloudscape-design/components/main/src/key-value-pairs/interfaces.ts)). PatternFly underlines the term itself ([PatternFly](https://www.patternfly.org/components/description-list/design-guidelines)).
- [weak] **Its name includes the key.** Cloudscape passes the key's id to its info link, so the key labels it (internal.tsx).

**Cases**
- Thirty keys each carry a blue "Info" link → a dotted underline on each key opening a popover, as PatternFly does.
- An icon-only help button after *Retention* is announced only as *button* → label it by the key.

**Accessibility**
- [required] 4.1.2 Name, Role, Value: the help control is a named button that exposes whether it is open.
- [required] 2.1.1 Keyboard: it opens from the keyboard. PatternFly's control is a `span` with `role="button"` and its own key handling ([DescriptionListTermHelpTextButton.tsx](https://raw.githubusercontent.com/patternfly/patternfly-react/main/packages/react-core/src/components/DescriptionList/DescriptionListTermHelpTextButton.tsx)); a native `button` has both built in.
- [required] 2.5.8 Target Size (Minimum): an inline help control is 24 by 24 px or spaced. Cloudscape pads its info link "to meet minimum click target requirements" ([Cloudscape](https://cloudscape.design/components/key-value-pairs/)).

**Build**
- [required] A native `button` in the `dt` opens a [popover](popover.md) (code-standard rule 8; [accessibility: *Tooltips and toggletips*](../../code/accessibility.md#tooltips-and-toggletips)).
- [required] A `dt` may hold interactive content, but no heading, sectioning content, `header` or `footer` ([WHATWG `dt`](https://html.spec.whatwg.org/multipage/grouping-content.html#the-dt-element)).

**Check**
- *Script:* could flag a `[role=button]` that is not a `button` inside a `dt`, and a help control whose name omits its key.
- *Judgement:* Would a clearer key remove the need for help?

**Sources.** Cloudscape and PatternFly docs and source, and WHATWG, as linked. Both put help on the key; they differ on a link beside it or an underline on it.

## Groups and headings

**Use when / don't use**
- [moderate] Split a long set into titled groups. GOV.UK: with several lists, "you can add structure by using headings or summary cards" ([GOV.UK](https://design-system.service.gov.uk/components/summary-list/)). Cloudscape: "Place a title above groupings of similar key-value pairs" ([Cloudscape](https://cloudscape.design/components/key-value-pairs/)).
- [weak] Summary cards suit several lists about things of one kind, such as people ([GOV.UK](https://design-system.service.gov.uk/components/summary-list/); [card: *When a card earns its box*](card.md#when-a-card-earns-its-box)).

**How**
- [weak] **One list per group, under its heading.** GOV.UK puts a heading or card title above each `dl` ([GOV.UK](https://design-system.service.gov.uk/components/summary-list/); template.njk).
- [weak] **Group titles take the page's heading levels.** GOV.UK's card title defaults to `h2` and takes `headingLevel` (template.njk). Levels are [content: *Headings and page titles*](../design/content.md#headings-and-page-titles).

**Cases**
- Twenty pairs about a server sit in one list → *Configuration*, *Network* and *Storage*, each a heading over its own list.
- A group title is an `h3` inside a `dt` → move the heading above its own `dl`.

**Accessibility**
- [required] 1.3.1 Info and Relationships: each group's title is a heading.
- [required] 2.4.6 Headings and Labels: titles say what the group holds.

**Build**
- [required] A heading may not sit in a `dt` ([WHATWG `dt`](https://html.spec.whatwg.org/multipage/grouping-content.html#the-dt-element)). Cloudscape's groups put an `h3` in a `dt` and a nested `dl` in the `dd` (internal.tsx); a heading before each `dl` is valid.
- [required] A name goes on the `dl`, whose role is `list` ([HTML-AAM `dl`](https://www.w3.org/TR/html-aam-1.0/#el-dl)); on a bare `div` it is prohibited ([WAI-ARIA 1.2 `generic`](https://www.w3.org/TR/wai-aria-1.2/#generic)).
- [weak] With a visible heading, the `dl` takes `aria-labelledby`. Cloudscape: "If there's a visible label element that you can reference, use this instead of `ariaLabel`" ([interfaces.ts](https://raw.githubusercontent.com/cloudscape-design/components/main/src/key-value-pairs/interfaces.ts)).

**Check**
- *Script:* could flag a heading inside a `dt`, and `aria-label` or `aria-labelledby` on a `div` with no role.
- *Judgement:* Would a reader find a fact faster with these groups, or would one list do?

**Sources.** GOV.UK and Cloudscape docs and source; WHATWG, HTML-AAM and WAI-ARIA, as linked.

## In Figma

**Layers**
- [strong] The pair is its own component, repeated in the list: `Key value pair (Atom)` (the Cloudscape kit, read 2026-12-22), `Description list item` (the PatternFly kit, read 2026-12-22), `.Description List / Item` (the Elastic kit, read 2026-12-22).
- [moderate] The key is its own part where it carries help. PatternFly's `Term label` holds its icon, underline and edit toggle; Cloudscape's `Key` frame holds its `Info` link (the PatternFly kit; the Cloudscape kit).
- [required] Auto layout throughout, text hugging, so a long value grows its row (figma-standard rule 33). Layers are named for their role, such as `Key` and `Value` (figma-standard rule 10).

**Properties**
- [required] The key and value are text properties (figma-standard rule 37). Cloudscape names one `Key text`; PatternFly names `Label` and `Content` (the Cloudscape kit; the PatternFly kit). figma-standard rule 21 departs: properties take the code's words.
- [moderate] Help on the key is a boolean: Cloudscape's `Info link`, PatternFly's `Term help underline` (the Cloudscape kit; the PatternFly kit).
- [contested] **What a value holds.** Cloudscape's kit has a value `Type` axis: `Default`, `Copy to clipboard`, `External link`, `Link`, `Status`, `Dashboard`, `Popover`, `Progress bar`. PatternFly's item has `Content type`: `Text`, `Component swap`, `Icon + Text` (the Cloudscape kit; the PatternFly kit).

**Variants and states**
- [contested] **How the number of pairs is set.** Cloudscape has `Rows` (1 to 5) and `Columns` (1 to 4) axes. Elastic has nine booleans, `Item 1` to `Item 9`. PatternFly places item instances (the three kits). figma-standard rule 56 departs: it takes the shape that mirrors the code.
- [contested] **The layout axis.** PatternFly's `Orientation`: `Vertical`, `Horizontal - Fixed`, `Horizontal - Fluid`. Elastic's `Type`: `Row`, `Column`, `Inline`. Cloudscape draws stacked pairs only (the three kits).
- [moderate] A density axis: PatternFly's `Spacing` (`Default`, `Compact`), Elastic's `Compressed`. Elastic adds `Align` and `Text style` (`Normal`, `Reverse`) (the PatternFly kit; the Elastic kit).
- [required] No `State` axis, since the list itself is not interactive (figma-standard rule 35). A link, button or popover inside brings its own states.
- [weak] PatternFly's kit also ships `Description list in card`, with `Card size` and `Orientation` (the PatternFly kit). A card around a list is [card](card.md).

**Tokens**
- [strong] Key and value bind different text styles. Cloudscape: key `text/form/label` bold, value `text/body/default` (the Cloudscape kit). PatternFly: key bold, value regular (the PatternFly kit). Elastic: key `Text/Heading` semibold, value `Text/Paragraph` (the Elastic kit).
- [required] Gaps, padding and dividers are bound (figma-standard rule 29). Cloudscape binds its gaps and column divider; PatternFly binds `global/spacer/*` (the Cloudscape kit; the PatternFly kit).
- [required] Component tokens, where a library has them, follow figma-standard rule 49.

**Check**
- *Script:* figma-components-audit runs the figma-standard rules cited above.
- *Judgement:* Can a designer place every layout and value kind the code renders, and none it does not?

**Sources.** The Cloudscape, PatternFly and Elastic kits, read 2026-12-22. The Carbon kit draws its structured list as a table with a header row (the Carbon kit, read 2026-12-22). A search by page name found no description list in the Primer, Atlassian, Codex, Material 3, Fluent 2 or USWDS kits. The kits agree on a pair component and differ on how the count is set.

## Alignment with code

**Structure**
- [contested] **Composed parts or an items array.** PatternFly and Elastic compose list, group, term and description components. Cloudscape takes `items` of `{label, value, info}`, Polaris `items` of `{term, description}`, GOV.UK `rows` of `{key, value, actions}` (sources above).
- [strong] The pair is the unit in every system: PatternFly's group, Cloudscape's pair, Polaris's item, GOV.UK's row. Figma's pair component mirrors it.

**Mapping**

Each Figma property maps to one prop or attribute ([figma-handoff: *Variants to attributes*](../../code/figma-handoff.md#variants-to-attributes)):

| Figma | Code |
|---|---|
| `Orientation` / `Type` | PatternFly `isHorizontal`, `isFluid`; Elastic `type` |
| `Spacing` / `Compressed` | PatternFly `isCompact`; Elastic `compressed`; Polaris `gap` |
| `Columns` | Cloudscape `columns`; PatternFly `columnModifier` |
| `Text style` | Elastic `textStyle` |
| `Align` | Elastic `align` |
| key and value text | the `dt` and `dd` content, or an item's fields |
| help boolean | Cloudscape `info`; PatternFly `DescriptionListTermHelpText` |

**States**
- [required] The list has no states of its own; a link or button inside takes its states from the browser (code-standard rule 9).
- [moderate] The column count at a width comes from the container, not a drawn variant. Cloudscape drops columns below `minColumnWidth` ([interfaces.ts](https://raw.githubusercontent.com/cloudscape-design/components/main/src/key-value-pairs/interfaces.ts)); PatternFly sets them per breakpoint (DescriptionList.tsx).

**Differences**
- [weak] Cloudscape's kit sets rows and columns as axes; its code takes an `items` array and a `columns` count (the Cloudscape kit; interfaces.ts).
- [weak] Elastic's kit shows items by booleans; its code takes children (the Elastic kit; Elastic).

**Check**
- *Script:* design-code-parity lists each Figma axis beside the code's props; one with no partner is a finding unless *Differences* names it.
- *Judgement:* Could a developer build every frame from the props and item data alone?

**Sources.** PatternFly, Elastic, Cloudscape, Polaris and GOV.UK source, and the three kits, as linked. They agree the pair is the unit and differ on composed parts or data.

## In code

**Element**
- [required] A `dl`, each row a `div` holding `dt` and `dd` (code-standard rule 1; [html-semantics: *Lists, description lists and figures*](../../code/html-semantics.md#lists-description-lists-and-figures)). It is a visual component (code-standard rule 8).
- [strong] Every system read renders a `dl`. GOV.UK "uses the description list (`<dl>`) HTML element" ([GOV.UK](https://design-system.service.gov.uk/components/summary-list/)). Polaris "produces a description list wrapper (`<dl>`), terms (`<dt>`), and definitions (`<dd>`)" ([Polaris](https://raw.githubusercontent.com/Shopify/polaris/main/polaris.shopify.com/content/components/lists/description-list.mdx)). PatternFly, Elastic and Cloudscape do too (sources above).
- [required] `dl` maps to role `list`, `dt` to `term` and `dd` to `definition` ([HTML-AAM](https://www.w3.org/TR/html-aam-1.0/#el-dl)).

```html
<h2 id="network">Network</h2>
<dl aria-labelledby="network">
  <div><dt>IP address</dt><dd>10.0.4.12</dd></div>
  <div><dt>Status</dt><dd>Running</dd>
    <dd><a href="/status">Change<span class="visually-hidden"> status</span></a></dd></div>
</dl>
```

**Props**
- [strong] A layout, a density and a column count: PatternFly `isHorizontal`, `isCompact`, `columnModifier`; Elastic `type`, `compressed`; Cloudscape `columns`; Polaris `gap` (sources above).
- [moderate] A width for the key column: PatternFly `termWidth`, Elastic `columnWidths` (sources above).
- [moderate] A name for the list: Cloudscape `ariaLabel` and `ariaLabelledby`, on its wrapper ([interfaces.ts](https://raw.githubusercontent.com/cloudscape-design/components/main/src/key-value-pairs/interfaces.ts)); it belongs on the `dl` (*Groups and headings*).

**Check**
- *Script:* the [Nu checker](https://validator.w3.org/nu/) reports a `dt` or `dd` outside a `dl`, a heading in a `dt`, and invalid `dl` children. axe runs `definition-list` and `dlitem`.
- *Judgement:* Is every set of label-value pairs on the page a `dl`, and nothing else one?

**Sources.** GOV.UK, Polaris, PatternFly, Elastic and Cloudscape source as linked; WHATWG and HTML-AAM. They agree on a `dl` and differ on prop names.
