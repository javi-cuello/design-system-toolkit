# Selection controls

How a person picks one value or several: choosing the control, visible listboxes, option tiles, choosing a colour, multi-selects, dual listboxes, select all and clear all, date entry and time entry. It serves the principles *discoverable* (few choices stay in sight), *as little as possible, and no simpler* (the lightest control that holds the set) and *people in control* (nothing changes until the person expects it to). It applies design-standard rule 4 (a facet of up to four choices is segmented, a longer one a menu), design-standard rule 5 (an option that leads nowhere is disabled, not hidden) and design-standard rule 12 (a collapsed filter menu names what "all" covers). Which control switches content, view or value in general is [interaction: choosing a control for a choice](../design/interaction.md#choosing-a-control-for-a-choice); whether a change saves itself or waits for a button is [interaction: saving](../design/interaction.md#saving-explicit-or-automatic); a filter bar's layout and facet controls are [filtering](filtering.md#facet-controls)'s. The controls with pages of their own are [checkbox](../components/checkbox.md), [radio](../components/radio.md), [switch](../components/switch.md), [select](../components/select.md), [combobox](../components/combobox.md), [segmented control](../components/segmented-control.md) and [slider](../components/slider.md). Chips are [chips](chips.md)'s: filter, choice and input chips, removal and overflow, and how they differ from badges and tags; a choice chip that applies at once is built as a segmented control, one saved with a form as radios.

## Choosing the control

**Use when / don't use**
- [weak] Use before drawing any control that picks a value: it decides which control's page applies ([checkbox](../components/checkbox.md), [radio](../components/radio.md), [switch](../components/switch.md), [select](../components/select.md), [combobox](../components/combobox.md), [segmented control](../components/segmented-control.md), [slider](../components/slider.md)) or which section below. Choosing between tabs, a segmented control and a menu for a view or a filter is [interaction: choosing a control for a choice](../design/interaction.md#choosing-a-control-for-a-choice).

**How**

Two questions decide almost every case: **how many values can hold at once**, and **does the choice act now or wait for a submit**. Then the count of options sets the control.

| The person picks | Acts | Control | Why |
|---|---|---|---|
| one of 2–4 | at once (a view, a filter) | segmented control | all choices in sight; past four it wraps (design-standard rule 4) |
| one of 2–5 | with a form | radio buttons | all choices in sight, nothing applies until submit ([NN/g, Kaley 2020](https://www.nngroup.com/articles/listbox-dropdown/): radios for "5 or fewer") |
| one of about 6–15 | either | select (a menu) | a list too long to scan as radios; [NN/g](https://www.nngroup.com/articles/listbox-dropdown/) accepts either control from 5 to 15 |
| one of very many, or a value the person already knows | either | combobox with autocomplete, or a plain text field | scrolling a long list is slower than typing ([NN/g dropdowns, Li 2017](https://www.nngroup.com/articles/drop-down-menus/); [Baymard](https://baymard.com/blog/drop-down-usability)) |
| any of a few | with a form | checkboxes | every option and its state visible |
| any of a few short values in one row (weekdays) | with a form | checkboxes, drawn in one row or as chips | a pressed button sends nothing with the form ([interaction: the row-of-choices map](../design/interaction.md#choosing-a-control-for-a-choice)) |
| any of many | either | multi-select: a combobox that adds input chips, or a filtered checkbox list | a select cannot show several picks ([NN/g](https://www.nngroup.com/articles/listbox-dropdown/): "Dropdown lists do not support multiselect") |
| on or off, taking effect now | at once | switch | a switch promises immediacy ([NN/g, Kendrick 2018](https://www.nngroup.com/articles/toggle-switch-guidelines/)) |
| on or off, saved with a form | with a form | a single checkbox | a checkbox promises a submit ([NN/g, Nielsen 2004](https://www.nngroup.com/articles/checkboxes-vs-radio-buttons/), guideline 12) |

- [weak] A kind that needs a title and a line of description to be chosen well is [option tiles](#option-tiles-and-picking-a-kind-in-a-dialog).
- [moderate] Two more rules sit over the table. Before choosing any long-list control, ask whether a question earlier in the flow could cut the list ([GOV.UK select](https://design-system.service.gov.uk/components/select/): "try asking users questions which will allow you to present them with fewer options"). And a set with one remaining option is not a choice: show it as text, or preselect it ([Baymard](https://baymard.com/blog/drop-down-usability)).
- [contested] The option count at which a list gets a search box. Seven: HubSpot's select adds one itself, "A search bar will be automatically included when there are more than seven options" ([HubSpot select](https://developers.hubspot.com/docs/apps/developer-platform/add-features/ui-extensions/ui-components/standard-components/select)), and Iterable's Aurora asks for "a typeahead search at the top of the dropdown menu" at "7 or more options" ([Aurora select](https://aurora.iterable.com/latest/components/inputs/input-select/design-DIE51cqe)). Ten: Customer.io's Pluma, "Use the search for lists longer than 10 items" ([Pluma select](https://pluma.customer.io/components/select/design)). Fifteen to twenty for a filter facet: Baymard ([filtering: *Long value lists*](filtering.md#long-value-lists-truncation-and-a-filter-box)). Carbon and the Home Office set no count: Carbon's combo box is for a list that "may be very long or not predefined" ([Carbon dropdown](https://carbondesignsystem.com/components/dropdown/usage/)), and the Home Office notes "for other services 30 options may be a long list" ([Home Office, long lists](https://design.homeoffice.gov.uk/design-system/patterns/help-users-to/long-lists)).

**Cases**
- Four delivery speeds in a checkout form → radios: all in sight, nothing applies until Continue.
- A country picker as 200 radios → a combobox with autocomplete; the person knows the value.
- A switch for "Email me a weekly summary" in a form with Save → a checkbox: the switch promises an instant effect the form does not deliver.
- A select with one remaining option → show it as text.

**Accessibility**
- [required] 1.3.1 Info and Relationships (a group's question is its `legend` or name), 2.1.1 Keyboard, 3.2.2 On Input (a control in a form changes nothing until submit).

**Build**
- [required] Each row of the table has one native starting point: radios and checkboxes are `input`s in a `fieldset`, a select is `select`, a switch is a checkbox with `role="switch"`, a segmented control is a `role="group"` of `button`s with `aria-pressed` (radios styled as segments inside a filter form, [segmented control](../components/segmented-control.md#segmented-control)), and a combobox or multi-select enhances a `select`, a `datalist` or a checkbox list (code-standard rule 8).
- [weak] Controls that differ in kind are separate components, never variants of one ([figma-handoff: variants to attributes](../../code/figma-handoff.md#variants-to-attributes)).
- [weak] The enhanced controls' roles, states and keys are [accessibility: selection controls past the native set](../../code/accessibility.md#selection-controls-past-the-native-set).

**Check**
- *Script:* could flag a `select` with fewer than three options or more than fifteen with no type-ahead, radios past five, and a switch inside a form with a submit button.
- *Judgement:* does the choice act now or wait for a submit, and how many values can hold at once?

**Sources:** NN/g, Baymard and GOV.UK as linked. The counts disagree at the edges. NN/g puts the radio-to-list boundary at five; [Baymard](https://baymard.com/blog/drop-down-usability) calls a drop-down "a poor choice for offering fewer than 5 or more than 10 options"; GOV.UK sets no count and treats a select as "a last resort". Five as the radio ceiling and fifteen as the select ceiling are NN/g's, and radios win over a select whenever there is room, as [NN/g's 2004 guideline 8](https://www.nngroup.com/articles/checkboxes-vs-radio-buttons/) does ("If possible, use radio buttons rather than drop-down menus"). This section owns the counts for value controls; the segment limit is design-standard rule 4. For the search-box count, Primer's SelectPanel guidelines, Cloudscape's select and the UK Intelligence Community select page were opened and gave no count (Cloudscape's and the IC page's text did not load); the counts above are from vendor systems that each speak for their own product.

## Visible listbox

**Use when / don't use**
- [weak] Use for one choice from about five to fifteen options that people make often, or change often, where the room is there: a listbox shown open costs no click to see the options ([NN/g listboxes vs dropdowns](https://www.nngroup.com/articles/listbox-dropdown/): "Low interaction cost") and "The ability to see multiple options at once can speed up decision making".
- [weak] Use when no option is a sensible default; NN/g's table says "There’s not a clear or optimal default option. Use a listbox."
- [weak] Don't use when space is short; listboxes "do tend to take up more screen space than dropdown lists" ([NN/g](https://www.nngroup.com/articles/listbox-dropdown/)). A select is the compact form of the same choice.
- [weak] Don't use when the default suits most people and the alternatives should stay quiet; a closed dropdown is better there, since it works "to downplay alternatives and underemphasize the ability to make changes" ([NN/g](https://www.nngroup.com/articles/listbox-dropdown/)).
- [weak] Don't use for fewer than about five options (radios), for very long lists (a combobox), or for commands; NN/g: "Use a button to trigger commands (verbs)."

**How**
- [weak] **Height** shows every option where they fit, so nothing hides below a scroll; past about ten rows it scrolls, and the selected option is scrolled into view when the list renders.
- [weak] **Selected, focused and rest** look apart as [listbox](../components/listbox.md#overview) sets out.
- [weak] **Acts** like a select: in a form it waits for the submit; as a view switcher it applies at once and never changes context.
- [weak] **Several picks** are a filtered checkbox list ([multi-select](#multi-select)); why not a `select multiple` is [listbox: *Focus and keyboard*](../components/listbox.md#focus-and-keyboard). If a listbox of picks must scroll, show what is picked above it, as NN/g advises: "show selected items above the listbox as tokens or highlight the selected items in a nonscrollable list" ([NN/g listbox and dropdown](https://www.nngroup.com/articles/listbox-dropdown/)).
- [moderate] **Option names** short, and not all starting with the same word ([APG listbox](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/): "Avoiding very long option names facilitates understandability and perceivability for screen reader users").
- [weak] **States:** rest, hover, focus, selected, disabled option, error on the field.

**Cases**
- An editor where people switch between eight templates many times a session → a visible listbox of eight rows; one click per switch instead of open-then-pick.
- A one-off "Country" choice shown as an open list of 200 → a combobox; the open list helps only when the options can be seen at once.
- A listbox in a form's side column that pushes the form far down on a phone → a select at that width; the space argument reverses on a small screen, where the side column stacks in reading order (design-standard rule 19).
- Options named "Report: weekly", "Report: monthly", "Report: yearly" → "Weekly", "Monthly", "Yearly" under a label that says "Report"; a shared prefix is read before every option.

**Accessibility**
- [required] 1.3.1 and 3.3.2: a visible, associated label. 2.1.1: arrows move and select, typing a letter jumps to an option; a native listbox does both. 3.2.2 On Input: selecting never navigates unannounced. 4.1.2: the selected option is exposed.
- [required] Implementation: code-standard rule 8 (the native `select`), code-standard rule 16 (it follows the theme), code-standard rule 20 (it submits without script). In Figma: figma-standard rules 26, 31, 32 and 39.

**Build**
- [required] A native `select` with a `size` above one: "If the value is greater than 1 or the multiple attribute is present, browsers render a scrolling list box that has the specified number of rows visible" ([MDN `select`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/select)). `size` equals the option count where the list fits; groups are `optgroup`.
- [moderate] A custom list only where the native one cannot carry the content, built as the [listbox](../components/listbox.md) page sets out ([accessibility: selection controls past the native set](../../code/accessibility.md#selection-controls-past-the-native-set)).
- [weak] The narrow-screen swap is one control whose `size` the script sets from a media query, never two controls kept in step.
- [weak] Markup in [HTML semantics: *Forms markup*](../../code/html-semantics.md#forms-markup).

**Check**
- *Script:* could check that every `select[size]` and `role="listbox"` has a label, and flag a `size` smaller than the option count when the count is ten or fewer.
- *Judgement:* Is this choice made often enough to earn the space an open list takes?

**Sources:** NN/g, APG and MDN as linked; they agree. NN/g notes listboxes are "relatively seldom used"; NN/g's own "Low interaction cost" is why they suit frequent choices.

## Option tiles and picking a kind in a dialog

**Use when / don't use**
- [moderate] Use option tiles (radio cards) when the person picks one of a few kinds and each needs more than a word to tell apart: a title and one line of description, or an icon that shows the kind. Carbon: "Selectable tiles are used to present different options for users to select from"; "Use single-select tiles when the user can only select one tile" ([Carbon tile](https://carbondesignsystem.com/components/tile/usage/)). Radix ships them as RadioCards, "interactive cards where only one can be selected at a time" ([Radix radio cards](https://www.radix-ui.com/themes/docs/components/radio-cards)); shadcn's choice card wraps a radio item, a title and a description in one label ([shadcn radio group](https://ui.shadcn.com/docs/components/radio-group)).
- [weak] Don't use tiles for short values that need no explanation: those are radios (in a form) or a segmented control (applying at once, [segmented control](../components/segmented-control.md#segmented-control)). Apple's segmented control in an inspector chooses "attributes" of an object ([Apple segmented controls](https://developer.apple.com/design/human-interface-guidelines/segmented-controls)).
- [weak] Don't use tiles when the kinds outgrow the space; a select (Apple's pop-up button, "a flat list of mutually exclusive options", "when space is limited", [Apple pop-up buttons](https://developer.apple.com/design/human-interface-guidelines/pop-up-buttons)) with the description in the option or as the field's hint.
- [weak] Choice chips are for picking among values in place, not for a form's kind ([choice chips](../components/chip.md#choice-chips)); Material's segmented button covers "two and five items. For more complex choices, or more than five items, use chips" ([Android segmented button](https://developer.android.com/develop/ui/compose/components/segmented-button)), and is deprecated in Material 3 Expressive for the connected button group.

**How**
- [weak] **The kind first, then its fields.** When the kind decides what the rest of the dialog asks, pick it first and show only its fields after; Figma picks a property's type before its "Create component property" modal opens, and the modal then holds only a name, a default that depends on the type, and "Create property" ([Figma, explore component properties](https://help.figma.com/hc/en-us/articles/5579474826519-Explore-component-properties)). In one dialog: the kind as tiles or a segmented control at the top, the fields under it, the commit button at the bottom ([property editors](property-editors.md#property-editors)).
- [moderate] **Tiles in one grid, all one size.** Equal widths in a row and equal heights across it, sized from the longest title and description, never per tile. Apple: "keep segment size consistent"; for radios, "Measure the space needed to accommodate the longest button label, and use that measurement consistently" ([Apple toggles](https://developer.apple.com/design/human-interface-guidelines/toggles)). Radix's default grid is `repeat(auto-fit, minmax(160px, 1fr))` with a 16px gap (Radix radio cards).
- [moderate] **A tile shows its state more than by colour:** a radio dot or check in the tile (Carbon's single-select tiles show a radio icon), an accent border, and a faint accent fill ([visual: quiet chrome in a dense tool](../design/visual.md#quiet-chrome-in-a-dense-tool)). Text and icon at the dialog's sizes: the title at the body size in 600, the description in the secondary colour at the small size, an icon at 16 or 20px; a tile is not a hero card.
- [contested] **A default is selected.** NN/g: "Always offer a default selection for radio button lists" ([NN/g checkboxes vs radio buttons](https://www.nngroup.com/articles/checkboxes-vs-radio-buttons/)); Apple: "Provide a useful default selection" (pop-up buttons). The most common kind, or the last one used.
- [moderate] **One size logic for every control in the dialog.** One control height for every field, select and segmented control (Carbon: "Individual input fields default to a 40px height in product regardless of context", sizes 32, 40, 48, [Carbon forms pattern](https://carbondesignsystem.com/patterns/forms-pattern/); [visual: one size scale per screen](../design/visual.md#one-size-scale-per-screen)); one column, labels above (Carbon: "Top-aligned labels are Carbon's default"); every field the column's width unless its answer has a known short length ([forms: field widths](forms.md#field-widths); Apple: "use consistent widths to create a more organized layout", [Apple text fields](https://developer.apple.com/design/human-interface-guidelines/text-fields)). A segmented control or tile grid spans the column like the fields under it, so every left and right edge in the dialog lines up. Material's dialog runs from 280 to 560px wide ([material-web dialog source](https://github.com/material-components/material-web/blob/main/dialog/internal/_dialog.scss)); Carbon puts "24px or even 16px between inputs" in modals.
- [weak] **Labels left only on a desktop tool's settings,** in a column: SwiftUI's columns form style is "a trailing aligned column of labels next to a leading aligned column of values" ([SwiftUI ColumnsFormStyle](https://developer.apple.com/documentation/swiftui/columnsformstyle)). A web dialog keeps labels above ([forms: labels](forms.md#labels)).

- [moderate] **Options in one bordered box with dividers are a list; choice cards are boxes apart.** One box: Spectrum 2's ListView, checkbox selection by default, a 1px border with a radius and a 1px divider under each row of at least 40px ([ListView.tsx](https://github.com/adobe/react-spectrum/blob/main/packages/@react-spectrum/s2/src/ListView.tsx)); Carbon's selectable structured list, single choice, rows split by `$border-subtle` ([structured list](https://github.com/carbon-design-system/carbon/blob/main/packages/styles/scss/components/structured-list/_structured-list.scss)); shadcn's `ItemGroup` with separators ([item.tsx](https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/new-york-v4/ui/item.tsx)). Apart: Radix Themes CheckboxCards, a bordered card each in an auto-fit grid ([checkbox-cards.css](https://github.com/radix-ui/themes/blob/main/packages/radix-ui-themes/src/components/checkbox-cards.css)), and shadcn's choice card, `p-4` at `gap-3`, the checked one bordered and tinted in the primary colour ([field-choice-card](https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/new-york-v4/examples/field-choice-card.tsx)). Polaris's ChoiceList has no border; Atlassian and Primer ship neither.
- [moderate] **The question sits outside the box.** Polaris's `legend` and shadcn's title and description sit above the options, outside any border ([Polaris ChoiceList.tsx](https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/ChoiceList/ChoiceList.tsx)); no source read puts it inside.
**Cases**
- A "New property" dialog lists Boolean, Text, Variant and Slot as a select, then shows every field for every type → the kind as four tiles (or a segmented control if the names say enough) at the top; only that kind's fields under it.
- Kind tiles are 180px tall with 24px icons and 16px titles above 32px fields with 12px labels → tiles a fixed multiple of the field height, the title at the body size, a 16 or 20px icon.
- Three tiles fit their text and differ in width → one grid, equal columns.
- A dialog mixes a 40px select, a 32px text field and a 28px segmented control, some full width and some not → one height, all at the column's width.
- The selected tile differs only by a pale tint → add the radio dot and the accent border.

**Accessibility**
- [required] 1.3.1 and 4.1.2: tiles are a radio group with a name (the question); each tile's title is its radio's label and its description the radio's description. 2.1.1: one tab stop, arrows move between tiles. 1.4.11: the selected tile's border and the radio dot meet 3:1; 1.4.1: selected is not colour alone.

**Build**
- [required] *Elements:* a `fieldset` with a `legend`, each tile a `label` wrapping an `input type="radio"` (visually reduced to its dot, never `display: none`), the title and the description; the description linked by `aria-describedby` (code-standard rule 15). Native radios give the arrow keys and the single tab stop (code-standard rule 8).
- [required] *States:* selected is styled from `:has(input:checked)` on the tile, focus from `:has(input:focus-visible)` (code-standard rule 9).
- [required] *Layout:* the tile grid `grid-template-columns: repeat(auto-fit, minmax(<token>, 1fr))` with equal rows (`grid-auto-rows: 1fr`); dialog controls read one height token (code-standard rule 22, code-standard rule 38).

**Check**
- *Script:* could assert every tile in a group has the same rendered width and height, every control in a dialog the same height and the same inline start and end, a default checked, and each tile's radio reachable by Tab with arrows moving between them.
- *Judgement:* does each kind need its description to be chosen well, or would a word in a segmented control do?

**Sources:** Carbon, Radix, shadcn, Apple, Material, NN/g, Figma and SwiftUI as linked. Radix and shadcn ship radio cards with no guidance on when; Carbon's selectable tiles are the one usage source. Primer and Apple allow up to five to seven segments where design-standard rule 4 allows four ([interaction: choosing a control for a choice](../design/interaction.md#choosing-a-control-for-a-choice)). No source sets a tile ceiling, so none is given. Well-regarded design-tool panels on Dribbble ([Dimply property panels](https://dribbble.com/shots/19866493-Dimply-UI-Builder-Property-Panels), [Stratis modal components](https://dribbble.com/shots/20649877-Stratis-UI-Modal-components)) were found but not viewed, since Dribbble refuses automated reads; they support nothing here.

## Choosing a colour

**Use when / don't use**
- [contested] **Presets only, or presets and a free colour.** Presets only: Todoist's API takes one of 20 named colours and "rejects" any other ([Todoist API, Colors](https://developer.todoist.com/api/v1/#tag/Colors)); Notion's select options take one of ten ([Notion property object](https://developers.notion.com/reference/property-object)); Asana's projects one of 18 ([Asana projects](https://developers.asana.com/reference/projects)). Presets and a free colour: Google Calendar says "Pick the color for your calendar or click Add custom color" ([Google Calendar help](https://support.google.com/calendar/answer/37227?hl=en)); Wix's Swatches has an add button that "opens up a color picker" ([Wix Swatches](https://dev.wix.com/docs/wix-design-system/components/form/swatches/swatches-component)); GitHub's label form takes a hex value or "another random selection" ([GitHub, managing labels](https://docs.github.com/en/issues/using-labels-and-milestones-to-track-work/managing-labels)).
- [moderate] Use a free colour picker, not swatches, when any colour may be wanted, such as a brand colour. Polaris's picker lets merchants "customize the accent color of the email templates" ([Polaris color picker source](https://github.com/Shopify/polaris/blob/main/polaris.shopify.com/content/components/selection-and-input/color-picker.mdx)). Wix: "Don't use it to select a custom color, use `<ColorInput/>` instead" ([Wix Swatches](https://dev.wix.com/docs/wix-design-system/components/form/swatches/swatches-component)).
- [weak] Don't use swatches for several colours at once; Persona's picker "holds a single value" ([Persona swatch picker](https://pds.withpersona.com/components/swatchpicker)).

**How**
- [strong] **A short palette.** Shipped sets hold 10 to 20: Notion 10, Google Calendar's events 11 ([Apps Script EventColor](https://developers.google.com/apps-script/reference/calendar/event-color)), Asana 18, Todoist 20 (all as linked above). Fluent's spec caps a row at 8 and a grid at 64, "8x8" ([Fluent SwatchPicker spec](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-swatch-picker/library/docs/Spec.md)). Persona: "keep a palette short" ([Persona](https://pds.withpersona.com/components/swatchpicker)).
- [weak] **Row or grid.** Fluent: a row up to 8 swatches; a grid only past 4 (Fluent spec).
- [moderate] **Round swatches only in one row.** Spectrum: "Only use rounded corners if the ColorSwatchPicker is displayed on a single row" ([React Spectrum ColorSwatchPicker](https://react-spectrum.adobe.com/react-spectrum/ColorSwatchPicker.html)). Fluent: don't "Use rounded corners in grid layouts" ([Fluent SwatchPicker guidance](https://microsoft.github.io/coreai-design-system/components/SwatchPicker.md)).
- [strong] **Every swatch has a name.** Fluent sets "`aria-label` ... for each swatch with the color description" (Fluent spec). Spectrum's swatch "includes a localized color description for screen reader users" by default ([React Spectrum ColorSwatch](https://react-spectrum.adobe.com/react-spectrum/ColorSwatch.html)). Atlassian: "Always provide text descriptions for color options in a picker" ([Atlassian color picker swatches](https://atlassian.design/foundations/color/color-picker-swatches)). Google Calendar names each colour in its UI (Apps Script EventColor).
- [moderate] **The name shows on hover, not as text under each swatch.** Fluent: "tooltip with color label is shown" on hover (Fluent spec). Atlassian shows its descriptions in tooltips (Atlassian). Persona shows only the hex in a browser tooltip, and "There is no prop for naming a color" (Persona).
- [moderate] **Names are plain colour words.** Notion: `gray`, `brown`, `orange` …; Todoist: `berry_red`, `mint_green` …; Asana: `dark-blue`, `light-teal` …. Google Calendar's UI renames its plain API colours: "Red ("11"), referred to as "Tomato" in the Calendar UI" (Apps Script EventColor).
- [weak] **Names that survive a theme switch.** Atlassian: descriptions like "subtle" and "bold" rather than "light" and "dark" (Atlassian). Asana's names use light and dark.
- [moderate] **In a form, the group has a visible label.** Wix wraps Swatches in a FormField labelled "Color" (Wix). Persona's picker "has no label of its own, which is what Form Field is for" (Persona). WCAG's Understanding text for 3.3.2: "A label is presented to all users whereas the name may be hidden" ([Understanding 3.3.2](https://www.w3.org/WAI/WCAG22/Understanding/labels-or-instructions.html)).
- [moderate] **In a menu or popover, the swatches stand alone.** The control that opens them names the choice; the group's name is an `aria-label`. Fluent "can be integrated within a popover" and closes it on selection (Fluent spec; [Fluent README](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-swatch-picker/library/README.md)). Spectrum's picker has "an `aria-label` with the localized string "Color swatches"" by default (React Spectrum ColorSwatchPicker). Google Calendar opens its swatches from the calendar's options menu (Google Calendar help).
- [strong] **Selected is a ring around the swatch.** Fluent draws an inset brand ring with a second light ring inside it ([Fluent ColorSwatch styles](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-swatch-picker/library/src/components/ColorSwatch/useColorSwatchStyles.styles.ts)). Persona: "it is shown as a ring around the chosen one" (Persona). HeroUI: "Inner border with same color as swatch" ([HeroUI ColorSwatchPicker](https://heroui.com/llms-raw.mdx/react/components/color-swatch-picker)). React Aria's example draws a border and an outline on `[data-selected]` ([React Aria ColorSwatchPicker](https://react-aria.adobe.com/ColorSwatchPicker)).
- [weak] **The ring has two tones,** so it shows on a light or a dark fill: Fluent's brand ring plus inner light ring (Fluent styles).
- [strong] **Swatch size.** Fluent: 20, 24, 28 (default) and 32px, 2 or 4px apart (Fluent spec). HeroUI: 16 to 40px, default 32. Persona: 24px. All sit at or near WCAG's 24px floor ([accessibility: target size](../design/accessibility.md#target-size)).
- [weak] Fluent: don't space extra-small swatches "less than 4px apart" (Fluent guidance).
- [weak] **A colour outside the presets** is shown, not dropped. Todoist: a client "getting a color name it doesn't know should show `charcoal`, the default color", and must not send it back unless the person picks it (Todoist API).
- [weak] **Each preset is unique.** React Aria: "Equivalent colors in different color spaces are considered duplicates"; unique colours are "required for predictable selection behavior" (React Aria).
- [moderate] **Each preset carries its text colour.** Google Calendar's colour definitions pair a background with "The foreground color that can be used to write on top of" it ([Calendar API colors](https://developers.google.com/workspace/calendar/api/v3/reference/colors)). Atlassian: "Provide color options that can be paired in a way that meets accessible contrasts" (Atlassian).
- [weak] Atlassian: "Avoid using yellow accent tokens, as these become brown to meet contrast requirements" (Atlassian).
- [weak] **One palette across themes, through tokens.** Atlassian: "Use design tokens for color pickers to ensure the colors work across different themes" (Atlassian). Theme handling is [visual: theming and dark mode](../design/visual.md#theming-and-dark-mode).

**Cases**
- A project colour field with 40 swatches in a grid → cut to the 10 to 20 the shipped sets hold.
- The selected swatch shows only a darker fill → add a ring that meets 3:1 on every fill.
- A project saved with a colour the palette has since dropped → show it, and keep it until the person picks another.
- A label's white text on a yellow preset → pair each preset with its own text colour, or drop the preset.
- Swatches in a settings form with no label beside them → a field label, "Colour", as the group's legend.

**Accessibility**
- [required] 1.4.1: selected is not colour alone. 1.4.11: the selection ring shows a state, so it meets the SC against its neighbours ([Understanding 1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)). 2.5.8 Target Size applies to each swatch ([Understanding 2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)). 1.4.3 applies to text on a preset ([accessibility: colour independence and contrast](../design/accessibility.md#colour-independence-and-contrast)).
- [strong] The group has a name: "The radiogroup element has a visible label referenced by aria-labelledby or has a label specified with aria-label" ([APG radio group](https://www.w3.org/WAI/ARIA/apg/patterns/radio/)). Fluent: "For the set of colors `aria-label` or `aria-labelby` should be provided" (Fluent spec).
- [strong] One tab stop; arrows move between swatches. APG: "Tab and Shift + Tab: Move focus into and out of the radio group" (APG). Fluent's picker is a `radiogroup` of `radio`s, arrows to move (Fluent spec). Native radios do the same ([radio](../components/radio.md#radio-buttons)).
- [contested] **Whether an arrow selects.** APG: arrows "move focus to the next radio button in the group, uncheck the previously focused button, and check the newly focused button" (APG). Fluent: arrows focus, "color is not selected"; Space or Enter selects, and in a popup the target previews the colour until Esc restores it (Fluent spec).

**Build**
- [required] *Elements:* a `fieldset` whose `legend` is the field label, or a named `role="radiogroup"` in a popover; each swatch an `input type="radio"` with the colour's name as its label, the fill drawn on the label. Native radios give the single tab stop, and their arrows select as they move: APG's side of *Whether an arrow selects*; Fluent's side needs a scripted `radiogroup` (code-standard rule 8).
- [required] *States:* selected from `:has(input:checked)`, focus from `:has(input:focus-visible)` (code-standard rule 9). The ring is an outline or inset shadow, never a change of fill alone.
- [required] *Free colour:* `input type="color"`, whose look "may vary substantially from one browser and/or platform to another" ([MDN `input type="color"`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/color)).
- [weak] The value stored is the preset's name or ID, not its hex, as Todoist, Notion and Asana do; the hex and its text colour come from the palette.

**Check**
- *Script:* could check the group has a name, each swatch radio has a label, one tab stop reaches the group, the selected swatch's ring meets 3:1 against the swatch and the surface, each swatch's box is 24px or spaced to 2.5.8, and each preset's text colour meets 4.5:1 on its fill.
- *Judgement:* does anyone need a colour outside the presets, and is the palette short enough to scan?

**Sources:** Fluent, Spectrum and React Aria, Atlassian, Polaris, Wix, Persona, HeroUI, APG, WCAG, MDN and the Todoist, Notion, Asana, Google Calendar and GitHub docs as linked. The Fluent guidance page is Microsoft's Core AI copy of Fluent's and counts with it once. HeroUI wraps React Aria. Carbon's colour picker URL returns 404, and its [tag](https://carbondesignsystem.com/components/tag/usage/) uses colour for categories but documents no picker. Primer's [label](https://primer.style/components/label) ships fixed named variants, not a picker. Material, Linear, Basecamp, Bonsai and Trello were not found to document a picker; Trello's API page names no colour list. No source checked draws a check mark on the selected swatch, or keeps an off-palette colour as a "Current" or "Custom" swatch. Spectrum's own design pages for swatch and swatch group returned 404. Persona's picker has "no radiogroup, no roving tabindex, no arrow keys", so Tab stops on every swatch; it is the one source that departs from the radio-group model. Google Calendar's newer, larger palette was reported only on a forum and is left out.

## Multi-select

**Use when / don't use**
- [weak] Use when several values may hold and the list is too long for checkboxes, or grows ([NN/g](https://www.nngroup.com/articles/listbox-dropdown/): "a multiselect listbox with checkboxes").
- [moderate] Use checkboxes instead when the options are few; every state stays visible.
- [moderate] Don't use `select multiple`: it needs a modifier key nobody discovers ([GOV.UK select](https://design-system.service.gov.uk/components/select/): use checkboxes instead).
- [moderate] Don't use a closed drop-down that hides what is picked ([NN/g](https://www.nngroup.com/articles/listbox-dropdown/): "Do not use a dropdown list" for multiselect).

**How**
- [weak] Two shapes. **Combobox with input chips**: type to find, Enter to add, chips above or inside the field show what is picked. **Filtered checkbox list**: a search box over a scrolling list of checkboxes, best when people browse more than they type ([NN/g](https://www.nngroup.com/articles/listbox-dropdown/): "a multiselect listbox with checkboxes").
- [weak] When collapsed, show the count and the first picks ("3 selected: Button, Card, …") ([Carbon dropdown](https://carbondesignsystem.com/components/dropdown/usage/) shows a count tag).
- [weak] A clear-all once two or more are picked; select-all only where "all" differs from "none" ([Carbon](https://carbondesignsystem.com/components/dropdown/usage/)).
- [weak] Selected options keep their place in the list; they do not jump to the top while the list is open.

**Cases**
- A form asks for skills from a list of 60 → combobox with input chips; 60 checkboxes is a page of scrolling.
- A filter for "Components" with 40 options and checkboxes in a menu → keep it, show the count collapsed, and give the menu a search box.
- A multi-select whose picks vanish when it closes → show them as chips or a count; a hidden selection cannot be checked.

**Accessibility**
- [required] 1.3.1: the list is a group or a listbox with `aria-multiselectable`. 4.1.2: each option exposes its checked state. 4.1.3: adding or removing a value is announced. 2.1.1: every action by keyboard.
- [required] Implementation: code-standard rule 8, code-standard rule 14, code-standard rule 18, code-standard rule 20 (without script, a checkbox list in a `fieldset` submits). In Figma: figma-standard rules 26, 31, 32 and 39.

**Build**
- [required] The no-script form is a `fieldset` of checkboxes, which submits (code-standard rule 20); the enhancement adds a filter input that sets `hidden` on labels that do not match (code-standard rule 17), or turns it into a combobox with input chips.
- [required] A custom list is a multi-select [WAI-ARIA 1.2 listbox](https://www.w3.org/TR/wai-aria-1.2/#listbox) ([accessibility: selection controls past the native set](../../code/accessibility.md#selection-controls-past-the-native-set)).
- [weak] The collapsed label ("3 selected") is updated in the same handler that changes the selection; each add or remove is announced in a status element present from load.
- [required] Options are never re-sorted while the list is open; a removed chip's focus goes on (code-standard rule 14), and remove buttons are named (code-standard rule 18).

**Check**
- *Script:* could flag `select[multiple]`, check that a collapsed multi-select shows its count, and that every chip has a named remove button.
- *Judgement:* Do people browse this list or type into it?

**Sources:** NN/g, GOV.UK and Carbon agree; none sets the count at which checkboxes give way, so none is given.

## Dual listbox (transfer list)

**Use when / don't use**
- [weak] Use to pick several items from a long list when their **order** matters as well: NN/g, "Use a multiselect, dual listbox to accommodate both selection and reordering" ([NN/g listboxes vs dropdowns](https://www.nngroup.com/articles/listbox-dropdown/)). Report columns, a ranked shortlist, the steps of a sequence.
- [weak] Use when the chosen set must be reviewed apart from the pool; the second list gives "a clear overview of the items selected" ([NN/g](https://www.nngroup.com/articles/listbox-dropdown/)).
- [weak] Don't use when order does not matter: a filtered checkbox list or a combobox with input chips does the same job in one list ([multi-select](#multi-select)).
- [weak] Don't use for a handful of items; checkboxes, with Up and Down beside each if order matters.
- [moderate] Don't put links, buttons or checkboxes inside the options; a listbox "does not provide an accessible way to present a list of interactive elements" ([APG listbox](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/)).

**How**
- [weak] **Layout.** "The listbox on the left holds available options and the listbox on the right represents selected items" ([NN/g](https://www.nngroup.com/articles/listbox-dropdown/)); Add and Remove sit between them, Up and Down beside the chosen list. Below the width where both fit, the chosen list stacks under the available one (design-standard rule 19).
- [required] **Buttons** say what they do in text ("Add", "Remove", "Move up"), not arrows alone; each is disabled while it has nothing to act on (design-standard rule 5).
- [weak] **Labels** name each list and its count: "Available columns (14)", "Shown columns (4)".
- [weak] **Focus after a move** stays where the person is working. In the [APG rearrangeable example](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/examples/listbox-rearrangeable/), "pressing Enter in the available options list leaves focus in the available options list", on the next option still present; moving an option up keeps focus on that option, so it can be moved again.
- [weak] **Confirmation.** A "Last change:" line under the lists says what moved, as the APG example does.
- [weak] **A long pool** gets a filter box above it; added items leave the pool rather than showing twice.
- [weak] **States:** each option rest, focus, selected; each button enabled and disabled; an empty chosen list says what to do ("No columns chosen").

**Cases**
- Choose which of 20 columns a report shows, and in what order → a dual listbox with Up and Down; the order is part of the answer ([tables: column choice and order](tables.md#column-choice-and-order) for which columns belong).
- Grant 6 of 12 permissions, order irrelevant → a checkbox list; the second list only adds travel.
- Add moves an item and focus jumps to the top of the pool → keep focus on the next remaining option; the person was working down the list.
- The move buttons are "›" and "‹" → write "Add" and "Remove"; arrows leave the direction to be guessed.

**Accessibility**
- [required] 4.1.2: two `listbox`es, each named, with `aria-multiselectable` where several can be picked; buttons named. 2.1.1: in the APG example Enter adds, Delete removes, Alt + Up and Alt + Down reorder, and the buttons expose these with `aria-keyshortcuts`. 2.4.3: focus as above. 4.1.3: the last change is announced.
- [required] Implementation: code-standard rule 8, code-standard rule 14 (focus survives the move), code-standard rule 18 (icon buttons are named), code-standard rule 20 (works without script). In Figma: figma-standard rules 26, 31, 32 and 39.

**Build**
- [required] The no-script form is a `fieldset` of checkboxes for the set, with a number field per item where order matters; it submits (code-standard rule 20).
- [moderate] The enhancement builds two `role="listbox"` lists to the APG example, focus on the listbox with `aria-activedescendant` on the active option; three or more buttons sit in a `role="toolbar"`, one tab stop ([accessibility: composite widgets and roving tabindex](../../code/accessibility.md#composite-widgets-and-roving-tabindex); [selection controls past the native set](../../code/accessibility.md#selection-controls-past-the-native-set)).
- [moderate] The "Last change" line is a status element present from load ([accessibility: live regions and status messages](../../code/accessibility.md#live-regions-and-status-messages)).
- [weak] One model holds both lists and the order; the hidden inputs the form submits are written from it in the same handler.

**Check**
- *Script:* could check both listboxes are named, every move button has a name, and, in a headless browser, that pressing Enter in the pool moves the option and leaves focus in the pool.
- *Judgement:* Does the order matter, or would one checkbox list do?

**Sources:** NN/g and APG as linked; they agree. None of the Carbon selection pages opened for this file documents a dual list, so the narrow-screen stacking applies design-standard rule 19.

## Select all and clear all

**Use when / don't use**
- [weak] Use select all on a list of options where picking all, or all but a few, is a real task: every permission for an administrator, every field in an export. Carbon offers it as a parent checkbox in a multiselect and says it "is not mandated to be present in all multiselect dropdowns" ([Carbon dropdown](https://carbondesignsystem.com/components/dropdown/usage/)).
- [weak] Don't offer select all where all and none mean the same: "We recommend not to use the parent checkbox in scenarios like filters when choosing all and choosing none means the same" ([Carbon](https://carbondesignsystem.com/components/dropdown/usage/)).
- [weak] Use clear all once two or more options are picked ([multi-select](#multi-select)). Clearing a filter bar's applied filters is [filtering: applied filters and clear all](filtering.md#applied-filters-and-clear-all); selecting rows in a table, across pages, is [tables: selection and bulk actions](tables.md#selection-and-bulk-actions).

**How**
- [weak] **Select all** is a parent checkbox first in the list, set off from the options by a divider, and named for the set: "All permissions (12)". Its three states and click behaviour are the [checkbox](../components/checkbox.md#checkbox)'s indeterminate parent; this section does not repeat them.
- [weak] **Clear all** sits with the count of picks, in the field or the list's heading: Carbon's multiselect shows a tag "containing the total number of selected options" that "also provides a functionality to clear all the selected options" ([Carbon](https://carbondesignsystem.com/components/dropdown/usage/)).
- [required] **With a filter typed into the list,** select all follows design-standard rule 17; clearing the filter keeps the picks and shows the ones it hid (design-standard rule 18).
- [required] **Disabled options** are skipped by select all and stay in place (design-standard rule 5).
- [weak] **Long lists** keep select all in view while the options scroll.

**Cases**
- A "Severity" filter menu with a select-all box, where none checked shows everything → remove the box; Carbon's all-equals-none case.
- A role editor with 30 permissions where administrators get all → "All permissions (30)" as a parent checkbox; one click instead of thirty.
- The person types "button", presses select all, and 200 hidden options are picked → select the 6 matches and label the action with the number.
- Select all also checks two disabled options → skip them; a disabled option is one the person cannot choose.

**Accessibility**
- [required] 4.1.2: the parent exposes mixed when some are picked, and its name says what it covers ("Select all permissions"). 4.1.3: the new count is announced. 2.4.3: after clear all, focus stays on the list or moves to its first option, never to the page top.
- [required] Implementation: code-standard rule 12 (clear all renders only when there is something to clear), code-standard rule 14, code-standard rule 15 (the count is a description). In Figma: figma-standard rule 31 (checked, indeterminate and unchecked draw differently).

**Build**
- [moderate] The parent is a native checkbox; its `indeterminate` property and every child change in one handler, which touches only children that are neither `disabled` nor `hidden` by the filter ([accessibility: selection controls past the native set](../../code/accessibility.md#selection-controls-past-the-native-set)).
- [required] Without script the parent is a checkbox with its own value that the server reads as "every option" (code-standard rule 20).
- [moderate] The count and the clear-all control update in the same handler; the count is written to a status element present from load ([accessibility: live regions and status messages](../../code/accessibility.md#live-regions-and-status-messages)).

**Check**
- *Script:* could filter a list, click select all, and assert only the visible, enabled options are checked; then assert the parent is mixed after one child is unchecked.
- *Judgement:* Does all differ from none here, and does anyone ever want all?

**Sources:** Carbon as linked. No NN/g, Baymard or Carbon page opened for this file says what select all should do while a filter is active; the matching-only rule is design-standard rule 17.

## Date and time entry

The component is the [date picker](../components/date-picker.md).

**Use when / don't use**
- [strong] A date the person knows or can look up is typed, not picked from a calendar. GOV.UK: "Use the date input component when you're asking users for a date they'll already know, or can look up without using a calendar" ([GOV.UK date input](https://design-system.service.gov.uk/components/date-input/)); Carbon's simple input is for when "the date can be remembered by the user easily, such as a date of birth" ([Carbon date picker](https://carbondesignsystem.com/components/date-picker/usage/)); NN/g: for far-off dates "it would be faster to simply type the year" ([NN/g date input](https://www.nngroup.com/articles/date-input/)).
- [weak] Use **separate day, month and year fields** for a date the person knows (GOV.UK, with Silver taking the same line; Carbon's simple input is one field): "3 fields to let users enter a day, month and year" ([GOV.UK date input](https://design-system.service.gov.uk/components/date-input/)); [Adam Silver](https://adamsilver.io/blog/form-design-from-zero-to-hero-all-in-one-blog-post/): "Use three separate text boxes for dates".
- [strong] Use a **calendar** for a date near today, its weekday, or dates seen against each other. GOV.UK: only if users need to "pick a date in the near future or recent past" or "be able to see dates in relation to other dates" ([GOV.UK dates pattern](https://design-system.service.gov.uk/patterns/dates/)); Carbon: "when the user needs to know a date's relationship to other days" ([Carbon](https://carbondesignsystem.com/components/date-picker/usage/)); NN/g: "within less than a year" ([NN/g](https://www.nngroup.com/articles/date-input/)).
- [strong] Never make a calendar the only way in. GOV.UK: "Allow users to enter the date into a text input as well as use the control" ([GOV.UK dates pattern](https://design-system.service.gov.uk/patterns/dates/)); Carbon: "There should always be a simple way to enter dates in a text field when using calendar pickers" ([Carbon](https://carbondesignsystem.com/components/date-picker/usage/)); Atlassian: "Allow multiple modes of data entry" ([Atlassian datetime picker](https://atlassian.design/components/datetime-picker/usage)); NN/g: "allow users to type the date even if other input methods are available" ([NN/g](https://www.nngroup.com/articles/date-input/)).
- [weak] Don't use drop-downs for day, month and year of birth ([NN/g, Li 2017](https://www.nngroup.com/articles/drop-down-menus/)).

**How**
- [contested] **What the typed part is.** Segments, each "individually focusable and editable" (React Aria's DateField, [useDateField](https://react-spectrum.adobe.com/react-aria/useDateField.html); MUI's field, where "the date is divided into several sections", [MUI fields](https://mui.com/x/react-date-pickers/fields/)); one text field read against a format (Carbon, Atlassian, Ant Design, APG's "date format: mm/dd/yyyy"); or GOV.UK's three fields. Carbon's text field ([Carbon](https://carbondesignsystem.com/components/date-picker/usage/)), Atlassian's ([Atlassian datetime picker](https://atlassian.design/components/datetime-picker/usage)), Ant Design's ([Ant Design date picker](https://ant.design/components/date-picker)) and APG's, with its "(date format: mm/dd/yyyy)" ([APG dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/)), are the one-field side. The project picks.
- [contested] **What opens the calendar.** A button only: APG's dialog example ("Choose Date") and React Aria, whose range picker opens from its button ([APG date picker dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/)). Focus as well: Carbon, "When the text field receives focus the calendar menu also appears" ([Carbon](https://carbondesignsystem.com/components/date-picker/usage/)). A click on the field: Atlassian, "Selecting this field opens the calendar component" ([Atlassian datetime picker](https://atlassian.design/components/datetime-picker/usage)), Ant Design ([Ant Design date picker](https://ant.design/components/date-picker)) and Material's docked picker ([MDC-Android date picker](https://github.com/material-components/material-components-android/blob/master/docs/components/DatePicker.md)). Down Arrow or Alt + Down Arrow: APG's combobox example ([APG combobox date picker](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/examples/combobox-datepicker/)). The project picks.
- [moderate] **The calendar opens on the field's date, or today.** APG: if the field "does not contain a valid date, then the current date is focused in the calendar" ([APG dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/)); APG's combobox moves focus to the field's date, "Otherwise, moves focus to current date" ([APG combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/examples/combobox-datepicker/)); Carbon's calendar "default to showing today's date when opened" ([Carbon](https://carbondesignsystem.com/components/date-picker/usage/)).
- [moderate] **Choosing closes the calendar and fills the field.** APG: "Choosing a date from the calendar closes the dialog and populates the date input field" ([APG dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/)); Carbon closes on the pick, a click outside or Escape ([Carbon](https://carbondesignsystem.com/components/date-picker/usage/)).
- [weak] **The button names the chosen date.** APG renames it "Change Date, DATE_STRING", so "when the dialog closes and focus returns to the button, screen reader users hear confirmation of the selected date" ([APG dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/)).
- [weak] **The format hint stays in view.** Carbon: a format "as placeholder text inside the field is problematic because it will disappear from view once the user begins typing" ([Carbon](https://carbondesignsystem.com/components/date-picker/usage/)). APG ties its format description to the input "via aria-describedby" ([APG dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/)), which says how it is announced, not whether it stays visible.
- [moderate] **Typed dates are read generously.** NN/g: "Whatever format users chose for entering the date (dashes, spaces, slashes, dots...), their input should be recognized" ([NN/g](https://www.nngroup.com/articles/date-input/)); GOV.UK: accept month names "in full or abbreviated form" ([GOV.UK date input](https://design-system.service.gov.uk/components/date-input/)). Rejecting only what cannot be a date is design-standard rule 18.
- [weak] **A disabled date in the calendar does not stop it being typed.** Atlassian: disabling dates "does not restrict the dates that a user may type, so validation is necessary" ([Atlassian date picker](https://atlassian.design/components/datetime-picker/date-picker/examples)).
- [strong] **A range is two clicks on one calendar, start then end.** Carbon: "the first date you click becomes the start date and second date you click becomes the end date" ([Carbon](https://carbondesignsystem.com/components/date-picker/usage/)); Material: "tap the start and end dates on the calendar" ([MDC-Android date picker](https://github.com/material-components/material-components-android/blob/master/docs/components/DatePicker.md)); React Aria's RangeCalendar ([React Aria DateRangePicker](https://react-spectrum.adobe.com/react-aria/DateRangePicker.html)).
- [weak] **A range can be dragged on touch.** React Aria: "date ranges can be selected by dragging over dates in the calendar using a touch screen" ([React Aria DateRangePicker](https://react-spectrum.adobe.com/react-aria/DateRangePicker.html)).
- [moderate] **A range picker often shows two months side by side.** NN/g: range pickers "often display two months side by side" ([NN/g](https://www.nngroup.com/articles/date-input/)); Clockify: "Choose the starting date from the left calendar and the ending date from the right calendar" ([Clockify filtering reports](https://clockify.me/help/reports/filtering-reports)). React Aria's `maxVisibleMonths` ([React Aria DateRangePicker](https://react-spectrum.adobe.com/react-aria/DateRangePicker.html)) and MUI's `calendars` ([MUI date range calendar](https://mui.com/x/react-date-pickers/date-range-calendar/)) make the count a setting, up to three.
- [moderate] **A range picker commonly offers presets.** Toggl's "Dynamic dates are preset options" that "always update to show the current period" ([Toggl date range](https://support.toggl.com/selecting-a-date-range)); Clockify offers "Today", "This week" and "Last month" ([Clockify](https://clockify.me/help/reports/filtering-reports)); Ant Design's `presets` ([Ant Design date picker](https://ant.design/components/date-picker)) and MUI's shortcuts ([MUI shortcuts](https://mui.com/x/react-date-pickers/shortcuts/)) are optional props.
- [weak] **The range is announced as it is built.** React Aria's strings: "Click to start selecting date range", "Click to finish selecting date range", "Selected Range: {dateRange}" ([React Aria calendar strings](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/intl/calendar/en-US.json)).
- [required] **Date of birth** takes `autocomplete="bday-day"`, `"bday-month"` and `"bday-year"` ([GOV.UK](https://design-system.service.gov.uk/components/date-input/)) (WCAG 1.3.5).
- [weak] **Errors** name the missing part ("Date of birth must include a year") or the impossibility ("must be a real date"), show only the highest-priority one, and mark only the parts in error ([GOV.UK](https://design-system.service.gov.uk/components/date-input/)).

**Cases**
- A date-of-birth field opens a calendar on 2026 → three text fields; scrolling back decades through a calendar is the slowest route to a date the person knows.
- Booking an appointment next week → a calendar beside a typed field, with the day of the week shown; this is the case GOV.UK names.
- A calendar that opens on focus covers the field while the person types → open it from a button, or keep typing working while it is open; which is the project's call (above).
- A placeholder "dd/mm/yyyy" vanishes on the first keystroke → a hint under the label, tied by `aria-describedby`.
- A report filter for last month → a range calendar showing two months, with presets such as "Last month".

**Accessibility**
- [required] 1.3.1: the three fields share a `legend`; each has its own label (Day, Month, Year). 1.3.5: date of birth carries the `bday-*` tokens. 3.3.1 and 3.3.3: errors in text, naming the part. 2.1.1: a calendar is fully keyboard-operable or optional. 3.3.2: the format is given as an instruction.
- [required] Implementation: code-standard rule 15 (the hint is a description), code-standard rule 20 (typing works without script). In Figma: figma-standard rules 26, 31, 32 and 39.

**Build**
- [required] The format hint is the field's description, on `aria-describedby` (code-standard rule 15). Where three fields are chosen (*How*, above), they sit in a `fieldset` carrying the hint:
  ```html
  <fieldset aria-describedby="dob-hint"><legend>Date of birth</legend>
    <p id="dob-hint">For example, 27 3 2007</p>
    <label for="dob-day">Day</label> <input id="dob-day" name="dob-day" inputmode="numeric" autocomplete="bday-day">
    …month (bday-month), year (bday-year)…</fieldset>
  ```
- [moderate] Widths by the field's character variant ([forms: field widths](forms.md#field-widths)); `aria-invalid="true"` only on the parts in error.
A custom calendar returns focus on Escape as any dialog or popover does ([modal dialog: *Focus: in, trapped, returned*](../components/modal-dialog.md#focus-in-trapped-returned); [popover](../components/popover.md#popovers)); where it returns depends on what opened it: the "Choose Date" button in APG's dialog example ([APG dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/)), the field in its combobox example ([APG combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/examples/combobox-datepicker/)). The grid's Tab stop and keys are [calendars: *Semantics and keyboard*](calendars.md#semantics-and-keyboard) ([accessibility: selection controls past the native set](../../code/accessibility.md#selection-controls-past-the-native-set)).
- [strong] `input type="date"` submits `yyyy-mm-dd` whatever it shows: "The value is normalized to the format `yyyy-mm-dd`", while "the displayed date is formatted _based on the locale of the user's browser_" ([MDN `input type="date"`](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/input/date)).
- [weak] Its look is the browser's: in Chrome the generated content "can't be styled or shown effectively" ([MDN](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/input/date)).
- [required] Typing works with scripts off (code-standard rule 20), and the server parses and validates the date.

**Check**
- *Script:* could check that day, month and year fields are grouped with a `legend`, carry `inputmode="numeric"`, and that a date of birth uses the `bday-*` tokens; that any calendar sits beside a text input; that the format hint is text tied by `aria-describedby`; open the calendar on an empty field and assert focus is on today.
- *Judgement:* Does the person know this date, or do they need to see it on a calendar?

**Sources:** GOV.UK, Carbon, NN/g, Atlassian, APG, React Aria, MUI, Ant Design, Material (MDC-Android, since m3.material.io would not render without script), MDN, Toggl, Clockify and Silver as linked. Google Calendar's and Outlook's date fields are not documented in their help and are not counted. GOV.UK notes that whether month names help "needs more research", so this file does not rule on it.

## Time entry

**Use when / don't use**
- [contested] **Which control.** A plain text field: Carbon, "a text field in which they can input the hour and minutes" ([Carbon date and time pickers](https://carbondesignsystem.com/components/date-picker/usage/)). Segments: React Aria's TimeField, "Each part of a time value is displayed in an individually editable segment" ([React Aria TimeField](https://react-aria.adobe.com/TimeField)). A typed field with a list of slots: Atlassian's time picker, Fluent's TimePicker and MUI's desktop picker, a field beside a `DigitalClock` list ([MUI time picker](https://mui.com/x/react-date-pickers/time-picker/)). A dial or wheels: Material's dial, "moving a handle around the dial" ([MDC-Android time picker](https://github.com/material-components/material-components-android/blob/master/docs/components/TimePicker.md)), Apple's wheels ([Apple pickers](https://developer.apple.com/design/human-interface-guidelines/pickers)), MUI on touch screens. The project picks.
- [moderate] Don't make a dial or wheel the only way in. Material's dial has a keyboard mode "accessible from any mobile time picker interface via the keyboard icon" ([MDC-Android](https://github.com/material-components/material-components-android/blob/master/docs/components/TimePicker.md)); Apple's wheels support "data entry through built-in or external keyboards" ([Apple pickers](https://developer.apple.com/design/human-interface-guidelines/pickers)).
- [weak] `input type="time"` shows what the browser chooses: a GOV.UK Pay team found it "too unpredictable on desktop browsers", Firefox asking for am/pm, Chrome for 24 hours ([GOV.UK backlog, time input](https://github.com/alphagov/govuk-design-system/issues/5888)).
- [weak] Use **radios** for a few fixed slots when only those times can be booked. NN/g's advice for dates carries over: "For a limited number of date options, provide a list of the applicable dates" ([NN/g date input](https://www.nngroup.com/articles/date-input/)).
A time that goes with a date has its date in the section above; this section adds only what is particular to time.

**How**
- [strong] **Slots are 30 minutes apart by default, and the step is a setting.** Fluent: `increment`, "Time increment, in minutes, of the options in the dropdown", default 30 ([Fluent TimePicker types](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-timepicker-compat/library/src/components/TimePicker/TimePicker.types.ts)); MUI's `DigitalClock` in "30 minutes intervals", set by `timeStep` ([MUI digital clock](https://mui.com/x/react-date-pickers/digital-clock/)); Atlassian's default list runs 09:00 to 18:00 every 30 minutes, "customized using the times prop" ([Atlassian time picker](https://atlassian.design/components/datetime-picker/time-picker/usage)). Apple suggests quarter hours as one option: "you might want quarter-hour intervals (0, 15, 30, and 45)" ([Apple pickers](https://developer.apple.com/design/human-interface-guidelines/pickers)).

Typing in a slot list is the combobox's matching: [combobox: *Combobox and autocomplete*](../components/combobox.md#combobox-and-autocomplete).
- [required] A rejected time says what to enter (design-standard rule 18 for reading typed times generously).
- [moderate] **Bare numbers are hours** (beyond design-standard rule 18). Clockify: "If you type just one or two numbers, they will be treated as hours", and "You can omit the colons (e.g. 0345 will become 03:45/3:45AM)" ([Clockify adding time](https://clockify.me/help/track-time-and-expenses/adding-time-manually)); Toggl: "For any number from 1 to 11, we pick the closest option to the current time" ([Toggl manual mode](https://support.toggl.com/en/articles/2527693-manual-mode)).
- [moderate] **An end time is read after the start, across midnight if need be.** Toggl: "We will always pick the next available time that comes after your start time", so 9 after a 10:00 AM start is 9:00 PM ([Toggl manual mode](https://support.toggl.com/en/articles/2527693-manual-mode)); Clockify marks an entry that runs past midnight with "a superscript number next to the end time, showing how many additional days the time entry covers" ([Clockify](https://clockify.me/help/track-time-and-expenses/adding-time-manually)); a native field's wrap is under *Build*.
- [contested] **12 or 24 hours: the product's or the reader's.** Carbon allows both: "If using the 12-hour format it must be accompanied by an AM/PM selection" ([Carbon](https://carbondesignsystem.com/components/date-picker/usage/)). React Aria's `hourCycle`: "By default, this is determined by the user's locale" ([React Stately date picker types](https://github.com/adobe/react-spectrum/blob/main/packages/react-stately/src/datepicker/types.ts)); MUI's `ampm` defaults to `adapter.is12HourCycleInCurrentLocale()` ([MUI time props](https://github.com/mui/mui-x/blob/master/packages/x-date-pickers/src/internals/models/props/time.ts)). The project decides; the hint shows the format in use ("For example, 9:30am or 2:15pm").
- [weak] **Writing a time** in labels, hints and messages follows the [GOV.UK style guide](https://guidance.publishing.service.gov.uk/writing-to-gov-uk-standards/style-guides/a-to-z-style-guide/): "5:30pm (not 1730hrs)", "midday (not 12 noon, noon or 12pm)", "midnight (not 00:00)", and "10am to 11am (not 10-11am)".
- [weak] **Midnight** is ambiguous at a deadline: GOV.UK, "Midnight is the first minute of the day, not the last", and suggests "11:59pm" instead.
- [moderate] **Time zone.** Carbon: "Specific times should specify a timezone", with an optional time zone select beside the field. GOV.UK adds "UK time" when the service serves people outside the UK.

**Cases**
- "Register by midnight on 14 June" → "by 11:59pm on 14 June"; GOV.UK's example of a deadline read two ways.
- A product that states am/pm uses `input type="time"`, and some people see a 24-hour control → the browser chooses the display (below); use a text field where the product's convention must hold, or drop the stated convention.
- Delivery can be booked only in four two-hour slots → four radios naming the slots; a free time field invites times that will be refused.
- A meeting time shown to attendees in three countries → show the time zone with the time, as Carbon requires.
- A start of 22:00 and an end typed as "6" → 06:00 the next day, marked as such, not refused as end before start.
- Typing "9" in a slot list → 9:00 is the active option; whether 19:00 also stays in the list depends on the combobox's matching (above).

**Accessibility**
- [required] 1.3.1 and 3.3.2: a visible label, and the format hint associated as a description. 3.3.1 and 3.3.3: an error says what was wrong and gives an example. 2.1.1: any picker is keyboard-operable, or optional beside the typed field. 1.4.1: the am/pm choice is text, never colour.
- [required] Implementation: code-standard rule 8 (native interactive controls kept inside any wrapper), code-standard rule 15 (the hint is a description), code-standard rule 20 (typing works without script). In Figma: figma-standard rules 26, 31, 32 and 39.

**Build**
- [weak] Where a plain field is chosen instead of `type="time"` (below), it is a text `input`, with an am/pm choice beside it where 12 hours are used, as Carbon pairs them ([Carbon](https://carbondesignsystem.com/components/date-picker/usage/); [forms: input types and autocomplete attributes](forms.md#input-types-and-autocomplete-attributes)).
- [moderate] A typed field with slots is a [combobox](../components/combobox.md), whose roles and keys that page owns: Fluent's TimePicker is a combobox ([Fluent useInputTriggerSlot](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-combobox/library/src/components/Combobox/useInputTriggerSlot.ts)), and Atlassian's runs on react-select ([Atlassian time picker](https://atlassian.design/components/datetime-picker/time-picker/usage)). MUI's slots are a separate `listbox` beside its field ([MUI DigitalClock source](https://github.com/mui/mui-x/blob/master/packages/x-date-pickers/src/DigitalClock/DigitalClock.tsx)).
- [required] `input type="time"` where the browser's display is acceptable, since the browser, not the product, picks its 12- or 24-hour look; its value is always 24-hour `HH:mm`, and `step` is in seconds, default 60, so a value not divisible by 60 adds seconds to the control ([MDN `input type="time"`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/time)).
- [required] A night range on `type="time"`: "By setting a `min` attribute greater than the `max` attribute, the valid time range will wrap around midnight" ([MDN](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/time)).
- [required] Typing works with scripts off (code-standard rule 20), and the server parses and validates the time; MDN warns "HTML form validation is _not_ a substitute for scripts that ensure that the entered data is in the proper format".
- [moderate] Field width by its character variant ([forms: field widths](forms.md#field-widths)).

**Check**
- *Script:* could check every time field has a label and a hint, flag a `type="time"` whose `step` adds seconds, and flag "12pm", "12am", "00:00" and "noon" in interface text; in a slot list, type "9" and assert the active option is 9:00; enter 22:00 to 06:00 and assert it saves as ending the next day.
- *Judgement:* Can any time be chosen, or only some?

**Sources:** Carbon, React Aria, Atlassian, Fluent, MUI, Material (MDC-Android), Apple, MDN, APG, Clockify, Toggl, GOV.UK and NN/g as linked; NN/g's advice is about dates and is applied to times by analogy. No source checked documents an end-time list that shows each option's duration from the start, though Google Calendar's product shows one; its help does not describe its time list at all. Carbon writes "AM" and "PM" ("Use uppercase letters and no periods"); GOV.UK writes "5:30pm". The project's dialect decides: GOV.UK's form for British English, Carbon's for US convention.
