# Tables

When to use a table and how to build one people can scan, sort, act on and read with assistive technology: table or not; columns, what earns one, their order and grouping; alignment and figures; cell content, empty cells, status and boolean cells, and when many boolean columns become a matrix or a summary; feature comparison tables; colour in cells; sorting; column-header filters; density; sticky headers; borders, stripes and hover; selection and bulk actions; pagination; empty and loading tables; small screens and wide tables; tables inside dialogs and dashboard cards; captions and header cells; truncation; collection preferences. A table people edit, navigate cell by cell or manage the columns of is a data grid, which is [data-grid](data-grid.md); filtering the rows is [filtering](filtering.md). It serves design-standard's principles *clear words, clear hierarchy*, *efficient for people who know it* and *for everyone, in any context*. It applies design-standard rule 8 (a fixed set of attributes is columns), design-standard rule 3 (one filter bar above the list it narrows), design-standard rule 2 (the layout holds still when sorting, paging or filtering) and design-standard rule 1 (a table of recorded figures says where they come from).

## Table, list or cards

**Use when / don't use**
- [strong] A table when people compare records across the same attributes, find a record by an attribute, or act on several at once. NN/g's [data tables](https://www.nngroup.com/articles/data-tables/) names four tasks: find, compare, view or edit one, act on several.
- [moderate] A list when each item has one or two attributes and is read top to bottom: a feed, search results, navigation.
- [weak] Cards when each item is mostly image or free text, items are browsed rather than compared, and the attributes differ between items.
- [strong] Never a table for layout ([GOV.UK table](https://design-system.service.gov.uk/components/table/): "Never use the table component to layout content on a page").
- [weak] A list, not a table, "When there are columns where the cells will usually be empty", for "longform content such as paragraphs or long lists", or when the data reads better in sections and headings ([Primer DataTable guidelines](https://primer.style/product/components/data-table/guidelines/)).
- [weak] Cards suit browsing heterogeneous items; NN/g: "Cards are also a poor choice when users need to compare between multiple options" and are "not appropriate when users search for a specific item" ([NN/g, cards](https://www.nngroup.com/articles/cards-component/)).
- [weak] A summary with a drill-down, not a full table, when the reader's question is "what needs attention?" and most rows would answer "nothing" or "the same as every other row".
- [weak] A data grid, not a table, when the primary purpose is to "edit or otherwise interact with the cells (like a spreadsheet)" (Primer); see [data-grid](data-grid.md).

**How**
- [weak] Ask "will someone read down a column?" If yes, it is a table. If every row would show different attributes, it is a list or cards.
- [weak] Name the task the table serves in the design's notes; it decides the default sort, the identifier column and whether rows are selectable.
- [required] A table of two columns where the first is a label and the second a value is a description list (`dl`), not a table: HTML's `dl` "represents an association list consisting of zero or more name-value groups" ([WHATWG, the `dl` element](https://html.spec.whatwg.org/multipage/grouping-content.html#the-dl-element)).
- [weak] Then ask what a reader learns from each column at a glance. When the answer for most columns is "the same thing in every row", the table is reporting a state of the whole set, not differences between rows: say the state once (a sentence, a tile, a count), and show only the rows that differ, linking to the full table or the record pages. Polaris's index-table guidance calls such a list "a summary of these details pages" ([Polaris IndexTable source](https://github.com/Shopify/polaris/blob/main/polaris.shopify.com/content/components/tables/index-table.mdx)).
- [moderate] Few rows and many columns: swap them. Primer: "Consider swapping columns and rows when it's unlikely that there will ever be more rows than columns"; Datawrapper: people skim "information that's vertically aligned" more easily than across ([Datawrapper, what to consider when creating tables](https://www.datawrapper.de/blog/guide-what-to-consider-when-creating-tables)).
- [weak] A table is not a dashboard. A table of figures with one row per category and one figure each is a bar chart's job when the shape is the message ([data visualisation: choosing a chart by its job](data-visualisation.md#choosing-a-chart-by-its-job)).

**Cases**
- A component inventory with status, owner, last change and open findings → a table: every row has the same attributes and people compare them.
- A gallery of illustrations with a title each → cards: nothing is compared down a column.
- Search results with title and excerpt → a list; a table would put the excerpt in a cramped cell.
- Settings shown as "Name: value" pairs → a description list.
- An audit table of forty components with nine columns of red ✕ marks, almost every cell crossed → the reader learns "nearly everything is missing nearly everything", which is one sentence. Lead with that sentence and the counts per attribute; list the few components that are complete or nearly so; keep the full table one click away, cut down as *What earns a column* and *Many boolean columns* describe.
- A three-row comparison of plans with fifteen attributes → transpose: plans as columns, attributes as rows.
- A table of thirty editable price cells → a data grid, or a table of inputs ([data-grid: *A table of inputs, edited in place*](data-grid.md#a-table-of-inputs-edited-in-place)).

**Accessibility**
- [required] 1.3.1 Info and Relationships: a table of data is a `table` with header cells, so the relationship between a cell and its headers is programmatic. A visual table built from `div`s fails unless every role is supplied.

**Build**
- [required] A table is `table`, `caption`, `thead`, `tbody`, `th` and `td` ([HTML semantics: *Tables for data*](../../code/html-semantics.md#tables-for-data)); APG's [table pattern](https://www.w3.org/WAI/ARIA/apg/patterns/table/) is for a static table and asks for the native element.
- [moderate] A list is `ul` or `ol`; label–value pairs are a `dl`; cards are a `ul` of `li`, each with a heading ([HTML semantics: *Lists, description lists and figures*](../../code/html-semantics.md#lists-description-lists-and-figures)).
- [required] A table laid out with CSS grid on `div`s is a table without its semantics; use the element (code-standard rule 1).
- [weak] The summary above a uniform table is a paragraph or a `dl` of counts, in the page, never inside the `caption`'s visually hidden text alone.

**Check**
- *Script* could: flag a `table` with no `th` (likely layout), and a grid of `div`s with column alignment and no table roles.
- *Judgement*: will the reader compare down a column?

**Sources.** NN/g, GOV.UK and Primer agree on when a table fits; Primer adds the list and data-grid exits, Polaris the summary of details pages. The description-list call is the HTML standard's `dl` element. The summary-first reading of a uniform table rests on Polaris alone.

## Column choice and order

**What good looks like**
- [weak] The first column is a human-readable identifier, not a generated ID (NN/g).
- [weak] Columns ordered by importance, related columns adjacent (NN/g).
- [weak] Only the columns the task needs by default; the rest available on the record's page or behind a column setting.

**How**
- [weak] Start from the task: list the attributes the person decides with, in the order they decide. That is the column order.
- [weak] Put the identifier first, status near it, numbers to compare beside each other, actions last.
- [weak] Column headers are short nouns in sentence case, with the unit in the header ("Size (KB)"), never repeated in every cell.
- [required] Fixed columns per table. A column that appears for some filters and not others moves everything beside it (design-standard rule 2); keep it and leave its cells blank (*Cell content and empty cells*).

**Cases**
- A table opens with an internal UUID column → move the human name first, put the ID on the record page or last.
- "Created", "Updated" and "Owner" separated by four columns → keep related columns adjacent.
- A per-row "Actions" column with five icons → one overflow menu at the end; a toolbar holds table-wide actions, up to five ([Carbon data table](https://carbondesignsystem.com/components/data-table/usage/)); how row actions show is [*Row actions*](#row-actions).
- A column that is empty in every row for this view → keep it if the reader would ask where it went, drop it from the design if it never applies here (design-standard rule 5's split, applied to columns).

**Accessibility**
- [required] 1.3.2 Meaningful Sequence: DOM column order is visual order; a visual reorder is code-standard rule 2.
- [required] 2.4.6 Headings and Labels: each header describes its column.

**Build**
- [required] Column order is source order: `th` and `td` in the order they are read; no `order`, grid placement or `row-reverse` to rearrange them (code-standard rule 2).
- [moderate] The identifier is the row header, `th scope="row"` (*Captions, header cells and scope*).
- [weak] The unit sits in the `th` text ("Size (KB)"); an abbreviated header carries its full form as visually hidden text, since a `title` is not reliably announced ([code accessibility: *Accessible names and descriptions*](../../code/accessibility.md#accessible-names-and-descriptions)).

**Check**
- *Script* could: flag a first column whose values match an ID pattern (UUID, long hex, sequential integer); flag a unit repeated in every cell of a column.
- *Judgement*: is the order the order the person decides in?

**Sources.** NN/g gives identifier first and importance order; Carbon gives the toolbar limit.

## What earns a column

**What good looks like**
- [weak] Every column tells rows apart or carries the figure the task decides on. A column with the same value in every row tells nothing apart and carries nothing.
- [moderate] The default view holds the columns the task needs; the rest live on the record page, in a column setting, or in a second view.
- [required] Primer states design-standard rule 8 for tables: "Don't use a single column to show multiple pieces of data" ([Primer DataTable guidelines](https://primer.style/product/components/data-table/guidelines/)).

**How**
- [strong] Primer: "Minimize the number of columns. It's easier to scan many rows than it is to scan many columns." Datawrapper: "the fewer columns your table has, the more readable it becomes"; ask "What's the essential information?" GOV.UK: "aim to have less data in your tables", and split a large set "into multiple tables or multiple pages".
- [moderate] Five or six columns as the default ceiling. Genesys Spark: "By default we recommend limiting tables to a maximum of six columns", and "Avoid displaying more than six columns at once" ([Spark composed table](https://spark.genesys.com/latest/components/data-display/data-tables/composed-table/usage-3oangEHS)); Drupal's interface standards: "Limit the number of columns to 5" ([Drupal, table](https://www.drupal.org/node/1146122)); Red Hat says "There is no maximum number of columns or rows" but to "set a `max-width` or `max-height` after five or six of each" ([Red Hat table guidelines](https://ux.redhat.com/elements/table/guidelines)).
- [weak] NN/g on comparison tables: "Don't just throw every piece of metadata you have into the table", and "let users hide the rows for which all offerings are similar, and only show the differences" ([NN/g, comparison tables](https://www.nngroup.com/articles/comparison-tables/)). The same holds for columns: a column uniform across the rows in view is a candidate to drop from the default view.
- [weak] Test each column: if every row had the same value, what would the reader lose? A column that loses nothing goes; its fact becomes one sentence in the caption or a summary above ("No component has usage notes yet").
- [weak] Where design-standard rule 8 meets crowding: the rule says a closed set of attributes is shown as columns, not a list in one cell. It governs how an attribute is shown once it has earned a place; it does not ask for every attribute to be shown. When nine attributes are each true for nearly every row, the columns obey it and still say almost nothing; reduce them as *Many boolean columns* describes, and keep the full set as columns on the record page or in a matrix view, where the rule still holds.
- [required] Uniform today is not uniform by design. Drop a column from the default view when it is uniform for the data the table exists to show; keep it when the reader would ask where it went (design-standard rule 5's split, as *Column choice and order* applies it). The decision follows the data's meaning, not today's values (code-standard rule 57); a script can hide a column that is uniform in the current result, if it says so ("Hidden: Owner, the same in every row").
- [weak] Shorten before cutting: repeated words move into the header, units into the header, numbers into a shorter format ([Datawrapper](https://www.datawrapper.de/blog/guide-what-to-consider-when-creating-tables): "bring repeating words in the column header and use a shorter number format").

**Cases**
- Nine "missing guidance" columns, eight of them ✕ in every row → keep the one column that differs between rows; replace the eight with a sentence ("None of the 40 components has usage, code notes, … yet") and a count column; the per-attribute detail goes to the record page.
- A "Library" column reading "Web" in every row of a table already filtered to the web library → drop it from this view; the filter says it.
- A "Type" column that happens to read "Component" in every row today, in a table that can also hold styles → keep it; it is uniform by accident.
- A "Details" column holding "3 findings, owner Ana, updated 2 Oct" → three columns (Primer; design-standard rule 8).

**Accessibility**
- [weak] Fewer columns means fewer cells announced per row: a screen-reader user moving along a row hears every column header with every cell, so each column removed is time saved on every row.
- [required] 1.3.1: a fact moved from a column to a caption or summary stays text in the page, near the table.

**Build**
- [required] The column list comes from the data model, and a template renders what it is given; deciding which columns a view shows is model logic, not template logic (code-standard rule 29).
- [required] A column hidden because it is uniform is left out of the markup, with the sentence that replaces it rendered above the table; not `display: none` on cells (code-standard rule 57 for deciding it from the data's meaning).
- [weak] One value per cell: a cell is one `td` with one value, so the column sorts and counts.

**Check**
- *Script* could: for each column, count distinct values across the rows rendered and flag a column with one distinct value (or one value in over 90% of rows) for review; flag a cell holding two or more separated values from a recurring vocabulary.
- *Judgement*: what does the reader lose if this column goes?

**Sources.** Primer, Datawrapper, GOV.UK and NN/g agree on fewer columns; Spark (six), Drupal (five) and Red Hat (no maximum, constrain after five or six) give the numbers; NN/g's "only show the differences" is written for comparison rows and applied here to columns by analogy. Primer's "one piece of data per column" is an outside statement of design-standard rule 8.

## Grouping and header hierarchy

**Use when / don't use**
- [weak] Group columns when several belong to one subject (three platform columns, four guidance sections) and the reader would otherwise lose which belong together.
- [weak] Group rows when the set falls into a few categories the reader thinks in (by status, by library).
- [moderate] Don't build deep hierarchy into one table: Primer sends data that is "easier to understand with grouping and hierarchy (sections, headings, subheadings, etc.)" to something other than a table, and the W3C advises restructuring multi-level tables "to make them less complex for all readers" ([W3C, multi-level headers](https://www.w3.org/WAI/tutorials/tables/multi-level/)).

**How**
- [weak] Adjacent first: related columns sit together in a fixed order (*Column choice and order*). Often adjacency and a shared header word are enough.
- [weak] Separate groups with space or a single vertical rule between groups, not a rule between every column; the group boundary is the only vertical line.
- [weak] Row groups: a full-width group header row ("Blocked (12)") or one table per group under a heading. One table per group when groups are compared separately or are long; group rows when the reader still sorts or scans across groups.
- [weak] A group header carries a count when the group can be collapsed or is long.
- [contested] **A column-group header, or one header row.** A group header over the column headers is a second header level. The W3C gives markup for it (`colgroup` and `scope="colgroup"`) ([W3C, multi-level headers](https://www.w3.org/WAI/tutorials/tables/multi-level/)). Michigan State says multi-cell headings should not be used: tables keep "a single row of simple yet meaningful column headings", and "Complex tables should be restructured or broken into simpler tables" ([MSU, tables](https://webaccess.msu.edu/tutorials/basics/table)). WebAIM gives the reason: "some screen readers still do not fully support complex tables with spanned or multiple levels of row and/or column headers. When possible, try to 'flatten' the table" ([WebAIM, data tables](https://webaim.org/techniques/tables/data)). The project decides (toolkit-standard §D 21). The Cases and Build below show the group-header side, and the [required] markup below applies wherever a group header is kept; on the one-row side, the table is split instead.

No design system sets a maximum: Primer, GOV.UK, Carbon and ONS give none, nor do the W3C multi-level tutorial, the Analysis Function or the GPO Style Manual. The W3C applies multi-level markup to "Tables with three or more header cells associated with each data cell" and suggests "splitting the information in smaller, more manageable tables" ([W3C, multi-level headers](https://www.w3.org/WAI/tutorials/tables/multi-level/)).

**Cases**
- Columns "Web", "iOS", "Android" scattered among others → adjacent, under a group header "Platforms".
- Three levels of merged headers (area, section, measure) → one table per area.
- Vertical rules between all twelve columns → remove them; one rule or a wider gap between the two groups.

**Accessibility**
- [required] 1.3.1: a group header is a `th` with `colspan` and `scope="colgroup"`, its columns in a `colgroup`; a row group header is a `th` with `scope="rowgroup"` inside its own `tbody`. Screen readers then announce the group with the cell.
- [weak] Splitting into several tables gives each its own caption, which serves everyone.

**Build**
- [required] Column groups: `colgroup` with `span`, and a group `th` with `colspan` and `scope="colgroup"` in the first header row ([W3C, multi-level headers](https://www.w3.org/WAI/tutorials/tables/multi-level/)).
  ```html
  <colgroup><col><col span="3"></colgroup>
  <thead><tr><td></td><th scope="colgroup" colspan="3">Platforms</th></tr>
    <tr><th scope="col">Component</th><th scope="col">Web</th><th scope="col">iOS</th><th scope="col">Android</th></tr></thead>
  ```
- [moderate] Row groups: one `tbody` per group, its first row a `th scope="rowgroup" colspan="…"`.
- [required] The group boundary is one border on the group's first `col` or cell, from a token (code-standard rule 22).
- [weak] Markup basics are [HTML semantics: *Tables for data*](../../code/html-semantics.md#tables-for-data).

**Check**
- *Script* could: flag a multi-row `thead` for review, and a spanning `th` without `scope="colgroup"`.
- *Judgement*: does the grouping match how the reader thinks about the columns?

**Sources.** The W3C tutorial and Primer agree that deep hierarchy belongs outside one table; as linked.

## Column widths

How wide each column of a data table is. What goes in a column is [*What earns a column*](#what-earns-a-column); text that overflows its width is [*Truncation*](#truncation); figures and their alignment are [*Alignment and figures*](#alignment-and-figures).

**What good looks like**
- [strong] **Width follows content.** Primer's default column width is `'grow'`: "Stretch to fill available space, and min width is the width of the widest cell in the column" ([Primer DataTable column source](https://raw.githubusercontent.com/primer/react/main/packages/react/src/DataTable/column.ts)); Carbon: "Column widths can vary by content and only require a minimum spacing between columns" ([Carbon data table style](https://raw.githubusercontent.com/carbon-design-system/carbon-website/main/src/pages/components/data-table/style.mdx)); Cloudscape: "If the width is not set, the browser automatically adjusts the column width based on the content" ([Cloudscape table source](https://raw.githubusercontent.com/cloudscape-design/components/main/src/table/interfaces.tsx)). No source opened recommends equal widths.
- [moderate] **The room left over goes to the growing columns.** Primer's `'grow'` columns share it, "Stretch to fill available space" (Primer DataTable column source); MUI's `flex` divides "the remaining space in the Data Grid among all flex columns in proportion to their `flex` value" ([MUI X column dimensions](https://raw.githubusercontent.com/mui/mui-x/master/docs/data/data-grid/column-dimensions/column-dimensions.md)); with resizable columns Cloudscape gives it to the last, "the last visible column always fills the remaining space of the table" (Cloudscape table source).
- [moderate] **A column's width and minimum width are set from its content.** Cloudscape: "Always set the column width and minimum width properties based on content length. When setting it, avoid text wrapping in more than three rows and too much white space after cell content" ([Cloudscape table usage](https://cloudscape.design/components/table/?tabId=usage)); Primer: "Use the column width options to appropriately size the columns depending on the content and the available horizontal space" ([Primer DataTable guidelines](https://primer.style/product/components/data-table/guidelines/)).

**How**
- [weak] **A fixed width only where content length is stable.** Primer's `'auto'` column "is the width of it's widest cell. Not intended for use with columns who's content length varies a lot because a layout shift will occur when the content changes", and an explicit width "will be exactly that width and will not grow or shrink" (Primer DataTable column source).
- [weak] **Proportional widths when the layout needs them.** GOV.UK: "You can use the width override classes to set the width of table columns", such as `govuk-!-width-one-half` on a header cell ([GOV.UK table](https://raw.githubusercontent.com/alphagov/govuk-design-system/main/src/components/table/index.md)); Atlassian's head cell takes "The width of the cell as a percentage" ([`@atlaskit/dynamic-table` types](https://unpkg.com/@atlaskit/dynamic-table@19.3.9/dist/types/types.d.ts)).
- [weak] **A data table gets width.** Carbon: "consider giving your data table the most width on the page" ([Carbon data table usage](https://raw.githubusercontent.com/carbon-design-system/carbon-website/main/src/pages/components/data-table/usage.mdx)).

**Cases**
- An empty Balance column is 200px wide and an Hours column 352px for "3 h", because every column takes an equal share → size columns to content and let the growing columns share the rest (Primer `'grow'`, MUI `flex`).
- A status column shifts width as rows load → Primer's explicit width is one answer (a weak item, above); no source sets a width for status columns, so the project decides. Rechecked 2026-12-22 in Carbon, Spectrum, Fluent, Primer, USWDS, Atlassian, Cloudscape and PatternFly: none does.

**Accessibility**
- [required] 1.4.10 Reflow excepts data tables that need two dimensions; a table wider than its container scrolls inside its own box ([*Responsive tables*](#responsive-tables)).
- [required] 1.4.12 Text Spacing: a column sized to its content still fits it at the increased spacing, so no width is set in pixels around text that must not clip.

**Build**
- [moderate] In CSS grid, a content column is `minmax(max-content, 1fr)`, as Primer builds its columns (Primer DataTable column source); in a `table`, the browser's automatic layout sizes columns to content ([MDN `table-layout`](https://developer.mozilla.org/en-US/docs/Web/CSS/table-layout): `auto`, "The widths of the table and its cells are adjusted to fit the content").

**Check**
- *Script:* could, per column, compare its rendered width with its widest cell's and flag a column more than twice as wide as its content while another column wraps or truncates; flag equal widths across columns whose content lengths differ by more than half.
- *Judgement:* do the growing columns take the leftover room while the others stay at their content width?

**Sources:** Primer (DataTable source and guidelines; the guidelines describe `'grow'` as `minmax(auto, 1fr)` where the source uses `max-content`), Carbon (website source), Cloudscape (source and usage), MUI X (docs source), GOV.UK (design-system source), Atlassian (`@atlaskit/dynamic-table` types) and MDN. Silent: no source gives a width for numeric or status columns; NN/g's table articles set no widths.

---

## Alignment and figures

**What good looks like**
- [strong] Numbers right-aligned so place values line up ([GOV.UK table](https://design-system.service.gov.uk/components/table/): "align the numbers to the right in table cells").
- [moderate] Text left-aligned. Headers align with their column's content.
- [weak] Numeric columns set in tabular figures, so every digit takes the same width.

**How**
- [weak] Right-align numbers that are compared: counts, amounts, sizes, percentages, durations. Left-align identifiers that happen to be numeric (a version, a postcode, an ID): they are labels.
- [weak] Same precision down a column, so decimals line up ([data: numbers](data.md#numbers)).
- [weak] Tabular figures: `font-variant-numeric: tabular-nums` on numeric cells ([MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/font-variant-numeric): figures "all of the same size, allowing them to be easily aligned like in tables"). A font without tabular figures is a finding for the type choice.
- [weak] Status badges and icons left-aligned, with their header ([Polaris DataTable source](https://github.com/Shopify/polaris/blob/main/polaris.shopify.com/content/components/tables/data-table.mdx): "Align headers with their related data", "Don't center align"). Dates left-aligned in one fixed-width format, or right-aligned if compared as numbers; pick one per product.
- [weak] Units in the header; a currency symbol may stay in the cell when columns mix currencies.

**Cases**
- A "Findings" column of counts left-aligned → right-align it and its header.
- Amounts with 0, 1 or 2 decimals → fix two decimals for the column.
- A proportional font makes "111" narrower than "888" → set tabular figures on the column.
- Version numbers right-aligned → left-align: nobody adds versions.

**Accessibility**
- [weak] No criterion requires alignment; it is a readability decision. 1.4.12 Text Spacing: a fixed-width numeric column still survives increased spacing.

**Build**
- [required] Numeric columns take `text-align: end` and `font-variant-numeric: tabular-nums`, set from a column attribute such as `data-type="number"` on header and cells ([HTML semantics: *Table behaviour*](../../code/html-semantics.md#table-behaviour); code-standard rule 6).
- [required] `end`, not `right`, so a right-to-left table mirrors ([i18n: *Logical properties and mirroring*](../../code/i18n.md#logical-properties-and-mirroring)).
- [weak] Figures are formatted by `Intl.NumberFormat` or the server's equivalent with fixed fraction digits per column, never by string padding ([i18n: *Numbers, dates, plurals and lists*](../../code/i18n.md#numbers-dates-plurals-and-lists)).

**Check**
- *Script* could: for each column whose cells parse as numbers, assert computed `text-align` is right or end and `font-variant-numeric` includes `tabular-nums`; assert the header matches.
- *Judgement*: is a numeric-looking column a quantity or a label?

**Sources.** GOV.UK, Primer, Polaris and Material ([data tables](https://m1.material.io/components/data-tables.html): "Right-aligned numeric columns", "Left-aligned text columns") agree on right-aligned numbers; NN/g's data-tables article does not cover alignment. Polaris forbids centring.

## Cell content and empty cells

**What good looks like**
- [weak] Each cell holds its value "in the shortest possible format" (Primer DataTable guidelines).
- [weak] One content type per column, aligned by type.
- [weak] An empty cell means one thing in a table, and the reader can tell it from zero, unknown and not applicable.

**How**
- [weak] By type: text left; quantities right in tabular figures ([data: numbers](data.md#numbers)); identifiers that look numeric left; dates in one format ([data: dates and times](data.md#dates-and-times)); status as a short label or badge, left ([status badges and pills](../components/badge.md#status-badges-and-pills)); a link only on the identifier; row actions: [*Row actions*](#row-actions).
- [moderate] Long text: Primer prefers wrapping to truncation; Polaris says "Wrap instead of truncate" because rows that start alike look the same when cut. Prose longer than a line or two belongs on the record page (*Truncation*).
- [weak] Empty cells: Primer says "By default, leave empty cells blank … Just don't use a character like "x" or "-". It creates a weird experience for assistive technologies like screen readers." Blank for "no value", and a word where the reason matters to the reader ([data: numbers](data.md#numbers)) ("None", "Not measured", "Not applicable"), so a screen reader announces a meaning rather than "dash".
- [weak] Zero, missing and not applicable are three values, owned by [data: numbers](data.md#numbers): a count column shows "0", never blank; missing data is "Not measured", never "0".
- [weak] Repeated values: a value repeated down many rows (the same owner, the same date) can be shown once per group when the rows are sorted by it, if the table is never re-sorted; in a sortable table, repeat it.

**Cases**
- "—" in cells meaning "no findings" in one column and "not audited" in another → "0" for no findings, "Not audited" for the other.
- "N/A" in grey on half the rows of a column → if the column does not apply to half the rows, ask whether it belongs in this table or in a group of its own (Primer: columns "usually empty" mean a list).
- A description cell holding a paragraph → one line and the full text on the record page.

**Accessibility**
- [weak] 1.3.1: a blank `td` is announced as blank, which is honest; a glyph such as "–" or "✕" is announced by name, or skipped, depending on the screen reader. A word is the only form announced the same everywhere.

**Build**
- [required] A blank cell is an empty `td`; a reason is a word in the cell ("Not measured"); zero is "0" (code-standard rule 12: a fallback renders only when the value is missing).
- [weak] Dates in a `time` element with a machine `datetime`; numbers formatted by the locale ([i18n: *Numbers, dates, plurals and lists*](../../code/i18n.md#numbers-dates-plurals-and-lists)).
- [required] An icon in a cell is `aria-hidden` with visible or visually hidden text beside it (code-standard rule 18; [code accessibility: *Hidden content*](../../code/accessibility.md#hidden-content)).
- [required] The only link in a row is on the identifier; the whole row as a target is a stretched link from that one `a`, not a click handler on `tr` (code-standard rule 21).

**Check**
- *Script* could: flag cells whose whole text is "-", "–", "—", "x" or "✕" with no accessible text; flag a numeric column with blank cells and no zeros; flag more than one content type in a column.
- *Judgement*: does each blank mean one thing?

**Sources.** Primer and Polaris. Primer's "leave it blank" disagrees with the common dash convention; Primer's reason is the screen-reader experience; the words for reasons are data.md's.

## Status and boolean cells

**Use when / don't use**
- [weak] A mark (✓ or blank) when the question is yes or no for one attribute and the reader scans down the column.
- [weak] A count when the question is how many: "7 of 9", right-aligned.
- [weak] Text when there are more than two states, or the state needs words ("Partial", "Not measured", "Blocked").
- [weak] Never marks for three or more states, and never two different marks (✓ and ✕) where one mark and a blank would do.

**How**
- [weak] Status vocabulary: one short label per state, in a fixed list ([status badges and pills](../components/badge.md#status-badges-and-pills)). A long status label repeated on every row moves its repeated words into the header: "Code generation" as the header, "Ready" or "Blocked" in the cells, not "Not ready for code generation" forty times (Datawrapper: "bring repeating words in the column header").
- [weak] A status the same in every row is the state of the set, not of a row: say it once above the table and drop the column (*What earns a column*), or group rows by status so each status is said once in a group header (*Grouping and header hierarchy*).
- [weak] A status needing attention gets the colour and icon; neutral and good states stay quiet (*Colour in cells*).
- [required] Pair a status with what to do about it on the record page or in a described-by text; a cell is a label, not a message (design-standard rule 10 for the message).

**Cases**
- A "Status" column repeating "Not ready: missing guidance" on 38 of 40 rows → header "Ready", cells "No" (or blank) and "Yes"; better, a sentence "2 of 40 are ready" and the two named.
- A "Supported" column with ✓, ✕ and "~" → text: "Yes", "No", "Partial".

**Accessibility**
- [required] 1.4.1 applies to state cells. 1.3.1: a ✓ has a text equivalent ("Yes" or the attribute's name) through visually hidden text, not a `title`.
- [weak] A mark column's header names the attribute, so "✓" announced with its header reads "Usage, yes".

**Build**
- [required] A mark is an `svg` with `aria-hidden="true"` plus visually hidden text ("Yes", "Present"), never a `title` alone ([code accessibility: *Hidden content*](../../code/accessibility.md#hidden-content); code-standard rule 18).
  ```html
  <td><svg aria-hidden="true">…</svg><span class="visually-hidden">Yes</span></td>
  ```
- [required] A status is a badge component with the state as an attribute (`data-status="blocked"`), its colour and icon from the attribute, its text always present (code-standard rule 9).
- [required] The status vocabulary comes from one list in the model, so cells and filters share it (code-standard rule 29).
- [strong] **In Figma, a status cell is a cell type holding the status or label component**, not a styled text: Cloudscape's basic cell `Type` status, Elastic's row cell `Content` status and badge, Atlassian's status column, PatternFly's content cell `Type` label, Primer's `LabelCell`. (The Cloudscape, Elastic, Atlassian, PatternFly and Primer kits, read 2026-12-22.) No kit read has a boolean or check-mark cell.

**Check**
- *Script* could: flag a status cell over about 25 characters repeated in more than half the rows; flag a column of ✓/✕ glyphs with no text alternative.
- *Judgement*: is the mark on the rows that need the reader's eye?

**Sources.** NN/g warns that checkmarks "can't stand alone" and asks for short text ([comparison tables](https://www.nngroup.com/articles/comparison-tables/)); Datawrapper gives repeating words into the header. No system read on 2026-12-22 (Carbon, Spectrum, Fluent, Primer, USWDS, Atlassian, Cloudscape, PatternFly, Polaris) gives guidance on status or boolean columns.

## Many boolean columns: matrix, heatmap or summary

**Use when / don't use**
- [weak] Many mark columns side by side, where the reader looks for patterns and outliers across the set: a heatmap lets readers "quickly skim the table for outliers and patterns" ([Datawrapper, heatmaps for tables](https://www.datawrapper.de/blog/heatmaps-for-tables/)).

**How**
- [weak] Count and summary: one right-aligned count ("7 of 9 present" or "2 missing"), sortable, with the attributes' names on the record page or in an expandable row ([Carbon expandable rows](https://carbondesignsystem.com/components/data-table/usage/): to "present large amounts of data in a small space"). Totals per attribute in a footer row or a short list above.
- [weak] Matrix: rows by attributes, cells filled or empty, one hue. Sort rows by completeness and columns by how often the attribute is present, so the pattern reads as a block and the outliers stand out. Datawrapper: a heatmap lets readers "quickly skim the table for outliers and patterns" ([Datawrapper, heatmaps for tables](https://www.datawrapper.de/blog/heatmaps-for-tables/)). Shape, not colour, carries the state: a filled square or ✓ for present, empty for absent, so it survives greyscale. The matrix is a second view of the same data, not the default table, unless the pattern is the message.
- [weak] Whichever form, the per-attribute totals are said once ("Usage: 3 of 40"), so the reader can see which attribute is the common gap without reading forty rows.
- [weak] Past three or four yes/no columns, read them as sets and give the pattern a matrix view: each column is a set and each row a member, and UpSet's authors say Venn diagrams do not scale "beyond three or four sets" while a matrix "works best for set data with more than three and less than about 30 sets" ([UpSet](https://upset.app/)). One source, about set visualisation rather than tables.

No source gives a boolean-column count for tables themselves: NN/g, Primer, Carbon, Datawrapper and Red Hat set none, nor did Spectrum, Fluent, USWDS, Atlassian, Cloudscape or PatternFly when read on 2026-12-22; Red Hat has "no maximum number of columns or rows" ([Red Hat table guidelines](https://ux.redhat.com/elements/table/guidelines)), and NN/g's "up to 5" counts the items compared, not their attributes ([NN/g, comparison tables](https://www.nngroup.com/articles/comparison-tables/)).

**Cases**
- An audit table with nine red ✕ columns, mostly true in every row → default view: identifier, status, "Missing: 8 of 9", owner; above it, "Missing across 40 components: usage 37, code notes 40, …"; a "Matrix" view shows the 40 × 9 grid sorted so the two near-complete components sit at the top.
- A platform-support table, three columns → keep the three mark columns: three is few, and each differs between rows.

**Accessibility**
- [required] A matrix is a real `table` with row and column headers; each cell has a text value ("Present" visually hidden) so the matrix reads cell by cell. A heatmap drawn as a canvas or SVG needs the table as its alternative ([data visualisation: long descriptions and data tables](data-visualisation.md#long-descriptions-and-data-tables)).
- [required] 1.4.1 and 1.4.11: filled versus empty is shape; a filled cell's colour meets 3:1 against its background.

**Build**
- [required] The matrix is a real `table`: attributes as `th scope="col"`, rows with `th scope="row"`, each cell's state as visually hidden text ([HTML semantics: *Tables for data*](../../code/html-semantics.md#tables-for-data)).
- [required] Fill comes from the cell's state attribute (`td[data-present]`), shape from the mark, colour from one token (code-standard rule 6, code-standard rule 22).
- [weak] A count cell is a number cell (*Alignment and figures*); the per-attribute totals go in a `tfoot` row of `th scope="row"` and figures.
- [weak] An expandable row for the attribute names is [disclosure: expandable table rows](disclosure.md#expandable-table-rows).
- [weak] A heatmap drawn as SVG or canvas keeps this table as its alternative ([data visualisation: long descriptions and data tables](data-visualisation.md#long-descriptions-and-data-tables)).

**Check**
- *Script* could: count adjacent boolean-mark columns.
- *Judgement*: does the reader ask about one row, or about the pattern across the set?

**Sources.** Datawrapper on heatmaps, Carbon on expandable rows, NN/g on showing only differences.

## Feature comparison tables

**Use when / don't use**
- [weak] A comparison table when people choose between a few offerings (plans, products, versions) by reading the same attributes across them. NN/g suggests a static comparison "if you have 5 offerings or fewer", and notes that "Most dynamic comparison tables accept 3–4 items only" ([NN/g, comparison tables](https://www.nngroup.com/articles/comparison-tables/)).
- [weak] Not for a set people browse or filter: past about five offerings it is a list with facets ([filtering](filtering.md)), with a compare action on the few chosen.
- [weak] Not when the attributes are incomplete: NN/g, "if the information isn't complete for all compared products, it might as well not be in a comparison table at all".

**How**
- [weak] Offerings as columns, attributes as rows: there are more attributes than offerings (*Table, list or cards* on transposing). The offering's name, price and main action sit in the header row.
- [moderate] Freeze the header row so each column keeps its name while scrolling: NN/g, "keep column headers fixed as users scroll", because people "will easily forget which column is for which product"; Baymard's comparison testing found the same for sticky product headings ([Baymard, comparison tools](https://baymard.com/blog/user-friendly-comparison-tools)). Freeze the attribute column too when the offerings overflow sideways (*Sticky header and first column*).
- [moderate] Group the attributes under category headings (pricing, limits, support) rather than one long list; Baymard found categorised specs easiest to scan. One level of grouping, as *Grouping and header hierarchy* says.
- [moderate] Differences first: an "Only show differences" switch hides the rows that are the same for every offering. NN/g: "let users hide the rows for which all offerings are similar, and only show the differences". Baymard ranks hiding above shading the differing rows, and accepts shading only where hiding cannot be offered. The switch says how many rows it hides ("12 identical rows hidden"; design-standard rule 18).
- [weak] A check or blank for yes or no; a short word or figure where the answer has a size ("10 GB", "Email only"). NN/g warns against "symbols like checkmarks that can't stand alone" and asks to keep text short. Never a cross for "no" beside a check for "yes" where a blank does the job (*Status and boolean cells*).
- [weak] Row separators carry the eye across: light rules or stripes (*Zebra stripes and hover*).

**Cases**
- Four plans and forty features in one long ungrouped list → group under five category headings, sticky plan header, and an "Only show differences" switch.
- A cross in every cell of the cheapest plan → blanks for "not included"; the few features it has get a check.
- "Storage ✓" for every plan → the figure in each cell: "5 GB", "50 GB", "Unlimited".
- A shopper adds a ninth product to compare → cap the compare set at four and say so where products are added.

**Accessibility**
- [required] 1.3.1: offering names are `th scope="col"`, attribute names `th scope="row"`, category headings `th scope="rowgroup"`; a check has visually hidden text ("Included") so the cell reads "Priority support, Pro, included".
- [required] 4.1.3: switching "Only show differences" announces the change ("12 identical rows hidden"; design-standard rule 18).
- [required] 2.4.11: the sticky header does not cover the focused row.

**Build**
- [weak] One `table`, one `tbody` per category with a `th scope="rowgroup"` row ([HTML semantics: *Tables for data*](../../code/html-semantics.md#tables-for-data)); stickiness as in *Sticky header and first column* ([HTML semantics: *Table behaviour*](../../code/html-semantics.md#table-behaviour)).
- [required] Which rows are identical is computed in the model from the offerings' values, never from a hand-kept list (code-standard rule 29, code-standard rule 57); identical rows carry an attribute (`data-same`), and the switch hides them with `hidden`, so the markup works without script as the full table (code-standard rule 20).
- [required] A mark is an `aria-hidden` icon with visually hidden text (code-standard rule 18; [code accessibility: *Hidden content*](../../code/accessibility.md#hidden-content)); the hidden-rows count goes to a status region ([code accessibility: *Live regions and status messages*](../../code/accessibility.md#live-regions-and-status-messages)).

**Check**
- *Script* could: flag a comparison table with more than five offering columns, a mark with no text alternative, and rows marked `data-same` whose cell texts differ.
- *Judgement*: does the default view lead with the attributes that tell the offerings apart?

**Sources.** NN/g and Baymard agree on sticky headers and on hiding identical rows; Baymard treats highlighting as a fallback. The hidden-row count is design-standard rule 18.

## Colour in cells

**What good looks like**
- [weak] Most cells carry no colour. Colour marks the few cells that need action, and the reader finds them at once.
- [weak] Status colours mean status; categories use neutral or accent colours.

**How**
- [weak] Spend colour from the attention budget ([visual: emphasis and the attention budget](../design/visual.md#emphasis-and-the-attention-budget)). A colour applied to most rows has no attention left to give.
- [weak] Text colour versus fill: Datawrapper: "The less space colors fill in, the brighter & more different they should be"; bright for coloured text, pastel for whole-cell fills.
- [weak] Magnitude: a sequential single-hue scale (a heatmap), never red to green; NN/g: "color should not be used to communicate information about quantitative values or magnitude" on its own ([NN/g, dashboards](https://www.nngroup.com/articles/dashboards-preattentive/)). Where colour does encode a quantity, the number is in the cell too.
- [weak] The error role is for an error the reader can act on. "Missing" as the normal state of most rows is neutral; the one row that broke since the last run is the error.
- [weak] Never stripe or hover with a status colour (*Zebra stripes and hover*).

**Cases**
- Red ✕ in 300 of 360 cells → neutral blanks and quiet ticks; colour on the one row whose status worsened.
- Whole rows tinted red, amber and green by status → a status badge in one column; the rows stay neutral.
- A "Coverage %" column coloured red to green → plain numbers, right-aligned, with a single-hue bar or a heatmap only if the pattern is the point.

**Accessibility**
- [required] 1.4.1 Use of Color; 1.4.3 for coloured text, 1.4.11 for a fill that carries state. Atlassian: "Never rely on highlighted rows to convey important meaning, selection, or focus" ([Atlassian dynamic table](https://atlassian.design/components/dynamic-table/usage)).

**Build**
- [required] Colour comes from the state attribute on the cell or badge (`[data-status="error"]`) mapped to semantic colour tokens, never a hex in the cell's style (code-standard rule 6, code-standard rule 22, code-standard rule 53).
- [required] No inline `style` per cell for status; a heatmap's magnitude may set a custom property per cell (`--level: 0.4`) that one rule reads (code-standard rule 38).
- [weak] Forced colours: a fill that carries state keeps its mark or text, which survive `forced-colors: active` ([code accessibility: *Reduced motion and colour scheme in code*](../../code/accessibility.md#reduced-motion-and-colour-scheme-in-code)).

**Check**
- *Script* could: count cells with a status-role colour per table and flag over a project threshold share (say a quarter); flag a cell whose colour carries state with no text or icon; measure coloured text contrast.
- *Judgement*: does the colour point at what needs action?

**Sources.** Datawrapper, NN/g and Atlassian; the share threshold is commentary.

## Headers and sorting

**Use when / don't use**
- [weak] Make a column sortable when people look for the top or bottom of it, or for a value within it.
- [weak] Don't make every column sortable by reflex; a long free-text column rarely needs it.

**How**
- [weak] Sorting lives in the header: the header text is a button. No separate "Sort by" menu for a table that has headers (from Carbon).
- [contested] **Three states or two.** Three, a click cycling ascending, descending, back to the default order: [Carbon](https://carbondesignsystem.com/components/data-table/usage/) ("A sorted data table has three states"; its source: "NONE -> ASC -> DESC -> NONE", [Carbon sorting source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/DataTable/state/sorting.ts)), [MUI X](https://mui.com/x/react-data-grid/sorting/), [AG Grid](https://www.ag-grid.com/javascript-data-grid/row-sorting/) ("ascending -> descending -> none") and Ant's default `sortDirections` ([Ant source](https://github.com/ant-design/ant-design/blob/master/components/table/hooks/useSorter.tsx)). Two, a click only reversing the sorted column: Primer ("we can only cycle between ASC <-> DESC, NONE is not supported", [Primer sorting source](https://github.com/primer/react/blob/main/packages/react/src/DataTable/sorting.ts)), React Aria and Spectrum ([`useTableState`](https://github.com/adobe/react-spectrum/blob/main/packages/react-stately/src/table/useTableState.ts)), Fluent ([`useTableSort`](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-table/library/src/hooks/useTableSort.ts)), Cloudscape, USWDS ([USWDS table source](https://github.com/uswds/uswds/blob/develop/packages/usa-table/src/index.js)) and Salesforce's `lightning-datatable` ("clicking it subsequently reverses the order", [specification](https://developer.salesforce.com/docs/component-library/bundle/lightning-datatable/specification)). The table systems lean two-state; the three-state cycle is mostly the grids'.
- [strong] **One column sorted at a time.** ARIA 1.2: "authors SHOULD apply aria-sort to only one header at a time" ([WAI-ARIA 1.2, `aria-sort`](https://www.w3.org/TR/wai-aria-1.2/#aria-sort)). Carbon, Primer, Spectrum, Fluent, Atlassian, Polaris, USWDS and Salesforce sort by one column only.
- [contested] **The neutral icon on unsorted headers.** Carbon shows it on hover only ("unsorted icons are only visible on hover"); Cloudscape shows a caret at rest; Spectrum S2, Fluent and Polaris show no icon until a column is sorted ([S2 `TableView`](https://github.com/adobe/react-spectrum/blob/main/packages/@react-spectrum/s2/src/TableView.tsx); Fluent `useTableHeaderCell`; [Polaris IndexTable](https://unpkg.com/@shopify/polaris/build/esm/components/IndexTable/IndexTable.js)). Roselli shows it always, which also serves touch, where there is no hover.
- [moderate] **Multi-column sort, where offered**, adds columns by a modifier click: Shift-click in AG Grid ("hold down Shift while clicking the column header"), a modifier key in MUI X (a paid plan). Cloudscape's `multiColumnSort` instead puts "add to sort" and "remove from sort" in each header's menu, with a priority badge on each sorted header. Ant takes a priority per column (`sorter.multiple`). No other table system read offers it; a table that needs it is likely a [data grid](data-grid.md).
- [weak] One sort icon per header: an up or down arrow for the sorted direction, a neutral two-way icon otherwise. The shape changes with the direction, not only the colour ([Roselli, sortable table columns](https://adrianroselli.com/2021/04/sortable-table-columns.html)).
- [weak] A default sort that matches the task (most recent first for activity, most severe first for findings), stated in the design.
- [weak] **The table opens sorted, and the header shows it.** Primer: "If a table is sortable, one column must be sorted by default" ([Primer DataTable](https://primer.style/product/components/data-table/)). Systems take the default sort as a prop: Primer `initialSortColumn` and `initialSortDirection`, Atlassian `defaultSortKey` and `defaultSortOrder` ([`@atlaskit/dynamic-table` types](https://unpkg.com/@atlaskit/dynamic-table@19.3.9/dist/types/types.d.ts)), Fluent `defaultSortState`, Ant `defaultSortOrder`; USWDS marks the default column with `aria-sort` in the markup ([USWDS table](https://designsystem.digital.gov/components/table/)). The default sorted column carries the same icon and `aria-sort` as a clicked one.
- [weak] The first click's direction is a choice per column: Polaris's `defaultSortDirection` "Defaults to descending", overridable per heading; Salesforce's first sort is ascending.
- [required] Sorting re-renders the rows only. The header, toolbar and pagination stay put (design-standard rule 2), and focus stays on the header button.
- [weak] Sort direction words follow the data: "Newest first", "A to Z", "Largest first" in any visible sort summary.

**Cases**
- A sort control as a dropdown above a table with headers → move it into the headers.
- Two columns showing arrows after two clicks → only the last-clicked column is sorted; reset the other.
- An arrow that only changes colour between states → change the shape as well: 1.4.1.
- A sort click re-renders the whole region and focus falls to the body → keep focus on the button (code-standard rule 14).

**Accessibility**
- [required] 4.1.2 Name, Role, Value: the sorted header carries `aria-sort="ascending"` or `"descending"`; Roselli says not to put `aria-sort` on more than one header and to remove it from unsorted ones.
- [contested] **`aria-sort="none"` on unsorted sortable headers.** Set on each: Spectrum ([`useTableColumnHeader`](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/table/useTableColumnHeader.ts), skipped on Android, "aria-sort not supported in Android Talkback"), Fluent, Carbon ([`TableHeader`](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/DataTable/TableHeader.tsx)) and SLDS ([SLDS data tables source](https://github.com/salesforce-ux/design-system/blob/main/ui/components/data-tables/index.jsx)). Removed: Primer, USWDS, Ant, Roselli and the APG example, which sets it on "the currently sorted column" only. `none` is ARIA's default value, so both are valid; Cloudscape's multi-sort declares it on the primary column only.
- [strong] 4.1.3: some screen readers do not announce the change; a short live-region message covers it: Roselli ("Sorted by size, largest first"), USWDS (`aria-live="polite"`: "The table named … is now sorted by … in ascending order"), SLDS (an assistive "Sorted {direction}" in a polite live region).
- [required] 2.1.1: the header control is a real `button`.

**Build**
- [moderate] A `button` inside the `th`; `aria-sort` on the sorted header only; the sort instruction in the caption; the order announced in a status region ([HTML semantics: *Table behaviour*](../../code/html-semantics.md#table-behaviour); [APG sortable table](https://www.w3.org/WAI/ARIA/apg/patterns/table/examples/sortable-table/)).
- [required] Without script the header is a link to `?sort=…&dir=…`, sorted on the server (code-standard rule 20); with script, the address still changes ([javascript: *State in the address and history*](../../code/javascript.md#state-in-the-address-and-history)).
- [required] Re-sort replaces the `tbody` rows only; focus stays on the header button (code-standard rule 14).
- [required] The direction icon swaps shape by `aria-sort` value (`th[aria-sort="ascending"] svg`), so state is styled from the attribute, not a class (code-standard rule 9).
- [weak] Sorting text uses `Intl.Collator` for the page's language ([i18n: *Locale-aware sorting*](../../code/i18n.md#locale-aware-sorting)).
- [contested] **In Figma, the sort state is a variant axis on the header cell**, with sortability apart from it. Carbon: `Sorted` none, ascending, descending, and a `Sortable` axis; its hover variant on an unsorted sortable header adds the two-way arrow. Primer: `sort` none, asc, desc, beside `type` label, checkbox or empty. Elastic: `Sort` ascending, descending, none. Atlassian: a `sortOrder` part (ascending, default, descending) and an `isSortable` boolean on the header. Cloudscape: `Sort` off, ascending, descending and none, where off is the sortable-but-unsorted caret. PatternFly: header `State` with sorted ascending and descending, and a `Sortable` boolean. USWDS: `sorted` true or false and a `sortable` boolean. Fluent: a `Sorting` boolean. (The Carbon, Primer, Elastic, Atlassian, Cloudscape, PatternFly, USWDS and Fluent 2 kits, read 2026-12-22.) Where kits differ, figma-standard rule 56 applies.

**Check**
- *Script* could: assert each sortable header contains a `button`; at most one `th` has `aria-sort`; after a click, the toolbar's position is unchanged (the shape of design-standard rule 2's check) and focus is on the same button.
- *Judgement*: does the default sort serve the table's task?

**Sources.** Carbon and Roselli agree on three states and one sorted column; they differ on icon visibility. Read 2026-12-22 in source: Spectrum and React Aria, Fluent, Primer, Carbon, Cloudscape, USWDS, SLDS, Atlassian, Polaris and Ant; MUI X and AG Grid docs; ARIA 1.2 and the APG; eight Figma kits. Material 3 has no data table, and GOV.UK no sortable one. Not read: Salesforce's `lightning-datatable` prose (403) and the Fluent 2 and Atlassian usage pages. Atlassian's and Polaris's `aria-sort` was not found in their built code.

## Column-header filters

**Use when / don't use**
- [required] The filter bar above the table is the default: one bar narrows one list (design-standard rule 3), and its forms are [filtering: filter bar, sidebar or filter dialog](filtering.md#filter-bar-sidebar-or-filter-dialog). This section covers filtering from the header and how it fits that rule.
- [weak] A "Filter by this column" entry in a column's menu when people think "show me only these values of this column" while looking at it; the entry sets the bar's facet, so the bar stays the one place filters live.
- [contested] A filter row under the headers (one input per column) only in a data grid for expert, spreadsheet-like work, where most columns are filtered by typed values and a bar of that many facets would not fit ([data-grid](data-grid.md)). There the row replaces the bar. Against: grids keep both in step: MUI X's header filters add "a row to the top of the Data Grid", and "Filters added through the filter panel are synchronized with header filters, and vice versa" ([MUI X header filters](https://mui.com/x/react-data-grid/filtering/header-filters/)); AG Grid's floating filters are "an additional row under the column headers" ([AG Grid floating filters](https://www.ag-grid.com/javascript-data-grid/floating-filters/)).
- [moderate] Never a filter icon or input in every header of an ordinary table: Atlassian says "Never put additional controls like links or buttons in table headings" ([Atlassian dynamic table](https://atlassian.design/components/dynamic-table/usage)), and the header already holds the sort button.

**How**
- [weak] Column menu: one menu button per header beside the sort control ([data-grid: anatomy](data-grid.md#anatomy)); "Filter by Owner…" opens the same control the bar uses for that facet, and the applied value shows in the bar's applied filters ([filtering: applied filters and clear all](filtering.md#applied-filters-and-clear-all)).
- [weak] A filtered column says so in its header: a filled filter mark beside the label, so the reader knows why rows are missing. NN/g asks for "a clear visual indication that filters are active" and says "Filter syntax should be transparent to users" ([NN/g, data tables](https://www.nngroup.com/articles/data-tables/)).
- [weak] Filter row: each input fits its column's type (text, a menu of the column's values, a date range), carries a clear button, and the columns keep a minimum width so inputs stay usable. Shestopalov describes these three filter types, a reset control on each box and minimum column widths ([Smashing, complex web tables](https://www.smashingmagazine.com/2019/02/complex-web-tables/)).
- [moderate] Carbon puts "complex filters" in the table's toolbar, not the headers ([Carbon data table](https://carbondesignsystem.com/components/data-table/usage/)); Primer's table filter is "An input used to filter table data", in the table header area above the columns, not inside them ([Primer DataTable guidelines](https://primer.style/product/components/data-table/guidelines/)).
- [weak] Every route writes the same address parameters ([filtering: filters in the address](filtering.md#filters-in-the-address)).

**Cases**
- A table with a filter bar and a funnel icon in each header doing the same job → keep the bar; the header icon becomes a column-menu entry that sets the bar's facet.
- Rows vanish after a header filter and nothing outside the column says why → show the filter in the bar's applied list and mark the header.
- A thirty-column grid where analysts filter by typed values in most columns → a filter row under the headers, and no bar.

**Accessibility**
- [required] 1.3.1 and 4.1.2: each filter input is labelled with its column's name ("Filter Owner"); a header menu button is named "Column menu: Owner" (code-standard rule 18).
- [required] 4.1.3: the new row count is announced after a filter applies.
- [required] 2.4.3: a filter row's inputs sit in reading order with their columns; tabbing through it does not enter the body.

**Build**
- [required] One GET `form` for the list whichever control sets it; a column-menu entry focuses or opens the bar's field rather than holding a second copy ([HTML semantics: *Search and filter forms*](../../code/html-semantics.md#search-and-filter-forms); code-standard rule 20).
- [weak] A filter row is a second `tr` in `thead` of `td` cells holding labelled inputs (the row is not headers); the inputs belong to the list's form through the `form` attribute.
- [required] The filtered-header mark comes from the address state, styled from an attribute on the `th` (`data-filtered`) (code-standard rule 9); the count goes to a status region ([code accessibility: *Live regions and status messages*](../../code/accessibility.md#live-regions-and-status-messages)).

**Check**
- *Script* could: flag a table with both a filter bar and filter controls in its headers; flag header filter inputs without a label; assert the address changes when a header filter applies.
- *Judgement*: do people filter while looking at a column, or before they look at the table?

**Sources.** Smashing describes filter boxes in headers; Atlassian forbids extra controls in headings, and Carbon and Primer put filters above the table. One bar per list is design-standard rule 3, so a header filter row (Smashing's complex tables) replaces the bar, never joins it.

## Density and row height

**What good looks like**
- [weak] One row height per table, matched by the header row (Carbon: the header "should always match the row size of the table").
- [weak] Two densities at most per product: a default and a compact, as Cloudscape ships.

**How**
- [weak] Carbon's five heights are a reference: 24, 32, 40, 48 and 64px for two-line rows ([Carbon data table](https://carbondesignsystem.com/components/data-table/usage/)); its React table defaults to `lg`, 48px (`size ?? 'lg'`, [Carbon DataTable source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/DataTable/DataTable.tsx)). Choose 40 as the default and 32 as compact for data tools; 48 when rows hold controls used by touch.
- [moderate] **Other systems' heights.** Spectrum S2 rows are 32, 40 (regular, the default) and 48px at compact, regular and spacious, at the medium scale (40, 50 and 60 at the large, touch scale) ([S2 `TableView`](https://github.com/adobe/react-spectrum/blob/main/packages/@react-spectrum/s2/src/TableView.tsx)). Fluent cells are 44, 34 and 24px high (`height` in table layout, `minHeight` in flex) ([Fluent `TableCell` styles](https://github.com/microsoft/fluentui/tree/master/packages/react-components/react-table/library/src/components/TableCell)). Primer sets padding, not height: condensed, normal (the default) and spacious ([Primer `Table.module.css`](https://github.com/primer/react/blob/main/packages/react/src/DataTable/Table.module.css)); so do USWDS (default and compact, [USWDS table mixin](https://github.com/uswds/uswds/blob/develop/packages/uswds-core/src/styles/mixins/general/table.scss)) and Atlassian. Two systems put 40px in the middle of their range: Carbon and Spectrum.
- [weak] Rows hold one line by default. A second line (a description under the name) means the 64px class of row for the whole table, never mixed heights.
- [required] Padding comes from the spacing scale (*Spacing scale* in [visual](../design/visual.md#spacing-scale-and-proximity); code-standard rule 22 for the code half).
- [weak] A density setting is a feature someone must ask for; offering five sizes is not.
- [weak] Match row height to the number of rows: a short table reads better roomy, a long one compact. Datawrapper: "If you show only a few rows, a wide layout is more pleasant to the eye. If your table has a lot of rows, consider a compact layout".
- [strong] Density is spacing, never type size: [*Cell and header text*](#cell-and-header-text). Shrinking the text to fit more columns is a sign the columns need cutting (*What earns a column*), not a denser table.
- [contested] Systems name three densities: Primer's condensed, normal and spacious ([Primer DataTable](https://primer.style/product/components/data-table/)); MUI X's compact, standard and comfortable ([MUI X accessibility](https://mui.com/x/react-data-grid/accessibility/)). Cloudscape ships two, comfortable and compact ([Cloudscape content density](https://cloudscape.design/foundation/visual-foundation/content-density/)). Spectrum S2 and Fluent also name three (above), and Carbon five. PatternFly and USWDS also name two: PatternFly's compact table, to "show as much data per page as possible" ([PatternFly table](https://www.patternfly.org/components/table/design-guidelines)), and USWDS's compact modifier. Cloudscape warns that compact "can hinder readability".
- [strong] **In Figma, density is a variant or a set of cell sizes.** PatternFly: `Size` default or compact on rows, cells and headers. Elastic: a `Compressed` axis on table, header and cell. USWDS: a `compact` axis on cells. Fluent: four sets of cells, Smaller, Small, Medium and Large. Carbon: `Size` on the toolbar and batch bar. (The PatternFly, Elastic, USWDS, Fluent 2 and Carbon kits, read 2026-12-22.)

**Cases**
- Rows that grow when one cell wraps → set a column width or truncation (see *Truncation*); the row height is fixed.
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
- [weak] **Smaller cells on a phone, only for data-heavy tables.** GOV.UK: "Tables with lots of data benefit from a smaller font size on small screens", 16/20 against 19/25 ([GOV.UK table](https://github.com/alphagov/govuk-frontend/blob/main/packages/govuk-frontend/src/govuk/components/table/_mixin.scss)).
- [required] Numbers in cells: [*Alignment and figures*](#alignment-and-figures).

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
- [required] 1.4.10 Reflow: the table scrolls inside its container, not the page (see *Responsive tables*).

**Build**
- [weak] `position: sticky` with `inset-block-start: 0` on `thead th`, and `inset-inline-start: 0` on the row header, inside the table's scroll container; opaque background and border from tokens ([HTML semantics: *Table behaviour*](../../code/html-semantics.md#table-behaviour)).
- [required] Any ancestor with `overflow` other than `visible` or `clip` (a scroll container) becomes what the header sticks to; check the wrapper before adding the rule ([CSS Positioned Layout 3, sticky](https://www.w3.org/TR/css-position-3/#stickypos-insets)).
- [weak] `scroll-padding-block-start` and `scroll-padding-inline-start` on the scroller equal the sticky sizes, from the same custom properties ([code accessibility: *Visible focus*](../../code/accessibility.md#visible-focus)).
- [required] The page header's sticky height is one custom property both offsets read (code-standard rule 46).

**Check**
- *Script* could: tab through a long table and assert each focused element's box is not fully covered by a sticky element.
- *Judgement*: is the table long or wide enough to need it?

**Sources.** NN/g recommends freezing; the focus-obscured detail is W3C's.

## Zebra stripes and hover

**What good looks like**
- [weak] A row hover state on every data table, so the eye can follow a row (Carbon: "The data table's row hover state should always be enabled").
- [moderate] Zebra stripes only where rows are wide and dense enough that the eye loses the line.
- [weak] No vertical rules between columns; alignment makes the columns, and the only vertical line marks a group boundary (*Grouping and header hierarchy*).

**How**
- [strong] Hover: a subtle background from the colour roles, distinct from the selected state, which is stronger and also carries a checkbox. Systems ship separate hover and selected fills: Fluent (`colorSubtleBackgroundHover` against `colorSubtleBackgroundSelected`, [Fluent `TableRow` styles](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-table/library/src/components/TableRow/useTableRowStyles.styles.ts)) and Spectrum S2's highlight style (a 7% grey mix on hover, a 10% blue mix when selected, 15% when both, [S2 `TableView`](https://github.com/adobe/react-spectrum/blob/main/packages/@react-spectrum/s2/src/TableView.tsx)); so do the PatternFly, Elastic and Codex kits (below). In S2's checkbox style a selected row takes the hover fill, and the checkbox carries the state.
- [strong] **Stripes are off by default, an option.** Opt-in in Cloudscape (`stripedRows`, [Cloudscape table interfaces](https://github.com/cloudscape-design/components/blob/main/src/table/interfaces.tsx)), Polaris (`hasZebraStriping`, [Polaris IndexTable](https://unpkg.com/@shopify/polaris/build/esm/components/IndexTable/IndexTable.js)), USWDS (`usa-table--striped`, [USWDS table](https://designsystem.digital.gov/components/table/)), PatternFly (`pf-m-striped`, [PatternFly table styles](https://github.com/patternfly/patternfly/blob/main/src/patternfly/components/Table/table.scss)), SLDS (`slds-table_striped`, [SLDS data tables source](https://github.com/salesforce-ux/design-system/blob/main/ui/components/data-tables/index.jsx)) and Carbon (`useZebraStyles`, [Carbon DataTable source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/DataTable/DataTable.tsx)); Spectrum, Fluent, Atlassian and Primer ship none in the source read.
- [strong] **In Figma, stripes are a boolean and hover is a state.** Stripes: Carbon's body row `Zebra style`, PatternFly's `Row stripe`, USWDS's cell `striped`. Hover: Carbon's body row `State` enabled or hover, PatternFly's row backgrounds (default, hover, selected, clicked), Codex's cell `State` (default, hover, active, selected) and Elastic's row cell `State` (default, hover, selected). (The Carbon, PatternFly, USWDS, Codex and Elastic kits, read 2026-12-22.)
- [moderate] Zebra: when the table has many columns or is read across a wide screen; skip it for narrow tables, where horizontal rules are enough. Carbon offers stripes as an optional modifier.
- [weak] Never stripe with a status colour.
- [moderate] Choosing: whitespace alone for a few columns and few rows, where alignment already holds the line; light horizontal rules for most data tables; stripes for long tables with many columns. Datawrapper: stripe "If you can't avoid many columns", and stripes are "likely unnecessary or even confusing when your table shows data in only a few columns". NN/g lists "light borders, and zebra striping" as aids to scanning without choosing between them ([NN/g, data tables](https://www.nngroup.com/articles/data-tables/)).
- [strong] The evidence for stripes is thin: a study of striped and plain tables found "no evidence that zebra striping consistently improves the accuracy or speed of tasks" and none that it hurts; most participants preferred stripes ([Enders, A List Apart](https://alistapart.com/article/zebrastripingdoesithelp/)). Stripes are a preference that costs little, not a fix for a table that is hard to read.
- [weak] Row actions and hover: [*Row actions*](#row-actions).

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

## Row actions

How actions on one row show: always, on hover over the content, on hover in a column kept for them, or from a menu; icons or words; how many; and how they live beside a clickable row. Actions on several rows at once are *Selection and bulk actions*.

**What good looks like**
- [contested] **At rest or on hover.** Shown at rest: Carbon by default ("the overflow menu icons are persistent on each row", [Carbon](https://carbondesignsystem.com/components/data-table/usage/)), Cloudscape ("persist one or two repetitive actions", [Cloudscape](https://cloudscape.design/patterns/general/actions/incontext-actions/)), Primer ([Primer](https://primer.style/product/components/data-table/)), GOV.UK ([summary list](https://design-system.service.gov.uk/components/summary-list/)), Ant ([Ant table](https://ant.design/components/table)). Shown on hover: Polaris ResourceList's shortcut actions ([Polaris](https://github.com/Shopify/polaris/blob/main/polaris.shopify.com/content/components/lists/resource-list.mdx)), Fluent's `TableCellActions` (`opacity: 0` until the row is hovered, unless `visible`, [Fluent source](https://github.com/microsoft/fluentui/tree/master/packages/react-components/react-table/library/src/components)); Carbon offers it as an opt-in (`overflowMenuOnHover`). No system read bans hover reveal outright. NN/g counts against it: actions "Hidden under a hover gesture or a generic Actions menu" are "hard to discover" ([NN/g, data tables](https://www.nngroup.com/articles/data-tables/)).
- [strong] **Few inline, the rest in one menu.** One or two actions stay inline; past that they go into an overflow ("More") menu: Carbon (fewer than three inline, else the overflow menu), Cloudscape ("more than two actions, group them in a button dropdown"), Primer (a menu, with at most one action pulled out beside it), Polaris ("1 or 2 shortcut actions"), NN/g (inline "if you just have one or two actions"). PatternFly puts a single row's actions in its kebab menu; Atlassian uses a "more actions" menu when a row has several ([Atlassian](https://atlassian.design/components/dynamic-table/usage), [PatternFly](https://www.patternfly.org/components/table/design-guidelines)).
- [strong] **Last column.** Row actions sit in the table's last column: PatternFly ("always… final column"), Primer, Cloudscape (sticky, "to maintain visibility"), GOV.UK, Ant.
- [contested] **Icons or words.** Icon buttons: Carbon, Primer, Cloudscape (icon or link), Fluent. Text links: GOV.UK ("Change"), Ant, Polaris's shortcut actions.
- [strong] **In Figma, row actions are a cell of their own.** Primer's `RowActionsCell` takes an `action count` of 1, 2 or 3+, where 3+ is one action and an overflow button. Codex's cell `Type` actions is right-aligned, with an `Action 1` and a `More actions` boolean. Cloudscape's basic cell `Type` action (a link) or multiple actions (an icon button). PatternFly's right action cell; Fluent's cell `Layout` cell actions; Elastic's row cell `Content` actions. The Atlassian kit has no action cell. (The Primer, Codex, Cloudscape, PatternFly, Fluent 2, Elastic and Atlassian kits, read 2026-12-22.)
- [strong] **Each action names its row.** "Edit component 3", not "Edit": GOV.UK (visually hidden text, "Change name"), Atlassian ("unique" labels per row), Primer ("accessible name is specific to each row", `aria-label={`Download: ${row.name}`}`, [Primer DataTable accessibility](https://primer.style/product/components/data-table/accessibility/)).

**How**
- [strong] A hover-revealed action still shows when its row has focus: Carbon ("on hover and focus"), Fluent (`:focus-within`), Polaris (a `focused` state; the actions are clipped, never `display: none`, [Polaris CSS](https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/ResourceItem/ResourceItem.module.css)).
- [moderate] On touch, hover-revealed actions show at rest or move elsewhere: Carbon ("persist the overflow menus even if the overflowMenuOnHover prop is enabled"), Polaris ("not shown on small screen devices, so the action must also be accessible in another way"; persistent actions "roll up into an overflow menu on small screens").
- [moderate] **Where a hover reveal sits.** The shipped hover reveals lie over the row's content, absolutely positioned at its right: Polaris ResourceItem, Fluent `TableCellActions`. While shown they cover what is under them, so the cell beneath keeps its key value clear of that edge.
- [weak] A right-click (context) menu duplicates actions that are also in the visible interface, since it is "hidden by default, so people might not know it's there" ([Apple HIG: context menus](https://developer.apple.com/design/human-interface-guidelines/context-menus)). No web system read documents a context menu on table rows; React Aria exposes `onContextMenu` on rows without guidance ([React Aria Table](https://react-aria.adobe.com/Table)).
- [moderate] **A clickable row beside its actions.** The row opens its record and the actions do not: Polaris's whole-row stretched link, with the actions stopping the click from reaching it ([ResourceItem](https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/ResourceItem/ResourceItem.tsx)); React Spectrum runs a row's action on click while nothing is selected and toggles selection once something is ([ListView](https://react-spectrum.adobe.com/react-spectrum/ListView.html)). Polaris's IndexTable row does the same from its own click: the row's `onClick` if set, else a click on its `[data-primary-link]`, else it selects the row ([Polaris IndexTable `Row`](https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/IndexTable/components/Row/Row.tsx)). React Aria's row takes an `href` ("Use the `href` prop on a `<Row>` to create a link") or an `onAction`, and rows "cannot be rendered as `<a>`" ([React Aria Table](https://react-aria.adobe.com/Table)). The link itself is on the identifier (*Cell content and empty cells*).

**Cases**
- Edit, duplicate, archive and delete as four icons on every row → keep the one people use most inline, put the rest in a "More" menu in the last column.
- Actions that appear only on hover in a list used on tablets → show them at rest, or keep the "More" menu visible (Carbon, Polaris).
- Hover actions laid over the last cell hide the value people are reading → a kept column, or actions at rest.
- Twenty "Delete" buttons that all read "Delete" to a screen reader → "Delete Invoice 2041".
- Archive offered only through right-click → put it in the row's menu too.

**Accessibility**
- [required] 2.1.1 Keyboard: every row action is reachable without a pointer; a hover reveal also reveals on focus.
- [required] 1.4.13 Content on Hover or Focus applies when the revealed actions are additional content; "should also be able to be triggered by keyboard focus" ([Understanding 1.4.13](https://www.w3.org/WAI/WCAG22/Understanding/content-on-hover-or-focus.html)).
- [required] 4.1.2 and 2.5.3 apply to row actions; that the name also carries the row is *What good looks like*, not a WCAG requirement.
- [required] 2.5.8 Target Size (Minimum): see *Density and row height*.

**Build**
- [weak] The last cell holds the inline `button`s and one menu button ([HTML semantics: *Links and buttons*](../../code/html-semantics.md#links-and-buttons)).
- [required] A hover reveal also reveals on focus and hides with `opacity`, never `display: none` or `visibility: hidden`: [interaction: *Hover-only affordances*](../design/interaction.md#hover-only-affordances) (Fluent and Polaris ship it so).
- [weak] Fluent's `TableCellActions` takes `visible`, "always visible regardless of row hover", the switch for touch ([Fluent `TableCellActions` types](https://github.com/microsoft/fluentui/tree/master/packages/react-components/react-table/library/src/components/TableCellActions)).
- [moderate] In a static table the row's controls are in the tab order (Carbon, [data table accessibility](https://carbondesignsystem.com/components/data-table/accessibility/)); in a `grid` the table is one tab stop, and Enter or F2 moves into a cell's controls, Escape out ([APG grid](https://www.w3.org/WAI/ARIA/apg/patterns/grid/): a table puts "All focusable elements" in the tab order, a grid "Only one"; [Paste's data grid](https://github.com/twilio-labs/paste/blob/main/packages/paste-website/src/pages/components/data-grid/index.mdx) ships the same).
- [weak] An icon button's name is `aria-label` carrying the row ("Download: Report Q3"); Primer also sets `title`.

**Check**
- *Script* could: flag row actions hidden with `display: none` or `visibility: hidden` until hover; flag icon buttons whose names repeat across rows; flag more than two inline actions beside no menu.
- *Judgement*: which action do people use most on a row, and is it the inline one?

**Sources.** Carbon, Cloudscape, Primer, PatternFly, Atlassian, GOV.UK and Ant docs; Polaris and Fluent source; React Spectrum and React Aria docs; Apple HIG; W3C APG and Understanding WCAG 2.2. Read 2026-12-22: React Aria Table, Fluent `TableCellActions` source, Atlassian, Primer accessibility and NN/g pages, Polaris IndexTable source, seven Figma kits. Material 3 has no data table (its site's page is a 404 and its kit has no table). Not read: Spectrum's table guidelines and Fluent 2's usage page (404), SLDS's `lightning-datatable` (403; the SLDS site is a script shell), Cloudscape's table usage beyond sticky columns. No study of hover-revealed row actions was found; NN/g's is an article, not a study.

## Selection and bulk actions

**Use when / don't use**
- [weak] Add selection only when there are actions that apply to several rows at once.
- [weak] Don't add checkboxes to a table with no bulk actions; a row link opens one record.

**How**
- [strong] A checkbox column first. Row checkboxes have two states; the header has three (none, some, all): Carbon ("three states, check, unchecked, and indeterminate", [Carbon data table](https://carbondesignsystem.com/components/data-table/usage/)), PatternFly, Cloudscape, MUI X; the parent checkbox's states are [selection: select all and clear all](selection.md#select-all-and-clear-all).
- [strong] **Single selection is a radio column.** Carbon ("single-select radio button control"), Cloudscape (`selectionType` single or multi, [Cloudscape table interfaces](https://github.com/cloudscape-design/components/blob/main/src/table/interfaces.tsx)), Fluent (`selectionMode` single or multiselect).
- [contested] **What the header checkbox selects.** The page: Cloudscape ("only selects rows visible on the page", [Cloudscape table view](https://cloudscape.design/patterns/resource-management/view/table-view/)), PatternFly's "Select page" ([PatternFly bulk selection](https://www.patternfly.org/patterns/bulk-selection)). Every row: MUI X, unless `checkboxSelectionVisibleOnly` ([MUI X row selection](https://mui.com/x/react-data-grid/row-selection/)), and React Aria, whose select-all is "all" ([React Aria selection](https://react-aria.adobe.com/selection)).
- [contested] **A click on the indeterminate header.** Clears: PatternFly (a partial click "deselects all selected items", [PatternFly bulk selection](https://www.patternfly.org/patterns/bulk-selection)). Selects all: Cloudscape's source.
- [moderate] Selecting shows a bulk action bar in place of the toolbar, with the count ("3 selected") and Cancel; while it is active, per-row actions are disabled ([Carbon](https://carbondesignsystem.com/components/data-table/usage/): the bar "appears at the top of the table", row actions "should be disabled", cancel at the "far right of the bar"). Polaris puts its promoted bulk actions in the sticky header. The bar's basics are [actions: toolbars and bulk actions](actions.md#toolbars-and-bulk-actions).
- [strong] Across pages: after "select all on this page", offer "Select all 1,204 results"; say which is in force. Polaris shows "Select all {itemsLength}+ {resourceNamePlural}" only when there are more items, and "… in this filter" under a filter ([Polaris strings](https://github.com/Shopify/polaris/blob/main/polaris-react/locales/en.json)); PatternFly separates "Select page" from "Select all"; the Elastic kit's utility bar shows "Select all {#}" only when the whole page is selected and there are more pages.
- [moderate] **Selection across pages and filters is lost.** Lost: Cloudscape ("Navigating via the pagination functionality overwrites any selection"), MUI X on filter unless `keepNonExistentRowsSelected`. No source read keeps it. PatternFly keeps the selection after a bulk action: "the selection state persists — even after the action has completed — until the user purposefully changes the selection". Carbon and Polaris say nothing. Whichever, the count says what is in force (*Cases*; [selection: select all and clear all](selection.md#select-all-and-clear-all) for select all under a filter).
- [moderate] **Shift-click selects a range.** Polaris: "All selectable rows between the selected checkboxes will also be selected" ([Polaris IndexTable](https://github.com/Shopify/polaris/blob/main/polaris.shopify.com/content/components/tables/index-table.mdx)); MUI X: "hold the Shift key while selecting rows". React Aria, Fluent, Carbon and PatternFly document none. Keyboard selection keys in a grid are [data-grid](data-grid.md).
- [required] The bar replaces the toolbar at the same height so the table does not move (design-standard rule 2).
- [weak] Destructive bulk actions name the count: "Delete 3 components". Confirm or offer undo by consequence ([interaction: undo or confirmation](../design/interaction.md#undo-or-confirmation)). This section owns bulk selection; other pages link here.
- [weak] Clicking a row's checkbox selects; clicking the row's name opens it. One target, one job.
- [contested] **A click elsewhere on the row.** Selects: Fluent and MUI X, and React Aria's default toggle ([React Aria selection](https://react-aria.adobe.com/selection)). Opens: Polaris's link row navigates "instead of selecting" ([Polaris IndexTable](https://github.com/Shopify/polaris/blob/main/polaris.shopify.com/content/components/tables/index-table.mdx)); React Aria's replace mode, where "double clicking performs the action". Spectrum's `onAction` serves navigation. See [*Row actions*](#row-actions) for the clickable row.
- [strong] **In Figma, selection is a cell, a row state and a bar.** The cell: Carbon's select cell (with a `Header` axis), Cloudscape's select cell and header (`Type` multi or single), Fluent's cell `Layout` single select and multi-select, Primer's `CheckboxCell` and checkbox header, PatternFly's left controls (`Row select`, `Select all`), Codex's row selection and heading selection cells. The row: Carbon's body row `Selection` axis, PatternFly's `Selected`, Codex's and Elastic's `State` selected. The bar: Carbon's batch actions bar ("1 item selected", buttons, Cancel), Elastic's utility bar (`Selection` none, few or whole page: "{#} Selected", "Clear selection"). (The Carbon, Cloudscape, Fluent 2, Primer, PatternFly, Codex and Elastic kits, read 2026-12-22.)

**Cases**
- Selection that survives a filter change silently → clear it on filter change, or keep it and show "3 selected, 1 hidden by filters".
- A bulk bar that pushes the table down by 48px → overlay the toolbar's slot.
- Row actions still active during selection → disable them (Carbon), so it is clear which set an action applies to.

**Accessibility**
- [required] 1.3.1 and 4.1.2: each checkbox is labelled by its row's identifier ("Select Button"), and the header checkbox "Select all rows"; `aria-checked="mixed"` or the native indeterminate state for some.
- [required] 4.1.3: the selected count is announced as it changes.

**Build**
- [weak] Native checkboxes in the first column, each labelled by its row header; the header checkbox's mixed state set with the `indeterminate` property ([HTML semantics: *Table behaviour*](../../code/html-semantics.md#table-behaviour)).
- [weak] Selected rows are styled from `tr:has(:checked)`; the count ("3 selected") is computed from the checked boxes and written to a status region ([code accessibility: *Live regions and status messages*](../../code/accessibility.md#live-regions-and-status-messages)).
- [required] The bulk bar replaces the toolbar in the same slot: both exist, one `hidden` at a time, so the table does not move (code-standard rule 17; [performance: *Layout stability in code*](../../code/performance.md#layout-stability-in-code)).
- [required] The checkboxes sit in a `form` whose bulk action buttons submit their values, so it works without script (code-standard rule 20).
- [required] Per-row actions during selection take `disabled` or `aria-disabled` on the control itself (code-standard rule 62).

**Check**
- *Script* could: assert each row checkbox has a name containing the row identifier; select a row and assert the table's top does not move.
- *Judgement*: are the bulk actions ones people do?

**Sources.** Carbon's batch-action model. Read 2026-12-22: Carbon, PatternFly, Cloudscape, Polaris, MUI X and React Aria docs or source; seven Figma kits. Material 3 has no data table; GOV.UK, Primer and Atlassian document no row selection. Not read: Cloudscape's table-select pattern and Fluent 2's usage page (404), SLDS and `lightning-datatable` (403).

## Pagination or load more

**Use when / don't use**
- [moderate] Pagination for tables where people find a specific record, compare, return to a position, or share a link to a page.
- [moderate] Load more for browsing a homogeneous list without a target; never infinite scroll in a data table.
- [weak] Neither for a table that fits: a few hundred rows render fine with a sticky header and a filter.

**How**
- [moderate] Pagination sits at the bottom of the table ([Carbon](https://carbondesignsystem.com/components/data-table/usage/)), with the range and total ("101 to 150 of 1,204") and the page size.
- [weak] Which of pagination, load more and infinite scroll, in general, is [pagination: choosing pagination, load more or infinite scroll](pagination.md#choosing-pagination-load-more-or-infinite-scroll).
- [weak] The page and page size live in the address with filters and sort ([ux: state persistence and restore](../design/ux.md#state-persistence-and-restore)).
- [required] Paging does not move the controls; the table keeps its height or grows below (design-standard rule 2).
- [weak] Sort and filter apply to the whole data set, never only to the visible page.

**Cases**
- A findings table with infinite scroll → pagination: people return to a position and compare.
- Sorting that sorts only the current 50 rows → sort server-side across all rows.
- A "Load more" in a table people act on in bulk → pagination with cross-page select.

**Accessibility**
- [required] 2.4.3 Focus Order: after "Load more", focus moves to the first new row; after a page change, to the table's caption or first row (code-standard rule 14 for keeping the place).
- [required] 4.1.3: announce "Showing 101 to 150 of 1,204".
- [required] Pagination is a `nav` with a label and `aria-current="page"` on the current page (code-standard rule 64).

**Build**
- [required] Pagination is a `nav` with `aria-label`, a list of links, `aria-current="page"` on the current one (code-standard rule 64); page and page size in the address ([javascript: *State in the address and history*](../../code/javascript.md#state-in-the-address-and-history)).
- [required] "Load more" is a `button` that appends rows and moves focus to the first new row; without script it is a link to the next page (code-standard rule 20; [code accessibility: *Focus management*](../../code/accessibility.md#focus-management)).
- [required] "Showing 101 to 150 of 1,204" lives in a persistent status region (code-standard rule 14).
- [weak] The table region keeps a minimum block size while the next page loads ([performance: *Layout stability in code*](../../code/performance.md#layout-stability-in-code)).

**Check**
- *Script* could: change page and assert the address changed and the controls did not move; assert pagination is a labelled `nav` with `aria-current`.
- *Judgement*: does the person look for something specific in this table?

**Sources.** NN/g and Carbon agree.

## Empty and loading tables

**Use when / don't use**
- [weak] Every table has a loading state, an empty state of each kind it can meet, and an error state; the kinds and their copy are [feedback: empty states](feedback.md#empty-states), the indicators [feedback: loading](feedback.md#loading). This section adds what is particular to a table.

**How**
- [weak] Loading: a skeleton of rows at the table's row height, with the real header, for waits over about a second (Carbon data table: "use skeleton states instead of spinners"). The skeleton's row count fills the space the data will take.
- [weak] Empty: replace the table, headers and all; keep the toolbar and filter bar so the person can clear the filter that caused it ([filtering: empty result](filtering.md#empty-result)).
- [required] Hold the table region's height through loading and empty so the page below does not jump (design-standard rule 2).

**Cases**
- An empty grid of headers with no rows → replace it with the empty state.
- "0 results" while the request is pending → the skeleton until the response arrives.
- A filtered-to-nothing table that hides the filter bar → the bar stays; the person needs it to undo.

**Accessibility**
- [required] 4.1.3: "No components match" after filtering is a status message.
- [weak] The skeleton is `aria-hidden` and the region carries one loading announcement (Primer [loading](https://primer.style/ui-patterns/loading)).

**Build**
- [weak] The skeleton is rows inside the real `table` (or a stand-in block) with `aria-hidden="true"`; the region announces loading once through a status message ([code accessibility: *Live regions and status messages*](../../code/accessibility.md#live-regions-and-status-messages)).
- [weak] `aria-busy="true"` on the table region while it loads, removed when rows arrive.
- [required] Empty replaces the `table` with the empty-state component in the same container; the toolbar and filter bar stay outside that container (code-standard rule 12).
- [weak] The container's minimum block size holds through loading and empty ([performance: *Layout stability in code*](../../code/performance.md#layout-stability-in-code)).

**Check**
- *Script* could: render the table with zero rows and assert no `thead` without `tbody` rows remains and an action exists; render with a failed fetch and assert no "no results" text.
- *Judgement*: does each empty kind offer the action that fills it?

**Sources.** Carbon.

## Responsive tables

**What good looks like**
- [weak] On a narrow screen the table scrolls sideways inside its own container; the page does not.
- [weak] The columns that matter most stay visible without scrolling, either by order or by hiding low-priority columns behind a setting.
- [weak] A table whose rows are records with few attributes may become stacked rows on a phone.

**How**
- [weak] Default: wrap the table in a container with `overflow: auto`, made keyboard-scrollable and named by the caption ([Roselli, under-engineered responsive tables](https://adrianroselli.com/2020/11/under-engineered-responsive-tables.html): `tabindex="0"`, a role and `aria-labelledby`, for 2.1.1, 4.1.2 and 1.4.10). Show that more columns exist: a fade or shadow at the cut edge.
- [weak] Priority columns: order columns so the identifier and the decision columns come first; freeze the identifier when scrolling (see *Sticky header*).
- [weak] Hiding columns at a breakpoint loses information; do it only where the record's page shows the rest, and say how many columns are hidden.
- [weak] Stacked rows (each row becomes a card of label and value) suit tables with few columns read one record at a time. Changing `display` on table elements once stripped table semantics; [Roselli](https://adrianroselli.com/2018/02/tables-css-display-properties-and-aria.html) records that Chrome 80 and Safari 17 fixed most of it, and still advises screen-reader testing. Prefer rendering a list for the stacked form over restyling the table.
- [required] A breakpoint only where the layout changes (code-standard rule 54; the responsive reference).

**Cases**
- A ten-column findings table on a phone → scroll container with the component name frozen; no stacking, because people compare down columns.
- A three-column contact table → stacked rows on a phone.
- A table that widens the page and scrolls the body sideways at 320px → put it in the scroll container: 1.4.10.

**Accessibility**
- [required] 1.4.10 Reflow: a data table is an exception for two-dimensional scrolling, but the scroll belongs to the table's container, not the page.
- [required] 2.1.1: the scroll container is reachable by keyboard.

**Build**
- [weak] The scroll container: `<div role="region" aria-labelledby="caption-id" tabindex="0">` around the table, with the overflow rule keyed on those attributes ([responsive: *Tables on small screens*](../../code/responsive.md#tables-on-small-screens)).
- [weak] Never change `display` on table elements to stack them; render a list for the narrow form ([HTML semantics: *Tables for data*](../../code/html-semantics.md#tables-for-data)).
- [required] The narrow form switches with a container query on the table's container, not a viewport query, where the table sits in a column ([responsive: *Container queries*](../../code/responsive.md#container-queries)); a breakpoint follows code-standard rule 54.
- [weak] The overflow cue is a shadow drawn in CSS on the scroll container (gradients with `background-attachment: local`), never a script measuring widths.

**Check**
- *Script* could: at 320px width, assert the document does not scroll horizontally and each overflowing table's container is focusable and named. tools/ui-check/check.mjs does not measure this yet; code-standard lists reflow as a candidate.
- *Judgement*: will people compare down columns on a phone, or read one record?

**Sources.** Roselli's technique is the default; stacking is commentary where it fits.

## Wide tables and column priority

**What good looks like**
- [weak] The columns ranked: identifier first, the columns the task decides on next, detail last; the ranking is in the design's notes.
- [weak] A table wider than its container shows the top-ranked columns without scrolling and says that more exist.
- [weak] Hidden columns are visible as hidden ([NN/g, data tables](https://www.nngroup.com/articles/data-tables/): "clear visual state indicators should signal to users that some columns are hidden").

**How**
- [moderate] The moves: cut columns (*What earns a column*); shorten them (repeated words to the header, shorter numbers, abbreviations with the full form in the header's accessible name, per [Datawrapper](https://www.datawrapper.de/blog/guide-what-to-consider-when-creating-tables)); transpose when rows are few (Primer); split into several tables (GOV.UK: "organise it into multiple tables or multiple pages"); and, last, scroll horizontally with the identifier frozen (*Sticky header and first column*): Atlassian recommends "finding ways to simplify the table before opting for a horizontal scroll solution" ([Atlassian dynamic table](https://atlassian.design/components/dynamic-table/examples)). Primer lists the same moves for narrow viewports: width options, "Remove less important columns", "Scroll horizontally".
- [weak] Freeze the identifier, not a block of columns: Polaris fixes the first column "because the product names are important to reference", and warns that fixing several must leave the rest visible on small screens ([Polaris DataTable source](https://github.com/Shopify/polaris/blob/main/polaris.shopify.com/content/components/tables/data-table.mdx)).
- [weak] Column settings (show, hide, reorder) when people's tasks differ and the default cannot serve all of them; NN/g: "Hiding and reordering columns must be easy to accomplish". The setting belongs to the toolbar and persists per person; past that, it is a data grid's column management ([data-grid: column management](data-grid.md#column-management)).
- [weak] Column widths from the content's role: Primer's "Grow" columns take spare room with the widest cell as the minimum; a fixed width only where content is predictable. Widths never come from today's longest value (code-standard rule 57).
- [weak] The narrow-screen form is *Responsive tables*.

**Cases**
- An eleven-column audit table scrolled sideways on a laptop, the component name scrolled away → cut the uniform columns, then freeze the name if it still overflows.
- Two columns headed "Accessibility: contrast" and "Accessibility: focus" → a group header "Accessibility" over "Contrast" and "Focus" (*Grouping and header hierarchy*).
- A column setting with eight columns hidden and no trace in the table → "8 columns hidden" beside the settings button.

**Accessibility**
- [required] 1.4.10: horizontal scrolling stays inside the table's container, which is focusable and named (*Responsive tables*).
- [required] 2.4.11: a frozen column must not cover the focused cell when scrolling sideways by keyboard; `scroll-padding-left` equal to its width.

**Build**
- [required] Column widths are content-based (`table-layout: auto`, `min-inline-size` in `ch` for the identifier), never today's longest value in `px` (code-standard rule 57).
- [weak] The frozen identifier is the sticky row header ([HTML semantics: *Table behaviour*](../../code/html-semantics.md#table-behaviour)); `scroll-padding-inline-start` keeps focused cells clear of it.
- [weak] A column setting and its "8 columns hidden" indicator are [data-grid: column management](data-grid.md#column-management)'s build.
- [weak] Abbreviated headers keep the full form as their accessible name (*Column choice and order*).
- [weak] Beyond these, the scroll container is [responsive: *Tables on small screens*](../../code/responsive.md#tables-on-small-screens).

**Check**
- *Script* could: at the design's main width, assert the table does not overflow its container, or that it has a frozen identifier and a visible overflow cue; assert a hidden-columns indicator exists when a column setting hides any.
- *Judgement*: is the scroll the last resort, after cutting, shortening, transposing and splitting?

**Sources.** Primer, Polaris, Datawrapper, GOV.UK, NN/g and Atlassian as linked.

## A variant matrix in a tool layout

**Use when / don't use**
- [weak] Use when a tool shows every combination of two or more properties at once: a component's variants (one property down, one or more across), states by sizes, themes by modes. Figma suggests organising variants "in rows, columns, or grids" to "communicate their multi-dimensional nature" ([Figma, create and use variants](https://help.figma.com/hc/en-us/articles/360056440594-Create-and-use-variants)); Storybook addons do the same in code ("Show all variants of a component in a grid", [storybook-addon-variants](https://github.com/itaditya/storybook-addon-variants)).
- [weak] Don't draw combinations the system cannot produce; an empty cell for an impossible combination says so in text ("Not available"), and an axis with one value is not an axis.
- [weak] Past two axes, nest: one axis per header row, or split the matrix into one per value of the outer axis, rather than a single flat header of every combination.

**How**
- [weak] **The matrix gets the width; the layout gives way first.** In a tool with panels, the tab that shows the matrix is a full-width tab ([sidebars: object header over a tool layout](sidebars.md#object-header-over-a-tool-layout)); then cut, shorten and split as [wide tables](#wide-tables-and-column-priority) says; scrolling comes last. Atlassian: "we recommend finding ways to simplify the table before opting for a horizontal scroll solution" ([Atlassian dynamic table](https://atlassian.design/components/dynamic-table/examples)).
- [required] **Scroll inside the matrix, never the page.** The matrix scrolls in its own container under a fixed header bar; WCAG's reflow exception covers only "parts of the content which require two-dimensional layout", and "applies to that section" alone ([Understanding 1.4.10](https://www.w3.org/WAI/WCAG21/Understanding/reflow.html)). Atlassian warns horizontal scroll fails "if there isn't enough visual affordance", so show a shadow at the scrolled edge.
- [moderate] **Both headers sticky.** NN/g: "Freeze header rows and header columns (if the table is larger than the screen)" ([NN/g data tables](https://www.nngroup.com/articles/data-tables/)), since readers "easily forget which column is for which product" ([NN/g comparison tables](https://www.nngroup.com/articles/comparison-tables/)). The pinned column carries a border and a shadow "that appears when there is scroll" ([MUI X column pinning](https://mui.com/x/react-data-grid/column-pinning/)); when it would leave no room, unpin it, as AG Grid does automatically "to make the centre viewport visible again" ([AG Grid column pinning](https://www.ag-grid.com/javascript-data-grid/column-pinning/)).
- [required] **Cells one size, from the tool's scale** (design-standard rule 16). Unlike a data table, where Carbon lets "Column widths… vary by content" ([Carbon data table style](https://carbondesignsystem.com/components/data-table/style/)), a matrix compares like with like: every cell in a column takes one width, every row one height, sized to the largest specimen at its true size, padded by one spacing step, and labelled in the tool's text styles ([visual: one size scale per screen](../design/visual.md#one-size-scale-per-screen)). Never scale specimens down to fit; scroll instead, since the specimen's size is the information.
- [weak] **Header labels are the property values,** the property name once in the corner cell or a group header ([grouping and header hierarchy](#grouping-and-header-hierarchy)).

**Cases**
- A variants tab shows 4 sizes by 6 states inside a column squeezed by the inspector → full-width tab; the size names frozen at the start, the state names sticky at the top.
- Cells grow to each specimen, so a column of small buttons sits in a 40px column beside a 120px one → one cell size per column, or for the whole matrix when the specimens are comparable (design-standard rule 16).
- A 3-axis matrix flattens to 24 column headers "Primary / Hover / Small…" → group headers per axis, or one matrix per value of the outer axis.
- Specimens shrunk to 60% so the matrix fits → true size, scroll inside the container.

**Accessibility**
- [required] 1.4.10 Reflow (the scroll stays inside the matrix's region), 2.4.11 Focus Not Obscured (sticky headers never cover the focused cell), 2.1.1 Keyboard (the scroll container is focusable when it holds nothing focusable), 1.3.1 (row and column headers in markup, so each specimen is announced with its two values).

**Build**
- [moderate] A `table` with `th scope="col"` and `th scope="row"` (axis group headers with `colspan` and `scope="colgroup"`), inside a `div` with `role="region"`, an `aria-label` naming the matrix, `tabindex="0"` and `overflow: auto` ([HTML semantics: *Table behaviour*](../../code/html-semantics.md#table-behaviour); [responsive: *Tables on small screens*](../../code/responsive.md#tables-on-small-screens)).
- [weak] Sticky headers as [sticky header and first column](#sticky-header-and-first-column) builds them, with `scroll-padding` on the container equal to both sticky sizes.
- [required] Cell size from tokens (`--matrix-cell-inline`, `--matrix-cell-block`, set per matrix from its largest specimen) with `table-layout: fixed`; specimens at their real size, never `transform: scale` (code-standard rule 22, code-standard rule 38).

**Check**
- *Script* could: assert the page has no horizontal scroll while the matrix container does, the header row and first column stay in view when the container is scrolled to its far corner, every cell in a column has one width, and no specimen carries a scale transform.
- *Judgement*: does the matrix need every axis at once, or would one matrix per value read better?

**Sources.** Figma and storybook-addon-variants for the matrix itself; NN/g, MUI X, AG Grid, Atlassian, Carbon and WCAG for scroll, pinning and cell size. No variant-matrix source speaks to sticky headers or cell size; those come from data-table sources, and the one-size cell is design-standard rule 16.

## Tables in dialogs and dashboard cards

**Use when / don't use**
- [weak] A table belongs in the page's main content. Carbon: "Data tables should be placed in a page’s main content area and given plenty of space to display data without truncation", and "Avoid placing data tables inside data tables or smaller containers where the information can feel cramped or needs truncation" ([Carbon data table](https://carbondesignsystem.com/components/data-table/usage/)).
- [weak] In a dialog, a short table that supports one decision (the five items a bulk action will change); a table people sort, page or act on is a page ([size and scrolling](../components/modal-dialog.md#size-and-scrolling)).
- [weak] In a dashboard card, a preview of a few rows that answers "what needs attention?", with the full table one link away ([dashboards: summary before detail](../profiles/dashboards.md#summary-before-detail-layout-and-hierarchy)).

**How**
- [weak] Dialog: the default or large size; Carbon's modal guidance says "for complex components, like a data table, the default or large modal is more suitable", and lets the table run to the dialog's full width ([Carbon modal](https://carbondesignsystem.com/components/modal/usage/)). The dialog body scrolls with the table's header sticky inside it; never two scrolling regions nested, and never sideways (cut columns instead, *What earns a column*).
- [moderate] A "View all" link to the complete list on its own page: Cloudscape's dashboard items offer a "View all link that takes the user to a new page with the complete resource list" ([Cloudscape dashboard items](https://cloudscape.design/patterns/general/service-dashboard/dashboard-items/)); Siemens iX's card list has a header button that shows all items, "Typically, these items are displayed on a new page" ([iX card list](https://ix.siemens.io/docs/components/card-list/guide)).
- [weak] The link names the whole ("View all 42 open findings") and opens the full table already filtered and sorted the way the preview was, so the first rows match ([dashboards: drill-down](../profiles/dashboards.md#drill-down)).
- [weak] Width: the table takes the card's width; columns that do not fit are cut, not scrolled. Truncate only text that does not tell rows apart (*Truncation*), and switch to a list when the card is narrow ([responsive: *Container queries*](../../code/responsive.md#container-queries)).
- [weak] Fewer rows than the count: show what there is; none: the card's empty state ("No open findings"), not an empty grid of headers (*Empty and loading tables*).

No source settles how many rows a preview shows: PatternFly's dashboard example says "Show only top 5" and sizes an events card to about four items ([PatternFly dashboard guidelines](https://www.patternfly.org/patterns/dashboard/design-guidelines)), Cloudscape's details page as a hub shows a related table's "first five items" with a "View all [resource type]" link ([Cloudscape details page as hub](https://cloudscape.design/patterns/resource-management/details/details-page-as-hub/)), Siemens iX shows "a maximum of 12 items" in a card list, and Carbon gives no number. Two sources say five; none says why.

**Cases**
- A dashboard card holding a 40-row, eight-column table with its own scroll → the few rows that need attention, three columns, "View all 40 open findings".
- A dialog with a paginated, sortable table and bulk actions → a page.
- "View all" that opens the unfiltered list → carry the card's filter and sort in the link.
- A card table scrolling sideways at tablet width → drop to the two deciding columns, or a list, by container query.

**Accessibility**
- [required] 1.3.1: a preview is still a `table` with a caption or `aria-labelledby` to the card heading.
- [required] 2.4.4 Link Purpose: "View all 42 open findings", never "View all" alone when several cards repeat it.
- [required] 2.1.1 and 2.4.11 in a dialog: the scrolling body is reachable by keyboard and the sticky header does not cover the focused row.

**Build**
- [required] The card's table is the same table component with a row limit and no controls as attribute variants (`data-preview`), not a second component (code-standard rule 9); the rows and the total come from the model (code-standard rule 29).
- [required] "View all" is an `a href` carrying the card's filter and sort ([javascript: *State in the address and history*](../../code/javascript.md#state-in-the-address-and-history); code-standard rule 20).
- [weak] In a dialog, the body is the scroll container and the header sticks within it ([HTML semantics: *Table behaviour*](../../code/html-semantics.md#table-behaviour)); the narrow form switches on the card's container ([responsive: *Tables on small screens*](../../code/responsive.md#tables-on-small-screens)).

**Check**
- *Script* could: flag a table inside a card or dialog that scrolls horizontally, has pagination, or nests a scroll container inside another; flag a "View all" link without a count or a filter in its address.
- *Judgement*: does the preview answer the card's question in its first rows?

**Sources.** Carbon on placement and modal size; Cloudscape and Siemens iX on "View all" to a full page; PatternFly and iX on preview size, which they do not agree on; the "View all" wording follows 2.4.4 (*Accessibility*, above).

## A fixed set of attributes as columns

**Use when / don't use**

This section applies design-standard rule 8.

- [required] A list in one cell is right only for an open-ended set, such as free tags (design-standard rule 8).

**How**
- [weak] One column per attribute, with a mark in each cell: a check for present, a blank for absent (*Cell content and empty cells*), and a word such as "Missing" in the warning role only where absence needs action. The mark carries text or an accessible name; which state to mark is *Status and boolean cells*.
- [weak] The column order is fixed by the attribute set, never by which values a row happens to have.
- [weak] Each column is sortable and countable; a total in the header or footer when it helps ("Missing in 12").
- [weak] When the set grows past what fits, or most columns read the same in every row, the columns obey this rule and still say little: reduce them as *What earns a column* and *Many boolean columns* describe, and keep the full set as columns on the record page or in a matrix view.

**Cases**
- "Usage, Code notes" in one "Missing" cell, sometimes in the other order → two columns, "Usage" and "Code notes", each marked (the evidence behind design-standard rule 8).
- Platform support written as "Web, iOS" → three columns, Web, iOS, Android, with a check or dash.
- User-defined labels → keep a tag list in one cell: the set is open.

**Accessibility**
- [required] 1.3.1: a check icon in a cell has a text equivalent ("Present", "Missing"); an icon alone is code-standard rule 18.
- [required] 1.4.1: "Missing" in warning colour also says "Missing".

**Build**
- [required] The attribute set is a list in the model; the template renders one `th` and one `td` per entry in that order, whatever a row holds (code-standard rule 29).
- [required] Each mark cell is the status cell of *Status and boolean cells*: an `aria-hidden` icon with visually hidden text (code-standard rule 18).
- [weak] Totals go in a `tfoot` row, computed in the model.
- [weak] An open set, such as tags, is a `ul` inside one cell ([HTML semantics: *Lists, description lists and figures*](../../code/html-semantics.md#lists-description-lists-and-figures)).

**Check**
- *Script* could: flag cells whose text is a comma- or slash-joined list drawn from a small vocabulary that recurs down the column.
- *Judgement*: is the set closed?

**Sources.** design-standard rule 8 rests on the maintainer's ruling; Primer states the same principle: "Don't use a single column to show multiple pieces of data" ([Primer DataTable guidelines](https://primer.style/product/components/data-table/guidelines/)).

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
- A table under an `h2` "Open findings" with no caption → add `<caption>` (it may be visually hidden if it repeats the heading).
- First-column names in `td` → make them `th scope="row"`.
- A table with three levels of merged headers → split into one table per top-level group.

**Accessibility**
- [required] 1.3.1: header association. 2.4.6: the caption and headers describe their content.
- [required] code-standard rule 1 for the markup.

**Build**
- [required] `caption` visually hidden only when a visible heading already says the same ([HTML semantics: *Tables for data*](../../code/html-semantics.md#tables-for-data); [code accessibility: *Hidden content*](../../code/accessibility.md#hidden-content)).
- [weak] Or `aria-labelledby` on the `table` pointing at the visible heading, when the table has no caption.
- [moderate] `th scope="col"` in the header row, `th scope="row"` for the identifier; `scope="colgroup"` and `scope="rowgroup"` for groups (*Grouping and header hierarchy*).
- [required] Provenance under the table is a `p` with a `time` element, rendered from the snapshot's date (code-standard rule 29).

**Check**
- *Script* could: assert every `table` has a non-empty `caption` or an `aria-labelledby`, at least one `th`, and `scope` on header cells in tables with both row and column headers.
- *Judgement*: does the caption say what the table is for?

**Sources.** GOV.UK and the W3C tutorial agree; the Analysis Function on merged cells.

## Truncation

**Use when / don't use**
- [strong] **Wrap before truncating.** Primer: wrapping "is the preferred way to accommodate long content because it doesn't hide the content" ([Primer DataTable guidelines](https://primer.style/product/components/data-table/guidelines/)); Polaris: "Wrap instead of truncate content" ([Polaris data table](https://raw.githubusercontent.com/Shopify/polaris/main/polaris.shopify.com/content/components/tables/data-table.mdx)); Atlassian: "Avoid truncating content wherever possible" ([`@atlaskit/dynamic-table` types](https://unpkg.com/@atlaskit/dynamic-table@19.3.9/dist/types/types.d.ts)). Material 2 truncated by default, "Text that is longer than the column width is truncated with an ellipsis" ([Material 2 data tables](https://m2.material.io/components/data-tables)); Material 3 has no data-table guidance.
- [weak] Truncate long text in a cell when the column's width is fixed by the layout and the full value is rarely needed at a glance.
- [weak] Never truncate numbers, identifiers people must tell apart, or anything the person compares.

**How**
- [weak] Truncate at the end with an ellipsis, one line; or wrap to two lines then truncate (Carbon does this for long column titles).
- [required] The full value is always available, by keyboard as well as pointer ([disclosure: show more and truncation](disclosure.md#show-more-and-truncation)): in the record's page, a tooltip that opens on focus, or a wider column.
- [required] Truncate in CSS (`text-overflow: ellipsis`), so the full text stays in the DOM for search, copy and screen readers. Server-side truncation of the text is logic in the model (code-standard rule 29) and loses the value.
- [weak] Truncate the middle for paths and file names where the end is the distinguishing part.
- [required] The width that triggers truncation comes from the column's role, not from today's longest value (code-standard rule 57).

**Cases**
- Component names cut to "Button / Prim…" so three rows look alike → widen the column or truncate in the middle: the distinguishing part is at the end.
- A description column cut with no way to read it → add the tooltip on focus or link to the record.
- A number column showing "1,20…" → never truncate numbers; widen the column or use compact notation with the exact value available.

**Accessibility**
- [required] 1.4.13 Content on Hover or Focus applies to a tooltip showing the full value.
- [required] 2.1.1: the full value is reachable by keyboard, so a hover-only `title` attribute is not enough.

**Build**
- [required] `overflow: hidden; text-overflow: ellipsis; white-space: nowrap` on the cell content with a width from the column's role, so the full text stays in the DOM ([HTML semantics: *Table behaviour*](../../code/html-semantics.md#table-behaviour); code-standard rule 29, code-standard rule 57).
- [required] The full value is reachable by keyboard: the identifier links to the record, or a focusable tooltip trigger shows it ([disclosure: show more and truncation](disclosure.md#show-more-and-truncation)); a `title` attribute alone is not enough.
- [weak] Middle truncation for paths is two spans, the start truncating and the end kept, with the full text as the accessible name.
- [weak] Never on number cells: their columns take `white-space: nowrap` and the width they need.

**Check**
- *Script* could: find cells where `scrollWidth > clientWidth` with ellipsis and assert the full text is in the DOM and reachable by focus or a link; flag truncated numeric cells.
- *Judgement*: does truncation hide what distinguishes rows?

**Sources.** Carbon gives wrap-then-truncate with a tooltip; the focus requirement is W3C's.

## Collection preferences

The settings a person sets on a table or a card list for themselves: which columns show and in what order, page size, density, wrapped lines, stripes and sticky columns. Cloudscape calls the control *collection preferences*. What each setting does is owned elsewhere and linked here: [density](#density-and-row-height), [stripes](#zebra-stripes-and-hover), [wrap or truncate](#truncation), [sticky columns](#sticky-header-and-first-column), [page size](pagination.md#page-size-and-items-per-page), and [hiding, reordering, pinning and persisting columns in a grid](data-grid.md#column-management); a named set of filters and sort is a [saved view](filtering.md#saved-views). This section owns the control that gathers them.

**Use when / don't use**
- [weak] Only where readers' tasks differ enough that one default cannot serve them; a table everyone reads the same way gets a good default and no settings. This page already treats a density setting as something people must ask for ([density](#density-and-row-height)), and offers column settings only where people's tasks differ ([wide tables](#wide-tables-and-column-priority)).
- [strong] Systems ship one place for a collection's display settings rather than a control per setting in the toolbar. Cloudscape's collection preferences hold page size, wrap lines, striped rows, content density, sticky columns, column order and visibility, and custom preferences ([Cloudscape `interfaces.ts`](https://raw.githubusercontent.com/cloudscape-design/components/main/src/collection-preferences/interfaces.ts)); Elastic's data grid has one "Display options" popover for density, lines per row and a reset ([Elastic `display_selector.tsx`](https://github.com/elastic/eui/blob/main/packages/eui/src/components/datagrid/controls/display_selector.tsx)); PatternFly ships a "Manage columns" modal ([PatternFly `ColumnManagementModal.tsx`](https://github.com/patternfly/react-component-groups/blob/main/packages/module/src/ColumnManagementModal/ColumnManagementModal.tsx)); MUI X a Columns panel ([MUI X locale text](https://github.com/mui/mui-x/blob/master/packages/x-data-grid/src/constants/localeTextConstants.ts)); AG Grid a Columns tool panel ([AG Grid columns tool panel](https://www.ag-grid.com/javascript-data-grid/tool-panel-columns/)). Carbon reserves the table toolbar "for global table actions such as table settings" ([Carbon data table usage](https://github.com/carbon-design-system/carbon-website/blob/main/src/pages/components/data-table/usage.mdx)).
- [weak] On card lists the same control chooses which parts of each card show: Cloudscape's `visibleContentPreference` is "Recommended for cards", and its column-order preference "not applicable for cards" (Cloudscape `interfaces.ts`, above).

**How**
- [strong] **Trigger.** One icon button in the collection's toolbar, named for what it opens: Cloudscape's `settings` icon with the dialog's title as its `aria-label` ([Cloudscape `index.tsx`](https://github.com/cloudscape-design/components/blob/main/src/collection-preferences/index.tsx)); Elastic's `controls` icon named "Display options" (Elastic `display_selector.tsx`); MUI X's "Columns" button with a tooltip ([MUI X `GridToolbar.tsx`](https://github.com/mui/mui-x/blob/master/packages/x-data-grid/src/components/toolbarV8/GridToolbar.tsx)); PatternFly's example opens its modal from a "Manage columns" button ([PatternFly column management modal](https://github.com/patternfly/react-component-groups/blob/main/packages/module/patternfly-docs/content/extensions/component-groups/examples/ColumnManagementModal/ColumnManagementModal.md)).
- [contested] **Apply on Confirm, or at once.** Cloudscape edits a copy of the preferences in a modal and applies it on Confirm; Cancel or dismissing discards it (Cloudscape `index.tsx`), and its density pattern says "Apply the mode selection at submission via the confirm button" and "Upon dismiss no changes are applied" ([Cloudscape density settings](https://cloudscape.design/patterns/general/density-settings/)); PatternFly's modal applies on Save. Elastic and MUI X apply each change at once in a popover or panel; AG Grid does too, unless its Apply button is turned on, which "stages changes until the user applies them" (AG Grid columns tool panel). One fact bears on the choice: Cloudscape's table view lists preferences among what overwrites a selection ([Cloudscape table view](https://cloudscape.design/patterns/resource-management/view/table-view/)), so a change that reloads rows is a different act from one that restyles them.
- [strong] **Columns: visibility and order in one list.** Cloudscape's content display preference is an ordered list whose order "influences the display" (Cloudscape `interfaces.ts`), each column visible or not; PatternFly's modal holds a checkbox per column and, with `enableDragDrop`, reordering; AG Grid's panel lets people "Select a column to show or hide it" (AG Grid columns tool panel) and drag to reorder. Reorder by keyboard and the panel's markup are [data grid: column management](data-grid.md#column-management).
- [strong] **The identifying column cannot be hidden.** Cloudscape's `alwaysVisible`, PatternFly's `isUntoggleable` ("The checkbox will be disabled", PatternFly `ColumnManagementModal.tsx`), MUI X's `hideable: false` ([data grid: column management](data-grid.md#column-management)).
- [strong] **A filter box once the column list is long.** Cloudscape's `enableColumnFiltering`, MUI X's "Search" in the panel (locale text, above), AG Grid's search "by column name" (AG Grid columns tool panel), Elastic's Columns popover search ([data grid: column management](data-grid.md#column-management)).
- [strong] **Show all and hide all.** MUI X's show-or-hide-all checkbox (locale text, above), AG Grid's "Select or unselect all columns" (AG Grid columns tool panel), Elastic's "Show all" and "Hide all" ([Elastic i18n tokens](https://raw.githubusercontent.com/elastic/eui/main/packages/eui/i18ntokens.json), its column selector's defaults) ([data grid: column management](data-grid.md#column-management)).
- [strong] **Reset to default.** PatternFly's "Reset to default" (PatternFly `ColumnManagementModal.tsx`) link under the modal's description, Elastic's "Reset to default" (Elastic `display_selector.tsx`) shown only once something differs from the start, MUI X's "Reset" (locale text, above).
- [strong] **Density** as a choice of named steps: Cloudscape's Comfortable and Compact, Elastic's Compact, Normal and Expanded, MUI X's Compact, Standard and Comfortable (sources above). How many steps and what they set: [density](#density-and-row-height).
- [moderate] **Wrap lines.** Cloudscape's `wrapLinesPreference` is one checkbox; Elastic's "Lines per row" (Elastic `display_selector.tsx`) offers Auto, Static (a line count) and Max. Which to default to: [truncation](#truncation).
- [weak] **Page size** as a short radio group inside the preferences, each option a count with its noun ("10 resources", Cloudscape `interfaces.ts`, in its description of `pageSizePreference`); which sizes to offer: [pagination: page size](pagination.md#page-size-and-items-per-page). Carbon puts the selector in the pager instead.
- [weak] **Striped rows** and **sticky columns** as preferences: Cloudscape only (`stripedRowsPreference`; `stickyColumnsPreference` for the first and last columns). Elsewhere stripes are the product's choice ([zebra stripes](#zebra-stripes-and-hover)).
- [moderate] **Persist them.** Cloudscape: "These users expect their filters or collection preferences to persist upon returning to the page", and "You can persist specific collection preferences in the URL to capture an entire collection view", naming page size and visible columns ([Cloudscape filter persistence](https://cloudscape.design/patterns/general/filter-patterns/filter-persistence-in-collection-views/)); its density setting is stored "across all pages within your service" (Cloudscape density settings). MUI X's state demo saves the grid's state to `localStorage` and restores it on reload ([MUI X state](https://mui.com/x/react-data-grid/state/)). So what changes which rows and columns a link shows (page size, visible columns) goes in the address, as Cloudscape does; how they look (density) is stored per person, as Cloudscape's density setting is.
- [weak] Say that columns are hidden beside the trigger (`8 columns hidden`), as [wide tables](#wide-tables-and-column-priority) does after NN/g.

**Cases**
- A resource table read by operators and by auditors, who need different columns → preferences with column visibility and order; the name column always visible.
- A five-column table everyone reads the same way → no preferences; choose a good default.
- A grid of 60 columns → a filter box and Show all and Hide all at the top of the column list.
- Someone hides every column but the name and cannot find their way back → Reset to default, always in the panel.
- Three rows selected, then page size changed from 10 to 50 → Cloudscape clears the selection; say so before Confirm, or keep the selection by row id across the reload.
- A shared link to a table at 50 rows with four columns hidden → the recipient sees the same rows and columns (address) in their own density (stored per person).

**Accessibility**
- [required] 4.1.2 Name, Role, Value: the icon-only trigger has a name (`Preferences`, `Display options`); Cloudscape reuses the dialog's title as the button's `aria-label` (Cloudscape `index.tsx`).
- [required] 1.3.1 Info and Relationships: each preference is a group with a visible legend (page size, density, columns); the always-visible column's checkbox is disabled and says why in text beside it, not only by its dimmed look.
- [required] 2.5.7 Dragging Movements: reordering by drag also has Move up and Move down buttons or a keyboard move ([data grid: column management](data-grid.md#column-management)).
- [moderate] 4.1.3 Status Messages: a move announces where the column went. Cloudscape's content display takes announcements for a drag started, an item reordered (from its first position, its current one and the total), committed and discarded (Cloudscape `interfaces.ts`); the data grid page puts `Column Owner hidden` in a live region ([data grid: column management](data-grid.md#column-management)).
- [required] 2.4.3 Focus Order: closing the dialog or popover returns focus to the trigger ([modal dialog: focus](../components/modal-dialog.md#focus-in-trapped-returned)).

**Build**
- [required] *Elements:* a `button type="button"` with the icon and its accessible name opens a `dialog` with `showModal()` (apply on Confirm) or a `popover` (apply at once), never a hand-built overlay (code-standard rule 8). Without script, the preferences that live in the address (page size, visible columns) are fields of the list's GET form (code-standard rule 20), as [pagination: page size](pagination.md#page-size-and-items-per-page) builds the page-size `select`.
- [moderate] *Inside:* a `form method="dialog"` with one `fieldset` and `legend` per preference: radios for page size and density (Cloudscape's page size options are radio buttons, `interfaces.ts`, above), checkboxes for wrap and stripes, and for columns a list whose items hold a checkbox labelled with the column's header text (PatternFly, Elastic and MUI X, above) and Move up and Move down buttons, after an `input type="search"` filter when the list is long.
- [weak] *States:* Confirm writes the copy; Cancel, Escape and the close button call `close()` and change nothing (Cloudscape, above). The applied set is attributes on the collection, as [density](#density-and-row-height) sets `data-density="compact"`.
- [required] *Persistence:* stored when the person confirms or changes a setting, never by a render (code-standard rule 20); read before the first paint, as [density](#density-and-row-height) says.
- [required] *Focus after apply:* back on the trigger, and the table swap keeps the reader's place (code-standard rule 14).
The code detail: [HTML semantics: disclosure, dialogs and popovers](../../code/html-semantics.md#disclosure-dialogs-and-popovers), [javascript: state in the address and history](../../code/javascript.md#state-in-the-address-and-history).

**Check**
- *Script:* could assert the trigger has an accessible name, the identifying column's checkbox is `disabled`, every drag handle has Move up and Move down beside it, Cancel leaves the table's attributes as they were, and a reload keeps page size and visible columns from the address and density from storage.
- *Judgement:* Does each preference offered answer a real difference between readers, or is it a default nobody chose?

**Sources.** Cloudscape's collection preferences source and patterns, Elastic's display selector, PatternFly's column management modal, MUI X's toolbar, locale text and state docs, AG Grid's columns tool panel and Carbon's data table usage, all as linked and read 2026-12-22. They differ on applying at once or on Confirm (above); Cloudscape alone puts stripes and sticky columns among a person's preferences. Polaris, Atlassian, Primer, Fluent and Spectrum were not checked for this section.
