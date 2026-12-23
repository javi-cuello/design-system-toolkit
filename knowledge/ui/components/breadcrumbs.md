# Breadcrumbs

Breadcrumbs show where a page sits in the site: a trail of links from the top level down to the page being read. This page owns breadcrumbs as a component, in design, in Figma and in code: when a site needs them, the current page, the trail on small screens, and sideways breadcrumbs. What spans components stays in the pattern pages: in-page navigation and back behaviour in [`../patterns/navigation.md`](../patterns/navigation.md#back-behaviour), navigation dropdowns in [menus](../patterns/menus.md#navigation-dropdowns), local navigation in [sidebars](../patterns/sidebars.md#navigation-sidebar). Related: [link](link.md), [tabs](tabs.md), [menus](../patterns/menus.md).

```kb-facts
{
  "kind": "breadcrumbs",
  "parts": [
    {"part": "navigation", "element": "nav", "role": "navigation", "name": ["aria-label", "aria-labelledby"], "aria": [], "pseudo": [], "keys": [], "focus": []},
    {"part": "list", "element": "ol", "role": "list", "name": [], "aria": [], "pseudo": [], "keys": [], "focus": []},
    {"part": "item", "element": "li", "role": "listitem", "name": [], "aria": [], "pseudo": [], "keys": [], "focus": []},
    {"part": "link", "element": "a[href]", "role": "link", "name": ["content"], "aria": [], "pseudo": [":hover", ":focus-visible"], "keys": [], "focus": ["self"]},
    {"part": "current", "element": "[aria-current=page]", "role": null, "name": ["content"], "aria": ["aria-current=page"], "pseudo": [], "keys": [], "focus": []}
  ],
  "sources": ["https://www.w3.org/WAI/ARIA/apg/patterns/breadcrumb/", "https://www.w3.org/TR/html-aam-1.0/"]
}
```

## Overview

**Use when / don't use**
- [moderate] A site three or more levels deep, where readers arrive deep from search or a link; never for history or the steps of a journey ([breadcrumbs](#breadcrumbs)).
- [required] One component, the trail: each level places the [link](link.md) component in its standalone look, and the trail adds the list, the separators and the current page (figma-standard rule 53).

**Anatomy**
- [strong] A labelled `nav` holding an ordered list; each item a link to a level, separated from the next, and the last the current page. The APG, Carbon (`isCurrentPage`, a `nav` labelled "Breadcrumb") and Primer (`selected`, labelled "Breadcrumbs") build it so ([APG breadcrumb](https://www.w3.org/WAI/ARIA/apg/patterns/breadcrumb/), [Carbon BreadcrumbItem source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/Breadcrumb/BreadcrumbItem.tsx), [Primer Breadcrumbs source](https://github.com/primer/react/blob/main/packages/react/src/Breadcrumbs/Breadcrumbs.tsx)).
- [required] The separator is decorative and directional: hidden from assistive technology (code-standard rule 18) and, where the project mirrors, mirrored in a right-to-left trail (figma-standard rule 50).
- [required] Each crumb is a target with a focus ring (WCAG 2.5.8 and 2.4.7; figma-standard rules 26 and 39).

## Breadcrumbs

**Use when / don't use**
- [moderate] Use on a site with three or more levels, where readers often arrive deep from search or a link.
- [moderate] They show **hierarchy, not history**: "Breadcrumbs are not intended to show the history of pages traversed during a session on the site" ([NN/g breadcrumbs, Laubheimer 2018](https://www.nngroup.com/articles/breadcrumbs/)). The Back button holds history.
- [moderate] Don't use them on a flat site of one or two levels, or to show progress through a form or a linear journey ([GOV.UK breadcrumbs](https://design-system.service.gov.uk/components/breadcrumbs/)); a step indicator does that.
- [moderate] They supplement global navigation and never replace it.

**How**
- [weak] Placed at the top of the page, below the global bar and before `main`, so the skip link passes them ([GOV.UK](https://design-system.service.gov.uk/components/breadcrumbs/)).
- [moderate] Start at home (or the section root of a tool), one link per level, separated by a `>` or `/` drawn as decoration.
- [contested] **The current page is last and not a link** ([NN/g](https://www.nngroup.com/articles/breadcrumbs/)), styled as plain text.
- [contested] **Small screens.** The trail stays one line and scrolls sideways, with the parent always in view; no level is hidden ([breadcrumbs on small screens](#breadcrumbs-on-small-screens) owns this).
- [weak] Labels match the target pages' titles exactly.

**Cases**
- A component's detail page is reached from a filtered list → the breadcrumb reads Home > Components > Button, never the filtered list; a `Back to results` link, if needed, is a separate control.
- A tool has only a list and its detail pages → no breadcrumb; a link back to the parent is enough ([Primer navigation](https://primer.style/product/ui-patterns/navigation/): one level deep, a parent link; deeper, a breadcrumb).
- The trail's last item is a link to the current page → render it as text with `aria-current="page"`; a self-link reloads the page and adds a dead tab stop.
- A five-level trail wraps to three lines at 360px → keep it on one line that scrolls, ending on the parent and the current page ([breadcrumbs on small screens](#breadcrumbs-on-small-screens)).

**Accessibility**
- [required] 1.3.1 (an ordered list inside a labelled `nav`, `Breadcrumb`); 2.4.4 Link Purpose; separators hidden from assistive technology. 2.4.8 Location (AAA) is what the trail serves beyond that.
- [required] Implementation: code-standard rule 64 (the current item), code-standard rule 1 (labelled landmark), code-standard rule 18 (decorative separators).

**Build**
- [strong] `nav aria-label="Breadcrumb"` holding an `ol`, before `main`; the last item carries `aria-current="page"`: a link in the APG ("The link to the current page has aria-current set to page"), or text, where the APG makes `aria-current` optional ("If the element representing the current page is not a link, aria-current is optional"); this page renders it as text, for the reload and dead tab stop above, and keeps the attribute, as code-standard rule 64 asks ([APG breadcrumb](https://www.w3.org/WAI/ARIA/apg/patterns/breadcrumb/); the snippet is [HTML semantics: *Navigation markup*](../../code/html-semantics.md#navigation-markup)).
- [strong] Separators are CSS (`li + li::before`), never list items or text in the markup, so a screen reader neither reads nor counts them.
- [contested] On small screens the same list scrolls on one line (`overflow-x: auto`, no wrapping); no `li` is hidden at any width ([breadcrumbs on small screens](#breadcrumbs-on-small-screens) has the build).
- [required] The trail is generated from the page tree, never hand-written per page, so its labels equal the pages' titles (code-standard rule 29).
- [required] No keyboard model of its own: links in the tab order (code-standard rule 21 for any script on them).

**Check**
- *Script:* could check the last item is not an `a[href]`, carries `aria-current`, that the trail sits in a labelled `nav` before `main`, and that it occupies one line at 320px.
- *Judgement:* does every level in the trail exist as a page the reader would want to visit?

**Sources:** NN/g and GOV.UK disagree on the current page: NN/g includes it as the unlinked last item; GOV.UK ends at the parent (it removed its advice to include the current page in June 2020). Where a trail includes it, code-standard rule 64 marks it with `aria-current`.

## Breadcrumbs on small screens

**Use when / don't use**
- [moderate] Use whenever a trail that fits one line on a wide screen would wrap at phone width. NN/g warns that breadcrumbs "can quickly wrap to multiple lines and eat up valuable space", and that shrinking them instead fails on touch, where targets must stay large ([NN/g breadcrumbs](https://www.nngroup.com/articles/breadcrumbs/)).
- [weak] Don't hide the trail on small screens. Friedman's point is that readers then "have to rely on global navigation every time they want to navigate" ([Smashing, breadcrumbs, Friedman 2022](https://www.smashingmagazine.com/2022/04/breadcrumbs-ux-design/)).
- [weak] Don't collapse the middle into an ellipsis, and don't keep only the first and last items. Friedman on an ellipsis trail: "we are cutting the breadcrumbs, making it more difficult for users to explore the full path." ([Smashing, breadcrumbs, Friedman 2022](https://www.smashingmagazine.com/2022/04/breadcrumbs-ux-design/))

**How**
- [contested] **One line that scrolls sideways.** Every level stays in place and the row scrolls. This is Friedman's compromise: "A good compromise is to keep all breadcrumbs on the same line but avoid multi-line wrapping." ([Smashing, breadcrumbs, Friedman 2022](https://www.smashingmagazine.com/2022/04/breadcrumbs-ux-design/)) He judges the scrolling version "compact and probably better than removing breadcrumbs altogether."
- [weak] **The parent is always in view.** "The parent of the current page should be visible at all times" (Friedman's checklist, [Smashing, breadcrumbs, Friedman 2022](https://www.smashingmagazine.com/2022/04/breadcrumbs-ux-design/)). The row starts scrolled to its end, so the parent and the current page show and the higher levels are a swipe away.
- [weak] **A part-cut item at the start edge** shows there is more to the left. Friedman's scrolling example adds a fade-out for the same reason.
- [weak] **Labels are not shortened.** A long label wraps inside its own item, or the row scrolls further. An ellipsis inside a crumb hides the word that tells two crumbs apart.

**Cases**
- Home > Components > Forms > Inputs > Text field doesn't fit at 360px → one scrolling row, scrolled to show `Inputs > Text field`. Home and Components are a swipe away.
- A build uses a `first and last` option, and the trail ends at the current page → the parent is the item it hides. Switch to the scrolling row.
- A design draws `Home > … > Text field` with a tappable ellipsis that expands the trail (Friedman's "breadcrumbs accordion", [Smashing, breadcrumbs, Friedman 2022](https://www.smashingmagazine.com/2022/04/breadcrumbs-ux-design/)) → the scrolling row does the same with no control and no script. Use it instead.
- A detail page's trail is just Home > Components → it fits. There is nothing to do.

**Accessibility**
- [required] 1.4.10 Reflow (the trail scrolls on its own; the page never does), 2.5.8 Target Size (crumbs keep their full size), and 2.4.11 Focus Not Obscured (a focused crumb scrolls into view); 2.4.8 Location (AAA) beyond them.
- [required] Implementation: code-standard rule 2 (the row is never reversed to show the end first; it is scrolled), code-standard rule 20.

**Build**
- [weak] The same `nav` and `ol` as [breadcrumbs](#breadcrumbs). Below the width where it fits, set `display: flex; flex-wrap: nowrap; overflow-x: auto` on the `ol`, and `white-space: nowrap` on each `li`. No `li` is ever `display: none` ([responsive: *Container queries*](../../code/responsive.md#container-queries)).
- [required] To start at the end, a one-line enhancement runs on load: `ol.lastElementChild.scrollIntoView({ block: 'nearest', inline: 'end' })`. It works in right-to-left trails too. Without it the row starts at Home and still scrolls (code-standard rule 20).
- [required] Never `flex-direction: row-reverse` to bring the end into view. It reverses the visual order against the DOM, and the tab key then moves backwards along the trail (code-standard rule 2).
- [moderate] Each link keeps the touch-target size ([responsive: *Touch targets*](../../code/responsive.md#touch-targets)). The scroll container needs no `tabindex`, because its links already take focus and the browser scrolls to them.

**Check**
- *Script:* could check at 320px that the trail is one line, that no `li` computes `display: none`, that the parent's link is inside the visible part of the row after load, and that the page itself does not scroll sideways.
- *Judgement:* is the hidden part of the row really one swipe away? Would the reader guess that it scrolls?

**Sources:** sources disagree. GOV.UK's breadcrumbs can "only show the first and last items on mobile devices" ([GOV.UK breadcrumbs](https://design-system.service.gov.uk/components/breadcrumbs/)). NN/g allows "a single breadcrumb pointing up a level" ([NN/g breadcrumbs](https://www.nngroup.com/articles/breadcrumbs/)) on mobile only. Friedman warns against cutting the trail and asks for the parent always in view. GOV.UK's trail ends at the parent, so its first-and-last option keeps the parent; a trail that ends at the current page would drop the parent with the same option, the one link a phone reader most needs. NN/g's single parent link keeps the parent but removes every higher level, while the scrolling row keeps them all with no extra control.

## Sideways breadcrumbs

**Use when / don't use**
- [weak] Use when readers often jump between sibling pages (the other members of a family of reference pages, say) and there is no side navigation on screen that already lists them. Friedman calls these "sideways breadcrumbs which provide quick access to the siblings of the current page", and says the pattern "significantly speeds up jumps between siblings" ([Smashing, breadcrumbs, Friedman 2022](https://www.smashingmagazine.com/2022/04/breadcrumbs-ux-design/)).
- [moderate] Don't use them where a side navigation already lists the siblings ([sidebars: navigation sidebar](../patterns/sidebars.md#navigation-sidebar)). NN/g reviewed a trail whose parent link was a dropdown of siblings and concluded "A better design would have a separate UI for the local navigation" ([NN/g breadcrumbs](https://www.nngroup.com/articles/breadcrumbs/)).
- [weak] Don't put a dropdown on every crumb by default. Friedman's caution ([Smashing, breadcrumbs, Friedman 2022](https://www.smashingmagazine.com/2022/04/breadcrumbs-ux-design/)): "Arrows everywhere! Designing a navigation within the parts of breadcrumbs can be a quite challenging task."

**How**
- [moderate] **Each crumb stays a link to its page.** A separate chevron button after it opens the list of that level's pages. A crumb is never turned into the trigger, which is the rule in [menus: navigation dropdowns](../patterns/menus.md#navigation-dropdowns) that a trigger does one thing. Friedman's checklist ([Smashing, breadcrumbs, Friedman 2022](https://www.smashingmagazine.com/2022/04/breadcrumbs-ux-design/)) also asks to "turn all breadcrumbs into links."
- [weak] **The chevron after a crumb lists that crumb's children,** which are the siblings of the next crumb. The chevron after the parent therefore lists the current page and its siblings, with the current page marked.
- [weak] **Add chevrons only on the levels where readers move sideways,** usually the parent. Friedman notes a missing chevron leaves the dropdown unclear, so every crumb that has one shows it.
- [moderate] The list opens on click, closes on Escape, on a click outside and when a link is chosen, and only one is open at a time, as in [menus: navigation dropdowns](../patterns/menus.md#navigation-dropdowns).

**Cases**
- A crumb "Inputs" both links to the Inputs page and opens a sibling list on hover → keep the link, and add a chevron button beside it that opens the list on click.
- A side navigation already lists every input, and the parent crumb gets a sibling dropdown too → drop the dropdown. Two lists of the same pages go out of step.
- On a phone the trail scrolls sideways and the open list is cut off by the row → make the list a popover, which draws above the scrolling row ([breadcrumbs on small screens](#breadcrumbs-on-small-screens)).
- Every crumb from Home down has a chevron → keep only the parent's. Higher levels belong to global navigation.

**Accessibility**
- [required] 2.1.1 Keyboard, 4.1.2 Name, Role, Value (the button's `aria-expanded`), 2.4.4 Link Purpose, 2.4.3 Focus Order (the list's links follow their button), 2.5.8 Target Size (the chevron is a target of its own, not a sliver of the link).
- [required] Implementation: code-standard rule 18 (the icon-only button is named), code-standard rule 19, code-standard rule 20, code-standard rule 64 (the current page in the list).

**Build**
- [strong] Use the APG's disclosure navigation pattern in its hybrid form, where each item holds "a top-level link and an associated disclosure button" ([APG disclosure navigation, hybrid](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/examples/disclosure-navigation-hybrid/)). Inside the crumb's `li` go the `a`, a `button type="button" aria-controls="…" aria-label="Pages in Inputs"` with an `aria-hidden` chevron, and the nested `ul` of links.
- [strong] Never `role="menu"`. The [APG disclosure navigation, hybrid](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/examples/disclosure-navigation-hybrid/) example "does not use the menu role because it does not provide the complex functionality that assistive technologies expect in a widget that has the menu role" ([accessibility: *Menus, menu buttons and toolbars*](../../code/accessibility.md#menus-menu-buttons-and-toolbars)).
- [required] Make the list `popover="auto"`, opened by the button's `popovertarget`, so Escape, light dismiss and one-open-at-a-time come with no script, and the button's expanded state is exposed by the browser ([HTML-AAM `popovertarget`](https://www.w3.org/TR/html-aam-1.0/#att-popovertarget)). The popover also draws in the top layer, above the trail's sideways scroll ([HTML semantics: *Disclosure, dialogs and popovers*](../../code/html-semantics.md#disclosure-dialogs-and-popovers)).
- [required] The list is generated from the same page tree as the trail (code-standard rule 29). The current page is marked in it with `aria-current="page"`, as code-standard rule 64 asks of every navigation that lists it.

**Check**
- *Script:* could check that each crumb with a chevron is still an `a[href]`, that the chevron is a separate `button` with a name and `aria-expanded`, that there is no `[role=menu]` in the trail, and that Escape closes the list and returns focus to the button.
- *Judgement:* do readers really move sideways at this level, or would the side navigation serve them?

**Sources:** NN/g and Friedman disagree. NN/g prefers a separate local navigation to a dropdown in the trail; Friedman calls sideways breadcrumbs "a quite surprising and useful discovery for your users." ([Smashing, breadcrumbs, Friedman 2022](https://www.smashingmagazine.com/2022/04/breadcrumbs-ux-design/)) Where a project uses sideways breadcrumbs, the separate chevron keeps NN/g's reading of the trail as links to places intact.

## In Figma

**Layers**
- [required] `Breadcrumbs` holds `Breadcrumbs item` parts, named for the family and the part's own name, in an `Items slot`: an item has a Current variant (figma-standard rules 9, 21 and 38).
- [required] Auto layout throughout; the item's layers are named for their role, `Separator` then `Label` (figma-standard rules 10 and 33).
- [contested] **How kits hold the items.** No kit read uses a slot. Cloudscape (`Parent count`, 1 to 7), Primer (`items`, 2 to 10) and USWDS (`depth`, 1 to 5) set the count by a variant axis. Carbon, Atlassian and Fluent place eight fixed item instances and hide the unused (the kits named, read 2026-12-22). figma-standard rule 38 departs: the items go in a slot.
- [required] The separator leads each item and is hidden on the first, as `li + li::before` places it in code ([breadcrumbs](#breadcrumbs)) (figma-standard rule 51).
- [contested] **Where kits draw the separator.** Atlassian leads each item with it and leaves it off the first. Carbon, Fluent and Cloudscape trail it inside the item, after the label. Primer (`_Breadcrumb-item / divider`) and USWDS draw it as a part of its own between items (the kits named, read 2026-12-22). figma-standard rule 51 places it where the project's stylesheet does.
- [required] Where the project mirrors, the separator glyph is a directional icon under figma-standard rule 50.

**Properties**
- [required] `Label` is a text property; the separator is an instance swap `Separator` with `Show separator` directly above it (figma-standard rules 5, 21 and 37). Neither maps to a prop on the item: the boolean draws on the first item what `li + li` leaves out by position ([Differences](#alignment-with-code)).
- [moderate] Atlassian (`iconBefore`, `iconAfter`) and Fluent (`Icon`) let an item show an icon beside its label, revealed by a boolean (the Atlassian and Fluent 2 kits, read 2026-12-22).
- [weak] A sideways chevron is a placed icon button after the label, revealed by a `Show` boolean and carrying its own accessible name ([sideways breadcrumbs](#sideways-breadcrumbs); figma-standard rules 21 and 40).

**Variants and states**
- [required] On the item, `Current` is a True/False variant, a bare word, before `State` (figma-standard rules 1 and 21).
- [contested] **Where kits put Current.** Primer draws it as its own `selected` axis and Carbon both as a `Current` axis and a `State=Current` value. Fluent (`States=Current`) and Cloudscape (`State=Current`, beside `Parent`) put it on the state axis; Atlassian's item draws none (the kits named, read 2026-12-22).
- [required] `State` on a linked item follows figma-standard rules 4, 31 and 39; the current item is text, so `Current=True` pairs only with Rest (figma-standard rule 2).
- [contested] No collapsed or overflow-menu variant where the project takes the side that the trail scrolls on one line ([breadcrumbs on small screens](#breadcrumbs-on-small-screens)). Carbon's and Fluent's kits draw an overflow item (`Type=Overflow`) and Atlassian's a `truncationWidth` (the kits named, read 2026-12-22); Primer's `overflow="menu"` and MUI's `maxItems` collapse it in code ([Primer Breadcrumbs source](https://github.com/primer/react/blob/main/packages/react/src/Breadcrumbs/Breadcrumbs.tsx), [MUI Breadcrumbs types](https://github.com/mui/material-ui/blob/master/packages/mui-material/src/Breadcrumbs/Breadcrumbs.d.ts)).
- [required] Sizes, where the trail has them, follow figma-standard rule 6; Carbon's Breadcrumb takes `sm` and `md` ([Carbon Breadcrumb source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/Breadcrumb/Breadcrumb.tsx)).
- [moderate] Carbon (`Size` Medium, Small) and Fluent (`Size` L, M, S) draw sizes on the item and the trail; Atlassian, Cloudscape, Primer and USWDS draw one (the kits named, read 2026-12-22).
- [weak] USWDS draws a separate `USA Breadcrumb.mobile` set, a single back link to the parent with an arrow (the USWDS kit, read 2026-12-22).

**Tokens**
- [required] Bindings follow figma-standard rules 24, 28 and 29; the label and separator take text-role and icon tokens by their layer.
- [required] Current and each state follow figma-standard rule 48.
- [required] Where the project has component tokens, they follow figma-standard rule 49 (`Component/Breadcrumbs/…`).
- [contested] USWDS (`@-component/breadcrumb/link-color`, `padding-x`, `font-size`), Cloudscape (`text/breadcrumb/current`) and Fluent (`Button/Container`) bind component tokens; Atlassian (`color/text/subtlest` on the separator) and Primer (`fgColor/muted`, `fgColor/default`) bind semantic ones (the kits named, read 2026-12-22).

**Check**
- *Script*: figma-components-audit runs the rules cited above on both sets.
- *Judgement*: at phone width, does the frame show the trail as one scrolling row ending on the parent and the current page?

**Sources.** The Carbon, Atlassian, Cloudscape, Fluent 2, Primer and USWDS kits, read 2026-12-22, for the items, the separator, Current, sizes and bindings. figma-standard rules 9 and 21 for the part's name; Primer, MUI and Carbon for the overflow and size props they ship. The separator's place in the item is figma-standard rule 51's: the set draws it where the stylesheet puts it.

## Alignment with code

**Structure**
- [strong] A trail and its items: Carbon's `Breadcrumb` and `BreadcrumbItem`, Primer's `Breadcrumbs` and `Breadcrumbs.Item`, React Aria's `Breadcrumbs` and `Breadcrumb` ([Carbon BreadcrumbItem source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/Breadcrumb/BreadcrumbItem.tsx), [Primer Breadcrumbs source](https://github.com/primer/react/blob/main/packages/react/src/Breadcrumbs/Breadcrumbs.tsx), [React Aria Breadcrumbs source](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria-components/src/Breadcrumbs.tsx)). MUI ships the trail alone, taking any links as children and wrapping each in an `li` ([MUI Breadcrumbs source](https://github.com/mui/material-ui/blob/master/packages/mui-material/src/Breadcrumbs/Breadcrumbs.js)).
- [moderate] The kits mirror the two: Carbon's connects `Breadcrumb` and `BreadcrumbItem` ([Carbon Breadcrumb.figma.ts](https://github.com/carbon-design-system/carbon/blob/main/packages/react/code-connect/Breadcrumb/Breadcrumb.figma.ts), [Carbon BreadcrumbItem.figma.ts](https://github.com/carbon-design-system/carbon/blob/main/packages/react/code-connect/Breadcrumb/BreadcrumbItem.figma.ts)), Primer's `Breadcrumbs` and `Breadcrumbs.Item`, though its trail sets the count by an `items` axis, 2 to 10, with fixed layers `1st parent` to `Current page`, where this page has an `Items slot` (the Primer kit, read 2026-12-22; [Primer Breadcrumbs.figma.tsx](https://github.com/primer/react/blob/main/packages/react/src/Breadcrumbs/Breadcrumbs.figma.tsx); [In Figma](#in-figma)).
- [weak] Carbon's item renders Carbon's own `Link` when it has an `href` ([Carbon BreadcrumbItem source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/Breadcrumb/BreadcrumbItem.tsx)), so the item's link states are the link's; see [link](link.md#alignment-with-code).
- [contested] Where the separator lives: Carbon and Primer draw it as each item's `::after`, hidden on the last ([Carbon breadcrumb styles](https://github.com/carbon-design-system/carbon/blob/main/packages/styles/scss/components/breadcrumb/_breadcrumb.scss), [Primer Breadcrumbs CSS](https://github.com/primer/react/blob/main/packages/react/src/Breadcrumbs/Breadcrumbs.module.css)); MUI inserts it as its own `li` with `aria-hidden` ([MUI Breadcrumbs source](https://github.com/mui/material-ui/blob/master/packages/mui-material/src/Breadcrumbs/Breadcrumbs.js)); this page leads each item with it, as `li + li::before` ([In Figma](#in-figma)). The kits split three ways too, Carbon's trailing it inside the item and Primer's drawing a part between items (*In Figma*).

**Mapping**
- [required] Each Figma axis maps to one attribute or prop, recorded once (code-standard rules 9 and 10; [figma-handoff: *Variants to attributes*](../../code/figma-handoff.md#variants-to-attributes)):

  | Figma | Code |
  |---|---|
  | `Items slot` | one `li` per level, generated from the page tree |
  | `Label` | the link text, the page's own title |
  | `Show separator`, `Separator` | `li + li::before`, never markup |
  | `Size` | `size` |
  | `Current=True` | text, no `href`, `aria-current="page"` |
  | `State=Hover`, `Press` | `:hover`, `:active`, set by the browser |
  | `State=Focus` | `:focus-visible` |
  | the sideways chevron | a `button` with `aria-expanded` ([sideways breadcrumbs](#sideways-breadcrumbs)) |

**States**
- [required] Hover, Press and Focus on a linked item are browser states (code-standard rule 9).
- [strong] Current is set by code: Carbon's `isCurrentPage` and Primer's `selected` on the item, each writing `aria-current="page"`, while React Aria derives it, marking the last item current ([Carbon BreadcrumbItem source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/Breadcrumb/BreadcrumbItem.tsx), [Primer Breadcrumbs source](https://github.com/primer/react/blob/main/packages/react/src/Breadcrumbs/Breadcrumbs.tsx), [React Aria Breadcrumbs source](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria-components/src/Breadcrumbs.tsx)).
- [moderate] Code cannot reach Current with Hover, Press or Focus: React Aria disables the current item, and Carbon renders it as text when it has no `href` (sources as above), so no frame pairs them (figma-standard rule 2).
- [required] An item is a link, so the browser can set `:visited` on it, and the set draws a Visited state only where the stylesheet styles `:visited` apart from Rest; otherwise code reaches a state no frame shows ([MDN `:visited`](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Selectors/:visited); figma-standard rule 51).
- [moderate] Carbon's code reaches a separator after the current item unless the trail sets `noTrailingSlash`, which its Code Connect sets whenever an item is Current ([Carbon Breadcrumb.figma.ts](https://github.com/carbon-design-system/carbon/blob/main/packages/react/code-connect/Breadcrumb/Breadcrumb.figma.ts)); a set draws that separator only where its code renders it (figma-standard rule 51).

**Differences**
- [strong] `Show separator` and `Separator` have no prop on the item in any code read here: Carbon and Primer draw the separator in CSS (sources above), and MUI takes one `separator` node on the trail ([MUI Breadcrumbs types](https://github.com/mui/material-ui/blob/master/packages/mui-material/src/Breadcrumbs/Breadcrumbs.d.ts)); neither Carbon's nor Primer's Code Connect reads a separator property ([Carbon BreadcrumbItem.figma.ts](https://github.com/carbon-design-system/carbon/blob/main/packages/react/code-connect/Breadcrumb/BreadcrumbItem.figma.ts), [Primer Breadcrumbs.figma.tsx](https://github.com/primer/react/blob/main/packages/react/src/Breadcrumbs/Breadcrumbs.figma.tsx)). The boolean is how a Figma item hides the separator the stylesheet omits on the first item, and the mapping row sends both to the stylesheet; on MUI, `Separator` maps to the trail's `separator`.
- [moderate] `Current` is a True/False variant on the item here, as in Carbon's kit (`Current`, or `State=Current`) and Primer's (`selected`) (Code Connect files as above); Fluent's and Cloudscape's kits draw it as a `State` value (read 2026-12-22), where React Aria takes it from the item's position; the mapping row writes it on the item either way.
- [contested] No overflow item: Carbon's and Fluent's kits draw `Type=Overflow`; Carbon's maps to a `BreadcrumbItem` holding an `OverflowMenu` ([Carbon BreadcrumbItem.figma.ts](https://github.com/carbon-design-system/carbon/blob/main/packages/react/code-connect/Breadcrumb/BreadcrumbItem.figma.ts)); a set draws none where the project takes the side that its trail scrolls ([In Figma](#in-figma)).
- [weak] No skeleton: Carbon's kit draws `State=Skeleton` on the item, which maps to a separate `BreadcrumbSkeleton` component (same source); a project that loads its trail late names its own here.

**Check**
- *Script*: the component contract lists every Figma axis and property of the trail and the item beside the props of each; a row in one with no partner in the other, and no line under *Differences*, is a finding (design-code-parity).
- *Judgement*: could a developer build the trail from the page tree, the current page and the browser's states alone, with the separator in the stylesheet?

**Sources.** Carbon, Primer, MUI and React Aria source, styles and Code Connect files as linked, read for the parts, the current item and where the separator lives; MDN for `:visited`. The separator leading each item is figma-standard rule 51's, drawn where the stylesheet puts it.

## In code

**Element**
- [required] A `nav` labelled `Breadcrumb` holding an `ol` of links, the current page as text with `aria-current="page"`; the component itself needs no script, code-standard rule 8's visual kind, and the one line that starts the row at its end is a page enhancement the trail works without (code-standard rules 8 and 20; [breadcrumbs](#breadcrumbs), [breadcrumbs on small screens](#breadcrumbs-on-small-screens)).

**Props**
- [strong] The trail takes its items, the `nav`'s label, a size and a separator: Carbon (`aria-label` defaulting to "Breadcrumb", `size`, `noTrailingSlash`), Primer (`variant`, `overflow`) and MUI (`separator`, `maxItems`) ([Carbon Breadcrumb source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/Breadcrumb/Breadcrumb.tsx), [Primer Breadcrumbs source](https://github.com/primer/react/blob/main/packages/react/src/Breadcrumbs/Breadcrumbs.tsx), [MUI Breadcrumbs types](https://github.com/mui/material-ui/blob/master/packages/mui-material/src/Breadcrumbs/Breadcrumbs.d.ts)).
- [moderate] An item takes its `href` and a current flag: Carbon's `isCurrentPage`, Primer's `selected`, each setting `aria-current="page"`.
- [contested] No collapse props (`overflow="menu"`, `maxItems`, `itemsBeforeCollapse`) where the project takes the side that the trail scrolls ([breadcrumbs on small screens](#breadcrumbs-on-small-screens)).

**Check**
- *Script*: the parity loop compares each item's variants with their frames (design-code-parity); the checks in each section above cover the trail.
- *Judgement*: does the trail's code take its labels from the pages, never from the design's sample text?

**Sources.** Carbon, Primer and MUI for the props; the APG for the current item; this page's sections above for what a scrolling trail leaves out.
