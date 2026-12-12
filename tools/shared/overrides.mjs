/*
 * What a screen may set inside a library instance it places: a fact about Figma's components, one owner for the
 * screens audit (figma-screens-audit, its walk in figma-components-audit's probes: Figma's override fields, read
 * live) and the screens draw (tools/component-contract/to-figma.mjs screenContract: the contract's fields). Plain
 * JavaScript with no imports, so Audit lite's and the screens session's scripts carry it in as they carry other
 * shared code (`export ` stripped, wrapped in a scope: inlined()), and the contract editor's page imports it as is.
 */

/* Whether a component's name hides it from publishing: a part of it (`/`-separated) starting `.` or `_`. Figma's help
   page "Hide styles, components, and variables when publishing" (help.figma.com/hc/en-us/articles/360039238193)
   documents a leading `.` for a component; `_`, and a hidden folder (`.Building Blocks/…`), are what libraries are
   observed to publish without. The one rule for the drawing (placed from its own page, never imported), its draw order
   (drawn before what places it), the panel's pick and the compare's stand-ins; and for a screen, an instance of one is
   the file's own (a template), never a library instance whose layers a screen may not change. Read by a component's or
   set's name, never a variant's (`Size=_x` is a variant's value, not a hidden name). Inlined into the plugin code. */
export const hiddenFromPublishing = (name) => String(name || '').split('/').some((x) => /^\s*[._]/.test(x));

/* Override fields that set nothing anyone sees on the screen: a plugin's data, a lock, export settings, prototype links
   and flows, notes, layout grids and guides, the layers panel's state. Never a hand change of how a placed component
   looks; the Figma oracle ignores them too (oracle-figma.mjs OVERRIDE_IGNORED). */
export const NOT_LOOKS = ['pluginData', 'sharedPluginData', 'locked', 'lockMode', 'exportSettings', 'preserveRatio',
  'reactions', 'transitionNodeID', 'transitionDuration', 'transitionEasing', 'flowStartingPoints', 'prototypeStartNode',
  'animations', 'annotations', 'hyperlink', 'autoRename', 'expanded', 'textDecorationSkipInk', 'layoutGrids', 'gridStyleId', 'guides'];

/* A prop type, by the field its reference names on a layer (componentPropertyReferences). */
export const PROP_FIELD = { BOOLEAN: 'visible', TEXT: 'characters', INSTANCE_SWAP: 'mainComponent' };

/* Each row names the contract's fields (the draw) and Figma's override fields (an instance's `overrides`) for one
   thing. On the instance itself (`root`) or a layer inside it (`inner`): 'own' is the screen's to set; 'hand' never
   is; a prop type is the screen's only where the layer's reference names that field. `byHost`: the prop sets it
   through the instance above (the draw writes it with that instance's props, never on the layer). `byRef`: the draw
   carries it on the layer and writes it only where the drawn layer's own reference names a prop, else lists it as a
   hand override, never drawn (words on a text no text prop drives: the user's ruling, 2026-12-12). A field no row
   names, and no NOT_LOOKS entry, is 'hand' on both sides; `boundVariables` is judged by the fields beside it
   (handFields). */
export const SCREEN_SETS = [
  // the tree itself, never an override
  { contract: ['kind', 'parent', 'order', 'exposed'], figma: [], root: 'own', inner: 'own' },
  // props: the placed instance's, and a nested instance's
  { contract: ['with', 'withKeys'], figma: ['componentProperties'], root: 'own', inner: 'own' },
  { contract: ['name'], figma: ['name'], root: 'own', inner: 'own' },
  { contract: ['modes'], figma: ['explicitVariableModes'], root: 'own', inner: 'own' },
  { contract: ['component'], figma: ['mainComponent'], root: 'own', inner: 'INSTANCE_SWAP', byHost: true },
  { contract: ['visible'], figma: ['visible'], root: 'own', inner: 'BOOLEAN' },
  { contract: ['content'], figma: ['characters'], root: 'hand', inner: 'TEXT', byRef: true },
  // where the instance sits and its size: the screen's, on the instance itself only
  { contract: ['width', 'height', 'minWidth', 'maxWidth', 'minHeight', 'maxHeight'], figma: ['width', 'height', 'minWidth', 'maxWidth', 'minHeight', 'maxHeight', 'layoutSizingHorizontal', 'layoutSizingVertical', 'layoutGrow', 'layoutAlign', 'primaryAxisSizingMode', 'counterAxisSizingMode', 'constrainProportions'], root: 'own', inner: 'hand' },
  { contract: ['absolute', 'position', 'constraints', 'rotation', 'flip'], figma: ['x', 'y', 'layoutPositioning', 'constraints', 'rotation', 'relativeTransform'], root: 'own', inner: 'hand' },
];

/* Whether a screen may set Figma's override `field` on a layer of a placed library instance (`atRoot`: the instance
   itself), `refs` that layer's componentPropertyReferences. */
export function screenSets(field, atRoot, refs) {
  if (NOT_LOOKS.includes(field)) return true;
  const row = SCREEN_SETS.find((r) => r.figma.includes(field));
  const v = row ? (atRoot ? row.root : row.inner) : 'hand';
  if (v === 'own' || v === 'hand') return v === 'own';
  return !!(refs && refs[PROP_FIELD[v]]);
}

/* Of the fields Figma lists for one layer, those no prop sets. `boundVariables` is never one of its own: beside a size,
   a prop or another field it is that change's binding, and beside fills, strokes or effects the colour change's, so it
   follows the field it binds, which is named instead; listed alone, what it binds is not said, so it is not judged. */
export function handFields(fields, atRoot, refs) {
  return fields.filter((f) => f !== 'boundVariables' && !screenSets(f, atRoot, refs));
}

/* This module as a script a plugin or a session carries (`src` its text): its exports stripped, in a scope of its own,
   bound to `name`. */
export function inlined(src, name) {
  const names = [...src.matchAll(/^export (?:const|function) (\w+)/gm)].map((m) => m[1]);
  return `const ${name} = (() => {\n${src.replace(/^export /gm, '')}\nreturn { ${names.join(', ')} };\n})();`;
}
