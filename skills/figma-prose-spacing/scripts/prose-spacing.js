// @runs: a session, through figma_execute (the Desktop Bridge).
// prose-spacing: sets the After variant of every prose instance in the given frames from the element above it.
//
// Runs as a figma_execute body. The caller prepends two lines:
//   const IDS = ['0:518'];   // the selected frames' ids; [] uses the current selection
//   const PROSE = {...};       // the library's `prose` setting (`node tools/snapshot/projects.cjs settings <project>`, TOKENS.prose)
// PROSE: { axis: "After", first: "None", after: { "<set above>": "<option>", ... }, levels?: { "<set>": 1-6 } }. The prose sets are the keys of
// `after`; the option an instance takes names the set straight above it, or `first` with nothing above. No set or
// option name lives in this file (toolkit-standard §C clause F).
//
// Returns { stacks, checked, changed: [{ stack, set, above, from, to }], problems: [text], mutatedNodeIds: [the stacks changed] }, or { error }.
// The decision is planStack(), a pure function: run this body with no `figma` in scope and it returns { planStack },
// so the rule is tested in node (tests/test-prose-spacing.mjs).

// children: the stack's children in order, each { name, visible, set (prose set name or null), options, current }.
// Returns { changes: [{ index, set, above, from, to }], problems: [text] }.
// Headings are checked too: a heading more than one level below the heading before it skips a level (h2 then h4), which
// breaks the outline a reader and a screen reader follow (WCAG 1.3.1; knowledge/code/html-semantics.md#headings-and-the-outline).
// A set's level is the setting's `levels` ({ "<set>": 1-6 }); absent, a set named h1 to h6 (HTML's own names) is that
// level; any other set is no heading.
const levelOf = (set, P) => (P.levels && set in P.levels ? P.levels[set] : (/^h([1-6])$/i.exec(set || '') || [])[1] ? Number(/^h([1-6])$/i.exec(set)[1]) : null);
function planStack(stackName, children, P) {
  const changes = [], problems = [];
  let above = null, unknown = false, heading = null;
  children.forEach((c, index) => {
    if (c.visible === false) return;
    if (!c.set) { problems.push(`${stackName}: "${c.name}" is not a prose instance`); unknown = true; return; }
    const level = levelOf(c.set, P);
    if (level) {
      if (heading && level > heading.level + 1) problems.push(`${stackName}: ${c.set} "${c.name}" follows ${heading.set}, skipping a heading level: the outline goes one level down at a time`);
      heading = { level, set: c.set };
    }
    const me = { index, set: c.set, above, from: c.current };
    const afterUnknown = unknown;
    above = c.set; unknown = false;
    if (afterUnknown) { problems.push(`${stackName}: ${c.set} "${c.name}" left as it is, the layer above is not prose`); return; }
    // (a prose set with no space-above axis is prose to its neighbours and the outline, said once by the caller; nothing to set)
    if (c.noAxis) return;
    const want = me.above == null ? P.first : P.after[me.above];
    if (want === c.current) return;
    if (!(c.options || []).includes(want)) { problems.push(`${stackName}: ${c.set} under ${me.above || 'nothing'} needs ${P.axis}=${want}, which ${c.set} lacks: the order is wrong`); return; }
    changes.push({ ...me, to: want });
  });
  return { changes, problems };
}

if (typeof figma === 'undefined') return { planStack };

const P = PROSE;
if (!P || !P.axis || !P.first || !P.after || !Object.keys(P.after).length) return { error: "The project has no prose setting: add `prose` ({ axis, first, after }) to the library's components section of its audit-settings." };
const SETS = Object.keys(P.after);

let sel = [];
if (IDS.length) { for (const id of IDS) { const n = await figma.getNodeByIdAsync(id); if (n) sel.push(n); } }
else { for (const p of figma.root.children) if (p.selection.length) { sel = [...p.selection]; break; } }
if (!sel.length) return { error: 'No frame found: select the article frame, or pass its id in IDS.' };
let pg = sel[0]; while (pg.type !== 'PAGE') pg = pg.parent;
if (figma.currentPage !== pg) await figma.setCurrentPageAsync(pg);

const setOf = async (n) => {
  if (n.type !== 'INSTANCE') return null;
  const m = await n.getMainComponentAsync();
  const s = m && m.parent && m.parent.type === 'COMPONENT_SET' ? m.parent : null;
  return s && SETS.includes(s.name) ? s : null;
};
const inInstance = (n) => { for (let p = n.parent; p; p = p.parent) if (p.type === 'INSTANCE') return true; return false; };

// The stacks: vertical frames, not inside an instance, holding an instance; a selected prose instance works on its stack.
const roots = [];
for (const n of sel) roots.push((await setOf(n)) ? n.parent : n);
const stacks = new Set();
for (const r of roots) {
  const cands = [r, ...('findAll' in r ? r.findAll((n) => n.type === 'FRAME') : [])];
  for (const f of cands) if (f.type === 'FRAME' && f.layoutMode === 'VERTICAL' && !inInstance(f) && f.children.some((c) => c.type === 'INSTANCE')) stacks.add(f);
}

const changed = [], problems = [], noAxis = new Set(), changedIds = [];
let checked = 0;
// each stack read first, so only stacks that hold prose cost a font load
const read = [];
for (const s of stacks) {
  const kids = [];
  for (const c of s.children) {
    const set = c.visible ? await setOf(c) : null;
    // (the axis only where it is a variant: a property of that name of another type is no space-above variant)
    const def = set && set.componentPropertyDefinitions[P.axis] && set.componentPropertyDefinitions[P.axis].type === 'VARIANT' ? set.componentPropertyDefinitions[P.axis] : null;
    if (set && !def) noAxis.add(set.name);
    kids.push({ name: c.name, visible: c.visible, set: set ? set.name : null, ...(set && !def && { noAxis: true }), options: def ? def.variantOptions : [], current: c.componentProperties && c.componentProperties[P.axis] ? c.componentProperties[P.axis].value : null });
  }
  if (kids.some((k) => k.set)) read.push([s, kids]);
}
// (not probed whether a variant swap needs the fonts its text is set in: they are loaded, once, so a swap that does
// never fails partway through a stack)
const fonts = new Set();
for (const [s] of read) for (const t of s.findAllWithCriteria({ types: ['TEXT'] })) for (const g of t.getStyledTextSegments(['fontName'])) fonts.add(JSON.stringify(g.fontName));
for (const f of fonts) await figma.loadFontAsync(JSON.parse(f));
for (const [s, kids] of read) {
  checked += kids.filter((k) => k.set).length;
  if (s.itemSpacing !== 0) problems.push(`${s.name}: gap is ${s.itemSpacing}, should be 0`);
  if (s.paddingTop !== 0) problems.push(`${s.name}: top padding is ${s.paddingTop}, should be 0`);
  const plan = planStack(s.name, kids, P);
  problems.push(...plan.problems);
  for (const ch of plan.changes) {
    try { s.children[ch.index].setProperties({ [P.axis]: ch.to }); changed.push({ stack: s.name, set: ch.set, above: ch.above || '—', from: ch.from, to: ch.to }); changedIds.push(s.id); }
    catch (e) { problems.push(`${s.name}: ${ch.set} could not take ${P.axis}=${ch.to}: ${e.message}`); }
  }
}
for (const n of noAxis) problems.push(`${n} has no ${P.axis} property: its instances are left as they are`);
return { stacks: [...stacks].map((s) => s.name), checked, changed, problems, mutatedNodeIds: [...new Set(changedIds)] };
