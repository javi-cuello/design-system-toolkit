# Data grid

When a table becomes a data grid and how to build one: the threshold between them; a table of inputs edited in place; anatomy; the toolbar and bulk actions; column management (resize, reorder, hide, pin); editing; copy and paste; pagination or virtual scroll; the keyboard model and focus; roles; performance. A data grid is an interactive widget with a tabular structure: people move through it cell by cell, edit cells, select ranges, and manage its columns. Everything a grid shares with a table stays in [tables](tables.md) (what earns a column, alignment, cell content, bulk actions, empty and loading states) and [table](../components/table.md) (captions, sorting, row selection, sticky header, density); filtering its rows is [filtering](filtering.md); rows that nest are [treegrid](../components/treegrid.md). This page adds only what a grid changes. It serves design-standard's principles *efficient for people who know it* and *for everyone, in any context*, and applies design-standard rule 2 (the layout holds still while the grid's rows change).

## Table or data grid

**Use when / don't use**
- [strong] A data grid when the primary purpose is to "edit or otherwise interact with the cells (like a spreadsheet)", or when "rows or columns support some kind of user interaction" ([Primer DataTable guidelines](https://primer.style/product/components/data-table/guidelines/)).
- [strong] A table for everything people read, sort, filter and act on by row: a link in the identifier cell, a checkbox and an overflow menu per row do not make a grid. Roselli: "Don't use ARIA grid roles unless you are making a spreadsheet (or something like it)" ([Roselli, it's still OK to use tables](https://adrianroselli.com/2017/11/hey-its-still-ok-to-use-tables.html)).
- [weak] Not a grid for one column of content ([Fluent DataGrid best practices](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-table/stories/src/DataGrid/DataGridBestPractices.md): "Don't … Use DataGrid to display single-column content").

**How**
- [strong] List the interactions the screen needs. Cell editing, range selection, keyboard movement between cells, column resizing or reordering by the person, or more rows than the browser can render: each pushes towards a grid. Sorting, filtering, pagination, row selection and row actions do not; a table has them all ([tables](tables.md)).
- [strong] Choose once per screen and state it in the design's notes: the choice decides the roles, the keyboard model and the cost of the build (a grid's keyboard is code the team owns, [APG grid](https://www.w3.org/WAI/ARIA/apg/patterns/grid/): it "Requires the author to provide code that manages focus movement inside it").
- [moderate] Prefer a table that opens a record for editing (a page, a side panel, a dialog) when edits are occasional. Atlassian: "Use a modal dialog or dedicated page for entering content instead of input fields" in a table ([Atlassian dynamic table](https://atlassian.design/components/dynamic-table/usage)); NN/g: inline row editing "works only if the table is narrow" ([NN/g, data tables](https://www.nngroup.com/articles/data-tables/)).


A table of inputs is [*A table of inputs, edited in place*](#a-table-of-inputs-edited-in-place).

**Cases**
- A findings table with sorting, a filter bar, checkboxes and a row menu → a table; none of it needs a grid.
- A token value editor where people change dozens of values in a row of a sheet → a grid.
- A table given `role="grid"` because a library defaulted to it, with no arrow-key support → a table: an unfinished grid promises a keyboard it does not have.

**Accessibility**
- [required] 4.1.2: `role="grid"` tells a screen reader the content is "a fully interactive widget" (Roselli); the full keyboard model must follow, or the role must go.
- [strong] APG table pattern: a table "is not an interactive widget"; authors are "strongly encouraged to use a native HTML table element whenever possible" ([APG table](https://www.w3.org/WAI/ARIA/apg/patterns/table/)).

**Build**
- [required] A table is a native `table` with no widget role ([HTML semantics: *Tables for data*](../../code/html-semantics.md#tables-for-data)); its links, checkboxes and row menus are ordinary tab stops.
- [required] A grid is the same `table` with `role="grid"` added and the full APG grid keyboard behind it ([code accessibility: *Data grids*](../../code/accessibility.md#data-grids)); never the role without the keyboard.
- [moderate] Occasional edits open the record in a `dialog` or a page ([HTML semantics: *Disclosure, dialogs and popovers*](../../code/html-semantics.md#disclosure-dialogs-and-popovers)), which keeps the table a table.
- [weak] The choice is one component kind per screen; a grid is a behaviour-heavy component in code-standard rule 8's terms.

**Check**
- *Script* could: flag `role="grid"` on an element where arrow keys do not move focus between cells, and a grid whose cells hold no editable or interactive content.
- *Judgement*: which interaction on this screen needs cell-level focus?

**Sources.** Primer, Roselli, Fluent and APG agree: a table unless cells are interactive. NN/g and Atlassian prefer editing outside the table, which this section follows for occasional edits.

## A table of inputs, edited in place

A native table whose cells hold inputs that are always editable, such as a timesheet's task and hours rows, without the grid role and its keyboard. The choice of table or grid is [*Table or data grid*](#table-or-data-grid); a grid's own editing, its keys and its save model are [*Editing*](#editing).

**Use when / don't use**
- [contested] **Inputs in the table, or editing outside it.** APG: "tables are often used to present a combination of information and interactive widgets. Since a table is not a widget, each widget contained in a table is a separate stop in the page tab sequence" ([APG table](https://www.w3.org/WAI/ARIA/apg/patterns/table/)); Carbon: "Any interactive controls in data cells are in the tab order and maintain normal keyboard operation" ([Carbon data table accessibility](https://www.carbondesignsystem.com/building-blocks/core/components/data-table/accessibility)); Harvest, Toggl and Clockify ship timesheet tables of inputs ([timesheets: *Entry views*](timesheets.md#entry-views-day-list-week-grid-and-calendar)). Atlassian's dynamic table and NN/g edit outside the table instead, as [*Table or data grid*](#table-or-data-grid) quotes them. The project decides.
- [weak] **Move to a grid when the inputs are many.** APG: "If the number of widgets is large, replacing the table with a grid can dramatically reduce the length of the page tab sequence" ([APG table](https://www.w3.org/WAI/ARIA/apg/patterns/table/)).

**How**
- [strong] **Tab moves between the inputs.** Harvest: "To move between different days of the week: Use your tab key" ([Harvest week view](https://support.getharvest.com/hc/en-us/articles/360048687531)); Toggl: "press Tab to advance to the next cell" ([Toggl timesheet view](https://support.toggl.com/en-us/article/adding-time-entries-in-timesheet-view-5qe6a6/)); Carbon: inputs inside tables "operate by keyboard as normal" ([Carbon data table accessibility](https://www.carbondesignsystem.com/building-blocks/core/components/data-table/accessibility)). Arrow keys between cells are the grid's ([APG grid](https://www.w3.org/WAI/ARIA/apg/patterns/grid/)).
- [contested] **Saving as a field is left.** Products save then: Atlassian: "The contents in the field are saved when the user navigates away from the element, but this isn't immediately obvious on its' own" ([Atlassian inline edit](https://atlassian.design/components/inline-edit/usage)); Toggl: "press enter OR click outside the cell and the information will be automatically saved" ([Toggl timesheet view](https://support.toggl.com/en-us/article/adding-time-entries-in-timesheet-view-5qe6a6/)); Harvest: "wait and let Harvest automatically save it within a few seconds" ([Harvest week view](https://support.getharvest.com/hc/en-us/articles/360048687531)). Primer's side waits for an explicit save: "you should use explicit saving (and not automatic saving) in declarative controls" ([Primer saving](https://primer.style/product/ui-patterns/saving/)), as [interaction: *Saving: explicit or automatic*](../design/interaction.md#saving-explicit-or-automatic) also holds. The project decides.
- [moderate] **The editing field stays inside its cell.** Atlassian's edit view "snaps to the width of the column", with "read view and edit view components" styled the same ([Atlassian inline edit](https://atlassian.design/components/inline-edit/usage)); MUI X's editing cell keeps its input at `height: '100%'` ([MUI X GridRootStyles](https://raw.githubusercontent.com/mui/mui-x/master/packages/x-data-grid/src/components/containers/GridRootStyles.ts)); IBM Products' inline-edit input takes the row's height, `block-size: $size-value` ([IBM Products inline edit styles](https://raw.githubusercontent.com/carbon-design-system/ibm-products/main/packages/ibm-products-styles/src/components/Datagrid/styles/_useInlineEdit.scss)).
- [weak] **At rest the field's border is transparent or absent.** Atlassian's read view: `border-color:transparent` at `border-width:var(--ds-border-width-selected,2px)` ([Atlassian inline edit read view](https://unpkg.com/@atlaskit/inline-edit@16.6.0/dist/esm/internal/read-view.compiled.css)); Material's 2016 tables: "No divider line on text field" ([Material data tables, 2016](https://web.archive.org/web/20161205064209id_/https://material.google.com/components/data-tables.html)). A transparent border reserves its width, so the field does not shift when the border shows.
- [moderate] **Focus is drawn inside the cell.** MUI X: `outlineOffset: focusOutlineWidth * -1` ([MUI X GridRootStyles](https://raw.githubusercontent.com/mui/mui-x/master/packages/x-data-grid/src/components/containers/GridRootStyles.ts)); IBM Products: `outline-offset: calc(-1 * #{$spacing-01})` ([IBM Products inline edit styles](https://raw.githubusercontent.com/carbon-design-system/ibm-products/main/packages/ibm-products-styles/src/components/Datagrid/styles/_useInlineEdit.scss)); Atlassian colours its reserved 2px border, `border-color:var(--ds-border-focused,#4688ec)` (Atlassian inline edit read view).
- [weak] **Hover is a faint fill, not a border.** Atlassian: `:hover{background-color:var(--ds-background-neutral-subtle-hovered,#0515240f)}` (Atlassian inline edit read view).

- [weak] **Saving shows at the field's end.** MUI X's edit input shows a load icon while `isProcessingProps` is true ([MUI X GridEditInputCell](https://raw.githubusercontent.com/mui/mui-x/master/packages/x-data-grid/src/components/cell/GridEditInputCell.tsx)). No table source opened shows a "saved" mark; Primer warns that one "could be mistaken as a validation status" ([Primer saving](https://primer.style/product/ui-patterns/saving/)).
- [contested] **A cell's error message: beside the cell or below it.** Atlassian's error icon sits inside the field and its message in a popup placed `"right"` ([Atlassian inline-editable-textfield](https://unpkg.com/@atlaskit/inline-edit@16.6.0/dist/esm/inline-editable-textfield.js)); IBM Products draws it below the cell, `position: absolute` ([IBM Products inline edit styles](https://raw.githubusercontent.com/carbon-design-system/ibm-products/main/packages/ibm-products-styles/src/components/Datagrid/styles/_useInlineEdit.scss)). Both overlay the table. Primer asks only for "the error next to whatever caused it" ([Primer edit pattern](https://primer.style/product/scenario-patterns/edit/)). The project decides.
- [strong] **A row is added by an "Add row" button.** Harvest: "Click + Add row" ([Harvest week view](https://support.getharvest.com/hc/en-us/articles/360048687531)); Toggl: "click on + Add row" ([Toggl timesheet view](https://support.toggl.com/en-us/article/adding-time-entries-in-timesheet-view-5qe6a6/)); Clockify: "Click the Add row button to add a new line" ([Clockify timesheet](https://clockify.me/help/track-time-and-expenses/timesheet-view)). No source opened documents an always-empty last row.
- [weak] **The add button sits below the items.** MOJ's add-another puts a secondary button below them ([MOJ add another](https://design-patterns.service.justice.gov.uk/components/add-another/)).
- [moderate] **Focus moves to the new row.** Primer: "When creation happens in place, move focus to the new item" ([Primer create pattern](https://primer.style/product/scenario-patterns/create/)); MOJ's script: "Place focus on the added item" ([MOJ add-another source](https://raw.githubusercontent.com/ministryofjustice/moj-frontend/main/src/moj/components/add-another/add-another.mjs)).
- [moderate] **After a delete, focus goes to the previous row.** Primer: "Prefer the previous equivalent control" ([Primer delete pattern](https://primer.style/product/scenario-patterns/delete/)); MOJ's script moves focus to the previous item, then the next (MOJ add-another source).

How 1.4.11 treats hover is [interaction: *Hover-only affordances*](../design/interaction.md#hover-only-affordances).

Where a row's delete sits, whether it shows at rest or on hover, and its name are [tables: *Row actions*](tables.md#row-actions).

**Cases**
- A timesheet of task and hours rows → a native table of inputs, Tab between them, an "Add row" button; whether many inputs call for a grid is open (APG, weak, above).
- A field whose hover border meets the row's rule → the border is inside the cell and transparent at rest, so hover and focus draw inside the row and nothing shifts (above).
- A hover too faint to see → hover is a supplement; the field's boundary or placeholder shows it is editable (above).

**Accessibility**
- [required] 1.3.1 and 4.1.2: each input is named by its row and column (`Design, hours`); the table keeps its headers ([HTML semantics: *Tables for data*](../../code/html-semantics.md#tables-for-data); [accessibility: *Accessible names and descriptions*](../../code/accessibility.md#accessible-names-and-descriptions)).
- [required] 1.4.11: where a boundary is the only sign that a cell is an input, it meets 3:1, "such as a bottom border" ([Understanding 1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)); the focus indicator: 1.4.11, 2.4.7.
- [required] 2.1.1: add and delete are buttons reachable by Tab.

Errors and save announcements are [*Editing*](#editing)'s Accessibility.

**Build**
- [required] Native `input`s in the cells of the native table [*Table or data grid*](#table-or-data-grid) builds (code-standard rule 8).
- [moderate] The field's border is reserved and transparent at rest, or focus is an inset outline, so no state changes the row's height or crosses its rules (Atlassian, MUI X and IBM Products, above).

Saving and error states, their attributes and the status region are [*Editing*](#editing)'s Build.

**Check**
- *Script* could: assert every cell input has an accessible name with its row and column; hover and focus each input and assert the row's height is unchanged; measure the input's boundary contrast at rest.
- *Judgement*: can a sighted person tell at rest which cells are editable?

**Sources.** APG, WCAG's Understanding 1.4.11, Atlassian (docs and `@atlaskit/inline-edit` 16.6.0 source), MUI X (docs and source), Carbon and IBM Products (docs and source), Primer, Material's 2016 guidelines (archived, so weighed low), MOJ, Harvest, Toggl and Clockify, each fetched raw and quoted; NN/g and Atlassian's dynamic table as cited above. Not found: an editable-cell pattern in Polaris or Material 3, a documented "saved" state in a table, an always-empty last row; Linear not checked.

## Anatomy

**What good looks like**
- [moderate] From top to bottom: a toolbar (search, filters, column settings, density, export, and the bulk action bar in its place when rows are selected); the header row with sort, resize and column-menu affordances; the body; a footer with the row count, pagination or the loaded range.
- [weak] The identifier column first and frozen when the grid scrolls sideways; a selection column before it when rows are selectable; row actions last.
- [weak] Editable cells look editable before they are entered.

**How**
- [required] Toolbar and bar: [tables: selection and bulk actions](tables.md#selection-and-bulk-actions) owns the swap; Carbon's toolbar holds "global table actions such as table settings, complex filters, exporting, or editing table data", up to five ([Carbon data table](https://carbondesignsystem.com/components/data-table/usage/)). The filter bar follows design-standard rule 3 and [filtering](filtering.md).
- [weak] Column header: label, sort control ([table: headers and sorting](../components/table.md#headers-and-sorting)), a resize handle at its trailing edge, and a column menu (sort, hide, pin) behind one button; nothing else in the header ([Atlassian's dynamic table](https://atlassian.design/components/dynamic-table/usage): "Never put additional controls like links or buttons in table headings").
- [weak] Editable cells: a subtle affordance (an edit cursor on hover and focus, a faint field outline, or a pencil in the header), never a field drawn in every cell at rest; Material marks editable fields with placeholder text ([Material data tables](https://m1.material.io/components/data-tables.html)).
- [weak] Footer: `101 to 150 of 1,204` or `1,204 rows`, and pagination where used ([tables: pagination or load more](tables.md#pagination-or-load-more)).

**Cases**
- A grid with sort, filter, hide and pin icons on every header → one menu button per header beside the sort control.
- Every cell rendered as a text input at rest → plain values with an edit affordance on focus; inputs at rest make the grid a form and slow it.
- Row count shown only in the toolbar on page 1 → in the footer, always.

**Accessibility**
- [required] Name the grid with `aria-labelledby` to its visible heading, or `aria-label` (Fluent DataGrid best practices; [WAI-ARIA 1.2 grid](https://www.w3.org/TR/wai-aria-1.2/#grid)).
- [required] Header cells are `columnheader`, identifier cells `rowheader` ([MUI X accessibility](https://mui.com/x/react-data-grid/accessibility/) applies `rowheader` to the chosen column) (WCAG 1.3.1).

**Build**
- [required] `<table role="grid" aria-labelledby="…">` under its visible heading; the toolbar is a [toolbar](../components/toolbar.md) above it, outside the table ([code accessibility: *Composite widgets and roving tabindex*](../../code/accessibility.md#composite-widgets-and-roving-tabindex)).
- [required] Headers are `th scope="col"`, the identifier `th scope="row"`; each header holds its sort `button` and one column-menu `button` with `aria-haspopup="menu"` and `aria-expanded` ([HTML semantics: *Table behaviour*](../../code/html-semantics.md#table-behaviour)).
- [required] Editable cells carry an attribute (`data-editable`), styled at `:hover` and `:focus-visible`; an editor element exists only in edit mode (code-standard rule 6, code-standard rule 9).
- [required] The footer's row count is a `p` with `role="status"` outside the table, so it is announced when it changes ([code accessibility: *Live regions and status messages*](../../code/accessibility.md#live-regions-and-status-messages)).
- [required] Icon-only header buttons are named, `Column menu: Owner` (code-standard rule 18).

**Check**
- *Script* could: assert the grid has an accessible name, a header row, and one `rowheader` per row; assert header controls are buttons with names.
- *Judgement*: can someone tell which cells they can change before entering one?

**Sources.** Carbon, Atlassian, Fluent, MUI X and Material; the single column menu is commentary.

## Column management

**Use when / don't use**
- [weak] Resize when content widths vary and people need to read more of one column; reorder and hide when people's tasks differ; pin when the grid scrolls sideways.
- [weak] Don't offer all four by reflex: each is a control on every header and a state to persist.

**How**
- [moderate] Resize: drag the header's trailing edge, and also by keyboard (a column-menu item or arrow keys on the focused handle); a double-click fits the column to its content. React Spectrum: resizable columns let "users … dynamically adjust the width of a column" ([React Spectrum TableView](https://react-spectrum.adobe.com/react-spectrum/TableView.html)). AG Grid: "each column can also be auto-resized by double clicking the right side of the header", and "When a column header is focused, press ⌥ Alt + ← / → to resize the column" ([AG Grid column sizing](https://www.ag-grid.com/javascript-data-grid/column-sizing/)).
- [strong] Hide and reorder: a `Columns` panel from the toolbar listing every column with a checkbox and a drag handle, and `Hide` in each column menu ([MUI X column visibility](https://mui.com/x/react-data-grid/column-visibility/)). The identifier cannot be hidden (MUI X's `hideable: false`). NN/g: "Hiding and reordering columns must be easy to accomplish", with a visible sign that columns are hidden ([NN/g, data tables](https://www.nngroup.com/articles/data-tables/)). The Cloudscape kit's collection preferences hold `Column preferences: Customize the columns visibility and order.`; the Elastic kit's data grid toolbar opens a Columns popover with a search, a toggle per column, and `Show all` and `Hide all` (both read 2026-12-22).
- [weak] Reorder by keyboard: MUI X: "Alt + Arrow Left and Alt + Arrow Right move the column of the focused cell or column header by one position" ([MUI X column ordering](https://mui.com/x/react-data-grid/column-ordering/)); the panel's `Move up` and `Move down` are the route every grid can offer (*Build*).
- [strong] Pin: identifier left, actions right ([MUI X column pinning](https://mui.com/x/react-data-grid/column-pinning/) pins to "either the left or right side"); the pinned set must fit the grid's minimum width. Smashing's complex-table write-up: "One of the frequent features of complex tables is pinned columns" ([Shestopalov, Smashing Magazine](https://www.smashingmagazine.com/2019/02/complex-web-tables/)). The Cloudscape kit's preferences offer `Stick first column(s)` (`Keep the first column(s) visible while horizontally scrolling`) and `Stick last column` (read 2026-12-22).
- [weak] Persist the person's column state (widths, order, hidden, pinned) per person and grid, with a `Reset columns` action. A saved combination of columns, filters and sort is a saved view ([filtering: saved views](filtering.md#saved-views)).
- [weak] Which columns appear by default is still [tables: what earns a column](tables.md#what-earns-a-column); column settings are not a reason to ship thirty.

**Cases**
- Hiding a column leaves no trace → `3 columns hidden` by the Columns button.
- Column order resets on reload → persist it with the person's other settings.
- Resize only by mouse drag → a keyboard route in the column menu.

**Accessibility**
- [required] 2.1.1: every column operation has a keyboard route. 2.5.7 Dragging Movements: reorder and resize have a single-pointer alternative (menu items, move left or right).
- [required] 4.1.3: announce `Column Owner hidden` and similar.

**Build**
- [required] The `Columns` panel is a `popover` or `dialog` holding a `fieldset` of checkboxes, one per column, with `Move up` and `Move down` buttons as the non-drag route ([HTML semantics: *Forms markup*](../../code/html-semantics.md#forms-markup)).
- [required] A resize handle is a focusable separator, a [window splitter](../components/window-splitter.md) with `aria-orientation="vertical"` and `aria-valuenow` in pixels; the column menu offers the same resize, and pointer drag is the enhancement (WCAG 2.1.1, 2.5.7).
- [required] Hidden columns leave the DOM (or take `hidden`), never `display: none` on a class that a later rule overrides (code-standard rule 17); `aria-colcount` and `aria-colindex` follow when columns are virtualised.
- [required] Widths are written to a custom property per column (`--col-owner`), so one rule sizes the column (code-standard rule 38).
- [required] Column state persists per person on the server or in storage, read before the first render so the grid does not reflow (code-standard rule 14; [javascript: *Re-rendering without losing focus or scroll*](../../code/javascript.md#re-rendering-without-losing-focus-or-scroll)).
- [required] `Column Owner hidden` goes to a live region established in the page ([code accessibility: *Live regions and status messages*](../../code/accessibility.md#live-regions-and-status-messages)).

**Check**
- *Script* could: assert each resize handle and drag handle has a keyboard alternative in the column menu; reload and assert column state persisted.
- *Judgement*: do people's tasks differ enough to need column settings?

**Sources.** MUI X, AG Grid, React Spectrum, NN/g and Smashing; the Cloudscape and Elastic kits (read 2026-12-22); persistence and reset are commentary.

## Editing

One value edited in place outside a grid is the [inline edit](../components/inline-edit.md) component.

**Use when / don't use**
- [moderate] Edit in place when people change many values in sequence and each change is small and independent.
- [moderate] Edit in a panel, dialog or page when a change spans several fields, needs validation across fields, or is rare (*Table or data grid*).

**How**
- [moderate] Cell mode by default, one cell at a time; row mode when a row's fields are saved together. MUI X: "By default, only one cell can be editable at a time", with `editMode="row"` for the row ([MUI X editing](https://mui.com/x/react-data-grid/editing/)). AG Grid's full row editing "is for when you want all cells in the row to become editable at the same time" ([AG Grid full row editing](https://www.ag-grid.com/javascript-data-grid/cell-editing-full-row/)).
- [strong] Enter edit with Enter, or by typing a character, which replaces the value. APG: Enter and alphanumeric keys place focus "in an input field" when the cell holds editable content ([APG grid](https://www.w3.org/WAI/ARIA/apg/patterns/grid/), Keyboard Interaction). AG Grid starts on "Enter, F2" and places a printable character "into the edit field" ([AG Grid start and stop editing](https://www.ag-grid.com/javascript-data-grid/cell-editing-start-stop/)). MUI X starts on Enter and on "any printable key, such as a, E, 0, or $" (MUI X editing).
- [moderate] F2 enters and a second F2 leaves (APG, AG Grid); double-click enters (AG Grid, MUI X). Backspace and Delete enter with the value cleared (AG Grid, MUI X).
- [strong] Escape leaves and reverts. AG Grid: Esc "will discard changes rather than taking the new value" (AG Grid start and stop editing). MUI X: Escape "also reverts any changes made" (MUI X editing). Atlassian's inline edit: "use return to save and esc to cancel" ([Atlassian inline edit](https://atlassian.design/components/inline-edit/usage)).
- [moderate] Tab commits and moves to the next cell, Shift+Tab to the previous (AG Grid, MUI X).
- [contested] Where Enter goes after a commit. MUI X: Enter "saves any changes made and moves the focus to the next cell in the same column" (MUI X editing). AG Grid's default: "editing will stop and focus will remain on the editing cell" (AG Grid start and stop editing), with `enterNavigatesVerticallyAfterEdit` for the spreadsheet move. APG allows both: a second Enter "may either restore grid navigation functions or move focus to an input field in a neighboring cell" (APG grid).
- [contested] Whether leaving the cell commits. MUI X: clicking outside the cell "also saves any changes made" (MUI X editing). AG Grid by default "will not stop editing the currently editing cell when the cell loses focus, unless another cell is clicked on" (AG Grid start and stop editing), with `stopEditingWhenCellsLoseFocus` to commit.
- [strong] Save and cancel controls sit at the end of the editing cell for pointer users. Atlassian: "When using a mouse, controls should always display at the end of the field" (Atlassian inline edit). Cloudscape: "Always allow users to save or discard changes" ([Cloudscape inline edit](https://cloudscape.design/patterns/resource-management/edit/inline-edit/)). The Cloudscape kit's editing cell holds a check (save) and a close (cancel) icon; the Atlassian kit's inline edit shows confirm and cancel buttons in its edit state; the PatternFly kit's inline edit action group carries Save and Cancel (all read 2026-12-22).
- [strong] An editable cell looks editable before it is entered. Cloudscape: "Always provide a visual indication that the value is editable. For example, an icon like in the editable cells in tables" ([Cloudscape inline edit](https://cloudscape.design/patterns/resource-management/edit/inline-edit/)). The Cloudscape kit's editable column header carries an edit (pencil) icon; the PatternFly kit has an Edit toggle per field, section and table row; APG marks the rest `aria-readonly` ([APG treegrid](https://www.w3.org/WAI/ARIA/apg/patterns/treegrid/): "aria-readonly is set to true on cells where editing is disabled"). Atlassian: "Make sure that inline edit fields have enough visual affordance that sighted people recognise them as editable" ([Atlassian inline edit](https://atlassian.design/components/inline-edit/usage)); Material 2016: "denote them using placeholder text" ([Material data tables, 2016](https://material.io/archive/guidelines/components/data-tables.html)).
- [contested] What an invalid value does. Keep the cell in edit with its message: Cloudscape shows validation "in context of the field being edited" (Cloudscape inline edit), and Atlassian says "highlight the affected row or text input with a supporting error icon" ([Atlassian dynamic table](https://atlassian.design/components/dynamic-table/usage)). AG Grid's default "Cancels the edit and reverts the cell to its original value if the value is invalid", showing the errors "in a tooltip when hovering the editor"; its `block` mode "Keeps the invalid editing session open" ([AG Grid validation](https://www.ag-grid.com/javascript-data-grid/cell-editing-validation/)). The PatternFly kit's action group has an Invalid state.
- [weak] Save model: each committed cell saves, with the saving and saved state shown in the cell and undo for the last change ([interaction: saving, explicit or automatic](../design/interaction.md#saving-explicit-or-automatic); [undo or confirmation](../design/interaction.md#undo-or-confirmation)). A batch model (edit many, then Save) needs a visible count of unsaved changes and a warning before leaving. AG Grid's batch editing holds edits as pending values, "not applied to the data until committed" ([AG Grid batch editing](https://www.ag-grid.com/javascript-data-grid/cell-editing-batch/)).
- [moderate] Undo with Control+Z (Command+Z), redo with Control+Y or Control+Shift+Z, while the grid has focus. AG Grid: Ctrl+Z "will undo the last cell edit(s)" ([AG Grid undo and redo](https://www.ag-grid.com/javascript-data-grid/undo-redo-edits/)). MUI X: "Redo an action using Ctrl + Shift + Z and Ctrl + Y" ([MUI X undo and redo](https://mui.com/x/react-data-grid/undo-redo/)).
- [moderate] The row looks different in edit mode, so people see what is editable (NN/g).

**Cases**
- An edit that saves on blur with no sign it saved → a saving then saved state in the cell, and undo.
- Escape that keeps the half-typed value → Escape reverts.
- An invalid value silently replaced by the old one → keep the cell in edit with the message.
- Enter commits and stays in one grid, moves down in the next → one rule across the product.
- Editable and read-only cells look the same until double-clicked → an edit icon on editable columns, `aria-readonly` on the rest.
- Save and cancel only by key → check and cross buttons at the end of the editing cell.

**Accessibility**
- [required] 3.3.1 Error Identification: the message is text tied to the cell (`aria-describedby`, code-standard rule 15); 3.3.4 for reversible changes.
- [required] 4.1.3: "Saved" and errors are announced.

**Build**
- [required] Edit mode, its keys and how the key handler steps aside are [code accessibility: *Data grids*](../../code/accessibility.md#data-grids); the editor is a native `input`, `select` or `textarea` labelled by its column header.
- [required] An invalid value: `aria-invalid="true"` and the message in `aria-describedby` on the editor (code-standard rule 15).
- [required] Saving and saved states are attributes on the cell (`data-state="saving"`), and the announcement goes to one persistent status region (code-standard rule 14).
- [required] A failed save reports the server's reason in the cell, not a generic error (code-standard rule 61; [javascript: *Errors and an envelope's success flag*](../../code/javascript.md#errors-and-an-envelopes-success-flag)).
- [required] The commit is a real request that works without the grid's script: each record also has an edit page or form (code-standard rule 20).

**Check**
- *Script* could: enter a cell with Enter, type, press Escape, and assert the value reverted; commit an invalid value and assert an error with a description.
- *Judgement*: is in-place editing faster than opening the record, for the edits people make?

**Sources.** MUI X, AG Grid and APG for keys, row mode, validation and undo; Atlassian, Cloudscape and NN/g for affordance, controls and when not to edit in place; the Cloudscape, Atlassian and PatternFly kits (read 2026-12-22) for the editing cell. The Carbon, Fluent 2, Codex and USWDS kits have no editing cell state, and the Material 3 kit has no table. Not read: SLDS, Polaris, Carbon's inline edit, Glide Data Grid.

## Copy and paste

**Use when / don't use**
- [weak] Where people move values between the grid and a spreadsheet, or fill many cells with one value. Not in a read-only table, where the browser's own text selection is enough.

**How**
- [moderate] Copy the focused cell or the selected range as tab-separated text. AG Grid copies "in an Excel compatible format, with fields separated by a \t (tab) character" ([AG Grid clipboard](https://www.ag-grid.com/javascript-data-grid/clipboard/)); MUI X: "The cell values are separated by a tab (\t) character. The rows are separated by a new line (\n) character." ([MUI X clipboard](https://mui.com/x/react-data-grid/clipboard/)).
- [moderate] Paste writes only into editable cells. AG Grid: "non-editable cells cannot be modified, even with a paste operation" ([AG Grid clipboard](https://www.ag-grid.com/javascript-data-grid/clipboard/)). MUI X: "The paste operation only affects cells in the columns that are editable." ([MUI X clipboard](https://mui.com/x/react-data-grid/clipboard/))
- [moderate] A paste is one undo step (AG Grid and MUI X undo cover edits and pastes, *Editing*).

**Cases**
- A paste that overwrites a read-only column → skipped, and the count of skipped cells said.
- A paste that runs past the last row → stops at the last row, or asks before adding rows.

**Accessibility**
- [required] 4.1.3: `12 cells pasted, 3 skipped` goes to the status region.

**Build**
- [weak] Listen to the `copy` and `paste` events on the grid and read or write `clipboardData` as `text/plain` with tabs and newlines; no custom key handler for Control+C and Control+V.
- [required] A pasted value goes through the same validation as a typed one, and an invalid cell shows its message as in *Editing* (code-standard rule 15).

**Check**
- *Script* could: copy a 2 × 2 range and assert the clipboard holds two tab-separated lines; paste into a range holding a read-only column and assert that column is unchanged.
- *Judgement*: do people move data between this grid and a spreadsheet?

**Sources.** AG Grid and MUI X; the event-based build is commentary.

## Pagination or virtual scroll

**Use when / don't use**
- [weak] Pagination when people return to a position, share a link to it, or act across pages ([tables: pagination or load more](tables.md#pagination-or-load-more) owns the choice for tables).
- [weak] Virtual scroll when people scan a long set continuously, and the row count would make a full render slow; never infinite loading in a grid people act on in bulk.
- [weak] Neither for a few hundred rows: render them.

**How**
- [weak] Virtualisation renders only the visible rows and columns, plus a buffer: AG Grid "only renders what you see on the screen", with "10 rows before the first visible row and 10 rows after the last visible row" by default ([AG Grid DOM virtualisation](https://www.ag-grid.com/javascript-data-grid/dom-virtualisation/)). Fixed row heights keep scrolling and the scrollbar accurate.
- [weak] Pagination: AG Grid's pagination removes "the need for a vertical scroll to view more data" ([AG Grid pagination](https://www.ag-grid.com/javascript-data-grid/row-pagination/)); the page lives in the address ([ux: state persistence and restore](../design/ux.md#state-persistence-and-restore)).
- [weak] Sort, filter and select-all work on the whole set, not the rendered rows; say which is in force (`All 12,400 rows selected`).
- [weak] The row count and the visible range are always shown, since virtual scroll hides the size of the set.
- [weak] Server-side data: a loading row at the end, not a spinner over the grid ([feedback: loading](feedback.md#loading)).

**Cases**
- A virtualised grid where Ctrl+F finds nothing below the fold → the grid's own search in the toolbar; browser find only sees rendered rows.
- Variable row heights making the scrollbar jump → fixed heights.
- `Select all` that selects only the rendered rows → select the set and say so.

**Accessibility**
- [strong] A virtualised grid sets `aria-rowcount` and `aria-colcount` to the totals and `aria-rowindex` and `aria-colindex` on each rendered row and cell ([APG grid](https://www.w3.org/WAI/ARIA/apg/patterns/grid/), Grid and Table Properties), so that "screen readers report the right position even though only the visible rows and columns are rendered" ([AG Grid accessibility](https://www.ag-grid.com/javascript-data-grid/accessibility/)).
- [required] Rows can appear out of DOM order in a virtualised grid (AG Grid); keep DOM order equal to visual order (code-standard rule 2), or disable virtualisation where screen-reader use matters more than speed.

**Build**
- [required] Pagination is a labelled `nav` of links carrying the page in the address, `aria-current="page"` on the current one (code-standard rule 64; [javascript: *State in the address and history*](../../code/javascript.md#state-in-the-address-and-history)).
- [required] Virtualisation sets `aria-rowcount`, `aria-colcount`, `aria-rowindex` and `aria-colindex` and keeps rendered rows in DOM order ([code accessibility: *Data grids*](../../code/accessibility.md#data-grids); code-standard rule 2).
- [weak] Fixed row heights come from the density token, so the scroll height is rows × one value ([tokens: *Density*](../../code/tokens.md#density)).
- [weak] Loading more rows uses an `IntersectionObserver` on a sentinel row, not a scroll listener ([javascript: *The platform before a library*](../../code/javascript.md#the-platform-before-a-library)).
- [required] `All 12,400 rows selected` and the visible range are written to a status region (code-standard rule 14).

**Check**
- *Script* could: in a virtualised grid, assert `aria-rowcount` equals the data's total and each rendered row's `aria-rowindex` matches its position; assert DOM order of rows matches visual order.
- *Judgement*: does the person look for a position, or scan?

**Sources.** AG Grid, MUI X and APG; the choice between paging and scrolling defers to [pagination: choosing pagination, load more or infinite scroll](pagination.md#choosing-pagination-load-more-or-infinite-scroll).

## Keyboard model and focus

**What good looks like**
- [strong] The grid is one tab stop; arrow keys move between cells; Tab leaves the grid.
- [strong] The key set is APG's data grid, unchanged, so it works the same as every other grid people know.
- [required] Focus is always visible and never hidden under a frozen header or column (WCAG 2.4.7, 2.4.11).

**How**
- [strong] One stop: "Only one of the focusable elements contained by the grid is included in the page tab sequence" ([APG grid](https://www.w3.org/WAI/ARIA/apg/patterns/grid/)). Implement with a roving tabindex: the active cell has `tabindex="0"`, every other `-1` ([APG, developing a keyboard interface](https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/)); the code half is [code accessibility: composite widgets and roving tabindex](../../code/accessibility.md#composite-widgets-and-roving-tabindex).
- [strong] Navigation keys (APG): arrows one cell; Home and End to the row's first and last cell; Control+Home and Control+End to the grid's first and last cell; Page Up and Page Down "an author-determined number of rows" (APG grid). MUI X implements the same set ([MUI X accessibility](https://mui.com/x/react-data-grid/accessibility/)).
- [strong] Inside a cell: Enter or F2 enters the cell (an editor or the cell's widgets) and suspends grid navigation; Escape or F2 restores it (APG).
- [strong] Selection keys where selection exists (APG): Shift+Space selects the row, Control+Space the column, Control+A all, Shift+arrows extend.
- [moderate] Focus lands on the cell or on the one control inside it: MUI X focuses "the first inner element with tabIndex={0}", else the cell ([MUI X accessibility](https://mui.com/x/react-data-grid/accessibility/)). Fluent's DataGrid defaults to cell focus (`focusMode` "cell"), with composite and row modes ([Fluent DataGrid source](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-table/library/src/components/DataGrid/DataGrid.types.ts)).
- [strong] Focus and selection are separate states, drawn differently. APG: in a multi-select treegrid "the selected state is independent of the focus", and "It is important that the visual design distinguish between items that are selected and the item that has focus" ([APG treegrid](https://www.w3.org/WAI/ARIA/apg/patterns/treegrid/)). The Codex kit's cell has hover, active and selected states, and the Fluent 2 kit's cell a separate Focus boolean (read 2026-12-22). Row selection itself is [table: *Row selection*](../components/table.md#row-selection).
- [weak] The grid lists its keys in its own help. The Elastic kit's data grid has a `Keyboard shortcuts` popover in its toolbar listing APG's keys, with Enter to `Open cell details and actions` and Escape to close them (read 2026-12-22).
- [weak] Returning by Tab restores the last active cell, not the first.
- [required] Re-sorting or reloading keeps focus on the same record's cell where it still exists (code-standard rule 14).

**Cases**
- Tab moves through every cell of a 50 × 10 grid → one tab stop and arrows.
- Arrow keys scroll the page instead of moving between cells → handle them on the grid and prevent the default.
- Typing in an edited cell moves focus on arrow keys → in edit mode arrows move the caret; Escape returns to navigation.

**Accessibility**
- [required] 2.1.1 Keyboard, 2.4.3 Focus Order, 2.4.7 Focus Visible, 2.4.11 Focus Not Obscured (frozen headers and columns, [table: sticky header and first column](../components/table.md#sticky-header-and-first-column)).
- [required] Keyboard shortcuts beyond APG's are documented in the grid's help; a single-character one can be turned off or remapped, or acts only while the grid has focus (2.1.4).

**Build**
- [strong] The roving tabindex in two dimensions, the APG key set and edit mode are [code accessibility: *Data grids*](../../code/accessibility.md#data-grids), built on [*Composite widgets and roving tabindex*](../../code/accessibility.md#composite-widgets-and-roving-tabindex).
- [required] The focused cell is styled with `:focus-visible` and the project's focus ring ([code accessibility: *Visible focus*](../../code/accessibility.md#visible-focus)); `scroll-padding` on the grid's scroller keeps it clear of frozen headers and columns.
- [required] Focus survives a re-sort or reload by the record's id, not the cell's index (code-standard rule 14; [javascript: *Re-rendering without losing focus or scroll*](../../code/javascript.md#re-rendering-without-losing-focus-or-scroll)).
- [weak] One delegated `keydown` handler on the grid; arrows call `preventDefault` only when handled, so the page keeps its own keys.
- [required] Extra single-key shortcuts can be turned off or remapped, or are active only while the grid has focus, as a handler on the grid makes them (2.1.4).

**Check**
- *Script* could: tab into the grid and assert one stop; press each APG key and assert the focused cell moved as specified; assert focus is visible and unobscured after each move.
- *Judgement*: does the grid add any key APG does not define, and is it needed?

**Sources.** APG is the source; MUI X and Fluent implement it, and the Elastic kit lists it (read 2026-12-22). This section uses APG's set unchanged.

## Roles

**What good looks like**
- [required] A grid is `role="grid"` (or `treegrid` for nested rows, [treegrid](../components/treegrid.md)) with the owned roles [WAI-ARIA 1.2 grid](https://www.w3.org/TR/wai-aria-1.2/#grid) requires; a table stays a native `table`.
- [required] The roles are complete or absent ([WAI-ARIA 1.2 grid](https://www.w3.org/TR/wai-aria-1.2/#grid), required owned elements; [row](https://www.w3.org/TR/wai-aria-1.2/#row), required context role).

**How**
- [required] `role="grid"` may sit on a native `table` element, which keeps the table's structure for browsers and adds the widget semantics; Fluent's DataGrid sets `role: 'grid'` on its root ([Fluent useDataGrid source](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-table/library/src/components/DataGrid/useDataGrid.ts)), and AG Grid uses `grid` or `treegrid` ([AG Grid accessibility](https://www.ag-grid.com/javascript-data-grid/accessibility/)) (ARIA in HTML).
- [weak] Don't override the roles a grid component sets ([Fluent DataGrid best practices](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-table/stories/src/DataGrid/DataGridBestPractices.md): "Override the `role` attribute of DataGrid controls" is a don't).
- [required] Sortable headers carry `aria-sort` as in a table; selected rows `aria-selected`; read-only cells `aria-readonly` in an otherwise editable grid ([WAI-ARIA 1.2 `grid`](https://www.w3.org/TR/wai-aria-1.2/#grid)).
- [moderate] Prefer the table: "If it's not a widget, don't use role="grid", use role="table"" (Roselli), and better still, a `table` element.

**Cases**
- A `div` grid with `role="grid"` and no `row` or `gridcell` roles → complete them or use a `table`.
- A read-only report built with a grid library that sets `role="grid"` → configure the library to render a table, or override at the root only if the library supports it.

**Accessibility**
- [required] 1.3.1 and 4.1.2: the roles convey the structure and that it is interactive; a partial set misleads.

**Build**
- [required] `role="grid"` on a native `table`, so `tr`, `th` and `td` supply `row`, `columnheader`, `rowheader` and `gridcell`; on `div`s every role is written by hand ([code accessibility: *Data grids*](../../code/accessibility.md#data-grids)). A `treegrid` writes its row and cell roles by hand ([treegrid: *In code*](../components/treegrid.md#in-code)).
- [required] States are ARIA where HTML has none: `aria-sort` on the sorted header, `aria-selected` on selected rows, `aria-readonly` on read-only cells ([code accessibility: *ARIA: the first rule, and when it is needed*](../../code/accessibility.md#aria-the-first-rule-and-when-it-is-needed)).
- [weak] A library's roles are configured at its root, never patched cell by cell after each render.
- [required] The grid is named by `aria-labelledby` pointing at its heading ([WAI-ARIA 1.2 `grid`](https://www.w3.org/TR/wai-aria-1.2/#grid); 4.1.2).

**Check**
- *Script* could: assert every `role="grid"` contains `row` and `gridcell` or `columnheader` descendants, and an accessible name.
- *Judgement*: is this content a widget?

**Sources.** APG, Roselli, Fluent and AG Grid agree.

## Performance

**What good looks like**
- [weak] Scrolling, sorting and filtering answer within the response limits in [interaction: response times and perceived performance](../design/interaction.md#response-times-and-perceived-performance).
- [weak] The DOM holds the rows people can see and a buffer, not the whole set, once the set is large.

**How**
- [weak] Virtualise rows past the point where a full render is slow on the slowest supported device; measure, don't guess. MUI X warns that disabling virtualisation will "drastically reduce the performance" and keeps it off only "for testing purposes or on small datasets" ([MUI X virtualisation](https://mui.com/x/react-data-grid/virtualization/)).
- [weak] Column virtualisation only when columns run to dozens; a grid needing it has a column problem first ([tables: what earns a column](tables.md#what-earns-a-column)).
- [weak] Sort, filter and aggregate on the server for large sets; the client sorts only what it holds in full.
- [weak] Fixed row heights; dynamic heights disable or slow virtualisation (MUI X disables column virtualisation with dynamic row height).
- [weak] Cheap cells: plain text at rest, rich editors only while editing; no per-cell listeners (one delegated handler, [code javascript: events and delegation](../../code/javascript.md#events-and-delegation)).
- [weak] Show the pressed state of a sort or filter at once, then render ([code performance](../../code/performance.md)).

**Cases**
- A 5,000-row grid that freezes for two seconds on sort → server-side sort, or virtualise and sort the data, not the DOM.
- Every cell a component with its own listeners → one delegated handler on the grid.
- Virtualisation turned off in production because a test needed a full DOM → off in the test environment only, as MUI X advises.

**Accessibility**
- [required] Virtualisation's cost is in the *Pagination or virtual scroll* section: complete `aria-rowcount` and indexes ([WAI-ARIA `aria-rowcount`](https://www.w3.org/TR/wai-aria-1.2/#aria-rowcount)).

**Build**
- [weak] Render visible rows plus a buffer; fixed row heights from the density token ([tokens: *Density*](../../code/tokens.md#density)); `content-visibility` is no substitute, since it keeps every row in the DOM.
- [weak] Cells are plain text at rest; editors mount only in edit mode ([code accessibility: *Data grids*](../../code/accessibility.md#data-grids)).
- [weak] One delegated handler on the grid ([javascript: *Events and delegation*](../../code/javascript.md#events-and-delegation)); sort and filter on the server for sets the client does not hold in full.
- [moderate] The pressed state of a sort shows at once and the render follows, measured against INP ([performance: *Core Web Vitals*](../../code/performance.md#core-web-vitals)).
- [required] Recycled row nodes keep focus and the status region in place (code-standard rule 14).

**Check**
- *Script* could: count rendered rows against the data's rows, and time a sort and a scroll on a throttled CPU against the response limits.
- *Judgement*: is the row count large enough to need virtualisation, and has the column count been cut first?

**Sources.** AG Grid and MUI X; the thresholds are measured per product, not given here.
