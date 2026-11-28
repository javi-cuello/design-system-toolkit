/* A stored spec as the snapshot walk records one: a root of fixed size (120 by 240), an auto layout, holding a group
   placed absolutely, centred across it and pinned to its top, that hugs a lead (24 square) and a trail (64 square), each
   shown by its own boolean, on by default; each boolean's tree walked flipped off, the group hugging what is left.
   `extra`: a label no boolean shows, in every tree. `wideFlip`: the lead-only tree walked from a detached copy 400 wide,
   its far edges measured in that frame. `unconstrained`: the group with no constraints recorded (a snapshot before
   0.61.0). Used by test-contract.mjs (derive) and test-from-code.mjs (drawn and read). */
export function centredGroupSpec({ extra = false, wideFlip = false, unconstrained = false } = {}) {
  const lead = { name: 'Lead', type: 'FRAME', w: 24, h: 24, x: 20, y: 0, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'FIXED/FIXED' };
  const trail = (y) => ({ name: 'Trail', type: 'FRAME', w: 64, h: 64, x: 0, y, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'FIXED/FIXED' });
  const label = (y) => ({ name: 'Label', type: 'FRAME', w: 16, h: 8, x: 24, y, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'FIXED/FIXED' });
  const group = (kids, w, h, rootW) => ({ name: 'Group', type: 'FRAME', w, h, x: (rootW - w) / 2, y: 30, layout: 'VERTICAL', pad: [0, 0, 0, 0], gap: 4, align: 'MIN/CENTER', sizing: 'HUG/HUG', absolute: true, ...(!unconstrained && { constraints: 'CENTER/MIN' }), children: kids });
  const tree = (name, kids, w, h, rootW = 120) => ({ name, type: 'COMPONENT', w: rootW, h: 240, layout: 'VERTICAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/CENTER', sizing: 'FIXED/FIXED', children: [group(extra ? [...kids, label(h + 4)] : kids, w, extra ? h + 12 : h, rootW)] });
  return {
    name: 'Panel', id: '9:7', props: { 'Show lead': 'BOOLEAN', 'Show trail': 'BOOLEAN', Size: ['md'] },
    links: { 'Show lead': { kind: 'visible', layers: [['Group', 'Lead']] }, 'Show trail': { kind: 'visible', layers: [['Group', 'Trail']] } },
    variants: [
      tree('Size=md', [lead, trail(28)], 64, 92),
      tree('Size=md, Show lead=False', [trail(0)], 64, 64),
      tree('Size=md, Show trail=False', [{ ...lead, x: 0 }], 24, 24, wideFlip ? 400 : 120),
    ],
  };
}
