/* A stored spec of a rail's shape, as the snapshot walk records one: a root of fixed size, an auto layout, holding a group placed
   absolutely, centred across it and pinned to its top, that hugs a menu (40 square) and a button (56 square), each shown
   by its own boolean, on by default; each boolean's tree walked flipped off, the group hugging what is left. `extra`: a
   label no boolean shows, in every tree. `menuW`: the menu's width (56, as wide as the button: the group the same width with
   either alone). Used by test-contract.mjs (derive) and test-from-code.mjs (drawn and read). */
export function railSpec({ extra = false, menuW = 40 } = {}) {
  const menu = { name: 'Menu', type: 'FRAME', w: menuW, h: 40, x: (56 - menuW) / 2, y: 0, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'FIXED/FIXED' };
  const button = (y) => ({ name: 'Button', type: 'FRAME', w: 56, h: 56, x: 0, y, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'FIXED/FIXED' });
  const label = (y) => ({ name: 'Label', type: 'FRAME', w: 20, h: 10, x: 18, y, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'FIXED/FIXED' });
  const group = (kids, w, h) => ({ name: 'Group', type: 'FRAME', w, h, x: (96 - w) / 2, y: 44, layout: 'VERTICAL', pad: [0, 0, 0, 0], gap: 4, align: 'MIN/CENTER', sizing: 'HUG/HUG', absolute: true, constraints: 'CENTER/MIN', children: kids });
  const tree = (name, kids, w, h) => ({ name, type: 'COMPONENT', w: 96, h: 200, layout: 'VERTICAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/CENTER', sizing: 'FIXED/FIXED', children: [group(extra ? [...kids, label(h + 4)] : kids, w, extra ? h + 14 : h)] });
  return {
    name: 'Rail', id: '9:7', props: { 'Show menu': 'BOOLEAN', 'Show button': 'BOOLEAN', Size: ['md'] },
    links: { 'Show menu': { kind: 'visible', layers: [['Group', 'Menu']] }, 'Show button': { kind: 'visible', layers: [['Group', 'Button']] } },
    variants: [
      tree('Size=md', [menu, button(44)], 56, 100),
      tree('Size=md, Show menu=False', [button(0)], 56, 56),
      tree('Size=md, Show button=False', [{ ...menu, x: 0 }], menuW, 40),
    ],
  };
}
