# Forms

How a form is structured, labelled, marked, validated, corrected and submitted, from one question to a long application. It serves the principles *serve a real need* (ask only what is needed), *people in control, mistakes forgiven* (errors are explained and nothing typed is lost) and *for everyone, in any context* (a form is where accessibility failures cost people the most). No design-standard rule is admitted for forms yet; validation timing is owned by [interaction: validation timing](../design/interaction.md#error-prevention-and-validation-timing). Wording of labels, hints and errors is `../design/content.md`'s (*Labels, hints and placeholder text in forms*, *Error messages*, *Button and link labels*); recovering from an error as an accessibility decision is `../design/accessibility.md` *Error recovery*. Choosing a field's control is `selection.md`'s; editing a selected item's properties in a tool's inspector is [`property-editors.md`](property-editors.md)'s.

## Form structure

**Use when / don't use**
- [moderate] Use **one thing per page** to start with, for any public or occasional form: "Start by splitting the form across multiple pages with each page containing just one thing" ([GOV.UK form structure](https://www.gov.uk/service-manual/design/form-structure)).
- [weak] Use **one page of grouped fields** for short forms people fill often (a sign-in, a settings page, a tool's filter or edit form), with the reason stated in the design.
- [weak] Don't add a field before it has a reason: list every question, why it is needed and what happens to the answer (GOV.UK's "question protocol").
- [strong] Don't lay fields out in columns (*One column*, below).

**How**
- [weak] **Order.** Questions that decide eligibility first; branching so people only see what applies to them ([GOV.UK](https://www.gov.uk/service-manual/design/form-structure)).
- [strong] **One column.** "Multiple columns interrupt the vertical momentum of moving down the form" ([NN/g, Whitenton 2016](https://www.nngroup.com/articles/web-form-design/)); Carbon "generally recommends single-column forms", on the same reasoning ([Carbon forms pattern](https://raw.githubusercontent.com/carbon-design-system/carbon-website/main/src/pages/patterns/forms-pattern/index.mdx)); Primer: "Don’t lay out forms that flow into columns just to reduce the vertical space used by the form" ([Primer forms](https://raw.githubusercontent.com/primer/design/main/content/ui-patterns/forms/overview.mdx)); Atlassian: "People using screen magnifiers may also miss content in a second column" ([Atlassian form](https://atlassian.design/components/form/usage)). Fields that are one answer in parts (day, month, year) may sit on one line.
- [required] **Grouping.** Related fields under a `fieldset` and `legend` (an address, a contact method); on a page of several groups, a heading per group. Spacing inside a group is smaller than between groups (design-standard rule 7 applies the same proximity to headings): Carbon, "if vertical spacing between individual inputs is 24px consider a 32px spacer before the first input and between sections" ([Carbon forms pattern](https://raw.githubusercontent.com/carbon-design-system/carbon-website/main/src/pages/patterns/forms-pattern/index.mdx)); Atlassian's form puts 8px above a field and 24px above a section ([`@atlaskit/form` 18.3.4](https://unpkg.com/@atlaskit/form@18.3.4/dist/es2019/)).
- [weak] **A question page** has a Back link at the top, the question as its heading (the `label` or `legend` doubles as the `h1`), and a Continue button aligned left ([GOV.UK question pages](https://design-system.service.gov.uk/patterns/question-pages/)). Several related questions on one page take a statement as the heading.
- [weak] **No reset or clear button**: "The risk of accidental deletion outweighs the unlikely need to 'start over'" ([NN/g](https://www.nngroup.com/articles/web-form-design/)).
- [weak] **Small screens.** The single column is already the mobile layout; the Continue button stays in the flow under the last field, not fixed over it.

**Cases**
- A public application asks name, address, income and dependants on one long page → split to a page per thing, eligibility first; each page is easier to answer and to recover from an error on.
- An internal tool's "Edit component" form has six short fields → one page, grouped, with the reason written in the design notes; GOV.UK allows grouping where research supports it, and expert users switching tasks are the case it names.
- A designer sets first and last name side by side and email and phone side by side → one column; two columns break the downward path NN/g describes, and the right-hand field is easy to miss.
- A form asks for a fax number "in case" → remove it; it has no answer in the question protocol.

**Accessibility**
- [required] 1.3.1 Info and Relationships: groups are `fieldset` and `legend`; the heading structure follows the groups. 1.3.2 Meaningful Sequence and 2.4.3 Focus Order: the tab order runs down the single column. 2.4.6 Headings and Labels applies to every heading and label.
- [required] Implementation: code-standard rule 1 (one `h1` in `main`; the question is that heading), code-standard rule 2 (DOM order is reading order), code-standard rule 20 (a real form that submits without script). In Figma: figma-standard rules 26, 31, 32 and 39 for each field component.

**Build**
- [required] A real `form` with `action` and `method`: GET for a query, POST with a token for a change ([security: forms and cross-site request forgery](../../code/security.md#forms-and-cross-site-request-forgery)); it submits with scripts off (code-standard rule 20).
- [required] Groups are `fieldset` and `legend`. On a question page the heading sits inside the `legend`, or the `label` sits inside the `h1`, so the question is said once (WCAG 1.3.1):
  ```html
  <fieldset><legend><h1>Where do you live?</h1></legend> …</fieldset>
  ```
- [required] The single column is source order: DOM order is reading and tab order (code-standard rule 2), with no positive `tabindex` and no CSS `order` reshuffling fields.
- [required] The gap inside a group and the larger gap between groups are two of the layout container's variants (code-standard rule 11).
- [weak] No `type="reset"` button.
- [weak] Labels, groups and types in detail: [HTML semantics: *Forms markup*](../../code/html-semantics.md#forms-markup).

**Check**
- *Script:* could check that a form's fields share one left edge at each width (no columns), that every group of radios, checkboxes or multi-part fields sits in a `fieldset` with a `legend`, that no `type="reset"` button exists, and that a question page has one `h1` that is the field's label or legend.
- *Judgement:* Does every field have a reason, and is the one-page or one-thing choice stated?

**Sources:** GOV.UK and NN/g as linked; [Adam Silver](https://adamsilver.io/blog/form-design-from-zero-to-hero-all-in-one-blog-post/) (practitioner commentary) takes the same line. GOV.UK presents one thing per page as a starting point, and this page takes it from GOV.UK.

## Layout of a one-page form: sections, spacing and width

How a one-page form of several groups looks: how sections are separated, the gaps and the width. Whether a form is one page or one thing per page, its single column and its grouping are [*Form structure*](#form-structure); a settings area's own layout is [settings: *Settings pages*](settings.md#settings-pages).

**Use when / don't use**
For a form on one page with several groups of fields, such as a create form with a section per topic.

**How**
- [strong] **A section is a heading, an optional one-line description, and more space above it.** Carbon: a group heading "should be larger than the field labels but obviously smaller than the form heading … you can add a short description of the group if necessary" ([Carbon forms pattern](https://raw.githubusercontent.com/carbon-design-system/carbon-website/main/src/pages/patterns/forms-pattern/index.mdx)); Atlassian: "Include a concise section title … If needed, add a short description" ([Atlassian form](https://atlassian.design/components/form/usage)); Shopify: "Name the group with heading, and explain what it controls with subheading rather than a paragraph in the section body" ([Shopify settings template](https://shopify.dev/docs/api/app-home/patterns/templates/settings)).
- [contested] **How much space between fields.** Atlassian 8px ([`@atlaskit/form` 18.3.4](https://unpkg.com/@atlaskit/form@18.3.4/dist/es2019/)); Polaris's FormLayout 16px, `BlockStack gap="400"` ([Polaris FormLayout source](https://github.com/Shopify/polaris-react-archive/blob/main/polaris-react/src/components/FormLayout/FormLayout.tsx)); GOV.UK 30px on tablet and up, 20px on mobile ([govuk-frontend form group](https://github.com/alphagov/govuk-frontend/blob/main/packages/govuk-frontend/src/govuk/objects/_form-group.mixin.scss)); Carbon: "On dedicated-page forms, we recommend a 32px spacer between input fields. In contained forms, such as side panels or modals, designers can revert to 24px or even 16px" ([Carbon forms pattern](https://raw.githubusercontent.com/carbon-design-system/carbon-website/main/src/pages/patterns/forms-pattern/index.mdx)). The project's spacing scale decides.
- [strong] **Label to field is a small gap, 4 to 8px.** Primer's FormControl 4px (`var(--base-size-4)`) ([Primer FormControl CSS](https://github.com/primer/react/blob/main/packages/react/src/FormControl/FormControl.module.css)); Atlassian's label 4px ([`@atlaskit/form` 18.3.4](https://unpkg.com/@atlaskit/form@18.3.4/dist/es2019/)); GOV.UK's label 5px ([govuk-frontend label](https://github.com/alphagov/govuk-frontend/blob/main/packages/govuk-frontend/src/govuk/components/label/_mixin.scss)); Carbon 8px, `margin-block-end: $spacing-03` ([Carbon form styles](https://github.com/carbon-design-system/carbon/blob/main/packages/styles/scss/components/form/_form.scss)).
- [weak] **Dividers or cards between sections.** Polaris puts grouped settings in cards ("Place grouped settings within cards", [Polaris app settings layout](https://github.com/Shopify/polaris-react-archive/blob/main/polaris.shopify.com/content/patterns/app-settings-layout/variants/default.mdx)) and separates annotated sections by a top border, `border-top: var(--p-border-width-025)` ([Polaris Layout CSS](https://github.com/Shopify/polaris-react-archive/blob/main/polaris-react/src/components/Layout/Layout.module.css)); Shopify: "The majority of your app's content should live in a container, such as a card" ([Shopify layout](https://shopify.dev/docs/apps/design/layout)). Polaris and Shopify are one origin; Carbon "does not have consolidated guidance around rules within forms" ([Carbon forms pattern](https://raw.githubusercontent.com/carbon-design-system/carbon-website/main/src/pages/patterns/forms-pattern/index.mdx))..
- [contested] **A page form sits in a readable column, not the page's full width.** GOV.UK's main content is a two-thirds column, "no more than 75 characters per line" ([GOV.UK layout](https://design-system.service.gov.uk/styles/layout/)); Polaris's `narrowWidth` page is "Intended for single-column layouts", 662px ([Polaris Page source](https://github.com/Shopify/polaris-react-archive/blob/main/polaris-react/src/components/Page/Page.tsx)). Material: "Text fields shouldn't span the full width of a large screen" ([Material text fields](https://m3.material.io/components/text-fields/guidelines)). Atlassian instead lets width follow the container: "The width of a form typically follows the width of where it lives" ([Atlassian form](https://atlassian.design/components/form/usage)). The project decides. Each field's own width is [*Field widths*](#field-widths).

The gap before a section is set by *Grouping* in [*Form structure*](#form-structure). A two-option choice in a form is radios, not a segmented control: [selection: *Choosing the control*](selection.md#choosing-the-control) and [segmented control](../components/segmented-control.md). Whether radios may sit side by side is [radio](../components/radio.md)'s. Bordered option cards are [selection: *Option tiles and picking a kind in a dialog*](selection.md#option-tiles-and-picking-a-kind-in-a-dialog).

**Cases**
- A create form of four groups, each a fieldset with a small bold legend and a hairline between → a heading per group a step above the labels, a one-line description where useful, and more space before each group than between fields; a hairline or a card is the project's call (above).
- Billed by Day or Hour, Full day or Half day → two radios (the pointers above).

**Accessibility**
- [required] 1.3.1: a section's heading level follows the page's outline; the groups themselves are [*Form structure*](#form-structure)'s.
- [required] 1.4.10 Reflow: the column narrows and side-by-side radios stack at a narrow width.

**Build**
- [required] Each section is a `fieldset` with a `legend`, or a heading over a `section`, inside one `form` ([HTML semantics: *Forms markup*](../../code/html-semantics.md#forms-markup)); its gaps come from the layout container, as [*Form structure*](#form-structure)'s Build sets.
- [required] The form column's `max-width`, whichever side the project takes (above), follows code-standard rule 11.

**Check**
- *Script* could: measure the gap before each section against the gap between fields; assert the form column stays within its max width; assert each group is a `fieldset` with a `legend` or sits under a heading.
- *Judgement*: does each section's heading and space make the groups readable without a line?

**Sources:** Primer (docs and React source), Polaris (archived React docs and source; Shopify's current App Home templates), GOV.UK (docs and govuk-frontend source), Carbon (website source and styles) and Atlassian (docs and `@atlaskit/form` source), each read raw. Material 3 and Spectrum read rendered in headless Chrome: neither gives a gap between fields or a single-column rule. Stripe and Linear publish no design docs; Vercel's Geist has a bordered fieldset component but no form-layout page.

## Order of sections, optional groups and what a create form asks

The order of a one-page form's sections, where its optional fields go, and how much a create form asks before the thing exists. How each section looks is [*Layout of a one-page form*](#layout-of-a-one-page-form-sections-spacing-and-width); a settings area's navigation is [settings: *Settings pages*](settings.md#settings-pages); how deep disclosure may go is [disclosure: *Progressive disclosure depth*](disclosure.md#progressive-disclosure-depth).

**Use when / don't use**
For a create or edit form with several sections, such as a resource's details, billing and options.

- [moderate] Don't ask what nothing needs yet. GOV.UK: "A question protocol forces you (and your organisation) to question why you're asking users for each item of information" ([GOV.UK form structure](https://www.gov.uk/service-manual/design/form-structure)); Atlassian: "Avoid optional fields by only asking for relevant information" ([Atlassian form](https://atlassian.design/components/form/usage)).

**How**
- [strong] **Order sections and fields by importance, in a logical sequence.** Primer: "Order fields by their relative level of importance" ([Primer forms](https://raw.githubusercontent.com/primer/design/main/content/ui-patterns/forms/overview.mdx)); Polaris: "Arrange content in order of importance" ([Polaris resource details layout](https://raw.githubusercontent.com/Shopify/polaris/main/polaris.shopify.com/content/patterns/resource-details-layout/variants/default.mdx)); Carbon: "Follow a logical, predictable order" ([Carbon forms pattern](https://raw.githubusercontent.com/carbon-design-system/carbon-website/main/src/pages/patterns/forms-pattern/index.mdx)). For a public service, what decides eligibility comes first ([*Form structure*](#form-structure)).
- [weak] **What defines the thing comes first.** Polaris: "Put information that defines the resource object in the primary column" ([Polaris resource details layout](https://raw.githubusercontent.com/Shopify/polaris/main/polaris.shopify.com/content/patterns/resource-details-layout/variants/default.mdx)).
- [moderate] **Many optional fields go in a section of their own, or a group that can be hidden.** Carbon: "If it’s necessary to have a large number of optional fields, we recommend devoting an entire section to optional fields" (Carbon forms pattern); PatternFly's field groups "Hide unrequired fields" and "Designate an area to configure advanced options" ([PatternFly forms](https://raw.githubusercontent.com/patternfly/patternfly-org/main/packages/documentation-site/patternfly-docs/content/components/form/forms.md)).
- [moderate] **What people need to finish is never behind a disclosure:** [disclosure: *Progressive disclosure depth*](disclosure.md#progressive-disclosure-depth), *Use when*.
- [moderate] **The create surface is sized to what it asks.** Carbon: a modal for "simple or transitional creations with no more than a couple of form fields", a full page for "creations that must be completed in order for a service to be usable" ([Carbon create flows](https://raw.githubusercontent.com/carbon-design-system/carbon-website/main/src/pages/community/patterns/create-flows/index.mdx)); PatternFly: "Don't use a wizard for simple data entry that a basic form can handle" ([PatternFly wizard](https://raw.githubusercontent.com/patternfly/patternfly-org/main/packages/documentation-site/patternfly-docs/content/components/wizard/wizard.md)).
- [strong] **Time trackers create a project from a few fields and set the rest afterwards.** Toggl's popup asks for a project name, and "To add more details, click Advanced Options" ([Toggl creating projects](https://support.toggl.com/en-us/article/creating-projects-jrbd27/)); Clockify's create asks name, client, colour and visibility, and a budget is set later on the project's "Settings tab" ([Clockify creating projects](https://clockify.me/help/projects/creating-projects); [Clockify project budget](https://clockify.me/help/projects/project-budget)); Float takes "a name and a color", then a "configuration panel" of Info, Budget, Team and more ([Float add a project](https://support.float.com/en/articles/4806377-add-a-project)).
- [weak] **Create on the page used to edit.** Polaris: using the resource detail layout to create "teaches them both what a resource page looks like and how edit one later" (Polaris resource details layout).
- [weak] **A wizard may let people skip optional settings.** PatternFly groups "optional settings that people don't have to visit on every page", and its example offers a "Quick create" path (PatternFly wizard).

**Cases**
- A create form runs Name, Billing, Colour, an optional schedule, then Tracking → what defines the thing (name, its owner, billing) first; the optional schedule last, as a section of its own, labelled optional.
- An *Advanced* disclosure holds the one field every person must fill → move it out; a disclosure holds only what most people skip.
- A create modal grows to a dozen fields → a full page, or a short create with the rest left to the edit page (Carbon, Polaris, above).

**Accessibility**
- [required] 1.3.2 Meaningful Sequence and 2.4.3 Focus Order: the order chosen is the DOM order, so reading and tabbing follow it.
- [required] 3.3.2 Labels or Instructions: an optional section or field says so in its legend or label ([*Required and optional fields*](#required-and-optional-fields)).

**Build**
- [required] Sections are `fieldset`s with `legend`s, or headed `section`s, in the order chosen (code-standard rule 2), as [*Form structure*](#form-structure)'s Build sets.
- [required] An optional group that can be hidden is a `details` with a `summary`, or a disclosure button with `aria-expanded`, and its fields still submit when closed ([HTML semantics: *Disclosure, dialogs and popovers*](../../code/html-semantics.md#disclosure-dialogs-and-popovers)); nesting stays within [disclosure: *Progressive disclosure depth*](disclosure.md#progressive-disclosure-depth).

**Check**
- *Script* could: list the sections in DOM order and flag a required field inside a closed disclosure.
- *Judgement*: does each field earn its place now, or could it wait for the edit page?

**Sources:** Primer, Polaris, Carbon, PatternFly (docs sources on GitHub), GOV.UK, Atlassian and NN/g, each fetched and its quotes matched. Toggl, Clockify and Float help pages for the short create. Not found: any design system that says in so many words to put required sections before optional ones, or to create with the minimum and configure the rest later; Primer has no create pattern. Carbon expects complex forms where "the majority of the fields will tend to be optional" ([Carbon forms pattern](https://raw.githubusercontent.com/carbon-design-system/carbon-website/main/src/pages/patterns/forms-pattern/index.mdx)), against NN/g's "Limit the form to only 1 or 2 optional fields" ([NN/g web form design](https://www.nngroup.com/articles/web-form-design/)); how many optional fields a form may hold is left open.

## Which group a field belongs in

How fields are sorted into a form's sections, and where a field that depends on another sits. The order of the sections is [*Order of sections, optional groups and what a create form asks*](#order-of-sections-optional-groups-and-what-a-create-form-asks); a settings area's own sections are [settings: *Settings pages*](settings.md#settings-pages).

**Use when / don't use**
For any form or settings page of more than one section, when deciding which section a field goes in.

**How**
- [strong] **A section holds related fields, and is named for why they are together.** PatternFly: "title them based on the reason you grouped their inputs together" ([PatternFly forms](https://raw.githubusercontent.com/patternfly/patternfly-org/main/packages/documentation-site/patternfly-docs/content/components/form/forms.md)); Atlassian: use form sections "to group related fields into logical sections" ([Atlassian form](https://atlassian.design/components/form/usage)); Carbon: "Group related tasks under section titles to provide more context and make the interface easier to scan" ([Carbon forms pattern](https://raw.githubusercontent.com/carbon-design-system/carbon-website/main/src/pages/patterns/forms-pattern/index.mdx)); Windows: "Group similar or related settings under one section header" ([Windows app settings](https://learn.microsoft.com/en-us/windows/apps/design/app-settings/guidelines-for-app-settings)).
- [moderate] **Settings are grouped by the thing they change.** Apple's settings views, called panes, "each contain a group of related settings" ([Apple HIG settings](https://developer.apple.com/tutorials/data/design/human-interface-guidelines/settings.json)); Android, for a screen about one entity: "All settings on this screen must be related to this entity" ([Android settings guidelines](https://source.android.com/docs/core/settings/settings-guidelines)); PatternFly's field groups are themes such as "*Routing*, *Build configuration*, *Deployment*, or *Scaling*" (PatternFly forms).
- [weak] **What is used most comes first.** Android: "Place frequently used settings at the top of the screen" ([Android settings guidelines](https://source.android.com/docs/core/settings/settings-guidelines)).
- [weak] **A section stays short.** Windows: "Try to keep the total number of settings to a maximum of four or five" (Windows app settings).
- [strong] **A field that only matters when another is on sits with that field, nested under it.** Primer: "progressively disclosed form controls can be visually nested under a parent form control" ([Primer forms](https://raw.githubusercontent.com/primer/design/main/content/ui-patterns/forms/overview.mdx)); GOV.UK: "You can ask the user a related question when they select a particular checkbox, so they only see the question when it's relevant to them" ([GOV.UK checkboxes](https://raw.githubusercontent.com/alphagov/govuk-design-system/main/src/components/checkboxes/index.md)); Polaris's choice list children: "The content is only rendered when the choice is selected" ([Polaris choice list](https://raw.githubusercontent.com/Shopify/polaris/main/polaris.shopify.com/content/components/selection-and-input/choice-list.mdx)); Windows: "Use a SettingsExpander when a setting has sub-options" (Windows app settings); Android: "Using the main setting to disable the feature disables all other related settings" (Android settings guidelines). None places it with what it affects.
- [contested] **The dependent field hidden or disabled while its parent is off.** Hidden: GOV.UK, Primer and Polaris reveal it (above). Disabled: Windows, "If some settings aren't relevant in a certain context, disable the SettingsCard" (Windows app settings); Android's main switch disables the settings under it (above). The project decides; disabled or hidden as a state is [interaction: disabled, hidden or read-only](../design/interaction.md#disabled-hidden-or-read-only).
- [weak] **A dependent question with parts of its own moves to the next page.** GOV.UK: "If the related question is complicated or has more than one part, show it on the next page in the process instead" (GOV.UK checkboxes).
- [strong] **In time trackers, a project's colour sits with its name.** Clockify: "Name the project Select client … Choose a project color" ([Clockify creating projects](https://clockify.me/help/projects/creating-projects)); Float: "For each project, you can add a name and a color" ([Float add a project](https://support.float.com/en/articles/4806377-add-a-project)); Productive: "You can pick a color next to the project name" ([Productive create a project](https://help.productive.io/en/articles/2179613-how-to-create-a-new-project)).
- [contested] **A project's budget: with billing, or a section of its own.** With the billing type, rates and fees: Harvest, "Select a Project type … Set the project budget , billable rates , and/or project fees" ([Harvest create a project](https://support.getharvest.com/api/v2/help_center/en-us/articles/360048686831.json)); Toggl's Advanced Options, "Set project estimates , Add billable rates" ([Toggl creating projects](https://support.toggl.com/en-us/article/creating-projects-jrbd27/)). Apart: Clockify's "Project estimate section" ([Clockify project budget](https://clockify.me/help/projects/project-budget)); Float's "Budget" section ([Float add a project](https://support.float.com/en/articles/4806377-add-a-project)); Productive, where "A project can hold several budgets" (Productive create a project). None puts it with the name and client. The project decides.

**Cases**
- A section holds only a colour picker → it belongs with the name it marks, as the time trackers above place it; the KB gives no minimum section size (Sources).
- *Show in reports* only works when *Track tasks* is on → nest it under *Track tasks*, revealed or disabled while that is off; not in a Reports section of its own.
- Hours booked for a project → with the billing type, or in a Budget section beside it; not with the name and client (above).

**Accessibility**
- [required] 1.3.1 Info and Relationships: a nested field's dependence is in the markup, inside its parent's `fieldset` or tied to it, not only by indent.
- [required] 3.2.2 On Input: checking a parent may reveal its child in place; it does not move focus or change the page.

**Build**
- [required] A revealed child follows its parent in the DOM and is shown with `hidden` or `details`, never inserted elsewhere (code-standard rule 2; GOV.UK's conditional reveal, as linked above); a disabled child uses `disabled` on its own control or its `fieldset`, which also leaves it out of the submission ([HTML semantics: *Forms markup*](../../code/html-semantics.md#forms-markup)).

**Check**
- *Script* could: assert every field that changes state with another sits in the same `fieldset` and after it in the DOM.
- *Judgement*: can each section's heading say why its fields are together?

**Sources:** PatternFly, Carbon, Primer, Polaris, GOV.UK (docs sources on GitHub), Atlassian, Apple HIG, Android settings guidelines, Windows app settings, and the help pages of Harvest, Toggl, Clockify, Float and Productive, each fetched and its quotes matched. Polaris's FormLayout repeats Carbon's grouping sentence word for word, so it is not counted apart. Not found: any minimum size for a section, or a rule that a one-field section merges into a neighbour; Android ("If there are many settings in one category, they can be grouped together", [Android settings guidelines](https://source.android.com/docs/core/settings/settings-guidelines)) and NN/g's chunks of fields tie a group to several items without saying it. Baymard and Material 3 were not read.

## Labels

**What good looks like**
- [strong] Every field has a visible label, above the field, that stays while the person types.
- [weak] The label names the answer or asks the question, in sentence case, with no colon ([GOV.UK text input](https://design-system.service.gov.uk/components/text-input/)).
- [strong] A placeholder never stands in for a label.

**How**
- [strong] **Above the field**, left-aligned with it: "immediately above the field for mobile and shorter desktop forms" ([NN/g](https://www.nngroup.com/articles/web-form-design/)).
- [strong] **Persistent.** No placeholder as label: "it vanishes when the user starts typing" and "not all screen readers read it out" ([GOV.UK](https://design-system.service.gov.uk/components/text-input/)). Floating labels shrink the label into the field and are avoided for the same reasons ([Adam Silver](https://adamsilver.io/blog/form-design-from-zero-to-hero-all-in-one-blog-post/): "float labels suck too", commentary).
- [weak] **Checkboxes and radios** take the label to the right of the control (`selection.md`).
- [weak] **Wording** is [content: labels, hints and placeholder text in forms](../design/content.md#labels-hints-and-placeholder-text-in-forms).

**Cases**
- A sign-in form with "Email" and "Password" only as placeholders → visible labels above; once typed, nobody can tell which field is which.
- A search field in a bar with no visible label and a magnifier icon → the icon and an accessible name are enough there; a search box is the one field whose purpose is clear from its place (`search.md`).
- Labels on the left in a two-column grid on desktop → above; left labels break at small widths and lengthen the eye's path.

**Accessibility**
- [required] 3.3.2 Labels or Instructions (A), 1.3.1, 2.5.3 Label in Name and 2.4.6 apply to every field's label (the markup is under Build).
- [required] Implementation: code-standard rule 15 (a hint is a description, not part of the name). In Figma: figma-standard rule 26 (label text at least 12px), figma-standard rule 32 (label contrast).

**Build**
- [required] A visible `label` tied by `for` and `id`, or wrapping the control; it comes before a text field in the DOM and after a checkbox or radio (WCAG 1.3.1, 3.3.2).
- [required] The name comes from the `label`, never from `aria-label`, `title` or `placeholder` on a field that shows a label ([accessibility: accessible names and descriptions](../../code/accessibility.md#accessible-names-and-descriptions)).
- [weak] The search box exception: an `input type="search"` in a `search` element may take a visually hidden `label` or an `aria-label`, since its place says what it is.
- [required] An error message is a description too, never inside the label (beyond code-standard rule 15).
- [weak] Markup and its cases: [HTML semantics: *Forms markup*](../../code/html-semantics.md#forms-markup).

**Check**
- *Script:* could flag any input, select or textarea without an associated visible label, a `placeholder` on a field with no label, and a label ending in a colon. tools/ui-check/check.mjs reads a `select` without a visible label as a filter menu, so an unlabelled form select is also reported there under design-standard rule 12 if its first option is "All".
- *Judgement:* Would the label alone tell a stranger what to enter?

**Sources:** GOV.UK, NN/g and Silver agree.

## Required and optional fields

**What good looks like**
- [strong] Optional fields are few, and each is marked in words.
- [contested] The convention is decided once per form, from its layout, and held on every field.
- [required] A required or optional mark never relies on colour alone (WCAG 1.4.1), and a symbol is always explained (WCAG 3.3.2, technique H90).

**How**
1. **Remove optional fields first.** "Limit the form to only 1 or 2 optional fields, and clearly label them as optional" ([NN/g](https://www.nngroup.com/articles/web-form-design/)); "Better yet, avoid optional fields" ([Adam Silver](https://adamsilver.io/blog/form-design-from-zero-to-hero-all-in-one-blog-post/), commentary).
2. **Mark optional in words**, "(optional)" after the label, or after the legend for radios and checkboxes ([GOV.UK question pages](https://design-system.service.gov.uk/patterns/question-pages/)). Every source agrees on this half.
3. **Decide the required mark by layout** (this section owns the decision):
   - **One question per page:** mark optional only. The page asks one thing, so an unmarked field is plainly required. GOV.UK: "Never mark mandatory fields with asterisks."
   - **Several fields on one page:** mark both. [Baymard](https://baymard.com/blog/required-optional-form-fields) concludes "both required and optional fields should be explicitly marked"; only 14% of sites it benchmarked on desktop did so. An asterisk is enough for required "when optional fields are marked" in words (Baymard), and [NN/g, Budiu 2019](https://www.nngroup.com/articles/required-fields/) calls it familiar.
4. **An asterisk is explained** at the top of the form, before the first field ("Fields marked * are required"), and sits inside the label: "It is important that the asterisk meaning is defined at the start of the form" ([W3C technique H90](https://www.w3.org/WAI/WCAG22/Techniques/html/H90)).
5. **Never colour alone.** A red label or a red asterisk with no text fails for people who cannot see the colour (WCAG 1.4.1). If the asterisk is coloured, keep it at contrast ([NN/g](https://www.nngroup.com/articles/required-fields/): "avoid pale grays or low-contrast colors for the asterisk").
- [contested] **A red asterisk, or the label's colour.** Red in Atlassian (`color.text.danger`, [required-asterisk.tsx](https://bitbucket.org/atlassian/atlassian-frontend-mirror/src/master/design-system/form/src/required-asterisk.tsx)), Polaris (`color-text-critical`, [Label.module.css](https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/Label/Label.module.css)) and Fluent 2 ([Label styles](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-label/library/src/components/Label/useLabelStyles.styles.ts)); the label's colour in Primer ([InputLabel.module.css](https://github.com/primer/react/blob/main/packages/react/src/internal/components/InputLabel.module.css)), Spectrum 2 (`currentColor`, [Field.tsx](https://github.com/adobe/react-spectrum/blob/main/packages/@react-spectrum/s2/src/Field.tsx)) and Material 3, which appends it to the label text ([field.ts](https://github.com/material-components/material-web/blob/main/field/internal/field.ts)). A red asterisk reads as an error before anything is wrong; either way it is never the only cue (item 5).
6. **The markup agrees with the marks**: a required field carries `required` (or `aria-required="true"` on a custom control); an optional one does not.

**Cases**
- A multi-field contact form marks only optional fields → add asterisks to required ones with a line explaining them at the top; Baymard's testing found people did not infer that unmarked fields were required on a page of many fields.
- A one-question page "What is your email address? *" → remove the asterisk; on a page that asks one thing, the mark adds nothing (GOV.UK).
- Required fields shown by a red label and nothing else → add the asterisk or the word, and the legend; colour alone fails 1.4.1.
- A profile form where 9 of 10 fields are optional → first question why they are asked; if they stay, mark both as the layout rule says, so the one required field is unmistakable.
- An asterisk with no explanation anywhere on the page → add the legend at the start of the form; H90 requires the meaning to be defined.

**Accessibility**
- [required] 3.3.2 Labels or Instructions: required input is indicated (technique H90, in the label or legend). 1.4.1 Use of Color. 1.3.1: the required state is programmatic (`required`, or ARIA2's `aria-required`).
- [required] Implementation: code-standard rule 8 (the native control carries `required`). In Figma: figma-standard rule 32 (the asterisk and "(optional)" meet contrast).

**Build**
- [required] `required` on the native control; `aria-required="true"` only on a custom control such as a `role="combobox"` input (code-standard rule 8).
- [weak] The asterisk sits inside the `label` and is `aria-hidden="true"`, because `required` already announces it; "(optional)" is plain label text.
  ```html
  <label for="name">Full name <span aria-hidden="true">*</span></label>
  <input id="name" name="name" autocomplete="name" required>
  ```
- [required] The mark and the attribute are rendered from the same field definition in the model, so they cannot disagree (code-standard rule 29).
- [moderate] The line explaining the asterisk is a `p` before the first field, inside the `form`.
- [required] Style the mark from the markup (`label:has(+ :required)` or the field data), never a class beside it (code-standard rule 9).

**Check**
- *Script:* could check that every field marked with "*" carries `required` and the reverse, that a page using "*" explains it before the first field, that a page with one field uses no asterisk, and that every label ending "(optional)" is on a field without `required`.
- *Judgement:* Has every optional field earned its place?

**Sources:** GOV.UK and Silver mark optional only; Baymard and NN/g mark required, and Baymard both. The common advice to "mark whichever is the minority" is practitioner commentary that no tested source here supports. Deciding by layout applies each source where its evidence comes from: GOV.UK's one-question pages make optionality obvious from the page, and Baymard's evidence comes from pages of many fields.

## Help and hint text

**What good looks like**
- [strong] A hint answers the question people get stuck on: a format, an example, where to find the answer, or why it is asked.
- [moderate] It sits between the label and the field, and stays visible.
- [weak] Long explanations go in the page, before the question.

**How**
- [contested] **Where.** Under the label, above the field, as GOV.UK does; it is read before the person types and stays while they do. Primer places it after the control instead ([label: *Where the hint sits*](../components/label.md#overview)), hence *contested*. Never in a placeholder ([GOV.UK](https://design-system.service.gov.uk/components/text-input/): no placeholder "for hints or examples").
- [weak] **Length.** "Keep hint text to a single short sentence, without any full stops" ([GOV.UK](https://design-system.service.gov.uk/components/text-input/)). More than that is body text above the label ([GOV.UK question pages](https://design-system.service.gov.uk/patterns/question-pages/)).
- [moderate] **When.** Add a hint for a format ("For example, QQ 12 34 56 C"), a constraint ("Must be 12 characters or more"), or a reason ("We'll only use this to send your receipt") ([Silver](https://adamsilver.io/blog/form-design-from-zero-to-hero-all-in-one-blog-post/): explain "why you're asking"). Leave it out when the label is enough.
- [moderate] **Rules up front.** State every rule a value must meet before the person types, not first in an error ([NN/g](https://www.nngroup.com/articles/web-form-design/): "state the exact instructions").
- [weak] **Toggletips** (an "i" button) only for detail most people skip; never for the format, which everyone needs.

**Cases**
- A password field lists its rules only after a failed submit → put them in the hint, or as a live checklist (`../design/interaction.md`).
- A reference-number field with no clue where the number is → a hint naming the letter or screen it appears on.
- A paragraph of eligibility text in a hint → move it into the page above the question.

**Accessibility**
- [required] 3.3.2 Labels or Instructions applies. 1.3.1: the hint is associated with the field.
- [required] Implementation: code-standard rule 15 (`aria-describedby`, never inside the label). In Figma: figma-standard rules 26 and 32 for hint text size and contrast.

**Build**
- [required] The hint is an element with an `id` listed in the control's `aria-describedby`; never inside the `label`, a `title` or a `placeholder` (code-standard rule 15).
- [contested] In the DOM the hint follows the visual side: between the `label` and the control where it is drawn above, as GOV.UK draws it (*Where*, above), and listed first in `aria-describedby`, the error's `id` after it.
- [weak] On a group, `aria-describedby` goes on the `fieldset`.
- [weak] A toggletip is a `button` that shows its text on click, built as [accessibility: tooltips and toggletips](../../code/accessibility.md#tooltips-and-toggletips) says.
- [weak] The hint's markup sits with the rest in [HTML semantics: *Forms markup*](../../code/html-semantics.md#forms-markup); the message after it in [*Form errors and validation*](../../code/html-semantics.md#form-errors-and-validation).

**Check**
- *Script:* could check that every hint is referenced by its field's `aria-describedby`, and flag a hint over one sentence.
- *Judgement:* Does the hint answer the question people actually get stuck on here?

**Sources:** GOV.UK, NN/g and Silver agree.

## Field widths

**What good looks like**
- [strong] A field's width says how long the answer is: a postcode field is postcode-sized ([GOV.UK text input](https://design-system.service.gov.uk/components/text-input/)).
- [moderate] The whole expected answer is visible without scrolling inside the field.
- [moderate] Free-text fields fill the column; fixed-length answers do not.

**How**
- [strong] "Use fixed width inputs for content that has a specific, known length" ([GOV.UK](https://design-system.service.gov.uk/components/text-input/)); "Text fields should be about the same size as the expected input" ([NN/g](https://www.nngroup.com/articles/web-form-design/)).
- [required] Size a fixed field from the character count it holds, with a small margin, through a width token or a value derived from that count, never a number that fits today's example (code-standard rule 22, code-standard rule 57). GOV.UK's date input uses two-character fields for day and month and four for year.
- [weak] Free-text fields (name, address line, email) take the column's width, capped at a readable measure on wide screens.
- [contested] **The default width.** Most fill their container: GOV.UK ("By default, the width of text inputs is fluid and will fit the full width of the container", [text input](https://design-system.service.gov.uk/components/text-input/)), Carbon, Polaris, Cloudscape, Ant's Input, Atlassian and USWDS (capped at its `mobile-lg` size) ([Carbon text input](https://github.com/carbon-design-system/carbon/blob/main/packages/styles/scss/components/text-input/_text-input.scss), [Polaris TextField](https://raw.githubusercontent.com/Shopify/polaris/main/polaris-react/src/components/TextField/TextField.module.css), [Cloudscape input](https://github.com/cloudscape-design/components/blob/main/src/input/styles.scss), [USWDS forms](https://github.com/uswds/uswds/blob/develop/packages/uswds-core/src/styles/placeholders/_forms.scss)). Spectrum gives a fixed default (192px in React Spectrum, 240px in Spectrum CSS, "override per api", [textfield](https://github.com/adobe/spectrum-css/blob/main/components/textfield/index.css)); Primer and Fluent size the input to itself, with full width as an option (Primer `block`, [TextInputWrapper](https://github.com/primer/react/blob/main/packages/react/src/internal/components/TextInputWrapper.module.css)).
- [contested] **Presets in characters or in pixels.** Public-sector systems name presets by the characters they hold: GOV.UK `--width-2` … `--width-30` in em, "designed for specific character lengths" with "extra padding to fit icons that some browsers might insert" ([text input](https://design-system.service.gov.uk/components/text-input/), [input mixin](https://github.com/alphagov/govuk-frontend/blob/main/packages/govuk-frontend/src/govuk/components/input/_mixin.scss)), NHS.UK the same counts in ex ([input](https://github.com/nhsuk/nhsuk-frontend/blob/main/packages/nhsuk-frontend/src/nhsuk/components/input/_index.scss)), USWDS `2xs` … `2xl` at 5 to 50ex ([input-widths.scss](https://github.com/uswds/uswds/blob/develop/packages/uswds-core/src/styles/tokens/units/input-widths.scss)). Product systems step in pixels: Atlassian `xsmall` 80, `small` 160, `medium` 240, `large` 320, `xlarge` 480 ([text-field.js](https://unpkg.com/@atlaskit/textfield@11.0.0/dist/es2019/text-field.js)); Spectrum `field-width-small` … `3xl` 144, 192, 240, 288, 352, 416 on desktop, larger on mobile ([Spectrum tokens](https://unpkg.com/@adobe/spectrum-tokens@15.9.1/dist/json/variables.json)).
- [strong] **A preset is a maximum over the full default,** so the field still shrinks with a narrow column: GOV.UK's and USWDS's width classes and Atlassian's `width` all set `max-width` (sources above).
- [moderate] **A number field is narrow.** Ant 90px ([input-number token](https://github.com/ant-design/ant-design/blob/master/components/input-number/style/token.ts)), Spectrum 104 to 168px by size ([Spectrum tokens](https://unpkg.com/@adobe/spectrum-tokens@15.9.1/dist/json/variables.json)). A select's and a combobox's minimum width is [select](../components/select.md#select-dropdown).
- [required] On a small screen a fixed field never exceeds the column; it shrinks to fit (WCAG 1.4.10).

**Cases**
- Every field is full-width, including a 4-digit year → size the year for four characters; uniform widths "for aesthetic purposes" hide the expected length ([Silver](https://adamsilver.io/blog/form-design-from-zero-to-hero-all-in-one-blog-post/)).
- A full name cut off in a narrow field → widen to the column; NN/g calls it "extremely error prone when users can't see their full entry".
- A phone field sized for a local number used internationally → size for the longest format the product accepts.

**Accessibility**
- [required] 1.4.10 Reflow: no field forces horizontal scrolling at 320 CSS pixels. 1.4.4 Resize Text: widths follow the text size, so a field sized in rem or characters still holds its answer at 200%.
- [required] Implementation: code-standard rule 54 (lengths in rem), code-standard rule 57 (derived, not fitted).

**Build**
- [required] A fixed width is a variant attribute on the field's wrapper, named for the count it holds (`chars="4"`), never `width` or `size`, which the platform already uses (code-standard rule 10).
- [moderate] It maps to a maximum in characters plus the field's own padding, and the field still shrinks with the column, so it never overflows at 320px:
  ```css
  ds-text-input[chars="4"] input { max-inline-size: calc(4ch + 2 * var(--field-padding-inline)); }
  ds-text-input input { inline-size: 100%; }
  ```
- [required] Lengths in `ch`, `em` or `rem` follow the text size at 200% (code-standard rule 54); the count comes from the answer's real length, never from today's example (code-standard rule 57).
- [weak] Logical properties (`inline-size`, not `width`) so the field holds in right-to-left ([i18n: logical properties and mirroring](../../code/i18n.md#logical-properties-and-mirroring)); zoom and reflow in [responsive: zoom and reflow](../../code/responsive.md#zoom-and-reflow).

**Check**
- *Script:* could compare a fixed field's width with its `maxlength` or `pattern` length, and check that no field overflows the viewport at 320px.
- *Judgement:* Does each width match the answer it expects?

**Sources:** GOV.UK, NN/g and Silver agree. Defaults and presets from each system's source, read 2026-11-24; how width tokens are named is [tokens: width tokens](../../code/tokens.md#width-tokens).

## Input types and autocomplete attributes

**What good looks like**
- [moderate] Each field brings up the right keyboard and lets the browser fill what it knows.
- [moderate] No field type makes entry harder than a plain text field would.

**How**
- [strong] **Types.** `type="email"`, `"tel"`, `"url"`, `"search"` and `"password"` where they fit; each changes the on-screen keyboard.
- [weak] **Numbers.** For a whole number, a text input with `inputmode="numeric"`; for decimals, `inputmode="decimal"`. "Do not use `<input type="number">` unless your user research shows that there's a need for it", because of the risk of accidentally incrementing ([GOV.UK](https://design-system.service.gov.uk/components/text-input/)). Card numbers, account numbers and codes are text: they are identifiers, not quantities.
- [required] **Autocomplete.** Every field about the person carries its `autocomplete` token: `name`, `given-name`, `email`, `tel`, `street-address`, `postal-code`, `bday-day` and the rest ([GOV.UK](https://design-system.service.gov.uk/components/text-input/): "to help users complete forms more quickly"). A new password takes `new-password`; a sign-in one `current-password` (WCAG 1.3.5).
- [weak] **Spellcheck off** for references, codes and email addresses ([GOV.UK](https://design-system.service.gov.uk/components/text-input/)).
- [weak] **Forgiving formats.** Accept spaces, dashes and mixed case in references, postcodes and phone numbers, and normalise them on the server.

**Cases**
- A postcode field with `type="number"` → text with `autocomplete="postal-code"`; postcodes contain letters and spaces.
- A quantity field with spinner arrows changes when the person scrolls the page → text with `inputmode="numeric"`, per GOV.UK.
- A checkout's name and address fields have no `autocomplete` → add the tokens; WCAG 1.3.5 requires them for fields about the user.
- A sort code rejects "12-34-56" → accept it and strip the dashes.

**Accessibility**
- [required] 1.3.5 Identify Input Purpose (AA, [W3C Understanding](https://www.w3.org/WAI/WCAG22/Understanding/identify-input-purpose.html)): in HTML the `autocomplete` attribute meets it; fields not about the user need no token. 3.3.8 Accessible Authentication: password fields allow paste and password managers (`../design/accessibility.md` *Accessible authentication*).
- [required] Implementation: code-standard rule 8 (the native input carries type, `inputmode` and `autocomplete`).

**Build**
- [required] `type`, `inputmode`, `autocomplete` and `spellcheck` on the native `input` (code-standard rule 8):
  ```html
  <input id="postcode" name="postcode" autocomplete="postal-code" spellcheck="false">
  <input id="qty" name="qty" inputmode="numeric">
  <input id="email" name="email" type="email" autocomplete="email" spellcheck="false">
  ```
- [weak] No `type="number"` for identifiers or quantities without research; no `pattern` stricter than what the server accepts after normalising spaces and dashes.
- [required] Never cancel `paste`, and sign-in fields keep `current-password` or `one-time-code`, so password managers work (WCAG 3.3.8).
- [weak] Tokens, types and the paste rule in detail: [HTML semantics: *Forms markup*](../../code/html-semantics.md#forms-markup).

**Check**
- *Script:* could flag `type="number"`, a field whose label names personal data (name, email, phone, address, postcode, birth) with no `autocomplete`, a password field that blocks paste, and spellcheck left on for code-like fields.
- *Judgement:* Is any value here a quantity, or is it an identifier written in digits?

**Sources:** GOV.UK and W3C as linked.

## Validation timing

**What good looks like**
- [weak] No error appears while a field is first being typed.
- [weak] One timing per form, decided from its audience and length.
- [weak] An error clears the moment the value is fixed.

**How:** the timing is [interaction: validation timing](../design/interaction.md#error-prevention-and-validation-timing) (on leaving a changed field by default, submit-only acceptable for short forms). This file adds the form-level decisions:
- [moderate] **Always validate on the server**, whatever the client does ([GOV.UK validation](https://design-system.service.gov.uk/patterns/validation/): "You'll always need to carry out server side validation").
- [moderate] **Never disable the submit button** until the form is valid (*Submit buttons*).
- [weak] **Prevent first.** The right type, a hint, forgiving formats and a sensible control cut errors before any message (`selection.md`).

**Cases**
- A long public form validated on blur turns errors up as people tab past → keep on blur only for changed fields, as the timing section says, and back it with the error summary on submit.
- Client-side checks only, and a crafted request saves an empty name → add the server check; the client is a convenience.

**Accessibility**
- [required] 3.3.1 Error Identification and 3.3.3 Error Suggestion (*Error messages and the error summary*). 3.3.4 Error Prevention (Legal, Financial, Data) for consequential submissions (see *Check answers*).
- [required] Implementation: code-standard rule 15 (a message is described-by its field), code-standard rule 20 (server validation is the no-script path).

**Build**
- [required] The constraints are in the markup (`required`, `type`, `pattern`, `min`, `max`) and the server checks them again; that is the no-script path (code-standard rule 20).
- [weak] The script adds `novalidate` and its own messages ([javascript: the platform before a library](../../code/javascript.md#the-platform-before-a-library)).
- [required] *On leaving a changed field* is the `change` event, which fires on commit only when the value changed; `blur` fires on tabbing past, `input` on every key. Once a field is in error, re-check it on `input` so the error clears as soon as it is fixed ([HTML, common input element events](https://html.spec.whatwg.org/multipage/input.html#common-input-element-events)).
- [required] Style the client's error from `:user-invalid`, which waits for interaction, never `:invalid`, which matches on load ([HTML semantics: *Form errors and validation*](../../code/html-semantics.md#form-errors-and-validation)).
- [required] The submit button is never `disabled` as a validity signal (code-standard rule 9).

**Check**
- *Script:* the checks in `../design/interaction.md`; also flag a submit button that is `disabled` on load.
- *Judgement:* Does the chosen timing fit this form's audience and length?

**Sources:** GOV.UK as linked; the timing disagreement is settled in [interaction](../design/interaction.md#error-prevention-and-validation-timing).

## Error messages and the error summary

**What good looks like**
- [moderate] On a failed submit, a summary at the top lists every error, each linking to its field, and focus moves to it. This section owns the error summary; other pages link here.
- [moderate] Each field in error carries its own message, worded the same as in the summary.
- [weak] The page title starts "Error:".

**How**
- [weak] **Summary** at the top of `main`, below a Back link or breadcrumbs and above the `h1`, headed "There is a problem" ([GOV.UK error summary](https://design-system.service.gov.uk/components/error-summary/)).
- [weak] **Focus moves to the summary** on load, so a screen reader reads it and a keyboard user starts there ([GOV.UK validation](https://design-system.service.gov.uk/patterns/validation/)).
- [weak] **Links.** Each error links to its field: the first part of a date in error, the first radio or checkbox in a group ([GOV.UK](https://design-system.service.gov.uk/components/error-summary/)). Order them as the fields appear.
- [weak] **Title.** Add "Error: " to the start of the page `title` ([GOV.UK](https://design-system.service.gov.uk/components/error-summary/)).
- [moderate] **Field message** after the label and hint, above the field, in text, with a visually hidden "Error:" before it ([GOV.UK error message](https://design-system.service.gov.uk/components/error-message/)). The field takes an error style beyond colour (a thicker border, the message itself).
- [contested] **Above or below: systems differ.** GOV.UK puts the message above the field, under its label and hint (its [Form Builder](https://govuk-form-builder.netlify.com/introduction/error-handling/): "immediately above the offending field"); Material's first spec puts it below, in place of the helper text until fixed ([Material errors, 2014](https://m1.material.io/patterns/errors.html)); the CMS design system allows either, by theme ([CMS error validation](https://design.cms.gov/patterns/Forms/error-validation/)). What holds across them: next to its field, never only at the top or bottom of the form, and tied to it by `aria-describedby`. Pick one place for a product and keep it on every field; a tool's dense panel, where a field's label sits beside it, reads better with the message right below the field (the contract editor's choice).
- [moderate] **The error icon goes in the message, in the field, or nowhere.** Before the message, in its colour: Primer (12px, [InputValidation.tsx](https://github.com/primer/react/blob/main/packages/react/src/internal/components/InputValidation.tsx)), Atlassian ([message.tsx](https://bitbucket.org/atlassian/atlassian-frontend-mirror/src/master/design-system/form/src/message.tsx)), Polaris ([InlineError.tsx](https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/InlineError/InlineError.tsx)), Fluent 2 ([useField.tsx](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-field/library/src/components/Field/useField.tsx)). Inside the field at its end, the message plain text: Carbon ([text input styles](https://github.com/carbon-design-system/carbon/blob/main/packages/styles/scss/components/text-input/_text-input.scss)), Spectrum 2 ([TextField.tsx](https://github.com/adobe/react-spectrum/blob/main/packages/@react-spectrum/s2/src/TextField.tsx)), Material 3 (a trailing error icon token). None: GOV.UK, whose message is bold behind a visually hidden "Error:" ([error message template](https://github.com/alphagov/govuk-frontend/blob/main/packages/govuk-frontend/src/govuk/components/error-message/template.njk)).
- [strong] **The message takes the danger text colour; the field's border turns too.** All eight: Carbon `$text-error`, Primer `fgColor-danger`, Atlassian `color.text.danger`, Polaris `color-text-critical`, Material 3 `error`, Spectrum 2 `negative`, Fluent 2 `colorPaletteRedForeground1`, GOV.UK's error colour (sources as above and [Carbon form](https://github.com/carbon-design-system/carbon/blob/main/packages/styles/scss/components/form/_form.scss)). Each also turns the field's border to the error colour; on focus Carbon and Fluent drop it for the focus ring, Primer adds a danger outline, Spectrum 2 darkens it, and GOV.UK returns to the normal border while a thick error bar marks the whole group ([GOV.UK form group](https://github.com/alphagov/govuk-frontend/blob/main/packages/govuk-frontend/src/govuk/objects/_form-group.mixin.scss)). Polaris also tints the fill ([TextField.module.css](https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/TextField/TextField.module.css)).
- [contested] **The error beside the helper text, or in its place; the same weight, or heavier.** Below the field with the helper kept: Primer ([FormControl.tsx](https://github.com/primer/react/blob/main/packages/react/src/FormControl/FormControl.tsx)), Polaris, Fluent 2. In its place: Carbon hides `helperText` while `invalid` ([TextInput.tsx](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/TextInput/TextInput.tsx)), Spectrum 2 shows the description only when valid. The helper's style in Carbon, Atlassian, Fluent 2, Spectrum 2 and Polaris; heavier in Primer (semibold) and GOV.UK (bold). Sizes are in [visual: helper and error text](../design/visual.md).
- [moderate] **Wording** says what happened and how to fix it ("Enter your name"); the guidance is [content: error messages](../design/content.md#error-messages).
- [weak] **Same words** in the summary and beside the field ([GOV.UK](https://design-system.service.gov.uk/components/error-summary/)).
- [weak] **Inline-only forms** (validation on leaving a field, no submit yet) show the field message without a summary; the summary belongs to the submit.

**Cases**
- A submit fails and only red borders appear → add a message to each field and a summary at the top with links; a border alone fails 3.3.1 and 1.4.1.
- The summary appears but focus stays on the button at the bottom → move focus to the summary; otherwise a screen-reader user hears nothing and a keyboard user scrolls to find it.
- "This field is required" on every empty field → "Enter your email address", "Select your country"; an instruction says how to fix it ([GOV.UK](https://design-system.service.gov.uk/components/error-message/)).
- A date with only the year wrong → one message, "Date of birth must include a year", and only the year field marked ([GOV.UK date input](https://design-system.service.gov.uk/components/date-input/)).
- A single-page app re-renders the form after a failed submit and the title never changes → set the "Error:" prefix on the document title as well; it is what a screen reader announces first.

**Accessibility**
- [required] 3.3.1 Error Identification (A), 3.3.3 Error Suggestion (AA) and 1.4.1 apply to every error. 2.4.2 Page Titled: the title says there is an error. 2.4.3 Focus Order: focus lands on the summary, and each link moves focus to its field.
- [required] Implementation: code-standard rule 15 (the message is described-by the field), code-standard rule 14 (a scripted re-render keeps or sets focus deliberately), code-standard rule 17 (a hidden summary stays hidden). In Figma: the field's error variant draws differently from rest (figma-standard rule 31) and its message meets contrast (figma-standard rule 32).

**Build**
- [weak] The summary: a headed `div` with `tabindex="-1"` at the top of `main`, a list of links to each control's `id`, focused on load or after a scripted submit; the `title` gains "Error: ".
  ```html
  <div tabindex="-1" data-error-summary><h2>There is a problem</h2>
    <ul><li><a href="#dob-day">Date of birth must include a day</a></li></ul></div>
  ```
- [required] Each field message has an `id` in the control's `aria-describedby` after the hint, starts with a visually hidden "Error:", and the control takes `aria-invalid="true"` (code-standard rule 15).
- [weak] Messages are descriptions, not live regions; the summary's focus is what announces them.
- [required] An empty summary is `hidden` and stays hidden (code-standard rule 17); a scripted re-render sets focus deliberately (code-standard rule 14).
- [weak] Markup, styling and cases: [HTML semantics: *Form errors and validation*](../../code/html-semantics.md#form-errors-and-validation).

**Check**
- *Script:* could submit an empty form and assert the summary exists, is headed, receives focus, and links to each field in error; that the title starts "Error:"; that each field message matches its summary entry and is referenced by `aria-describedby`; and flag the banned words of [content: error messages](../design/content.md#error-messages).
- *Judgement:* Does each message name the actual cause and the fix?

**Sources:** GOV.UK as linked; [Silver](https://adamsilver.io/blog/form-design-from-zero-to-hero-all-in-one-blog-post/) also puts errors above the input.

## Keeping input

**What good looks like**
- [moderate] Nothing the person typed is lost: not on an error, not on Back, not on a timeout warning.
- [moderate] Both passing and failing answers come back as entered.

**How**
- [moderate] On a failed submit, redisplay "the form fields as the user filled them in" ([GOV.UK validation](https://design-system.service.gov.uk/patterns/validation/)); "Do not clear any form fields when showing the Error message component. Keep both passing and failing answers" ([GOV.UK error message](https://design-system.service.gov.uk/components/error-message/)).
- [weak] Passwords are the exception the platform makes: a password may be cleared, and the message says so.
- [weak] On a multi-page form, answers are saved as the person goes, so Back and Continue never lose them ([GOV.UK form structure](https://www.gov.uk/service-manual/design/form-structure): one thing per page lets you "save a user's answers automatically as they go").
- [weak] A page that would lose unsaved changes on leaving warns first (`../design/interaction.md` *Saving*).

**Cases**
- A card error clears the whole checkout form → keep every field, card number included; WCAG's own 3.3.7 example says submitted card details are "not cleared from the form".
- Back from page 3 shows page 2 empty → restore its answers from what was saved.
- A session expires and the form reloads empty → warn before expiry with a way to extend (`../design/accessibility.md` *Time limits*), and keep the answers.

**Accessibility**
- [required] 3.3.7 Redundant Entry (A, [W3C Understanding](https://www.w3.org/WAI/WCAG22/Understanding/redundant-entry.html)); 2.2.1 Timing Adjustable for session timeouts.
- [required] Implementation: code-standard rule 14 (a scripted swap keeps values and focus), code-standard rule 20 (the server re-renders the form with its values).

**Build**
- [required] The server re-renders every field from the submitted data: `value`, `checked` and `selected` set, passwords excepted (code-standard rule 20).
- [required] A scripted submit updates the form in place rather than replacing it, and restores focus when it must re-render ([javascript: re-rendering without losing focus or scroll](../../code/javascript.md#re-rendering-without-losing-focus-or-scroll), code-standard rule 14).
- [weak] Each page of a multi-page form posts and saves; Back is a link to the previous page, which renders the saved answers, not `history.back()`.
- [moderate] An unsaved-changes warning adds a `beforeunload` listener only while the form is dirty and removes it after saving; the handler calls `preventDefault()`, and the browser shows its own generic message ([MDN `beforeunload`](https://developer.mozilla.org/en-US/docs/Web/API/Window/beforeunload_event)).

**Check**
- *Script:* could fill every field, submit with one error, and assert every other value comes back unchanged; and go Back a page and assert its values are restored.
- *Judgement:* Is there any path where typed work is lost?

**Sources:** GOV.UK and W3C agree.

## Submit buttons

**What good looks like**
- [strong] One primary button per form, labelled with what happens.
- [moderate] Always enabled; a second click while sending does nothing.
- [weak] Aligned with the form's left edge, under the last field.

**How**
- [moderate] **One primary.** "Avoid using multiple default buttons on a single page" ([GOV.UK button](https://design-system.service.gov.uk/components/button/)). Secondary actions (Save as draft, Cancel) take the secondary style, or a link.
- [moderate] **Label with the outcome**, a verb in sentence case: "Send application", "Save changes", "Pay £40". On a question page, "Continue", not "Next" ([GOV.UK question pages](https://design-system.service.gov.uk/patterns/question-pages/)). The final submit names what is sent ([GOV.UK check answers](https://design-system.service.gov.uk/patterns/check-answers/): "Send your claim form", "Accept and send"). Wording guidance is `../design/content.md` *Button and link labels*.
- [moderate] **Never disabled** as a validation signal ([GOV.UK button](https://design-system.service.gov.uk/components/button/): disabled buttons "have poor contrast and can confuse some users"; [Silver](https://adamsilver.io/blog/form-design-from-zero-to-hero-all-in-one-blog-post/)).
- [weak] **Double submit.** Ignore a second click while the request runs, and show that it is sending if it takes longer than a moment ([GOV.UK button](https://design-system.service.gov.uk/components/button/)).
- [weak] **Placement.** "Align the primary action button to the left edge of your form" ([GOV.UK](https://design-system.service.gov.uk/components/button/)), in the flow after the last field.
- [weak] **Destructive submits** (delete, cancel a subscription) take the danger style (red: GOV.UK calls it its warning button, [actions: destructive actions](actions.md#destructive-actions)) and a confirmation only when the action cannot be undone (`../design/interaction.md` *Undo or confirmation*).

**Cases**
- A form ends with "Submit" and "Reset" side by side in the same style → "Send message" as primary, no reset; reset loses everything for no gain ([NN/g](https://www.nngroup.com/articles/web-form-design/)).
- A modal form has "OK" and "Cancel" → "Save changes" and "Cancel"; "OK" does not say what happens.
- The Pay button is double-clicked and charges twice → ignore the second click and show progress; this is GOV.UK's prevent-double-click case.
- A settings page has three primary "Save" buttons, one per section → one Save for the form, or split it into separate forms each with its own; three primaries tell the person nothing about which saves what.

**Accessibility**
- [required] 2.4.6 and 2.5.3: the button's visible text is its name. 3.3.4 Error Prevention for a legal or financial submit (see *Check answers*). 2.5.8: target size.
- [required] Implementation: code-standard rule 8 (a native `button type="submit"`), code-standard rule 9 and code-standard rule 62 (disabled, where truly needed, is the control's own). In Figma: figma-standard rules 26, 31, 32 and 39.

**Build**
- [required] A native `<button type="submit">` whose text is the outcome (code-standard rule 8); a secondary submit is another button with `name="action" value="draft"`, and Cancel is a link.
- [required] Enter in a field presses the form's first submit button in tree order, so the primary comes first in the DOM ([HTML implicit submission](https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#implicit-submission)).
- [required] Never `disabled` on load; disabled, where truly needed, is the control's own (code-standard rule 9, code-standard rule 62).
- [weak] A second click while the request runs is ignored by a flag on the form, and the button shows progress ([loading buttons](../components/button.md#loading-buttons); [HTML semantics: *Form errors and validation*](../../code/html-semantics.md#form-errors-and-validation)).
- [required] The warning style is an appearance attribute on the wrapper (`appearance="danger"`), never a class (code-standard rule 9).

**Check**
- *Script:* could check that each form has exactly one primary submit, that no submit is `disabled` on load, that its text is not "Submit", "OK" or "Next" on a question page, and that a second click within the request sends one request.
- *Judgement:* Does the label say what will happen?

**Sources:** GOV.UK, NN/g and Silver agree.

## Check answers before submitting

**Use when / don't use**
- [moderate] Use before the final submit of any form of more than a few questions; where the submission is legal, financial or changes the person's data, a review step is one way to meet WCAG 3.3.4.
- [weak] Use for small and medium transactions: "Show a single check answers page immediately before the confirmation screen" ([GOV.UK check answers](https://design-system.service.gov.uk/patterns/check-answers/)).
- [weak] Don't use for a one-page form whose fields are all in view, or for a reversible setting.

**How**
- [moderate] A summary of every answer, grouped as the form was, each row with a "Change" link carrying hidden text that says what it changes ("Change date of birth") ([GOV.UK](https://design-system.service.gov.uk/patterns/check-answers/)).
- [weak] A skipped optional answer shows as "Not provided".
- [weak] After a change, Continue returns to the check answers page, asking any new questions the change raised first.
- [weak] The submit button names the outcome, and any declaration sits above it.

**Cases**
- A ten-page application goes straight from the last question to "Application sent" → add a check answers page; a mistake on page 2 is otherwise found only after sending.
- "Change" links all read "Change" to a screen reader → add the hidden text naming each answer.
- Changing the country on check answers requires a new region question → ask it, then return to check answers.

**Accessibility**
- [required] 3.3.4 Error Prevention (Legal, Financial, Data) (AA): a review step is one of its three ways to comply. 2.4.4 Link Purpose: each Change link's purpose is clear from its text.
- [required] Implementation: the hidden text is part of each link's name, in a `visually-hidden` span (one of the two classes code-standard rule 6 keeps).

**Build**
- [moderate] A description list: `dt` the question, `dd` the answer, a second `dd` the Change link, each row grouped in a `div` ([HTML semantics: *Lists, description lists and figures*](../../code/html-semantics.md#lists-description-lists-and-figures)):
  ```html
  <div><dt>Date of birth</dt><dd>5 January 1990</dd>
    <dd><a href="/date-of-birth?return=check">Change<span class="visually-hidden"> date of birth</span></a></dd></div>
  ```
- [weak] The Change link carries the return in its address, so the question page's Continue comes back here.
- [weak] A skipped answer renders "Not provided", never an empty `dd`.
- [required] The final submit is a POST form with its token; the hidden text is the `visually-hidden` utility (code-standard rule 6), and names follow [accessibility: accessible names and descriptions](../../code/accessibility.md#accessible-names-and-descriptions).

**Check**
- *Script:* could check that every Change link's accessible name is unique and names its answer, and that a form posting payment or personal data has a review page before it.
- *Judgement:* Is this submission consequential enough to need a review?

**Sources:** GOV.UK and W3C as linked; Silver agrees ("Let users check their answers").

## Long forms: saving and resuming

**Use when / don't use**
- [weak] Use a **task list** when a service is long and people need more than one sitting, or choose their own order ([GOV.UK task list](https://design-system.service.gov.uk/components/task-list/)).
- [weak] Use **save and resume** for any form that takes longer than one sitting: "consider allowing users to save their progress, and then to continue where they left off" ([GOV.UK task list](https://design-system.service.gov.uk/components/task-list/)).
- [weak] Don't use a task list for a fixed-order service, or before trying to shorten the service: "Try to simplify the service before you use a task list" ([GOV.UK](https://design-system.service.gov.uk/components/task-list/)).
- [weak] Don't use a task list to show answers; that is check answers.

**How**
- [weak] **Task list.** Each task with a status; people move on only when every task reads "Completed" ([GOV.UK](https://design-system.service.gov.uk/components/task-list/)). Statuses carry text, not colour alone.
- [required] **Saving.** Save each page's answers on Continue; offer a "Save and come back later" link on every page of a long form, and say how to return (a sign-in, or a link sent by email) (design-standard rule 18: a long form keeps its progress).
- [weak] **Progress.** On a fixed-order form, a step count ("Question 3 of 8") only when the count is stable; branching makes a count lie.
- [required] **Timeouts.** Warn before a session ends and let the person extend it; never discard saved answers on expiry (WCAG 2.2.1).

**Cases**
- A 40-question grant application with no way to stop → a task list by section, answers saved on each Continue, a "Save and come back later" link.
- A five-page fixed-order form considering a task list → no; it has an order, so keep it linear with Back links.
- A progress bar reads "Step 4 of 6" and then becomes "Step 4 of 9" after a branch → drop the count, or count sections, which do not change.

**Accessibility**
- [required] 2.2.1 Timing Adjustable (A) applies to the session timeout. 1.4.1: task status not by colour alone. 3.3.7: resumed forms show what was entered.
- [required] Implementation: code-standard rule 20 (saving works as a form post). In Figma: status tags meet figma-standard rule 32.

**Build**
- [required] A task list is a `ul` of links, one per task; each task's status is text in an element the link's `aria-describedby` names, so the name stays the task (code-standard rule 15).
- [required] "Save and come back later" is a submit button on the same form (`name="action" value="save"`), so saving is a form post (code-standard rule 20).
- [weak] A step count is plain text above the `h1`, rendered only where the form's order is fixed.
- [weak] A timeout warning is a modal `dialog` opened with `showModal()`, with an Extend button that posts ([dialogs: choosing the surface](dialogs.md#choosing-the-surface); [accessibility: focus management](../../code/accessibility.md#focus-management)).

**Check**
- *Script:* could check that task statuses carry text, and that answers persist across a reload mid-form.
- *Judgement:* Does this form need more than one sitting, and is its order fixed?

**Sources:** GOV.UK as linked. GOV.UK has no published save-and-return pattern; the advice above is its task-list guidance plus design-standard rule 18.

## Autofill and redundant entry

**What good looks like**

WCAG 3.3.7 Redundant Entry and 1.3.5 Identify Input Purpose; the How items apply them, and 3.3.7's exceptions are in [W3C Understanding 3.3.7](https://www.w3.org/WAI/WCAG22/Understanding/redundant-entry.html).

**How**
- [required] **Offer, don't re-ask.** Where a later step needs an earlier answer (billing address after delivery address), offer "Same as delivery address" or prefill it, editable ([W3C 3.3.7 Understanding](https://www.w3.org/WAI/WCAG22/Understanding/redundant-entry.html)).
- [moderate] **Carry answers forward.** A search term shows in the search box on the results page; an ID entered on step one appears prefilled on step three.
- [required] **Autocomplete tokens** on every personal field (*Input types and autocomplete attributes*) so the browser fills across forms (WCAG 1.3.5).
- [weak] **Ask once across the journey**: [ux: recognition over recall, and asking once](../design/ux.md#recognition-over-recall-and-asking-once).

**Cases**
- Checkout asks for the billing address with no shortcut after the delivery address → add a "Billing address is the same" checkbox; this is W3C's own example.
- A results page clears the search term → keep it in the box, prefilled.
- A sign-up asks for the email twice "to confirm" → ask once; a mistyped email is better caught by showing it on check answers. Confirming a new password is the exception W3C allows.

**Accessibility**
- [required] 3.3.7 Redundant Entry (A); 1.3.5 Identify Input Purpose (AA); 3.3.8 Accessible Authentication (AA) for sign-in fields that must accept autofill and paste.
- [required] Implementation: code-standard rule 8 (native fields carry the tokens).

**Build**
- [moderate] Address groups take the `shipping` and `billing` section tokens, so the browser fills each set: `autocomplete="shipping street-address"`, `autocomplete="billing street-address"` ([MDN `autocomplete`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/autocomplete)).
- [required] "Same as delivery address" is a checkbox; the script sets `hidden` and `disabled` on the billing `fieldset` while it is checked, so the hidden fields neither show nor submit, and without script the server copies the address (code-standard rule 17, code-standard rule 20).
- [weak] Carried answers are the server rendering `value` from what was saved: the results page's search box from `q`, a later step's ID from step one.
- [moderate] A new-password confirmation takes `new-password` on both fields; nothing else is asked twice.
- [weak] Token list and markup: [HTML semantics: *Forms markup*](../../code/html-semantics.md#forms-markup).

**Check**
- *Script:* could flag two fields in one process with the same `autocomplete` token and no prefill or "same as" control, and a "confirm email" field.
- *Judgement:* What does this process ask for twice, and is either time essential?

**Sources:** W3C as linked.

## Start pages

The page a transaction starts from: what the service does, what the person needs, and the one action into it. What a product shows on its first run is [ux: *Onboarding and first run*](../design/ux.md#onboarding-and-first-run); a journey's steps once started are [ux: *Journeys and multi-step flows*](../design/ux.md#journeys-and-multi-step-flows) and [steppers: *Task lists*](steppers.md#task-lists). NHS follows GOV.UK's pattern ([NHS start page](https://service-manual.nhs.uk/design-system/patterns/start-page): "We follow the GOV.UK start page pattern"), so the two count once below.

**Use when / don't use**
- [moderate] Use one at the start of a transaction in which the person enters information to get something: GOV.UK ([GOV.UK start using a service](https://design-system.service.gov.uk/patterns/start-using-a-service/)) and NHS ("At the start of a service which involves the user inputting information in order to get something", [NHS start page](https://service-manual.nhs.uk/design-system/patterns/start-page)); VA's form template opens on an introduction page ([VA form introduction](https://design.va.gov/templates/forms/introduction)).
- [weak] Canada.ca's own service initiation template, the same idea, is being withdrawn: "We're decommissioning this pattern and don't recommend using it on your pages" ([Canada.ca service initiation pages](https://design.canada.ca/recommended-templates/service-initiation-pages.html)).
- [moderate] Don't use the start page to sort out who is eligible: GOV.UK asks to avoid complex eligibility on it and check suitability inside the service ([GOV.UK check a service is suitable](https://design-system.service.gov.uk/patterns/check-a-service-is-suitable/)); VA lists eligibility as the first of its steps and links out for the detail.

**How**
- [moderate] The heading names the task: GOV.UK names the service after the problem it solves; VA's `h1` is a plain-language call to action beginning with a verb, 52 characters at most; Canada.ca's template used the task name.
- [moderate] Say only what the person needs before starting: what the service does, what they will need, how long it takes, and other ways to do it: GOV.UK, "just enough information to help them understand what the service does" (GOV.UK start using a service), with cost, time, documents, and phone and paper routes; VA, a process list, "Follow these steps to get started" (VA form introduction), with up to about five items to gather and how many minutes it takes; and Canada.ca's template, now decommissioned (how long, other ways to access).
- [weak] Put what everyone needs above the start action: NHS, "Many users do not look at information below the start button" (NHS start page); GOV.UK, its origin, says nothing on it.
- [moderate] One start action on the page: GOV.UK uses its start button for "the main call to action on your service's Start page" ([GOV.UK button](https://design-system.service.gov.uk/components/button/)); the GC Design System's start button is "Only use once on a page" and never beside a primary button ([GC Design System button](https://design-system.canada.ca/en/components/button/)), as Canada.ca's template had it once in the sequence (one government, counted once); VA uses one primary entry action link.
- [moderate] The action's words match what it does: GOV.UK words it "Start now", "Sign in" or "Register or update your details" (GOV.UK start using a service); VA, "Continue your form" (VA form introduction) for a saved one. NHS words its start button Start now too.
- [moderate] Let people come back: GOV.UK lets users sign in or carry on where they left off; VA shows "Continue your form" with a "Start a new form" link (VA form introduction) when a saved form exists, and sign-in alerts. Saving itself is [*Long forms: saving and resuming*](#long-forms-saving-and-resuming).
- [moderate] Any second way in is a plain link, never a second button: GOV.UK (a secondary action is a standard link) and VA (its start-again link).
- [weak] An address with a verb: NHS.

**Cases**
- A start page with three paragraphs of eligibility rules above the button → one line on who it is for, and the eligibility questions inside the service.
- A start link worded *Click here to begin* → name the action, and the task in the heading.
- A start page with Start, Sign in and Learn more as three buttons → one start action; the rest are links.
- Documents needed listed below the button → move them above it, where people read before starting.

**Accessibility**
- [required] The start action is a link that says where it leads, 2.4.4 Link Purpose (In Context); an arrow drawn beside it is hidden from assistive technology (code-standard rule 18).
- [required] One `h1` naming the task, 2.4.2 Page Titled and 2.4.6 Headings and Labels (code-standard rule 1).

**Build**
- [moderate] The start action is an `a href` styled as the start button, not a `button`, since it submits nothing: GOV.UK, "Start buttons do not usually submit form data, so use a link tag instead of a button tag" (GOV.UK button); VA's entry action is a link (`va-link-action--primary-entry`); NHS uses an anchor too ([HTML semantics: *Links and buttons*](../../code/html-semantics.md#links-and-buttons)). Modified clicks then open it in a new tab as any link does (code-standard rule 21).
- [contested] **`role="button"` on that link.** GOV.UK's and NHS's start link carries `role="button"` and `draggable="false"`, so it is announced as a button though it navigates; the code page holds that what navigates is a link ([HTML semantics: *Links and buttons*](../../code/html-semantics.md#links-and-buttons)).
- [weak] GOV.UK's arrow is an inline `svg` with `aria-hidden="true"` and `focusable="false"` (code-standard rule 18).

**Check**
- *Script* could: flag a start page with more than one start-styled action; flag a start action that is a `button` inside no form; assert an `h1` and a start link whose text names the action.
- *Judgement*: could a person decide from this page alone whether to start, and what to have ready?

**Sources.** GOV.UK (start using a service, the button), NHS, VA's form introduction, the GC Design System's button and Canada.ca's decommissioned service initiation template, as linked. No product design system read publishes a start page.
