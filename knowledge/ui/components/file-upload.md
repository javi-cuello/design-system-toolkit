# File upload

A file upload is the control a person picks files with: the native file input, the button that opens it, and the drop zone around them. This page owns the file upload as a component, in design, in Figma and in code: its element and name, the trigger button that stands in for the input, the drop zone and its states, and what is announced. What spans uploading stays in [`../patterns/upload.md`](../patterns/upload.md): [choosing the control](../patterns/upload.md#choosing-the-upload-control), [the label and its limits](../patterns/upload.md#the-file-input-and-its-label), [drop zones](../patterns/upload.md#drop-zones), [progress, errors and retry](../patterns/upload.md#progress-errors-and-retry) and [the list of uploaded files](../patterns/upload.md#the-list-of-uploaded-files). The form around it is [`../patterns/forms.md`](../patterns/forms.md). Related: [button](button.md), [label](label.md), [feedback message](feedback-message.md), [progress indicator](progress-indicator.md).

```kb-facts
{
  "kind": "file-upload",
  "parts": [
    { "part": "file-input", "element": "input[type=file]", "role": null, "name": ["label", "aria-labelledby", "aria-label"], "aria": ["aria-describedby", "aria-invalid=true"], "pseudo": [":hover", ":focus-visible", ":disabled", ":user-invalid"], "keys": [], "focus": ["self"] },
    { "part": "trigger", "element": "button[type=button]", "role": "button", "name": ["aria-labelledby", "content"], "aria": ["aria-describedby"], "pseudo": [":hover", ":focus-visible", ":disabled"], "keys": ["Enter", "Space"], "focus": ["self"] },
    { "part": "drop-zone", "element": "div", "role": null, "name": [], "aria": [], "pseudo": [], "keys": [], "focus": [] },
    { "part": "status", "element": null, "role": "status", "name": [], "aria": [], "pseudo": [], "keys": [], "focus": [] }
  ],
  "sources": ["https://www.w3.org/TR/html-aam-1.0/#el-input-file", "https://www.w3.org/TR/html-aria/#el-input-file", "https://html.spec.whatwg.org/multipage/input.html#file-upload-state-(type=file)", "https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html", "https://www.w3.org/WAI/ARIA/apg/patterns/button/", "https://www.w3.org/TR/wai-aria-1.2/#status"]
}
```

## Overview

**Use when / don't use**
- [moderate] A file upload wherever the task needs a file; whether it needs one at all, and single or multiple, is [upload: choosing the upload control](../patterns/upload.md#choosing-the-upload-control).
- [moderate] A component of its own: Carbon ships `FileUploader` and `FileUploaderDropContainer` ([Carbon FileUploader source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/FileUploader/FileUploader.tsx), [FileUploaderDropContainer source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/FileUploader/FileUploaderDropContainer.tsx)), React Aria `FileTrigger` and `DropZone` ([FileTrigger.tsx](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria-components/src/FileTrigger.tsx), [DropZone.tsx](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria-components/src/DropZone.tsx)), GOV.UK a file upload component that its script enhances ([GOV.UK file-upload.mjs](https://github.com/alphagov/govuk-frontend/blob/main/packages/govuk-frontend/src/govuk/components/file-upload/file-upload.mjs)).

**Anatomy**
- [weak] A label, a hint naming the limits, the trigger (the native input's button, or a button standing in for it), the drop zone where there is one, a status that names the chosen files, and an error message; the list of added files under it is [upload: the list of uploaded files](../patterns/upload.md#the-list-of-uploaded-files).
- [required] The label exists even where the drop zone's text seems to say it all (WCAG 1.3.1, 3.3.2, 4.1.2).

## The input and its trigger

**Use when / don't use**
- [required] The native `input type="file"` is the base in every build: it is what the form submits, and what works with script off (code-standard rule 20).
- [strong] Don't give the input a role: ARIA in HTML lists `input type=file` with "No role" allowed, and only "Global aria-* attributes, aria-disabled, aria-invalid and aria-required" ([ARIA in HTML](https://www.w3.org/TR/html-aria/#el-input-file)).

**How**
- [strong] **What it is to assistive technology.** HTML-AAM gives `input type=file` "No corresponding role" in WAI-ARIA; UIA renders it as a button, or a button with a text field, ATK as static text holding a push button, MSAA and IAccessible2 as "Implementation dependent", and macOS as `AXButton` with the role description "file upload button" ([HTML-AAM 3.5.64](https://www.w3.org/TR/html-aam-1.0/#el-input-file)).
- [strong] **Activation shows the picker.** The input's activation behaviour "is to show the picker"; with no `multiple`, "there must be no more than one file in the list of selected files"; a `required` input with no file is "suffering from being missing" ([HTML File Upload state](https://html.spec.whatwg.org/multipage/input.html#file-upload-state-(type=file))). The spec states no keys; the platform's button takes them.
- [contested] **Which element takes focus.** MDN keeps the native input in the tab order, transparent by `opacity`, with its `label` styled as the button, since `display: none` or `visibility: hidden` make assistive technology treat it as not interactive ([MDN input type="file"](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/file)). Carbon, GOV.UK's enhanced version and React Aria instead focus a `button` that calls the hidden input's `click()`: Carbon's input is `tabIndex={-1}` behind a visually hidden label, its button opening it on Enter and Space (FileUploaderDropContainer source, above); GOV.UK sets the input `hidden` and names its button by `aria-labelledby` from the label and the button's own content (the status, "Choose file" and the drop instruction; [GOV.UK file-upload.mjs](https://github.com/alphagov/govuk-frontend/blob/main/packages/govuk-frontend/src/govuk/components/file-upload/file-upload.mjs)), copying the input's `aria-describedby` to it (GOV.UK source, above); React Aria's `FileTrigger` renders the input with `display: 'none'` and opens it from its child's press (FileTrigger source, above). Where the button stands in, it carries the name, description and error the input would have.
- [weak] **The status names the choice.** GOV.UK writes "No file chosen" into a polite live region inside the button and replaces it with the chosen file's name, or the count for several ([GOV.UK file-upload.mjs](https://github.com/alphagov/govuk-frontend/blob/main/packages/govuk-frontend/src/govuk/components/file-upload/file-upload.mjs)), so it is read as part of the button's name; the separate `status` part in the facts above is the toolkit's model of the same announcement, as [upload: the file input and its label](../patterns/upload.md#the-file-input-and-its-label) asks.

**Cases**
- The trigger is a `div` with a click handler and the input `display: none` → a real `button` (or the native input, as MDN builds it); the `div` has no role and no keys.
- A button standing in for the input says only `Choose file` → name it from the label too, as GOV.UK's `aria-labelledby` does, and give it the hint and error by `aria-describedby`.
- `role="button"` added to the input → removed; ARIA in HTML allows it no role.

**Accessibility**
- [required] 4.1.2: the input, or the button standing in for it, has a name from the label. 1.3.1 and 3.3.2: the hint is its description. 2.1.1: it opens from the keyboard. 2.4.7: focus is visible on whatever shows as the button. 3.3.1: an error names the file and the problem.
- [required] Implementation: code-standard rules 15, 18 and 20. In Figma: figma-standard rules 26, 31, 32 and 39.

**Build**
- [required] `label for` + `input type="file" id name`, with `accept` and `multiple` as the task needs, `aria-describedby` to the hint and error, and `aria-invalid="true"` on error (code-standard rule 15; [upload: the file input and its label](../patterns/upload.md#the-file-input-and-its-label)).
- [moderate] Enhanced, a `button type="button"` that opens the input, named from the label, with the input's description; the input stays in the form, out of the tab order.

**Check**
- *Script:* could check that each `input[type=file]` has a name and no role, and that where it is hidden a focusable `button` opens it, carrying the same name and description.
- *Judgement:* does the person hear the question, the limits and the chosen file from the one control they tab to?

**Sources:** HTML-AAM, ARIA in HTML, WHATWG HTML and MDN for the element; Carbon, GOV.UK and React Aria source for the trigger. They split on which element takes focus.

## Drop zone

**Use when / don't use**
- [moderate] Around the trigger where people drag files from their desktop; never the only way in ([upload: drop zones](../patterns/upload.md#drop-zones)).
- [moderate] The single-pointer path is the trigger: WCAG 2.5.7 asks that "All functionality that uses a dragging movement for operation can be achieved by a single pointer without dragging" ([Understanding 2.5.7](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html)). The Understanding page does not name file upload; reading it onto a drop zone is the toolkit's. Its exception, functionality "determined by the user agent and not modified by the author" ([Understanding 2.5.7](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html)), covers a drop on the native input itself, not an authored zone.

**How**
- [strong] **The browser may already take a drop.** HTML says that where the input is mutable "the user agent should allow the user to change the files on the list in other ways also, e.g., adding or removing files by drag-and-drop" ([HTML File Upload state](https://html.spec.whatwg.org/multipage/input.html#file-upload-state-(type=file))); a drop zone enlarges and shows that target.
- [contested] **What the zone is.** In Carbon the whole drop area is the `button` that opens the input (FileUploaderDropContainer source, above), and in GOV.UK the button is the drop target and its dragging state (GOV.UK source, above). React Aria's `DropZone` is a `div` holding a visually hidden button, named "DropZone" by default ([React Aria en-US strings](https://raw.githubusercontent.com/adobe/react-spectrum/main/packages/react-aria-components/intl/en-US.json)), that takes focus and a paste but opens no picker, beside the trigger the zone holds, so it has two tab stops; it marks `data-drop-target` while a drag is over it (DropZone source, above). None gives a container `role="button"` around a real one ([upload: drop zones](../patterns/upload.md#drop-zones)).
- [moderate] **Drag-over is announced.** GOV.UK writes entering and leaving the zone into an assertive live region (GOV.UK source, above); files added by a drop go to the polite status (WCAG 4.1.3).

**Cases**
- A drop area with no button inside → put the trigger in it; with script off, the native input shows.
- A drop zone drawn as a `div` with `role="button"` around the real trigger → the trigger alone, or the zone as the button (Carbon, GOV.UK); never a role on a container.

**Accessibility**
- [required] 2.5.7: the trigger opens the picker in one press. 2.1.1: the same from the keyboard. 1.4.11: where the zone is the control, its border meets 3:1. 4.1.3: files added by a drop are announced.
- [required] In Figma: figma-standard rule 31 (rest, drag-over, disabled and error draw differently) and figma-standard rule 32.

**Build**
- [required] The zone listens for `dragover` and `drop` and feeds the same input or queue the trigger feeds, one upload script shared by every page (code-standard rule 36). Drag-over has no pseudo-class, so script sets a data hook, `data-dragover` (or React Aria's `data-drop-target`), while a drag is over it (code-standard rule 6).
- [required] Without script the zone is decoration and the native input works (code-standard rule 20).

**Check**
- *Script:* could check that each drop zone holds a focusable control that opens a file input, and no `role="button"` on a container, and that a drop changes a live region.
- *Judgement:* is every state of the zone drawn, and does a keyboard user meet the same words?

**Sources:** WHATWG HTML and WCAG 2.5.7's Understanding page; Carbon, GOV.UK and React Aria source as linked.

## In Figma

**Layers**
- [required] Auto layout throughout: `Label`, `Hint`, the `Drop zone` frame holding the trigger (a [button](button.md) instance) and its text, then `Status` and the `Error` message (figma-standard rules 27 and 33).
- [required] The file list under it is a separate component the set nests or the page places, not a variant of the zone ([upload: the list of uploaded files](../patterns/upload.md#the-list-of-uploaded-files)). Carbon's kit draws it as `_File uploader file item`, with uploading, complete and error states, and PatternFly's as `File progress items` (the Carbon and PatternFly kits, read 2026-12-22).

**Properties**
- [required] `Label`, `Hint` and the zone's text are text properties (figma-standard rules 21 and 37); the trigger's name is its button's text, or, where it shows an icon only, as figma-standard rule 40 says.
- [contested] **One set for trigger and zone, or two.** Carbon's code ships them as two components (sources above), but its kit draws one `File uploader` with a `Type` axis, `Default` or `Drag and drop`. PatternFly's kit draws simple and multiple upload as separate sets; Cloudscape's draws a `File dropzone` set of its own (all read 2026-12-22). One set takes `Show drop zone` where the project ships both from it.

**Variants and states**
- [required] Axes in the order `Size → Disabled → State` (figma-standard rule 1), `Disabled` paired as figma-standard rules 2 and 3 set; `State` runs `Rest → Focus → Hover → Drag over` (figma-standard rule 4). A drag-over state is what code marks `data-dragover` or `data-drop-target` ([In code](#in-code)); it has no pseudo-class or ARIA state, so the descriptions skill names it only from a States entry in the project's Component kinds row, and raises a gap without one.
- [strong] Every kit with a zone draws drag-over: Carbon's drop box as `Hover +Drag` and PatternFly's drag area as `Drag Over`, both on `State`. Cloudscape's `File dropzone` draws it as a False/True `Active drag` axis (the three kits, read 2026-12-22).
- [strong] A file chosen (`Has file`, or Carbon's `filenameStatus` of `edit`, `uploading` and `complete`; FileUploader source, above) is an axis only where the zone itself changes; otherwise it is the file list's. The kits draw it on the set: Carbon's `Files` boolean, USWDS's `preview`, PatternFly's `Uploaded` states (the three kits, read 2026-12-22).
- [required] Error draws differently from rest (figma-standard rule 31), with the message as a [feedback message](feedback-message.md). USWDS's `USA File Input` draws `state=error`, PatternFly's simple upload `Invalid upload`, and Carbon's file item an error per file (the three kits, read 2026-12-22).

**Tokens**
- [required] Bindings follow figma-standard rules 24, 28 and 29; the zone's border meets 3:1 (figma-standard rule 32); component tokens follow figma-standard rule 49 (`Component/File upload/…`).

**Check**
- *Script*: figma-components-audit runs the rules cited above.
- *Judgement*: is drag-over drawn, and does the zone still show a button a person can press?

**Sources.** The Carbon, Cloudscape, PatternFly and USWDS kits, read 2026-12-22; Carbon's components for the split; the button page for the trigger.

## Alignment with code

**Structure**
- [moderate] Code splits what one Figma set may draw: Carbon ships the button uploader and the drop container as two components, React Aria `FileTrigger` and `DropZone` (sources above); GOV.UK ships one component whose script adds the zone. One set with `Show drop zone` maps to the two where the library splits them, recorded in the mapping. Carbon's own kit draws one set over its two components, with a `Type` axis (the Carbon kit, read 2026-12-22).

**Mapping**
- [required] Each Figma axis maps to one attribute, property or pseudo-class, recorded once (code-standard rules 9 and 10; [figma-handoff: *Variants to attributes*](../../code/figma-handoff.md#variants-to-attributes)):

  | Figma | Code |
  |---|---|
  | `Size` | `size` (Carbon) |
  | `Disabled=True` | `disabled` on the input and its trigger |
  | `State=Hover`, `Focus` | `:hover`, `:focus-visible` on the control that takes focus |
  | `State=Drag over` | `data-dragover`; React Aria `data-drop-target` |
  | `Label`, `Hint` | the `label`; the hint by `aria-describedby` (Carbon's `labelTitle` is an `h3` tied to no control; its `labelDescription` is the description) |
  | Trigger text | Carbon `buttonLabel`; the button's content |
  | Multiple | `multiple`; React Aria `allowsMultiple` |
  | Accepted types | `accept`; React Aria `acceptedFileTypes` |

**States**
- [moderate] The browser sets hover, focus and `:disabled`; script sets the drag-over hook and the status text after a pick or a drop ([drop zone](#drop-zone)). React Aria marks its zone `data-hovered`, `data-focus-visible`, `data-drop-target` and `data-disabled` (DropZone source, above).
- [weak] Code reaches drag-over only while a file is held over the zone, so the frame is drawn because no screenshot of the running page catches it at rest.

**Differences**
- [contested] Which element takes focus, the native input or a button standing in for it ([the input and its trigger](#the-input-and-its-trigger)); the Figma drawing is the same, the mapping records which. A project on the enhanced build records Part `trigger` in its Component kinds row, since the facts' first part is the native input.
- [required] What the code does not render is not drawn: React Aria's `defaultCamera` and `acceptDirectory` (FileTrigger source, above) are drawn only where the project uses them (figma-standard rule 51).

**Check**
- *Script*: the component contract lists the set's axes beside the code's props for the parity report (design-code-parity).
- *Judgement*: does the drag-over frame match what the code shows while a file is held over it?

**Sources.** The Carbon kit, read 2026-12-22; Carbon and React Aria source as linked.

## In code

**Element**
- [required] A native `input type="file"` with its `label`, inside a `form` with `enctype="multipart/form-data"` ([upload: choosing the upload control](../patterns/upload.md#choosing-the-upload-control); code-standard rules 8 and 20); an enhancement adds the trigger button and the zone around it.

**Props**
- [moderate] Carbon: `accept`, `multiple`, `disabled`, `size`, `buttonLabel`, `labelTitle`, `labelDescription`, `filenameStatus` (FileUploader source, above). React Aria: `acceptedFileTypes`, `allowsMultiple`, `defaultCamera`, `acceptDirectory`, `onSelect` (FileTrigger source, above).

**Check**
- *Script*: the parity loop compares each state's zone, trigger and ring with its frame (design-code-parity).
- *Judgement*: does the upload still work with script off?

**Sources.** Carbon, React Aria and GOV.UK source as linked; MDN for the native input.
