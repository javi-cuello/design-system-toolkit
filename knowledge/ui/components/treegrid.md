# Treegrid

A treegrid is a table whose rows nest: a parent row opens and closes its child rows in place, and every row shares the table's columns. File browsers with size and date columns, tasks with subtasks, accounts with sub-accounts and an inbox of threads are treegrids. This page owns the treegrid as a component, in design, in Figma and in code: when a tree or a table becomes one, its parts, row focus and cell focus, expanding and collapsing rows, selection, and depth. What spans components stays elsewhere: a hierarchy with no columns is [tree view](tree-view.md); a flat grid's editing, column management, copy and paste and virtual scroll are [data grid](../patterns/data-grid.md); detail shown under a row, not child rows, is [disclosure: *Expandable table rows*](../patterns/disclosure.md#expandable-table-rows); grouped rows in a read-only table are [tables: *Grouping and header hierarchy*](../patterns/tables.md#grouping-and-header-hierarchy). The grid's keyboard model and roles are [code accessibility: *Data grids*](../../code/accessibility.md#data-grids) and [*Composite widgets and roving tabindex*](../../code/accessibility.md#composite-widgets-and-roving-tabindex), which this page applies.

```kb-facts
{
  "kind": "treegrid",
  "parts": [
    { "part": "treegrid", "element": "table", "role": "treegrid", "name": ["aria-labelledby", "aria-label"], "aria": ["aria-multiselectable", "aria-readonly", "aria-describedby", "aria-rowcount", "aria-colcount"], "pseudo": [":focus-within"], "keys": ["Tab", "PageUp", "PageDown", "Control+Home", "Control+End", "Control+A"], "focus": ["roving"] },
    { "part": "row", "element": "tr", "role": "row", "name": ["content", "aria-labelledby"], "aria": ["aria-expanded", "aria-level", "aria-posinset", "aria-setsize", "aria-selected", "aria-rowindex", "aria-disabled"], "pseudo": [":hover", ":focus-visible"], "keys": ["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown", "Home", "End", "Enter", "Space", "Shift+Space", "Control+Space", "Shift+ArrowUp", "Shift+ArrowDown"], "focus": ["roving"] },
    { "part": "cell", "element": "td", "role": "gridcell", "name": ["content"], "aria": ["aria-expanded", "aria-selected", "aria-readonly", "aria-colindex", "aria-describedby"], "pseudo": [":focus-visible"], "keys": ["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown", "Home", "End", "Enter", "Space", "Shift+Space", "Control+Space", "Shift+ArrowRight", "Shift+ArrowLeft"], "focus": ["roving"] },
    { "part": "column header", "element": "th", "role": "columnheader", "name": ["content"], "aria": ["aria-sort", "aria-colindex"], "pseudo": [":focus-visible"], "keys": [], "focus": ["roving"] }
  ],
  "sources": ["https://www.w3.org/WAI/ARIA/apg/patterns/treegrid/", "https://www.w3.org/WAI/ARIA/apg/patterns/treegrid/examples/treegrid-1/", "https://www.w3.org/TR/wai-aria-1.2/#treegrid", "https://www.w3.org/TR/wai-aria-1.2/#row", "https://www.w3.org/TR/wai-aria-1.2/#gridcell"]
}
```

## Overview

**Use when / don't use**
- [strong] Use a treegrid for rows that nest and share columns people read or act on cell by cell. WAI-ARIA defines it as "A grid whose rows can be expanded and collapsed in the same manner as for a tree" ([WAI-ARIA 1.2 treegrid](https://www.w3.org/TR/wai-aria-1.2/#treegrid)); the APG: "A treegrid widget presents a hierarchical data grid consisting of tabular information that is editable or interactive" ([APG treegrid](https://www.w3.org/WAI/ARIA/apg/patterns/treegrid/)). Atlassian: "A table tree is an expandable table for showing nested information" ([Atlassian table tree](https://atlassian.design/components/table-tree/usage)).
- [strong] **A tree becomes a treegrid** when its columns must be navigated one by one, or its rows hold several controls. The APG keeps columns in a tree view only when "Columns are merely for attractive presentation; there is no need to navigate them individually", when "Columns are guaranteed to fit horizontally (no horizontal scrolling necessary)" and when "A screen reader user can easily understand the UI when all information in a row is announced as a single string without any separation" ([APG email inbox example](https://www.w3.org/WAI/ARIA/apg/patterns/treegrid/examples/treegrid-1/)). Rows with several actions are [tree view: *Actions in a row*](tree-view.md#actions-in-a-row); nested lists of buttons come first, and the treegrid when Tab through every row grows too long ([code accessibility: *Composite widgets and roving tabindex*](../../code/accessibility.md#composite-widgets-and-roving-tabindex)).
- [contested] **A treegrid or a table with disclosure buttons.** React Aria's Table with a tree column, AG Grid and MUI X tree data, Atlassian's TableTree and PatternFly's tree table all render `role="treegrid"` ([React Aria useTable](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/table/useTable.ts), [AG Grid accessibility](https://www.ag-grid.com/javascript-data-grid/accessibility/), [MUI X useGridAriaAttributes](https://github.com/mui/mui-x/blob/master/packages/x-data-grid-pro/src/hooks/utils/useGridAriaAttributes.tsx), [Atlassian TableTree source](https://unpkg.com/@atlaskit/table-tree@13.3.9/dist/esm/components/table-tree.js), [PatternFly Table source](https://github.com/patternfly/patternfly-react/blob/main/packages/react-table/src/components/Table/Table.tsx)). Against them, a native table whose rows open with a disclosure button: Roselli, in a 2023 reply under his post on tables with disclosure widgets, one practitioner's view: "Another thing that makes it different is that it generally does not work (support is poor)" ([Roselli, table with expando rows](https://adrianroselli.com/2019/09/table-with-expando-rows.html)). Carbon's DataTable also keeps a native table with an `aria-expanded` button in the row, but the row opens a detail panel, not child rows sharing the columns, so it is [disclosure: *Expandable table rows*](../patterns/disclosure.md#expandable-table-rows)'s case, not a side here ([Carbon TableExpandRow](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/DataTable/TableExpandRow.tsx)).
- [moderate] Don't use a treegrid for a read-only report whose rows only group. A group header row in a native table carries the grouping ([tables: *Grouping and header hierarchy*](../patterns/tables.md#grouping-and-header-hierarchy)); Atlassian: "For simple tables, use the native HTML table element" ([Atlassian table tree](https://atlassian.design/components/table-tree/usage)).

**Anatomy**
- [strong] A labelled grid of rows under a row of column headers. A parent row holds a chevron in its first cell and an indent that grows with depth; a leaf row holds the indent and no chevron. React Aria, MUI X, Atlassian and PatternFly put the toggle in the first (tree) column (sources above).
- [required] The treegrid has a name, by `aria-labelledby` or `aria-label` ([WAI-ARIA 1.2 treegrid](https://www.w3.org/TR/wai-aria-1.2/#treegrid); WCAG 4.1.2).
- [required] Rows sit in the treegrid or a `rowgroup`, and each row's cells are `gridcell`, `columnheader` or `rowheader` ([WAI-ARIA 1.2 row](https://www.w3.org/TR/wai-aria-1.2/#row)).
- [required] Focus shows on the row or cell that holds it (WCAG 2.4.7; figma-standard rule 39).

## Row focus and cell focus

**Use when / don't use**
- [strong] Decide first whether rows take focus. The APG: "In a treegrid both rows and cells are focusable", and "Whether focus goes to a cell or the row depends on author preferences and whether row focus is supported, since some implementations of treegrid may not provide focus to rows" ([APG treegrid](https://www.w3.org/WAI/ARIA/apg/patterns/treegrid/)). Its example offers rows first, cells first, or cells only: "A row-only option is not provided", and "A treegrid where cells cannot be focused would be implemented as a tree view" ([APG email inbox example](https://www.w3.org/WAI/ARIA/apg/patterns/treegrid/examples/treegrid-1/)).

**How**
- [moderate] **Cell focus is what grids ship.** AG Grid expands a group from its focused cell with Enter ([AG Grid keyboard navigation](https://www.ag-grid.com/javascript-data-grid/keyboard-navigation/)); MUI X focuses cells and toggles a group from its grouping cell ([MUI X accessibility](https://raw.githubusercontent.com/mui/mui-x/master/docs/data/data-grid/accessibility/accessibility.md)).
- [moderate] **Right and Left walk depth, then cells.** On a row, Right opens a closed parent and moves an open one into its first cell; Left closes an open parent ([APG treegrid](https://www.w3.org/WAI/ARIA/apg/patterns/treegrid/)). The APG's example and React Aria move Left from a closed or leaf row to its parent row ([APG email inbox example](https://www.w3.org/WAI/ARIA/apg/patterns/treegrid/examples/treegrid-1/), [React Aria useTableRow](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/table/useTableRow.ts)).
- [strong] **Up, Down, Home and End.** Up and Down move a row; Home and End go to the first and last row from a row, or the first and last cell of the row from a cell; Control+Home and Control+End go to the first and last row from a row, or to the cell in the same column of the first and last row from a cell; Page Up and Page Down move "an author-determined number of rows" ([APG treegrid](https://www.w3.org/WAI/ARIA/apg/patterns/treegrid/)). Tab moves through the focusable parts of the row, then out of the treegrid.
- [weak] **A cell holding a control.** In the APG's example "if a cell contains a widget, the cell is not focusable; the widget receives focus instead of the cell" ([APG email inbox example](https://www.w3.org/WAI/ARIA/apg/patterns/treegrid/examples/treegrid-1/)).
- [moderate] **Headers.** The APG lets headers skip focus "if column header cells do not provide functions, such as sort or filter" ([APG treegrid](https://www.w3.org/WAI/ARIA/apg/patterns/treegrid/)); sortable headers are [table: *Headers and sorting*](table.md#headers-and-sorting).

**Cases**
- A file table moves focus only between rows, so the size column is never read alone → let Right move from an open or leaf row into its cells.
- Each row's chevron, checkbox and "more" button are all Tab stops, so a hundred rows take three hundred presses → one Tab stop for the treegrid, arrows inside it.

**Accessibility**
- [required] 2.1.1: every row and cell is reached by the keys in the APG's table ([APG treegrid](https://www.w3.org/WAI/ARIA/apg/patterns/treegrid/)).
- [required] 2.4.3: the treegrid is one Tab stop; Tab back in lands where focus last was ([code accessibility: *Data grids*](../../code/accessibility.md#data-grids)).

**Build**
- [required] One row or cell has `tabindex="0"`, every other `-1`, moved by the roving handler ([code accessibility: *Data grids*](../../code/accessibility.md#data-grids)).
- [moderate] Atlassian's TableTree sets `role="treegrid"` and leaves each chevron a Tab stop with no arrow-key handler (source above). PatternFly's tree table moves focus between the controls of each row with the arrows ([PatternFly Table source](https://github.com/patternfly/patternfly-react/blob/main/packages/react-table/src/components/Table/Table.tsx)). Either is the role without the APG's grid keyboard; the APG warns: "ARIA roles do not cause browsers to provide keyboard behaviors" ([APG read me first](https://www.w3.org/WAI/ARIA/apg/practices/read-me-first/)).

**Check**
- *Script:* could load the treegrid headless, press Right on a leaf row, and assert that focus moved into its first cell and that one element has `tabindex="0"`.
- *Judgement:* with a screen reader, is each column's value heard on its own?

**Sources:** the APG and its email inbox example; AG Grid, MUI X, React Aria, Atlassian and PatternFly as linked.

## Expanding and collapsing rows

**Use when / don't use**
- [strong] Only a parent row carries an open state. The APG: "Rows that do not control display of child rows do not have the aria-expanded attribute because, if they were to have it, they would be incorrectly described to assistive technologies as parent rows" ([APG treegrid](https://www.w3.org/WAI/ARIA/apg/patterns/treegrid/)). React Aria and MUI X set it on parents only ([React Aria useTableRow](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/table/useTableRow.ts), [MUI X useGridRowAriaAttributes](https://github.com/mui/mui-x/blob/master/packages/x-data-grid-pro/src/hooks/utils/useGridRowAriaAttributes.tsx)).
- [moderate] Put what most people need at the top level. Atlassian: "Make sure that the important information is at the top-level of the table, so that most people don’t need to open all of the nested rows" ([Atlassian table tree](https://atlassian.design/components/table-tree/usage)).

**How**
- [strong] **On the row, or on its first cell.** `aria-expanded` sits on the row when rows take focus, on the first cell when only cells do; Enter opens and closes from that cell ([APG email inbox example](https://www.w3.org/WAI/ARIA/apg/patterns/treegrid/examples/treegrid-1/), [APG treegrid](https://www.w3.org/WAI/ARIA/apg/patterns/treegrid/)). React Aria, MUI X, Atlassian and PatternFly set it on the row (sources above).
- [moderate] **The chevron is named for its row.** Atlassian: "Each expandable row must give its chevron an accessible name that identifies the row it expands or collapses" ([Atlassian table tree](https://atlassian.design/components/table-tree/usage)). React Aria labels its toggle `expand` or `collapse` with the row's label, and keeps it out of the tab order ([React Aria useTableRow](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/table/useTableRow.ts)). PatternFly's default, `Expand row` with the row's index, names no row ([PatternFly treeRow](https://github.com/patternfly/patternfly-react/blob/main/packages/react-table/src/components/Table/utils/decorators/treeRow.tsx)).
- [weak] **A row click that opens.** Atlassian's `shouldExpandOnClick` opens a row on any click: "Only do this if there aren’t any interactive elements like buttons or dropdown menus within the row" ([Atlassian table tree](https://atlassian.design/components/table-tree/usage)).
- [contested] **Space.** The APG's treegrid gives plain Space no job; Space with Shift or Control selects ([APG treegrid](https://www.w3.org/WAI/ARIA/apg/patterns/treegrid/)). MUI X toggles a group with Space on its grouping cell ([MUI X accessibility](https://raw.githubusercontent.com/mui/mui-x/master/docs/data/data-grid/accessibility/accessibility.md)): "Toggle row children expansion when grouping cell is focused". PatternFly's tree table clicks the focused control on Space or Enter (source above).

**Cases**
- Every row, leaf or not, says `collapsed` → set `aria-expanded` on parents only.
- Ten chevrons are each announced as `Expand row 4` → name each with its row's label (code-standard rule 18).
- Clicking a task row opens it, and the row also holds an assignee menu → keep the toggle on the chevron.

**Accessibility**
- [required] 4.1.2: each parent row, or its first cell, exposes `aria-expanded` ([APG treegrid](https://www.w3.org/WAI/ARIA/apg/patterns/treegrid/)).
- [required] 2.1.1: Right opens and Left closes from the keyboard alone ([APG treegrid](https://www.w3.org/WAI/ARIA/apg/patterns/treegrid/)).
- [required] 2.5.8: the chevron, as a pointer target, meets the target size or its spacing exception (figma-standard rule 26).

**Build**
- [required] A closed parent's child rows are `hidden`, so they leave the accessibility tree and the arrow-key walk (code-standard rule 17).
- [required] The chevron rotates from `[aria-expanded="true"]` on its row, so look and state are one fact (code-standard rules 6 and 9).

**Check**
- *Script:* could flag a row with `aria-expanded` that has no child rows, and a closed parent whose child rows are not `hidden`.
- *Judgement:* after a sort or a filter, do the rows a person opened stay open?

**Sources:** the APG and its example; React Aria, MUI X, Atlassian and PatternFly as linked. Systems differ on Space, so that item is contested.

## Selection

**Use when / don't use**
- [moderate] Selection in a treegrid selects rows or cells. The APG's selection keys act on a row from a row and on cells from a cell ([APG treegrid](https://www.w3.org/WAI/ARIA/apg/patterns/treegrid/)). Row selection and its bulk actions are [tables: *Selection and bulk actions*](../patterns/tables.md#selection-and-bulk-actions).

**How**
- [strong] **The keys.** Shift+Space selects the row; Control+Space selects every cell of a row, or the column from a cell; Control+A selects all cells; Shift with Up or Down extends by rows, Shift with Right or Left by cells ([APG treegrid](https://www.w3.org/WAI/ARIA/apg/patterns/treegrid/)). Shift+Space "can serve as a shortcut for checking the box" where a column of checkboxes selects rows (APG treegrid).
- [strong] **Focus is not selection.** APG: "It is important that the visual design distinguish between items that are selected and the item that has focus" ([APG treegrid](https://www.w3.org/WAI/ARIA/apg/patterns/treegrid/)). [Data grid: *Keyboard model and focus*](../patterns/data-grid.md#keyboard-model-and-focus) owns how a grid draws the two.

Whether selecting a parent selects the rows below it is [tree view: *Selection and the current item*](tree-view.md#selection-and-the-current-item), where systems split.

**Cases**
- A selected row and the focused row share one tint → draw them differently (figma-standard rule 61).

**Accessibility**
- [required] 4.1.2: a multi-select treegrid sets `aria-multiselectable="true"`, and every selectable row or cell then carries `aria-selected` true or false; a single-select one sets it true on the selected one only ([APG treegrid](https://www.w3.org/WAI/ARIA/apg/patterns/treegrid/)).

**Build**
- [required] Selected is styled from `[aria-selected="true"]` (code-standard rules 6 and 9).

**Check**
- *Script:* could flag two rows with `aria-selected="true"` in a treegrid without `aria-multiselectable`.
- *Judgement:* with colour removed, can a person tell focus from selection?

**Sources:** the APG.

## Depth and indentation

**Use when / don't use**
- [moderate] Indent each level in the first column only, and keep levels few. Atlassian: "Avoid heavily indenting table cells, as this makes them less scannable, and less discoverable for people who use screen magnification" ([Atlassian table tree](https://atlassian.design/components/table-tree/usage)). The step and density are [tree view: *Indentation, guides and density*](tree-view.md#indentation-guides-and-density).

**How**
- [strong] **Level, position and count on every row.** React Aria, MUI X and PatternFly set `aria-level`, `aria-posinset` and `aria-setsize` on each row; Atlassian sets `aria-level` ([React Aria useTableRow](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/table/useTableRow.ts), [MUI X useGridRowAriaAttributes](https://github.com/mui/mui-x/blob/master/packages/x-data-grid-pro/src/hooks/utils/useGridRowAriaAttributes.tsx), [PatternFly table examples](https://github.com/patternfly/patternfly-react/blob/main/packages/react-table/src/components/Table/examples/Table.md)). The APG's example gives root rows level 1 ([APG email inbox example](https://www.w3.org/WAI/ARIA/apg/patterns/treegrid/examples/treegrid-1/)).
- [moderate] **The indent comes from the level.** The treegrid's rows are siblings in one table, so code draws the indent from `aria-level`, not from nesting; React Aria exposes the level to the cell's render (source above).

**Cases**
- A treegrid five levels deep pushes the name column's text out of view → flatten the data, or start the deep levels collapsed.

**Accessibility**
- [required] 1.3.1: each row's depth is in `aria-level`, never in the indent alone ([APG treegrid](https://www.w3.org/WAI/ARIA/apg/patterns/treegrid/)).
- [required] 1.3.1: where not every row is in the DOM, `aria-rowcount` and `aria-rowindex` carry the totals and positions ([code accessibility: *Data grids*](../../code/accessibility.md#data-grids)).
- [required] `aria-level`, `aria-posinset`, `aria-setsize` and `aria-expanded` belong on a treegrid's rows only, never on a row of a `table` or `grid` ([WAI-ARIA 1.2 row](https://www.w3.org/TR/wai-aria-1.2/#row)). PatternFly warns that axe flags them on its tree table, "an intentional choice" ([PatternFly table examples](https://github.com/patternfly/patternfly-react/blob/main/packages/react-table/src/components/Table/examples/Table.md)).

**Build**
- [required] The indent is an inline-start padding from the level, so it mirrors in right-to-left pages (figma-standard rule 50 for the kit).

**Check**
- *Script:* could compare each first cell's inline start with its row's `aria-level`, and flag a row of a `table` or `grid` that carries `aria-level`.
- *Judgement:* at the deepest real level, is the first column's text still readable?

**Sources:** React Aria, MUI X, PatternFly and Atlassian as linked; the APG and WAI-ARIA 1.2.

## In Figma

**Layers**
- [required] A row is a horizontal auto layout of cells, each as wide as its column at every depth, so the indent grows inside the first cell and never shifts the columns (figma-standard rule 33); the indent, chevron and label layers keep their names in every variant (figma-standard rule 10).
- [moderate] A row holds cells; the first cell holds an indent, the chevron and the label. Atlassian's kit draws a table tree with `indentLevel` `0` to `3` and `isExpanded` on its cell (the Atlassian kit, read 2026-12-22). Carbon's kit draws its expandable row as a row with an `Expandable` and a `Selectable` axis ([Carbon TableRow.figma.ts](https://github.com/carbon-design-system/carbon/blob/main/packages/react/code-connect/DataTable/TableRow.figma.ts)).
- [required] The treegrid holds its rows in a slot, never as nested instances with text overrides (figma-standard rule 38).

**Properties**
- [required] Each cell's text is a text property (figma-standard rules 21 and 37).
- [required] An optional part's boolean sits directly above what fills it (figma-standard rules 5 and 21).
- [weak] **Depth** is a variant of the first cell, as Atlassian's `indentLevel` is; the tree view's kits draw it as a part or a variant ([tree view: *In Figma*](tree-view.md#in-figma)).

**Variants and states**
- [required] Open is a False/True `Open`, never a `State` value (figma-standard rule 57). Atlassian's kit names it `isExpanded`.
- [required] Parent and leaf are a variant of the first cell, so a leaf draws no chevron (figma-standard rule 1).
- [required] `Selected` is a True/False variant named with a bare word (figma-standard rules 1 and 21).
- [required] `State` runs `Rest → Focus → Hover → Press`, with `Disabled` its own axis before it (figma-standard rules 1, 3, 4 and 39).

**Tokens**
- [required] Every fill, stroke, padding, gap and radius is bound (figma-standard rules 24, 28 and 29), and the indent step binds a spacing token.
- [required] Each state binds its own state's tokens (figma-standard rule 48), and Selected differs from Rest by more than colour (figma-standard rule 61).

**Check**
- *Script*: figma-components-audit runs the rules cited above. The contract lists `Open`, `Selected` and depth, so a value code lacks shows in the parity report.
- *Judgement*: at its deepest level, does the first cell still fit its label?

**Sources.** The Atlassian kit, read 2026-12-22; Carbon's Code Connect file. Carbon's expandable row opens a detail row, not child rows ([disclosure: *Expandable table rows*](../patterns/disclosure.md#expandable-table-rows)).

## Alignment with code

**Structure**
- [strong] Code builds a treegrid from a table component with a tree column or tree data: React Aria's `Table` with a tree column, AG Grid's and MUI X's `treeData`, PatternFly's `Table` with `isTreeTable`. Atlassian ships `TableTree` with `Rows`, `Row` and `Cell` (sources above). The Figma row and cell sets mirror the row and the cell.
- [contested] **Data or markup.** AG Grid and MUI X take flat data with a path per row (MUI X `getTreeDataPath`); React Aria takes nested rows; PatternFly takes flat rows, each with its own `aria-level` (sources above).

**Mapping**
- [required] Each Figma property maps to one prop or attribute, recorded once (code-standard rules 9 and 10):

  | Figma | Code |
  |---|---|
  | `Open=True` | `aria-expanded="true"` on the row; Atlassian `isExpanded`, PatternFly `isExpanded`, React Aria `expandedKeys` |
  | Depth (`indentLevel`) | `aria-level` on the row; React Aria and MUI X compute it from depth, PatternFly takes it as a prop |
  | Parent or leaf | Atlassian `hasChildren`; React Aria and MUI X read it from the row's children |
  | `Selected=True` | `aria-selected="true"`; React Aria `selectedKeys`, AG Grid and MUI X row selection |
  | `State=Hover`, `Focus` | `:hover`, `:focus-visible`, set by the browser |

**States**
- [required] The browser sets hover and focus. Script sets open, selected and disabled as ARIA attributes, since a treegrid's row has no native state (WCAG 4.1.2).

**Differences**
- [required] `Open` is its own property where a kit folds it into `State` (figma-standard rule 57).
- [moderate] The depth variant has no code prop where code computes depth from nesting, as React Aria and MUI X do; a Figma row cannot know its depth (sources above).

**Check**
- *Script*: the component contract lists the row and cell sets beside the code's components and props (design-code-parity).
- *Judgement*: does the stylesheet read open and selected from the attributes the row sets?

**Sources.** React Aria, AG Grid, MUI X, PatternFly and Atlassian source as linked; figma-standard rule 57.

## In code

**Element**
- [strong] `role="treegrid"` on a native `table`, with `role="row"` and `role="gridcell"` written on `tr` and `td`. The APG's example: "The row role is not an implicit semantic for the tr element when in a treegrid" ([APG email inbox example](https://www.w3.org/WAI/ARIA/apg/patterns/treegrid/examples/treegrid-1/)).
- [moderate] A `gridcell` takes `aria-expanded` only for pivot tables. WAI-ARIA: "The main use case for providing this attribute on a gridcell is pivot table behavior" ([WAI-ARIA 1.2 gridcell](https://www.w3.org/TR/wai-aria-1.2/#gridcell)).
- [strong] A read-only cell in an editable treegrid carries `aria-readonly="true"`, a sorted column's header `aria-sort` ([APG treegrid](https://www.w3.org/WAI/ARIA/apg/patterns/treegrid/)).
- [required] Without script, every row is shown and every row's link or control reachable (code-standard rule 20).

**Props**
- [strong] Root: a name, the tree column or tree data, the open rows with a change handler, and selection. React Aria `treeColumn`, `expandedKeys`, `defaultExpandedKeys` and `onExpandedChange`; MUI X `treeData` and `getTreeDataPath`; AG Grid `treeData`; Atlassian `label`, `items` and `shouldExpandOnClick` (sources above).
- [moderate] Atlassian's `Row` takes `expandLabel` and `collapseLabel` for the chevron's name; PatternFly's rows take `toggleAriaLabel` (sources above).

**Check**
- *Script*: could assert `role="treegrid"` with a name, `role="row"` on every `tr`, `aria-level` on every row, and `aria-expanded` only on rows with children.
- *Judgement*: does every key in the APG's table do what it says?

**Sources.** WAI-ARIA 1.2 and the APG; React Aria, AG Grid, MUI X, PatternFly, Atlassian and Carbon source and docs as linked; Roselli.
