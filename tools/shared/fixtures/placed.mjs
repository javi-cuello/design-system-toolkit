// What a suite gives a reader of where things stand: a box the page laid out, what stacks a box, a grid's track.
// a box the layout put at (l, t), as the window sees it and by the layout's own offsets
export const laidAt = (l, t, w, h) => ({ getBoundingClientRect: () => ({ left: l, top: t, right: l + w, bottom: t + h, width: w, height: h }), offsetLeft: l, offsetTop: t, offsetWidth: w, offsetHeight: h });
// one box of a stacking chain (paint-order.mjs), the `i`th in its parent; and what a z-index adds to it
export const stackBox = (i, more) => ({ at: [i], level: 0, ...more });
export const stacksAt = (n) => ({ context: true, z: n, lifted: true });
// a grid track of a fixed size, as the snapshot records it
export const fixedTrack = (value) => ({ type: 'FIXED', value });
