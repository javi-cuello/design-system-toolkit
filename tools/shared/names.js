// A component's name as a person reads it, stated once for the docs site
// (pages import it from here; format.js uses it) and for the parity engine (tools/parity), which imports this file directly: format.js
// reads Vite's import.meta.env and cannot load in plain Node.
//
// Without its folder (Figma's bare `/`, where ` / ` with spaces joins
// siblings: `Stepper - Step item / Vertical` keeps every word) and without a
// leading status marker (figma-standard rule 13).
// With its folder, without the marker: where two folders hold one own name.
// A status marker leads a name, or follows a private part's `_` (figma-standard rule 13: `_🚧 Picker`).
export const fullName = (name) => String(name).replace(/(^|\/)(\s*_?)\s*\p{Extended_Pictographic}[\uFE0F\s]*/gu, '$1$2').trim();
export const displayName = (name) => String(name).replace(/^(?:[^/]+\/(?=\S))+/, '').replace(/^(\s*_?)\s*\p{Extended_Pictographic}[\uFE0F\s]*/u, '$1').trim();

// A variant's name as its prop values: `Size=Large, Left icon=True` → { Size: 'Large', 'Left icon': 'True' }. Figma
// writes the pairs joined by `, `; a part with no `=` is no pair. Derive, the parity engine, the contract tools and the
// docs site each split it their own way (one on a bare `,`, one keeping a part with no `=` as a key).
export const variantValues = (name) => Object.fromEntries(String(name ?? '').split(/,\s*/).filter((p) => p.includes('=')).map((p) => { const i = p.indexOf('='); return [p.slice(0, i).trim(), p.slice(i + 1).trim()]; }));

// The variant a spec's component places when nobody picks one: the one it records (`defaultVariant`). `stands`: a set whose
// default is not recorded, or not held, so its first stands in and the reader says so. A component alone has no axis and none.
export const defaultVariantOf = (spec) => { const vs = spec.variants || [], own = vs.find((v) => v.name === spec.defaultVariant); return { variant: own || vs[0] || null, stands: !own && vs.length > 1 && Object.values(spec.props || {}).some(Array.isArray) }; };

// A name Figma gave a node itself, read by the node's type: its own word for the type, numbered (`Frame 12`, `Line 3`,
// `Union 2`), and bare for the shapes an import names (`Vector`, `Ellipse`; `!` marks a word that may stand bare). Never by
// the word alone (a frame someone called `Vector` is named) and never a word Figma does not give (`Icon`, `path`). The
// parity gates drop such a layer as chrome nobody maps; the components audit flags it as unnamed: they dropped and flagged
// by two lists that agreed on one name in nine. The audit runs in Figma, which imports nothing, so it keeps a copy that
// tools/shared/test-names.mjs holds character for character to this one.
export const hasDefaultName = (n) => { const w = { FRAME: 'Frame', GROUP: 'Group!', RECTANGLE: 'Rectangle!|Image', ELLIPSE: 'Ellipse!', VECTOR: 'Vector!', LINE: 'Line!', POLYGON: 'Polygon', STAR: 'Star', COMPONENT: 'Component', SECTION: 'Section', SLOT: 'Slot', TEXT: 'Text', BOOLEAN_OPERATION: 'Union!|Subtract!|Intersect!|Exclude!' }[n.type]; return Boolean(w) && w.split('|').some((x) => new RegExp('^' + x.replace('!', '') + (x.endsWith('!') ? '(?: \\d+)?' : ' \\d+') + '$').test(n.name)); };
// What the parity gates never ask a mapping for, by the node's type: shape geometry (a vector, a boolean operation, a line,
// ellipse, star or polygon) is drawn, whatever it is called; a frame, group or rectangle only when Figma named it
// (hasDefaultName); an instance never, it is a real part (`Icon`, or `Frame 3` renamed over a swapped component).
export const isPrimitive = (n) => /^(?:VECTOR|BOOLEAN_OPERATION|LINE|ELLIPSE|STAR|POLYGON)$/.test(n.type) || hasDefaultName(n);
