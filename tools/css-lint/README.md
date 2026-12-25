# CSS lint

The rules of [code-standard](../../standards/code-standard.md) that a script can read in a project's source, without rendering a page. Each gate below finds the violations of one rule.

The gates on sheets are in `lint.mjs`. Those on components are in `components.mjs`, read off each file's syntax tree. Whether a media query holds under reduced motion is read by `media.mjs`. The static gates of [component-contract](../component-contract/README.md) ask it too.

`check.mjs` runs the gates over a project. The project states only facts, in `styles` in its `snapshot.config.json`. The script's header lists the keys. The `styles` gate of [tools/project-check](../project-check/README.md) calls it:

    node tools/css-lint/check.mjs --repo <dir>

A codebase with no snapshot names its sheets in a file holding only `styles`, read from that file's folder. The toolkit's docs site does so:

    node tools/css-lint/check.mjs --config tools/docs-site/styles.config.json

| Gate | code-standard | What it reads |
|---|---|---|
| layers | 4 | every top-level statement is a layer, keyframes or a face |
| own parts | 5 | parts named by block: a component names no other component. Parts as attributes: no descendant combinator, and nothing past a nested component's host |
| `!important` | 4 | none outside a reduced-motion block |
| `outline: none` or `outline-width: 0` | 40 | none: `outline: 0` turns a ring off |
| anchor reset | 48 | no component sheet un-underlines its links; the base layer does, once |
| literal reason | 22 | a literal carries its reason beside it (brace and indented Sass) |
| literal is a token | 22, 46 | a length equal to a token of the family the design binds there, by the stored specs |
| hooks are attributes, never classes | 6 | no class written in markup but the two utilities and the generated ones; `--since <commit>`: only new ones |
| hidden beats the sheet | 17 | an element a script hides has a `[hidden] { display: none }` the cascade takes over its `display`; a sheet `skip` names is read for its hides, never reported |
| icon controls are named | 18 | no empty `aria-label` |
| no presentational attribute as a variant | 10 | no `align`, `bgcolor`, `border` and kin on any element, no `width` or `height` on a custom one |
| modified clicks go to the browser | 21 | a click handler that cancels navigation and navigates itself reads the modifier keys |
| native controls follow the theme | 16 | a dark tier comes with a `color-scheme` declaration |
| a hook name reaches only its own | 39 | no outside rule reaches a component's part by a descendant combinator |
| a state is a pseudo-class, disabled the control's own | 9 | no state spelled as a class or attribute; no non-ARIA `role` or `disabled` on a custom element |
| one enhancement, one implementation | 36 | no inline script body in two templates |
| a client boundary pays for its own behaviour | 47 | a file under the client directive has a hook, a browser global or a handler |
| no corner-shape for smoothing | 70 | no `corner-shape` (or a corner's own) with a superellipse or squircle value |
| a layout container is a component | 11 | no outside rule sets the max width a container component sets |
| no declaration made to agree with a check | 42 | no height computed as a text's size times its line height |
| a function never crosses to the client | 43 | no inline function from a server module to a client one |
| an element is defined once | 71 | `customElements.define` whose file never asks `customElements.get` for that very name |
| a constructor leaves the element alone | 72 | no attribute or child of its own read or written there |
| a boolean attribute is there or not | 73 | never compared with, or set to, `"true"` or `"false"` |
| a listener on the page is taken back | 74 | in an element or an effect: a removal, a `signal` or `once` |
| an element's event says how far it goes | 75 | `bubbles`, and `composed` with a shadow root |
| React's own rules are run | 76 | the hooks lint in `package.json` and its scripts; none switched off unexplained |
| a key comes from the data | 77 | no position, unless said; nothing made while rendering |
| a control can be changed | 78 | `value` or `checked` with a handler, `readOnly` or `disabled`, never beside its default |
| no markup made from a value | 79 | no joined HTML, unless said; pages' own scripts and `set:html` are not read |
| motion asks first | 80 | the sheets read `prefers-reduced-motion` |

This table is the one list of these gates: other files point here. Code-standard rule 15 needs the rendered page, so `tools/parity/pages.mjs` holds it.

A gate with unnamed inputs prints *not run*, never *ok*. What the source cannot tell only warns. It exits 1 on any finding (`STYLES_ALL=1` lists every one, not the first 30 a gate).

## Test

    node tools/css-lint/test-lint.mjs

It feeds each gate a violation and the shape it must allow; `bin/check` runs it by discovery.

A script's hide (code-standard rule 17) passes under one global `[hidden]` rule that beats every `display` in the sheet. Without one, its lines are listed as not run: the source does not say which element they hide. A control with no name at all is found on the rendered page, by [axe](../ui-check/README.md).
