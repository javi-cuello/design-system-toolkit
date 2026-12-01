/* A stored spec as the snapshot walk records one: a root of fixed size (120 by 240), an auto layout, holding a group
   placed absolutely, centred across it and pinned to its top, that hugs a lead (24 square) and a trail (64 square), each
   shown by its own boolean, on by default; each boolean's tree walked flipped off, the group hugging what is left.
   `extra`: a label no boolean shows, in every tree. `wideFlip`: each size's lead-only tree walked from a detached copy 400 wide,
   its far edges measured in that frame. `unconstrained`: the group with no constraints recorded (a snapshot before
   0.61.0). `lg`: a second size, its root `lg.rootW` wide, with a tree flipped for each boolean in `lg.flips` (a boolean
   that drives its layer in md only walks no tree in lg, and its link names md alone). `textLead`: the lead a text, and no trail. Used by
   test-contract.mjs (derive), test-to-code.mjs and test-from-code.mjs (drawn and read). */
export function centredGroupSpec({ extra = false, wideFlip = false, unconstrained = false, lg = null, textLead = false } = {}) {
  const box = (name, w, h, x, y) => ({ name, type: 'FRAME', w, h, x, y, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'FIXED/FIXED' });
  const lead = (x) => (textLead ? { name: 'Lead', type: 'TEXT', w: 24, h: 24, x, y: 0, text: 'Go' } : box('Lead', 24, 24, x, 0));
  const trail = (y) => box('Trail', 64, 64, 0, y);
  const group = (kids, w, h, rootW) => ({ name: 'Group', type: 'FRAME', w, h, x: (rootW - w) / 2, y: 30, layout: 'VERTICAL', pad: [0, 0, 0, 0], gap: 4, align: 'MIN/CENTER', sizing: 'HUG/HUG', absolute: true, ...(!unconstrained && { constraints: 'CENTER/MIN' }), children: kids });
  const tree = (name, kids, w, h, rootW) => ({ name, type: 'COMPONENT', w: rootW, h: 240, layout: 'VERTICAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/CENTER', sizing: 'FIXED/FIXED', children: [group(extra ? [...kids, box('Label', 16, 8, 24, h + 4)] : kids, w, extra ? h + 12 : h, rootW)] });
  // (one size's trees: the variant, then each boolean's flip; a hugging group keeps its size with all it holds hidden)
  const size = (s, rootW, flips) => textLead
    ? [tree(`Size=${s}`, [lead(0)], 24, 24, rootW), ...(flips.includes('lead') ? [tree(`Size=${s}, Show lead=False`, [], 24, 24, rootW)] : [])]
    : [
      tree(`Size=${s}`, [lead(20), trail(28)], 64, 92, rootW),
      ...(flips.includes('lead') ? [tree(`Size=${s}, Show lead=False`, [trail(0)], 64, 64, rootW)] : []),
      ...(flips.includes('trail') ? [tree(`Size=${s}, Show trail=False`, [lead(0)], 24, 24, wideFlip ? 400 : rootW)] : []),
    ];
  const flags = textLead ? ['lead'] : ['lead', 'trail'];
  const only = (f) => (lg && !lg.flips.includes(f) ? { variants: ['Size=md'] } : {});
  return {
    name: 'Panel', id: '9:7', props: { 'Show lead': 'BOOLEAN', ...(!textLead && { 'Show trail': 'BOOLEAN' }), Size: lg ? ['md', 'lg'] : ['md'] },
    // (a boolean lg walks no tree for drives md only, as a snapshot from 0.61.0 records it: the variants its link names)
    links: { 'Show lead': { kind: 'visible', layers: [['Group', 'Lead']], ...only('lead') }, ...(!textLead && { 'Show trail': { kind: 'visible', layers: [['Group', 'Trail']], ...only('trail') } }) },
    variants: [...size('md', 120, flags), ...(lg ? size('lg', lg.rootW, lg.flips) : [])],
  };
}
