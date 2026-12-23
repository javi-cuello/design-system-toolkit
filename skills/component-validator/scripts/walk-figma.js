/*
 * Live reader for component-validator. Paste into figma_execute (or the
 * plugin console) in the library file; it returns `{ components, unstated }`: the
 * trees the validator reads, one `{ name, props, variants: [tree] }` per component set
 * (or plain component) on the current page, or, with `const SCOPE = [ids];`
 * prepended, for those node ids alone. (SCOPE was declared inside the walk,
 * so a prepended one was shadowed and the walk always took the whole page.)
 * `unstated` is what it could not read (toolkit-standard §D 15), each gap
 * `{ at, id, kind, why }`, `at` the layer by name, `<component> | <variant> | <path>` as the stored audit says it, and `id` its node, with no value written in its place. A text in parts, a corner or a side that differs is read from each, never a gap.
 *
 * Small on purpose (~8 KB) so it is pasted per run rather than cached. Every
 * lookup is the async form, because a library file runs under
 * documentAccess: dynamic-page and the sync ones throw there.
 */
return (async () => {
// node ids to limit the walk, from a prepended `const SCOPE = [ids];`; absent or empty = every component on the page
const SCOPED = typeof SCOPE !== 'undefined' && Array.isArray(SCOPE) ? SCOPE : [];
const paintKinds = (ps) => (ps === figma.mixed || !ps) ? null : ps.filter((p) => p.visible !== false).map((p) => p.type === 'SOLID' ? (p.boundVariables && p.boundVariables.color ? 'VAR' : 'SOLID') : p.type === 'IMAGE' ? 'IMAGE:' + p.scaleMode : p.type);
const gaps = [], gap = (at, id, kind, why) => { if (!gaps.some((g) => g.id === id && g.at === at && g.kind === kind && g.why === why)) gaps.push({ at, id, kind, why }); }; // two parts of one text that miss one style are one gap
// a text's type, or one part's of it: each field as the validator takes it, one that is mixed or was not asked left out
const TYPE = {
  textStyleId: async (v, at, id) => { if (!v) return { textStyle: 'literal' }; const s = await figma.getStyleByIdAsync(v); if (s) return { textStyle: s.name }; gap(at, id, 'textStyle', 'its style resolves to nothing: ' + v); return {}; },
  lineHeight: (v) => ({ lineHeight: v.unit === 'AUTO' ? 'auto' : v.value + (v.unit === 'PERCENT' ? '%' : 'px') }),
  letterSpacing: (v) => ({ letterSpacing: v.unit, letterSpacingValue: v.value }),
  fontSize: (v) => ({ fontSize: v }),
};
const typeOf = async (t, at, id) => { const o = {}; for (const k of Object.keys(TYPE)) if (t[k] !== figma.mixed && k in t) Object.assign(o, await TYPE[k](t[k], at, id)); return o; };
const networkOf = (n) => { try { return n.vectorNetwork; } catch { return null; } }; // Figma throws on a network it cannot give
const walk = async (n, at) => {
  const o = { name: n.name, type: n.type, w: Math.round(n.width), h: Math.round(n.height) };
  if ('x' in n) { o.x = Math.round(n.x); o.y = Math.round(n.y); }
  if ('layoutMode' in n && n.layoutMode !== 'NONE') {
    o.layout = n.layoutMode; o.wrap = n.layoutWrap === 'WRAP';
    o.pad = [n.paddingTop, n.paddingRight, n.paddingBottom, n.paddingLeft];
    o.gap = n.primaryAxisAlignItems === 'SPACE_BETWEEN' ? 'auto' : n.itemSpacing;
    o.align = [n.primaryAxisAlignItems, n.counterAxisAlignItems];
  }
  if ('layoutSizingHorizontal' in n) o.sizing = n.layoutSizingHorizontal + '/' + n.layoutSizingVertical;
  if ('minWidth' in n && (n.minWidth || n.maxWidth || n.minHeight || n.maxHeight)) o.minmax = [n.minWidth, n.maxWidth, n.minHeight, n.maxHeight];
  if ('layoutPositioning' in n && n.layoutPositioning === 'ABSOLUTE') o.absolute = true;
  // how a layer no auto layout places follows its parent's size, as the snapshot's walk records it (smoothing reads it)
  const placed = o.absolute || !(n.parent && 'layoutMode' in n.parent && n.parent.layoutMode !== 'NONE');
  if (placed && n.type !== 'COMPONENT' && n.constraints && (n.constraints.horizontal !== 'MIN' || n.constraints.vertical !== 'MIN')) o.constraints = n.constraints.horizontal + '/' + n.constraints.vertical;
  if ('clipsContent' in n && n.clipsContent) o.clips = true;
  if ('fills' in n) { const f = paintKinds(n.fills); if (f && f.length) o.fills = f; }
  if ('strokes' in n && n.strokes.length) {
    o.strokes = paintKinds(n.strokes); o.strokeAlign = n.strokeAlign;
    // a weight or radius that differs by side or corner, in the fields and order the snapshot's walk records
    if (n.strokeWeight !== figma.mixed) o.strokeWeight = n.strokeWeight;
    else if ('strokeTopWeight' in n) o.strokeSides = [n.strokeTopWeight, n.strokeRightWeight, n.strokeBottomWeight, n.strokeLeftWeight];
    else gap(at, n.id, 'strokeWeight', 'its stroke weights differ, and it has no sides to read them from');
    if ('strokesIncludedInLayout' in n) o.strokesInLayout = n.strokesIncludedInLayout;
  }
  if ('cornerRadius' in n && n.cornerRadius) {
    if (n.cornerRadius !== figma.mixed) o.radius = n.cornerRadius;
    else if ('topLeftRadius' in n) o.radius = [n.topLeftRadius, n.topRightRadius, n.bottomRightRadius, n.bottomLeftRadius];
    else if (networkOf(n)) o.radius = networkOf(n).vertices.map((v) => v.cornerRadius || 0); // a vector's corners are its vertices'
    else gap(at, n.id, 'radius', 'its corner radii differ, and it has no corners to read them from');
    if (n.cornerSmoothing) o.smoothing = n.cornerSmoothing;
  }
  if ('effects' in n && n.effects.length) { o.effect = n.effectStyleId ? 'style' : 'literal'; o.effects = n.effects.filter((e) => e.visible !== false).map((e) => e.type + (e.blurType === 'PROGRESSIVE' ? '_PROGRESSIVE' : '') + (e.type === 'INNER_SHADOW' || e.type === 'DROP_SHADOW' ? (e.spread || (e.boundVariables && e.boundVariables.spread) ? ':spread' : '') : '')); }
  if ('blendMode' in n && n.blendMode !== 'PASS_THROUGH' && n.blendMode !== 'NORMAL') o.blendMode = n.blendMode;
  if ('opacity' in n && n.opacity < 1) o.opacity = n.opacity;
  if (n.isMask) o.mask = true;
  if (n.type === 'TEXT') {
    o.text = n.characters.slice(0, 60);
    const mixed = Object.keys(TYPE).filter((k) => n[k] === figma.mixed);
    Object.assign(o, await typeOf(n, at, n.id));
    // a text in parts is read part by part, in the fields the snapshot's walk names them by
    if (n.fills === figma.mixed) o.fillRanges = n.getStyledTextSegments(['fills']).map((s) => ({ start: s.start, end: s.end, fills: paintKinds(s.fills) }));
    if (mixed.length) o.styledTextSegments = await Promise.all(n.getStyledTextSegments(mixed.includes('textStyleId') ? Object.keys(TYPE) : mixed).map(async (s) => ({ start: s.start, end: s.end, ...await typeOf(s, at, n.id) })));
    o.textAutoResize = n.textAutoResize; o.truncation = n.textTruncation; if (n.maxLines) o.maxLines = n.maxLines;
  }
  if (n.type === 'INSTANCE') {
    // a broken instance throws "does not exist": a gap; any other error is a real failure and still rejects
    let why = 'the instance has no main component';
    const m = await n.getMainComponentAsync().catch((e) => { if (!/does not exist/.test(e && e.message)) throw e; why = 'its main component does not exist'; });
    if (m) o.instanceOf = (m.parent && m.parent.type === 'COMPONENT_SET' ? m.parent.name : m.name); else gap(at, n.id, 'instanceOf', why);
  }
  // on every layer: a hidden icon or label was walked as shown, and judged as if the build drew it
  if ('visible' in n && !n.visible) o.hidden = true;
  if (n.type === 'INSTANCE' || n.type === 'FRAME' || n.type === 'COMPONENT' || n.type === 'GROUP' || n.type === 'SECTION') {
    const seen = {}; // the second layer of one name is `Label[2]`
    o.children = []; for (const k of n.children) { const i = seen[k.name] = (seen[k.name] || 0) + 1; o.children.push(await walk(k, at + (at.endsWith(' | /') ? '' : '/') + k.name + (i > 1 ? `[${i}]` : ''))); } // instances keep their tree: a nested icon is still a child
  }
  return o;
};
const propsOf = (set) => {
  const d = set.componentPropertyDefinitions || {}, out = {};
  const names = Object.keys(d).map((k) => k.split('#')[0]);
  for (const [k, v] of Object.entries(d)) { const name = k.split('#')[0]; if (names.filter((x) => x === name).length === 1) out[name] = v.type === 'VARIANT' ? v.variantOptions : v.type; }
  for (const name of new Set(names.filter((x, i) => names.indexOf(x) !== i))) gap(set.name, set.id, 'property', 'more than one property is named ' + name);
  return out;
};
const roots = SCOPED.length ? await Promise.all(SCOPED.map((id) => figma.getNodeByIdAsync(id))) : figma.currentPage.findAll((n) => (n.type === 'COMPONENT_SET') || (n.type === 'COMPONENT' && n.parent.type !== 'COMPONENT_SET'));
if (SCOPED.length) roots.forEach((r, i) => { if (!r) gap(SCOPED[i], SCOPED[i], 'component', 'the SCOPE id resolves to nothing in this file'); });
const out = [];
for (const set of roots.filter(Boolean)) {
  const variants = [];
  for (const v of set.type === 'COMPONENT_SET' ? set.children : [set]) variants.push(await walk(v, `${set.name} | ${v.name} | /`));
  out.push({ name: set.name, props: propsOf(set), variants });
}
return { components: out, unstated: { gaps, assisted: {} } };
})();
