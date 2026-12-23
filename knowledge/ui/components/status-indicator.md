# Status indicator

A status indicator is a small marker (an icon, a dot or a shape) beside a word naming an object's state: "Running", "Failed", "Pending". It sits on the surface with no container of its own. This page owns it as a component, in design, in Figma and in code: the marker, the label, icon-only use and a status that changes. What others own stays there. A status label in a filled container (Atlassian's lozenge, Primer's `Label`, a GOV.UK tag) is a [badge](badge.md). A chip a person acts on is [chip](chip.md)'s. Telling badges, chips and tags apart is [chips: *Badges, pills, chips and tags*](../patterns/chips.md#badges-pills-chips-and-tags-telling-them-apart). A status column is [tables: *Status and boolean cells*](../patterns/tables.md#status-and-boolean-cells), and colour in cells [tables: *Colour in cells*](../patterns/tables.md#colour-in-cells). What each status colour means is [visual: *Colour roles and semantics*](../design/visual.md#colour-roles-and-semantics). A presence dot on an avatar is the [avatar](avatar.md) page's. Related: [spinner](spinner.md), [tooltip](tooltip.md), [alert](alert.md).

```kb-facts
{
  "kind": "status-indicator",
  "parts": [
    { "part": "indicator", "element": "span", "role": "generic", "name": [], "aria": [], "pseudo": [], "keys": [], "focus": [] },
    { "part": "marker", "element": "svg", "role": "img", "name": ["aria-label"], "aria": ["aria-hidden", "aria-label"], "pseudo": [], "keys": [], "focus": [] },
    { "part": "live status", "element": null, "role": "status", "name": [], "aria": ["aria-live"], "pseudo": [], "keys": [], "focus": [] }
  ],
  "sources": ["https://www.w3.org/TR/html-aam-1.0/", "https://www.w3.org/TR/wai-aria-1.2/#img", "https://www.w3.org/TR/wai-aria-1.2/#status", "https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html", "https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html"]
}
```

## Overview

**Use when / don't use**
- [strong] Use for the state of a resource or process, embedded where the object is shown. Cloudscape: it "communicates the state of a resource", "easily embedded in a card, table, list, or header view" ([Cloudscape status indicator](https://cloudscape.design/components/status-indicator/)). Elastic's health is for "comparative health of listed objects" ([Elastic health](https://eui.elastic.co/docs/components/display/health/)). PatternFly's status icons show "the status of a data source, system, or similar object" ([PatternFly status and severity](https://www.patternfly.org/patterns/status-and-severity/)).
- [strong] An indicator and a badge are two components. Cloudscape ships `StatusIndicator` beside `Badge`, Spectrum `StatusLight` beside `Badge`, Elastic `EuiHealth` beside `EuiBadge`. Carbon lists icon, shape and badge as separate indicator types ([Carbon status indicators](https://carbondesignsystem.com/patterns/status-indicator-pattern/)).
- [moderate] Use the indicator where the status should stay quiet, and a [badge](badge.md) where it must stand out. GOV.UK's task list shows "Completed" as plain text, which "will draw more attention to tasks that require action" ([GOV.UK task list](https://design-system.service.gov.uk/components/task-list/)). Elastic calls its dot and text a "lightweight combo" ([Elastic health](https://eui.elastic.co/docs/components/display/health/)).
- [moderate] Don't use it for a message. A status is a label; the cause and the fix sit elsewhere. Cloudscape opens a [popover](popover.md) on an error for additional error description ([Cloudscape status indicator](https://cloudscape.design/components/status-indicator/)); the badge page's case says the same ([badge: *Status badges and pills*](badge.md#status-badges-and-pills)).
- [weak] Don't use the marker for categories with no status meaning unless the colours are non-semantic. Spectrum's StatusLight takes label colours for "8 or fewer categories", and semantic variants "when status lights have a semantic meaning" ([React Spectrum StatusLight](https://react-spectrum.adobe.com/react-spectrum/StatusLight.html)).

**Anatomy**
- [strong] A marker and a text label, side by side, with no fill or border around them. Cloudscape renders an icon then the text ([Cloudscape StatusIndicator source](https://github.com/cloudscape-design/components/blob/main/src/status-indicator/internal.tsx)). Carbon renders an icon then `label` ([Carbon IconIndicator source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/IconIndicator/index.tsx)). Spectrum and Elastic render a dot then the children ([Spectrum 2 StatusLight source](https://github.com/adobe/react-spectrum/blob/main/packages/@react-spectrum/s2/src/StatusLight.tsx), [Elastic health source](https://github.com/elastic/eui/blob/main/packages/eui/src/components/health/health.tsx)).
- [contested] **What the marker is.** An icon of its own shape per status: Cloudscape, Carbon's `IconIndicator`, PatternFly's status icons. A coloured dot: Spectrum's `StatusLight`, Elastic's `EuiHealth`. A shape per level: Carbon's `ShapeIndicator`, for "smaller spaces or when users need to scan large amounts of data" ([Carbon status indicators](https://carbondesignsystem.com/patterns/status-indicator-pattern/)).

## Status indicators

**Use when / don't use**
- [moderate] Use an icon marker where the status needs attention; a dot or shape suits dense lists. Carbon keeps icons for when "the content requires maximum attention" ([Carbon status indicators](https://carbondesignsystem.com/patterns/status-indicator-pattern/)). Elastic finds icons "vague and bulky" in lists ([Elastic health](https://eui.elastic.co/docs/components/display/health/)).

**How**
- [required] Each status takes one name, colour role and icon across the product, in an indicator and a badge alike (design-standard rule 15).
- [strong] **Types come from a fixed list.** Cloudscape's `type` has ten, from `error` to `not-started` ([Cloudscape interfaces](https://github.com/cloudscape-design/components/blob/main/src/status-indicator/interfaces.ts)). Carbon's `kind` has twelve, from `failed` to `informative` ([Carbon IconIndicator source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/IconIndicator/index.tsx)). Spectrum's `variant` has five semantic values ([Spectrum 2 StatusLight source](https://github.com/adobe/react-spectrum/blob/main/packages/@react-spectrum/s2/src/StatusLight.tsx)).
- [strong] **Workflow states beyond the four tones.** Cloudscape adds stopped, pending, in progress, loading and not started. Carbon adds in progress, incomplete, not started, pending and unknown. Fluent's kit draws Draft, Scheduled, Syncing and others (the Fluent 2 kit, read 2026-12-22).
- [moderate] **Neutral states share the quiet colour.** Cloudscape colours stopped, pending, in progress and loading grey ([Cloudscape status indicator](https://cloudscape.design/components/status-indicator/)). Fluent's kit groups sixteen messages under five `Category` values (the Fluent 2 kit, read 2026-12-22). The attention levels are [badge](badge.md#status-badges-and-pills)'s.
- [moderate] **Keep severity apart from status.** PatternFly ships severity icons (critical to none) apart from status icons. It says not to use status icons to convey severity ([PatternFly status and severity](https://www.patternfly.org/patterns/status-and-severity/)). Carbon's `ShapeIndicator` carries `critical`, `high`, `medium` and `low` ([Carbon ShapeIndicator source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/ShapeIndicator/index.tsx)).
- [weak] **Labels of one or two words,** in sentence case. Cloudscape finds three or more words confusing. An ongoing state should complete the statement about what the resource is doing, a finished one what the process has done ([Cloudscape status indicator](https://cloudscape.design/components/status-indicator/)).
- [weak] **Name what the reader waits on, not what they did.** Cloudscape writes pending review, not submitted. The submission itself is a flash message ([Cloudscape status indicator](https://cloudscape.design/components/status-indicator/)).
- [contested] **The label's colour.** Cloudscape colours the text in the status colour, in code and kit ([Cloudscape styles](https://github.com/cloudscape-design/components/blob/main/src/status-indicator/styles.scss)). Carbon sets the text to `$text-secondary` ([Carbon icon indicator styles](https://github.com/carbon-design-system/carbon/blob/main/packages/styles/scss/components/icon-indicator/_icon-indicator.scss)). Elastic's and Fluent's kits keep body text (kits read 2026-12-22).
- [weak] **Wrap or truncate.** Cloudscape wraps by default; `wrapText={false}` truncates with an ellipsis ([Cloudscape interfaces](https://github.com/cloudscape-design/components/blob/main/src/status-indicator/interfaces.ts)). The full text then needs a home ([chip: *Removing chips, overflow and wrapping*](chip.md#removing-chips-overflow-and-wrapping)).
- [moderate] **Loading is a spinner in the marker's place.** Cloudscape's `loading` type shows a spinner, for operations under 10 seconds ([Cloudscape status indicator](https://cloudscape.design/components/status-indicator/)). Carbon's kit draws no loading status; the spinner itself is [spinner](spinner.md)'s.
- [weak] **Several severities at once** show one icon per level with its count, "from most severe to least severe" ([PatternFly status and severity](https://www.patternfly.org/patterns/status-and-severity/)).

**Cases**
- A server list shows green, amber and red dots with no words → a word beside each dot. The dot stays as the faster cue.
- *Terminated* in grey, where termination was unexpected → an icon of the error shape, and an `aria-label` saying it is an error (Cloudscape's example).
- An indicator says "Failed" and nothing else → a popover or the record page gives the cause and the fix.
- *Submitted* shown for a week after submission → *Pending review*: what the reader waits on now.
- A red label on a red-tinted row → the row stays neutral; only the indicator carries colour (tables: *Colour in cells*).

**Accessibility**
- [required] 1.4.1: the label is the cue beside colour; the rule for every status colour is [visual: *Colour roles and semantics*](../design/visual.md#colour-roles-and-semantics)'s.
- [required] 1.4.11: a marker that carries meaning meets 3:1 against its background. Carbon asks the same of status colours ([Carbon status indicators](https://carbondesignsystem.com/patterns/status-indicator-pattern/)).
- [required] 1.4.3: a label set in a status colour still meets text contrast, in every mode.
- [moderate] Where the marker says more than the label, the marker gets a name. Cloudscape's `iconAriaLabel` gives the icon `role="img"` and a label ([Cloudscape StatusIndicator source](https://github.com/cloudscape-design/components/blob/main/src/status-indicator/internal.tsx)). Otherwise the marker is hidden: Spectrum and Elastic set `aria-hidden` on the dot.

**Build**
- [required] A visual component (code-standard rule 8): `<ds-status-indicator type="error">Failed</ds-status-indicator>`. The type is an attribute from the product's list (code-standard rule 9).
- [required] The marker is `aria-hidden` beside its text, or named where it adds meaning (code-standard rule 18).
- [required] Colours come from status role tokens, never a hex (code-standard rule 22; [tokens: *Three tiers*](../../code/tokens.md#three-tiers)).

**Check**
- *Script* could: flag an indicator with no text and no name. Flag a status word drawn with two icons or colours across a site.
- *Judgement:* does every label read as a state, in one or two words, from the product's one list?

**Sources.** Cloudscape usage and source, Carbon's pattern and source, Spectrum's and Elastic's source, PatternFly's status and severity pattern, GOV.UK's task list, all as linked.

## Compact and changing status

**Use when / don't use**
- [contested] **An icon with no visible label.** Carbon's `compact` shows the icon alone. Its label goes in a tooltip and a visually hidden span ([Carbon IconIndicator source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/IconIndicator/index.tsx)). Cloudscape: always include text ([Cloudscape status indicator](https://cloudscape.design/components/status-indicator/)). PatternFly: status icons "should not be used without a text label and/or additional context, like within alerts, banners, and empty states" ([PatternFly status and severity](https://www.patternfly.org/patterns/status-and-severity/)).

**How**
- [moderate] An icon alone still has a name. Carbon falls back to `label` for its hidden text; Spectrum warns "If no children are provided, an aria-label must be specified" ([Spectrum 2 StatusLight source](https://github.com/adobe/react-spectrum/blob/main/packages/@react-spectrum/s2/src/StatusLight.tsx)).
- [moderate] A compact tooltip opens on focus as well as hover. Carbon's compact trigger takes a `tabIndex` for that ([Carbon IconIndicator source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/IconIndicator/index.tsx)); how a tooltip behaves is [tooltip](tooltip.md#tooltips)'s.
- [moderate] **A status that changes while shown is announced.** Spectrum's `role="status"` is for a status that "can change at runtime", one updating at a time. Cloudscape: wrap such indicators in live regions ([React Spectrum StatusLight](https://react-spectrum.adobe.com/react-spectrum/StatusLight.html), [Cloudscape status indicator](https://cloudscape.design/components/status-indicator/)).
- [weak] Several statuses changing together go to a toast, not one live indicator each. Spectrum: "use a Toast instead" ([Spectrum 2 StatusLight source](https://github.com/adobe/react-spectrum/blob/main/packages/@react-spectrum/s2/src/StatusLight.tsx)).
- [weak] A disabled look is visual only. Spectrum's `isDisabled` "does not convey any state information to assistive technology" ([React Spectrum StatusLight](https://react-spectrum.adobe.com/react-spectrum/StatusLight.html)).

**Cases**
- A table column of icons only, each a different status → a header naming the column, and each icon named; or the words back.
- *Deploying* turns to *Deployed* silently → the indicator inside a status region, so the change is read.
- Forty rows refresh their status at once → one summary in a toast or status region, not forty announcements.

**Accessibility**
- [required] 4.1.3: a change that reports the result of the person's action is announced without moving focus. The mechanics are [code accessibility: *Live regions and status messages*](../../code/accessibility.md#live-regions-and-status-messages).
- [required] An icon-only indicator has a name (1.1.1); the hidden text is [code accessibility: *Hidden content*](../../code/accessibility.md#hidden-content)'s.

**Build**
- [moderate] The live region exists before the text changes, and the indicator updates inside it. Spectrum puts `role="status"` on the indicator itself ([Spectrum 2 StatusLight source](https://github.com/adobe/react-spectrum/blob/main/packages/@react-spectrum/s2/src/StatusLight.tsx)).
- [weak] A compact indicator wraps its icon in a tooltip trigger, as Carbon's `DefinitionTooltip` does; its hidden text repeats the label.

**Check**
- *Script* could: change an indicator's text in a test and assert a status region announced it; flag an icon-only indicator with no accessible name.
- *Judgement:* can a keyboard user reach the label of every icon-only status?

**Sources.** Carbon, Spectrum and Cloudscape source and docs as linked; PatternFly's status and severity pattern.

## In Figma

**Layers**
- [required] Auto layout, the marker then the label, hugging both (figma-standard rule 33). Cloudscape's kit holds `IconWrapper` and `Text`; Carbon's `Icon wrapper` and the label; Elastic's `dot` and `Text`; Fluent's `IconHolder` and the text (kits read 2026-12-22).
- [required] Layers named for their role, the same in every variant: `Icon` (or `Dot`), `Label` (figma-standard rule 10).

**Properties**
- [required] The label is a text property (figma-standard rule 37). Fluent's kit exposes `Generic label`, Carbon's one text property per status; Cloudscape's and Elastic's expose none (kits read 2026-12-22).
- [contested] **Showing the label.** Carbon's and Fluent's kits draw a `Label` boolean that hides it, for icon-only use. Cloudscape's and Elastic's always show it (kits read 2026-12-22). A boolean sits directly above what it reveals (figma-standard rule 5).
- [weak] Fluent's kit makes the icon a swap per size (`Icon (x12)`, `Icon (x16)`, `Icon (x20)`). The other kits fix it by the status variant (kits read 2026-12-22).

**Variants and states**
- [contested] **What the status axis is called.** Cloudscape's kit uses `Type`, as its code does; Carbon's uses `Status` for the code's `kind`. Elastic's uses `Color`; Fluent's splits `Message` from `Category` (kits read 2026-12-22). figma-standard rule 21 departs: it takes the code prop's name.
- [required] The axis values are the status vocabulary's words, matching the tokens' and the code's (figma-standard rules 22 and 56).
- [strong] Sizes. Carbon's kit draws `16px` and `20px`, or text `12px` and `14px` for shapes; Elastic's `Medium`, `Small`, `X Small`; Fluent's `Small`, `Medium (default)`, `Large`. Cloudscape's draws one size (kits read 2026-12-22). The t-shirt scale is figma-standard rule 6's.
- [required] No `State` axis: the indicator takes no focus and answers no pointer (figma-standard rule 35). A compact trigger's focus is the tooltip's.

**Tokens**
- [required] Marker and label fills bind status role tokens and meet the contrast floor in every mode (figma-standard rules 24, 28, 29 and 32). Cloudscape's kit binds `text/status/error` to the text; Carbon's binds `Status/status-red` to the icon and `Text/text-secondary` to the text (kits read 2026-12-22).
- [required] Each status differs by more than colour (figma-standard rule 61).
- [required] Component tokens, where the project has them, follow figma-standard rule 49: `Component/StatusIndicator/Icon/fill-error`.

**Check**
- *Script:* figma-components-audit runs the rules cited above; a vocabulary check compares the status axis values with the status token names.
- *Judgement:* with colour removed, can each variant still be told apart?

**Sources.** The Cloudscape, Carbon, Elastic and Fluent 2 kits, read 2026-12-22. Fluent's set is private (`.StatusIndicator`) and Fluent's code ships no counterpart. The Atlassian, Primer, Codex and USWDS kits draw their status as a filled lozenge, label, chip or tag, which is [badge](badge.md)'s. PatternFly's kit draws status and severity icons alone; Material 3's has no status indicator page.

## Alignment with code

**Structure**
- [strong] Code ships one component with the marker inside: Cloudscape `StatusIndicator`, Spectrum `StatusLight`, Elastic `EuiHealth`. Carbon ships two, `IconIndicator` and `ShapeIndicator`, and its kit mirrors them as `Status icon` and `Status shape` (the Carbon kit, read 2026-12-22).

**Mapping**
- [required] Each Figma axis maps to one prop or attribute, recorded once (code-standard rule 9; [figma-handoff: *Variants to attributes*](../../code/figma-handoff.md#variants-to-attributes)):

  | Figma | Code |
  |---|---|
  | Status axis (`Type`, `Status`, `Color`) | Cloudscape `type`, Carbon `kind`, Spectrum `variant`, Elastic `color` |
  | `Size` | Carbon `size` (16, 20) or `textSize`; Spectrum `size`; Elastic `textSize` |
  | `Label` text | children, or Carbon `label` |
  | `Label` boolean off | Carbon `compact` |

**States**
- [required] The browser sets none: the indicator is a `span` or `div` with no pointer or focus states (figma-standard rule 51).
- [weak] Spectrum's `isDisabled` dims the indicator to match its container; no kit draws it ([React Spectrum StatusLight](https://react-spectrum.adobe.com/react-spectrum/StatusLight.html)).

**Differences**
- [weak] Cloudscape's `colorOverride` recolours a type to one of five status colours, and code allows it without a frame ([Cloudscape interfaces](https://github.com/cloudscape-design/components/blob/main/src/status-indicator/interfaces.ts)). Elastic's `color` takes any CSS colour, where its kit draws a `Custom` value.
- [weak] Cloudscape's code has `not-started` and `log` types its kit does not draw (the Cloudscape kit, read 2026-12-22). figma-standard rule 51 asks such a gap recorded.

**Check**
- *Script:* the component contract lists the status axis beside the code's type prop. A value with no partner in the other is a finding (design-code-parity).
- *Judgement:* does each Figma status match the code's icon and colour for the same word?

**Sources.** Cloudscape, Carbon, Spectrum and Elastic source as linked; the Carbon, Cloudscape, Elastic and Fluent 2 kits.

## In code

**Element**
- [strong] Inline text, not a control: Cloudscape renders a `span`, Spectrum and Elastic a `div`, Carbon a `div` with the icon and label inside. The marker is an `svg`, hidden unless it adds meaning (sources above).

**Props**
- [strong] A status (`type`, `kind`, `variant`, `color`), a size, and the label as children or `label`. Optional: an icon name (Cloudscape `iconAriaLabel`), wrapping (`wrapText`), a live role (Spectrum `role="status"`), and an icon-only mode (Carbon `compact`).

**Check**
- *Script:* the parity loop compares each status with its frame (design-code-parity); a test could flag an indicator rendered as a `button` or link.
- *Judgement:* does each status word in code match one in Figma and one token?

**Sources.** Cloudscape, Carbon, Spectrum and Elastic source as linked.
