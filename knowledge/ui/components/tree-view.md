# Tree view

A tree view shows a hierarchy of items whose parents open and close in place: files and folders, symbols in code, nested categories. This page owns the tree view as a component, in design, in Figma and in code: its parts, opening and closing, selection and the current item, actions in a row, children that load late, and indentation and density. What spans components stays elsewhere: a site's or product's navigation is [sidebars: *Nesting and expandable groups*](../patterns/sidebars.md#nesting-and-expandable-groups); content shown and hidden under headings is [accordion](accordion.md) and [disclosure](../patterns/disclosure.md); a hierarchy of rows with columns is [disclosure: *Expandable table rows*](../patterns/disclosure.md#expandable-table-rows) and [data grid](../patterns/data-grid.md); choosing one or many from a flat list is [selection](../patterns/selection.md). The keyboard model and the roles are [code accessibility: *Composite widgets and roving tabindex*](../../code/accessibility.md#composite-widgets-and-roving-tabindex), which this page applies.

```kb-facts
{
  "kind": "tree-view",
  "parts": [
    { "part": "tree", "element": "ul", "role": "tree", "name": ["aria-labelledby", "aria-label"], "aria": ["aria-multiselectable", "aria-activedescendant", "aria-describedby"], "pseudo": [":focus-within"], "keys": ["ArrowUp", "ArrowDown", "Home", "End", "Printable", "*", "Shift+ArrowUp", "Shift+ArrowDown", "Shift+Space", "Control+Shift+Home", "Control+Shift+End", "Control+A"], "focus": ["roving", "active-descendant"] },
    { "part": "item", "element": "li", "role": "treeitem", "name": ["content", "aria-labelledby", "aria-label"], "aria": ["aria-expanded", "aria-selected", "aria-checked", "aria-current", "aria-disabled", "aria-level", "aria-setsize", "aria-posinset", "aria-describedby"], "pseudo": [":hover", ":focus-visible"], "keys": ["ArrowRight", "ArrowLeft", "Enter", "Space"], "focus": ["roving"] },
    { "part": "group", "element": "ul", "role": "group", "name": ["aria-labelledby"], "aria": [], "pseudo": [], "keys": [], "focus": [] }
  ],
  "sources": ["https://www.w3.org/WAI/ARIA/apg/patterns/treeview/", "https://www.w3.org/TR/wai-aria-1.2/#tree", "https://www.w3.org/TR/wai-aria-1.2/#treeitem", "https://www.w3.org/TR/wai-aria-1.2/#group", "https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Selectors/:focus-visible"]
}
```

## Overview

**Use when / don't use**
- [strong] Use a tree for a hierarchy more than one level deep that people browse and act on in place. Carbon: "To organize large amounts of information that can nest within multiple levels" ([Carbon tree view](https://carbondesignsystem.com/components/tree-view/usage/)). Fluent: "a hierarchical view of nested data" ([Fluent 2 tree](https://fluent2.microsoft.design/components/web/react/core/tree/usage)). Primer: a repository's files or a codebase's symbols ([Primer tree view](https://primer.style/product/components/tree-view/guidelines/)).
- [strong] Don't use a tree to show and hide content or page sections. Carbon and Fluent send that to the accordion ([Carbon](https://carbondesignsystem.com/components/tree-view/usage/), [Fluent 2](https://fluent2.microsoft.design/components/web/react/core/tree/usage)); Primer: "Don't use a TreeView for expanding and collapsing sections of content" ([Primer](https://primer.style/product/components/tree-view/guidelines/)).
- [moderate] Don't use a tree as a product's or a site's main navigation. Carbon says not "As the primary navigation in a product's UI" ([Carbon](https://carbondesignsystem.com/components/tree-view/usage/)); Primer says it is not "meant for site navigation like a NavList" ([Primer](https://primer.style/product/components/tree-view/guidelines/)). [Sidebars](../patterns/sidebars.md#nesting-and-expandable-groups) owns that case.
- [contested] One level of nesting: Carbon sends it to an accordion or data table, and PatternFly asks for "more than 2 levels" ([PatternFly tree view](https://www.patternfly.org/components/tree-view/design-guidelines)). Fluent sets no floor.
- [weak] Don't use a tree to pick one item from a small set; PatternFly alone says so ([PatternFly](https://www.patternfly.org/components/tree-view/design-guidelines)).

**Anatomy**
- [strong] A labelled container of items. A parent item (a branch) holds a chevron that opens and closes it; an end item (a leaf) holds none. Each item has a label and may hold a leading icon. Carbon names branch node, leaf node, caret and node icon ([Carbon](https://carbondesignsystem.com/components/tree-view/usage/)); Fluent names branches and leaves ([Fluent 2](https://fluent2.microsoft.design/components/web/react/core/tree/usage)); Primer the chevron and nesting lines ([Primer](https://primer.style/product/components/tree-view/guidelines/)).
- [moderate] Optional parts past those: a trailing visual or badge (Primer `trailingVisual`, Fluent badges, PatternFly `hasBadges`), a second line (Cloudscape `secondaryContent`), a checkbox (Fluent, PatternFly), and row actions ([Cloudscape interfaces](https://github.com/cloudscape-design/components/blob/main/src/tree-view/interfaces.ts), [PatternFly TreeView source](https://github.com/patternfly/patternfly-react/blob/main/packages/react-core/src/components/TreeView/TreeView.tsx)).
- [required] The tree has a name: `aria-labelledby` where a visible heading exists, else `aria-label` ([APG treeview](https://www.w3.org/WAI/ARIA/apg/patterns/treeview/); WCAG 4.1.2).
- [required] Focus shows on the item that holds it (WCAG 2.4.7; figma-standard rule 39).

## Expanding and collapsing

**Use when / don't use**
- [strong] Every parent opens and closes in place; a leaf never carries an open state ([APG treeview](https://www.w3.org/WAI/ARIA/apg/patterns/treeview/): "End nodes do not have the aria-expanded attribute"). Carbon, Fluent and Primer render `aria-expanded` on parents only (sources below).

**How**
- [moderate] **The chevron toggles; the row does the item's job.** Primer: "Clicking the chevron only expands or collapses the node"; an `onSelect` on the item replaces the row's default toggle ([Primer guidelines](https://primer.style/product/components/tree-view/guidelines/), [Primer TreeView source](https://github.com/primer/react/blob/main/packages/react/src/TreeView/TreeView.tsx)). Carbon's caret has its own click handler, and a click on the row selects ([Carbon TreeNode source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/TreeView/TreeNode.tsx)).
- [weak] **Open state is kept.** Primer caches each item's open state, so a remounted branch comes back as it was. It opens the path to the current item by default ([Primer TreeView source](https://github.com/primer/react/blob/main/packages/react/src/TreeView/TreeView.tsx)).
- [moderate] **Expand all.** The APG makes `*` open every sibling of the focused item, as an option ([APG treeview](https://www.w3.org/WAI/ARIA/apg/patterns/treeview/)). EUI and PatternFly offer an open-everything default, `expandByDefault` and `defaultAllExpanded` ([EUI tree_view source](https://github.com/elastic/eui/blob/main/packages/eui/src/components/tree_view/tree_view.tsx), [PatternFly TreeView source](https://github.com/patternfly/patternfly-react/blob/main/packages/react-core/src/components/TreeView/TreeView.tsx)).

**Cases**
- A file tree closes every folder when the page re-renders → keep each item's open state by its id, as Primer does.
- A leaf shows a disabled chevron → drop it; a leaf has no open state to show.
- Clicking a folder's name opens the folder and also opens its first file → let the row do one thing; the chevron toggles.

**Accessibility**
- [required] 4.1.2: each parent exposes its open state as `aria-expanded`, and a leaf carries none ([APG treeview](https://www.w3.org/WAI/ARIA/apg/patterns/treeview/)).
- [required] 2.1.1: Right opens a closed parent and Left closes an open one, from the keyboard alone ([APG treeview](https://www.w3.org/WAI/ARIA/apg/patterns/treeview/)).

**Build**
- [required] Nested `ul` with `role="tree"`, `role="treeitem"` on each `li`, and `role="group"` on each child list ([WAI-ARIA 1.2 treeitem](https://www.w3.org/TR/wai-aria-1.2/#treeitem); [code accessibility: *Composite widgets and roving tabindex*](../../code/accessibility.md#composite-widgets-and-roving-tabindex)).
- [required] A closed group is `hidden`, so its items leave the accessibility tree and the arrow-key walk (code-standard rule 17).
- [required] Without script, every group is open and every item reachable (code-standard rule 20).

**Check**
- *Script:* could assert that every `treeitem` with `aria-expanded` owns a `group`, that none without one carries it, and that a closed group is `hidden`.
- *Judgement:* after a re-render, do the branches a person opened stay open?

**Sources:** the APG and WAI-ARIA 1.2; Primer, Carbon, EUI and PatternFly as linked.

## Selection and the current item

**Use when / don't use**
- [strong] A tree is a selection widget. WAI-ARIA defines `tree` as "A widget that allows the user to select one or more items from a hierarchically organized collection" ([WAI-ARIA 1.2 tree](https://www.w3.org/TR/wai-aria-1.2/#tree)). PatternFly: "Selecting is the main use case" ([PatternFly](https://www.patternfly.org/components/tree-view/design-guidelines)).
- [contested] What selection means differs. Carbon selects one item, or several with Ctrl or Cmd under `multiselect`. Fluent's `single` mode draws radio buttons and `multiselect` checkboxes. Primer and Cloudscape offer no selection prop, only a current item ([Carbon TreeView source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/TreeView/TreeView.tsx), [Fluent Tree types](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-tree/library/src/components/Tree/Tree.types.ts), [Cloudscape interfaces](https://github.com/cloudscape-design/components/blob/main/src/tree-view/interfaces.ts)).

**How**
- [moderate] **Current is not selected.** The item whose content is shown is marked `aria-current`: Carbon's `active` and Primer's `current` both set it ([Carbon TreeNode source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/TreeView/TreeNode.tsx), [Primer TreeView source](https://github.com/primer/react/blob/main/packages/react/src/TreeView/TreeView.tsx)). Carbon's kit draws `Active` and `Selected` as separate states (the Carbon kit, read 2026-12-22).
- [strong] **Selection state is one attribute.** Use `aria-selected` or `aria-checked`, not both. The APG names a common convention: `aria-selected` for single selection, `aria-checked` for multiple ([APG treeview](https://www.w3.org/WAI/ARIA/apg/patterns/treeview/)). Fluent and PatternFly set `aria-checked` with checkboxes, else `aria-selected` ([Fluent useTreeItem](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-tree/library/src/components/TreeItem/useTreeItem.tsx), [PatternFly TreeViewListItem](https://github.com/patternfly/patternfly-react/blob/main/packages/react-core/src/components/TreeView/TreeViewListItem.tsx)).
- [contested] **A parent and its children.** Fluent: "Selecting a parent item also selects all of its children"; a deselected child leaves the parent mixed ([Fluent 2](https://fluent2.microsoft.design/components/web/react/core/tree/usage)). MUI X leaves propagation off by default, behind `selectionPropagation` ([MUI X selection](https://mui.com/x/react-tree-view/rich-tree-view/selection/)). Carbon shows a selected child's state on its collapsed parent ([Carbon](https://carbondesignsystem.com/components/tree-view/usage/)).
- [moderate] **Select all.** The APG offers Ctrl+A in its recommended model ([APG treeview](https://www.w3.org/WAI/ARIA/apg/patterns/treeview/)), and Carbon implements it ([Carbon TreeView source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/TreeView/TreeView.tsx)). The visible control is [selection: *Select all and clear all*](../patterns/selection.md#select-all-and-clear-all).

**Cases**
- A file tree marks the open file only by a background tint → also set `aria-current` and add a second cue (figma-standard rule 61).
- A tree with checkboxes also sets `aria-selected` on the focused row → keep one attribute.
- Selecting a folder silently selects 400 files below it → say how many are selected, or leave propagation off, MUI X's default.

**Accessibility**
- [required] 4.1.2 and 1.4.1: selection and the current item are exposed by attribute, never by colour alone. A multi-select tree sets `aria-multiselectable="true"` on the `tree` ([APG treeview](https://www.w3.org/WAI/ARIA/apg/patterns/treeview/)).
- [strong] Selection follows focus only in a single-select tree; the APG warns that it can seriously hurt in some cases ([APG treeview](https://www.w3.org/WAI/ARIA/apg/patterns/treeview/)). Primer sets `aria-selected` from focus while `aria-current` marks the open item ([Primer TreeView source](https://github.com/primer/react/blob/main/packages/react/src/TreeView/TreeView.tsx)).

**Build**
- [required] Selected is styled from `[aria-selected="true"]` or `[aria-checked="true"]`, current from `[aria-current]`, so look and state are one fact (code-standard rules 6 and 9).
- [strong] Multiple selection follows the APG's recommended keys: Space toggles, Shift with Up or Down extends, Ctrl+A selects all ([APG treeview](https://www.w3.org/WAI/ARIA/apg/patterns/treeview/)). Its other optional keys select a range: Shift+Space from the last pick, Ctrl+Shift+Home up to the first node, Ctrl+Shift+End down to the last. Carbon implements Ctrl+A and Shift with Home or End (source above).

**Check**
- *Script:* could flag a `treeitem` with both `aria-selected` and `aria-checked`, and a tree with two `aria-selected="true"` items and no `aria-multiselectable`.
- *Judgement:* with colour removed, can a person tell the current item from the selected ones?

**Sources:** the APG and WAI-ARIA 1.2; Carbon, Primer, Fluent, PatternFly, Cloudscape and MUI X as linked. Systems split on what selection means, so two items are contested.

## Actions in a row

**Use when / don't use**
- [contested] Primer (a leading action and `secondaryActions`), Fluent (quick actions), Cloudscape (`actions`) and React Spectrum (an action menu) put actions in the row. Fluent calls them "an unexpected pattern according to WAI-ARIA" ([Fluent 2](https://fluent2.microsoft.design/components/web/react/core/tree/usage)). WAI-ARIA defines a `treeitem` as "An option item of a tree" ([WAI-ARIA 1.2](https://www.w3.org/TR/wai-aria-1.2/#treeitem)).

**How**
- [moderate] **Few actions, one kind.** Fluent: "Limit the number of quick actions to one or two at the most". PatternFly: "We recommend using 1 type of action across the whole tree" ([Fluent 2](https://fluent2.microsoft.design/components/web/react/core/tree/usage), [PatternFly](https://www.patternfly.org/components/tree-view/design-guidelines)).
- [moderate] **Every row action has a second route.** Fluent asks for "an alternate method, such as a toolbar or menu" ([Fluent 2](https://fluent2.microsoft.design/components/web/react/core/tree/usage)). Primer keeps nodes free of interactive elements "besides the chevron", a leading action excepted ([Primer guidelines](https://primer.style/product/components/tree-view/guidelines/)).
- [moderate] **Rows that carry several controls change the role.** Cloudscape's `ariaRole="list"` renders nested lists with toggles and actions in the tab order. React Aria renders a single-column `treegrid` ([Cloudscape interfaces](https://github.com/cloudscape-design/components/blob/main/src/tree-view/interfaces.ts), [React Aria useTree](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/tree/useTree.ts)). [Code accessibility](../../code/accessibility.md#composite-widgets-and-roving-tabindex) says when each fits.

**Cases**
- Each folder row has rename, delete and "more" buttons inside a `treeitem` → keep one action per row and a toolbar for the rest. Or move to nested lists or a treegrid.
- Quick actions show only on hover → show them on focus too, and offer them in the toolbar (WCAG 2.1.1).

**Accessibility**
- [required] 2.1.1: every row action is reachable from the keyboard, inside the tree or through another route.
- [required] An icon-only action has its own name (code-standard rule 18).

**Build**
- [moderate] A row with one action keeps `role="tree"`; a row with several takes nested lists of buttons or a `treegrid` ([code accessibility: *Composite widgets and roving tabindex*](../../code/accessibility.md#composite-widgets-and-roving-tabindex); Cloudscape and React Aria as above).

**Check**
- *Script:* could flag a `treeitem` that holds more than one focusable descendant.
- *Judgement:* can every action be done without a pointer?

**Sources:** Primer, Fluent, Cloudscape, PatternFly and React Aria as linked; WAI-ARIA 1.2 for `treeitem`.

## Loading children

**Use when / don't use**
- [moderate] Load a branch's children when it opens, where the whole tree is too large to send. Primer's `SubTree` takes a `state` of `initial`, `loading`, `done` or `error` ([Primer TreeView source](https://github.com/primer/react/blob/main/packages/react/src/TreeView/TreeView.tsx)). React Aria ships a `TreeLoadMoreItem` ([React Aria Tree source](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria-components/src/Tree.tsx)).

**How**
- [weak] **Loading shows in place.** Primer renders as many skeleton items as `count` expects. It announces `content loaded` or `is empty` when loading ends (source above).
- [weak] **An error sits outside the tree.** Primer: "The error message cannot appear in the TreeView because it is not semantically a node in the tree". It opens a dialog and returns focus to the collapsed parent ([Primer guidelines](https://primer.style/product/components/tree-view/guidelines/)).

**Cases**
- A folder opens, shows nothing for two seconds, then fills → show placeholders under it from the moment it opens.
- A failed load leaves an "Error" row inside the tree → move the message out, and put focus back on the parent.

**Accessibility**
- [required] 4.1.3: the end of a load is announced without moving focus ([code accessibility: *Live regions and status messages*](../../code/accessibility.md#live-regions-and-status-messages)).
- [required] 1.3.1: where not every item is in the DOM, each item carries `aria-level`, `aria-setsize` and `aria-posinset` ([APG treeview](https://www.w3.org/WAI/ARIA/apg/patterns/treeview/)). Fluent's flat tree warns when the last two are missing ([Fluent useTreeItem](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-tree/library/src/components/TreeItem/useTreeItem.tsx)).

**Build**
- [required] The announcement goes through a status region present before it fills, as Primer's `AriaStatus` is (WCAG 4.1.3).

**Check**
- *Script:* could assert that items rendered from a windowed or flat list carry `aria-level`, `aria-setsize` and `aria-posinset`.
- *Judgement:* when a load fails, does focus land where the person can retry?

**Sources:** Primer source and guidelines; React Aria and Fluent source; the APG.

## Indentation, guides and density

**Use when / don't use**
- [strong] Indent each level so depth reads at a glance, and add guide lines where trees run deep. Primer draws nesting level lines; PatternFly has `hasGuides`; Cloudscape has `connectorLines="vertical"` ([Primer](https://primer.style/product/components/tree-view/guidelines/), [PatternFly TreeView source](https://github.com/patternfly/patternfly-react/blob/main/packages/react-core/src/components/TreeView/TreeView.tsx), [Cloudscape interfaces](https://github.com/cloudscape-design/components/blob/main/src/tree-view/interfaces.ts)). [Visual](../design/visual.md) holds that an indent means hierarchy.

**How**
- [contested] **The step.** Primer indents half its toggle width per level, 8px at its 16px toggle ([Primer TreeView CSS](https://github.com/primer/react/blob/main/packages/react/src/TreeView/TreeView.module.css)). Fluent indents 24px at medium and 12px at small ([Fluent 2](https://fluent2.microsoft.design/components/web/react/core/tree/usage)). Carbon computes padding from depth in rem ([Carbon TreeNode source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/TreeView/TreeNode.tsx)).
- [strong] **Two or more densities.** Carbon ships `sm` at 32px and `xs` at 24px; Fluent `medium` and `small`; EUI `default` and `compressed`; Spectrum CSS small, medium and large ([Carbon treeview styles](https://github.com/carbon-design-system/carbon/blob/main/packages/styles/scss/components/treeview/_treeview.scss), [Fluent Tree types](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-tree/library/src/components/Tree/Tree.types.ts), [EUI tree_view source](https://github.com/elastic/eui/blob/main/packages/eui/src/components/tree_view/tree_view.tsx), [Spectrum CSS tree view](https://github.com/adobe/spectrum-css/blob/main/components/treeview/index.css)). Carbon ([Carbon tree view usage](https://carbondesignsystem.com/components/tree-view/usage/)): "If you have a tree structure with complex nesting levels, use the extra small node size".
- [weak] **Touch.** Primer raises its item to 2.75rem under `pointer: coarse` (CSS above). Whether item heights read the height scale is [tokens: *Height tokens*](../../code/tokens.md#height-tokens).
- [moderate] **One line, full label reachable.** Primer truncates by default and allows wrapping where the whole label must show. Carbon truncates with an ellipsis and a browser tooltip ([Primer](https://primer.style/product/components/tree-view/guidelines/), [Carbon](https://carbondesignsystem.com/components/tree-view/usage/)).
- [moderate] **Icons on every item or none.** Carbon ([usage](https://carbondesignsystem.com/components/tree-view/usage/)): "there is an icon present for every node". Primer ([guidelines](https://primer.style/product/components/tree-view/guidelines/)): "Either all nodes have leading visuals, or no nodes have leading visuals".

**Cases**
- A tree six levels deep at 24px a level leaves labels no room → take the smaller step and density, with guide lines.
- Some folders have icons and some do not → give every item one, or none.

**Accessibility**
- [required] 1.3.1: depth is in the structure, by nesting or `aria-level`, never in the indent alone.
- [required] 2.5.8: the chevron, as a pointer target, meets the target size or its spacing exception (figma-standard rule 26).

**Build**
- [moderate] The indent comes from depth, not a class per level. Primer sets a `--level` custom property per item; Carbon computes padding from its depth (sources above).
- [required] The indent mirrors in right-to-left pages through logical properties, as Carbon's `padding-inline-start` does (figma-standard rule 50 for the kit).

**Check**
- *Script:* could compare each item's inline start with its `aria-level` and flag a level whose step differs.
- *Judgement:* at the deepest real level, is the label still readable?

**Sources:** Primer, Fluent, Carbon, EUI, PatternFly, Cloudscape and Spectrum CSS as linked. The step differs by system, so it is contested.

## In Figma

**Layers**
- [required] Auto layout throughout (figma-standard rule 33), and each layer named for its role, the same in every variant (figma-standard rule 10).
- [strong] An item holds, in order, an indent, the chevron, an optional checkbox, an optional leading icon, the label and a trailing part. Primer's kit names `_Level`, `leadingAction`, `node` (chevron, `leadingVisual`, `Label`) and `trailingIcon`. Fluent's names `Chevron`, `Checkbox`, `Start content` and `Badge container`. Cloudscape's names `Indent`, `Main content` and `Icon button` (the Primer, Fluent 2 and Cloudscape kits, read 2026-12-22).
- [contested] **Depth.** Carbon draws a `_Tree view spacer` part, `Level 1` to `Level 4`. Primer draws `_Level`, `0` to `10`; Elastic an indentation part, `1` to `4`. Cloudscape sets an `Indent` variant `0` to `5` on the item. PatternFly toggles `Lvl 1 Indent` to `Lvl 4 Indent` booleans (the Carbon, Primer, Elastic, Cloudscape and PatternFly kits, read 2026-12-22).
- [required] The tree holds its items in a slot, never as nested instances with text overrides (figma-standard rule 38). Items have variants, and an override is dropped when one switches. Carbon's Code Connect notes its kit "doesn't nest TreeNodes accurately" ([Carbon TreeView.figma.ts](https://github.com/carbon-design-system/carbon/blob/main/packages/react/code-connect/TreeView/TreeView.figma.ts)).

**Properties**
- [required] The label is a text property (figma-standard rules 21 and 37). Carbon's kit names it `Node text`, Fluent's `Primary text`.
- [required] An optional part's boolean sits directly above what fills it, `Show icon` above `Icon` (figma-standard rules 5 and 21). Primer's kit pairs `leadingVisual?` with `leadingVisual`.
- [contested] **Branch or leaf.** Carbon draws a `Node` axis (`Branch`, `Leaf`), Fluent `Leaf node`, PatternFly `Expandable`. Primer draws two parts, `_/Parent` and `_/Item` (the four kits, read 2026-12-22).

**Variants and states**
- [required] Open is a False/True `Open`, never a `State` value (figma-standard rule 57). Carbon's kit draws `Open`, Primer's `expanded`, Elastic's `Is expanded`. PatternFly's folds it into `State` as `Expanded - Not Selected`.
- [required] `Selected` is a True/False variant named with a bare word (figma-standard rules 1 and 21). Carbon and Fluent fold it into `State` as `Selected` and `Selected + Hover` (the Carbon and Fluent 2 kits, read 2026-12-22).
- [required] `State` runs `Rest → Focus → Hover → Press`, with `Disabled` its own axis before it (figma-standard rules 1, 3, 4 and 39). Carbon and Fluent carry `Disabled` as a `State` value.
- [moderate] `Size` where the code has sizes (figma-standard rule 6). Carbon's kit draws `Small` and `Extra small`, Fluent's `Small` and `Medium`, Elastic's `Display` (`Default`, `Compressed`).

**Tokens**
- [required] Every fill, stroke, padding, gap and radius is bound (figma-standard rules 24, 28 and 29). Primer binds the leading visual to a component token, `treeViewItem/leadingVisual/iconColor/rest`. Cloudscape binds its connector to `border/tree-view/connector` (the Primer and Cloudscape kits, read 2026-12-22).
- [required] Each state binds its own state's tokens (figma-standard rule 48), and Selected differs from Rest by more than colour (figma-standard rule 61). A tree's own tokens, as Primer's and Cloudscape's are, follow figma-standard rule 49.

**Check**
- *Script*: figma-components-audit runs the rules cited above. The contract lists `Open`, `Selected`, `Size` and depth, so a value code lacks shows in the parity report.
- *Judgement*: placed at its deepest level with guides on, does the item still fit its label?

**Sources.** The Carbon, Primer, Fluent 2, PatternFly, Elastic and Cloudscape kits, read 2026-12-22; Carbon's Code Connect file. The Atlassian kit draws a table tree instead, with `indentLevel` `0` to `3` and `isExpanded` on its cell (the Atlassian kit, read 2026-12-22). The Material 3, Codex and USWDS kits have no tree page.

## Alignment with code

**Structure**
- [strong] Code splits a root from an item that nests. Carbon has `TreeView` and `TreeNode`; Primer `TreeView`, `TreeView.Item` and `TreeView.SubTree`; Fluent `Tree` and `TreeItem`; React Aria `Tree` and `TreeItem` (sources linked above). The Figma tree and item sets mirror the root and the item.
- [contested] **Data or markup.** Cloudscape, PatternFly and EUI take an `items` array. Carbon, Primer, Fluent and React Aria take nested children ([Cloudscape interfaces](https://github.com/cloudscape-design/components/blob/main/src/tree-view/interfaces.ts), [PatternFly TreeView source](https://github.com/patternfly/patternfly-react/blob/main/packages/react-core/src/components/TreeView/TreeView.tsx)).

**Mapping**
- [required] Each Figma property maps to one prop or attribute, recorded once (code-standard rules 9 and 10):

  | Figma | Code |
  |---|---|
  | `Open=True` | `aria-expanded="true"`; Primer `expanded`, Carbon `isExpanded`, Fluent `open` |
  | `Selected=True` | `aria-selected="true"`, or `aria-checked="true"` with checkboxes |
  | Carbon's `State=Active` | `aria-current`; Primer `current`, Carbon `active` on the root |
  | `Disabled=True` | `aria-disabled="true"`; Carbon `disabled`, React Aria `isDisabled` |
  | `State=Hover`, `Focus` | `:hover`, `:focus-visible`, set by the browser |
  | `Size` | `size` on the root |
  | Depth (spacer or `Indent`) | depth from nesting, or `aria-level` in a flat tree |
  | `Label`, `Show icon`, `Icon` | the item's content and its leading visual |

**States**
- [required] The browser sets hover and focus. Script sets open, selected, current and disabled as ARIA attributes, since a `treeitem` has no native state (WCAG 4.1.2).
- [moderate] Size sits on the root, not the item, in Carbon, Fluent and EUI, so one tree never mixes sizes (sources above).

**Differences**
- [required] `Open` and `Selected` are their own properties where Carbon, Fluent and PatternFly fold them into `State` (figma-standard rules 1 and 57).
- [moderate] The depth part has no code component: code computes the indent from nesting. Carbon, Primer, Elastic and Cloudscape still draw it, since a Figma item cannot know its depth (the kits, read 2026-12-22).

**Check**
- *Script*: the component contract lists both sets beside the code's components and props (design-code-parity).
- *Judgement*: does the stylesheet read open, selected and current from the attributes the item sets?

**Sources.** Carbon, Primer, Fluent, React Aria, PatternFly, Cloudscape and EUI source as linked; figma-standard rules 1 and 57.

## In code

**Element**
- [contested] Three structures ship. Carbon, Primer, Fluent, PatternFly and Cloudscape (by default) render `role="tree"` with `treeitem`s. React Aria renders a single-column `role="treegrid"` ([React Aria useTree](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/tree/useTree.ts)). EUI renders nested `role="list"` with `aria-expanded` buttons, and Cloudscape offers that as `ariaRole="list"` ([EUI tree_view source](https://github.com/elastic/eui/blob/main/packages/eui/src/components/tree_view/tree_view.tsx)).
- [required] HTML has no tree element. A `treeitem` sits in a `tree` or a `group` ([WAI-ARIA 1.2 treeitem](https://www.w3.org/TR/wai-aria-1.2/#treeitem)).
- [strong] One tab stop, by a roving `tabindex` or `aria-activedescendant` ([APG treeview](https://www.w3.org/WAI/ARIA/apg/patterns/treeview/)). Carbon and Primer use a roving `tabindex` (sources above).
- [strong] Type-ahead moves focus to the next item that starts with the typed character. The APG recommends it for all trees, "especially for trees with more than 7 root nodes" ([APG treeview](https://www.w3.org/WAI/ARIA/apg/patterns/treeview/)). Primer ships it ([Primer TreeView source](https://github.com/primer/react/blob/main/packages/react/src/TreeView/TreeView.tsx)).

**Props**
- [strong] Root: a name (`aria-label` or `aria-labelledby`), `size`, and selection (`multiselect` or `selectionMode`, with a change handler). Item: an id, its label, an open state with a change handler, `disabled`, a leading visual, and children (Carbon, Primer, Fluent and React Aria, sources above).
- [weak] Primer adds `flat` (no indent) and `truncate`; Cloudscape adds `connectorLines` and `secondaryContent` (sources above).

**Check**
- *Script*: could load the tree headless, press Right on a closed parent, and assert that `aria-expanded` turned true and that one item has `tabindex="0"`.
- *Judgement*: does every key in the APG's table do what it says?

**Sources.** WAI-ARIA 1.2 and the APG; Carbon, Primer, Fluent, React Aria, PatternFly, MUI X, Cloudscape and EUI source and docs as linked.
