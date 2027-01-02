/*
 * tools/shared/outline.mjs — the outline a computed style paints: one rule for the reader of a rendered component
 * (component-contract/from-code.mjs) and the parity engine's probe (parity/probe.mjs), so the two agree.
 */
/* The outline a computed style `s` paints, as { width, offset } (and `dashed`), or null where none shows. Style auto is
   painted whatever its width: "The outline-width property is ignored when outline-style is auto" (CSS UI 4 §3.3,
   https://drafts.csswg.org/css-ui-4/#outline-style), and the UA sheet gives every focused element
   `:focus-visible { outline: auto }` (HTML §15.3.4, https://html.spec.whatwg.org/multipage/rendering.html#phrasing-content-3).
   So `outline-width: 0` alone leaves the browser's ring drawn; only style none (`outline: 0`) is off. Auto's look is the
   UA's, read here as Chrome draws it (headless, probed 2026-12-03, any outline-width): a 2px stroke whose outer edge
   sits outline-offset + 1px past a borderless box and outline-offset past a bordered one, in the readers' terms (the
   ring's outer edge at offset + width) offset less 1 or less 2, that shift kept as `auto` (from-code's offset
   snapping and stroke reads take it off: the width is no property's). Its colour is the computed outline-color, read beside
   it. An auto ring on an element `n` that cannot take focus (none in its tab order, disabled, inert) is none: a forced
   :focus-visible there meets the UA's rule, which real focus never would (a wrapper; a disabled button at a design's
   focus-and-disabled render; one display: contents paints nothing).
   A clear outline (transparent, alpha 0) is none: to-code writes one beside a box-shadow ring so forced colours paint
   the stroke, and in any other mode it paints nothing.
   Runs in the page: passed as source, it uses nothing from here. One rule for both readers of a rendered page,
   component-contract/from-code.mjs and parity/probe.mjs. Tested by test-from-code-rules.mjs, test-from-code-walk.mjs and parity/test-probe.mjs. */
export function outlineDrawn(s, n) {
  const px = (v) => +(+parseFloat(v) || 0).toFixed(2);
  if (s.outlineStyle === 'none') return null;
  if (s.outlineStyle === 'auto') {
    if (n && (s.display === 'contents' || !(n.tabIndex >= 0 || n.isContentEditable) || n.matches(':disabled') || !!n.closest('[inert]'))) return null;
    const bordered = ['Top', 'Right', 'Bottom', 'Left'].some((k) => s[`border${k}Style`] !== 'none' && px(s[`border${k}Width`]) > 0), auto = bordered ? 2 : 1;
    return { width: 2, offset: px(s.outlineOffset) - auto, auto };
  }
  // (a clear outline draws nothing: to-code's beside a ring drawn as a box-shadow, there for forced colours alone)
  if (/^(transparent|rgba\([^)]*,\s*0\)|[a-z]+\([^)]*\/\s*0\))$/.test(String(s.outlineColor).trim())) return null;
  const width = px(s.outlineWidth);
  return width > 0 ? { width, offset: px(s.outlineOffset), ...(s.outlineStyle === 'dashed' && { dashed: true }) } : null;
}

/* Whether a colour shows nothing, by the rule above: asked of a line drawn in it. Passed to a page as source beside
   outlineDrawn, and given it there: `clearOf(outlineDrawn)`. */
export const clearOf = (drawn) => (c) => !drawn({ outlineStyle: 'solid', outlineWidth: '1px', outlineColor: c });
