// Work that takes time, shown where it was started: one mechanism for every
// control and step line that waits on the AI, Figma or the service
// (knowledge/ui/components/button.md, Loading buttons; spinner.md).
//
//   const done = busy(button);  …the work…  done();
//
// A button is aria-disabled from the press (a second press is ignored, focus
// stays, and it keeps Rest's colours, never the disabled dim); past DELAY it
// takes aria-busy, which draws the spinner beside its label (dashboard.css),
// and once shown the spinner stays at least MIN, so a reply landing just
// after it does not flash it. A step line (the Fix window's) takes aria-busy
// alone. The words say what is happening: the spinner is decoration, and its
// line or the page's status says it in text.
//
// DELAY is the knowledge base's threshold, no indicator under about a second
// (knowledge/ui/design/interaction.md, Response times); MIN is this product's
// one short minimum, which the same section asks a product to pick.
const DELAY = 1000, MIN = 500;
const held = new WeakMap();   // element -> the token of the busy spell in force
export function busy(el) {
  if (!el) return () => {};
  const token = {};
  held.set(el, token);
  const press = el.tagName === "BUTTON";
  if (press) el.setAttribute("aria-disabled", "true");
  let shownAt = 0;
  const reveal = setTimeout(() => { if (held.get(el) === token) { el.setAttribute("aria-busy", "true"); shownAt = Date.now(); } }, DELAY);
  let ended = false;
  return () => {
    if (ended) return;
    ended = true;
    clearTimeout(reveal);
    // a later spell on the same element owns it now: this one clears nothing of it
    const clear = () => { if (held.get(el) !== token) return; held.delete(el); el.removeAttribute("aria-busy"); if (press) el.removeAttribute("aria-disabled"); };
    const shown = shownAt ? Date.now() - shownAt : MIN;
    if (shown < MIN) setTimeout(clear, MIN - shown); else clear();
  };
}
// Whether a press on this control should do nothing: it is in a busy spell.
export const isBusy = (el) => !!el && held.has(el);
