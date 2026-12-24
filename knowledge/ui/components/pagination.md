# Pagination

Pagination is the pager under a paged list: a labelled navigation of page links, the current page marked, Previous and Next, an ellipsis for each skipped run, and, on a data table, a page size select and range text. This page owns the pager as a component, in design, in Figma and in code: its parts, which numbers it shows, its page size select, its range text and jump field. What spans components stays in the [pagination pattern](../patterns/pagination.md): choosing pagination, load more or infinite scroll ([choosing](../patterns/pagination.md#choosing-pagination-load-more-or-infinite-scroll)), how many items a page shows ([page size](../patterns/pagination.md#page-size-and-items-per-page)), the range and total near the list, and paging with filters, sort and the address ([paging with filters](../patterns/pagination.md#paging-with-filters-sort-and-the-address)). A table's own pager is in [tables: pagination or load more](../patterns/tables.md#pagination-or-load-more). Related: [link](link.md), [breadcrumbs](breadcrumbs.md), [select](select.md), [number input](number-input.md).

```kb-facts
{
  "kind": "pagination",
  "parts": [
    {"part": "navigation", "element": "nav", "role": "navigation", "name": ["aria-label", "aria-labelledby"], "aria": [], "pseudo": [], "keys": [], "focus": []},
    {"part": "list", "element": "ul", "role": "list", "name": [], "aria": [], "pseudo": [], "keys": [], "focus": []},
    {"part": "item", "element": "li", "role": "listitem", "name": [], "aria": [], "pseudo": [], "keys": [], "focus": []},
    {"part": "page", "element": "a[href]", "role": "link", "name": ["content", "aria-label"], "aria": [], "pseudo": [":hover", ":active", ":focus-visible"], "keys": ["Enter"], "focus": ["self"]},
    {"part": "current", "element": "a[href][aria-current=page]", "role": "link", "name": ["content", "aria-label"], "aria": ["aria-current=page"], "pseudo": [":hover", ":active", ":focus-visible"], "keys": ["Enter"], "focus": ["self"]},
    {"part": "previous", "element": "a[href][rel=prev]", "role": "link", "name": ["content", "aria-label"], "aria": [], "pseudo": [":hover", ":active", ":focus-visible"], "keys": ["Enter"], "focus": ["self"]},
    {"part": "next", "element": "a[href][rel=next]", "role": "link", "name": ["content", "aria-label"], "aria": [], "pseudo": [":hover", ":active", ":focus-visible"], "keys": ["Enter"], "focus": ["self"]},
    {"part": "ellipsis", "element": "li", "role": "listitem", "name": [], "aria": [], "pseudo": [], "keys": [], "focus": []},
    {"part": "page-size", "element": "select", "role": "combobox", "name": ["label"], "aria": [], "pseudo": [":hover", ":focus-visible"], "keys": ["Enter", "Space", "ArrowDown", "ArrowUp", "Home", "End", "Printable", "Tab", "Escape"], "focus": ["self"]},
    {"part": "range", "element": null, "role": "status", "name": [], "aria": [], "pseudo": [], "keys": [], "focus": []}
  ],
  "sources": ["https://github.com/alphagov/govuk-frontend/blob/main/packages/govuk-frontend/src/govuk/components/pagination/template.njk", "https://www.w3.org/WAI/ARIA/apg/patterns/landmarks/", "https://www.w3.org/TR/wai-aria-1.2/#aria-current", "https://www.w3.org/TR/html-aam-1.0/"]
}
```

## Overview

**Use when / don't use**
- [moderate] A list paged by the reader's choice, where each page has an address; whether to page at all, load more or scroll is the pattern's ([choosing pagination, load more or infinite scroll](../patterns/pagination.md#choosing-pagination-load-more-or-infinite-scroll)).
- [moderate] Never for the steps of a journey such as a form: that is a Continue button and a Back link ([forms](../patterns/forms.md#form-structure); [Carbon pagination](https://carbondesignsystem.com/components/pagination/usage/), [GOV.UK pagination](https://design-system.service.gov.uk/components/pagination/)).

**Anatomy**
- [strong] A labelled `nav` holding a list of page links, the current one marked with `aria-current="page"`, Previous and Next at the ends, and an ellipsis standing for each skipped run. GOV.UK, USWDS, Primer, MUI and Atlassian build it so ([GOV.UK template](https://github.com/alphagov/govuk-frontend/blob/main/packages/govuk-frontend/src/govuk/components/pagination/template.njk), [USWDS template](https://github.com/uswds/uswds/blob/develop/packages/usa-pagination/src/usa-pagination.twig), [Primer source](https://github.com/primer/react/blob/main/packages/react/src/Pagination/Pagination.tsx), [MUI source](https://github.com/mui/material-ui/blob/master/packages/mui-material/src/Pagination/Pagination.js), [Atlassian types](https://unpkg.com/@atlaskit/pagination@17.3.6/dist/types/types.d.ts)).
- [contested] **Carbon's table pager is another shape.** Its `Pagination` is a `div`, not a landmark: a page size select labelled `Items per page:`, range text (`1–10 of 103 items`), a select of pages, and Previous and Next as icon buttons; its `PaginationNav` is the `nav` of numbered buttons ([Carbon Pagination source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/Pagination/Pagination.tsx), [Carbon PaginationNav source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/PaginationNav/PaginationNav.tsx)). The systems in the item above take the `nav` for every pager; a data table's page size select and range text are [page size select](#page-size-select) and [range text and jump to page](#range-text-and-jump-to-page).
- [required] Each page link, Previous and Next is a target with a visible focus ring (WCAG 2.5.8 and 2.4.7; figma-standard rules 26 and 39).

## Pagination anatomy

**Use when / don't use**
- [weak] **Numbered pager** (Previous, page numbers, Next) for pages of similar items: search results, logs, queues ([GOV.UK pagination](https://design-system.service.gov.uk/components/pagination/), its list style).
- [weak] **Previous and Next only, labelled with the neighbour's title** for a short run of related pages read in order, such as a guide split into parts (GOV.UK's block style).
- [weak] Don't show a pager when there is only one page (GOV.UK).

**How**
- [weak] **Order:** Previous, numbers, Next, left to right in reading order (GOV.UK); what Previous and Next do at the ends is *At the ends, absent or disabled*, below.
- [contested] **At the ends, absent or disabled.** GOV.UK and USWDS leave Previous out on the first page and Next on the last ([GOV.UK template](https://github.com/alphagov/govuk-frontend/blob/main/packages/govuk-frontend/src/govuk/components/pagination/template.njk), [USWDS template](https://github.com/uswds/uswds/blob/develop/packages/usa-pagination/src/usa-pagination.twig)); Primer keeps them as `aria-disabled` text, and MUI, Carbon, Polaris and Atlassian disable the button ([Primer source](https://github.com/primer/react/blob/main/packages/react/src/Pagination/Pagination.tsx), [MUI usePagination](https://github.com/mui/material-ui/blob/master/packages/mui-material/src/usePagination/usePagination.js), [Carbon Pagination source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/Pagination/Pagination.tsx), [Polaris source](https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/Pagination/Pagination.tsx)).
- [moderate] **Which numbers:** always the first and last page, the current page and at least one either side; an ellipsis stands for each skipped run (`1 … 4 [5] 6 … 20`). On a small screen GOV.UK keeps first, previous, current, next and last; Atlassian caps at seven slots including ellipses on small screens and 14 on large ([Atlassian pagination](https://atlassian.design/components/pagination/usage)); Primer defaults to one page at each end and two around the current ([Primer pagination](https://primer.style/product/components/pagination/)).
- [weak] **The ellipsis is not a control.** Atlassian: it cannot be selected; the reader picks a nearby number. A reader who must reach page 37 of 80 directly gets a jump field (*Range text and jump to page* below).
- [required] **Current page:** marked by more than colour (filled background or a heavy underline plus weight), and not looking like hover (WCAG 1.4.1).
- [required] **Fixed width:** the pager keeps one width as the reader pages, so Next does not slide under the pointer when the numbers change length (design-standard rule 2). Reserve room for the widest arrangement, or keep Previous and Next at the ends with the numbers centred between them.
- [weak] **Placement:** under the list, where the reader finishes it; for a long table, also above it, the same pager twice, never two different ones. Carbon fixes its table pager directly under the table with no gap ([Carbon pagination](https://carbondesignsystem.com/components/pagination/usage/)).
- [weak] **Labels:** `Previous` and `Next` as words beside the arrows; an arrow alone is a guess at small sizes.

**Cases**
- Page 7 of 7 shows a live Next that reloads page 7 → remove it, as GOV.UK does, or disable it, as Primer does.
- Going from page 9 to page 10 moves Next 12px right and the reader's second click lands on "10" → keep the pager's width stable (design-standard rule 2).
- A pager shows 1–20 as twenty links → first, last, current and one either side with ellipses; twenty links wrap and bury the current page.
- A guide in four parts uses numbers 1–4 → Previous and Next labelled with the neighbouring part's title; numbers say nothing about what is on the next page.
- The ellipsis is a button that opens a menu of hidden pages → keep it inert and give a jump field if direct access matters.

**Accessibility**
- [required] 1.4.1 Use of Color (current page not by colour alone), 2.4.4 Link Purpose (each number's name says "Page 3"), 2.5.8 Target Size (numbers are at least 24px targets, larger on touch), 1.4.10 Reflow (the pager fits 320px without scrolling), 2.4.7 Focus Visible. In Figma: figma-standard rule 26 (targets), figma-standard rule 31 (current, hover and focus draw differently), figma-standard rule 32.

**Build**
- [moderate] *Elements:* `<nav aria-label="Pagination">` holding a `ul` of `li > a`; the ellipsis an `li` with the character and no link; `rel="prev"` and `rel="next"` on the neighbours (GOV.UK's markup).
- [moderate] *ARIA and keyboard:* no composite widget, so no arrow-key model: each link is a Tab stop and Enter follows it. Each number carries a name ("Page 3") through visible text plus a visually hidden prefix or `aria-label` (GOV.UK, Atlassian).
- [required] *States:* `aria-current="page"` on exactly one link ([MDN aria-current](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-current): "Only mark one element in a set of elements as current").
- [contested] *Ends:* Previous on the first page and Next on the last are left out or disabled, the two sides of *At the ends, absent or disabled*, above.
- [required] *Rules:* code-standard rule 64 (current page), code-standard rule 20 (links, not buttons that call script), code-standard rule 21 (modified clicks open a page in a new tab), code-standard rule 18 (an arrow-only control is named), code-standard rule 12 (no pager renders for one page).
- [weak] *Detail:* [code: navigation markup](../../code/html-semantics.md#navigation-markup), [code: links and buttons](../../code/html-semantics.md#links-and-buttons), [code: keyboard access and modified clicks](../../code/accessibility.md#keyboard-access-and-modified-clicks).

**Check**
- *Script:* could assert one `aria-current` per pager, no live Previous on page 1 and no live Next on the last (absent or disabled), every page control an `a[href]`, no pager when there is one page, the pager's bounding box the same on page 1 and page 9, and its height one row at 320px.
- *Judgement:* Does the reader need to reach arbitrary pages (numbers) or only the next one (Previous and Next)?

**Sources:** GOV.UK, Atlassian, Primer, Carbon and MDN as linked. They differ on how many numbers to show (Atlassian up to 14, Primer five around and two at the ends, GOV.UK at least one either side); GOV.UK's minimum is the floor, and the others show more.

## Page size select

**Use when / don't use**
- [weak] A **page-size selector** on data tables where some readers scan many rows (Carbon puts one in its table pager, [Carbon pagination](https://carbondesignsystem.com/components/pagination/usage/)). Whether a list needs one at all, and its default size, are the pattern's ([page size and items per page](../patterns/pagination.md#page-size-and-items-per-page)).
- [weak] Don't offer a menu of near choices (10, 20, 30, 40): NN/g calls it overkill ([NN/g, View All](https://www.nngroup.com/articles/item-list-view-all/)).

**How**
- [weak] If a selector exists, two or three choices that differ substantially (NN/g's example: 10 and 50; close choices are no better than Next ([NN/g, View All](https://www.nngroup.com/articles/item-list-view-all/))).
- [weak] On a small screen the selector may go (Carbon drops it at the small breakpoint) while range, total, Previous and Next stay.

**Cases**
- A findings table offers 10, 25, 50, 75 and 100 → 25 and 100; the middle choices add reading, not value.

**Accessibility**
- [required] 1.3.1 (the selector is a labelled control: `Rows per page`), 3.2.2 On Input (changing the size updates the list without moving focus or context).

**Build**
- [moderate] *Elements:* a native `select` with a visible `label`, inside the same GET form as the list's filters, so it works without script.
- [required] *ARIA and keyboard:* native select keyboard (code-standard rule 8); no APG pattern needed.
- [weak] *States:* the selected size is the select's `selected` option and a query parameter.
- [required] *Rules:* code-standard rule 20 (a GET form), code-standard rule 14 (focus stays on the select after the list swaps), code-standard rule 16 (the native select follows the theme).
- [weak] *Detail:* [code: search and filter forms](../../code/html-semantics.md#search-and-filter-forms), [select](select.md).

**Check**
- *Script:* could assert the select has a visible label, offers no more than three sizes, and that focus is still on it after the list redraws.
- *Judgement:* Do the choices differ enough that a reader would pick one over paging on?

**Sources:** NN/g and Carbon as linked; where they differ on having a selector at all is the pattern's ([page size and items per page](../patterns/pagination.md#page-size-and-items-per-page)).

## Range text and jump to page

**Use when / don't use**
- [weak] A **jump to page** field or select only when readers have a reason to reach a page by number: very long lists sorted by something meaningful (date, name).
- [weak] Range text in the pager on a data table, as Carbon's shows the item range and the page count beside its selects ([Carbon pagination](https://carbondesignsystem.com/components/pagination/usage/)); the range and total near the list, and an unknown total, are the pattern's ([range and total](../patterns/pagination.md#range-and-total)).

**How**
- [weak] Jump to page is a small number field with a Go button, accepting only 1 to the last page, with an error that says the range; or a select of pages when there are fewer than about 50.
- [weak] **In-pager range:** Carbon writes the range as `1–10 of 103 items`, or `1–10 items` when the total is unknown, and the page position as `of 11 pages` beside its page select ([Carbon Pagination source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/Pagination/Pagination.tsx)).

**Cases**
- A 300-page audit log sorted by date → jump to page is less useful than a date filter; offer the filter.

**Accessibility**
- [required] 3.3.1 and 3.3.3 (a jump field's error says the valid range), 4.1.3 (a range updated in place is announced).

**Build**
- [moderate] *Elements:* jump to page a `form method="get"` with `input type="number" min="1" max="N"` and a submit button.
- [weak] *ARIA and keyboard:* range text that updates without a reload sits in a polite live region; Carbon's `PaginationNav` announces the page position in one (`aria-live="polite"`, [Carbon PaginationNav source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/PaginationNav/PaginationNav.tsx)).
- [required] *Rules:* code-standard rule 20 (the jump is a GET form), code-standard rule 15 (the count is a description, not part of a control's name).
- [weak] *Detail:* [code: form errors and validation](../../code/html-semantics.md#form-errors-and-validation), [number input](number-input.md).

**Check**
- *Script:* could assert a jump beyond the last page is refused with a message.
- *Judgement:* Would a filter serve better than jumping by number?

**Sources:** Carbon as linked.

## In Figma

**Layers**
- [required] `Pagination` holds `Pagination item` parts in an `Items slot`, with Previous and Next at its ends; each part is named for the family and its own name, and its layers for their role (figma-standard rules 9, 10 and 38).
- [required] Auto layout throughout, so the pager hugs its items and keeps the width the [anatomy](#pagination-anatomy) fixes (figma-standard rule 33; design-standard rule 2).
- [weak] The ellipsis is its own part, `Pagination ellipsis`, with no `State` axis: it is not a control ([pagination anatomy](#pagination-anatomy); figma-standard rule 2).
- [contested] **How kits hold the numbers.** Primer's kit nests a `Pages` instance whose `PageCount` and `CurrentPage` axes run 1 to 10 ([Primer Pagination.figma.tsx](https://github.com/primer/react/blob/main/packages/react/src/Pagination/Pagination.figma.tsx)); figma-standard rule 38 departs: the items go in a slot.

**Properties**
- [required] The page number is a text property, `Label`, on the item (figma-standard rules 21 and 37).
- [weak] Previous and Next are revealed by booleans, each directly above what it reveals (figma-standard rule 5), so a frame can show the first and last page without them ([pagination anatomy](#pagination-anatomy)).
- [weak] Primer's kit has a `showPages` boolean that hides the numbers, leaving Previous and Next ([Primer Pagination.figma.tsx](https://github.com/primer/react/blob/main/packages/react/src/Pagination/Pagination.figma.tsx)).

**Variants and states**
- [required] On the item, `Current` is a True/False variant before `State` (figma-standard rules 1 and 21).
- [required] `State` follows figma-standard rules 4, 31 and 39; the current page stays a link in GOV.UK's markup, so `Current=True` pairs with Focus, Hover and Press as well as Rest ([GOV.UK template](https://github.com/alphagov/govuk-frontend/blob/main/packages/govuk-frontend/src/govuk/components/pagination/template.njk); figma-standard rule 2).
- [contested] **A Disabled variant on Previous and Next.** A pager that disables them at the ends draws one; a pager that leaves them out needs none (*At the ends, absent or disabled*, above).
- [required] Sizes follow figma-standard rule 6; Carbon's Code Connect maps a `Size` axis of Large, Medium and Small to `lg`, `md` and `sm` ([Carbon Pagination.figma.ts](https://github.com/carbon-design-system/carbon/blob/main/packages/react/code-connect/Pagination/Pagination.figma.ts)).

**Tokens**
- [required] The label, arrows and current fill take tokens by their layer's role, every value bound (figma-standard rules 24, 28 and 29).
- [required] The Current, Hover, Press and Focus variants each bind their own state's tokens (figma-standard rule 48), and component tokens, where the project has them, are `Component/Pagination/…` (figma-standard rule 49).

**Check**
- *Script*: figma-components-audit runs the rules cited above on the set.
- *Judgement*: at 320px, does a frame show the short arrangement (first, previous, current, next, last) at the same width as the long one?

**Sources.** Primer's and Carbon's Code Connect files as linked, read 2026-12-24, for the numbers, `showPages` and `Size`; GOV.UK's template for the current page staying a link. No kit was opened in Figma for this page: the GOV.UK, Carbon, Primer and Atlassian kits' layers, item variants and bindings are not checked.

## Alignment with code

**Structure**
- [strong] One component whose items are generated from a page count and the current page, never authored one by one: GOV.UK (`items`), Primer (`pageCount`, `currentPage`), MUI (`count`, `page`, with `PaginationItem` for each) and Atlassian (`pages`, `selectedIndex`) ([GOV.UK template](https://github.com/alphagov/govuk-frontend/blob/main/packages/govuk-frontend/src/govuk/components/pagination/template.njk), [Primer source](https://github.com/primer/react/blob/main/packages/react/src/Pagination/Pagination.tsx), [MUI PaginationItem source](https://github.com/mui/material-ui/blob/master/packages/mui-material/src/PaginationItem/PaginationItem.js), [Atlassian types](https://unpkg.com/@atlaskit/pagination@17.3.6/dist/types/types.d.ts)).
- [contested] **Links or buttons.** GOV.UK, Primer and USWDS (by default) render each page as a link with an `href` ([USWDS page item](https://github.com/uswds/uswds/blob/develop/packages/usa-pagination/src/includes/_pagination-button.twig)); MUI's item is a button unless given a link component, and Atlassian's and Carbon's `PaginationNav` are buttons (sources as above); code-standard rule 20 departs from the button side, since a link pages with no script.

**Mapping**
- [required] Each Figma axis maps to one attribute or prop, recorded once (code-standard rules 9 and 10; [figma-handoff: *Variants to attributes*](../../code/figma-handoff.md#variants-to-attributes)):

  | Figma | Code |
  |---|---|
  | `Items slot` | one `li` per page shown, generated from the page count and current page |
  | `Label` | the page number, named `Page 3` by `aria-label` or hidden text |
  | `Current=True` | `aria-current="page"` on that link |
  | Previous and Next booleans | left out, or disabled, where no neighbouring page exists |
  | `Pagination ellipsis` | an `li` holding the character, no link |
  | `State=Hover`, `Press` | `:hover`, `:active`, set by the browser |
  | `State=Focus` | `:focus-visible` |
  | `Size` | `size` |

**States**
- [required] Hover, Press and Focus are browser states (code-standard rule 9).
- [strong] Current is set by code from the current page, each writing `aria-current="page"`: GOV.UK's `current`, Primer's `currentPage`, MUI's `page` and Atlassian's `selectedIndex` (sources as above).
- [weak] After a page change in place, MUI moves focus back to the current page, the one system read that says; a pager of links reloads, and the new page's focus starts at the top (MUI source as above; [pagination anatomy](#pagination-anatomy)).

**Differences**
- [moderate] Primer's kit sets the count and current page as axes of 1 to 10, where its code takes any count; this page's slot holds any number (Primer Code Connect as above, [In Figma](#in-figma)).
- [moderate] Carbon's Code Connect reads only `Size`, and its example hard-codes the page sizes, range text and labels ([Carbon Pagination.figma.ts](https://github.com/carbon-design-system/carbon/blob/main/packages/react/code-connect/Pagination/Pagination.figma.ts)); the page size choices and range text are props, not Figma properties, here too.
- [contested] Previous and Next as booleans in Figma, where GOV.UK and USWDS derive them from the position and the others disable them (*At the ends, absent or disabled*, above).

**Check**
- *Script*: the component contract lists every Figma axis and property beside the props; a row in one with no partner in the other, and no line under *Differences*, is a finding (design-code-parity).
- *Judgement*: could a developer build the pager from the page count, the current page and an address builder alone?

**Sources.** GOV.UK, USWDS, Primer, MUI, Carbon and Atlassian source and Code Connect files as linked, read 2026-12-24, for the items, the elements, the current page and the ends.

## In code

**Element**
- [required] A `nav` with an `aria-label` holding a `ul` of links, the current one carrying `aria-current="page"`; the component needs no script, code-standard rule 8's visual kind (code-standard rules 8, 20 and 64; [pagination anatomy](#pagination-anatomy)).

**Props**
- [strong] The pager takes a page count, the current page and a way to build each page's address: GOV.UK (`items[].href`, `previous.href`, `next.href`), Primer (`pageCount`, `currentPage`, `hrefBuilder`), MUI (`count`, `page`, `renderItem`) and Atlassian (`pages`, `selectedIndex`) (sources as above).
- [moderate] How many numbers show is set by counts at the ends and around the current page: Primer (`marginPageCount` 1, `surroundingPageCount` 2), MUI (`boundaryCount` 1, `siblingCount` 1) and Atlassian (`max` 7) ([Primer model](https://github.com/primer/react/blob/main/packages/react/src/Pagination/model.tsx), [MUI usePagination](https://github.com/mui/material-ui/blob/master/packages/mui-material/src/usePagination/usePagination.js)).
- [strong] The `nav`'s label and the items' names are props: GOV.UK (`landmarkLabel`, defaulting to `Pagination`; `visuallyHiddenText`), Atlassian (`label`, `pageLabel`, `previousLabel`, `nextLabel`), Polaris (`accessibilityLabel`, `accessibilityLabels`) and MUI (`getItemAriaLabel`) ([Polaris source](https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/Pagination/Pagination.tsx)).
- [weak] On a data table, Carbon's table pager takes `pageSizes`, `pageSize`, `totalItems`, `pagesUnknown`, `itemsPerPageText` and `itemRangeText` ([Carbon Pagination source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/Pagination/Pagination.tsx)).
- [weak] Polaris ships Previous and Next only (`hasPrevious`, `hasNext`, `previousURL`, `nextURL`), the shape of the *Previous and Next only* pager above (Polaris source as above).

**Check**
- *Script*: the parity loop compares the item's variants with their frames (design-code-parity); the checks in each section above cover the pager.
- *Judgement*: does the pager take its count from the data, and its addresses from the list's own query, never from the design's sample numbers?

**Sources.** GOV.UK, Primer, MUI, Atlassian, Polaris and Carbon source as linked, read 2026-12-24. React Spectrum and React Aria ship no pagination component (their packages searched, 2026-12-24); Material 3 not checked.
