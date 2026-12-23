# Header and footer

The header is the band at the top of every page that says whose product this is and holds its product-wide controls. The footer is the band at the bottom holding the links people look for last. This page owns both as components, in design, in Figma and in code. For the header: its identity, slots, variants, theme and collapsing utilities. For the footer: its content and sizes. What others own stays there. The header's section links, dropdowns, mobile menu and stickiness are [menus](../patterns/menus.md)'s ([*Top menu bar*](../patterns/menus.md#top-menu-bar), [*Hamburger and mobile menus*](../patterns/menus.md#hamburger-and-mobile-menus), [*Sticky menus*](../patterns/menus.md#sticky-menus)). The [avatar](avatar.md)'s menu is [menus: *Account menu*](../patterns/menus.md#account-menu). The skip link before the header is [navigation: *Skip links*](../patterns/navigation.md#skip-links). Where search sits is [search: *Placement*](../patterns/search.md#placement). Which `header` and `footer` become landmarks is [HTML semantics: *Landmarks*](../../code/html-semantics.md#landmarks). Help keeping its place is [ux: *Help and documentation in the product*](../design/ux.md#help-and-documentation-in-the-product). A header inside a page or a panel is [sidebars: *Object header over a tool layout*](../patterns/sidebars.md#object-header-over-a-tool-layout). Related: [button](button.md), [link](link.md), [sidebars](../patterns/sidebars.md), [consent](../patterns/consent.md), [settings: *Language selector*](../patterns/settings.md#language-selector).

```kb-facts
{
  "kind": "header",
  "parts": [
    { "part": "header", "element": "header", "role": "banner", "name": [], "aria": [], "pseudo": [], "keys": [], "focus": [] },
    { "part": "identity link", "element": "a", "role": "link", "name": ["content", "alt"], "aria": [], "pseudo": [":hover", ":focus-visible"], "keys": ["Enter"], "focus": ["self"] },
    { "part": "utility action", "element": "button", "role": "button", "name": ["aria-label", "content"], "aria": ["aria-expanded", "aria-haspopup", "aria-controls"], "pseudo": [":hover", ":active", ":focus-visible"], "keys": ["Enter", "Space"], "focus": ["self"] },
    { "part": "footer", "element": "footer", "role": "contentinfo", "name": [], "aria": [], "pseudo": [], "keys": [], "focus": [] },
    { "part": "footer navigation", "element": "nav", "role": "navigation", "name": ["aria-label", "aria-labelledby"], "aria": [], "pseudo": [], "keys": [], "focus": [] }
  ],
  "sources": ["https://www.w3.org/WAI/ARIA/apg/practices/landmark-regions/", "https://www.w3.org/TR/html-aam-1.0/", "https://html.spec.whatwg.org/multipage/sections.html#the-header-element", "https://html.spec.whatwg.org/multipage/sections.html#the-footer-element", "https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/"]
}
```

## Overview

**Use when / don't use**
- [strong] Use a header on every page of a site or product, the same on each. Cloudscape's top navigation "persists across all application pages" ([Cloudscape top navigation](https://cloudscape.design/components/top-navigation/)). GOV.UK puts its header "at the top of every page" ([GOV.UK header](https://design-system.service.gov.uk/components/header/)). Carbon's is "the topmost element in the browser window" ([Carbon UI shell header](https://carbondesignsystem.com/components/UI-shell-header/usage/)).
- [moderate] Use a footer on every page too. GOV.UK: "Use the footer at the bottom of every page of your service" ([GOV.UK footer](https://design-system.service.gov.uk/components/footer/)). USWDS: a footer "serves site visitors who arrive at the bottom of a page without finding what they want" ([USWDS footer](https://designsystem.digital.gov/components/footer/)).
- [weak] Don't use the header for one screen's title and actions; that is a page header or app bar inside the content. Carbon's utilities are "reserved for universal, system-level functions" (Carbon, above). Page-level bars are [sidebars: *Object header over a tool layout*](../patterns/sidebars.md#object-header-over-a-tool-layout).
- [weak] Fluent 2 and Codex ship no header or footer; Fluent's `Nav` is a side navigation (the Fluent 2 and Codex kits, read 2026-12-22).

**Anatomy**
- [strong] **Header, from the leading edge:** an optional menu toggle, the identity linked home, the section links, then the utilities. Carbon's anatomy lists the hamburger menu, header name, header links, sub-menu, header utilities and switcher (Carbon, above). PatternFly puts the toggle left and the utilities right ([PatternFly masthead](https://www.patternfly.org/components/masthead/design-guidelines)). Atlassian splits its bar into start, middle and end items ([Atlassian top nav items](https://atlassian.design/components/navigation-system/top-nav-items/usage)).
- [moderate] **Footer:** groups of links, then a meta row of support links, then ownership (copyright, licence, organisation). GOV.UK draws navigation sections above a meta row of "Support links" and a licence ([GOV.UK footer template](https://github.com/alphagov/govuk-frontend/blob/main/packages/govuk-frontend/src/govuk/components/footer/template.njk)). USWDS draws primary links, a secondary area for contact, and an agency identifier below ([USWDS identifier](https://designsystem.digital.gov/components/identifier/)).

## Header

**Use when / don't use**
- [weak] **Two variants by section count.** USWDS's basic header suits "a simple site". Its extended one suits "a site with lots of sections" ([USWDS header](https://designsystem.digital.gov/components/header/)).
- [moderate] **Organisation and service apart.** GOV.UK's header "should only show the GOV.UK logo and any GOV.UK-wide links and tools". The service name moves to Service navigation below it ([GOV.UK header](https://design-system.service.gov.uk/components/header/), [GOV.UK service navigation](https://design-system.service.gov.uk/components/service-navigation/)). USWDS puts the parent agency in an identifier at the page's foot instead ([USWDS identifier](https://designsystem.digital.gov/components/identifier/)).

**How**
- [strong] **The identity links home.** Cloudscape's `identity.href` "specifies the `href` that the header links to" ([Cloudscape top navigation interfaces](https://github.com/cloudscape-design/components/blob/main/src/top-navigation/interfaces.ts)). USWDS links the logo to `/`; GOV.UK's generic header's "homepage link points to `/`" ([USWDS header](https://designsystem.digital.gov/components/header/), [GOV.UK generic header](https://design-system.service.gov.uk/components/generic-header/)).
- [moderate] **The product name is short.** Carbon: "as brief as possible" ([Carbon header usage](https://carbondesignsystem.com/components/UI-shell-header/usage/)). PatternFly: the area "should clearly display the application name and the application logo if applicable" ([PatternFly masthead](https://www.patternfly.org/components/masthead/design-guidelines)).
- [weak] **A text logo is not the `h1`.** USWDS: "use an `em`, not an `h1`, unless it's the homepage" ([USWDS header](https://designsystem.digital.gov/components/header/)). Headings are [HTML semantics](../../code/html-semantics.md)'s.
- [contested] **Height.** Carbon and Elastic draw 48 px ([Carbon UI shell header style](https://carbondesignsystem.com/components/UI-shell-header/style/), the Elastic kit). Cloudscape draws 56, PatternFly 69, USWDS 86 (the Carbon, Elastic, Cloudscape, PatternFly and USWDS kits, read 2026-12-22). No shared figure.
- [strong] **A dark header is a theme of its own.** Elastic's `theme="dark"` reverses the header "to make site-wide navigation more prominent" ([Elastic header](https://eui.elastic.co/docs/components/layout/header/)). Cloudscape's top navigation stays dark whatever the page's light or dark mode ([Cloudscape top navigation](https://cloudscape.design/components/top-navigation/)). Carbon applies "an inline theme to the shell zone" ([Carbon UI shell header style](https://carbondesignsystem.com/components/UI-shell-header/style/)).
- [weak] **Headers stack.** Elastic: "Multiple fixed headers will automatically stack underneath one another", to "separate global navigation concerns" ([Elastic header](https://eui.elastic.co/docs/components/layout/header/)). GOV.UK stacks its header, Service navigation and a phase banner inside one `header` ([GOV.UK Frontend changelog](https://github.com/alphagov/govuk-frontend/blob/main/CHANGELOG.md)).

**Cases**
- The logo is an image with no text and no `alt` → the product name as its `alt`; the link is named by it.
- Every page's logo is the `h1` → the page's own title is the `h1`; the logo is a link.
- Service name and organisation links share one bar, which wraps at 1000 px → the organisation's bar above, the service's navigation below.
- A dark header shows a light-mode focus ring that disappears → the header's own focus colour, measured against the header ([accessibility: *Focus visibility*](../design/accessibility.md#focus-visibility)).

**Accessibility**
- [required] 1.1.1: an image logo carries the product's name as its text alternative; USWDS asks for "alternative text for screen readers" (USWDS header, above).
- [strong] 2.4.1: a skip link comes before the header, one of 2.4.1's sufficient techniques beside landmarks and headings ([navigation: *Skip links*](../patterns/navigation.md#skip-links), [Understanding 2.4.1](https://www.w3.org/WAI/WCAG22/Understanding/bypass-blocks.html)). Carbon and USWDS both ask for one (Carbon, USWDS, above).
- [strong] At most one banner per page: "Each page may have one banner landmark"; a `header` inside `main` or `article` is not one ([APG landmark regions](https://www.w3.org/WAI/ARIA/apg/practices/landmark-regions/)). The table is [HTML semantics: *Landmarks*](../../code/html-semantics.md#landmarks)'s.
- [required] 1.4.3 and 1.4.11: text and focus indicators in a themed header meet contrast against the header's own background, in every mode.

**Build**
- [contested] **Who renders the `header`.** Carbon, Cloudscape and USWDS render a `header` element ([Carbon Header source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/UIShell/Header.tsx), [Cloudscape top navigation source](https://github.com/cloudscape-design/components/blob/main/src/top-navigation/internal.tsx)). GOV.UK Frontend 6 changed its header to a `div` inside the template's `header`, to "include other components, such as the Service navigation" ([GOV.UK Frontend changelog](https://github.com/alphagov/govuk-frontend/blob/main/CHANGELOG.md)). Elastic and Primer render a `div` ([Elastic header source](https://github.com/elastic/eui/blob/main/packages/eui/src/components/header/header.tsx), [Primer Header source](https://github.com/primer/react/blob/main/packages/react/src/Header/Header.tsx)).
- [strong] **No `role="banner"` added.** Carbon "uses the HTML 5 `header` component instead of an ARIA landmark" ([Carbon UI shell header accessibility](https://carbondesignsystem.com/components/UI-shell-header/accessibility/)). USWDS's header markup is a `header` with no `role` ([USWDS header](https://designsystem.digital.gov/components/header/)). The element maps to banner itself ([HTML-AAM](https://www.w3.org/TR/html-aam-1.0/)).
- [moderate] The identity is one `a` holding the logo and the name. Cloudscape renders both inside one link (Cloudscape source, above); USWDS wraps its logo in one `a` (USWDS header, above).
- [required] *Rules:* code-standard rule 1 (one labelled landmark, lists as lists), code-standard rule 2 (DOM order is the visual order), code-standard rule 3 (the band holds one container), code-standard rule 22 (the height is a token).

**Check**
- *Script:* could assert one banner per page, an identity link whose name is the product's, a skip link before it, and the header's height equal on every page.
- *Judgement:* Does everything in the header serve every page, and nothing serve only this one?

**Sources:** Carbon, Cloudscape, GOV.UK, USWDS, PatternFly and Elastic docs and source as linked; the APG and HTML-AAM. Kits disagree on height; systems disagree on who renders the `header` element, not on the one banner it yields.

## Utilities and narrow widths

**Use when / don't use**
- [strong] Use the utilities for product-wide tools: search, notifications, help, settings, switching products, the account. Carbon reserves them "for universal, system-level functions such as profile, search, notifications" ([Carbon UI shell header usage](https://carbondesignsystem.com/components/UI-shell-header/usage/)). Atlassian's end items are the right-aligned buttons, Profile among them ([Atlassian top nav items](https://atlassian.design/components/navigation-system/top-nav-items/usage)). PatternFly's utilities include notifications and an application launcher (PatternFly, above).
- [weak] Not every product shows every utility. Carbon: "Not every product on a system is required to show the same utilities" (Carbon, above).

**How**
- [strong] **Fixed order, the account or switcher at the trailing edge.** Carbon: search "the furthest left icon", the switcher "the furthest right icon" (Carbon, above). PatternFly: the user menu "is always the right-most item", notifications "the leftmost item in the utility area" ([PatternFly masthead](https://www.patternfly.org/components/masthead/design-guidelines)). Atlassian ends with profile (Atlassian, above).
- [moderate] **A utility opening a panel shows it is open.** Atlassian: "use `isSelected` to show when the corresponding popup or panel is open" (Atlassian, above). Carbon draws a selected header action with its own background and border ([Carbon UI shell header style](https://carbondesignsystem.com/components/UI-shell-header/style/)). Panels are [sidebars](../patterns/sidebars.md)'s.
- [strong] **Collapse in steps as width shrinks:** text labels first, then search to an icon, then utilities into one overflow menu, then the product name. Cloudscape computes that order ([Cloudscape use-top-navigation](https://github.com/cloudscape-design/components/blob/main/src/top-navigation/use-top-navigation.ts)). Atlassian ([top nav items](https://atlassian.design/components/navigation-system/top-nav-items/usage)): at narrower widths "some items display as icon buttons and some end items move into the More menu". Carbon moves links "into a left-panel hamburger menu" ([Carbon UI shell header usage](https://carbondesignsystem.com/components/UI-shell-header/usage/)).
- [moderate] **Some utilities never collapse.** Cloudscape's `disableUtilityCollapse` "prevents the utility from being moved to an overflow menu" ([Cloudscape interfaces](https://github.com/cloudscape-design/components/blob/main/src/top-navigation/interfaces.ts)). Atlassian keeps Ask Rovo "outside the More menu" (Atlassian, above).
- [moderate] **Collapse follows the bar's width, not the device.** Atlassian: items "respond to the width of the top nav container", so an open panel changes them (Atlassian, above). Cloudscape measures the space it has (Cloudscape hook, above). The collapse width itself is [menus](../patterns/menus.md#hamburger-and-mobile-menus)'s.

**Cases**
- Seven icon utilities with no names → each named, the name shown on hover and focus, as Carbon does.
- The notifications icon moves between pages → one order in the shared header (3.2.3).
- At 360 px the search box pushes the account off screen → search to an icon first, then the overflow menu.
- The panel opened from Help looks the same as when closed → the trigger's selected state while open.

**Accessibility**
- [required] 4.1.2 and code-standard rule 18: each icon-only utility has a name. Carbon "provides default names for each icon-only button" and shows them on hover or focus ([Carbon UI shell header accessibility](https://carbondesignsystem.com/components/UI-shell-header/accessibility/)). Atlassian uses the `label` "as its accessible name" (Atlassian, above).
- [required] 4.1.2: a utility that opens a panel or menu exposes `aria-expanded` ([APG disclosure](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/)).
- [required] 3.2.3: the utilities keep one relative order on every page.
- [required] 2.5.8: every utility meets the target size; Carbon's actions are 48 by 48 px (Carbon style, above).

**Build**
- [strong] Each utility is a `button` (a link where it only navigates), named, its icon hidden. A menu trigger follows the [APG menu button](https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/); a panel trigger the [APG disclosure](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/).
- [moderate] The overflow trigger is named by visible text. Cloudscape names it from `overflowMenuTriggerText` (Cloudscape source, above); Atlassian labels it "More" (Atlassian, above).
- [moderate] Measure, then collapse, keeping one copy of each utility. Cloudscape measures a hidden copy marked `aria-hidden` and renders the state that fits (Cloudscape source, above). A container query does the same without script ([responsive: *Container queries*](../../code/responsive.md#container-queries)).
- [required] *Rules:* code-standard rule 18 (icon-only named), code-standard rule 20 (without script the utilities that are links still work), code-standard rule 2 (DOM order is the visual order).

**Check**
- *Script:* could assert every header `button` has a name, every panel trigger `aria-expanded`, the same utility order on every page, and no horizontal scroll at 320 px.
- *Judgement:* Which utilities would be missed most if collapsed, and do they stay?

**Sources:** Carbon, Atlassian, Cloudscape and PatternFly docs and source as linked; the APG. They agree on the order of the trailing end and on collapsing in steps.

## Footer

**Use when / don't use**
- [moderate] Use for what people look for at the end: help, contact, privacy, accessibility, cookies, terms. GOV.UK lists a privacy notice, accessibility statement, cookies page, "terms and conditions" and "help content" ([GOV.UK footer](https://design-system.service.gov.uk/components/footer/)). USWDS's identifier adds legally required links ([USWDS identifier](https://designsystem.digital.gov/components/identifier/)).
- [weak] Don't repeat the whole navigation in a linear service. GOV.UK: "you probably don't want to encourage a user to navigate away from a linear, form-type service" (GOV.UK footer, above).

**How**
- [moderate] **Sizes by link count.** USWDS draws big, medium and slim. Big is for "more than five links"; slim for "a few footer links and nothing else" ([USWDS footer](https://designsystem.digital.gov/components/footer/)). Primer's kit draws an `isCompact` footer (the Primer kit, read 2026-12-22).
- [moderate] **Plain link text.** GOV.UK: "Use 'Privacy', 'Accessibility', 'Cookies' and 'Terms and conditions' for the link text" (GOV.UK footer, above).
- [weak] **Ownership and reuse.** GOV.UK adds "a copyright notice" and makes "clear whether content is available for re-use" (GOV.UK footer, above).
- [weak] **Contact as links.** USWDS limits contact "to email and phone" ([USWDS footer](https://designsystem.digital.gov/components/footer/)), as links. Addresses live on a contact page (USWDS footer, above).
- [weak] **Social links only if kept up.** USWDS: "Avoid stale social media accounts" (USWDS footer, above).
- [weak] **Columns collapse on small screens.** USWDS's big footer "expands and collapses on mobile", its groups then built as accordions (USWDS footer, above; [accordion](accordion.md)).
- [weak] **A "Return to top" link** heads USWDS's footer, drawn in its kit (USWDS footer, the USWDS kit, read 2026-12-22).

**Cases**
- The accessibility statement is linked only from one page → a footer link on every page.
- `Legal stuff` and `Our promise` as link text → `Terms and conditions`, `Privacy`.
- A feed loads on scroll and the footer can never be reached → [pagination](../patterns/pagination.md)'s load-more fallback.
- Cookie settings are reachable only from the banner, which is gone → a "Cookies" footer link ([consent: *Cookies page*](../patterns/consent.md#cookies-page)).

**Accessibility**
- [strong] At most one contentinfo per page: "Each page may have one contentinfo landmark". It holds "copyrights and links to privacy and accessibility statements" ([APG landmark regions](https://www.w3.org/WAI/ARIA/apg/practices/landmark-regions/)). A `footer` inside an `article` is not one ([HTML semantics: *Landmarks*](../../code/html-semantics.md#landmarks)).
- [weak] Each link group has a heading. GOV.UK gives its meta links a visually hidden `h2`, "Support links" ([GOV.UK footer template](https://github.com/alphagov/govuk-frontend/blob/main/packages/govuk-frontend/src/govuk/components/footer/template.njk)).
- [required] 3.2.6: help in the footer stays in the same place on every page ([ux: *Help and documentation in the product*](../design/ux.md#help-and-documentation-in-the-product)).
- [required] 1.4.3: footer links meet contrast against the footer's background, which often differs from the page's.

**Build**
- [moderate] **The band is a `footer`, the component perhaps a `div` inside it.** GOV.UK Frontend 6 wraps its footer `div` "with a `<footer>` element" ([GOV.UK Frontend changelog](https://github.com/alphagov/govuk-frontend/blob/main/CHANGELOG.md)). USWDS renders `footer` directly (USWDS footer, above).
- [moderate] **Link groups are a named `nav` of lists.** USWDS: `<nav aria-label="Footer navigation">`; its identifier's links are `<nav aria-label="Important links">` (USWDS footer, identifier, above). Two navigations need different names ([HTML semantics: *Landmarks*](../../code/html-semantics.md#landmarks)).
- [weak] Decorative logos are hidden. GOV.UK marks its licence logo `aria-hidden="true"` (GOV.UK footer, above).
- [required] *Rules:* code-standard rule 1 (landmark, lists as lists), code-standard rule 3 (the band holds one container), code-standard rule 18 (a decorative image has empty alt).

**Check**
- *Script:* could assert one contentinfo, the support links present on every page with the same text, each footer `nav` named, and the footer reachable by keyboard.
- *Judgement:* Would someone who scrolled to the bottom find help, contact and privacy?

**Sources:** GOV.UK and USWDS docs and source as linked; the APG; the Primer and USWDS kits. Carbon, Atlassian, Cloudscape, Elastic, PatternFly, Fluent 2 and Codex ship no footer, so every footer item rests on at most two systems.

## In Figma

**Layers**
- [required] Auto layout, each layer named for its role, the same in every variant (figma-standard rules 33 and 10). Carbon's header runs `Menu wrapper`, `Site name`, `Navigation`, `Spacer`, `Actions`. PatternFly's masthead holds `Menu + Logo`, `Menu Toggle`, `Utilities` (the Carbon and PatternFly kits, read 2026-12-22).
- [strong] Items are instances of their own component, never redrawn (figma-standard rule 27). Carbon's header places seven `Header action` instances and a menu item set. USWDS places a `nav-link` set; Elastic places section items (the Carbon, USWDS and Elastic kits, read 2026-12-22).
- [contested] Slots or booleans for the middle. Elastic's section item has a `Slot`. Carbon toggles `Navigation`, `Actions` and `Menu` with booleans. Primer toggles `TabNav`, `Copilot`, `Create` and more (the Elastic, Carbon and Primer kits, read 2026-12-22).

**Properties**
- [required] The product name is a text property (figma-standard rule 37). Carbon exposes `Site name` and a `Site prefix` boolean (the Carbon kit, read 2026-12-22).
- [moderate] A boolean per optional region, sitting above what it fills (figma-standard rule 5). Carbon's four and PatternFly's five booleans show or hide regions (the Carbon and PatternFly kits, read 2026-12-22).
- [contested] Variant by section count. USWDS has `type` (`basic`, `extended`) and a `megamenu` boolean; Cloudscape has `Type` (`Non-console`); Carbon has none (the USWDS, Cloudscape and Carbon kits, read 2026-12-22).

**Variants and states**
- [strong] Width is an axis. Primer has `Type` (`Desktop`, `Mobile`), Elastic a `Mobile` axis, Cloudscape `Size` (`Wide`, `Medium`). USWDS's footer has `breakpoint` (`mobile`, `tablet`, `desktop`) (kits read 2026-12-22).
- [contested] Theme. Elastic's header has `Theme` (`Default`, `Dark`). Carbon, Cloudscape and Primer draw none and bind a header variable instead (kits read 2026-12-22).
- [strong] Items carry the states, not the bar. Carbon's menu item has `State` (`Enabled`, `Hover`, `Focus`, `Active`, `Selected`, `Disabled`). USWDS's `nav-link` has `current` and `expanded`; PatternFly's toggle has `Selected` (kits read 2026-12-22). Focus is figma-standard rule 39's.
- [moderate] The footer is its own set. USWDS's has `size` (`big`, `medium`, `slim`) by `breakpoint`. Primer's has `isCompact` (the USWDS and Primer kits, read 2026-12-22).
- [required] Collapsing in steps is behaviour, annotated, not drawn as a variant per step (figma-standard rule 52).

**Tokens**
- [strong] The background binds a colour variable. Cloudscape binds a header-only `background/top-navigation`; Carbon binds `Background/background`, Primer `bgColor/inset` (the Cloudscape, Carbon and Primer kits, read 2026-12-22).
- [required] Every fill, stroke, padding and height is bound (figma-standard rules 28 and 29). The divider binds a border token: Cloudscape `border/divider/default`, Primer `borderColor/default`.
- [required] Text and focus meet contrast against the header's fill in every mode (figma-standard rule 32).
- [required] Every utility meets the target size (figma-standard rule 26).

**Check**
- *Script:* figma-components-audit runs the rules cited above on the header and footer sets.
- *Judgement:* does the dark header's focus state show against its own fill?

**Sources.** The Carbon, Atlassian, Cloudscape, USWDS, Primer, Elastic and PatternFly kits, read 2026-12-22. Atlassian's kit draws top nav parts but no header set. The Material 3 kit was not read. Fluent 2 and Codex draw none.

## Alignment with code

**Structure**
- [strong] Code splits the header into a bar and its parts. Carbon ships `Header`, `HeaderName`, `HeaderNavigation`, `HeaderGlobalBar` and `HeaderGlobalAction`. Elastic ships `EuiHeader`, `EuiHeaderSection`, `EuiHeaderSectionItem` and `EuiHeaderLogo`. Primer ships `Header`, `Header.Item` and `Header.Link` ([Elastic header](https://eui.elastic.co/docs/components/layout/header/), [Primer Header docs](https://github.com/primer/react/blob/main/packages/react/src/Header/Header.docs.json)).
- [moderate] Cloudscape ships one `TopNavigation` taking `identity`, `search` and `utilities` as data, not children ([Cloudscape top navigation interfaces](https://github.com/cloudscape-design/components/blob/main/src/top-navigation/interfaces.ts)). Its kit draws one set to match.

**Mapping**
- [required] Each Figma property maps to one prop or slot, recorded once (code-standard rule 9; [figma-handoff: *Variants to attributes*](../../code/figma-handoff.md#variants-to-attributes)):

  | Figma | Code |
  |---|---|
  | Product name text | `HeaderName` children, `identity.title` |
  | Logo | `EuiHeaderLogo`, `identity.logo` |
  | Region booleans | the child present or absent |
  | Theme | `theme` (Elastic), an inline theme zone (Carbon) |
  | Width axis | none: the layout responds to width |
  | Footer `size` | a modifier class (USWDS `usa-footer--big`) |

**States**
- [moderate] The browser sets hover and focus on each item. A prop sets current (`aria-current`, code-standard rule 64) and a panel's open state (`isSelected`, `aria-expanded`).
- [moderate] Code picks the collapsed form from the width it has. Cloudscape computes it; the kits draw only a wide and a narrow frame.

**Differences**
- [strong] Kits draw width as an axis; code has no width prop. Primer, Elastic, Cloudscape and USWDS draw it; their code responds to the space (sources above). A project records this as a deliberate difference (figma-standard rule 56).
- [weak] Carbon's code has no theme prop; its kit binds variables instead, and the zone sets the theme ([Carbon UI shell header style](https://carbondesignsystem.com/components/UI-shell-header/style/)).

**Check**
- *Script:* the component contract lists the header and footer sets beside the code's components; an axis with no prop shows in the parity report (design-code-parity).
- *Judgement:* does the narrow Figma frame match what code renders at that width?

**Sources.** Carbon, Elastic, Primer, Cloudscape and USWDS source and docs as linked; figma-standard rules 52 and 56.

## In code

**Element**
- [contested] Carbon, Cloudscape and USWDS render the `header` band themselves. GOV.UK, Elastic and Primer render a `div`, and the template supplies the `header`. Sources are in *Header*'s Build.
- [moderate] The footer band is a `footer`, rendered by the component (USWDS) or the template (GOV.UK).

**Props**
- [strong] The header takes an identity (name, logo, `href`), its navigation and its utilities, as children or data. Carbon, Elastic and Primer take children; Cloudscape takes `identity`, `search` and `utilities`.
- [moderate] Elastic takes `position` (`static`, `fixed`) and `theme` (`default`, `dark`) ([Elastic header source](https://github.com/elastic/eui/blob/main/packages/eui/src/components/header/header.tsx)). Cloudscape's utilities take `disableUtilityCollapse` and `disableTextCollapse`.

**Check**
- *Script:* the parity loop compares each variant with its frame (design-code-parity).
- *Judgement:* is there exactly one banner and one contentinfo on every page?

**Sources.** Carbon, Cloudscape, USWDS, GOV.UK, Elastic and Primer source as linked.
