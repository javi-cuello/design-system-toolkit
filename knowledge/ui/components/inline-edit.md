# Inline edit

An inline edit shows a value as text, and turns it into a field in the same place to change it. This page owns the standalone component, in design, in Figma and in code. That covers the read view and its trigger, entering and leaving, saving and cancelling, and an invalid value. Editing a cell inside a grid is [data grid: *Editing*](../patterns/data-grid.md#editing). Always-open inputs in a table are [data grid: *A table of inputs, edited in place*](../patterns/data-grid.md#a-table-of-inputs-edited-in-place). Whether a change saves itself or waits is [interaction: *Saving: explicit or automatic*](../design/interaction.md#saving-explicit-or-automatic). The field itself is the [text input](text-input.md)'s, or the [text area](text-area.md)'s. Related: [dialogs](../patterns/dialogs.md), [property editors](../patterns/property-editors.md), [button](button.md).

```kb-facts
{
  "kind": "inline-edit",
  "parts": [
    { "part": "trigger", "element": "button[type=button]", "role": "button", "name": ["aria-label", "aria-labelledby", "content"], "aria": ["aria-describedby"], "pseudo": [":hover", ":focus-visible", ":disabled"], "keys": ["Enter", "Space"], "focus": ["self"] },
    { "part": "input", "element": "input[type=text]", "role": "textbox", "name": ["label", "aria-labelledby", "aria-label"], "aria": ["aria-invalid", "aria-describedby"], "pseudo": [":focus-visible", ":invalid"], "keys": ["Enter", "Escape"], "focus": ["self"] },
    { "part": "save", "element": "button[type=submit]", "role": "button", "name": ["aria-label", "content"], "aria": [], "pseudo": [":hover", ":focus-visible"], "keys": ["Enter", "Space"], "focus": ["self"] },
    { "part": "cancel", "element": "button[type=button]", "role": "button", "name": ["aria-label", "content"], "aria": [], "pseudo": [":hover", ":focus-visible"], "keys": ["Enter", "Space"], "focus": ["self"] }
  ],
  "sources": ["https://www.w3.org/TR/html-aam-1.0/", "https://www.w3.org/WAI/ARIA/apg/patterns/button/", "https://www.w3.org/TR/wai-aria-1.2/", "https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Selectors/:focus-visible"]
}
```

## Overview

**Use when / don't use**
- [strong] Use it to change one short value on a page that mostly shows it: a title, a name, a field of a record. Atlassian: "Use inline edit on screens where information needs to be updated often, such as a work item page" ([Atlassian inline edit](https://atlassian.design/components/inline-edit/usage)). Elastic: "useful for updating single lines of text outside a form" ([Elastic inline edit](https://eui.elastic.co/docs/components/forms/text/inline-edit/)). Primer: "Edit a single field in place" ([Primer edit pattern](https://primer.style/product/scenario-patterns/edit/)).
- [moderate] Don't use it inside a form: the form's own fields and submit do that job. Atlassian: "Don't use inline edit inside of a form" ([Atlassian inline edit](https://atlassian.design/components/inline-edit/usage)); Elastic places it "outside a form" ([Elastic inline edit](https://eui.elastic.co/docs/components/forms/text/inline-edit/)).
- [moderate] Use a dialog when the edit spans several fields or needs full attention. Primer: "use a dialog when the edit needs someone's full attention" ([Primer edit pattern](https://primer.style/product/scenario-patterns/edit/)). PatternFly's toggle "can trigger a modal for more complex edits" ([PatternFly inline edit guidelines](https://www.patternfly.org/components/inline-edit/design-guidelines)). The choice is [dialogs](../patterns/dialogs.md)'s.
- [weak] Don't use it where editing is the view's main job; there, show the fields. PatternFly lists "The editing is the primary function of the view" under when not to use it ([PatternFly inline edit guidelines](https://www.patternfly.org/components/inline-edit/design-guidelines)).

**Anatomy**
- [strong] Two views in one place. The read view shows the value and an edit trigger; the edit view shows a field with save and cancel buttons at its end. Atlassian, Elastic, PatternFly and Primer all draw this pair (sources above).
- [required] The field has a name, even where no label shows (WCAG 4.1.2, 3.3.2). Elastic's `inputAriaLabel` is "required for accessibility because there is no visual label on the input" ([Elastic inline edit](https://eui.elastic.co/docs/components/forms/text/inline-edit/)).
- [required] Focus is visible on the trigger, the field and both buttons ([accessibility: *Visible focus*](../../code/accessibility.md#visible-focus); WCAG 2.4.7).

## The read view and its trigger

**Use when / don't use**
- [moderate] The read view looks like the text around it, so a title still reads as a title. Atlassian: "ensure read view and edit view components have identical styling" ([Atlassian inline edit](https://atlassian.design/components/inline-edit/usage)). Elastic's `size` sets the font in both modes (the Elastic kit, read 2026-12-22).
- [weak] It still shows that it can be edited. Data grid owns the affordance for cells ([data grid: *Editing*](../patterns/data-grid.md#editing)); the standalone component follows it.

**How**
- [contested] **What the person presses to start.** Elastic makes the whole read view a button: "readMode shows editable text inside of a button" ([Elastic inline edit](https://eui.elastic.co/docs/components/forms/text/inline-edit/)). PatternFly and Primer use a separate pencil button beside the value: "Use PencilIcon on IconButton edit triggers" ([Primer edit pattern](https://primer.style/product/scenario-patterns/edit/)). Atlassian does both: a named edit button, and a click on the read area ([Atlassian read view source](https://unpkg.com/@atlaskit/inline-edit@16.6.0/dist/esm/internal/read-view.js)).
- [strong] **The trigger shows a pencil.** Elastic's read mode ends in a `pencil` icon ([Elastic inline edit source](https://raw.githubusercontent.com/elastic/eui/main/packages/eui/src/components/inline_edit/inline_edit_form.tsx)). PatternFly's toggle is `fa-pencil-alt` (the PatternFly kit, read 2026-12-22). Primer uses `PencilIcon` ([Primer edit pattern](https://primer.style/product/scenario-patterns/edit/)).
- [moderate] **The trigger is visible, or appears on focus as well as hover.** Primer: "Keep the edit trigger visible, or reveal it on keyboard focus as well as hover". Its don't is "Reveal the edit trigger on hover alone" ([Primer edit pattern](https://primer.style/product/scenario-patterns/edit/)). PatternFly's toggle sits "inline with the header for fields that are editable" ([PatternFly inline edit guidelines](https://www.patternfly.org/components/inline-edit/design-guidelines)).
- [weak] **A link or a text selection in the read view does not start editing.** Atlassian's read area skips a click on a link and a drag of 5px or more ([Atlassian read view source](https://unpkg.com/@atlaskit/inline-edit@16.6.0/dist/esm/internal/read-view.js)).
- [weak] **A title keeps its heading.** Elastic's title variant takes a `heading` level, and renders `role="heading"` with `aria-level` when read-only ([Elastic inline edit title source](https://raw.githubusercontent.com/elastic/eui/main/packages/eui/src/components/inline_edit/inline_edit_title.tsx)).
- [contested] **What a read-only value shows.** Elastic disables the read-mode button and drops the pencil ([Elastic inline edit source](https://raw.githubusercontent.com/elastic/eui/main/packages/eui/src/components/inline_edit/inline_edit_form.tsx)). IBM Products shows an "Edit off" toggletip ([IBM Products EditInPlace source](https://raw.githubusercontent.com/carbon-design-system/ibm-products/main/packages/ibm-products/src/components/EditInPlace/EditInPlace.tsx)). Polaris's read-only field "never starts editing" ([Polaris quick text field](https://shopify.dev/docs/api/app-home/v2.1-rc/web-components/forms/quick-text-field.md)).
- [moderate] **Placeholder only for an empty value, never as the label.** Atlassian: "Only use placeholder prop to show default values" and "Don't use it to act as a label for the field" ([Atlassian inline edit](https://atlassian.design/components/inline-edit/usage)). Elastic's kit draws a `Placeholder` axis (the Elastic kit, read 2026-12-22).

**Cases**
- A pencil that appears only on hover → visible at rest, or shown on focus too.
- Three pencils on a record page, each named "Edit" → `Edit title`, `Edit owner`, `Edit due date`.
- A description with a link in it that opens the editor on click → the link works; the pencil edits.
- A page title turned into a plain button → the heading stays a heading, the button inside or beside it.

**Accessibility**
- [required] 4.1.2 and 2.4.6: the trigger's name says which value it edits. Atlassian joins its edit-button label, the field label and the word `edit` ([Atlassian read view source](https://unpkg.com/@atlaskit/inline-edit@16.6.0/dist/esm/internal/read-view.js)). PatternFly labels it by the field's label and the button ([PatternFly inline edit core docs](https://raw.githubusercontent.com/patternfly/patternfly/main/src/patternfly/components/InlineEdit/examples/InlineEdit.md)). Primer gives "each one a name that identifies its target" ([Primer edit pattern](https://primer.style/product/scenario-patterns/edit/)).
- [required] 2.1.1: the trigger is reachable and works from the keyboard; 2.5.8: it meets the target size.
- [required] Implementation: code-standard rule 18 (an icon-only trigger is named), [button: *Icon-only buttons*](button.md#icon-only-buttons).

**Build**
- [required] The trigger is a native `button type="button"`, named for its value, the pencil `aria-hidden` (code-standard rules 8 and 18).
- [weak] Elastic adds the keys as a description. The read button is described as `Click to edit this text inline.`; the field as `Press Enter to save your edited text. Press Escape to cancel your edit.` (Elastic inline edit source, above; code-standard rule 15).

**Check**
- *Script:* could flag an icon-only trigger without a name, or two triggers on a page with the same name.
- *Judgement:* does the read view read as the text it is, and still look editable?

**Sources:** Atlassian, Elastic, PatternFly and Primer docs and source as linked; IBM Products and Polaris for read-only. They split on the trigger's shape and on read-only.

## Saving and cancelling

**Use when / don't use**
- [moderate] A single-line value saves on Enter; a multi-line value gets a save button and keeps Enter for new lines. Primer: "Save on Enter in a single-line editor, and give a multi-line editor its own save control" ([Primer edit pattern](https://primer.style/product/scenario-patterns/edit/)). Atlassian: "For larger areas of text, set keepEditViewOpenOnBlur to true" ([Atlassian inline edit](https://atlassian.design/components/inline-edit/usage)).

**How**
- [strong] **Enter saves and Escape cancels.** Atlassian: "use return to save and esc to cancel" ([Atlassian inline edit](https://atlassian.design/components/inline-edit/usage)). Elastic saves on Enter and cancels on Escape ([Elastic inline edit source](https://raw.githubusercontent.com/elastic/eui/main/packages/eui/src/components/inline_edit/inline_edit_form.tsx)). So do IBM Products ([IBM Products EditInPlace source](https://raw.githubusercontent.com/carbon-design-system/ibm-products/main/packages/ibm-products/src/components/EditInPlace/EditInPlace.tsx)) and Primer, "cancel on Escape as well" ([Primer edit pattern](https://primer.style/product/scenario-patterns/edit/)).
- [strong] **Cancel puts the old value back.** Primer: "Put the content back to the value it had before the edit when someone cancels" ([Primer edit pattern](https://primer.style/product/scenario-patterns/edit/)). Elastic: "`onSave` does not fire if the user cancels" ([Elastic inline edit](https://eui.elastic.co/docs/components/forms/text/inline-edit/)). Polaris restores the value on Escape ([Polaris quick text field](https://shopify.dev/docs/api/app-home/v2.1-rc/web-components/forms/quick-text-field.md)).
- [strong] **Save and cancel are check and cross buttons at the field's end.** PatternFly: "The check icon (fa-check) saves the changes"; "The close icon (fa-times) returns to the read-only mode without saving new data" ([PatternFly inline edit guidelines](https://www.patternfly.org/components/inline-edit/design-guidelines)). Atlassian: "Options to save or cancel the current data entry appear at the end of the field" ([Atlassian inline edit](https://atlassian.design/components/inline-edit/usage)). Elastic and IBM Products draw the same pair (sources above).
- [contested] **Which button comes first.** Save first, then cancel: Atlassian ([Atlassian buttons source](https://unpkg.com/@atlaskit/inline-edit@16.6.0/dist/esm/internal/buttons.js)), Elastic (source above) and PatternFly (core docs above). Cancel first, then save: IBM Products ([IBM Products EditInPlace source](https://raw.githubusercontent.com/carbon-design-system/ibm-products/main/packages/ibm-products/src/components/EditInPlace/EditInPlace.tsx)).
- [contested] **What leaving the field does.** It saves in Atlassian: "The contents in the field are saved when the user navigates away from the element" ([Atlassian inline edit](https://atlassian.design/components/inline-edit/usage)). IBM Products saves on blur if the value changed, else cancels (source above). Polaris saves on "focus moving out of the field" ([Polaris quick text field](https://shopify.dev/docs/api/app-home/v2.1-rc/web-components/forms/quick-text-field.md)). Elastic keeps the edit open on blur (source above). Primer asks for "an explicit save for anything someone authored or configured" ([Primer edit pattern](https://primer.style/product/scenario-patterns/edit/)).
- [strong] **Focus moves into the field on entering, and back to the trigger on leaving.** Primer: "Move it into the field for an inline edit, … and return it to the trigger on close" ([Primer edit pattern](https://primer.style/product/scenario-patterns/edit/)). Atlassian and Elastic do both (sources above); Atlassian skips the return after a save on blur ([Atlassian inline edit source](https://unpkg.com/@atlaskit/inline-edit@16.6.0/dist/esm/inline-edit.js)).
- [weak] **Escape inside a popup closes the popup first.** Atlassian's edit view leaves Escape to a layer open inside it ([Atlassian inline edit source](https://unpkg.com/@atlaskit/inline-edit@16.6.0/dist/esm/inline-edit.js)).
- [weak] **The new value in the read view is the confirmation.** Primer: "Show the updated content as the confirmation" ([Primer edit pattern](https://primer.style/product/scenario-patterns/edit/)). What saving shows is [interaction: *Saving: explicit or automatic*](../design/interaction.md#saving-explicit-or-automatic).

**Cases**
- Escape keeps the half-typed text → Escape restores the old value.
- Save by mouse, focus lost to the page → focus back on the trigger.
- A long description closes on an accidental click outside → keep it open on blur; save with its button.
- Enter in a multi-line description saves instead of breaking the line → a save button; Enter adds a line.

**Accessibility**
- [required] 2.1.1: save and cancel work from the keyboard. 2.4.3: focus moves into the field and back to the trigger. See [accessibility: *Focus management*](../../code/accessibility.md#focus-management). 3.3.4: a change can be cancelled before it saves.
- [required] 4.1.2: the save and cancel buttons are named. Atlassian names them "Confirm" and "Cancel" ([Atlassian types](https://unpkg.com/@atlaskit/inline-edit@16.6.0/dist/types/types.d.ts)); Elastic "Save edit" and "Cancel edit" ([Elastic inline edit source](https://raw.githubusercontent.com/elastic/eui/main/packages/eui/src/components/inline_edit/inline_edit_form.tsx)). Implementation: code-standard rule 18.

**Build**
- [moderate] The edit view is a `form`, its save button `type="submit"`, so Enter saves natively. Atlassian renders a `form` with a submit confirm button ([Atlassian buttons source](https://unpkg.com/@atlaskit/inline-edit@16.6.0/dist/esm/internal/buttons.js)); PatternFly's root may be a `form` ([PatternFly inline edit core docs](https://raw.githubusercontent.com/patternfly/patternfly/main/src/patternfly/components/InlineEdit/examples/InlineEdit.md)).
- [required] Focus is set on the field when it appears and on the trigger when the read view returns ([accessibility: *Focus management*](../../code/accessibility.md#focus-management)).
- [moderate] Escape is a `keydown` handler on the edit view that restores the value and closes it, as in Atlassian and Elastic (sources above).

**Check**
- *Script:* could enter, type, press Escape, and assert the old value and focus on the trigger. Then it could type, press Enter, and assert the new value.
- *Judgement:* is this value safe to save on blur, or does it need a deliberate save?

**Sources:** Atlassian, Elastic, IBM Products, PatternFly, Polaris and Primer as linked. They split on button order and on blur.

## An invalid value and a failed save

**Use when / don't use**
- [strong] An invalid value, or a save the server refuses, keeps the field open with the text and a message. Primer: "Keep the editor open and the fields filled when a save fails" ([Primer edit pattern](https://primer.style/product/scenario-patterns/edit/)). Elastic: "Returning `false` from `onSave` will keep the user in edit mode" ([Elastic inline edit](https://eui.elastic.co/docs/components/forms/text/inline-edit/)). Atlassian's `validate` keeps the edit view with its message ([Atlassian types](https://unpkg.com/@atlaskit/inline-edit@16.6.0/dist/types/types.d.ts)).

**How**
- [contested] **Where the message shows.** Atlassian: `validate` "Displays an inline dialog with a message when the field input is invalid" ([Atlassian types](https://unpkg.com/@atlaskit/inline-edit@16.6.0/dist/types/types.d.ts)). IBM Products draws a warning icon and text below the field ([IBM Products EditInPlace source](https://raw.githubusercontent.com/carbon-design-system/ibm-products/main/packages/ibm-products/src/components/EditInPlace/EditInPlace.tsx)); Elastic marks the field `isInvalid` ([Elastic inline edit](https://eui.elastic.co/docs/components/forms/text/inline-edit/)). In a grid it is [data grid: *Editing*](../patterns/data-grid.md#editing)'s.
- [contested] **Whether save is disabled while the value is unchanged or invalid.** IBM Products disables it until the value changed and is valid ([IBM Products EditInPlace source](https://raw.githubusercontent.com/carbon-design-system/ibm-products/main/packages/ibm-products/src/components/EditInPlace/EditInPlace.tsx)). Primer: "Keep the save button enabled even when the form is unchanged or invalid" ([Primer edit pattern](https://primer.style/product/scenario-patterns/edit/)).
- [weak] **Saving shows in place of the buttons.** Elastic's `isLoading` replaces them with skeletons and announces it ([Elastic inline edit source](https://raw.githubusercontent.com/elastic/eui/main/packages/eui/src/components/inline_edit/inline_edit_form.tsx)).

**Cases**
- An invalid value replaced by the old one without a word → the field stays open, the message beside or below it.
- A server error closes the editor and loses the text → stay in edit; show the server's reason.

**Accessibility**
- [required] 3.3.1: the error is text tied to the field; 4.1.3: a save that fails is announced ([accessibility: *Live regions and status messages*](../../code/accessibility.md#live-regions-and-status-messages)).
- [required] Implementation: `aria-invalid="true"` and the message in `aria-describedby` (code-standard rule 15); the message carries the server's reason (code-standard rule 61).

**Build**
- [required] Validate on save, not on each key, and tie each message to its field. Primer: "Validate on submit and tie each error message to its field" ([Primer edit pattern](https://primer.style/product/scenario-patterns/edit/)); the wiring is code-standard rule 15.

**Check**
- *Script:* could enter an invalid value, press Enter, and assert the field is still open, `aria-invalid` is set and the message is its description.
- *Judgement:* does the message say how to fix the value?

**Sources:** Atlassian types, Elastic docs and source, IBM Products source and Primer as linked. They split on where the message goes and on a disabled save.

## In Figma

Atlassian, Elastic and PatternFly kits draw the component. The Carbon, Primer, Fluent 2, Material 3, USWDS, Codex and Cloudscape kits have no inline edit page (read 2026-12-22).

**Layers**
- [required] Auto layout throughout (figma-standard rule 33). The read view holds the value and the trigger. The edit view holds the field and its save and cancel buttons.
- [required] The field, the trigger and both buttons are instances of their own components (figma-standard rule 27). Layers keep their names in every variant (figma-standard rule 10).
- [contested] **How the two views are built.** Atlassian's `❖ Inline edit` takes them as instance-swap slots, `<ReadView>` and `<EditView>` (the Atlassian kit, read 2026-12-22). Elastic and PatternFly nest a text field instance and draw the read text in place (the Elastic kit and the PatternFly kit, read 2026-12-22).
- [required] The buttons sit in auto-layout order at the field's end, never pinned, so the row mirrors where the project mirrors (figma-standard rule 50).

**Properties**
- [required] The value and label are text properties (figma-standard rules 21 and 37); icon-only buttons take their names from code (figma-standard rule 40).
- [moderate] A boolean shows or hides the label: Atlassian's `label`, PatternFly's `Show term label` (kits above).
- [weak] A boolean hides the save and cancel buttons: Atlassian's `actionButtons` (Atlassian kit above), matching its `hideActionButtons` prop ([Atlassian types](https://unpkg.com/@atlaskit/inline-edit@16.6.0/dist/types/types.d.ts)).

**Variants and states**
- [strong] One axis switches read and edit. Atlassian has `state` (`default`, `edit`), Elastic `Read mode / Edit mode` (`False`, `True`), PatternFly `State` (`Read only view`, `Edit view`) (kits above).
- [contested] **Which states the set draws.** Elastic's sets add `Size`, `Interaction` (`None`, `Hover`), `Placeholder`, `Read only`, `Invalid` and `Loading` (Elastic kit above). PatternFly puts `Invalid` on its action group alone, beside `Type` (`Icons`, `Buttons`) (PatternFly kit above). Atlassian draws no state beyond the two views (Atlassian kit above).
- [required] Axes in the order figma-standard rule 1 sets; `Disabled` pairs as figma-standard rules 2 and 3 set; the interaction states follow figma-standard rule 4.

**Tokens**
- [required] Bindings follow figma-standard rules 24, 28 and 29; state variants bind as figma-standard rule 48 sets; component tokens follow figma-standard rule 49.
- [weak] Elastic binds its buttons' fill, radius, size and gap, and the read text's type (Elastic kit above).

**Check**
- *Script*: figma-components-audit runs the rules cited above; the contract lists the mode axis for the parity report.
- *Judgement*: do the read and edit views line up, so the value does not jump on entering?

**Sources.** The Atlassian, Elastic and PatternFly kits, read 2026-12-22. They split on slots and on which states the set draws.

## Alignment with code

**Structure**
- [moderate] One component with both views, not two components: Atlassian `InlineEdit` and Elastic `EuiInlineEditText` hold both (sources above). Elastic splits a title variant, `EuiInlineEditTitle`, in code and in its kit (Elastic kit above).

**Mapping**
- [required] Each Figma axis maps to one attribute, property or pseudo-class, recorded once (code-standard rules 9 and 10; [figma-handoff: *Variants to attributes*](../../code/figma-handoff.md#variants-to-attributes)):

  | Figma | Code |
  |---|---|
  | Mode axis, edit value | Atlassian `isEditing`, `startWithEditViewOpen`; Elastic `startWithEditOpen` |
  | `Read only` | Elastic `isReadOnly`; the trigger disabled or absent |
  | `Invalid` | Elastic `isInvalid`; Atlassian `validate`; `aria-invalid` on the field |
  | `Loading` | Elastic `isLoading` |
  | `Placeholder` | Atlassian `placeholder`; Elastic `placeholder` |
  | `Size` | Elastic `size` |
  | Hover, focus | `:hover`, `:focus-visible`, set by the browser |
  | Hide buttons | Atlassian `hideActionButtons` |
  | Label | Atlassian `label`; Elastic `inputAriaLabel`; never removed |

**States**
- [required] Code sets the mode from state; the browser sets hover and focus. A variant for a state code never renders is not drawn (figma-standard rule 51).

**Differences**
- [strong] What blur does is behaviour, drawn in no kit: none of the three sets has a state for it ([saving and cancelling](#saving-and-cancelling)).
- [required] Atlassian's inline dialog for errors, and Elastic's loading skeletons, are drawn only where the project's code renders them (figma-standard rule 51).

**Check**
- *Script*: the component contract lists the set's axes beside the code's props (design-code-parity).
- *Judgement*: does the Figma mode axis map to a prop, or to internal state only?

**Sources.** Atlassian types, Elastic docs and the three kits as linked.

## In code

**Element**
- [required] The trigger is a native `button`; the edit view a `form` with a labelled `input` (or `textarea`) and two native `button`s (code-standard rule 8).
- [required] Without script, the trigger is a link to an edit page or the form shows at once (code-standard rule 20).
- [moderate] Elastic renders its read mode as a button and its field as `EuiFieldText` ([Elastic inline edit source](https://raw.githubusercontent.com/elastic/eui/main/packages/eui/src/components/inline_edit/inline_edit_form.tsx)). Atlassian renders a button beside the read area and a `form` ([Atlassian read view source](https://unpkg.com/@atlaskit/inline-edit@16.6.0/dist/esm/internal/read-view.js)).

**Props**
- [moderate] `defaultValue` or `value`, an `onSave` or `onConfirm`, `onCancel`, a label, `isReadOnly`, `isInvalid` and a loading flag. Atlassian has `defaultValue`, `onConfirm`, `onCancel`, `label`, `validate` and `keepEditViewOpenOnBlur` ([Atlassian types](https://unpkg.com/@atlaskit/inline-edit@16.6.0/dist/types/types.d.ts)). Elastic has `defaultValue`, `onSave`, `onCancel`, `inputAriaLabel`, `isReadOnly`, `isInvalid` and `isLoading` ([Elastic inline edit](https://eui.elastic.co/docs/components/forms/text/inline-edit/)).

**Check**
- *Script*: the parity loop compares each view's text box, trigger and buttons with its frame (design-code-parity).
- *Judgement*: does the value keep its position and type when the field opens?

**Sources.** Atlassian and Elastic source as linked.
