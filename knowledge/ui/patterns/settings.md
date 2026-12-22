# Settings and preferences: settings pages, saving, language, time zone and theme

How a product lets people set it up for themselves: how a settings area is structured, how a change is saved, and three common preferences (language, time zone, appearance). It serves the principles *people in control, mistakes forgiven* (a change is clearly saved or clearly not), *consistent, not uniform* (one save model per form) and *for everyone, in any context* (a language is offered in its own words, a time in the reader's own zone). No design-standard rule is admitted for settings yet. Whether a change saves itself or waits for a button is decided in [interaction: saving, explicit or automatic](../design/interaction.md#saving-explicit-or-automatic); fields and their errors are [forms](forms.md)'s; a switch, radio group and select are [selection](selection.md)'s; the left-hand list of sections is [sidebars: navigation sidebar](sidebars.md#navigation-sidebar); theming as a visual decision is [visual: theming and dark mode](../design/visual.md#theming-and-dark-mode); language and direction in code are [code: language and direction](../../code/i18n.md#language-and-direction).

## Settings pages

**Use when / don't use**
- [moderate] Use a settings area when a product has preferences that persist past one session: account, notifications, appearance, integrations. Windows: "Configuration options that affect the behavior of the app and don't require frequent readjustment" ([Windows app settings](https://learn.microsoft.com/en-us/windows/apps/design/app-settings/guidelines-for-app-settings)); Apple: "Put general, infrequently changed settings in your custom settings area" ([Apple HIG settings](https://developer.apple.com/design/human-interface-guidelines/settings)).
- [moderate] **Keep settings few, with good defaults.** Apple: "Minimize the number of settings you offer" and "Aim to provide default settings that give the best experience to the largest number of people" (Apple HIG settings). Windows: "Define smart defaults and keep the number of settings to a minimum" (Windows app settings).
- [weak] Use one page of grouped sections while it fits; once it does not, a side list of sections with a page each.
- [moderate] Don't put in settings what belongs to the task. Windows: "Commands that are part of the typical app workflow (for example, changing the brush size in an art app) shouldn't be in a settings page" (Windows app settings); Apple: "When possible, prefer letting people modify task-specific options without going to your settings area" (Apple HIG settings).
- [weak] Don't scatter a general preference across several places, and don't put it where only its first use can reach it; a preference a person changes later lives in settings even if it was first asked elsewhere.
- [moderate] **One entry point where the platform puts it.** Windows puts settings as "the last item in the list of navigational choices and be pinned to the bottom" of a navigation pane (Windows app settings); Apple: "Make settings available in ways people expect", such as Command-Comma (Apple HIG settings).

**How**
- [weak] **Group by what the person is setting;** rows that lead to their own page pair a heading with a short subdued description ([Shopify settings template](https://shopify.dev/docs/api/app-home/patterns/templates/settings)). Each group's heading and one-line description are [forms: *Layout of a one-page form*](forms.md#layout-of-a-one-page-form-sections-spacing-and-width).
- [contested] **A section's title in a left column, its settings on the right,** was Polaris's archived settings layout: "In the left column, glanceable labels and descriptions", "In the right column, settings are grouped in cards" ([Polaris app settings layout](https://github.com/Shopify/polaris-react-archive/blob/main/polaris.shopify.com/content/patterns/app-settings-layout/variants/default.mdx)), wrapping to one column when narrow (`flex-wrap`, [Polaris Layout CSS](https://github.com/Shopify/polaris-react-archive/blob/main/polaris-react/src/components/Layout/Layout.module.css)). Polaris keeps it to settings: "Annotated layouts should be used on their own and only on settings pages", where "the title and description on each section helps merchants quickly find the setting they’re looking for" ([Polaris layout](https://raw.githubusercontent.com/Shopify/polaris/main/polaris.shopify.com/content/components/layout-and-structure/layout.mdx)). Carbon and Primer give no label column and default forms to one column ([forms: *Form structure*](forms.md#form-structure)). Shopify's current template is one narrow column of sections, `<s-page heading="Settings" inlineSize="small">` (Shopify settings template). Windows: "Present content from top to bottom in a single column, scrollable if necessary", each setting a card with its header and description and the control aligned right (Windows app settings).
- [moderate] **Destructive and reset actions in their own section** at the end, clearly labelled, each confirmed before it runs (Shopify, same page; [Primer saving](https://primer.style/product/ui-patterns/saving/)).
- [moderate] **Help beside the control,** not on a separate page (Shopify); Windows gives each setting's card "an optional **Description**" under its header (Windows app settings).
- [contested] **How the sections are reached: one stacked page, a side list of pages, or tabs.** Polaris: "Stack all setting groups vertically on the page" ([Polaris app settings layout](https://raw.githubusercontent.com/Shopify/polaris/main/polaris.shopify.com/content/patterns/app-settings-layout/variants/default.mdx)). Primer shows a repository's settings as a sidebar "index of links to detail pages", where "On wide viewports, the sidebar is always visible" ([Primer navigation](https://raw.githubusercontent.com/primer/design/main/content/ui-patterns/navigation.mdx)). Carbon: "Tabs can be used to organize content such as forms, settings, and dashboards so a user does not have to navigate away" ([Carbon tabs](https://raw.githubusercontent.com/carbon-design-system/carbon-website/main/src/pages/components/tabs/usage.mdx)). PatternFly's jump links "navigate through section headings on a page without scrolling" on one long page ([PatternFly jump links](https://raw.githubusercontent.com/patternfly/patternfly-org/main/packages/documentation-site/patternfly-docs/content/components/jump-link/jump-link.md)). Windows keeps one page and folds less-used settings into expanders (Windows app settings); Apple's macOS settings window switches between "panes — that each contain a group of related settings" from a toolbar (Apple HIG settings).
- [weak] **A side list on small screens becomes the settings home.** Primer: on narrow viewports the sidebar "is not visible if the user is navigated to `/{parent}/{detail-page}`. To see the detail page links, users must go back to `/{parent}`" (Primer navigation).
- [weak] **Search in settings** once there are more than a few dozen settings; it finds a setting by its label and its synonyms, and lands on the setting, not the section.
- [moderate] **Each setting says its current value** in the control itself; a setting the person cannot change (managed by an administrator) shows as read-only and says who manages it ([interaction: disabled, hidden or read-only](../design/interaction.md#disabled-hidden-or-read-only)). Windows: "Display the same settings regardless of the app context", disabling one that does not apply, and "Use the `Description` property of `SettingsCard` to explain why the setting is unavailable" (Windows app settings).

**Cases**
- Forty settings on one long page under no headings → five groups with descriptions, and a side list once it outgrows a screen or two.
- "Delete account" sits between "Display name" and "Email" → move it to a final section, labelled as destructive, behind a confirmation.
- A notification setting appears only in the onboarding wizard → add it to settings; onboarding may ask, settings owns it.
- An administrator-locked setting is hidden → show it read-only with "Managed by your organisation"; hiding it leaves people searching.

**Accessibility**
- [required] 1.3.1 (each group a heading, each set of radios a `fieldset`), 2.4.6 Headings and Labels, 2.4.8 Location (current section marked), 3.2.2 On Input (changing a setting does not move the page or change context), 3.3.4 Error Prevention for destructive settings (confirm or reversible).
- [required] Figma: figma-standard rules 26, 31, 32 and 39 for each control.

**Build**
- [required] *Elements:* `main` with an `h1`, each group a `section` with an `h2` and its description; the section list a labelled `nav` with links; each group's fields in a `form`; destructive actions a `button` opening a confirmation `dialog` (code-standard rule 1).
- [strong] *ARIA and keyboard:* native controls carry it; the section list uses `aria-current="page"`; a confirmation follows [APG alert dialog](https://www.w3.org/WAI/ARIA/apg/patterns/alertdialog/).
- [required] *States:* `aria-current` on the current section; read-only settings use the control's `readonly` or `disabled` as interaction.md decides, with the reason as a description (code-standard rules 64, 15).
- [required] *Rules:* code-standard rule 64 (the current section), code-standard rule 1 (one `h1`; the `nav` labelled), code-standard rule 15 (the description and "managed by" text are descriptions), code-standard rule 20 (each form posts without script), code-standard rule 9 and code-standard rule 62.
- [weak] *Detail:* [code: navigation markup](../../code/html-semantics.md#navigation-markup), [code: forms markup](../../code/html-semantics.md#forms-markup).

**Check**
- *Script:* could check every settings group has a heading, every radio set a `fieldset` with a `legend`, the side list exactly one `aria-current`, and every destructive button opens a dialog.
- *Judgement:* Would a person looking for this setting look in this group?

**Sources:** Shopify (Polaris), Primer, Carbon and PatternFly as linked, docs sources read raw; Microsoft's Windows app settings guidelines and Apple HIG settings (its JSON source) read. Material's settings guidance (m2.material.io and m3.material.io render with script) was not read; [material-web's switch docs](https://raw.githubusercontent.com/material-components/material-web/main/docs/components/switch.md) only picture switches on a settings page. Fluent 2's web guidance has no settings pattern in the fluentui repo; GOV.UK, Atlassian and Cloudscape publish none. None sets a count for when a side list replaces one page, so this section gives none; [Windows](https://learn.microsoft.com/en-us/windows/apps/design/app-settings/guidelines-for-app-settings) says "Try to keep the total number of settings to a maximum of four or five", which fits an app, not a product's account area.

## Saving settings

**Use when / don't use**
- [weak] Use the save model [interaction: saving, explicit or automatic](../design/interaction.md#saving-explicit-or-automatic) chooses; this section only applies it to a settings page.
- [strong] **A switch saves at once;** a control that needs a button press is a checkbox. Primer: instant saving for controls whose change is the action ([Primer saving](https://primer.style/product/ui-patterns/saving/)). Atlassian: "Toggles should never require people to press a button to apply the settings" ([Atlassian toggle](https://atlassian.design/components/toggle/usage)). Fluent: "When people need to perform extra steps for changes to take effect, use a check box instead" ([Fluent switch](https://raw.githubusercontent.com/microsoft/fluentui/master/packages/react-components/react-switch/stories/src/Switch/SwitchBestPractices.md)).
- [contested] **Whether the rest of a settings page saves at once or waits for Save.** Primer uses an explicit Save for text fields, checkbox and radio groups and native selects (Primer saving); GOV.UK's cookie settings are radios with a "Save cookie settings" button ([GOV.UK cookies page](https://design-system.service.gov.uk/patterns/cookies-page/)). Windows: "When a user changes a setting, the app should immediately reflect the change — don't require a confirmation button" ([Windows app settings](https://learn.microsoft.com/en-us/windows/apps/design/app-settings/guidelines-for-app-settings)). The project decides, per [interaction: saving, explicit or automatic](../design/interaction.md#saving-explicit-or-automatic).
- [moderate] Don't mix the two in one form (Primer saving); Atlassian's toggle "doesn't work within the form component by default" for the same reason (Atlassian toggle).

**How**
- [moderate] **One Save per form,** named for what it saves (*Save notification settings*); several identical "Save" buttons on a page confuse screen-reader and voice users (Primer). GOV.UK's example names its button "Save cookie settings" ([GOV.UK cookies page](https://design-system.service.gov.uk/patterns/cookies-page/)).
- [weak] **An explicit save confirms at the top:** GOV.UK says to "use a green Notification banner component to confirm that the service has updated the user’s cookie settings" (GOV.UK cookies page).
- [moderate] **Keep Save enabled,** even when nothing changed or a field is invalid; pressing it explains what is wrong (Primer).
- [weak] **Instant changes confirm in place,** close to the control, in a way that cannot be mistaken for a validation state (Primer).
- [strong] **Unsaved changes are protected:** warn on leaving with the browser's own prompt (Primer); or show a save bar that appears only when the form has changes, with Save and Discard (Shopify settings template, which uses this bar). Cloudscape confirms in a modal when leaving in the page, shows "the browser-native confirmation modal when users use any browser functions that will result in data loss", and says a warning "it’s not necessary if a user hasn’t made any changes on the page" ([Cloudscape unsaved changes](https://cloudscape.design/patterns/general/unsaved-changes/)).
- [moderate] **Failure keeps the input** and says why (Primer).

**Cases**
- A page has a switch that saves at once beside text fields that wait for Save → move the switch to its own instant section, or make the whole form explicit.
- Three sections each end in "Save" → name each ("Save profile", "Save email preferences").
- Save is greyed out until something changes → enable it; a disabled Save does not say why nothing happens.
- Navigating away loses typed changes silently → warn on leave, or show the save bar.

**Accessibility**
- [required] 4.1.3 Status Messages ("Saved" announced), 3.3.1 and 3.3.3 on failure, 2.5.3 Label in Name (distinct visible names for each Save), 3.2.2 (an instant change does not move focus).

**Build**
- [required] *Elements:* explicit sections as `form` with a `button type="submit"`; instant controls are `input type="checkbox"` styled as a switch or a native radio group, each change sent by script with a no-script submit fallback (code-standard rule 20).
- [strong] *ARIA and keyboard:* a switch per [APG switch](https://www.w3.org/WAI/ARIA/apg/patterns/switch/) (Space toggles; prefer a native checkbox, which uses `checked` instead of `aria-checked`); a radio group per [APG radio group](https://www.w3.org/WAI/ARIA/apg/patterns/radio/), native radios first.
- [required] *States:* `checked` on the switch, not a class; the confirmation in a persistent polite live region whose contents change (code-standard rules 9, 14).
- [required] *Rules:* code-standard rule 20 (a no-script path for instant controls), code-standard rule 14 (an update keeps focus on the control), code-standard rule 61 (a failed save says why).
- [weak] *Detail:* [code: live regions and status messages](../../code/accessibility.md#live-regions-and-status-messages), [code: progressive enhancement](../../code/javascript.md#progressive-enhancement).

**Check**
- *Script:* could check no form mixes instant controls and a submit button, every Save's accessible name is unique on the page, and no Save carries `disabled`.
- *Judgement:* Does each control's change read as an action (instant) or a draft (explicit)?

**Sources:** Primer, Shopify, Atlassian, Fluent (the fluentui repo's switch best practices), GOV.UK, Cloudscape and Microsoft's Windows app settings guidelines as linked. Cloudscape's toggle usage section was cut off in the fetch and not read; Material's switch guidance renders with script and was not read, and material-web's docs do not say when a switch applies; Apple HIG settings says nothing on saving.

## Language selector

**Use when / don't use**
- [weak] Use when the product is offered in more than one language; place it in the header, where people look first, and again in the footer ([Smashing, Friedman 2022](https://www.smashingmagazine.com/2022/05/designing-better-language-selector/)).
- [weak] Don't use flags for languages: flags stand for countries, and a language crosses borders (Friedman 2022).
- [weak] Don't redirect people automatically by location or browser language; suggest, and let them override (Friedman 2022).

**How**
- [weak] **Each language in its own name:** "Deutsch", "Français", "日本語", not "German" or "DE"; abbreviations get mangled by automatic translation (Friedman 2022). A globe or translate icon may mark the trigger, with the current language's name beside it.
- [weak] **Suggest, don't force:** when the browser language differs from the page, a non-modal prompt offers the other version (Friedman 2022).
- [weak] **Remember the choice** and keep a way back to it, a footer link at least (Friedman 2022).
- [weak] **Language and region are separate choices** where both matter (English content, delivery to Poland), as separate controls (Friedman 2022).
- [weak] **The switch lands on the same page** in the other language where it exists, not on the home page.

**Cases**
- A dropdown of flags → names in their own language; the trigger shows the current one.
- A visitor from Switzerland is redirected to the German site → serve the requested page and offer the alternative in a dismissable prompt.
- Switching language from a deep docs page lands on the home page → link each option to the same page's translation.
- "EN | DE | FR" in the header → full names, at least in the opened list.

**Accessibility**
- [required] 3.1.1 Language of Page (the page's `lang`), 3.1.2 Language of Parts (each option's name marked with its own language so it is pronounced correctly; [MDN lang](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/lang)), 4.1.2 for the trigger, 2.1.1.

**Build**
- [required] *Elements:* a list of links (each option is a different address) inside a disclosure: a `button` with `aria-expanded` revealing a `ul` of `a`, each with `hreflang` and its name in a `bdi lang="…"` ([MDN lang](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/lang); [MDN a: hreflang](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/a)). The current language is marked, not linked.
- [strong] *ARIA and keyboard:* the disclosure pattern for a list of links (Enter or Space opens, Tab moves through links, Escape closes and returns focus), not `role="menu"`; with no script, the list shows.
- [required] *States:* `aria-expanded` on the trigger; `aria-current="true"` on the current language; the list `hidden` when closed (code-standard rule 64).
- [required] *Rules:* code-standard rule 19 (Escape and light dismiss added to a `details`-based disclosure), code-standard rule 17 (`hidden` beats the stylesheet), code-standard rule 20, code-standard rule 64.
- [weak] *Detail:* [code: language and direction](../../code/i18n.md#language-and-direction), [code: disclosure, dialogs and popovers](../../code/html-semantics.md#disclosure-dialogs-and-popovers).

**Check**
- *Script:* could check every option carries `hreflang` and a `lang` on its name, no option is an image of a flag alone, the current option has `aria-current`, and each option's link points at the same path in its language.
- *Judgement:* Can a person who cannot read the current language find their own?

**Sources:** Friedman and MDN as linked. Windows app settings, Apple HIG settings and GOV.UK's pattern list were read and have no language selector; Material 3 and Fluent 2 render with script, and Atlassian and Cloudscape were not read for it.

## Time zone selection

**Use when / don't use**
- [weak] Use when times are entered or scheduled across zones (reports, schedules, notifications); show times in the reader's zone by default and say which zone it is.
- [weak] Don't make UTC the main label; most people do not recognise it ([Friedman, time zone selection](https://smart-interface-design-patterns.com/articles/time-zone-selection-ux/)).

**How**
- [weak] **Detect and suggest,** above the full list, and let people override, since detection is unreliable (Friedman). The browser reports its zone through `Intl.DateTimeFormat().resolvedOptions().timeZone` ([MDN resolvedOptions](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat/resolvedOptions)).
- [weak] **People pick a city or country, not an offset:** list places, show each one's current local time and offset beside it, and sort alphabetically, not by offset (Friedman).
- [weak] **Search as you type** by city, country or offset, with a placeholder that invites typing rather than scrolling (Friedman); this is a combobox ([combobox and autocomplete](../components/combobox.md#combobox-and-autocomplete)).
- [weak] **GMT reads better than UTC** in labels; local abbreviations (CEST, PST) help where known (Friedman).
- [weak] **Keep the zone list current;** zones change (Friedman).

**Cases**
- A select of 400 entries sorted by offset, labelled "(UTC+01:00) Amsterdam, Berlin, Bern…" → a searchable combobox of places, alphabetical, each with its local time.
- A dashboard shows "14:00" with no zone → show the zone, and the reader's own by default.
- Detection puts a traveller in the wrong zone with no override → suggest it, keep the full list a click away.

**Accessibility**
- [required] 1.3.1 and 4.1.2 for the combobox, 2.1.1, 3.3.2 (the field says what it expects), 1.3.5 does not apply (no autocomplete token for a time zone).

**Build**
- [strong] *Elements:* an `input` with a `datalist` for a simple list, or a combobox over a native `select` fallback; the zone stored as an IANA name, the display formatted with `Intl.DateTimeFormat` and `timeZone`.
- [strong] *ARIA and keyboard:* [APG combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/): `role="combobox"`, `aria-expanded`, Down Arrow into the list, Enter accepts, Escape closes; focus stays in the field with `aria-activedescendant`.
- [strong] *States:* `aria-expanded`, `aria-activedescendant`, `aria-selected` on the highlighted option.
- [required] *Rules:* code-standard rule 20 (the native `select` works without script), code-standard rule 15 (local time and offset are descriptions), code-standard rule 14.
- [weak] *Detail:* [code: selection controls past the native set](../../code/accessibility.md#selection-controls-past-the-native-set), [code: numbers, dates, plurals and lists](../../code/i18n.md#numbers-dates-plurals-and-lists).

**Check**
- *Script:* could check every displayed time near a zone-sensitive value carries its zone, and the stored value is an IANA name.
- *Judgement:* Will the reader recognise their own place in the list?

**Sources:** Friedman and MDN as linked. Windows app settings, Apple HIG settings and GOV.UK's pattern list have no time zone guidance; Material 3, Fluent 2, Atlassian and Cloudscape were not read for it.

## Theme and appearance

**Use when / don't use**
- [contested] **Whether to offer a theme setting at all.** Windows offers Light, Dark and "Use system setting" in a combo box ([Windows app settings](https://learn.microsoft.com/en-us/windows/apps/design/app-settings/guidelines-for-app-settings)), the system preference reported on the web by [MDN prefers-color-scheme](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-color-scheme); the visual side is [visual: theming and dark mode](../design/visual.md#theming-and-dark-mode). Apple: "Respect people's systemwide settings and avoid including redundant versions of them in your custom settings area", noting that "an app can detect whether people are currently using Dark Mode" ([Apple HIG settings](https://developer.apple.com/design/human-interface-guidelines/settings)). Where one is offered, it follows the system by default.
- [moderate] Don't offer a two-way toggle that loses following the system once touched. Windows: with a binary switch, "explicitly define whether **Off** means Light or the system preference" ([Windows app settings](https://learn.microsoft.com/en-us/windows/apps/design/app-settings/guidelines-for-app-settings)).

**How**
- [weak] **Three choices, the current one shown:** a segmented control or radio group in settings; a compact menu in the header of a docs site. Windows uses a combo box (Windows app settings).
- [moderate] **Apply at once** and remember the choice; a theme change is an instant setting (see *Saving settings*). Windows applies it while the app runs and, when saved between sessions, says to "load it when the app starts" (Windows app settings).
- [weak] **No flash of the wrong theme** on load: the remembered choice is applied before the first paint.

**Cases**
- A sun/moon toggle sets Dark and never returns to System → three choices; System is the default.
- The page flashes light before turning dark → apply the stored theme in the document head before styles render.
- Dark theme leaves native selects white → declare `color-scheme`.

**Accessibility**
- [required] 1.4.3 and 1.4.11 in every theme, 4.1.2 (the choice's state exposed), 1.4.1 (the current theme not by an icon's colour alone).

**Build**
- [strong] *Elements:* three native radios in a `fieldset` with a `legend` ("Theme"), or `button`s with `aria-pressed` in a group; the theme set as an attribute on the root element, `color-scheme` declared to match ([MDN prefers-color-scheme](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-color-scheme)).
- [strong] *ARIA and keyboard:* [APG radio group](https://www.w3.org/WAI/ARIA/apg/patterns/radio/) via native radios: arrows move and select.
- [weak] *States:* `checked` on the chosen radio; the root's theme attribute; no attribute means System.
- [required] *Rules:* code-standard rule 16 (native controls follow the theme), code-standard rule 53 (themes and modes follow one pattern), code-standard rule 20 (without script the system preference still applies).
- [weak] *Detail:* [code: reduced motion and colour scheme in code](../../code/accessibility.md#reduced-motion-and-colour-scheme-in-code), [code: themes and modes](../../code/tokens.md#themes-and-modes).

**Check**
- *Script:* could load with each stored choice and assert the root attribute is set before first paint, `color-scheme` matches, and System follows an emulated `prefers-color-scheme`.
- *Judgement:* Is every screen checked in both themes, not only the home page? Windows: "Inspect the entire XAML shell, not just the settings card" ([Windows app settings](https://learn.microsoft.com/en-us/windows/apps/design/app-settings/guidelines-for-app-settings)).

**Sources:** MDN, Microsoft's Windows app settings guidelines and Apple HIG settings as linked. Material 3 and Fluent 2 theme guidance render with script and were not read; GOV.UK, Atlassian and Cloudscape say nothing on a theme setting in what was read.
