# Window splitter

A window splitter is a movable line between two panes that sets how much room each takes. Examples are a file tree beside an editor, or a drawer beside the page. This page owns the splitter as a component, in design, in Figma and in code. It covers the role and value, the keys and pointer moves, collapse from the handle, and the handle's size and states. What spans components stays elsewhere. Whether a sidebar should be resizable at all, its widths and its remembered width are [sidebars: *Resizable and sticky sidebars*](../patterns/sidebars.md#resizable-and-sticky-sidebars); the regions of a tool's window are [sidebars: *Showing and hiding panels in a tool layout*](../patterns/sidebars.md#showing-and-hiding-panels-in-a-tool-layout). A resizable table column is [data grid: *Column management*](../patterns/data-grid.md#column-management). A static line between groups is [divider](divider.md). Related: [slider](slider.md), [drawer](drawer.md).

```kb-facts
{
  "kind": "window-splitter",
  "parts": [
    { "part": "splitter", "element": "div", "role": "separator", "name": ["aria-labelledby", "aria-label"], "aria": ["aria-valuenow", "aria-valuemin", "aria-valuemax", "aria-valuetext", "aria-orientation", "aria-controls"], "pseudo": [":hover", ":active", ":focus-visible"], "keys": ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Enter", "Home", "End"], "focus": ["self"] }
  ],
  "sources": ["https://www.w3.org/WAI/ARIA/apg/patterns/windowsplitter/", "https://www.w3.org/TR/wai-aria-1.2/#separator", "https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Selectors/:focus-visible"]
}
```

## Overview

**Use when / don't use**
- [strong] Use between two panes whose best sizes differ by reader and by task. Primer's `PageLayout` pane takes `resizable` ([Primer PageLayout source](https://raw.githubusercontent.com/primer/react/main/packages/react/src/PageLayout/PageLayout.tsx)); PatternFly's drawer takes `isResizable` ([PatternFly DrawerPanelContent](https://raw.githubusercontent.com/patternfly/patternfly-react/main/packages/react-core/src/components/Drawer/DrawerPanelContent.tsx)); Elastic ships `EuiResizableContainer` ([EUI resizable_container](https://raw.githubusercontent.com/elastic/eui/main/packages/eui/src/components/resizable_container/resizable_container.tsx)).
- [moderate] Don't use it to show and hide a pane; a toggle on the window's chrome does that ([sidebars: *Showing and hiding panels in a tool layout*](../patterns/sidebars.md#showing-and-hiding-panels-in-a-tool-layout)). Collapse from the handle is an extra (*Resizing by keyboard and pointer*).
- [required] A line that only parts content takes no focus and is a [divider](divider.md); a focusable separator is a widget and owes a value (WAI-ARIA 1.2 [separator](https://www.w3.org/TR/wai-aria-1.2/#separator)).

**Anatomy**
- [strong] Two panes and a handle between them. The handle is a thin visible line inside a wider hit area: Primer, Atlassian, PatternFly, Elastic and shadcn draw it so (*Handle size and states*).
- [moderate] The pane whose size the value measures is the primary pane; the APG names it so, and it is not the more important pane ([APG window splitter](https://www.w3.org/WAI/ARIA/apg/patterns/windowsplitter/)). PatternFly points `aria-controls` at its drawer panel ([PatternFly DrawerPanelContent](https://raw.githubusercontent.com/patternfly/patternfly-react/main/packages/react-core/src/components/Drawer/DrawerPanelContent.tsx)).
- [weak] An optional grip on the line: shadcn's `withHandle` ([shadcn resizable](https://raw.githubusercontent.com/shadcn-ui/ui/main/apps/v4/registry/new-york-v4/ui/resizable.tsx)); Elastic's `indicator` is `handle` or `border` ([EUI resizable_button](https://raw.githubusercontent.com/elastic/eui/main/packages/eui/src/components/resizable_container/resizable_button.tsx)).

## Resizing by keyboard and pointer

**Use when / don't use**
- [weak] A variable splitter moves to any point in a range; a fixed one toggles between two positions and omits the arrow keys ([APG window splitter](https://www.w3.org/WAI/ARIA/apg/patterns/windowsplitter/)). No system checked ships a fixed one.

**How**
- [strong] Arrow keys along the axis move the splitter: Left and Right on a vertical line, Up and Down on a horizontal one. Primer, PatternFly, Elastic, Cloudscape, Atlassian and react-resizable-panels all handle them (Build).
- [contested] **Step size.** Primer moves 3px (`ARROW_KEY_STEP`, [Primer usePaneWidth](https://raw.githubusercontent.com/primer/react/main/packages/react/src/PageLayout/usePaneWidth.ts)); PatternFly 5 (`increment`, [PatternFly DrawerPanelContent](https://raw.githubusercontent.com/patternfly/patternfly-react/main/packages/react-core/src/components/Drawer/DrawerPanelContent.tsx)); Elastic 10px ([EUI resizable helpers](https://raw.githubusercontent.com/elastic/eui/main/packages/eui/src/components/resizable_container/helpers.ts)); Cloudscape 10, and 60 with Page Up and Down ([Cloudscape keyboard events](https://unpkg.com/@cloudscape-design/components@3.0.1441/app-layout/utils/use-keyboard-events.js)); Atlassian's range input steps 20 ([Atlassian panel splitter](https://unpkg.com/@atlaskit/navigation-system@12.3.4/dist/es2019/ui/page-layout/panel-splitter/panel-splitter.js)). react-resizable-panels moves to the next snap size ([react-resizable-panels key handler](https://raw.githubusercontent.com/bvaughn/react-resizable-panels/main/lib/global/event-handlers/onDocumentKeyDown.ts)). This page follows Elastic and Cloudscape: a 10px step, with a larger one on Page Up and Down, or the next snap size where the pane has snap points. Primer's 3px takes a hundred presses to cross a 300px pane; 10px is the step two systems share and a reader sees move.
- [contested] **Home and End.** The APG makes them optional: Home gives the primary pane its smallest size, End its largest. Cloudscape's Home goes to the panel's maximum and End to 0 ([Cloudscape keyboard events](https://unpkg.com/@cloudscape-design/components@3.0.1441/app-layout/utils/use-keyboard-events.js)). Atlassian and react-resizable-panels handle both; Primer, PatternFly and Elastic neither. This page follows the APG: Home to the primary pane's minimum, End to its maximum. Atlassian's handler sends Home to its minimum and End to its maximum as the APG does (source above); Cloudscape alone inverts them, and offering the keys costs a reader nothing where three systems omit them.
- [weak] **Enter collapses and restores** the primary pane in the APG, and react-resizable-panels follows it ([react-resizable-panels key handler](https://raw.githubusercontent.com/bvaughn/react-resizable-panels/main/lib/global/event-handlers/onDocumentKeyDown.ts)). PatternFly's Enter and Escape end a keyboard resize instead.
- [weak] **F6** cycles focus through the window's panes, optional in the APG ([APG window splitter](https://www.w3.org/WAI/ARIA/apg/patterns/windowsplitter/)).
- [contested] **Double-click on the handle.** A reset to the default size in Primer, react-resizable-panels and VS Code's sash ([Primer PageLayout source](https://raw.githubusercontent.com/primer/react/main/packages/react/src/PageLayout/PageLayout.tsx), [VS Code sash](https://raw.githubusercontent.com/microsoft/vscode/main/src/vs/base/browser/ui/sash/sash.ts)). A collapse in Atlassian's side nav, `shouldCollapseOnDoubleClick` ([Atlassian side-nav splitter](https://unpkg.com/@atlaskit/navigation-system@12.3.4/dist/es2019/ui/page-layout/panel-splitter/side-nav-panel-splitter.js)). This page follows the reset: three of the four take it, and collapse already has Enter and a button, while a reset to the default has no other pointer route. A product that takes Atlassian's collapse records it.
- [strong] The splitter stops at a minimum and a maximum: PatternFly `minSize` and `maxSize`, Primer `minWidth`, Elastic `minSize` on each panel. Which limits a sidebar takes is [sidebars](../patterns/sidebars.md#resizable-and-sticky-sidebars)'.

**Cases**
- The handle resizes only by drag → arrow keys on the focused handle, and a button that collapses or steps the pane.
- Arrow keys move a 900px pane 1px at a time → a step a reader sees, as the systems above take.
- Enter on a focused handle submits the surrounding form → the handle owns Enter, or ignores it, never passes it on.

**Accessibility**
- [required] 2.1.1 Keyboard: every resize a pointer makes, the keys make too.
- [required] 2.5.7 Dragging Movements: a single-pointer route without dragging, such as Elastic's `EuiResizableCollapseButton` or Cloudscape's direction buttons ([javascript: *Dragging and its single-pointer alternative*](../../code/javascript.md#dragging-and-its-single-pointer-alternative); [Cloudscape drag handle](https://unpkg.com/@cloudscape-design/components@3.0.1441/internal/components/drag-handle/button.js)).
- [required] 4.1.2 Name, Role, Value: the handle has a name, a role and its current value. WAI-ARIA 1.2 asks a name for each focusable separator where a page has more than one ([separator](https://www.w3.org/TR/wai-aria-1.2/#separator)).
- [weak] The name matches the primary pane's name ([APG window splitter](https://www.w3.org/WAI/ARIA/apg/patterns/windowsplitter/)). Primer's default is `Draggable pane splitter`, PatternFly's `Resize`.

**Build**
- [required] A focusable `role="separator"` carries `aria-valuenow`; `aria-valuemin` and `aria-valuemax` default to 0 and 100; `aria-orientation` defaults to horizontal (WAI-ARIA 1.2 [separator](https://www.w3.org/TR/wai-aria-1.2/#separator)).
- [contested] **The handle's role.** `separator` in PatternFly and react-resizable-panels (and shadcn, which wraps it). `slider` in Primer and in Cloudscape's split panel. A visually hidden `input type="range"` in Atlassian. A `button` with arrow-key instructions as its name in Elastic. This page follows `separator`: WAI-ARIA 1.2 defines the focusable separator with a value for exactly this, the APG builds on it, and a `slider` or range input announces a value control with no tie to the pane it sizes. Sources: [PatternFly DrawerPanelContent](https://raw.githubusercontent.com/patternfly/patternfly-react/main/packages/react-core/src/components/Drawer/DrawerPanelContent.tsx), [Primer DragHandle](https://raw.githubusercontent.com/primer/react/main/packages/react/src/PageLayout/DragHandle.tsx), [Atlassian panel splitter](https://unpkg.com/@atlaskit/navigation-system@12.3.4/dist/es2019/ui/page-layout/panel-splitter/panel-splitter.js), [EUI resizable_button](https://raw.githubusercontent.com/elastic/eui/main/packages/eui/src/components/resizable_container/resizable_button.tsx).
- [contested] **What the value counts.** Pixels in Primer, with `aria-valuetext` `Pane width ${valueNow} pixels`. A percentage from 0 to 100 in PatternFly, Cloudscape and the APG's typical range; Atlassian's value text is a percentage of width. This page follows the percentage: it is WAI-ARIA's default range for a separator, and three systems and the APG use it. `aria-valuetext` adds the pixels where a reader needs them, as Primer's does.
- [moderate] `aria-controls` names the primary pane (the APG; PatternFly).
- [required] The size reaches the panes through one custom property, as Primer's `--pane-width` does (code-standard rule 38); limits and step are tokens or carry their reasons (code-standard rule 22).
- [weak] *Detail:* [code accessibility: *Composite widgets and roving tabindex*](../../code/accessibility.md#composite-widgets-and-roving-tabindex) for focus; the splitter is one tab stop of its own.

**Check**
- *Script* could: focus each handle and assert its role, name and `aria-valuenow`; press the arrow keys and assert the value and the pane's size move together; assert a non-drag pointer route exists.
- *Judgement*: does a reader ever need another size here, or is the default size wrong?

**Sources.** The APG and WAI-ARIA 1.2; Primer, PatternFly, Elastic, Cloudscape and Atlassian source; react-resizable-panels and shadcn; VS Code's sash, all as linked. They agree on arrow keys and limits; they split on role, step, Home and End, Enter and double-click. The APG pattern is still under review.

## Handle size and states

**Use when / don't use**
- [strong] Every splitter draws a hit area wider than its line, so the line can stay thin. Primer, Atlassian, PatternFly, Elastic and react-resizable-panels do (How).

**How**
- [contested] **Hit area and line.** Primer's handle runs 2px past each side of a 1px line, `inset: 0 -2px` ([Primer PageLayout CSS](https://raw.githubusercontent.com/primer/react/main/packages/react/src/PageLayout/PageLayout.module.css)). Atlassian's grab area is 17px round a 3px line ([Atlassian panel splitter CSS](https://unpkg.com/@atlaskit/navigation-system@12.3.4/dist/es2019/ui/page-layout/panel-splitter/panel-splitter.compiled.css)). PatternFly's is 0.75rem round 1px ([PatternFly drawer CSS](https://unpkg.com/@patternfly/patternfly/components/Drawer/drawer.css)). react-resizable-panels sets 10px for a fine pointer, 20px for a coarse one. This page follows WCAG 2.5.8 rather than any one size: a hit area of 24px, or a smaller one with no other target within its 24px circle (Accessibility below).
- [moderate] The line shows, or strengthens, on hover and focus. Primer fades in a muted fill on hover; Atlassian turns its line from transparent to a selected colour on hover and focus.
- [strong] A resize cursor on hover: `col-resize` in Primer ([Primer PageLayout source](https://raw.githubusercontent.com/primer/react/main/packages/react/src/PageLayout/PageLayout.tsx)) and PatternFly ([PatternFly drawer CSS](https://unpkg.com/@patternfly/patternfly/components/Drawer/drawer.css)), `ew-resize` in Atlassian ([Atlassian panel splitter CSS](https://unpkg.com/@atlaskit/navigation-system@12.3.4/dist/es2019/ui/page-layout/panel-splitter/panel-splitter.compiled.css)), `ns-resize` on Cloudscape's horizontal handle ([Cloudscape resize handle CSS](https://unpkg.com/@cloudscape-design/components@3.0.1441/internal/components/panel-resize-handle/styles.scoped.css)).
- [weak] A drag in progress is marked as a state: Primer sets `data-dragging` on the pane ([Primer DragHandle](https://raw.githubusercontent.com/primer/react/main/packages/react/src/PageLayout/DragHandle.tsx)); Atlassian's line takes a pressed colour on `:active`.
- [weak] Apple's thin divider is one point wide; keep panes large enough that it stays visible ([Apple split views](https://developer.apple.com/design/human-interface-guidelines/split-views)).

**Cases**
- A 1px handle is hard to grab → keep the 1px line and widen the hit area round it.
- The handle shows nothing until hovered, so nobody finds it → a visible line at rest, stronger on hover and focus.

**Accessibility**
- [required] 2.5.8 Target Size (Minimum): a hit area under 24px passes only by the spacing exception, with no other target in its 24px circle.
- [required] 2.4.7 Focus Visible: the focused handle shows a ring or a changed line (figma-standard rule 39).
- [required] 1.4.11 Non-text Contrast: a line that is the only sign of the handle meets 3:1. [visual: *Elevation, borders, radius and shape*](../design/visual.md#elevation-borders-radius-and-shape) owns how.

**Build**
- [moderate] The hit area is the handle element, the line a pseudo-element or child inside it: Primer's `::before`, PatternFly's `::after`, shadcn's `after:` ([shadcn resizable](https://raw.githubusercontent.com/shadcn-ui/ui/main/apps/v4/registry/new-york-v4/ui/resizable.tsx)).
- [required] States follow the browser's `:hover`, `:active` and `:focus-visible`; colours are tokens (code-standard rule 22).

**Check**
- *Script* could: measure each handle's box against 2.5.8 and its spacing, and assert a focus style differs from rest.
- *Judgement*: can a new reader find the handle without being told?

**Sources.** Primer, Atlassian, PatternFly, Elastic, Cloudscape and shadcn source; react-resizable-panels; Apple, as linked. They agree on a wide hit area round a thin line; they split on the sizes.

## In Figma

**Layers**
- [required] Auto layout; the handle fills the panes' height when vertical, or their width when horizontal (figma-standard rule 33).
- [required] Layers named for their role, such as `Handle`, `Line` and `Grip`; PatternFly's kit names them `Frame 3` and `Line` (figma-standard rule 10).
- [contested] **Line or grip.** PatternFly's `Splitter` draws a 9px-wide frame holding a 3x16 grip of two lines. Atlassian's `SideNav resizer` is an empty 3px frame whose stroke is the line (the PatternFly and Atlassian kits, read 2026-12-23).

**Properties**
- [required] Properties take the code's names (figma-standard rules 21 and 56). Neither kit's set carries a property (the PatternFly and Atlassian kits, read 2026-12-23).

**Variants and states**
- [contested] **A state axis or none.** Atlassian draws `State` with `Hover` and `Drag`. PatternFly draws `Type`, `Inline` and `Overlay`, with no state (the PatternFly and Atlassian kits, read 2026-12-23).
- [required] Rest, Hover, Focus and Press are the handle's own, set by the browser, so each needs a frame (figma-standard rule 51).
- [required] An orientation axis where the code has both (figma-standard rule 1); PatternFly's code sets `aria-orientation` from the drawer's position.

**Tokens**
- [required] Line, fill and focus colours are bound (figma-standard rule 29). PatternFly binds `global/border/color/default` on the lines; Atlassian binds `color/background/selected/bold/default` on hover (the PatternFly and Atlassian kits, read 2026-12-23).
- [required] Component tokens, where the project has them, follow figma-standard rule 49: `Component/Window splitter/Line/…`.

**Check**
- *Script*: figma-components-audit runs the rules cited above.
- *Judgement*: does every state the browser sets have its frame?

**Sources.** The PatternFly and Atlassian kits, read 2026-12-23. The Cloudscape kit draws a grip on its bottom panel and no splitter; the Elastic kit's `EuiSplitPanelOuter` is a static layout. No splitter was found in the Carbon, Codex, Material 3, Fluent 2 and Primer kits; only some of their pages were scanned. The USWDS kit was judged from its page list.

## Alignment with code

**Structure**
- [contested] **One handle, or a container that owns the panes.** Primer's pane and PatternFly's drawer panel own their handle. Elastic's `EuiResizableContainer` and react-resizable-panels' group hold the panels and the handles between them ([EUI resizable_container](https://raw.githubusercontent.com/elastic/eui/main/packages/eui/src/components/resizable_container/resizable_container.tsx)).

**Mapping**
- [required] Each Figma axis maps to one prop or pseudo-class (code-standard rules 9 and 10; [figma-handoff: *Variants to attributes*](../../code/figma-handoff.md#variants-to-attributes)):

  | Figma | Code |
  |---|---|
  | orientation | `aria-orientation`, from the layout's direction |
  | `State=Hover` | `:hover` |
  | `State=Press` (Atlassian `Drag`) | `:active`, or Primer's `data-dragging` |
  | `State=Focus` | `:focus-visible` |
  | PatternFly `Type` | the drawer's inline or overlay mode, not the handle's |

**States**
- [required] Hover, Press and Focus are set by the browser; the size is set by script through `aria-valuenow` and one custom property ([*Resizing by keyboard and pointer*](#resizing-by-keyboard-and-pointer), Build).
- [weak] No frame draws a collapsed pane's handle; react-resizable-panels marks it in code only.

**Differences**
- [weak] Atlassian's kit names `Drag` what its CSS reaches with `:active`; figma-standard rule 21 departs and takes the code's name.
- [weak] PatternFly's `Type` belongs to the drawer, not the handle; a build keeps it on the drawer.

**Check**
- *Script*: the component contract lists orientation and the states beside the handle's props (design-code-parity).
- *Judgement*: could a developer build every frame from the browser's states and the value?

**Sources.** Primer, PatternFly, Elastic and Atlassian source and react-resizable-panels, against the kits read above.

## In code

**Element**
- [contested] **Separator, slider, range input or button** ([*Resizing by keyboard and pointer*](#resizing-by-keyboard-and-pointer), Build). The APG and WAI-ARIA 1.2 give `separator`; Primer and Cloudscape ship `slider`.
- [weak] React Aria, Fluent 2, Carbon, Material Web, GOV.UK, USWDS and Polaris ship no splitter. Carbon's migrated `Resizer` is left out of its published v11 package ([Carbon Resizer docs](https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/react/src/components/Resizer/Resizer.mdx)).

**Props**
- [strong] Limits and a starting size: PatternFly `minSize`, `maxSize` and `defaultSize` ([PatternFly DrawerPanelContent](https://raw.githubusercontent.com/patternfly/patternfly-react/main/packages/react-core/src/components/Drawer/DrawerPanelContent.tsx)); Primer `minWidth` and `width` ([Primer PageLayout source](https://raw.githubusercontent.com/primer/react/main/packages/react/src/PageLayout/PageLayout.tsx)); Elastic `minSize` and `initialSize` ([EUI resizable_panel](https://raw.githubusercontent.com/elastic/eui/main/packages/eui/src/components/resizable_container/resizable_panel.tsx)).
- [strong] A callback at the end of a resize, to store the size once: Primer and Atlassian `onResizeEnd`, PatternFly `onResize`. Storing it is [sidebars](../patterns/sidebars.md#resizable-and-sticky-sidebars)'.
- [moderate] A name for the handle: PatternFly `resizeAriaLabel`, Atlassian `label`, Primer `aria-label`.

**Check**
- *Script*: a test presses each key and asserts the value, and fires the end callback once per resize.
- *Judgement*: does each prop match an axis or state in Figma?

**Sources.** Primer, PatternFly, Elastic, Atlassian and Carbon source, as linked.
