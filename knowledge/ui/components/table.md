# Table

A table shows records in rows against the same attributes in columns, read with assistive technology as a grid of cells each announced with its headers: Carbon's DataTable, Primer's DataTable and Table, Atlassian's DynamicTable, GOV.UK's table, Polaris's IndexTable. This page owns the table as a component, in design, in Figma and in code: its parts, the caption and header cells, the sortable column header, the row selection checkboxes, the scroll region, sticky headers, density, cell text, and hover and stripes. What spans components stays in [tables](../patterns/tables.md): whether data is a table, a list or cards, which columns earn a place and in what order, widths, alignment of figures, cell content, row actions, bulk actions, pagination, empty and loading states, small screens, truncation and collection preferences. A table people move through cell by cell, edit in place or manage the columns of is a grid, which is [data grid](../patterns/data-grid.md); the HTML a table needs is [HTML semantics: *Tables for data*](../../code/html-semantics.md#tables-for-data) and [*Table behaviour*](../../code/html-semantics.md#table-behaviour), which this page applies. Related: [checkbox](checkbox.md), [button](button.md), [description list](description-list.md).

```kb-facts
{
  "kind": "table",
  "parts": [
    { "part": "table", "element": "table", "role": "table", "name": ["caption", "aria-labelledby", "aria-label"], "aria": ["aria-describedby"], "pseudo": [], "keys": [], "focus": [] },
    { "part": "caption", "element": "caption", "role": "caption", "name": [], "aria": [], "pseudo": [], "keys": [], "focus": [] },
    { "part": "header row group", "element": "thead", "role": "rowgroup", "name": [], "aria": [], "pseudo": [], "keys": [], "focus": [] },
    { "part": "body row group", "element": "tbody", "role": "rowgroup", "name": [], "aria": [], "pseudo": [], "keys": [], "focus": [] },
    { "part": "row", "element": "tr", "role": "row", "name": [], "aria": [], "pseudo": [":hover", ":has(:checked)", ":nth-child(even)"], "keys": [], "focus": [] },
    { "part": "column header", "element": "th[scope=col]", "role": "columnheader", "name": ["content"], "aria": ["aria-sort"], "pseudo": [], "keys": [], "focus": [] },
    { "part": "sort button", "element": "button", "role": "button", "name": ["content"], "aria": ["aria-describedby"], "pseudo": [":hover", ":focus-visible"], "keys": ["Enter", "Space"], "focus": ["self"] },
    { "part": "row header", "element": "th[scope=row]", "role": "rowheader", "name": ["content"], "aria": [], "pseudo": [], "keys": [], "focus": [] },
    { "part": "cell", "element": "td", "role": "cell", "name": [], "aria": [], "pseudo": [], "keys": [], "focus": [] },
    { "part": "row checkbox", "element": "input[type=checkbox]", "role": "checkbox", "name": ["aria-labelledby", "aria-label", "label"], "aria": [], "pseudo": [":checked", ":focus-visible"], "keys": ["Space"], "focus": ["self"] },
    { "part": "select-all checkbox", "element": "input[type=checkbox]", "role": "checkbox", "name": ["aria-label", "label"], "aria": [], "pseudo": [":checked", ":indeterminate", ":focus-visible"], "keys": ["Space"], "focus": ["self"] },
    { "part": "scroll region", "element": "div", "role": "region", "name": ["aria-labelledby", "aria-label"], "aria": [], "pseudo": [":focus-visible"], "keys": ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"], "focus": ["self"] }
  ],
  "sources": ["https://html.spec.whatwg.org/multipage/tables.html", "https://www.w3.org/WAI/tutorials/tables/", "https://www.w3.org/WAI/ARIA/apg/patterns/table/", "https://www.w3.org/WAI/ARIA/apg/patterns/table/examples/sortable-table/", "https://www.w3.org/TR/wai-aria-1.2/#aria-sort", "https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/th", "https://adrianroselli.com/2020/11/under-engineered-responsive-tables.html"]
}
```

## Overview

**Use when / don't use**
- [required] A table holds data with more than one dimension: HTML's `table` "represents data with more than one dimension, in the form of a table" ([WHATWG, the `table` element](https://html.spec.whatwg.org/multipage/tables.html#the-table-element); WCAG 1.3.1). Whether the data is a table at all, or a list, cards or a description list, is [tables: *Table, list or cards*](../patterns/tables.md#table-list-or-cards).
- [strong] A table is static, and its only tab stops are the controls inside it (sort buttons, checkboxes, links). The APG: a table "is a static tabular structure containing one or more rows", and "authors are strongly encouraged to use a native HTML table element whenever possible" ([APG table](https://www.w3.org/WAI/ARIA/apg/patterns/table/)).
- [strong] Don't use a table where people move cell by cell, edit cells or select ranges: that is a grid, which "is used to make an interactive widget that has a tabular structure" ([APG table](https://www.w3.org/WAI/ARIA/apg/patterns/table/)). The threshold is [data grid: *Table or data grid*](../patterns/data-grid.md#table-or-data-grid), and the grid's roles are [data grid: *Roles*](../patterns/data-grid.md#roles).
- [contested] **Which role a system's table takes.** A native `table`: Carbon (a `th` with `scope` and `aria-sort`, [Carbon TableHeader source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/DataTable/TableHeader.tsx)), Primer (a `table` that also sets `role="table"` and `role="rowgroup"`, [Primer Table source](https://github.com/primer/react/blob/main/packages/react/src/DataTable/Table.tsx)), GOV.UK ([GOV.UK table template](https://github.com/alphagov/govuk-frontend/blob/main/packages/govuk-frontend/src/govuk/components/table/template.njk)) and Atlassian (a `caption` prop, [`@atlaskit/dynamic-table` types](https://unpkg.com/@atlaskit/dynamic-table@19.3.9/dist/types/types.d.ts)). A `grid`: React Aria's `Table`, which "enables a user to navigate its contents via directional navigation keys" ([React Aria Table](https://react-aria.adobe.com/Table)) and whose hook sets `role: 'grid'`, or `treegrid` where rows expand ([React Aria useGrid source](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/grid/useGrid.ts), [useTable source](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/table/useTable.ts)). A table built on React Aria is a grid, and follows [data grid](../patterns/data-grid.md).

**Anatomy**
- [strong] Around the table, a title, a toolbar and pagination. Carbon's anatomy names "Title and description", "Toolbar", "Column header", "Table row" and "Pagination table bar" ([Carbon data table](https://carbondesignsystem.com/components/data-table/usage/)); Primer's `Table.Container` holds `Table.Title`, `Table.Subtitle`, `Table.Actions` and the `DataTable` ([Primer DataTable](https://primer.style/product/components/data-table/)); Atlassian's DynamicTable takes a `caption`, `head`, `rows` and its own pagination ([`@atlaskit/dynamic-table` types](https://unpkg.com/@atlaskit/dynamic-table@19.3.9/dist/types/types.d.ts)). The toolbar, bulk bar and pagination are [tables](../patterns/tables.md#selection-and-bulk-actions)'s.
- [required] The table itself: a `caption`, a header row of column headers, and body rows of cells, with a row header where one column identifies the row ([WHATWG tables](https://html.spec.whatwg.org/multipage/tables.html#the-table-element); WCAG 1.3.1). The tutorial: "Header cells must be marked up with `<th>`, and data cells with `<td>` to make tables accessible" ([W3C tables tutorial](https://www.w3.org/WAI/tutorials/tables/)).
- [moderate] Optional parts: a sort button in each sortable header ([*Headers and sorting*](#headers-and-sorting)), a checkbox column first ([*Row selection*](#row-selection)) and a scroll region around the table ([*Scroll region*](#scroll-region)). Carbon ships `TableSelectRow` and `TableSelectAll` ([Carbon DataTable index](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/DataTable/index.ts)); Primer ships `Table.RowSelection`, `Table.SelectionHeader` and a `ScrollableRegion` around its table ([Primer DataTable index](https://github.com/primer/react/blob/main/packages/react/src/DataTable/index.ts), [Primer Table source](https://github.com/primer/react/blob/main/packages/react/src/DataTable/Table.tsx)).

## Captions, header cells and scope

**What good looks like**
- [moderate] Every data table has a caption naming what it shows, used the way a heading is (GOV.UK; [W3C tables tutorial](https://www.w3.org/WAI/tutorials/tables/): a caption "identifies the overall topic of a table").
- [moderate] Header cells are `th`, data cells `td`; `scope="col"` or `scope="row"` where the direction is not obvious.
- [moderate] Irregular tables use `colgroup` and `rowgroup` scope, or are simplified.

**How**
- [weak] The caption may be visually the table's heading; if the page has a visible heading for it, the caption can repeat it or carry the table's provenance and sort hint (Roselli puts the sort instruction in the caption).
- [moderate] A row header (`th scope="row"`) for the identifier column, so each cell is announced with its row's name.
- [moderate] Merged header cells only in HTML with header mark-up: the Analysis Function says the mark-up "allows HTML tables to have merged cells", but "merged cells in tables published in spreadsheets and text documents are not accessible" ([Analysis Function, tables](https://analysisfunction.civilservice.gov.uk/policy-store/data-visualisation-tables)); the W3C suggests splitting complex tables into "smaller, more manageable tables" ([W3C, multi-level headers](https://www.w3.org/WAI/tutorials/tables/multi-level/)).
- [required] Provenance for a table of recorded figures: source and date in the caption or directly under it (design-standard rule 1).

**Cases**
- A table under an `h2` `Open findings` with no caption → add `<caption>` (it may be visually hidden if it repeats the heading).
- First-column names in `td` → make them `th scope="row"`.
- A table with three levels of merged headers → split into one table per top-level group.

**Accessibility**
- [required] 1.3.1: header association. 2.4.6: the caption and headers describe their content.
- [required] code-standard rule 1 for the markup.

**Build**
- [required] `caption` visually hidden only when a visible heading already says the same ([HTML semantics: *Tables for data*](../../code/html-semantics.md#tables-for-data); [code accessibility: *Hidden content*](../../code/accessibility.md#hidden-content)).
- [weak] Or `aria-labelledby` on the `table` pointing at the visible heading, when the table has no caption.
- [moderate] `th scope="col"` in the header row, `th scope="row"` for the identifier; `scope="colgroup"` and `scope="rowgroup"` for groups ([tables: *Grouping and header hierarchy*](../patterns/tables.md#grouping-and-header-hierarchy)).
- [required] Provenance under the table is a `p` with a `time` element, rendered from the snapshot's date (code-standard rule 29).

**Check**
- *Script* could: assert every `table` has a non-empty `caption` or an `aria-labelledby`, at least one `th`, and `scope` on header cells in tables with both row and column headers.
- *Judgement*: does the caption say what the table is for?

**Sources.** GOV.UK and the W3C tutorial agree; the Analysis Function on merged cells.

## Headers and sorting

**Use when / don't use**
- [weak] Make a column sortable when people look for the top or bottom of it, or for a value within it.
- [weak] Don't make every column sortable by reflex; a long free-text column rarely needs it.

**How**
- [weak] Sorting lives in the header: the header text is a button. No separate "Sort by" menu for a table that has headers (from Carbon).
- [contested] **Three states or two.** Three, a click cycling ascending, descending, back to the default order: [Carbon](https://carbondesignsystem.com/components/data-table/usage/) ("A sorted data table has three states"; its source: "NONE -> ASC -> DESC -> NONE", [Carbon sorting source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/DataTable/state/sorting.ts)), [MUI X](https://mui.com/x/react-data-grid/sorting/), [AG Grid](https://www.ag-grid.com/javascript-data-grid/row-sorting/) ("ascending -> descending -> none") and Ant's default `sortDirections` ([Ant source](https://github.com/ant-design/ant-design/blob/master/components/table/hooks/useSorter.tsx)). Two, a click only reversing the sorted column: Primer ("we can only cycle between ASC <-> DESC, NONE is not supported", [Primer sorting source](https://github.com/primer/react/blob/main/packages/react/src/DataTable/sorting.ts)), React Aria and Spectrum ([`useTableState`](https://github.com/adobe/react-spectrum/blob/main/packages/react-stately/src/table/useTableState.ts)), Fluent ([`useTableSort`](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-table/library/src/hooks/useTableSort.ts)), Cloudscape, USWDS ([USWDS table source](https://github.com/uswds/uswds/blob/develop/packages/usa-table/src/index.js)) and Salesforce's `lightning-datatable` ("clicking it subsequently reverses the order", [Salesforce datatable documentation](https://developer.salesforce.com/docs/component-library/bundle/lightning-datatable/documentation)). The table systems lean two-state; the three-state cycle is mostly the grids'.
- [strong] **One column sorted at a time.** ARIA 1.2: "authors SHOULD apply aria-sort to only one header at a time" ([WAI-ARIA 1.2, `aria-sort`](https://www.w3.org/TR/wai-aria-1.2/#aria-sort)). Carbon, Primer, Spectrum, Fluent, Atlassian, Polaris, USWDS and Salesforce sort by one column only.
- [contested] **The neutral icon on unsorted headers.** Carbon shows it on hover only ("unsorted icons are only visible on hover", [Carbon usage](https://carbondesignsystem.com/components/data-table/usage/)); Cloudscape shows a caret at rest; Spectrum S2, Fluent and Polaris show no icon until a column is sorted ([S2 `TableView`](https://github.com/adobe/react-spectrum/blob/main/packages/@react-spectrum/s2/src/TableView.tsx); Fluent `useTableHeaderCell`; [Polaris IndexTable](https://unpkg.com/@shopify/polaris/build/esm/components/IndexTable/IndexTable.js)). Roselli shows it always, which also serves touch, where there is no hover.
- [moderate] **Multi-column sort, where offered**, adds columns by a modifier click: Shift-click in AG Grid, its default ([AG Grid row sorting](https://www.ag-grid.com/javascript-data-grid/row-sorting/)), a modifier key in MUI X (a paid plan). Cloudscape's `multiColumnSort` instead puts `add to sort` and `remove from sort` in each header's menu, with a priority badge on each sorted header. Ant takes a priority per column (`sorter.multiple`). No other table system read offers it; a table that needs it is likely a [data grid](../patterns/data-grid.md).
- [weak] One sort icon per header: an up or down arrow for the sorted direction, a neutral two-way icon otherwise. The shape changes with the direction, not only the colour ([Roselli, sortable table columns](https://adrianroselli.com/2021/04/sortable-table-columns.html)).
- [weak] A default sort that matches the task (most recent first for activity, most severe first for findings), stated in the design.
- [weak] **The table opens sorted, and the header shows it.** Primer: "If a table is sortable, one column must be sorted by default" ([Primer DataTable](https://primer.style/product/components/data-table/)). Systems take the default sort as a prop: Primer `initialSortColumn` and `initialSortDirection`, Atlassian `defaultSortKey` and `defaultSortOrder` ([`@atlaskit/dynamic-table` types](https://unpkg.com/@atlaskit/dynamic-table@19.3.9/dist/types/types.d.ts)), Fluent `defaultSortState`, Ant `defaultSortOrder`; USWDS marks the default column with `aria-sort` in the markup ([USWDS table](https://designsystem.digital.gov/components/table/)). The default sorted column carries the same icon and `aria-sort` as a clicked one.
- [weak] The first click's direction is a choice per column: Polaris's `defaultSortDirection` ("Defaults to descending", [Polaris IndexTable source](https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/IndexTable/IndexTable.tsx)), overridable per heading; Salesforce's first sort is ascending.
- [required] Sorting re-renders the rows only. The header, toolbar and pagination stay put (design-standard rule 2), and focus stays on the header button.
- [weak] Sort direction words follow the data: `Newest first`, `A to Z`, `Largest first` in any visible sort summary.

**Cases**
- A sort control as a dropdown above a table with headers → move it into the headers.
- Two columns showing arrows after two clicks → only the last-clicked column is sorted; reset the other.
- An arrow that only changes colour between states → change the shape as well: 1.4.1.
- A sort click re-renders the whole region and focus falls to the body → keep focus on the button (code-standard rule 14).

**Accessibility**
- [required] 4.1.2 Name, Role, Value: the sorted header carries `aria-sort="ascending"` or `"descending"` ([WAI-ARIA 1.2, `aria-sort`](https://www.w3.org/TR/wai-aria-1.2/#aria-sort)); what the unsorted headers carry is the contested item below.
- [contested] **`aria-sort="none"` on unsorted sortable headers.** Set on each: Spectrum ([`useTableColumnHeader`](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/table/useTableColumnHeader.ts), skipped on Android, "aria-sort not supported in Android Talkback"), Fluent, Carbon ([`TableHeader`](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/DataTable/TableHeader.tsx)) and SLDS ([SLDS data tables source](https://github.com/salesforce-ux/design-system/blob/main/ui/components/data-tables/index.jsx)). Removed: Primer, USWDS, Ant, Roselli and the APG example, which sets it on "the currently sorted column" ([APG sortable table](https://www.w3.org/WAI/ARIA/apg/patterns/table/examples/sortable-table/)) only. `none` is ARIA's default value, so both are valid; Cloudscape's multi-sort declares it on the primary column only.
- [strong] 4.1.3: some screen readers do not announce the change; a short live-region message covers it: Roselli (a live region reading `sorted up` or `sorted down`, [Roselli sortable table columns](https://adrianroselli.com/2021/04/sortable-table-columns.html)), USWDS (`aria-live="polite"`, a message of the form `The table named … is now sorted by … in ascending order`, [USWDS table source](https://github.com/uswds/uswds/blob/develop/packages/usa-table/src/index.js)), SLDS (an assistive `Sorted {direction}` in a polite live region).
- [required] 2.1.1: the header control is a real `button`.

**Build**
- [moderate] A `button` inside the `th`; `aria-sort` on the sorted header, and on the other sortable headers `none` or nothing, as *`aria-sort="none"` on unsorted sortable headers* above lays out; the sort instruction in the caption; the order announced in a status region ([APG sortable table](https://www.w3.org/WAI/ARIA/apg/patterns/table/examples/sortable-table/)). The markup is [HTML semantics: *Table behaviour*](../../code/html-semantics.md#table-behaviour).
- [required] Without script the header is a link to `?sort=…&dir=…`, sorted on the server (code-standard rule 20); with script, the address still changes ([javascript: *State in the address and history*](../../code/javascript.md#state-in-the-address-and-history)).
- [required] Re-sort replaces the `tbody` rows only; focus stays on the header button (code-standard rule 14).
- [required] The direction icon swaps shape by `aria-sort` value (`th[aria-sort="ascending"] svg`), so state is styled from the attribute, not a class (code-standard rule 9).
- [weak] Sorting text uses `Intl.Collator` for the page's language ([i18n: *Locale-aware sorting*](../../code/i18n.md#locale-aware-sorting)).

**Check**
- *Script* could: assert each sortable header contains a `button`; at most one `th` has an `aria-sort` other than `none`; after a click, the toolbar's position is unchanged (the shape of design-standard rule 2's check) and focus is on the same button.
- *Judgement*: does the default sort serve the table's task?

**Sources.** Carbon and Roselli agree on one sorted column; they differ on icon visibility and on `aria-sort="none"`. Read 2026-12-22 in source: Spectrum and React Aria, Fluent, Primer, Carbon, Cloudscape, USWDS, SLDS, Atlassian, Polaris and Ant; MUI X and AG Grid docs; ARIA 1.2 and the APG; eight Figma kits. Material 3 has no data table, and GOV.UK no sortable one. Not read: Salesforce's `lightning-datatable` prose (403) and the Fluent 2 and Atlassian usage pages. Atlassian's and Polaris's `aria-sort` was not found in their built code.

## Row selection

The checkbox column, the select-all checkbox and what a click on a row does. Whether a table takes selection at all, the bulk action bar and select all across pages are [tables: *Selection and bulk actions*](../patterns/tables.md#selection-and-bulk-actions).

**How**
- [strong] A checkbox column first. Row checkboxes have two states; the header has three (none, some, all): Carbon ("three states, check, unchecked, and indeterminate", [Carbon data table](https://carbondesignsystem.com/components/data-table/usage/)), PatternFly, Cloudscape, MUI X; the parent checkbox's states are [selection: select all and clear all](../patterns/selection.md#select-all-and-clear-all).
- [strong] **Single selection is a radio column.** Carbon ("single-select radio button control", [Carbon usage](https://carbondesignsystem.com/components/data-table/usage/)), Cloudscape (`selectionType` single or multi, [Cloudscape table interfaces](https://github.com/cloudscape-design/components/blob/main/src/table/interfaces.tsx)), Fluent (`selectionMode` single or multiselect).
- [contested] **A click on the indeterminate header.** Clears: PatternFly (a partial click "deselects all selected items", [PatternFly bulk selection](https://www.patternfly.org/patterns/bulk-selection)). Selects all: Cloudscape's source.
- [contested] **What the header checkbox selects.** The page: Cloudscape ("only selects rows visible on the page", [Cloudscape table view](https://cloudscape.design/patterns/resource-management/view/table-view/)), PatternFly's "Select page" ([PatternFly bulk selection](https://www.patternfly.org/patterns/bulk-selection)). Every row: MUI X, unless `checkboxSelectionVisibleOnly` ([MUI X row selection](https://mui.com/x/react-data-grid/row-selection/)), and React Aria, whose select-all is "all" ([React Aria selection](https://react-aria.adobe.com/selection)).
- [moderate] **Shift-click selects a range.** Polaris: "All selectable rows between the selected checkboxes will also be selected" ([Polaris IndexTable](https://github.com/Shopify/polaris/blob/main/polaris.shopify.com/content/components/tables/index-table.mdx)); MUI X: "hold the Shift key while selecting rows" ([MUI X row selection](https://mui.com/x/react-data-grid/row-selection/)). React Aria, Fluent, Carbon and PatternFly document none. Keyboard selection keys in a grid are [data-grid](../patterns/data-grid.md).
- [weak] Clicking a row's checkbox selects; clicking the row's name opens it. One target, one job.
- [contested] **A click elsewhere on the row.** Selects: Fluent and MUI X, and React Aria's default toggle ([React Aria selection](https://react-aria.adobe.com/selection)). Opens: Polaris's link row navigates "instead of selecting" ([Polaris IndexTable](https://github.com/Shopify/polaris/blob/main/polaris.shopify.com/content/components/tables/index-table.mdx)); React Aria's replace mode, where "double clicking performs the action" ([React Aria selection](https://react-aria.adobe.com/selection)). Spectrum's `onAction` serves navigation. See [*Row actions*](../patterns/tables.md#row-actions) for the clickable row.

**Accessibility**
- [required] 1.3.1 and 4.1.2: each checkbox is labelled by its row's identifier (`Select Button`), and the header checkbox `Select all rows`; `aria-checked="mixed"` or the native indeterminate state for some.

**Build**
- [weak] Native checkboxes in the first column, each labelled by its row header; the header checkbox's mixed state set with the `indeterminate` property ([HTML semantics: *Table behaviour*](../../code/html-semantics.md#table-behaviour)).
- [weak] Selected rows are styled from `tr:has(:checked)`; the count (`3 selected`) is computed from the checked boxes and written to a status region ([code accessibility: *Live regions and status messages*](../../code/accessibility.md#live-regions-and-status-messages)).

**Check**
- *Script* could: assert each row checkbox has a name containing the row identifier, and the select-all checkbox is `indeterminate` while some rows but not all are checked.
- *Judgement*: can a person tell from the row alone, without colour, which rows are selected?

**Sources.** Carbon, Cloudscape, Fluent, PatternFly, MUI X, Polaris and React Aria docs or source as linked; MDN for the indeterminate property ([HTML semantics: *Table behaviour*](../../code/html-semantics.md#table-behaviour)).

## Scroll region

The named, focusable container a table scrolls in when it is wider than its space. Whether a narrow screen scrolls, stacks or hides columns is [tables: *Responsive tables*](../patterns/tables.md#responsive-tables).

**How**
- [weak] Default: wrap the table in a container with `overflow: auto`, made keyboard-scrollable and named by the caption ([Roselli, under-engineered responsive tables](https://adrianroselli.com/2020/11/under-engineered-responsive-tables.html): `tabindex="0"`, a role and `aria-labelledby`, for 2.1.1, 4.1.2 and 1.4.10). Show that more columns exist: a fade or shadow at the cut edge.
- [weak] **Only while it overflows.** Primer's `ScrollableRegion` sets `role: 'region'`, `tabIndex: 0` and the name only when its content overflows ([Primer ScrollableRegion source](https://github.com/primer/react/blob/main/packages/react/src/ScrollableRegion/ScrollableRegion.tsx)).

**Cases**
- A table that widens the page and scrolls the body sideways at 320px → put it in the scroll container: 1.4.10.

**Accessibility**
- [required] 2.1.1: the scroll container is reachable by keyboard.

**Build**
- [weak] The scroll container: `<div role="region" aria-labelledby="caption-id" tabindex="0">` around the table, with the overflow rule keyed on those attributes ([responsive: *Tables on small screens*](../../code/responsive.md#tables-on-small-screens)).
- [weak] The overflow cue is a shadow drawn in CSS on the scroll container (gradients with `background-attachment: local`), never a script measuring widths.

**Check**
- *Script* could: at 320px width, assert each overflowing table's container is focusable and named; axe reports the keyboard half as `scrollable-region-focusable` ([Deque](https://dequeuniversity.com/rules/axe/4.10/scrollable-region-focusable)).
- *Judgement*: tabbing to the region, does a screen reader say which table it holds?

**Sources.** Roselli's technique; Primer's source; Deque's rule page.

## Sticky header and first column

**Use when / don't use**
- [weak] Freeze the header row when the table is taller than the viewport; freeze the identifier column when it is wider (NN/g data tables).
- [weak] Don't freeze anything in a short table; a sticky header that sticks for three rows wastes space.

**How**
- [weak] `position: sticky` on the header cells inside the table's scroll container, with an opaque background and a bottom border so rows do not show through.
- [weak] Freeze the first column only when horizontal scrolling exists; give it a right border or shadow so the frozen edge reads.
- [weak] One sticky layer per direction. A sticky page header plus a sticky table header plus a sticky toolbar stack until the rows have no room; on small screens, unstick the page header first.
- [weak] The sticky offset accounts for any sticky page header above it.

**Cases**
- A 200-row findings table → sticky header.
- A wide comparison table scrolled sideways loses the component name → freeze the first column.
- A sticky header covers the focused row when tabbing upward → add `scroll-padding-top` equal to the sticky height so focus scrolls clear of it.

**Accessibility**
- [required] 2.4.11 Focus Not Obscured (Minimum): sticky headers and columns are the usual culprits; a focused cell is never entirely hidden beneath them. code-standard lists 2.4.11 among its candidates.
- [required] 1.4.10 Reflow: the table scrolls inside its container, not the page (see [tables: *Responsive tables*](../patterns/tables.md#responsive-tables)).

**Build**
- [weak] `position: sticky` with `inset-block-start: 0` on `thead th`, and `inset-inline-start: 0` on the row header, inside the table's scroll container; opaque background and border from tokens ([HTML semantics: *Table behaviour*](../../code/html-semantics.md#table-behaviour)).
- [required] Any ancestor with `overflow` other than `visible` or `clip` (a scroll container) becomes what the header sticks to; check the wrapper before adding the rule ([CSS Positioned Layout 3, sticky](https://www.w3.org/TR/css-position-3/#stickypos-insets)).
- [weak] `scroll-padding-block-start` and `scroll-padding-inline-start` on the scroller equal the sticky sizes, from the same custom properties ([code accessibility: *Visible focus*](../../code/accessibility.md#visible-focus)).
- [required] The page header's sticky height is one custom property both offsets read (code-standard rule 46).

**Check**
- *Script* could: tab through a long table and assert each focused element's box is not fully covered by a sticky element.
- *Judgement*: is the table long or wide enough to need it?

**Sources.** NN/g recommends freezing; the focus-obscured detail is W3C's.

## Density and row height

**What good looks like**
- [weak] One row height per table, matched by the header row (Carbon: the header "should always match the row size of the table", [Carbon usage](https://carbondesignsystem.com/components/data-table/usage/)).
- [weak] Two densities at most per product: a default and a compact, as Cloudscape ships.

**How**
- [weak] Carbon's five heights are a reference: 24, 32, 40, 48 and 64px for two-line rows ([Carbon data table](https://carbondesignsystem.com/components/data-table/usage/)); its React table defaults to `lg`, 48px (`size ?? 'lg'`, [Carbon DataTable source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/DataTable/DataTable.tsx)).
- [moderate] **Other systems' heights.** Spectrum S2 rows are 32, 40 (regular, the default) and 48px at compact, regular and spacious, at the medium scale (40, 50 and 60 at the large, touch scale) ([S2 `TableView`](https://github.com/adobe/react-spectrum/blob/main/packages/@react-spectrum/s2/src/TableView.tsx)). Fluent cells are 44, 34 and 24px high (`height` in table layout, `minHeight` in flex) ([Fluent `TableCell` styles](https://github.com/microsoft/fluentui/tree/master/packages/react-components/react-table/library/src/components/TableCell)). Primer sets padding, not height: condensed, normal (the default) and spacious ([Primer `Table.module.css`](https://github.com/primer/react/blob/main/packages/react/src/DataTable/Table.module.css)); so do USWDS (default and compact, [USWDS table mixin](https://github.com/uswds/uswds/blob/develop/packages/uswds-core/src/styles/mixins/general/table.scss)) and Atlassian. Two systems put 40px in the middle of their range: Carbon and Spectrum.
- [weak] Rows hold one line by default. A second line (a description under the name) means the 64px class of row for the whole table, never mixed heights.
- [required] Padding comes from the spacing scale (*Spacing scale* in [visual](../design/visual.md#spacing-scale-and-proximity); code-standard rule 22 for the code half).
- [weak] A density setting is a feature someone must ask for; offering five sizes is not.
- [weak] Match row height to the number of rows: a short table reads better roomy, a long one compact. Datawrapper: "If you show only a few rows, a wide layout is more pleasant to the eye. If your table has a lot of rows, consider a compact layout" ([Datawrapper, creating tables](https://www.datawrapper.de/blog/guide-what-to-consider-when-creating-tables)).
- [strong] Density is spacing, never type size: [*Cell and header text*](#cell-and-header-text). Shrinking the text to fit more columns is a sign the columns need cutting ([tables: *What earns a column*](../patterns/tables.md#what-earns-a-column)), not a denser table.
- [contested] Systems name three densities: Primer's condensed, normal and spacious ([Primer DataTable](https://primer.style/product/components/data-table/)); MUI X's compact, standard and comfortable ([MUI X accessibility](https://mui.com/x/react-data-grid/accessibility/)). Cloudscape ships two, comfortable and compact ([Cloudscape content density](https://cloudscape.design/foundation/visual-foundation/content-density/)). Spectrum S2 and Fluent also name three (above), and Carbon five. PatternFly and USWDS also name two: PatternFly's compact table, to "show as much data per page as possible" ([PatternFly table](https://www.patternfly.org/components/table/design-guidelines)), and USWDS's compact modifier. Cloudscape warns that compact "can hinder readability" ([Cloudscape content density](https://cloudscape.design/foundation/visual-foundation/content-density/)).

**Cases**
- Rows that grow when one cell wraps → set a column width or truncation (see [tables: *Truncation*](../patterns/tables.md#truncation)); the row height is fixed.
- A 24px row holding checkboxes and icon buttons → 24px is the floor for a target (figma-standard rule 26; 2.5.8), and it leaves no spacing; use 32 or more.
- A compact table for experts and a roomy one for occasional users → one product default, with compact as an explicit setting remembered per person.
- A crowded audit table set in 12px text at 24px rows to fit eleven columns → cut the columns first; then the default density fits.

**Accessibility**
- [required] 2.5.8 Target Size (Minimum) applies to row actions; figma-standard rule 26 in a component.
- [required] 1.4.4 and 1.4.12: rows grow with text resize rather than clipping; a minimum height in rem (`min-block-size`), never a fixed height that clips.

**Build**
- [required] Row height and cell padding come from density tokens; compact is a mode attribute on the table or an ancestor (`data-density="compact"`) that switches the token set ([tokens: *Density*](../../code/tokens.md#density); code-standard rule 9).
- [weak] Heights are a minimum in `rem` (`min-block-size`) so rows grow with text resize instead of clipping ([responsive: *Zoom and reflow*](../../code/responsive.md#zoom-and-reflow)).
- [weak] Controls in rows keep their target size at the compact density ([responsive: *Touch targets*](../../code/responsive.md#touch-targets)).
- [required] The person's density choice persists and is applied before first render (code-standard rule 14).

**Check**
- *Script* could: assert all body rows in a table share one rendered height (within a pixel) and the header matches; measure targets inside rows.
- *Judgement*: does the density fit how often and on what device the table is used?

**Sources.** Carbon publishes five sizes, Primer and MUI X three densities, and Datawrapper ties row height to row count; Cloudscape ships two. Read 2026-12-22 in source: Carbon, Spectrum S2, Fluent, Primer, USWDS, Atlassian and Cloudscape; five Figma kits. Not read: Material (no data table in M3).

## Cell and header text

What body cells and header cells are set in, read from 14 systems' source on 23 Nov 2026.

**What good looks like**
- [strong] **Body cells in the body style, 14px, weight 400.** Carbon `body-compact-01` 14/18 ([Carbon data table](https://github.com/carbon-design-system/carbon/tree/main/packages/styles/scss/components/data-table)), MUI `body2` 14 ([MUI TableCell](https://github.com/mui/material-ui/blob/master/packages/mui-material/src/TableCell/TableCell.js)), Spectrum, Ant, Chakra, Radix, shadcn, Cloudscape, Fluent and Atlassian all use 14px; Primer 12, Polaris and Lightning 13, GOV.UK 19.
- [strong] **Header cells the cells' size, heavier.** Most keep the header at the cells' size and raise the weight: 600 in Carbon (`heading-compact-01`), Primer (muted) and Ant; 653 in Atlassian, one step smaller; bold in Spectrum, Radix, Cloudscape, Lightning and GOV.UK; 500 in MUI, Chakra and shadcn. Fluent and Polaris's DataTable keep it regular. No system published why.
- [moderate] **The cell is one step below a 16px field, the same step as a 14px one.** MUI and Material 3 set fields at 16 and cells at 14; systems with 14px fields set cells at 14 too.

**How**
- [strong] **Density changes padding, not type.** Carbon's rows from 24 to 64px all hold 14/18 text; Primer's three densities all hold 12px; MUI's small and medium change only padding. Fluent's extra-small row (24px at 12px text) and Chakra's and Radix's large tables (16px) are the exceptions ([*Density and row height*](#density-and-row-height)).
- [weak] **A smaller header.** Atlassian (12 against 14) and Polaris's IndexTable (12 against 13) set the header smaller than the cells; it separates the header by size instead of weight, and is the minority.
- [weak] **Smaller cells on a phone, only for data-heavy tables.** GOV.UK: "Tables with lots of data benefit … from a smaller font size on small screens", 16/20 against 19/25 ([GOV.UK table](https://github.com/alphagov/govuk-frontend/blob/main/packages/govuk-frontend/src/govuk/components/table/_mixin.scss)).
- [required] Numbers in cells: [*Alignment and figures*](../patterns/tables.md#alignment-and-figures).

**Cases**
- A header in the cells' style at 400 → the header row reads as the first data row; raise it to 600 or set it smaller and muted, not both.
- A compact table that drops its text to 12px → shrink the padding only; type stays the body step.
- An input inside a cell at 16px beside 14px cells → use the cell's body step for the inline field, keeping 16px only where a phone could focus it.

**Accessibility**
- [required] 1.3.1: the header is a `th`, never a bold `td`; weight alone carries no structure ([*Captions, header cells and scope*](#captions-header-cells-and-scope)).
- [required] 1.4.3: header text at 4.5:1 even when muted.

**Build**
- [required] `td` takes the body text style and `th` the header style, each a token (code-standard rule 54); density tokens change cell padding only.

**Check**
- *Script:* could assert all `td` in a table share one computed `font-size`, every `th` differs from them in weight or size, and a muted `th` meets 4.5:1.
- *Judgement:* is the header row unmistakable without colour?

**Sources:** the same 14 systems' table source, read 23 Nov 2026; GOV.UK's table mixin for the phone step.

## Zebra stripes and hover

**What good looks like**
- [weak] A row hover state on every data table, so the eye can follow a row (Carbon: "The data table's row hover state should always be enabled", [Carbon usage](https://carbondesignsystem.com/components/data-table/usage/)).
- [moderate] Zebra stripes only where rows are wide and dense enough that the eye loses the line.
- [weak] No vertical rules between columns; alignment makes the columns, and the only vertical line marks a group boundary ([tables: *Grouping and header hierarchy*](../patterns/tables.md#grouping-and-header-hierarchy)).

**How**
- [strong] Hover: a subtle background from the colour roles, distinct from the selected state, which is stronger and also carries a checkbox. Systems ship separate hover and selected fills: Fluent (`colorSubtleBackgroundHover` against `colorSubtleBackgroundSelected`, [Fluent `TableRow` styles](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-table/library/src/components/TableRow/useTableRowStyles.styles.ts)) and Spectrum S2's highlight style (a 7% grey mix on hover, a 10% blue mix when selected, 15% when both, [S2 `TableView`](https://github.com/adobe/react-spectrum/blob/main/packages/@react-spectrum/s2/src/TableView.tsx)); so do the PatternFly, Elastic and Codex kits (below). In S2's checkbox style a selected row takes the hover fill, and the checkbox carries the state.
- [strong] **Stripes are off by default, an option.** Opt-in in Cloudscape (`stripedRows`, [Cloudscape table interfaces](https://github.com/cloudscape-design/components/blob/main/src/table/interfaces.tsx)), Polaris (`hasZebraStriping`, [Polaris IndexTable](https://unpkg.com/@shopify/polaris/build/esm/components/IndexTable/IndexTable.js)), USWDS (`usa-table--striped`, [USWDS table](https://designsystem.digital.gov/components/table/)), PatternFly (`pf-m-striped`, [PatternFly table styles](https://github.com/patternfly/patternfly/blob/main/src/patternfly/components/Table/table.scss)), SLDS (`slds-table_striped`, [SLDS data tables source](https://github.com/salesforce-ux/design-system/blob/main/ui/components/data-tables/index.jsx)) and Carbon (`useZebraStyles`, [Carbon DataTable source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/DataTable/DataTable.tsx)); Spectrum, Fluent, Atlassian and Primer ship none in the source read.
- [moderate] Zebra: when the table has many columns or is read across a wide screen; skip it for narrow tables, where horizontal rules are enough. Carbon offers stripes as an optional modifier.
- [weak] Never stripe with a status colour.
- [moderate] Choosing: whitespace alone for a few columns and few rows, where alignment already holds the line; light horizontal rules for most data tables; stripes for long tables with many columns. Datawrapper ([creating tables](https://www.datawrapper.de/blog/guide-what-to-consider-when-creating-tables)): stripe "If you can't avoid many columns", and stripes are "likely unnecessary or even confusing when your table shows data in only a few columns". NN/g lists "light borders, and zebra striping" as aids to scanning without choosing between them ([NN/g, data tables](https://www.nngroup.com/articles/data-tables/)).
- [strong] The evidence for stripes is thin: a study of striped and plain tables found "no evidence that zebra striping consistently improves the accuracy or speed of tasks" and none that it hurts; most participants preferred stripes ([Enders, A List Apart](https://alistapart.com/article/zebrastripingdoesithelp/)). Stripes are a preference that costs little, not a fix for a table that is hard to read.
- [weak] Row actions and hover: [*Row actions*](../patterns/tables.md#row-actions).

**Cases**
- A selected row that looks like a hovered row → a stronger fill and the checked box.

**Accessibility**
- [required] 1.4.11 Non-text Contrast: a stripe or hover need not meet 3:1 (it is not needed to understand content); a selected-row indicator that carries state does, or the checkbox carries it.
- [required] 1.4.1: the checked box, not the fill alone, shows that a row is selected.

**Build**
- [required] Hover is `tbody tr:hover`; stripes are `tbody tr:nth-child(even)`, switched on by a table attribute (`data-striped`), both from colour tokens (code-standard rule 9, code-standard rule 22).
- [weak] Selected is `tr:has(:checked)` (or `[aria-selected="true"]` in a grid), a stronger token than hover ([HTML semantics: *Table behaviour*](../../code/html-semantics.md#table-behaviour)).

**Check**
- *Script* could: hover a row and assert a computed background change.
- *Judgement*: does striping help this table or only decorate it?

**Sources.** Carbon, Datawrapper, NN/g and Enders's study. Datawrapper and Carbon offer stripes for wide tables; Enders found no measured gain. Stripes only where columns are many follows Datawrapper and Carbon. Read 2026-12-22 in source: Cloudscape, Polaris, USWDS, PatternFly, SLDS, Carbon, Fluent, Spectrum, Atlassian and Primer, for whether stripes ship, and Fluent and Spectrum for how hover and selected differ; five Figma kits. No system read says when to turn stripes on, beyond Carbon and Datawrapper.

## In Figma

**Layers**
- [strong] **Kits build a table from cell components in rows, not as one table component.** Carbon draws header cells, body cells, a select cell and body rows; Primer a header cell and a `CheckboxCell`; Fluent four sets of cells by size; PatternFly rows, cells and headers; Elastic a table, a header and a cell; USWDS cells (the Carbon, Primer, Fluent 2, PatternFly, Elastic and USWDS kits, read 2026-12-22, as *Variants and states* below records).
- [required] Rows and cells are auto-layout frames, so a cell's text wraps or truncates inside its width and a row grows with its tallest cell, never groups or loose text placed by position (figma-standard rule 33).
- [required] A part is named for its family and its own name, and keeps only its last word inside its parent (figma-standard rule 9); a header cell used only inside the table and never published starts with `_` (figma-standard rule 8).

**Properties**
- [required] A cell's text is a text property (figma-standard rule 37), named in the code's words (figma-standard rule 21): Primer's column takes `header` and `field` ([Primer DataTable](https://primer.style/product/components/data-table/)).
- [required] Whether a header sorts and how it is sorted are two properties, where code has two: React Aria's `allowsSorting` on a column apart from the table's `sortDescriptor` ([React Aria Table](https://react-aria.adobe.com/Table)), Carbon's `isSortable` apart from `sortDirection` ([Carbon DataTable source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/DataTable/DataTable.tsx), [Carbon TableHeader source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/DataTable/TableHeader.tsx)) (figma-standard rule 56).
- [moderate] A column's alignment is a property of the header and its cells together: Primer's column `align` ([Primer DataTable](https://primer.style/product/components/data-table/)) and GOV.UK's `govuk-table__header--numeric` with its cell modifier ([GOV.UK table](https://design-system.service.gov.uk/components/table/)). What aligns how is [tables: *Alignment and figures*](../patterns/tables.md#alignment-and-figures).

**Variants and states**
- [contested] **In Figma, the sort state is a variant axis on the header cell**, with sortability apart from it. Carbon: `Sorted` none, ascending, descending, and a `Sortable` axis; its hover variant on an unsorted sortable header adds the two-way arrow. Primer: `sort` none, asc, desc, beside `type` label, checkbox or empty. Elastic: `Sort` ascending, descending, none. Atlassian: a `sortOrder` part (ascending, default, descending) and an `isSortable` boolean on the header. Cloudscape: `Sort` off, ascending, descending and none, where off is the sortable-but-unsorted caret. PatternFly: header `State` with sorted ascending and descending, and a `Sortable` boolean. USWDS: `sorted` true or false and a `sortable` boolean. Fluent: a `Sorting` boolean. (The Carbon, Primer, Elastic, Atlassian, Cloudscape, PatternFly, USWDS and Fluent 2 kits, read 2026-12-22.) Where kits differ, figma-standard rule 56 applies.
- [strong] **In Figma, density is a variant or a set of cell sizes.** PatternFly: `Size` default or compact on rows, cells and headers. Elastic: a `Compressed` axis on table, header and cell. USWDS: a `compact` axis on cells. Fluent: four sets of cells, Smaller, Small, Medium and Large. Carbon: `Size` on the toolbar and batch bar. (The PatternFly, Elastic, USWDS, Fluent 2 and Carbon kits, read 2026-12-22.)
- [strong] **In Figma, stripes are a boolean and hover is a state.** Stripes: Carbon's body row `Zebra style`, PatternFly's `Row stripe`, USWDS's cell `striped`. Hover: Carbon's body row `State` enabled or hover, PatternFly's row backgrounds (default, hover, selected, clicked), Codex's cell `State` (default, hover, active, selected) and Elastic's row cell `State` (default, hover, selected). (The Carbon, PatternFly, USWDS, Codex and Elastic kits, read 2026-12-22.)
- [strong] **In Figma, selection is a cell, a row state and a bar.** The cell: Carbon's select cell (with a `Header` axis), Cloudscape's select cell and header (`Type` multi or single), Fluent's cell `Layout` single select and multi-select, Primer's `CheckboxCell` and checkbox header, PatternFly's left controls (`Row select`, `Select all`), Codex's row selection and heading selection cells. The row: Carbon's body row `Selection` axis, PatternFly's `Selected`, Codex's and Elastic's `State` selected. The bar: Carbon's batch actions bar (`1 item selected`, buttons, Cancel), Elastic's utility bar (`Selection` none, few or whole page: `{#} Selected`, `Clear selection`). (The Carbon, Cloudscape, Fluent 2, Primer, PatternFly, Codex and Elastic kits, read 2026-12-22.)
- [required] A selected row differs from a hovered one by more than its fill: the checked box carries it (figma-standard rule 61; WCAG 1.4.1).
- [required] Behaviour Figma cannot draw, the sort cycle and what a row click does, goes in an annotation, not a variant (figma-standard rule 52).

**Tokens**
- [required] Row height, cell padding, borders and fills are bound (figma-standard rule 29). Carbon's five sizes run 24, 32, 40, 48 and 64px ([Carbon data table](https://carbondesignsystem.com/components/data-table/usage/)).
- [required] Each row state binds its own state's token (figma-standard rule 48). Fluent's row takes `colorSubtleBackgroundHover` on hover and `colorSubtleBackgroundSelected` when selected ([Fluent `TableRow` styles](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-table/library/src/components/TableRow/useTableRowStyles.styles.ts)).

**Check**
- *Script*: figma-components-audit runs the figma-standard rules cited above.
- *Judgement*: assembled with one sorted column, one hovered and one selected row, can a person tell each apart without colour?

**Sources.** The Carbon, Primer, Fluent 2, PatternFly, Elastic, USWDS, Cloudscape, Codex and Atlassian kits, read 2026-12-22. Material 3 has no data table, so no kit to read; Material 2 had one ([Material 2 data tables](https://m2.material.io/components/data-tables)).

## Alignment with code

**Structure**
- [strong] Code splits the table along HTML's parts. Carbon ships `Table`, `TableHead`, `TableHeader`, `TableBody`, `TableRow`, `TableCell`, `TableSelectRow`, `TableSelectAll` and `TableContainer` ([Carbon DataTable index](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/DataTable/index.ts)); Primer `Table`, `Table.Head`, `Table.Header`, `Table.Body`, `Table.Row`, `Table.Cell` and `Table.Container` ([Primer DataTable index](https://github.com/primer/react/blob/main/packages/react/src/DataTable/index.ts)); React Aria `Table`, `TableHeader`, `Column`, `TableBody`, `Row` and `Cell` ([React Aria Table](https://react-aria.adobe.com/Table)). The kits' header cell, cell and row mirror them.
- [moderate] Beside the parts, a data-driven table that takes columns and rows: Primer's `DataTable` with `columns` and `data` ([Primer DataTable](https://primer.style/product/components/data-table/)), Atlassian's DynamicTable with `head` and `rows` ([`@atlaskit/dynamic-table` types](https://unpkg.com/@atlaskit/dynamic-table@19.3.9/dist/types/types.d.ts)). Figma draws the parts, and an assembled table is a composition of them.

**Mapping**
- [required] Each Figma property maps to one attribute, pseudo-class or prop, recorded once (code-standard rules 9 and 10):

  | Figma | Code |
  |---|---|
  | Header cell sorted ascending or descending | `aria-sort` on the `th`; Carbon `sortDirection`, React Aria `sortDescriptor` |
  | Header cell sortable | a `button` inside the `th`; React Aria `allowsSorting`, Carbon `isSortable` |
  | Row selected | the row's checkbox `:checked`, styled from `tr:has(:checked)` |
  | Select-all header, some selected | the checkbox's `indeterminate` property, `:indeterminate` |
  | Row hover | `tbody tr:hover` |
  | Stripes | `tbody tr:nth-child(even)` under a table attribute; Carbon `useZebraStyles`, Cloudscape `stripedRows` |
  | Density or size | a mode attribute on the table that switches the token set; Carbon `size` |
  | Column alignment | an attribute on the column's `th` and cells, never HTML's `align`; Primer `align` |

**States**
- [required] The browser sets hover, focus on the sort button and the checkboxes, and checked. Script sets `aria-sort` and the select-all checkbox's indeterminate state, which "cannot be set using an HTML attribute" ([MDN checkbox](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/checkbox); WCAG 4.1.2).
- [required] Figma can draw what code never shows: two headers sorted at once, where `aria-sort` sits on one header only ([WAI-ARIA 1.2, `aria-sort`](https://www.w3.org/TR/wai-aria-1.2/#aria-sort)), or a selected row with no checkbox column (figma-standard rule 51).

**Differences**
- [moderate] Kits draw the sort state on the header cell; code puts the control on a `button` inside the `th`, so a header's hover is the button's `:hover`. Carbon's sortable `th` holds a `button` with the label and both arrows ([Carbon TableHeader source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/DataTable/TableHeader.tsx)).
- [required] A kit's row height is fixed; code's is a minimum, so rows grow with text resize (WCAG 1.4.4; [*Density and row height*](#density-and-row-height)).

**Check**
- *Script*: the component contract lists the header cell, cell and row sets beside the code's parts and their props (design-code-parity).
- *Judgement*: does the stylesheet read sorted, selected and striped from the attributes and pseudo-classes in the table above, never from classes a script adds?

**Sources.** Carbon, Primer and React Aria source and docs as linked; Atlassian's types; MDN; WAI-ARIA 1.2; the kits read 2026-12-22.

## In code

**Element**
- [required] A `table` with a `caption`, `thead`, `tbody`, `tr`, `th` with `scope` and `td`, in HTML's order: "optionally a caption element, followed by zero or more colgroup elements" ([WHATWG, the `table` element](https://html.spec.whatwg.org/multipage/tables.html#the-table-element); code-standard rule 1). The markup is [HTML semantics: *Tables for data*](../../code/html-semantics.md#tables-for-data).
- [strong] Carbon, Primer, GOV.UK and Atlassian render a native `table` (sources above). Primer also sets the roles by hand, since "some ATs and browsers drop table semantics" when its layout uses `display: grid` ([Primer Table source](https://github.com/primer/react/blob/main/packages/react/src/DataTable/Table.tsx)).
- [required] A complex table, one whose headers `scope` cannot reach, ties each cell to its headers with `id` and `headers`: the tutorial says to "use `id` and `headers` attributes to associate header and data cells explicitly" ([W3C tables tutorial](https://www.w3.org/WAI/tutorials/tables/); WCAG 1.3.1).

**Props**
- [strong] Table: a name (a caption, or a label where there is none), columns and rows, the sorted column and direction with a change handler, the selection with a change handler, and a density. Column: its header, the field it shows, whether it sorts, its alignment and width, and which one is the row header. Primer's columns take `header`, `field`, `rowHeader`, `sortBy`, `align` and `width` ([Primer DataTable](https://primer.style/product/components/data-table/)); React Aria takes `sortDescriptor`, `onSortChange`, `allowsSorting` and `selectionMode` ([React Aria Table](https://react-aria.adobe.com/Table)); Atlassian `caption`, `label`, `sortKey`, `isLoading` and `emptyView` ([`@atlaskit/dynamic-table` types](https://unpkg.com/@atlaskit/dynamic-table@19.3.9/dist/types/types.d.ts)).
- [weak] Atlassian's `label` names a table that has no caption: "If you don’t use a caption, then you’ll need to use label to describe the table for assistive technologies" ([`@atlaskit/dynamic-table` types](https://unpkg.com/@atlaskit/dynamic-table@19.3.9/dist/types/types.d.ts)).

**Check**
- *Script*: could assert every `table` has a `caption` or `aria-labelledby`, a `th` in each column header, `scope` on header cells, and no `role="grid"` on a table whose cells take no arrow keys.
- *Judgement*: read by a screen reader, is each cell announced with its column and row header?

**Sources.** WHATWG, the W3C tables tutorial, the APG and MDN; Carbon, Primer, React Aria and GOV.UK source, and Atlassian's types, as linked.
